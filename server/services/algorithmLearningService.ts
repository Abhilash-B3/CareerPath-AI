import { Type } from '@google/genai';
import {
  generateUuid,
  getDb,
  intToBool,
  nowIso,
  parseJsonSafe,
  toIntBool,
  toJsonString,
} from '../database/connection';
import { DatabaseError } from '../utils/databaseErrors';
import {
  generateGeminiContentWithRetry,
  getConfiguredGeminiApiKey,
  getConfiguredGeminiModel,
  parseGeminiJsonResponse,
} from '../utils/geminiClient';
import {
  ExerciseEvaluationMode,
  ExerciseType,
  LearningCategoryItem,
  LearningDifficulty,
  LearningTopicStatus,
  SanitizedLearningExercise,
  TopicProgressRecord,
  TopicProgressStatus,
} from '../types/algorithmLearning';

const COMPLETION_RULE_DESCRIPTION =
  'A topic is marked completed only when you (1) explicitly mark the structured lesson as read AND (2) complete the topic’s required practice exercises (objective questions require a correct answer; manual code-practice exercises require submitting your attempt and reviewing the explanation).';

function deserializeLesson(lesson: any) {
  if (!lesson) return null;
  return {
    ...lesson,
    learning_objectives: parseJsonSafe<string[]>(lesson.learning_objectives, []),
    step_by_step_explanation: parseJsonSafe<any[]>(lesson.step_by_step_explanation, []),
    worked_example: parseJsonSafe<Record<string, any>>(lesson.worked_example, {}),
    time_complexity: parseJsonSafe<Record<string, any>>(lesson.time_complexity, {}),
    space_complexity: parseJsonSafe<Record<string, any>>(lesson.space_complexity, {}),
    common_mistakes: parseJsonSafe<string[]>(lesson.common_mistakes, []),
    important_observations: parseJsonSafe<string[]>(lesson.important_observations, []),
  };
}

export class AlgorithmLearningService {
  // ============================================================================
  // PURE VALIDATION, EVALUATION & COMPLETION RULES (UNIT-TESTABLE)
  // ============================================================================

  static validateCategoryAndSkill(params: {
    categoryCode: string;
    skillCode: string;
  }): void {
    const validPairs: Record<string, string> = {
      DATA_STRUCTURES: 'SKILL_03',
      ALGORITHMS: 'SKILL_04',
    };
    const expectedSkill = validPairs[params.categoryCode];
    if (!expectedSkill) {
      throw new DatabaseError(
        `Invalid learning category "${params.categoryCode}". Allowed categories: DATA_STRUCTURES, ALGORITHMS.`,
        400,
        'INVALID_LEARNING_CATEGORY'
      );
    }
    if (params.skillCode !== expectedSkill) {
      throw new DatabaseError(
        `Skill mismatch: category "${params.categoryCode}" must map to ${expectedSkill} (got "${params.skillCode}"). Algorithm Learning is strictly bounded to Data Structures and Algorithms.`,
        400,
        'INVALID_SKILL_BOUNDARY'
      );
    }
  }

  static computeTopicCompletionStatus(params: {
    hasStarted: boolean;
    lessonRead: boolean;
    completedExercisesCount: number;
    requiredExercisesCount: number;
    publishedExercisesCount: number;
  }): TopicProgressStatus {
    const effectiveRequired =
      params.publishedExercisesCount > 0
        ? Math.min(params.requiredExercisesCount, params.publishedExercisesCount)
        : params.requiredExercisesCount;

    if (params.lessonRead && params.completedExercisesCount >= effectiveRequired) {
      return 'completed';
    }
    if (params.hasStarted || params.lessonRead || params.completedExercisesCount > 0) {
      return 'in_progress';
    }
    return 'not_started';
  }

  static evaluateSubmission(params: {
    exerciseType: ExerciseType;
    evaluationMode: ExerciseEvaluationMode;
    options: Array<{ id: string; option_label: string; option_text: string; is_correct: boolean }>;
    keyRecord: {
      expected_answer_text: string | null;
      case_sensitive: boolean;
      reference_solution_python: string | null;
      explanation: string;
    };
    submittedOptionId?: string | null;
    submittedAnswerText?: string | null;
  }): {
    evaluationMode: ExerciseEvaluationMode;
    isCorrect: boolean | null;
    isCompleted: boolean;
    correctOptionId: string | null;
    correctOptionLabel: string | null;
    explanation: string;
    referenceSolutionPython: string | null;
  } {
    if (params.evaluationMode === 'manual_practice' || params.exerciseType === 'problem_solving') {
      const text = (params.submittedAnswerText || '').trim();
      if (text.length < 3) {
        throw new DatabaseError(
          'Please write your approach or Python attempt before recording this manual code-practice exercise.',
          400,
          'VALIDATION_ERROR'
        );
      }
      return {
        evaluationMode: 'manual_practice',
        isCorrect: null,
        isCompleted: true,
        correctOptionId: null,
        correctOptionLabel: null,
        explanation: params.keyRecord.explanation,
        referenceSolutionPython: params.keyRecord.reference_solution_python || null,
      };
    }

    if (params.options && params.options.length > 0) {
      if (!params.submittedOptionId) {
        throw new DatabaseError(
          'Please select an answer option before submitting.',
          400,
          'VALIDATION_ERROR'
        );
      }
      const chosen = params.options.find((o) => o.id === params.submittedOptionId);
      if (!chosen) {
        throw new DatabaseError(
          'Submitted option does not belong to this exercise.',
          400,
          'INVALID_OPTION'
        );
      }
      const correctOpt = params.options.find((o) => o.is_correct) || null;
      const isCorrect = Boolean(chosen.is_correct);

      return {
        evaluationMode: 'objective_key',
        isCorrect,
        isCompleted: isCorrect,
        correctOptionId: correctOpt?.id || null,
        correctOptionLabel: correctOpt?.option_label || null,
        explanation: params.keyRecord.explanation,
        referenceSolutionPython: null,
      };
    }

    const submittedText = (params.submittedAnswerText || '').trim();
    const expectedText = (params.keyRecord.expected_answer_text || '').trim();
    if (!submittedText) {
      throw new DatabaseError(
        'Please enter your predicted answer before submitting.',
        400,
        'VALIDATION_ERROR'
      );
    }
    const isCorrect = params.keyRecord.case_sensitive
      ? submittedText === expectedText
      : submittedText.toLowerCase() === expectedText.toLowerCase();

    return {
      evaluationMode: 'objective_key',
      isCorrect,
      isCompleted: isCorrect,
      correctOptionId: null,
      correctOptionLabel: null,
      explanation: params.keyRecord.explanation,
      referenceSolutionPython: null,
    };
  }

  // ============================================================================
  // STUDENT ENDPOINTS (PUBLISHED-ONLY & PRIVATE PROGRESS ISOLATION)
  // ============================================================================

  static async listCategories(): Promise<LearningCategoryItem[]> {
    const db = getDb();

    const categories = db
      .prepare(
        `SELECT lc.*, s.skill_code, s.name AS skill_name
         FROM learning_categories lc
         INNER JOIN skills s ON s.id = lc.skill_id
         WHERE lc.is_active = 1
         ORDER BY lc.display_order ASC`
      )
      .all() as any[];

    const publishedTopics = db
      .prepare(`SELECT category_id, COUNT(*) AS cnt FROM learning_topics WHERE status = 'published' GROUP BY category_id`)
      .all() as Array<{ category_id: string; cnt: number }>;

    const countsByCat = new Map(publishedTopics.map((r) => [r.category_id, Number(r.cnt)]));

    return categories.map((c) => ({
      id: c.id,
      category_code: c.category_code,
      name: c.name,
      skill_id: c.skill_id,
      skill_code: c.skill_code || '',
      skill_name: c.skill_name || c.name,
      description: c.description,
      display_order: Number(c.display_order),
      topic_count: countsByCat.get(c.id) || 0,
    }));
  }

  static async listPublishedTopics(
    studentId: string,
    filters: { category?: string; difficulty?: string; search?: string; status?: string }
  ) {
    const db = getDb();

    const topics = db
      .prepare(
        `SELECT lt.*, lc.category_code, lc.name AS category_name,
                s.skill_code, s.name AS skill_name
         FROM learning_topics lt
         INNER JOIN learning_categories lc ON lc.id = lt.category_id
         INNER JOIN skills s ON s.id = lt.skill_id
         WHERE lt.status = 'published'
         ORDER BY lt.display_order ASC`
      )
      .all() as any[];

    const exCountsRows = db
      .prepare(
        `SELECT topic_id, COUNT(*) AS cnt FROM learning_exercises WHERE status = 'published' GROUP BY topic_id`
      )
      .all() as Array<{ topic_id: string; cnt: number }>;
    const exCounts = new Map(exCountsRows.map((r) => [r.topic_id, Number(r.cnt)]));

    const progressRows = db
      .prepare(`SELECT * FROM student_topic_progress WHERE student_id = ?`)
      .all(studentId) as any[];
    const progMap = new Map(progressRows.map((p) => [p.topic_id, p]));

    let mapped = topics.map((t) => {
      const p = progMap.get(t.id);
      const publishedExCount = exCounts.get(t.id) || 0;
      const progress: TopicProgressRecord = {
        topic_id: t.id,
        status: (p?.status || 'not_started') as TopicProgressStatus,
        lesson_read: p ? intToBool(p.lesson_read) : false,
        lesson_read_at: p?.lesson_read_at || null,
        started_at: p?.started_at || null,
        last_accessed_at: p?.last_accessed_at || null,
        completed_at: p?.completed_at || null,
        exercises_attempted_count: Number(p?.exercises_attempted_count || 0),
        exercises_correct_count: Number(p?.exercises_correct_count || 0),
        exercises_completed_count: Number(p?.exercises_completed_count || 0),
        required_exercises_count: Math.min(
          Number(t.required_exercises_count || 0),
          publishedExCount > 0 ? publishedExCount : Number(t.required_exercises_count || 0)
        ),
      };

      return {
        id: t.id,
        slug: t.slug,
        title: t.title,
        short_description: t.short_description,
        difficulty: t.difficulty as LearningDifficulty,
        estimated_minutes: Number(t.estimated_minutes),
        display_order: Number(t.display_order),
        category_id: t.category_id,
        category_code: t.category_code || '',
        category_name: t.category_name || '',
        skill_id: t.skill_id,
        skill_code: t.skill_code || '',
        skill_name: t.skill_name || '',
        published_exercises_count: publishedExCount,
        source_attribution: t.source_attribution,
        progress,
      };
    });

    if (filters.category && filters.category !== 'all') {
      const catFilter = filters.category.toLowerCase();
      mapped = mapped.filter(
        (t) =>
          t.category_code.toLowerCase() === catFilter ||
          t.category_name.toLowerCase() === catFilter ||
          t.category_id === filters.category
      );
    }

    if (filters.difficulty && filters.difficulty !== 'all') {
      mapped = mapped.filter((t) => t.difficulty === filters.difficulty);
    }

    if (filters.status && filters.status !== 'all') {
      mapped = mapped.filter((t) => t.progress.status === filters.status);
    }

    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      mapped = mapped.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.short_description.toLowerCase().includes(q) ||
          t.category_name.toLowerCase().includes(q)
      );
    }

    return mapped;
  }

  static async getPublishedTopicDetail(studentId: string, topicId: string) {
    const db = getDb();

    const topic = db
      .prepare(
        `SELECT lt.*, lc.category_code, lc.name AS category_name,
                s.skill_code, s.name AS skill_name
         FROM learning_topics lt
         INNER JOIN learning_categories lc ON lc.id = lt.category_id
         INNER JOIN skills s ON s.id = lt.skill_id
         WHERE lt.id = ? AND lt.status = 'published'`
      )
      .get(topicId) as any;

    if (!topic) {
      throw new DatabaseError('Published learning topic not found.', 404, 'NOT_FOUND');
    }

    const lessonRaw = db
      .prepare(`SELECT * FROM learning_lessons WHERE topic_id = ?`)
      .get(topicId) as any;

    const prereqRows = db
      .prepare(
        `SELECT ltp.relationship_type, lt.id, lt.title, lt.slug, lt.status, lt.difficulty
         FROM learning_topic_prerequisites ltp
         INNER JOIN learning_topics lt ON lt.id = ltp.prerequisite_topic_id
         WHERE ltp.topic_id = ? AND lt.status = 'published'`
      )
      .all(topicId) as any[];

    const relatedTopics = prereqRows.map((r) => ({
      id: r.id,
      title: r.title,
      slug: r.slug,
      difficulty: r.difficulty,
      relationship_type: r.relationship_type,
    }));

    const exercises = await this.getTopicExercisesSanitized(studentId, topicId);
    const progress = this.touchTopicAccess(
      studentId,
      topicId,
      Number(topic.required_exercises_count || 0),
      exercises.length
    );

    return {
      topic: {
        id: topic.id,
        slug: topic.slug,
        title: topic.title,
        short_description: topic.short_description,
        difficulty: topic.difficulty,
        estimated_minutes: Number(topic.estimated_minutes),
        category_id: topic.category_id,
        category_code: topic.category_code,
        category_name: topic.category_name,
        skill_id: topic.skill_id,
        skill_code: topic.skill_code,
        skill_name: topic.skill_name,
        required_exercises_count: progress.required_exercises_count,
        source_attribution: topic.source_attribution,
        license_notes: topic.license_notes,
      },
      lesson: deserializeLesson(lessonRaw),
      related_topics: relatedTopics,
      exercises,
      progress,
      completion_rule: COMPLETION_RULE_DESCRIPTION,
    };
  }

  static async getTopicExercisesSanitized(
    studentId: string,
    topicId: string
  ): Promise<SanitizedLearningExercise[]> {
    const db = getDb();

    const topicCheck = db
      .prepare(`SELECT id, status FROM learning_topics WHERE id = ?`)
      .get(topicId) as { id: string; status: string } | undefined;

    if (!topicCheck || topicCheck.status !== 'published') {
      throw new DatabaseError('Published learning topic not found.', 404, 'NOT_FOUND');
    }

    const exercises = db
      .prepare(
        `SELECT id, topic_id, skill_id, exercise_type, title, question_statement, code_snippet,
                input_format, sample_cases, difficulty, evaluation_mode, display_order, source_provenance
         FROM learning_exercises
         WHERE topic_id = ? AND status = 'published'
         ORDER BY display_order ASC`
      )
      .all(topicId) as any[];

    if (exercises.length === 0) return [];

    const exIds = exercises.map((e) => e.id);
    const placeholders = exIds.map(() => '?').join(',');

    // Explicitly omit is_correct
    const optionRows = db
      .prepare(
        `SELECT id, exercise_id, option_label, option_text, display_order
         FROM learning_exercise_options
         WHERE exercise_id IN (${placeholders})
         ORDER BY display_order ASC`
      )
      .all(...exIds) as any[];

    const optionsByEx = new Map<string, any[]>();
    for (const opt of optionRows) {
      const list = optionsByEx.get(opt.exercise_id) || [];
      list.push({
        id: opt.id,
        exercise_id: opt.exercise_id,
        option_label: opt.option_label,
        option_text: opt.option_text,
        display_order: Number(opt.display_order),
      });
      optionsByEx.set(opt.exercise_id, list);
    }

    const attemptRows = db
      .prepare(
        `SELECT id, exercise_id, evaluation_mode, submitted_option_id, submitted_answer_text,
                is_correct, is_completed, feedback_explanation, attempted_at, exercise_snapshot
         FROM student_exercise_attempts
         WHERE student_id = ? AND exercise_id IN (${placeholders})
         ORDER BY attempted_at DESC`
      )
      .all(studentId, ...exIds) as any[];

    const latestAttemptByEx = new Map<string, any>();
    for (const att of attemptRows) {
      if (!latestAttemptByEx.has(att.exercise_id)) {
        const snap = parseJsonSafe<Record<string, any>>(att.exercise_snapshot, {});
        latestAttemptByEx.set(att.exercise_id, {
          id: att.id,
          submitted_option_id: att.submitted_option_id,
          submitted_answer_text: att.submitted_answer_text,
          is_correct:
            att.is_correct === null || att.is_correct === undefined
              ? null
              : intToBool(att.is_correct),
          is_completed: intToBool(att.is_completed),
          feedback_explanation: att.feedback_explanation,
          attempted_at: att.attempted_at,
          reference_solution_python:
            att.evaluation_mode === 'manual_practice' || snap?.evaluation_mode === 'manual_practice'
              ? snap?.reference_solution_python || null
              : null,
        });
      }
    }

    return exercises.map((e) => ({
      ...e,
      display_order: Number(e.display_order),
      sample_cases: parseJsonSafe<any[]>(e.sample_cases, []),
      options: optionsByEx.get(e.id) || [],
      latest_attempt: latestAttemptByEx.get(e.id) || null,
    }));
  }

  static async submitExerciseAttempt(
    studentId: string,
    exerciseId: string,
    payload: { selected_option_id?: string | null; answer_text?: string | null }
  ) {
    const db = getDb();

    const exercise = db
      .prepare(
        `SELECT le.*, lt.status AS topic_status, lt.required_exercises_count
         FROM learning_exercises le
         INNER JOIN learning_topics lt ON lt.id = le.topic_id
         WHERE le.id = ?`
      )
      .get(exerciseId) as any;

    if (!exercise || exercise.status !== 'published' || exercise.topic_status !== 'published') {
      throw new DatabaseError('Published learning exercise not found.', 404, 'NOT_FOUND');
    }

    const optionRows = db
      .prepare(
        `SELECT id, option_label, option_text, is_correct, display_order
         FROM learning_exercise_options
         WHERE exercise_id = ?
         ORDER BY display_order ASC`
      )
      .all(exerciseId) as any[];

    const options = optionRows.map((o) => ({
      id: o.id,
      option_label: o.option_label,
      option_text: o.option_text,
      is_correct: intToBool(o.is_correct),
      display_order: Number(o.display_order),
    }));

    const keyRaw = db
      .prepare(`SELECT * FROM learning_exercise_keys WHERE exercise_id = ?`)
      .get(exerciseId) as any;

    if (!keyRaw) {
      throw new DatabaseError('Exercise answer key is unavailable.', 500);
    }

    const keyRecord = {
      expected_answer_text: keyRaw.expected_answer_text || null,
      case_sensitive: intToBool(keyRaw.case_sensitive),
      reference_solution_python: keyRaw.reference_solution_python || null,
      explanation: keyRaw.explanation,
    };

    const evaluation = this.evaluateSubmission({
      exerciseType: exercise.exercise_type,
      evaluationMode: exercise.evaluation_mode,
      options,
      keyRecord,
      submittedOptionId: payload.selected_option_id || null,
      submittedAnswerText: payload.answer_text || null,
    });

    const snapshot = {
      title: exercise.title,
      exercise_type: exercise.exercise_type,
      question_statement: exercise.question_statement,
      code_snippet: exercise.code_snippet,
      evaluation_mode: evaluation.evaluationMode,
      options_snapshot: options,
      expected_answer_snapshot: keyRecord.expected_answer_text || null,
      reference_solution_python: evaluation.referenceSolutionPython,
    };

    const attemptId = generateUuid();
    const now = nowIso();

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO student_exercise_attempts (
           id, student_id, topic_id, exercise_id, exercise_snapshot,
           submitted_option_id, submitted_answer_text, evaluation_mode,
           is_correct, is_completed, feedback_explanation, attempted_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        attemptId,
        studentId,
        exercise.topic_id,
        exercise.id,
        toJsonString(snapshot, '{}'),
        payload.selected_option_id || null,
        payload.answer_text?.trim() || null,
        evaluation.evaluationMode,
        evaluation.isCorrect === null ? null : toIntBool(evaluation.isCorrect),
        toIntBool(evaluation.isCompleted),
        evaluation.explanation,
        now
      );

      return this.recalculateAndSaveTopicProgress(studentId, exercise.topic_id);
    });

    const updatedProgress = tx();

    return {
      attempt: {
        id: attemptId,
        exercise_id: exercise.id,
        evaluation_mode: evaluation.evaluationMode,
        is_correct: evaluation.isCorrect,
        is_completed: evaluation.isCompleted,
        correct_option_id: evaluation.correctOptionId,
        correct_option_label: evaluation.correctOptionLabel,
        explanation: evaluation.explanation,
        reference_solution_python: evaluation.referenceSolutionPython,
        attempted_at: now,
      },
      progress: updatedProgress,
    };
  }

  private static touchTopicAccess(
    studentId: string,
    topicId: string,
    requiredExercisesCount: number,
    publishedExercisesCount: number
  ): TopicProgressRecord {
    const db = getDb();
    const existing = db
      .prepare(`SELECT * FROM student_topic_progress WHERE student_id = ? AND topic_id = ?`)
      .get(studentId, topicId) as any;

    const now = nowIso();
    const effectiveRequired =
      publishedExercisesCount > 0
        ? Math.min(requiredExercisesCount, publishedExercisesCount)
        : requiredExercisesCount;

    if (!existing) {
      const id = generateUuid();
      db.prepare(
        `INSERT INTO student_topic_progress (
           id, student_id, topic_id, status, lesson_read,
           started_at, last_accessed_at, updated_at
         ) VALUES (?, ?, ?, 'in_progress', 0, ?, ?, ?)`
      ).run(id, studentId, topicId, now, now, now);

      return {
        topic_id: topicId,
        status: 'in_progress',
        lesson_read: false,
        lesson_read_at: null,
        started_at: now,
        last_accessed_at: now,
        completed_at: null,
        exercises_attempted_count: 0,
        exercises_correct_count: 0,
        exercises_completed_count: 0,
        required_exercises_count: effectiveRequired,
      };
    }

    db.prepare(
      `UPDATE student_topic_progress SET last_accessed_at = ?, updated_at = ? WHERE id = ?`
    ).run(now, now, existing.id);

    return {
      topic_id: topicId,
      status: existing.status,
      lesson_read: intToBool(existing.lesson_read),
      lesson_read_at: existing.lesson_read_at || null,
      started_at: existing.started_at,
      last_accessed_at: now,
      completed_at: existing.completed_at || null,
      exercises_attempted_count: Number(existing.exercises_attempted_count || 0),
      exercises_correct_count: Number(existing.exercises_correct_count || 0),
      exercises_completed_count: Number(existing.exercises_completed_count || 0),
      required_exercises_count: effectiveRequired,
    };
  }

  private static recalculateAndSaveTopicProgress(
    studentId: string,
    topicId: string,
    explicitLessonRead?: boolean
  ): TopicProgressRecord {
    const db = getDb();

    const topic = db
      .prepare(`SELECT id, required_exercises_count FROM learning_topics WHERE id = ?`)
      .get(topicId) as { id: string; required_exercises_count: number } | undefined;

    const publishedExRows = db
      .prepare(`SELECT id FROM learning_exercises WHERE topic_id = ? AND status = 'published'`)
      .all(topicId) as Array<{ id: string }>;
    const publishedIds = new Set(publishedExRows.map((e) => e.id));

    const attemptRows = db
      .prepare(
        `SELECT exercise_id, is_correct, is_completed
         FROM student_exercise_attempts
         WHERE student_id = ? AND topic_id = ?`
      )
      .all(studentId, topicId) as any[];

    const attemptedExSet = new Set<string>();
    const correctExSet = new Set<string>();
    const completedExSet = new Set<string>();

    for (const att of attemptRows) {
      if (!publishedIds.has(att.exercise_id)) continue;
      attemptedExSet.add(att.exercise_id);
      if (intToBool(att.is_correct)) correctExSet.add(att.exercise_id);
      if (intToBool(att.is_completed)) completedExSet.add(att.exercise_id);
    }

    const existing = db
      .prepare(`SELECT * FROM student_topic_progress WHERE student_id = ? AND topic_id = ?`)
      .get(studentId, topicId) as any;

    const now = nowIso();
    const lessonRead =
      explicitLessonRead !== undefined
        ? explicitLessonRead
        : existing
        ? intToBool(existing.lesson_read)
        : false;

    const reqCount = Number(topic?.required_exercises_count || 0);
    const status = this.computeTopicCompletionStatus({
      hasStarted: true,
      lessonRead,
      completedExercisesCount: completedExSet.size,
      requiredExercisesCount: reqCount,
      publishedExercisesCount: publishedIds.size,
    });

    const effectiveRequired =
      publishedIds.size > 0 ? Math.min(reqCount, publishedIds.size) : reqCount;

    const lessonReadAt =
      lessonRead && !existing?.lesson_read_at
        ? now
        : lessonRead
        ? existing?.lesson_read_at
        : null;
    const startedAt = existing?.started_at || now;
    const completedAt = status === 'completed' ? existing?.completed_at || now : null;

    db.prepare(
      `INSERT INTO student_topic_progress (
         id, student_id, topic_id, status, lesson_read, lesson_read_at,
         started_at, last_accessed_at, completed_at,
         exercises_attempted_count, exercises_correct_count, exercises_completed_count,
         updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (student_id, topic_id) DO UPDATE SET
         status = excluded.status,
         lesson_read = excluded.lesson_read,
         lesson_read_at = excluded.lesson_read_at,
         last_accessed_at = excluded.last_accessed_at,
         completed_at = excluded.completed_at,
         exercises_attempted_count = excluded.exercises_attempted_count,
         exercises_correct_count = excluded.exercises_correct_count,
         exercises_completed_count = excluded.exercises_completed_count,
         updated_at = excluded.updated_at`
    ).run(
      existing?.id || generateUuid(),
      studentId,
      topicId,
      status,
      toIntBool(lessonRead),
      lessonReadAt,
      startedAt,
      now,
      completedAt,
      attemptedExSet.size,
      correctExSet.size,
      completedExSet.size,
      now
    );

    return {
      topic_id: topicId,
      status,
      lesson_read: lessonRead,
      lesson_read_at: lessonReadAt,
      started_at: startedAt,
      last_accessed_at: now,
      completed_at: completedAt,
      exercises_attempted_count: attemptedExSet.size,
      exercises_correct_count: correctExSet.size,
      exercises_completed_count: completedExSet.size,
      required_exercises_count: effectiveRequired,
    };
  }

  static async getTopicProgress(studentId: string, topicId: string): Promise<TopicProgressRecord> {
    const db = getDb();

    const topic = db
      .prepare(`SELECT id, status, required_exercises_count FROM learning_topics WHERE id = ? AND status = 'published'`)
      .get(topicId) as { id: string; status: string; required_exercises_count: number } | undefined;

    if (!topic) {
      throw new DatabaseError('Published learning topic not found.', 404, 'NOT_FOUND');
    }

    const cntRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM learning_exercises WHERE topic_id = ? AND status = 'published'`)
      .get(topicId) as { cnt: number };
    const pubExCount = Number(cntRow.cnt || 0);

    const effectiveRequired =
      pubExCount > 0
        ? Math.min(Number(topic.required_exercises_count), pubExCount)
        : Number(topic.required_exercises_count);

    const prog = db
      .prepare(`SELECT * FROM student_topic_progress WHERE student_id = ? AND topic_id = ?`)
      .get(studentId, topicId) as any;

    return {
      topic_id: topicId,
      status: (prog?.status || 'not_started') as TopicProgressStatus,
      lesson_read: prog ? intToBool(prog.lesson_read) : false,
      lesson_read_at: prog?.lesson_read_at || null,
      started_at: prog?.started_at || null,
      last_accessed_at: prog?.last_accessed_at || null,
      completed_at: prog?.completed_at || null,
      exercises_attempted_count: Number(prog?.exercises_attempted_count || 0),
      exercises_correct_count: Number(prog?.exercises_correct_count || 0),
      exercises_completed_count: Number(prog?.exercises_completed_count || 0),
      required_exercises_count: effectiveRequired,
    };
  }

  static async updateTopicProgress(
    studentId: string,
    topicId: string,
    body: { mark_lesson_read?: boolean }
  ): Promise<TopicProgressRecord> {
    const db = getDb();

    const topic = db
      .prepare(`SELECT id, status FROM learning_topics WHERE id = ? AND status = 'published'`)
      .get(topicId);

    if (!topic) {
      throw new DatabaseError('Published learning topic not found.', 404, 'NOT_FOUND');
    }

    return this.recalculateAndSaveTopicProgress(
      studentId,
      topicId,
      body.mark_lesson_read !== undefined ? Boolean(body.mark_lesson_read) : undefined
    );
  }

  static async getStudentProgressSummary(studentId: string) {
    const db = getDb();
    const topics = await this.listPublishedTopics(studentId, {});
    const categories = await this.listCategories();

    const attempts = db
      .prepare(
        `SELECT id, exercise_id, evaluation_mode, is_correct, is_completed, attempted_at
         FROM student_exercise_attempts
         WHERE student_id = ?
         ORDER BY attempted_at DESC`
      )
      .all(studentId) as any[];

    const totalTopics = topics.length;
    const topicsStarted = topics.filter((t) => t.progress.status !== 'not_started').length;
    const topicsCompleted = topics.filter((t) => t.progress.status === 'completed').length;

    const objectiveAttempts = attempts.filter((a) => a.evaluation_mode === 'objective_key');
    const objectiveCorrect = objectiveAttempts.filter((a) => intToBool(a.is_correct)).length;
    const objectiveIncorrect = objectiveAttempts.filter(
      (a) => a.is_correct !== null && !intToBool(a.is_correct)
    ).length;

    const lastAccessedTopic =
      [...topics]
        .filter((t) => t.progress.last_accessed_at !== null)
        .sort(
          (a, b) =>
            new Date(b.progress.last_accessed_at!).getTime() -
            new Date(a.progress.last_accessed_at!).getTime()
        )[0] || null;

    const byCategory = categories.map((cat) => {
      const catTopics = topics.filter((t) => t.category_id === cat.id);
      const started = catTopics.filter((t) => t.progress.status !== 'not_started').length;
      const completed = catTopics.filter((t) => t.progress.status === 'completed').length;
      return {
        category_id: cat.id,
        category_code: cat.category_code,
        category_name: cat.name,
        skill_name: cat.skill_name,
        total_topics: catTopics.length,
        topics_started: started,
        topics_completed: completed,
        completion_percentage:
          catTopics.length > 0 ? Math.round((completed / catTopics.length) * 100) : 0,
      };
    });

    return {
      totals: {
        total_published_topics: totalTopics,
        topics_started: topicsStarted,
        topics_completed: topicsCompleted,
        overall_completion_percentage:
          totalTopics > 0 ? Math.round((topicsCompleted / totalTopics) * 100) : 0,
        total_exercise_submissions: attempts.length,
        objective_correct_submissions: objectiveCorrect,
        objective_incorrect_submissions: objectiveIncorrect,
      },
      last_accessed_topic: lastAccessedTopic
        ? {
            id: lastAccessedTopic.id,
            title: lastAccessedTopic.title,
            category_name: lastAccessedTopic.category_name,
            status: lastAccessedTopic.progress.status,
            last_accessed_at: lastAccessedTopic.progress.last_accessed_at,
          }
        : null,
      by_category: byCategory,
      completion_rule: COMPLETION_RULE_DESCRIPTION,
    };
  }

  // ============================================================================
  // ADMIN CONTENT MANAGEMENT, REVIEW LIFECYCLE & GEMINI DRAFTING
  // ============================================================================

  static async adminListTopics(filters: { category?: string; status?: string; search?: string }) {
    const db = getDb();

    const topics = db
      .prepare(
        `SELECT lt.*, lc.category_code, lc.name AS category_name,
                s.skill_code, s.name AS skill_name
         FROM learning_topics lt
         INNER JOIN learning_categories lc ON lc.id = lt.category_id
         INNER JOIN skills s ON s.id = lt.skill_id
         ORDER BY lt.display_order ASC`
      )
      .all() as any[];

    const lessonRows = db.prepare(`SELECT topic_id FROM learning_lessons`).all() as Array<{
      topic_id: string;
    }>;
    const lessonSet = new Set(lessonRows.map((l) => l.topic_id));

    const exRows = db
      .prepare(`SELECT topic_id, status FROM learning_exercises`)
      .all() as Array<{ topic_id: string; status: string }>;

    const exCountMap = new Map<string, { total: number; published: number }>();
    for (const ex of exRows) {
      const cur = exCountMap.get(ex.topic_id) || { total: 0, published: 0 };
      cur.total += 1;
      if (ex.status === 'published') cur.published += 1;
      exCountMap.set(ex.topic_id, cur);
    }

    let list = topics.map((t) => {
      const counts = exCountMap.get(t.id) || { total: 0, published: 0 };
      return {
        ...t,
        estimated_minutes: Number(t.estimated_minutes),
        display_order: Number(t.display_order),
        required_exercises_count: Number(t.required_exercises_count),
        ai_assisted: intToBool(t.ai_assisted),
        has_lesson: lessonSet.has(t.id),
        exercises_total: counts.total,
        exercises_published: counts.published,
      };
    });

    if (filters.category && filters.category !== 'all') {
      list = list.filter(
        (t) =>
          t.category_code === filters.category ||
          t.category_id === filters.category ||
          t.category_name === filters.category
      );
    }
    if (filters.status && filters.status !== 'all') {
      list = list.filter((t) => t.status === filters.status);
    }
    if (filters.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (t) =>
          t.title.toLowerCase().includes(q) ||
          t.short_description.toLowerCase().includes(q) ||
          t.slug.toLowerCase().includes(q)
      );
    }

    return list;
  }

  static async adminCreateTopic(adminId: string, body: any) {
    const db = getDb();

    const title = (body.title || '').trim();
    const shortDesc = (body.short_description || '').trim();
    if (title.length < 2) {
      throw new DatabaseError('Topic title must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }
    if (shortDesc.length < 10) {
      throw new DatabaseError('Short description must be at least 10 characters.', 400, 'VALIDATION_ERROR');
    }

    const difficulty = body.difficulty || 'beginner';
    if (!['beginner', 'intermediate', 'advanced'].includes(difficulty)) {
      throw new DatabaseError('Difficulty must be beginner, intermediate, or advanced.', 400, 'VALIDATION_ERROR');
    }

    const cat = db
      .prepare(
        `SELECT lc.*, s.skill_code, s.name AS skill_name
         FROM learning_categories lc
         INNER JOIN skills s ON s.id = lc.skill_id
         WHERE lc.id = ? OR lc.category_code = ?
         LIMIT 1`
      )
      .get(body.category_id || '', body.category_code || '') as any;

    if (!cat) {
      throw new DatabaseError(
        'Invalid category. Topics must belong to Data Structures or Algorithms.',
        400,
        'INVALID_LEARNING_CATEGORY'
      );
    }

    const skillCode = body.skill_code || cat.skill_code;
    this.validateCategoryAndSkill({
      categoryCode: cat.category_code,
      skillCode,
    });

    const slug =
      (body.slug || '')
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, '-') ||
      `${cat.category_code === 'DATA_STRUCTURES' ? 'ds' : 'algo'}-${title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')}-${Date.now().toString().slice(-4)}`;

    const topicId = generateUuid();
    const now = nowIso();

    try {
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO learning_topics (
             id, category_id, skill_id, slug, title, short_description, difficulty,
             estimated_minutes, display_order, status, required_exercises_count,
             source_attribution, license_notes, ai_assisted, created_by, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          topicId,
          cat.id,
          cat.skill_id,
          slug,
          title,
          shortDesc,
          difficulty,
          Math.min(240, Math.max(5, Number(body.estimated_minutes || 25))),
          Number(body.display_order || 100),
          Math.min(20, Math.max(0, Number(body.required_exercises_count ?? 1))),
          body.source_attribution?.trim() || 'CareerPath AI Institutional Curriculum',
          body.license_notes?.trim() || 'Original educational curriculum authored for CareerPath AI',
          toIntBool(Boolean(body.ai_assisted)),
          adminId,
          now,
          now
        );

        db.prepare(
          `INSERT INTO learning_content_reviews (id, entity_type, entity_id, reviewer_id, action, comments, created_at)
           VALUES (?, 'topic', ?, ?, 'edited', 'Topic created in draft status.', ?)`
        ).run(generateUuid(), topicId, adminId, now);
      });
      tx();
    } catch (err: any) {
      throw new DatabaseError(`Failed to create learning topic: ${err?.message || err}`, 400);
    }

    const created = db.prepare(`SELECT * FROM learning_topics WHERE id = ?`).get(topicId) as any;
    return { ...created, ai_assisted: intToBool(created.ai_assisted) };
  }

  static async adminUpdateTopic(adminId: string, topicId: string, body: any) {
    const db = getDb();
    const existing = db.prepare(`SELECT * FROM learning_topics WHERE id = ?`).get(topicId) as any;
    if (!existing) {
      throw new DatabaseError('Learning topic not found.', 404, 'NOT_FOUND');
    }

    const now = nowIso();
    const sets: string[] = ['updated_at = ?'];
    const values: any[] = [now];

    if (body.title !== undefined) {
      if (String(body.title).trim().length < 2) {
        throw new DatabaseError('Topic title must be at least 2 characters.', 400, 'VALIDATION_ERROR');
      }
      sets.push('title = ?');
      values.push(String(body.title).trim());
    }
    if (body.short_description !== undefined) {
      if (String(body.short_description).trim().length < 10) {
        throw new DatabaseError('Short description must be at least 10 characters.', 400, 'VALIDATION_ERROR');
      }
      sets.push('short_description = ?');
      values.push(String(body.short_description).trim());
    }
    if (body.difficulty !== undefined) {
      if (!['beginner', 'intermediate', 'advanced'].includes(body.difficulty)) {
        throw new DatabaseError('Invalid difficulty level.', 400, 'VALIDATION_ERROR');
      }
      sets.push('difficulty = ?');
      values.push(body.difficulty);
    }
    if (body.estimated_minutes !== undefined) {
      sets.push('estimated_minutes = ?');
      values.push(Math.min(240, Math.max(5, Number(body.estimated_minutes))));
    }
    if (body.required_exercises_count !== undefined) {
      sets.push('required_exercises_count = ?');
      values.push(Math.min(20, Math.max(0, Number(body.required_exercises_count))));
    }
    if (body.source_attribution !== undefined) {
      sets.push('source_attribution = ?');
      values.push(String(body.source_attribution).trim());
    }

    if (body.category_id && body.category_id !== existing.category_id) {
      const cat = db
        .prepare(
          `SELECT lc.id, lc.category_code, lc.skill_id, s.skill_code
           FROM learning_categories lc
           INNER JOIN skills s ON s.id = lc.skill_id
           WHERE lc.id = ?`
        )
        .get(body.category_id) as any;
      if (!cat) {
        throw new DatabaseError('Invalid learning category.', 400, 'INVALID_LEARNING_CATEGORY');
      }
      this.validateCategoryAndSkill({
        categoryCode: cat.category_code,
        skillCode: cat.skill_code,
      });
      sets.push('category_id = ?', 'skill_id = ?');
      values.push(cat.id, cat.skill_id);
    }

    const tx = db.transaction(() => {
      values.push(topicId);
      db.prepare(`UPDATE learning_topics SET ${sets.join(', ')} WHERE id = ?`).run(...values);

      if (Array.isArray(body.prerequisite_topic_ids)) {
        db.prepare(`DELETE FROM learning_topic_prerequisites WHERE topic_id = ?`).run(topicId);
        const insPrereq = db.prepare(
          `INSERT INTO learning_topic_prerequisites (topic_id, prerequisite_topic_id, relationship_type, created_at)
           VALUES (?, ?, 'prerequisite', ?)`
        );
        for (const pid of body.prerequisite_topic_ids) {
          if (pid && pid !== topicId) {
            insPrereq.run(topicId, pid, now);
          }
        }
      }

      db.prepare(
        `INSERT INTO learning_content_reviews (id, entity_type, entity_id, reviewer_id, action, comments, created_at)
         VALUES (?, 'topic', ?, ?, 'edited', 'Updated topic metadata.', ?)`
      ).run(generateUuid(), topicId, adminId, now);
    });
    tx();

    const updated = db.prepare(`SELECT * FROM learning_topics WHERE id = ?`).get(topicId) as any;
    return { ...updated, ai_assisted: intToBool(updated.ai_assisted) };
  }

  static async adminGetTopicContent(topicId: string) {
    const db = getDb();

    const topic = db
      .prepare(
        `SELECT lt.*, lc.category_code, lc.name AS category_name, s.skill_code, s.name AS skill_name
         FROM learning_topics lt
         INNER JOIN learning_categories lc ON lc.id = lt.category_id
         INNER JOIN skills s ON s.id = lt.skill_id
         WHERE lt.id = ?`
      )
      .get(topicId) as any;

    if (!topic) {
      throw new DatabaseError('Learning topic not found.', 404, 'NOT_FOUND');
    }

    const lessonRaw = db
      .prepare(`SELECT * FROM learning_lessons WHERE topic_id = ?`)
      .get(topicId) as any;

    const prereqs = db
      .prepare(
        `SELECT prerequisite_topic_id, relationship_type
         FROM learning_topic_prerequisites
         WHERE topic_id = ?`
      )
      .all(topicId) as any[];

    const exercises = db
      .prepare(`SELECT * FROM learning_exercises WHERE topic_id = ? ORDER BY display_order ASC`)
      .all(topicId) as any[];

    const exIds = exercises.map((e) => e.id);
    const optMap = new Map<string, any[]>();
    const keyMap = new Map<string, any>();

    if (exIds.length > 0) {
      const placeholders = exIds.map(() => '?').join(',');
      const options = db
        .prepare(
          `SELECT * FROM learning_exercise_options WHERE exercise_id IN (${placeholders}) ORDER BY display_order ASC`
        )
        .all(...exIds) as any[];

      for (const o of options) {
        const list = optMap.get(o.exercise_id) || [];
        list.push({
          ...o,
          is_correct: intToBool(o.is_correct),
          display_order: Number(o.display_order),
        });
        optMap.set(o.exercise_id, list);
      }

      const keys = db
        .prepare(`SELECT * FROM learning_exercise_keys WHERE exercise_id IN (${placeholders})`)
        .all(...exIds) as any[];
      for (const k of keys) {
        keyMap.set(k.exercise_id, {
          ...k,
          case_sensitive: intToBool(k.case_sensitive),
        });
      }
    }

    const reviews = db
      .prepare(
        `SELECT lcr.*, p.full_name AS reviewer_name
         FROM learning_content_reviews lcr
         LEFT JOIN profiles p ON p.id = lcr.reviewer_id
         WHERE lcr.entity_type = 'topic' AND lcr.entity_id = ?
         ORDER BY lcr.created_at DESC
         LIMIT 15`
      )
      .all(topicId) as any[];

    return {
      topic: {
        ...topic,
        ai_assisted: intToBool(topic.ai_assisted),
        prerequisite_topic_ids: prereqs.map((p) => p.prerequisite_topic_id),
      },
      lesson: deserializeLesson(lessonRaw),
      exercises: exercises.map((ex) => ({
        ...ex,
        ai_assisted: intToBool(ex.ai_assisted),
        sample_cases: parseJsonSafe<any[]>(ex.sample_cases, []),
        options: optMap.get(ex.id) || [],
        key: keyMap.get(ex.id) || null,
      })),
      reviews: reviews.map((r) => ({
        ...r,
        profiles: r.reviewer_name ? { full_name: r.reviewer_name } : null,
      })),
    };
  }

  static async adminUpsertTopicLesson(adminId: string, topicId: string, body: any) {
    const db = getDb();
    const topic = db.prepare(`SELECT * FROM learning_topics WHERE id = ?`).get(topicId) as any;
    if (!topic) {
      throw new DatabaseError('Learning topic not found.', 404, 'NOT_FOUND');
    }

    const intro = (body.introduction || '').trim();
    const concept = (body.concept_explanation || '').trim();
    const howItWorks = (body.how_it_works || '').trim();
    if (intro.length < 10 || concept.length < 10 || howItWorks.length < 10) {
      throw new DatabaseError(
        'Introduction, concept explanation, and how-it-works sections must each be at least 10 characters.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const now = nowIso();
    let transitionedToReview = false;

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO learning_lessons (
           id, topic_id, introduction, learning_objectives, concept_explanation,
           how_it_works, step_by_step_explanation, pseudocode, python_implementation,
           worked_example, time_complexity, space_complexity, common_mistakes,
           important_observations, source_provenance, updated_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (topic_id) DO UPDATE SET
           introduction = excluded.introduction,
           learning_objectives = excluded.learning_objectives,
           concept_explanation = excluded.concept_explanation,
           how_it_works = excluded.how_it_works,
           step_by_step_explanation = excluded.step_by_step_explanation,
           pseudocode = excluded.pseudocode,
           python_implementation = excluded.python_implementation,
           worked_example = excluded.worked_example,
           time_complexity = excluded.time_complexity,
           space_complexity = excluded.space_complexity,
           common_mistakes = excluded.common_mistakes,
           important_observations = excluded.important_observations,
           source_provenance = excluded.source_provenance,
           updated_by = excluded.updated_by,
           updated_at = excluded.updated_at`
      ).run(
        generateUuid(),
        topicId,
        intro,
        toJsonString(Array.isArray(body.learning_objectives) ? body.learning_objectives : [], '[]'),
        concept,
        howItWorks,
        toJsonString(
          Array.isArray(body.step_by_step_explanation) ? body.step_by_step_explanation : [],
          '[]'
        ),
        String(body.pseudocode || ''),
        String(body.python_implementation || ''),
        toJsonString(body.worked_example || {}, '{}'),
        toJsonString(body.time_complexity || {}, '{}'),
        toJsonString(body.space_complexity || {}, '{}'),
        toJsonString(Array.isArray(body.common_mistakes) ? body.common_mistakes : [], '[]'),
        toJsonString(
          Array.isArray(body.important_observations) ? body.important_observations : [],
          '[]'
        ),
        body.source_provenance?.trim() ||
          topic.source_attribution ||
          'CareerPath AI Institutional Curriculum',
        adminId,
        now,
        now
      );

      if (topic.status === 'published') {
        db.prepare(
          `UPDATE learning_topics SET status = 'pending_review', updated_at = ? WHERE id = ?`
        ).run(now, topicId);
        transitionedToReview = true;
      }

      db.prepare(
        `INSERT INTO learning_content_reviews (id, entity_type, entity_id, reviewer_id, action, comments, created_at)
         VALUES (?, 'topic', ?, ?, ?, ?, ?)`
      ).run(
        generateUuid(),
        topicId,
        adminId,
        transitionedToReview ? 'submitted_for_review' : 'edited',
        transitionedToReview
          ? 'Published lesson edited; topic returned to pending_review for re-approval.'
          : 'Lesson content updated.',
        now
      );
    });
    tx();

    const savedRaw = db.prepare(`SELECT * FROM learning_lessons WHERE topic_id = ?`).get(topicId);
    return { lesson: deserializeLesson(savedRaw), transitioned_to_review: transitionedToReview };
  }

  static async adminTransitionTopicStatus(
    adminId: string,
    topicId: string,
    targetAction: 'submit_review' | 'publish' | 'unpublish' | 'archive',
    comments?: string
  ) {
    const db = getDb();
    const topic = db.prepare(`SELECT * FROM learning_topics WHERE id = ?`).get(topicId) as any;
    if (!topic) {
      throw new DatabaseError('Learning topic not found.', 404, 'NOT_FOUND');
    }

    let nextStatus: LearningTopicStatus = topic.status;
    let auditAction = 'edited';

    if (targetAction === 'submit_review') {
      nextStatus = 'pending_review';
      auditAction = 'submitted_for_review';
    } else if (targetAction === 'publish') {
      const lesson = db
        .prepare(`SELECT id FROM learning_lessons WHERE topic_id = ?`)
        .get(topicId);
      if (!lesson) {
        throw new DatabaseError(
          'Cannot publish topic before saving a complete structured lesson.',
          400,
          'LESSON_REQUIRED_FOR_PUBLISH'
        );
      }
      nextStatus = 'published';
      auditAction = 'published';
    } else if (targetAction === 'unpublish') {
      nextStatus = 'draft';
      auditAction = 'unpublished';
    } else if (targetAction === 'archive') {
      nextStatus = 'archived';
      auditAction = 'archived';
    }

    const now = nowIso();
    const tx = db.transaction(() => {
      if (nextStatus === 'published') {
        db.prepare(
          `UPDATE learning_topics
           SET status = ?, reviewed_by = ?, reviewed_at = ?, published_at = ?, updated_at = ?
           WHERE id = ?`
        ).run(nextStatus, adminId, now, now, now, topicId);
      } else {
        db.prepare(`UPDATE learning_topics SET status = ?, updated_at = ? WHERE id = ?`).run(
          nextStatus,
          now,
          topicId
        );
      }

      db.prepare(
        `INSERT INTO learning_content_reviews (id, entity_type, entity_id, reviewer_id, action, comments, created_at)
         VALUES (?, 'topic', ?, ?, ?, ?, ?)`
      ).run(
        generateUuid(),
        topicId,
        adminId,
        auditAction,
        comments?.trim() || `Topic status transitioned to ${nextStatus}.`,
        now
      );
    });
    tx();

    const updated = db.prepare(`SELECT * FROM learning_topics WHERE id = ?`).get(topicId) as any;
    return { ...updated, ai_assisted: intToBool(updated.ai_assisted) };
  }

  static async adminCreateExercise(adminId: string, topicId: string, body: any) {
    const db = getDb();
    const topic = db
      .prepare(`SELECT id, skill_id FROM learning_topics WHERE id = ?`)
      .get(topicId) as { id: string; skill_id: string } | undefined;

    if (!topic) {
      throw new DatabaseError('Learning topic not found.', 404, 'NOT_FOUND');
    }

    const exType = body.exercise_type as ExerciseType;
    if (!['multiple_choice', 'output_prediction', 'code_reading', 'problem_solving'].includes(exType)) {
      throw new DatabaseError('Unsupported exercise type.', 400, 'VALIDATION_ERROR');
    }

    const difficulty = body.difficulty || 'easy';
    if (!['easy', 'medium', 'hard'].includes(difficulty)) {
      throw new DatabaseError('Invalid exercise difficulty.', 400, 'VALIDATION_ERROR');
    }

    const title = (body.title || '').trim();
    const statement = (body.question_statement || '').trim();
    const explanation = (body.explanation || '').trim();
    if (title.length < 3 || statement.length < 5 || explanation.length < 5) {
      throw new DatabaseError(
        'Exercise title, question statement, and explanation are required.',
        400,
        'VALIDATION_ERROR'
      );
    }

    const evalMode: ExerciseEvaluationMode =
      exType === 'problem_solving' ? 'manual_practice' : 'objective_key';

    const options = Array.isArray(body.options) ? body.options : [];
    if (evalMode === 'objective_key') {
      if (options.length > 0) {
        if (options.length !== 4) {
          throw new DatabaseError('Objective multiple-choice exercises must have exactly 4 options.', 400, 'VALIDATION_ERROR');
        }
        const correctCount = options.filter((o: any) => Boolean(o.is_correct)).length;
        if (correctCount !== 1) {
          throw new DatabaseError('Objective exercises must have exactly 1 correct option.', 400, 'VALIDATION_ERROR');
        }
      } else if (!(body.expected_answer_text || '').trim()) {
        throw new DatabaseError(
          'Objective exercises without multiple-choice options must specify expected_answer_text.',
          400,
          'VALIDATION_ERROR'
        );
      }
    }

    const status: LearningTopicStatus = ['draft', 'pending_review', 'published', 'archived'].includes(
      body.status
    )
      ? body.status
      : 'draft';

    const exId = generateUuid();
    const now = nowIso();

    try {
      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO learning_exercises (
             id, topic_id, skill_id, exercise_type, title, question_statement,
             code_snippet, input_format, sample_cases, difficulty, evaluation_mode,
             status, display_order, source_provenance, ai_assisted, created_by, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          exId,
          topicId,
          topic.skill_id,
          exType,
          title,
          statement,
          body.code_snippet || null,
          body.input_format || null,
          toJsonString(Array.isArray(body.sample_cases) ? body.sample_cases : [], '[]'),
          difficulty,
          evalMode,
          status,
          Number(body.display_order || 1),
          body.source_provenance?.trim() || 'CareerPath AI Institutional Curriculum',
          toIntBool(Boolean(body.ai_assisted)),
          adminId,
          now,
          now
        );

        if (options.length === 4) {
          const labels = ['A', 'B', 'C', 'D'];
          const optStmt = db.prepare(
            `INSERT INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          );
          options.forEach((opt: any, idx: number) => {
            optStmt.run(
              generateUuid(),
              exId,
              opt.option_label || labels[idx],
              String(opt.option_text || '').trim(),
              toIntBool(Boolean(opt.is_correct)),
              idx + 1,
              now
            );
          });
        }

        db.prepare(
          `INSERT INTO learning_exercise_keys (exercise_id, expected_answer_text, case_sensitive, reference_solution_python, explanation, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(
          exId,
          body.expected_answer_text?.trim() || null,
          toIntBool(Boolean(body.case_sensitive)),
          body.reference_solution_python || null,
          explanation,
          now
        );
      });
      tx();
    } catch (err: any) {
      throw new DatabaseError(`Failed to create learning exercise: ${err?.message || err}`, 400);
    }

    const created = db.prepare(`SELECT * FROM learning_exercises WHERE id = ?`).get(exId) as any;
    return {
      ...created,
      ai_assisted: intToBool(created.ai_assisted),
      sample_cases: parseJsonSafe<any[]>(created.sample_cases, []),
    };
  }

  static async adminUpdateExercise(adminId: string, exerciseId: string, body: any) {
    const db = getDb();
    const existing = db
      .prepare(`SELECT * FROM learning_exercises WHERE id = ?`)
      .get(exerciseId) as any;

    if (!existing) {
      throw new DatabaseError('Learning exercise not found.', 404, 'NOT_FOUND');
    }

    const now = nowIso();
    const sets: string[] = ['updated_at = ?'];
    const values: any[] = [now];

    if (body.title !== undefined) {
      sets.push('title = ?');
      values.push(String(body.title).trim());
    }
    if (body.question_statement !== undefined) {
      sets.push('question_statement = ?');
      values.push(String(body.question_statement).trim());
    }
    if (body.code_snippet !== undefined) {
      sets.push('code_snippet = ?');
      values.push(body.code_snippet);
    }
    if (body.input_format !== undefined) {
      sets.push('input_format = ?');
      values.push(body.input_format);
    }
    if (body.sample_cases !== undefined) {
      sets.push('sample_cases = ?');
      values.push(toJsonString(body.sample_cases, '[]'));
    }
    if (body.difficulty !== undefined) {
      sets.push('difficulty = ?');
      values.push(body.difficulty);
    }
    if (body.status !== undefined) {
      if (!['draft', 'pending_review', 'published', 'archived'].includes(body.status)) {
        throw new DatabaseError('Invalid exercise status.', 400, 'VALIDATION_ERROR');
      }
      sets.push('status = ?');
      values.push(body.status);
    }

    const tx = db.transaction(() => {
      values.push(exerciseId);
      db.prepare(`UPDATE learning_exercises SET ${sets.join(', ')} WHERE id = ?`).run(...values);

      if (Array.isArray(body.options) && body.options.length === 4) {
        const correctCount = body.options.filter((o: any) => Boolean(o.is_correct)).length;
        if (correctCount !== 1) {
          throw new DatabaseError('Objective exercises require exactly 1 correct option.', 400, 'VALIDATION_ERROR');
        }
        db.prepare(`DELETE FROM learning_exercise_options WHERE exercise_id = ?`).run(exerciseId);
        const labels = ['A', 'B', 'C', 'D'];
        const optStmt = db.prepare(
          `INSERT INTO learning_exercise_options (id, exercise_id, option_label, option_text, is_correct, display_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        );
        body.options.forEach((opt: any, idx: number) => {
          optStmt.run(
            generateUuid(),
            exerciseId,
            opt.option_label || labels[idx],
            String(opt.option_text || '').trim(),
            toIntBool(Boolean(opt.is_correct)),
            idx + 1,
            now
          );
        });
      }

      if (
        body.explanation !== undefined ||
        body.expected_answer_text !== undefined ||
        body.reference_solution_python !== undefined
      ) {
        const keySets: string[] = ['updated_at = ?'];
        const keyVals: any[] = [now];
        if (body.explanation !== undefined) {
          keySets.push('explanation = ?');
          keyVals.push(String(body.explanation).trim());
        }
        if (body.expected_answer_text !== undefined) {
          keySets.push('expected_answer_text = ?');
          keyVals.push(body.expected_answer_text);
        }
        if (body.reference_solution_python !== undefined) {
          keySets.push('reference_solution_python = ?');
          keyVals.push(body.reference_solution_python);
        }
        keyVals.push(exerciseId);
        db.prepare(`UPDATE learning_exercise_keys SET ${keySets.join(', ')} WHERE exercise_id = ?`).run(
          ...keyVals
        );
      }

      db.prepare(
        `INSERT INTO learning_content_reviews (id, entity_type, entity_id, reviewer_id, action, comments, created_at)
         VALUES (?, 'exercise', ?, ?, 'edited', 'Exercise updated (historical student snapshots remain preserved).', ?)`
      ).run(generateUuid(), exerciseId, adminId, now);
    });
    tx();

    const refreshed = db
      .prepare(`SELECT * FROM learning_exercises WHERE id = ?`)
      .get(exerciseId) as any;
    return {
      ...refreshed,
      ai_assisted: intToBool(refreshed.ai_assisted),
      sample_cases: parseJsonSafe<any[]>(refreshed.sample_cases, []),
    };
  }

  static async adminGenerateLearningDraft(
    adminId: string,
    params: {
      topicId: string;
      draftType: 'lesson' | 'exercise';
      exerciseType?: ExerciseType;
      difficulty?: 'easy' | 'medium' | 'hard';
      notes?: string;
    }
  ) {
    const apiKey = getConfiguredGeminiApiKey();
    if (!apiKey) {
      throw new DatabaseError(
        'GEMINI_API_KEY is not configured on the local server (.env). Existing published learning content remains available offline; set GEMINI_API_KEY in .env to enable AI drafting.',
        400,
        'GEMINI_API_KEY_MISSING'
      );
    }

    const db = getDb();
    const topic = db
      .prepare(
        `SELECT lt.*, lc.category_code, lc.name AS category_name, s.skill_code, s.name AS skill_name
         FROM learning_topics lt
         INNER JOIN learning_categories lc ON lc.id = lt.category_id
         INNER JOIN skills s ON s.id = lt.skill_id
         WHERE lt.id = ?`
      )
      .get(params.topicId) as any;

    if (!topic) {
      throw new DatabaseError('Learning topic not found.', 404, 'NOT_FOUND');
    }

    const modelName = getConfiguredGeminiModel();
    const domainName = topic.category_name || topic.skill_name || 'Algorithms';

    if (params.draftType === 'lesson') {
      const response = await generateGeminiContentWithRetry(
        {
          model: modelName,
        contents: `Draft a rigorous undergraduate Computer Science lesson for the topic "${topic.title}" under "${domainName}".
Use Python 3 for code examples. Include accurate Best, Average, and Worst time complexity and Auxiliary/Total space complexity without inventing unproven bounds.
${params.notes ? `Additional admin guidance: ${params.notes}` : ''}`,
        config: {
          systemInstruction:
            'You are a senior CS professor writing verified educational lessons strictly in JSON matching the responseSchema.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              introduction: { type: Type.STRING },
              learning_objectives: { type: Type.ARRAY, items: { type: Type.STRING } },
              concept_explanation: { type: Type.STRING },
              how_it_works: { type: Type.STRING },
              step_by_step_explanation: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    step_number: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    detail: { type: Type.STRING },
                  },
                  required: ['step_number', 'title', 'detail'],
                },
              },
              pseudocode: { type: Type.STRING },
              python_implementation: { type: Type.STRING },
              worked_example: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  input: { type: Type.STRING },
                  expected_output: { type: Type.STRING },
                  walkthrough: { type: Type.STRING },
                },
                required: ['title', 'input', 'expected_output', 'walkthrough'],
              },
              time_complexity: {
                type: Type.OBJECT,
                properties: {
                  best: { type: Type.STRING },
                  average: { type: Type.STRING },
                  worst: { type: Type.STRING },
                  notes: { type: Type.STRING },
                },
                required: ['best', 'average', 'worst'],
              },
              space_complexity: {
                type: Type.OBJECT,
                properties: {
                  auxiliary: { type: Type.STRING },
                  total: { type: Type.STRING },
                  notes: { type: Type.STRING },
                },
                required: ['auxiliary', 'total'],
              },
              common_mistakes: { type: Type.ARRAY, items: { type: Type.STRING } },
              important_observations: { type: Type.ARRAY, items: { type: Type.STRING } },
            },
            required: [
              'introduction',
              'learning_objectives',
              'concept_explanation',
              'how_it_works',
              'step_by_step_explanation',
              'pseudocode',
              'python_implementation',
              'worked_example',
              'time_complexity',
              'space_complexity',
              'common_mistakes',
              'important_observations',
            ],
          },
        },
        },
        { apiKey, contextLabel: 'Gemini learning lesson draft' }
      );

      const draftJson = parseGeminiJsonResponse<any>(
        response.text,
        'Gemini learning lesson draft'
      );
      db.prepare(
        `UPDATE learning_topics SET status = 'pending_review', ai_assisted = 1, updated_at = ? WHERE id = ?`
      ).run(nowIso(), topic.id);

      const saved = await this.adminUpsertTopicLesson(adminId, topic.id, {
        ...draftJson,
        source_provenance: `AI-Assisted Draft via Google Gemini (${modelName}) — Pending Admin Review`,
      });

      return {
        draft_type: 'lesson',
        staged_status: 'pending_review',
        lesson: saved.lesson,
      };
    }

    const exType: ExerciseType = params.exerciseType || 'multiple_choice';
    const diff = params.difficulty || 'medium';

    const response = await generateGeminiContentWithRetry(
      {
        model: modelName,
      contents: `Draft 1 rigorous ${exType} exercise for topic "${topic.title}" (${domainName}) at ${diff} difficulty using Python 3.
If multiple_choice/output_prediction/code_reading, provide 4 distinct options A–D with exactly 1 is_correct=true.
If problem_solving, provide input_format, sample_cases, and reference_solution_python.`,
      config: {
        systemInstruction:
          'You are a CS instructor drafting a practice exercise strictly adhering to the JSON schema.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            question_statement: { type: Type.STRING },
            code_snippet: { type: Type.STRING },
            input_format: { type: Type.STRING },
            explanation: { type: Type.STRING },
            reference_solution_python: { type: Type.STRING },
            options: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  option_label: { type: Type.STRING, enum: ['A', 'B', 'C', 'D'] },
                  option_text: { type: Type.STRING },
                  is_correct: { type: Type.BOOLEAN },
                },
                required: ['option_label', 'option_text', 'is_correct'],
              },
            },
          },
          required: ['title', 'question_statement', 'explanation'],
        },
      },
    },
      { apiKey, contextLabel: 'Gemini learning exercise draft' }
    );

    const exDraft = parseGeminiJsonResponse<any>(
      response.text,
      'Gemini learning exercise draft'
    );
    const stagedEx = await this.adminCreateExercise(adminId, topic.id, {
      exercise_type: exType,
      title: exDraft.title || `${topic.title} AI Practice Draft`,
      question_statement: exDraft.question_statement,
      code_snippet: exDraft.code_snippet || null,
      input_format: exDraft.input_format || null,
      difficulty: diff,
      status: 'pending_review',
      ai_assisted: true,
      source_provenance: `AI-Assisted Exercise Draft via Google Gemini (${modelName}) — Pending Admin Review`,
      explanation: exDraft.explanation,
      reference_solution_python: exDraft.reference_solution_python || null,
      options: exType === 'problem_solving' ? [] : exDraft.options || [],
    });

    return {
      draft_type: 'exercise',
      staged_status: 'pending_review',
      exercise: stagedEx,
    };
  }
}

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
  ActiveAttemptPayload,
  AnswerReviewItem,
  AssessmentReadinessReport,
  AssessmentTemplateStatus,
  AssessmentType,
  AttemptResultPayload,
  CreateAssessmentInput,
  SkillScoreResult,
  StudentSafeAttemptQuestion,
  StudentSafeOption,
} from '../types/assessments';
import { QuestionSelectionService } from './questionSelectionService';
import { SystemSettingsService } from './systemSettingsService';

const NEAR_DEADLINE_GRACE_MS = 5000;

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export class AssessmentService {
  /**
   * Checks whether a student has any overdue in_progress attempts and auto-finalizes them as 'expired'.
   */
  private static expireOverdueAttemptsForStudent(studentId: string): void {
    const db = getDb();
    const activeRows = db
      .prepare(
        `SELECT id, deadline_at FROM assessment_attempts WHERE student_id = ? AND status = 'in_progress'`
      )
      .all(studentId) as Array<{ id: string; deadline_at: string }>;

    const nowMs = Date.now();
    for (const row of activeRows) {
      const deadlineMs = new Date(row.deadline_at).getTime();
      if (Number.isFinite(deadlineMs) && nowMs > deadlineMs) {
        this.finalizeAttemptAtomic(row.id, 'expired');
      }
    }
  }

  /**
   * Atomically and idempotently grades and finalizes an in-progress attempt inside a SQLite transaction.
   */
  private static finalizeAttemptAtomic(
    attemptId: string,
    targetStatus: 'submitted' | 'expired'
  ): void {
    const db = getDb();

    const tx = db.transaction(() => {
      const attempt = db
        .prepare(`SELECT * FROM assessment_attempts WHERE id = ?`)
        .get(attemptId) as any;

      if (!attempt) {
        throw new DatabaseError('Assessment attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
      }

      // Idempotent guard: already finalized
      if (attempt.status !== 'in_progress') {
        return;
      }

      const questions = db
        .prepare(
          `SELECT aq.id, aq.source_question_id, aq.skill_id, aq.skill_name, aq.correct_answer_snapshot,
                  aq.marks_snapshot, s.skill_code, s.display_order AS skill_display_order
           FROM assessment_questions aq
           INNER JOIN skills s ON s.id = aq.skill_id
           WHERE aq.assessment_attempt_id = ?
           ORDER BY aq.display_order ASC`
        )
        .all(attemptId) as Array<{
          id: string;
          source_question_id: string;
          skill_id: string;
          skill_name: string;
          correct_answer_snapshot: string;
          marks_snapshot: number;
          skill_code: string;
          skill_display_order: number;
        }>;

      const answerRows = db
        .prepare(
          `SELECT id, assessment_question_id, selected_option_id, selected_option_label
           FROM student_answers
           WHERE assessment_attempt_id = ?`
        )
        .all(attemptId) as Array<{
          id: string;
          assessment_question_id: string;
          selected_option_id: string | null;
          selected_option_label: string | null;
        }>;

      const answerByQ = new Map(answerRows.map((a) => [a.assessment_question_id, a]));
      const now = nowIso();

      const updateAnswerStmt = db.prepare(
        `UPDATE student_answers SET is_correct = ?, marks_awarded = ?, updated_at = ? WHERE id = ?`
      );
      const bumpAnsweredHistoryStmt = db.prepare(
        `UPDATE question_attempt_history SET times_answered = times_answered + 1, updated_at = ? WHERE student_id = ? AND question_id = ?`
      );

      const skillBuckets = new Map<string, SkillScoreResult & { _order: number }>();
      let totalMarks = 0;
      let obtainedMarks = 0;
      let attemptedCount = 0;
      let correctCount = 0;
      let incorrectCount = 0;
      let unansweredCount = 0;

      for (const q of questions) {
        const marks = Number(q.marks_snapshot || 1);
        totalMarks += marks;

        if (!skillBuckets.has(q.skill_id)) {
          skillBuckets.set(q.skill_id, {
            skill_id: q.skill_id,
            skill_code: q.skill_code,
            skill_name: q.skill_name,
            total_questions: 0,
            attempted_questions: 0,
            correct_count: 0,
            incorrect_count: 0,
            unanswered_count: 0,
            total_marks: 0,
            obtained_marks: 0,
            percentage: 0,
            _order: Number(q.skill_display_order || 99),
          });
        }
        const bucket = skillBuckets.get(q.skill_id)!;
        bucket.total_questions += 1;
        bucket.total_marks = round2(bucket.total_marks + marks);

        const ans = answerByQ.get(q.id);
        const selLabel = ans?.selected_option_label?.trim().toUpperCase() || null;

        if (!ans || !selLabel) {
          unansweredCount += 1;
          bucket.unanswered_count += 1;
          if (ans) {
            updateAnswerStmt.run(0, 0, now, ans.id);
          }
        } else {
          attemptedCount += 1;
          bucket.attempted_questions += 1;
          const isCorrect =
            selLabel === (q.correct_answer_snapshot || '').trim().toUpperCase();
          const awarded = isCorrect ? marks : 0;

          if (isCorrect) {
            correctCount += 1;
            obtainedMarks += marks;
            bucket.correct_count += 1;
            bucket.obtained_marks = round2(bucket.obtained_marks + marks);
          } else {
            incorrectCount += 1;
            bucket.incorrect_count += 1;
          }

          updateAnswerStmt.run(toIntBool(isCorrect), awarded, now, ans.id);
          bumpAnsweredHistoryStmt.run(now, attempt.student_id, q.source_question_id);
        }
      }

      const skillResults: SkillScoreResult[] = Array.from(skillBuckets.values())
        .sort((a, b) => a._order - b._order)
        .map(({ _order, ...b }) => ({
          ...b,
          percentage: b.total_marks > 0 ? round2((b.obtained_marks / b.total_marks) * 100) : 0,
        }));

      const totalMarksRounded = round2(totalMarks);
      const obtainedMarksRounded = round2(obtainedMarks);
      const percentage =
        totalMarksRounded > 0 ? round2((obtainedMarksRounded / totalMarksRounded) * 100) : 0;
      const passingPct = Number(attempt.passing_percentage ?? 60);
      const isPassed = percentage >= passingPct;

      db.prepare(
        `UPDATE assessment_attempts
         SET status = ?,
             submitted_at = COALESCE(submitted_at, ?),
             finalized_at = ?,
             total_marks = ?,
             obtained_marks = ?,
             percentage = ?,
             is_passed = ?,
             attempted_questions = ?,
             correct_count = ?,
             incorrect_count = ?,
             unanswered_count = ?,
             skill_results = ?,
             updated_at = ?
         WHERE id = ?`
      ).run(
        targetStatus,
        now,
        now,
        totalMarksRounded,
        obtainedMarksRounded,
        percentage,
        toIntBool(isPassed),
        attemptedCount,
        correctCount,
        incorrectCount,
        unansweredCount,
        toJsonString(skillResults, '[]'),
        now,
        attemptId
      );
    });

    tx();
  }

  // ============================================================================
  // ADMIN OPERATIONS
  // ============================================================================

  static async createAssessment(adminUserId: string, input: CreateAssessmentInput) {
    const name = (input.assessment_name || '').trim();
    if (name.length < 3) {
      throw new DatabaseError('Assessment name must be at least 3 characters.', 400, 'VALIDATION_ERROR');
    }

    const validTypes: AssessmentType[] = ['pre', 'post', 'practice'];
    if (!validTypes.includes(input.assessment_type)) {
      throw new DatabaseError('Assessment type must be pre, post, or practice.', 400, 'VALIDATION_ERROR');
    }

    const defaultDuration = SystemSettingsService.getNumericSetting(
      'default_assessment_duration_minutes',
      60
    );
    const defaultPassing = SystemSettingsService.getNumericSetting('default_passing_percentage', 60);

    const durationMinutes = input.duration_minutes ?? defaultDuration;
    if (!Number.isInteger(durationMinutes) || durationMinutes < 30 || durationMinutes > 180) {
      throw new DatabaseError('Duration must be an integer between 30 and 180 minutes.', 400, 'VALIDATION_ERROR');
    }

    const passingPercentage = input.passing_percentage ?? defaultPassing;
    if (Number.isNaN(Number(passingPercentage)) || passingPercentage < 1 || passingPercentage > 100) {
      throw new DatabaseError('Passing percentage must be between 1 and 100.', 400, 'VALIDATION_ERROR');
    }

    const initialStatus: AssessmentTemplateStatus = input.status === 'active' ? 'active' : 'draft';
    const defaultMaxAttempts = input.assessment_type === 'practice' ? null : 1;
    const maxAttempts = input.max_attempts !== undefined ? input.max_attempts : defaultMaxAttempts;
    if (maxAttempts !== null && (!Number.isInteger(maxAttempts) || maxAttempts < 1)) {
      throw new DatabaseError('Max attempts must be a positive integer or null for unlimited.', 400, 'VALIDATION_ERROR');
    }

    const rules = await QuestionSelectionService.getApprovedSkillRules();
    const quotaMap = QuestionSelectionService.validateSkillQuotas(input.skill_quotas, rules);
    const readiness = await QuestionSelectionService.evaluateReadiness(quotaMap, rules);

    if (!readiness.is_ready) {
      const err = new DatabaseError(
        readiness.shortage_summary || 'Insufficient approved active questions across the 6 mandatory skills.',
        409,
        'INSUFFICIENT_APPROVED_QUESTIONS'
      );
      (err as any).readiness = readiness;
      throw err;
    }

    const db = getDb();
    const learningCycleKey = input.learning_cycle_key?.trim() || null;
    const pairedPreId = input.paired_pre_assessment_id?.trim() || null;

    if (pairedPreId) {
      if (input.assessment_type !== 'post') {
        throw new DatabaseError(
          'Only post-assessments may specify a paired_pre_assessment_id.',
          400,
          'VALIDATION_ERROR'
        );
      }
      const preAss = db
        .prepare(`SELECT id, assessment_type FROM assessments WHERE id = ?`)
        .get(pairedPreId) as { id: string; assessment_type: string } | undefined;
      if (!preAss || preAss.assessment_type !== 'pre') {
        throw new DatabaseError(
          'paired_pre_assessment_id must reference an existing pre-assessment.',
          400,
          'VALIDATION_ERROR'
        );
      }
    }

    const assessmentId = generateUuid();
    const now = nowIso();
    const publishedAt = initialStatus === 'active' ? now : null;

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO assessments (
           id, assessment_name, assessment_type, status, duration_minutes, passing_percentage,
           description, max_attempts, learning_cycle_key, paired_pre_assessment_id,
           published_at, created_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        assessmentId,
        name,
        input.assessment_type,
        initialStatus,
        durationMinutes,
        round2(passingPercentage),
        input.description?.trim() || null,
        maxAttempts,
        learningCycleKey,
        pairedPreId,
        publishedAt,
        adminUserId,
        now,
        now
      );

      const assignStmt = db.prepare(
        `INSERT INTO assessment_skill_assignments (id, assessment_id, skill_id, question_count, created_at)
         VALUES (?, ?, ?, ?, ?)`
      );
      for (const r of rules) {
        assignStmt.run(generateUuid(), assessmentId, r.skill_id, quotaMap.get(r.skill_id)!, now);
      }
    });
    tx();

    const created = db.prepare(`SELECT * FROM assessments WHERE id = ?`).get(assessmentId) as any;

    return {
      assessment: created,
      readiness,
    };
  }

  static async listAdminAssessments() {
    const db = getDb();

    const assessments = db
      .prepare(`SELECT * FROM assessments ORDER BY created_at DESC`)
      .all() as any[];

    const assignRows = db
      .prepare(
        `SELECT asa.assessment_id, asa.skill_id, asa.question_count,
                s.skill_code, s.name AS skill_name, s.display_order
         FROM assessment_skill_assignments asa
         INNER JOIN skills s ON s.id = asa.skill_id
         ORDER BY s.display_order ASC`
      )
      .all() as any[];

    const attempts = db
      .prepare(`SELECT id, assessment_id, status, percentage, is_passed FROM assessment_attempts`)
      .all() as any[];

    const rules = await QuestionSelectionService.getApprovedSkillRules();
    const defaultQuotaMap = new Map(rules.map((r) => [r.skill_id, r.minimum_questions]));
    const bankReadiness = await QuestionSelectionService.evaluateReadiness(defaultQuotaMap, rules);

    const assignmentsByAssessment = new Map<string, any[]>();
    for (const row of assignRows) {
      const list = assignmentsByAssessment.get(row.assessment_id) || [];
      list.push(row);
      assignmentsByAssessment.set(row.assessment_id, list);
    }

    const attemptsByAssessment = new Map<string, any[]>();
    for (const a of attempts) {
      const list = attemptsByAssessment.get(a.assessment_id) || [];
      list.push(a);
      attemptsByAssessment.set(a.assessment_id, list);
    }

    const enriched = assessments.map((a) => {
      const skillAssignments = assignmentsByAssessment.get(a.id) || [];
      const totalQuestions = skillAssignments.reduce(
        (sum, s) => sum + Number(s.question_count || 0),
        0
      );

      const list = attemptsByAssessment.get(a.id) || [];
      const completed = list.filter((x) => x.status === 'submitted' || x.status === 'expired');
      const avgPercentage =
        completed.length > 0
          ? round2(
              completed.reduce((s, x) => s + Number(x.percentage || 0), 0) / completed.length
            )
          : null;
      const passCount = completed.filter((x) => intToBool(x.is_passed)).length;

      return {
        id: a.id,
        assessment_name: a.assessment_name,
        assessment_type: a.assessment_type,
        status: a.status,
        duration_minutes: Number(a.duration_minutes),
        passing_percentage: Number(a.passing_percentage ?? 60),
        max_attempts: a.max_attempts !== null && a.max_attempts !== undefined ? Number(a.max_attempts) : null,
        description: a.description ?? null,
        learning_cycle_key: a.learning_cycle_key ?? null,
        paired_pre_assessment_id: a.paired_pre_assessment_id ?? null,
        published_at: a.published_at ?? null,
        created_at: a.created_at,
        updated_at: a.updated_at,
        total_questions: totalQuestions,
        skill_assignments: skillAssignments.map((s) => ({
          skill_id: s.skill_id,
          skill_code: s.skill_code,
          skill_name: s.skill_name,
          question_count: Number(s.question_count),
        })),
        stats: {
          total_attempts: list.length,
          in_progress_count: list.filter((x) => x.status === 'in_progress').length,
          submitted_count: list.filter((x) => x.status === 'submitted').length,
          expired_count: list.filter((x) => x.status === 'expired').length,
          average_percentage: avgPercentage,
          pass_rate_percentage:
            completed.length > 0 ? round2((passCount / completed.length) * 100) : null,
        },
      };
    });

    return {
      assessments: enriched,
      bank_readiness: bankReadiness,
    };
  }

  static async getAssessmentReadiness(assessmentId: string): Promise<AssessmentReadinessReport> {
    const db = getDb();
    const assignments = db
      .prepare(`SELECT skill_id, question_count FROM assessment_skill_assignments WHERE assessment_id = ?`)
      .all(assessmentId) as Array<{ skill_id: string; question_count: number }>;

    if (!assignments || assignments.length !== 6) {
      throw new DatabaseError(
        'Assessment does not have valid assignments for all 6 mandatory skills.',
        400,
        'INVALID_ASSESSMENT_CONFIG'
      );
    }

    const rules = await QuestionSelectionService.getApprovedSkillRules();
    const quotaMap = new Map(assignments.map((a) => [a.skill_id, Number(a.question_count)]));
    return QuestionSelectionService.evaluateReadiness(quotaMap, rules);
  }

  static async updateAssessmentStatus(
    assessmentId: string,
    targetStatus: AssessmentTemplateStatus
  ) {
    const allowed: AssessmentTemplateStatus[] = ['draft', 'active', 'inactive', 'archived'];
    if (!allowed.includes(targetStatus)) {
      throw new DatabaseError('Invalid assessment status.', 400, 'VALIDATION_ERROR');
    }

    const db = getDb();
    const existing = db
      .prepare(`SELECT id, status, published_at FROM assessments WHERE id = ?`)
      .get(assessmentId) as { id: string; status: string; published_at: string | null } | undefined;

    if (!existing) {
      throw new DatabaseError('Assessment not found.', 404, 'NOT_FOUND');
    }

    if (targetStatus === 'active') {
      const readiness = await this.getAssessmentReadiness(assessmentId);
      if (!readiness.is_ready) {
        throw new DatabaseError(
          readiness.shortage_summary || 'Cannot publish assessment due to insufficient approved questions.',
          409,
          'INSUFFICIENT_APPROVED_QUESTIONS'
        );
      }
    }

    const now = nowIso();
    const publishedAt =
      targetStatus === 'active' && !existing.published_at ? now : existing.published_at;

    db.prepare(
      `UPDATE assessments SET status = ?, published_at = ?, updated_at = ? WHERE id = ?`
    ).run(targetStatus, publishedAt, now, assessmentId);

    return db.prepare(`SELECT * FROM assessments WHERE id = ?`).get(assessmentId);
  }

  static async listAssessmentAttempts(assessmentId: string) {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT aa.*, p.full_name, p.student_number, p.degree, p.branch
         FROM assessment_attempts aa
         LEFT JOIN profiles p ON p.id = aa.student_id
         WHERE aa.assessment_id = ?
         ORDER BY aa.started_at DESC`
      )
      .all(assessmentId) as any[];

    return rows.map((row) => ({
      attempt_id: row.id,
      assessment_id: row.assessment_id,
      student_id: row.student_id,
      student_name: row.full_name || 'Student',
      student_number: row.student_number || null,
      degree: row.degree || null,
      branch: row.branch || null,
      attempt_type: row.attempt_type,
      status: row.status,
      started_at: row.started_at,
      deadline_at: row.deadline_at,
      submitted_at: row.submitted_at,
      total_questions: Number(row.total_questions || 0),
      attempted_questions: Number(row.attempted_questions || 0),
      correct_count: Number(row.correct_count || 0),
      incorrect_count: Number(row.incorrect_count || 0),
      unanswered_count: Number(row.unanswered_count || 0),
      total_marks: Number(row.total_marks || 0),
      obtained_marks: Number(row.obtained_marks || 0),
      percentage: row.percentage !== null && row.percentage !== undefined ? Number(row.percentage) : null,
      passing_percentage: Number(row.passing_percentage ?? 60),
      is_passed: row.is_passed === null || row.is_passed === undefined ? null : intToBool(row.is_passed),
      skill_results: parseJsonSafe<any[]>(row.skill_results, []),
    }));
  }

  static async getAdminAttemptDetail(assessmentId: string, attemptId: string) {
    const db = getDb();
    const attempt = db
      .prepare(
        `SELECT aa.*, a.assessment_name, p.full_name, p.student_number
         FROM assessment_attempts aa
         LEFT JOIN assessments a ON a.id = aa.assessment_id
         LEFT JOIN profiles p ON p.id = aa.student_id
         WHERE aa.id = ? AND aa.assessment_id = ?`
      )
      .get(attemptId, assessmentId) as any;

    if (!attempt) {
      throw new DatabaseError('Assessment attempt not found.', 404, 'NOT_FOUND');
    }

    const result = await this.buildAttemptResultPayload(attempt, true);
    return {
      ...result,
      student_name: attempt.full_name || 'Student',
      student_number: attempt.student_number || null,
    };
  }

  // ============================================================================
  // STUDENT DELIVERY & SCORING OPERATIONS
  // ============================================================================

  static async listAvailableAssessmentsForStudent(studentId: string) {
    this.expireOverdueAttemptsForStudent(studentId);
    const db = getDb();

    const assessments = db
      .prepare(`SELECT * FROM assessments WHERE status = 'active' ORDER BY created_at DESC`)
      .all() as any[];

    const assignRows = db
      .prepare(
        `SELECT asa.assessment_id, asa.skill_id, asa.question_count,
                s.skill_code, s.name AS skill_name, s.display_order
         FROM assessment_skill_assignments asa
         INNER JOIN skills s ON s.id = asa.skill_id
         ORDER BY s.display_order ASC`
      )
      .all() as any[];

    const assignmentsByAssessment = new Map<string, any[]>();
    for (const row of assignRows) {
      const list = assignmentsByAssessment.get(row.assessment_id) || [];
      list.push(row);
      assignmentsByAssessment.set(row.assessment_id, list);
    }

    const studentAttempts = db
      .prepare(
        `SELECT id, assessment_id, status, started_at, deadline_at, percentage, is_passed
         FROM assessment_attempts
         WHERE student_id = ?
         ORDER BY started_at DESC`
      )
      .all(studentId) as any[];

    const activeAttempt = studentAttempts.find((a) => a.status === 'in_progress') || null;
    const rules = await QuestionSelectionService.getApprovedSkillRules();
    const bankReadiness = await QuestionSelectionService.evaluateReadiness(
      new Map(rules.map((r) => [r.skill_id, r.minimum_questions])),
      rules
    );

    const records = assessments.map((a) => {
      const skillAssignments = assignmentsByAssessment.get(a.id) || [];
      const totalQuestions = skillAssignments.reduce(
        (sum, s) => sum + Number(s.question_count || 0),
        0
      );

      const attemptsForThis = studentAttempts.filter(
        (att) => att.assessment_id === a.id && att.status !== 'cancelled'
      );
      const completedAttempts = attemptsForThis.filter(
        (att) => att.status === 'submitted' || att.status === 'expired'
      );
      const activeForThis = attemptsForThis.find((att) => att.status === 'in_progress') || null;
      const maxAttempts = a.max_attempts !== null && a.max_attempts !== undefined ? Number(a.max_attempts) : null;
      const reachedLimit = maxAttempts !== null && completedAttempts.length >= maxAttempts;

      return {
        id: a.id,
        assessment_name: a.assessment_name,
        assessment_type: a.assessment_type,
        description: a.description ?? null,
        duration_minutes: Number(a.duration_minutes),
        passing_percentage: Number(a.passing_percentage ?? 60),
        max_attempts: maxAttempts,
        total_questions: totalQuestions,
        attempts_completed: completedAttempts.length,
        latest_attempt: completedAttempts[0]
          ? {
              ...completedAttempts[0],
              is_passed:
                completedAttempts[0].is_passed === null || completedAttempts[0].is_passed === undefined
                  ? null
                  : intToBool(completedAttempts[0].is_passed),
            }
          : null,
        active_attempt_id: activeForThis?.id || null,
        can_start: !reachedLimit && (!activeAttempt || activeAttempt.assessment_id === a.id),
        has_other_active_attempt: Boolean(activeAttempt && activeAttempt.assessment_id !== a.id),
        skill_allocations: skillAssignments.map((s) => ({
          skill_id: s.skill_id,
          skill_code: s.skill_code,
          skill_name: s.skill_name,
          question_count: Number(s.question_count),
        })),
      };
    });

    return {
      assessments: records,
      active_attempt_id: activeAttempt?.id || null,
      bank_readiness: bankReadiness,
    };
  }

  static async startAssessment(assessmentId: string, studentId: string): Promise<ActiveAttemptPayload> {
    this.expireOverdueAttemptsForStudent(studentId);
    const db = getDb();

    const existingActive = db
      .prepare(
        `SELECT id, assessment_id FROM assessment_attempts WHERE student_id = ? AND status = 'in_progress' LIMIT 1`
      )
      .get(studentId) as { id: string; assessment_id: string } | undefined;

    if (existingActive) {
      throw new DatabaseError(
        `An active assessment attempt (${existingActive.id}) is already in progress. Resume or submit it before starting a new attempt.`,
        409,
        'ACTIVE_ATTEMPT_EXISTS'
      );
    }

    const assessment = db
      .prepare(`SELECT * FROM assessments WHERE id = ?`)
      .get(assessmentId) as any;

    if (!assessment) {
      throw new DatabaseError('Assessment not found.', 404, 'ASSESSMENT_NOT_FOUND');
    }

    if (assessment.status !== 'active') {
      throw new DatabaseError(
        `Assessment "${assessment.assessment_name}" is not currently available (status: ${assessment.status}).`,
        409,
        'ASSESSMENT_NOT_ACTIVE'
      );
    }

    const assignments = db
      .prepare(`SELECT skill_id, question_count FROM assessment_skill_assignments WHERE assessment_id = ?`)
      .all(assessmentId) as Array<{ skill_id: string; question_count: number }>;

    const rules = await QuestionSelectionService.getApprovedSkillRules();
    const quotaMap = QuestionSelectionService.validateSkillQuotas(assignments, rules);

    if (assessment.max_attempts !== null && assessment.max_attempts !== undefined) {
      const cntRow = db
        .prepare(
          `SELECT COUNT(*) AS cnt FROM assessment_attempts
           WHERE assessment_id = ? AND student_id = ? AND status IN ('in_progress', 'submitted', 'expired')`
        )
        .get(assessmentId, studentId) as { cnt: number };
      if (Number(cntRow.cnt) >= Number(assessment.max_attempts)) {
        throw new DatabaseError(
          `Maximum allowed attempts (${assessment.max_attempts}) reached for "${assessment.assessment_name}".`,
          409,
          'MAX_ATTEMPTS_REACHED'
        );
      }
    }

    const selection = await QuestionSelectionService.selectQuestionsForAttempt(studentId, quotaMap);
    const totalQuestions = selection.questions.length;
    if (totalQuestions < 48 || totalQuestions > 60) {
      throw new DatabaseError(
        `Invalid question selection count ${totalQuestions}; must be 48–60.`,
        500
      );
    }

    const attemptId = generateUuid();
    const startedMs = Date.now();
    const startedIso = new Date(startedMs).toISOString();
    const deadlineIso = new Date(
      startedMs + Number(assessment.duration_minutes) * 60 * 1000
    ).toISOString();
    const totalMarks = round2(
      selection.questions.reduce((sum, q) => sum + Number(q.marks_snapshot || 1), 0)
    );

    try {
      const tx = db.transaction(() => {
        const doubleCheck = db
          .prepare(
            `SELECT id FROM assessment_attempts WHERE student_id = ? AND status = 'in_progress' LIMIT 1`
          )
          .get(studentId) as { id: string } | undefined;
        if (doubleCheck) {
          throw new DatabaseError(
            'You already have an active in-progress assessment attempt. Please resume or submit it before starting another.',
            409,
            'ACTIVE_ATTEMPT_EXISTS'
          );
        }

        db.prepare(
          `INSERT INTO assessment_attempts (
             id, assessment_id, student_id, attempt_type, status,
             started_at, deadline_at, passing_percentage, total_questions,
             attempted_questions, total_marks, obtained_marks, unanswered_count,
             selection_metadata, created_at, updated_at
           ) VALUES (?, ?, ?, ?, 'in_progress', ?, ?, ?, ?, 0, ?, 0, ?, ?, ?, ?)`
        ).run(
          attemptId,
          assessment.id,
          studentId,
          assessment.assessment_type,
          startedIso,
          deadlineIso,
          Number(assessment.passing_percentage ?? 60),
          totalQuestions,
          totalMarks,
          totalQuestions,
          toJsonString(selection.selectionMetadata, '{}'),
          startedIso,
          startedIso
        );

        const insertQStmt = db.prepare(
          `INSERT INTO assessment_questions (
             id, assessment_attempt_id, source_question_id, skill_id, topic_id,
             topic_name, skill_name, difficulty, question_snapshot, option_snapshot,
             correct_answer_snapshot, marks_snapshot, display_order, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        );

        const upsertHistoryStmt = db.prepare(
          `INSERT INTO question_attempt_history (
             id, student_id, question_id, first_seen_at, last_seen_at,
             times_seen, times_answered, last_attempt_id, created_at, updated_at
           ) VALUES (?, ?, ?, ?, ?, 1, 0, ?, ?, ?)
           ON CONFLICT (student_id, question_id) DO UPDATE SET
             last_seen_at = excluded.last_seen_at,
             times_seen = question_attempt_history.times_seen + 1,
             last_attempt_id = excluded.last_attempt_id,
             updated_at = excluded.updated_at`
        );

        for (const q of selection.questions) {
          insertQStmt.run(
            generateUuid(),
            attemptId,
            q.source_question_id,
            q.skill_id,
            q.topic_id,
            q.topic_name,
            q.skill_name,
            q.difficulty,
            toJsonString(q.question_snapshot, '{}'),
            toJsonString(q.option_snapshot, '[]'),
            q.correct_answer_snapshot,
            Number(q.marks_snapshot || 1),
            q.display_order,
            startedIso
          );

          upsertHistoryStmt.run(
            generateUuid(),
            studentId,
            q.source_question_id,
            startedIso,
            startedIso,
            attemptId,
            startedIso,
            startedIso
          );
        }
      });

      tx();
    } catch (err: any) {
      if (err instanceof DatabaseError) throw err;
      if (String(err?.message || '').includes('UNIQUE constraint failed')) {
        throw new DatabaseError(
          'You already have an active in-progress assessment attempt.',
          409,
          'ACTIVE_ATTEMPT_EXISTS'
        );
      }
      throw new DatabaseError(`Failed to start assessment: ${err?.message || err}`, 500);
    }

    return this.getAttemptState(attemptId, studentId);
  }

  static async getActiveAttemptForStudent(studentId: string): Promise<ActiveAttemptPayload | null> {
    this.expireOverdueAttemptsForStudent(studentId);
    const db = getDb();
    const active = db
      .prepare(
        `SELECT id FROM assessment_attempts WHERE student_id = ? AND status = 'in_progress' LIMIT 1`
      )
      .get(studentId) as { id: string } | undefined;

    if (!active) return null;
    return this.getAttemptState(active.id, studentId);
  }

  static async getAttemptState(attemptId: string, studentId: string): Promise<ActiveAttemptPayload> {
    const db = getDb();
    const attempt = db
      .prepare(
        `SELECT aa.*, a.assessment_name, a.duration_minutes
         FROM assessment_attempts aa
         LEFT JOIN assessments a ON a.id = aa.assessment_id
         WHERE aa.id = ?`
      )
      .get(attemptId) as any;

    if (!attempt) {
      throw new DatabaseError('Assessment attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
    }

    if (attempt.student_id !== studentId) {
      throw new DatabaseError(
        'Access denied: you are not authorized to access another student’s assessment attempt.',
        403,
        'FORBIDDEN'
      );
    }

    if (attempt.status === 'in_progress') {
      const deadlineMs = new Date(attempt.deadline_at).getTime();
      if (Date.now() > deadlineMs) {
        this.finalizeAttemptAtomic(attemptId, 'expired');
        const refreshed = db
          .prepare(
            `SELECT aa.*, a.assessment_name, a.duration_minutes
             FROM assessment_attempts aa
             LEFT JOIN assessments a ON a.id = aa.assessment_id
             WHERE aa.id = ?`
          )
          .get(attemptId) as any;
        if (refreshed) {
          return this.formatAttemptState(refreshed);
        }
      }
    }

    return this.formatAttemptState(attempt);
  }

  private static formatAttemptState(attempt: any): ActiveAttemptPayload {
    const db = getDb();

    // EXPLICITLY omit correct_answer_snapshot from SELECT to prevent answer key leaks
    const questions = db
      .prepare(
        `SELECT id, display_order, skill_id, topic_id, topic_name, skill_name, difficulty,
                question_snapshot, option_snapshot, marks_snapshot
         FROM assessment_questions
         WHERE assessment_attempt_id = ?
         ORDER BY display_order ASC`
      )
      .all(attempt.id) as any[];

    const answers = db
      .prepare(
        `SELECT assessment_question_id, selected_option_id, selected_option_label, answered_at
         FROM student_answers
         WHERE assessment_attempt_id = ?`
      )
      .all(attempt.id) as any[];

    const answerMap = new Map<string, any>();
    for (const ans of answers) {
      answerMap.set(ans.assessment_question_id, ans);
    }

    const nowMs = Date.now();
    const deadlineMs = new Date(attempt.deadline_at).getTime();
    const remainingSeconds =
      attempt.status === 'in_progress'
        ? Math.max(0, Math.floor((deadlineMs - nowMs) / 1000))
        : 0;

    const safeQuestions: StudentSafeAttemptQuestion[] = questions.map((q) => {
      const snap = parseJsonSafe<Record<string, any>>(q.question_snapshot, {});
      const saved = answerMap.get(q.id);
      const rawOptions = parseJsonSafe<any[]>(q.option_snapshot, []);

      // Explicitly strip any is_correct property
      const safeOptions: StudentSafeOption[] = rawOptions.map((opt) => ({
        id: opt.id,
        option_label: opt.option_label,
        option_text: opt.option_text,
        display_order: opt.display_order,
      }));

      return {
        assessment_question_id: q.id,
        display_order: Number(q.display_order),
        skill_id: q.skill_id,
        skill_code: snap.skill_code || '',
        skill_name: q.skill_name || snap.skill_name || '',
        topic_id: q.topic_id || snap.topic_id || null,
        topic_name: q.topic_name || snap.topic_name || null,
        difficulty: q.difficulty || snap.difficulty || 'medium',
        question_type: 'multiple_choice',
        question_text: snap.question_text || '',
        marks: Number(q.marks_snapshot || 1),
        selected_option_id: saved?.selected_option_id || null,
        selected_option_label: saved?.selected_option_label || null,
        answered_at: saved?.answered_at || null,
        options: safeOptions,
      };
    });

    return {
      attempt_id: attempt.id,
      assessment_id: attempt.assessment_id,
      assessment_name: attempt.assessment_name || 'Skill Assessment',
      attempt_type: attempt.attempt_type,
      status: attempt.status,
      duration_minutes: Number(attempt.duration_minutes || 60),
      passing_percentage: Number(attempt.passing_percentage ?? 60),
      started_at: attempt.started_at,
      deadline_at: attempt.deadline_at,
      server_time: new Date(nowMs).toISOString(),
      remaining_seconds: remainingSeconds,
      total_questions: Number(attempt.total_questions || 0),
      attempted_questions: answerMap.size,
      total_marks: Number(attempt.total_marks || 0),
      questions: safeQuestions,
    };
  }

  static async saveAnswer(
    attemptId: string,
    studentId: string,
    assessmentQuestionId: string,
    selectedOptionId: string | null
  ) {
    const db = getDb();

    const attempt = db
      .prepare(`SELECT id, student_id, status, deadline_at FROM assessment_attempts WHERE id = ?`)
      .get(attemptId) as any;

    if (!attempt) {
      throw new DatabaseError('Assessment attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
    }

    if (attempt.student_id !== studentId) {
      throw new DatabaseError(
        'Access denied: cannot modify answers for another student’s attempt.',
        403,
        'FORBIDDEN'
      );
    }

    if (attempt.status !== 'in_progress') {
      throw new DatabaseError(
        `Cannot save answer: attempt has already ended with status "${attempt.status}".`,
        409,
        'ATTEMPT_FINALIZED'
      );
    }

    const nowMs = Date.now();
    const deadlineMs = new Date(attempt.deadline_at).getTime();
    if (nowMs > deadlineMs) {
      this.finalizeAttemptAtomic(attemptId, 'expired');
      throw new DatabaseError(
        'Assessment time limit has expired. No further answer edits are permitted; your saved responses have been finalized.',
        409,
        'ATTEMPT_EXPIRED'
      );
    }

    const aq = db
      .prepare(
        `SELECT id, option_snapshot FROM assessment_questions WHERE id = ? AND assessment_attempt_id = ?`
      )
      .get(assessmentQuestionId, attemptId) as { id: string; option_snapshot: string } | undefined;

    if (!aq) {
      throw new DatabaseError(
        'Question does not belong to this assessment attempt.',
        404,
        'QUESTION_NOT_IN_ATTEMPT'
      );
    }

    const nowIsoStr = new Date(nowMs).toISOString();

    if (selectedOptionId === null || selectedOptionId === '') {
      db.prepare(
        `DELETE FROM student_answers WHERE assessment_attempt_id = ? AND assessment_question_id = ?`
      ).run(attemptId, assessmentQuestionId);
    } else {
      const options = parseJsonSafe<any[]>(aq.option_snapshot, []);
      const matchedOption = options.find((opt) => opt.id === selectedOptionId);
      if (!matchedOption) {
        throw new DatabaseError(
          'Selected option does not belong to this question.',
          400,
          'INVALID_OPTION_ID'
        );
      }

      db.prepare(
        `INSERT INTO student_answers (
           id, assessment_attempt_id, assessment_question_id,
           selected_option_id, selected_option_label, is_correct, marks_awarded,
           answered_at, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, NULL, 0.0, ?, ?, ?)
         ON CONFLICT (assessment_attempt_id, assessment_question_id) DO UPDATE SET
           selected_option_id = excluded.selected_option_id,
           selected_option_label = excluded.selected_option_label,
           is_correct = NULL,
           marks_awarded = 0.0,
           answered_at = excluded.answered_at,
           updated_at = excluded.updated_at`
      ).run(
        generateUuid(),
        attemptId,
        assessmentQuestionId,
        matchedOption.id,
        matchedOption.option_label,
        nowIsoStr,
        nowIsoStr,
        nowIsoStr
      );
    }

    const cntRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM student_answers WHERE assessment_attempt_id = ?`)
      .get(attemptId) as { cnt: number };
    const answeredCount = Number(cntRow.cnt || 0);

    db.prepare(
      `UPDATE assessment_attempts SET attempted_questions = ?, updated_at = ? WHERE id = ? AND status = 'in_progress'`
    ).run(answeredCount, nowIsoStr, attemptId);

    return {
      assessment_question_id: assessmentQuestionId,
      selected_option_id: selectedOptionId,
      answered_at: nowIsoStr,
      attempted_questions: answeredCount,
      remaining_seconds: Math.max(0, Math.floor((deadlineMs - nowMs) / 1000)),
    };
  }

  static async submitAttempt(attemptId: string, studentId: string): Promise<AttemptResultPayload> {
    const db = getDb();
    const attempt = db
      .prepare(`SELECT id, student_id, status, deadline_at FROM assessment_attempts WHERE id = ?`)
      .get(attemptId) as any;

    if (!attempt) {
      throw new DatabaseError('Assessment attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
    }

    if (attempt.student_id !== studentId) {
      throw new DatabaseError(
        'Access denied: you cannot submit another student’s assessment attempt.',
        403,
        'FORBIDDEN'
      );
    }

    if (attempt.status === 'in_progress') {
      const deadlineMs = new Date(attempt.deadline_at).getTime();
      const targetStatus: 'submitted' | 'expired' =
        Date.now() > deadlineMs + NEAR_DEADLINE_GRACE_MS ? 'expired' : 'submitted';
      this.finalizeAttemptAtomic(attemptId, targetStatus);
    }

    return this.getAttemptResult(attemptId, studentId, true);
  }

  static async getAttemptResult(
    attemptId: string,
    studentId: string,
    includeReview = true
  ): Promise<AttemptResultPayload> {
    const db = getDb();
    const attempt = db
      .prepare(
        `SELECT aa.*, a.assessment_name
         FROM assessment_attempts aa
         LEFT JOIN assessments a ON a.id = aa.assessment_id
         WHERE aa.id = ?`
      )
      .get(attemptId) as any;

    if (!attempt) {
      throw new DatabaseError('Assessment attempt not found.', 404, 'ATTEMPT_NOT_FOUND');
    }

    if (attempt.student_id !== studentId) {
      throw new DatabaseError(
        'Access denied: you cannot view another student’s assessment result.',
        403,
        'FORBIDDEN'
      );
    }

    if (attempt.status === 'in_progress') {
      const deadlineMs = new Date(attempt.deadline_at).getTime();
      if (Date.now() > deadlineMs) {
        this.finalizeAttemptAtomic(attemptId, 'expired');
        const refreshed = db
          .prepare(
            `SELECT aa.*, a.assessment_name
             FROM assessment_attempts aa
             LEFT JOIN assessments a ON a.id = aa.assessment_id
             WHERE aa.id = ?`
          )
          .get(attemptId) as any;
        if (refreshed) {
          return this.buildAttemptResultPayload(refreshed, includeReview);
        }
      }
      throw new DatabaseError(
        'Assessment attempt is still in progress. Submit your attempt to view graded results.',
        409,
        'ATTEMPT_NOT_FINALIZED'
      );
    }

    return this.buildAttemptResultPayload(attempt, includeReview);
  }

  private static async buildAttemptResultPayload(
    attempt: any,
    includeReview: boolean
  ): Promise<AttemptResultPayload> {
    let answerReview: AnswerReviewItem[] | undefined = undefined;

    if (includeReview) {
      const db = getDb();
      const questions = db
        .prepare(
          `SELECT id, display_order, skill_id, topic_name, skill_name, difficulty,
                  question_snapshot, option_snapshot, correct_answer_snapshot, marks_snapshot
           FROM assessment_questions
           WHERE assessment_attempt_id = ?
           ORDER BY display_order ASC`
        )
        .all(attempt.id) as any[];

      const answers = db
        .prepare(
          `SELECT assessment_question_id, selected_option_id, selected_option_label, is_correct, marks_awarded
           FROM student_answers
           WHERE assessment_attempt_id = ?`
        )
        .all(attempt.id) as any[];

      const answerMap = new Map<string, any>();
      for (const a of answers) {
        answerMap.set(a.assessment_question_id, a);
      }

      answerReview = questions.map((q) => {
        const snap = parseJsonSafe<Record<string, any>>(q.question_snapshot, {});
        const ans = answerMap.get(q.id);
        const rawOptions = parseJsonSafe<any[]>(q.option_snapshot, []);
        const options: StudentSafeOption[] = rawOptions.map((o) => ({
          id: o.id,
          option_label: o.option_label,
          option_text: o.option_text,
          display_order: o.display_order,
        }));
        const isAnswered = Boolean(ans && (ans.selected_option_label || ans.selected_option_id));

        return {
          assessment_question_id: q.id,
          display_order: Number(q.display_order),
          skill_id: q.skill_id,
          skill_code: snap.skill_code || '',
          skill_name: q.skill_name || snap.skill_name || '',
          topic_name: q.topic_name || snap.topic_name || null,
          difficulty: q.difficulty || snap.difficulty || 'medium',
          question_text: snap.question_text || '',
          explanation: snap.explanation ?? null,
          marks: Number(q.marks_snapshot || 1),
          marks_awarded: Number(ans?.marks_awarded || 0),
          selected_option_id: ans?.selected_option_id || null,
          selected_option_label: ans?.selected_option_label || null,
          correct_option_label: q.correct_answer_snapshot,
          is_correct: Boolean(ans && intToBool(ans.is_correct)),
          is_answered: isAnswered,
          options,
        };
      });
    }

    const rawSkillResults = parseJsonSafe<any[]>(attempt.skill_results, []);
    const skillResults: SkillScoreResult[] = Array.isArray(rawSkillResults)
      ? rawSkillResults.map((s) => ({
          skill_id: s.skill_id,
          skill_code: s.skill_code,
          skill_name: s.skill_name,
          total_questions: Number(s.total_questions || 0),
          attempted_questions: Number(s.attempted_questions || 0),
          correct_count: Number(s.correct_count || 0),
          incorrect_count: Number(s.incorrect_count || 0),
          unanswered_count: Number(s.unanswered_count || 0),
          total_marks: round2(s.total_marks),
          obtained_marks: round2(s.obtained_marks),
          percentage: round2(s.percentage),
        }))
      : [];

    return {
      attempt_id: attempt.id,
      assessment_id: attempt.assessment_id,
      assessment_name: attempt.assessment_name || 'Skill Assessment',
      attempt_type: attempt.attempt_type,
      status: attempt.status,
      started_at: attempt.started_at,
      deadline_at: attempt.deadline_at,
      submitted_at: attempt.submitted_at,
      finalized_at: attempt.finalized_at,
      passing_percentage: round2(attempt.passing_percentage ?? 60),
      is_passed: intToBool(attempt.is_passed),
      total_questions: Number(attempt.total_questions || 0),
      attempted_questions: Number(attempt.attempted_questions || 0),
      correct_count: Number(attempt.correct_count || 0),
      incorrect_count: Number(attempt.incorrect_count || 0),
      unanswered_count: Number(attempt.unanswered_count || 0),
      total_marks: round2(attempt.total_marks),
      obtained_marks: round2(attempt.obtained_marks),
      percentage: round2(attempt.percentage),
      skill_results: skillResults,
      answer_review: answerReview,
    };
  }

  static async getStudentAssessmentHistory(studentId: string) {
    this.expireOverdueAttemptsForStudent(studentId);
    const db = getDb();

    const rows = db
      .prepare(
        `SELECT aa.*, a.assessment_name, a.duration_minutes
         FROM assessment_attempts aa
         LEFT JOIN assessments a ON a.id = aa.assessment_id
         WHERE aa.student_id = ?
         ORDER BY aa.started_at DESC`
      )
      .all(studentId) as any[];

    return rows.map((row) => ({
      attempt_id: row.id,
      assessment_id: row.assessment_id,
      assessment_name: row.assessment_name || 'Skill Assessment',
      attempt_type: row.attempt_type,
      status: row.status,
      duration_minutes: Number(row.duration_minutes || 60),
      started_at: row.started_at,
      deadline_at: row.deadline_at,
      submitted_at: row.submitted_at,
      finalized_at: row.finalized_at,
      total_questions: Number(row.total_questions || 0),
      attempted_questions: Number(row.attempted_questions || 0),
      correct_count: Number(row.correct_count || 0),
      incorrect_count: Number(row.incorrect_count || 0),
      unanswered_count: Number(row.unanswered_count || 0),
      total_marks: round2(row.total_marks),
      obtained_marks: round2(row.obtained_marks),
      percentage: row.percentage !== null && row.percentage !== undefined ? round2(row.percentage) : null,
      passing_percentage: round2(row.passing_percentage ?? 60),
      is_passed: row.is_passed === null || row.is_passed === undefined ? null : intToBool(row.is_passed),
      skill_results: parseJsonSafe<any[]>(row.skill_results, []),
    }));
  }

  /**
   * Deterministic server-side scoring calculation helper (pure function, used for tests & verification).
   */
  static computeGradingMetrics(
    questions: Array<{ id: string; skill_id: string; skill_code: string; skill_name: string; correct_label: string; marks: number }>,
    answers: Array<{ question_id: string; selected_label: string | null }>,
    passingPercentage = 60
  ) {
    const answerByQ = new Map(answers.map((a) => [a.question_id, a.selected_label]));
    let totalMarks = 0;
    let obtainedMarks = 0;
    let attempted = 0;
    let correct = 0;
    let incorrect = 0;
    let unanswered = 0;

    const skillBuckets = new Map<string, SkillScoreResult>();

    for (const q of questions) {
      totalMarks += q.marks;
      if (!skillBuckets.has(q.skill_id)) {
        skillBuckets.set(q.skill_id, {
          skill_id: q.skill_id,
          skill_code: q.skill_code,
          skill_name: q.skill_name,
          total_questions: 0,
          attempted_questions: 0,
          correct_count: 0,
          incorrect_count: 0,
          unanswered_count: 0,
          total_marks: 0,
          obtained_marks: 0,
          percentage: 0,
        });
      }
      const bucket = skillBuckets.get(q.skill_id)!;
      bucket.total_questions += 1;
      bucket.total_marks = round2(bucket.total_marks + q.marks);

      const sel = answerByQ.get(q.id)?.trim().toUpperCase() || null;
      if (!sel) {
        unanswered += 1;
        bucket.unanswered_count += 1;
      } else {
        attempted += 1;
        bucket.attempted_questions += 1;
        if (sel === q.correct_label.trim().toUpperCase()) {
          correct += 1;
          obtainedMarks += q.marks;
          bucket.correct_count += 1;
          bucket.obtained_marks = round2(bucket.obtained_marks + q.marks);
        } else {
          incorrect += 1;
          bucket.incorrect_count += 1;
        }
      }
    }

    for (const b of skillBuckets.values()) {
      b.percentage = b.total_marks > 0 ? round2((b.obtained_marks / b.total_marks) * 100) : 0;
    }

    const percentage = totalMarks > 0 ? round2((obtainedMarks / totalMarks) * 100) : 0;
    return {
      total_questions: questions.length,
      attempted_questions: attempted,
      correct_count: correct,
      incorrect_count: incorrect,
      unanswered_count: unanswered,
      total_marks: round2(totalMarks),
      obtained_marks: round2(obtainedMarks),
      percentage,
      passing_percentage: round2(passingPercentage),
      is_passed: percentage >= passingPercentage,
      skill_results: Array.from(skillBuckets.values()),
    };
  }
}

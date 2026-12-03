import { Type } from '@google/genai';
import { generateUuid, getDb, nowIso, toJsonString } from '../database/connection';
import { DatabaseError } from '../utils/databaseErrors';
import {
  generateGeminiContentWithRetry,
  getConfiguredGeminiApiKey,
  getConfiguredGeminiModel,
  parseGeminiJsonResponse,
} from '../utils/geminiClient';
import { DuplicateDetectionService } from './duplicateDetectionService';
import { QuestionService } from './questionService';

export interface GeminiQuestionCandidate {
  question_text: string;
  difficulty: 'easy' | 'medium' | 'hard';
  marks: number;
  explanation: string;
  options: Array<{
    option_label: 'A' | 'B' | 'C' | 'D';
    option_text: string;
    is_correct: boolean;
  }>;
}

export interface StagedGeneratedQuestion {
  id: string;
  skill_id: string;
  skill_name: string;
  topic_id: string;
  topic_name: string;
  question_text: string;
  difficulty: 'easy' | 'medium' | 'hard';
  marks: number;
  explanation: string | null;
  verification_status: 'pending_review';
  duplicate_flag: boolean;
  duplicate_matches: Array<{
    id: string;
    question_text: string;
    similarityScore: number;
    verification_status: string;
  }>;
  options: Array<{
    option_label: 'A' | 'B' | 'C' | 'D';
    option_text: string;
    is_correct: boolean;
    display_order: number;
  }>;
}

export class GeminiGenerationService {
  private static getConfiguredModelName(): string {
    return getConfiguredGeminiModel();
  }

  static async generateQuestions(params: {
    skillId: string;
    topicId: string;
    difficulty: 'easy' | 'medium' | 'hard';
    count: number;
    promptNotes?: string;
    adminUserId: string;
  }): Promise<{
    job: any;
    generatedQuestions: StagedGeneratedQuestion[];
    skippedDuplicates: number;
    skippedInvalid: number;
  }> {
    const apiKey = getConfiguredGeminiApiKey();
    if (!apiKey) {
      throw new DatabaseError(
        'GEMINI_API_KEY is not configured in server environment variables. Configure GEMINI_API_KEY in your .env file to enable AI question generation.',
        400,
        'GEMINI_API_KEY_MISSING'
      );
    }

    const db = getDb();
    await QuestionService.validateSkillAndTopic(params.skillId, params.topicId);

    const skill = db
      .prepare('SELECT id, name, skill_code FROM skills WHERE id = ?')
      .get(params.skillId) as { id: string; name: string; skill_code: string } | undefined;

    const topic = db
      .prepare('SELECT id, topic_name, skill_id FROM skill_topics WHERE id = ?')
      .get(params.topicId) as { id: string; topic_name: string; skill_id: string } | undefined;

    if (!skill || !topic) {
      throw new DatabaseError('Skill or topic could not be resolved.', 400);
    }

    const requestedCount = Math.min(Math.max(Number(params.count) || 3, 1), 10);
    const modelName = this.getConfiguredModelName();
    const jobId = generateUuid();
    const now = nowIso();

    db.prepare(
      `INSERT INTO question_generation_jobs (
        id, skill_id, topic_id, requested_count, difficulty, status, requested_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, 'processing', ?, ?, ?)`
    ).run(jobId, skill.id, topic.id, requestedCount, params.difficulty, params.adminUserId, now, now);

    const job = db.prepare('SELECT * FROM question_generation_jobs WHERE id = ?').get(jobId) as any;
    const startTime = Date.now();

    try {
      const defaultMarks = params.difficulty === 'easy' ? 1 : params.difficulty === 'medium' ? 2 : 3;

      const prompt = `You are a distinguished technical university examiner and subject matter expert in ${skill.name}.
Generate exactly ${requestedCount} rigorous, high-quality multiple-choice question(s) specifically on the topic: "${topic.topic_name}" under ${skill.name}.
Difficulty level: ${params.difficulty.toUpperCase()}.
Marks per question: ${defaultMarks}.

Requirements:
1. Strict Scope: Questions must belong strictly to ${skill.name} (${topic.topic_name}). Do NOT drift into C, C++, Java, Operating Systems, Computer Networks, or General Aptitude unless explicitly part of ${skill.name}.
2. Technical Rigor: Test conceptual mastery, edge cases, language/system semantics, or algorithmic complexity.
3. Exactly 4 distinct options labeled A, B, C, D per question.
4. Exactly ONE option must have is_correct: true, and the other three must have is_correct: false.
5. Provide a clear, concise, pedagogical explanation for the correct answer.
${params.promptNotes ? `6. Additional faculty guidance: ${params.promptNotes}` : ''}`;

      const response = await generateGeminiContentWithRetry(
        {
          model: modelName,
          contents: prompt,
          config: {
            systemInstruction:
              'You are an authoritative university engineering assessment evaluator creating industry-standard multiple-choice questions. Always respond with valid JSON strictly adhering to the responseSchema.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.ARRAY,
              description: 'List of technical multiple choice questions',
              items: {
                type: Type.OBJECT,
                properties: {
                  question_text: { type: Type.STRING },
                  difficulty: { type: Type.STRING, enum: ['easy', 'medium', 'hard'] },
                  marks: { type: Type.INTEGER },
                  explanation: { type: Type.STRING },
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
                required: ['question_text', 'difficulty', 'marks', 'explanation', 'options'],
              },
            },
          },
        },
        { apiKey, contextLabel: 'Gemini question generation' }
      );

      const parsed = parseGeminiJsonResponse<GeminiQuestionCandidate[]>(
        response.text,
        'Gemini question generation'
      );
      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new DatabaseError(
          'Gemini response did not contain a valid array of candidate questions.',
          502
        );
      }

      const stagedQuestions: StagedGeneratedQuestion[] = [];
      let duplicateCount = 0;
      let invalidCount = 0;

      for (const item of parsed) {
        if (!item.question_text || item.question_text.trim().length <= 5) {
          invalidCount++;
          continue;
        }
        if (!Array.isArray(item.options) || item.options.length !== 4) {
          invalidCount++;
          continue;
        }

        const formattedOptions = item.options.map((opt, idx) => ({
          label: opt.option_label || (['A', 'B', 'C', 'D'][idx] as 'A' | 'B' | 'C' | 'D'),
          text: opt.option_text?.trim() || '',
          isCorrect: Boolean(opt.is_correct),
        }));

        try {
          QuestionService.validateOptions(formattedOptions);
        } catch {
          invalidCount++;
          continue;
        }

        const dupCheck = await DuplicateDetectionService.checkForDuplicates(
          item.question_text,
          skill.id
        );

        if (dupCheck.isExactMatch) {
          duplicateCount++;
          continue;
        }
        if (dupCheck.hasPotentialDuplicate) {
          duplicateCount++;
        }

        const qId = generateUuid();
        const qDifficulty = ['easy', 'medium', 'hard'].includes(item.difficulty)
          ? item.difficulty
          : params.difficulty;
        const qMarks = item.marks && item.marks > 0 ? item.marks : defaultMarks;
        const itemNow = nowIso();

        const optionInserts = formattedOptions.map((opt, idx) => ({
          id: generateUuid(),
          question_id: qId,
          option_label: opt.label,
          option_text: opt.text,
          is_correct: opt.isCorrect,
          display_order: idx + 1,
        }));

        db.transaction(() => {
          db.prepare(
            `INSERT INTO questions (
              id, skill_id, topic_id, question_text, question_type, difficulty, explanation,
              marks, source_type, verification_status, created_by, is_active, created_at, updated_at
            ) VALUES (?, ?, ?, ?, 'multiple_choice', ?, ?, ?, 'gemini_generated', 'pending_review', ?, 1, ?, ?)`
          ).run(
            qId,
            skill.id,
            topic.id,
            item.question_text.trim(),
            qDifficulty,
            item.explanation?.trim() || null,
            qMarks,
            params.adminUserId,
            itemNow,
            itemNow
          );

          const optStmt = db.prepare(
            `INSERT INTO question_options (id, question_id, option_label, option_text, is_correct, display_order, created_at)
             VALUES (?, ?, ?, ?, ?, ?, ?)`
          );
          for (const opt of optionInserts) {
            optStmt.run(
              opt.id,
              opt.question_id,
              opt.option_label,
              opt.option_text,
              opt.is_correct ? 1 : 0,
              opt.display_order,
              itemNow
            );
          }

          db.prepare(
            `INSERT INTO question_sources (
              id, question_id, source_name, source_type, license_information, attribution_notes, created_at
            ) VALUES (?, ?, ?, 'gemini_generated', ?, ?, ?)`
          ).run(
            generateUuid(),
            qId,
            `Google Gemini (${modelName})`,
            'AI-Generated Assessment Candidate — Pending Faculty Verification',
            `Job ${jobId} | Skill: ${skill.name} | Topic: ${topic.topic_name}${params.promptNotes ? ` | Notes: ${params.promptNotes}` : ''}`,
            itemNow
          );
        })();

        stagedQuestions.push({
          id: qId,
          skill_id: skill.id,
          skill_name: skill.name,
          topic_id: topic.id,
          topic_name: topic.topic_name,
          question_text: item.question_text.trim(),
          difficulty: qDifficulty,
          marks: Number(qMarks),
          explanation: item.explanation?.trim() || null,
          verification_status: 'pending_review',
          duplicate_flag: dupCheck.hasPotentialDuplicate,
          duplicate_matches: dupCheck.matches,
          options: optionInserts.map(({ option_label, option_text, is_correct, display_order }) => ({
            option_label,
            option_text,
            is_correct,
            display_order,
          })),
        });
      }

      const executionDurationMs = Date.now() - startTime;
      const finalStatus =
        stagedQuestions.length === 0
          ? 'failed'
          : stagedQuestions.length < requestedCount
          ? 'partially_completed'
          : 'completed';
      const doneAt = nowIso();

      db.prepare(
        `UPDATE question_generation_jobs
         SET status = ?, generated_count = ?, rejected_count = ?, error_message = ?, updated_at = ?
         WHERE id = ?`
      ).run(
        finalStatus,
        stagedQuestions.length,
        invalidCount,
        stagedQuestions.length === 0
          ? 'All generated candidates failed validation or were exact duplicates.'
          : null,
        doneAt,
        jobId
      );

      db.prepare(
        `INSERT INTO ai_generation_logs (
          id, generation_job_id, model_name, request_metadata, validation_result, duplicate_count, invalid_count, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        generateUuid(),
        jobId,
        modelName,
        toJsonString({
          skill_code: skill.skill_code,
          skill_name: skill.name,
          topic_name: topic.topic_name,
          difficulty: params.difficulty,
          requested_count: requestedCount,
          has_custom_notes: Boolean(params.promptNotes),
        }),
        toJsonString({
          staged_count: stagedQuestions.length,
          execution_duration_ms: executionDurationMs,
          final_status: finalStatus,
        }),
        duplicateCount,
        invalidCount,
        doneAt
      );

      const updatedJob = db
        .prepare('SELECT * FROM question_generation_jobs WHERE id = ?')
        .get(jobId);

      return {
        job: updatedJob || { ...job, status: finalStatus, generated_count: stagedQuestions.length },
        generatedQuestions: stagedQuestions,
        skippedDuplicates: duplicateCount,
        skippedInvalid: invalidCount,
      };
    } catch (err: any) {
      const failAt = nowIso();
      db.prepare(
        `UPDATE question_generation_jobs SET status = 'failed', error_message = ?, updated_at = ? WHERE id = ?`
      ).run(err.message, failAt, jobId);

      db.prepare(
        `INSERT INTO ai_generation_logs (
          id, generation_job_id, model_name, request_metadata, validation_result, duplicate_count, invalid_count, error_message, created_at
        ) VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)`
      ).run(
        generateUuid(),
        jobId,
        modelName,
        toJsonString({
          skill_name: skill.name,
          topic_name: topic.topic_name,
          difficulty: params.difficulty,
          requested_count: requestedCount,
        }),
        toJsonString({ final_status: 'failed' }),
        err.message,
        failAt
      );

      if (err instanceof DatabaseError) throw err;
      throw new DatabaseError(`AI generation failed: ${err.message}`, 500);
    }
  }

  static async listJobs(limit = 20): Promise<any[]> {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT
           j.*,
           s.name AS skill_name,
           s.skill_code,
           t.topic_name
         FROM question_generation_jobs j
         JOIN skills s ON s.id = j.skill_id
         JOIN skill_topics t ON t.id = j.topic_id
         ORDER BY j.created_at DESC
         LIMIT ?`
      )
      .all(limit) as any[];

    return rows.map((j) => ({
      ...j,
      skill_name: j.skill_name || 'Unknown',
      skill_code: j.skill_code,
      topic_name: j.topic_name || 'Unknown',
    }));
  }
}

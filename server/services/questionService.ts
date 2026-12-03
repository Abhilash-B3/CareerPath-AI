import { generateUuid, getDb, intToBool, nowIso } from '../database/connection';
import { DatabaseError } from '../utils/databaseErrors';
import {
  QuestionFilterParams,
  CompleteQuestionRecord,
  QuestionCreationPayload,
  QuestionUpdatePayload,
  QuestionBankStatistics,
  SkillCoverageStatus,
  OptionLabel,
} from '../types/questions';
import { DuplicateDetectionService } from './duplicateDetectionService';

const ALLOWED_SORT_COLUMNS = new Set([
  'created_at',
  'updated_at',
  'difficulty',
  'marks',
  'verification_status',
]);

export class QuestionService {
  static async validateSkillAndTopic(skillId: string, topicId: string): Promise<void> {
    const db = getDb();

    const skill = db
      .prepare('SELECT id, skill_code, name, is_active FROM skills WHERE id = ? AND is_active = 1')
      .get(skillId) as { id: string; skill_code: string; name: string; is_active: number } | undefined;

    if (!skill) {
      throw new DatabaseError('Invalid skill: Selected skill does not exist or is not approved.', 400);
    }

    const topic = db
      .prepare(
        'SELECT id, topic_name, skill_id, is_active FROM skill_topics WHERE id = ? AND skill_id = ? AND is_active = 1'
      )
      .get(topicId, skillId) as
      | { id: string; topic_name: string; skill_id: string; is_active: number }
      | undefined;

    if (!topic) {
      throw new DatabaseError(
        `Invalid topic: The selected topic does not belong to the chosen skill (${skill.name}).`,
        400
      );
    }
  }

  static validateOptions(options: Array<{ label: OptionLabel; text: string; isCorrect: boolean }>): void {
    if (!options || options.length < 2) {
      throw new DatabaseError('Question must have at least 2 multiple-choice options.', 400);
    }

    const labelsSeen = new Set<string>();
    let correctCount = 0;

    for (const opt of options) {
      if (!opt.text || opt.text.trim().length === 0) {
        throw new DatabaseError(`Option ${opt.label} cannot be empty.`, 400);
      }
      if (labelsSeen.has(opt.label)) {
        throw new DatabaseError(`Duplicate option label detected: ${opt.label}.`, 400);
      }
      labelsSeen.add(opt.label);

      if (opt.isCorrect) {
        correctCount++;
      }
    }

    if (correctCount !== 1) {
      throw new DatabaseError(
        `Multiple-choice questions must have exactly one correct answer. Found ${correctCount} correct options.`,
        400
      );
    }
  }

  static async listQuestions(params: QuestionFilterParams): Promise<{
    questions: CompleteQuestionRecord[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const db = getDb();
    const page = Math.max(1, params.page || 1);
    const limit = Math.min(50, Math.max(1, params.limit || 15));
    const offset = (page - 1) * limit;

    const whereClauses: string[] = [];
    const bindParams: unknown[] = [];

    if (params.skillId && params.skillId !== 'all') {
      whereClauses.push('q.skill_id = ?');
      bindParams.push(params.skillId);
    }
    if (params.topicId && params.topicId !== 'all') {
      whereClauses.push('q.topic_id = ?');
      bindParams.push(params.topicId);
    }
    if (params.difficulty) {
      whereClauses.push('q.difficulty = ?');
      bindParams.push(params.difficulty);
    }
    if (params.status && params.status !== 'all') {
      whereClauses.push('q.verification_status = ?');
      bindParams.push(params.status);
    }
    if (params.search && params.search.trim()) {
      whereClauses.push('LOWER(q.question_text) LIKE LOWER(?)');
      bindParams.push(`%${params.search.trim()}%`);
    }

    const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
    const sortBy = ALLOWED_SORT_COLUMNS.has(params.sortBy || '') ? params.sortBy! : 'created_at';
    const sortOrder = params.sortOrder === 'asc' ? 'ASC' : 'DESC';

    const countRow = db
      .prepare(`SELECT COUNT(*) as total FROM questions q ${whereSql}`)
      .get(...bindParams) as { total: number };
    const total = countRow.total || 0;
    const totalPages = Math.ceil(total / limit) || 1;

    const rows = db
      .prepare(
        `SELECT
           q.*,
           s.skill_code,
           s.name AS skill_name,
           t.topic_name
         FROM questions q
         JOIN skills s ON s.id = q.skill_id
         JOIN skill_topics t ON t.id = q.topic_id
         ${whereSql}
         ORDER BY q.${sortBy} ${sortOrder}
         LIMIT ? OFFSET ?`
      )
      .all(...bindParams, limit, offset) as any[];

    if (rows.length === 0) {
      return { questions: [], total, page, limit, totalPages };
    }

    const qIds = rows.map((r) => r.id);
    const placeholders = qIds.map(() => '?').join(', ');

    const optionRows = db
      .prepare(
        `SELECT * FROM question_options WHERE question_id IN (${placeholders}) ORDER BY display_order ASC`
      )
      .all(...qIds) as any[];

    const sourceRows = db
      .prepare(`SELECT * FROM question_sources WHERE question_id IN (${placeholders})`)
      .all(...qIds) as any[];

    const optionsMap = new Map<string, any[]>();
    for (const opt of optionRows) {
      const list = optionsMap.get(opt.question_id) || [];
      list.push({
        id: opt.id,
        question_id: opt.question_id,
        option_label: opt.option_label,
        option_text: opt.option_text,
        is_correct: intToBool(opt.is_correct),
        display_order: opt.display_order,
        created_at: opt.created_at,
      });
      optionsMap.set(opt.question_id, list);
    }

    const sourceMap = new Map<string, any>();
    for (const src of sourceRows) {
      if (!sourceMap.has(src.question_id)) {
        sourceMap.set(src.question_id, src);
      }
    }

    const formatted: CompleteQuestionRecord[] = rows.map((row) => ({
      id: row.id,
      skill_id: row.skill_id,
      skill_code: row.skill_code,
      skill_name: row.skill_name,
      topic_id: row.topic_id,
      topic_name: row.topic_name,
      question_text: row.question_text,
      question_type: row.question_type,
      difficulty: row.difficulty,
      explanation: row.explanation,
      marks: Number(row.marks),
      source_type: row.source_type,
      verification_status: row.verification_status,
      created_by: row.created_by,
      reviewed_by: row.reviewed_by,
      reviewed_at: row.reviewed_at,
      approved_at: row.approved_at,
      is_active: intToBool(row.is_active),
      created_at: row.created_at,
      updated_at: row.updated_at,
      options: optionsMap.get(row.id) || [],
      source: sourceMap.get(row.id) || null,
    }));

    return { questions: formatted, total, page, limit, totalPages };
  }

  static async getQuestionById(id: string): Promise<CompleteQuestionRecord> {
    const db = getDb();

    const row = db
      .prepare(
        `SELECT
           q.*,
           s.skill_code,
           s.name AS skill_name,
           t.topic_name
         FROM questions q
         JOIN skills s ON s.id = q.skill_id
         JOIN skill_topics t ON t.id = q.topic_id
         WHERE q.id = ?`
      )
      .get(id) as any | undefined;

    if (!row) {
      throw new DatabaseError(`Question not found: ${id}`, 404);
    }

    const optionRows = db
      .prepare('SELECT * FROM question_options WHERE question_id = ? ORDER BY display_order ASC')
      .all(id) as any[];

    const sourceRow = db
      .prepare('SELECT * FROM question_sources WHERE question_id = ? LIMIT 1')
      .get(id) as any | undefined;

    const reviewRows = db
      .prepare(
        `SELECT qr.*, p.full_name AS reviewer_name
         FROM question_reviews qr
         LEFT JOIN profiles p ON p.id = qr.reviewer_id
         WHERE qr.question_id = ?
         ORDER BY qr.created_at DESC`
      )
      .all(id) as any[];

    return {
      id: row.id,
      skill_id: row.skill_id,
      skill_code: row.skill_code,
      skill_name: row.skill_name,
      topic_id: row.topic_id,
      topic_name: row.topic_name,
      question_text: row.question_text,
      question_type: row.question_type,
      difficulty: row.difficulty,
      explanation: row.explanation,
      marks: Number(row.marks),
      source_type: row.source_type,
      verification_status: row.verification_status,
      created_by: row.created_by,
      reviewed_by: row.reviewed_by,
      reviewed_at: row.reviewed_at,
      approved_at: row.approved_at,
      is_active: intToBool(row.is_active),
      created_at: row.created_at,
      updated_at: row.updated_at,
      options: optionRows.map((opt) => ({
        id: opt.id,
        question_id: opt.question_id,
        option_label: opt.option_label,
        option_text: opt.option_text,
        is_correct: intToBool(opt.is_correct),
        display_order: opt.display_order,
        created_at: opt.created_at,
      })),
      source: sourceRow || null,
      reviews: reviewRows.map((r) => ({
        id: r.id,
        question_id: r.question_id,
        reviewer_id: r.reviewer_id,
        reviewer_name: r.reviewer_name || 'Administrator',
        review_action: r.review_action,
        review_comments: r.review_comments,
        previous_status: r.previous_status,
        new_status: r.new_status,
        created_at: r.created_at,
      })),
    };
  }

  static async createQuestion(
    payload: QuestionCreationPayload,
    createdByUserId: string
  ): Promise<CompleteQuestionRecord> {
    if (!payload.questionText || payload.questionText.trim().length <= 5) {
      throw new DatabaseError('Question prompt statement must be longer than 5 characters.', 400);
    }

    await this.validateSkillAndTopic(payload.skillId, payload.topicId);
    this.validateOptions(payload.options);

    const dupCheck = await DuplicateDetectionService.checkForDuplicates(
      payload.questionText,
      payload.skillId
    );

    if (dupCheck.isExactMatch) {
      throw new DatabaseError(
        'Duplicate Question Detected: An identical question already exists in this skill domain.',
        409
      );
    }

    const db = getDb();
    const questionId = generateUuid();
    const now = nowIso();

    db.transaction(() => {
      db.prepare(
        `INSERT INTO questions (
          id, skill_id, topic_id, question_text, question_type, difficulty, explanation,
          marks, source_type, verification_status, created_by, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, 'multiple_choice', ?, ?, ?, ?, 'draft', ?, 1, ?, ?)`
      ).run(
        questionId,
        payload.skillId,
        payload.topicId,
        payload.questionText.trim(),
        payload.difficulty,
        payload.explanation ? payload.explanation.trim() : null,
        payload.marks || 1.0,
        payload.sourceType || 'admin_authored',
        createdByUserId,
        now,
        now
      );

      const optStmt = db.prepare(
        `INSERT INTO question_options (id, question_id, option_label, option_text, is_correct, display_order, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );

      payload.options.forEach((opt, idx) => {
        optStmt.run(
          generateUuid(),
          questionId,
          opt.label,
          opt.text.trim(),
          opt.isCorrect ? 1 : 0,
          idx + 1,
          now
        );
      });

      if (payload.sourceInfo && payload.sourceInfo.sourceName) {
        db.prepare(
          `INSERT INTO question_sources (
            id, question_id, source_name, source_url, source_type, license_information, attribution_notes, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          generateUuid(),
          questionId,
          payload.sourceInfo.sourceName.trim(),
          payload.sourceInfo.sourceUrl?.trim() || null,
          payload.sourceType || 'admin_authored',
          payload.sourceInfo.licenseInformation?.trim() || 'Internal University Faculty',
          payload.sourceInfo.attributionNotes?.trim() || null,
          now
        );
      }
    })();

    return this.getQuestionById(questionId);
  }

  static async updateQuestion(
    id: string,
    payload: QuestionUpdatePayload,
    editorUserId: string
  ): Promise<CompleteQuestionRecord> {
    const existing = await this.getQuestionById(id);
    const db = getDb();

    let contentChanged = false;
    let nextQuestionText = existing.question_text;
    let nextTopicId = existing.topic_id;
    let nextDifficulty = existing.difficulty;
    let nextExplanation = existing.explanation;
    let nextMarks = existing.marks;

    if (payload.questionText && payload.questionText.trim() !== existing.question_text) {
      if (payload.questionText.trim().length <= 5) {
        throw new DatabaseError('Question statement must be longer than 5 characters.', 400);
      }
      nextQuestionText = payload.questionText.trim();
      contentChanged = true;
    }

    if (payload.topicId && payload.topicId !== existing.topic_id) {
      await this.validateSkillAndTopic(existing.skill_id, payload.topicId);
      nextTopicId = payload.topicId;
      contentChanged = true;
    }

    if (payload.difficulty && payload.difficulty !== existing.difficulty) {
      nextDifficulty = payload.difficulty;
      contentChanged = true;
    }

    if (payload.explanation !== undefined) {
      nextExplanation = payload.explanation ? payload.explanation.trim() : null;
    }

    if (payload.marks !== undefined && payload.marks > 0) {
      if (Number(payload.marks) !== Number(existing.marks)) {
        nextMarks = payload.marks;
        contentChanged = true;
      }
    }

    if (payload.options) {
      this.validateOptions(payload.options);
      contentChanged = true;
    }

    let nextStatus = existing.verification_status;
    let nextApprovedAt = existing.approved_at;

    if (
      (existing.verification_status === 'approved' || existing.verification_status === 'rejected') &&
      contentChanged
    ) {
      nextStatus = 'pending_review';
      nextApprovedAt = null;
    }

    const now = nowIso();

    db.transaction(() => {
      db.prepare(
        `UPDATE questions SET
           question_text = ?,
           topic_id = ?,
           difficulty = ?,
           explanation = ?,
           marks = ?,
           verification_status = ?,
           approved_at = ?,
           updated_at = ?
         WHERE id = ?`
      ).run(
        nextQuestionText,
        nextTopicId,
        nextDifficulty,
        nextExplanation,
        nextMarks,
        nextStatus,
        nextApprovedAt,
        now,
        id
      );

      if (payload.options) {
        db.prepare('DELETE FROM question_options WHERE question_id = ?').run(id);
        const optStmt = db.prepare(
          `INSERT INTO question_options (id, question_id, option_label, option_text, is_correct, display_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        );
        payload.options.forEach((opt, idx) => {
          optStmt.run(
            generateUuid(),
            id,
            opt.label,
            opt.text.trim(),
            opt.isCorrect ? 1 : 0,
            idx + 1,
            now
          );
        });
      }

      if (payload.sourceInfo && payload.sourceInfo.sourceName) {
        const existingSource = db
          .prepare('SELECT id FROM question_sources WHERE question_id = ? LIMIT 1')
          .get(id) as { id: string } | undefined;

        if (existingSource) {
          db.prepare(
            `UPDATE question_sources
             SET source_name = ?, source_url = ?, license_information = ?, attribution_notes = ?
             WHERE id = ?`
          ).run(
            payload.sourceInfo.sourceName.trim(),
            payload.sourceInfo.sourceUrl?.trim() || null,
            payload.sourceInfo.licenseInformation?.trim() || null,
            payload.sourceInfo.attributionNotes?.trim() || null,
            existingSource.id
          );
        } else {
          db.prepare(
            `INSERT INTO question_sources (
              id, question_id, source_name, source_url, source_type, license_information, attribution_notes, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            generateUuid(),
            id,
            payload.sourceInfo.sourceName.trim(),
            payload.sourceInfo.sourceUrl?.trim() || null,
            existing.source_type,
            payload.sourceInfo.licenseInformation?.trim() || 'Internal University Faculty',
            payload.sourceInfo.attributionNotes?.trim() || null,
            now
          );
        }
      }

      db.prepare(
        `INSERT INTO question_reviews (
          id, question_id, reviewer_id, review_action, review_comments, previous_status, new_status, created_at
        ) VALUES (?, ?, ?, 'edited', ?, ?, ?, ?)`
      ).run(
        generateUuid(),
        id,
        editorUserId,
        contentChanged && existing.verification_status === 'approved'
          ? 'Question content altered after approval. Automatically reverted to pending review.'
          : 'Question details updated by administrator.',
        existing.verification_status,
        nextStatus,
        now
      );
    })();

    return this.getQuestionById(id);
  }

  static async reviewQuestion(
    id: string,
    action: 'approved' | 'rejected' | 'flagged',
    reviewerUserId: string,
    comments?: string
  ): Promise<CompleteQuestionRecord> {
    const existing = await this.getQuestionById(id);
    const db = getDb();

    if (action === 'approved') {
      this.validateOptions(
        existing.options.map((o) => ({
          label: o.option_label,
          text: o.option_text,
          isCorrect: o.is_correct,
        }))
      );
      if (!existing.question_text || existing.question_text.trim().length <= 5) {
        throw new DatabaseError('Cannot approve an incomplete question statement.', 400);
      }
    }

    let newStatus = existing.verification_status;
    let approvedAt = existing.approved_at;
    let isActive = existing.is_active ? 1 : 0;
    const now = nowIso();

    if (action === 'approved') {
      newStatus = 'approved';
      approvedAt = now;
      isActive = 1;
    } else if (action === 'rejected') {
      newStatus = 'rejected';
    } else if (action === 'flagged') {
      newStatus = 'pending_review';
    }

    db.transaction(() => {
      db.prepare(
        `UPDATE questions
         SET verification_status = ?, reviewed_by = ?, reviewed_at = ?, approved_at = ?, is_active = ?, updated_at = ?
         WHERE id = ?`
      ).run(newStatus, reviewerUserId, now, approvedAt, isActive, now, id);

      db.prepare(
        `INSERT INTO question_reviews (
          id, question_id, reviewer_id, review_action, review_comments, previous_status, new_status, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        generateUuid(),
        id,
        reviewerUserId,
        action,
        comments?.trim() ||
          `Question ${action === 'flagged' ? 'submitted for review' : action} during faculty verification.`,
        existing.verification_status,
        newStatus,
        now
      );
    })();

    return this.getQuestionById(id);
  }

  static async archiveQuestion(id: string, reviewerUserId: string): Promise<CompleteQuestionRecord> {
    const existing = await this.getQuestionById(id);
    const db = getDb();
    const now = nowIso();

    db.transaction(() => {
      db.prepare(
        `UPDATE questions SET verification_status = 'archived', is_active = 0, updated_at = ? WHERE id = ?`
      ).run(now, id);

      db.prepare(
        `INSERT INTO question_reviews (
          id, question_id, reviewer_id, review_action, review_comments, previous_status, new_status, created_at
        ) VALUES (?, ?, ?, 'rejected', ?, ?, 'archived', ?)`
      ).run(
        generateUuid(),
        id,
        reviewerUserId,
        'Question archived by administrator and deactivated from assessment pool.',
        existing.verification_status,
        now
      );
    })();

    return this.getQuestionById(id);
  }

  static async getQuestionStats(): Promise<QuestionBankStatistics> {
    const db = getDb();

    const skills = db
      .prepare('SELECT id, skill_code, name, display_order FROM skills WHERE is_active = 1 ORDER BY display_order ASC')
      .all() as Array<{ id: string; skill_code: string; name: string; display_order: number }>;

    const allQuestions = db
      .prepare('SELECT id, skill_id, verification_status, is_active FROM questions')
      .all() as Array<{
      id: string;
      skill_id: string;
      verification_status: string;
      is_active: number;
    }>;

    let totalApproved = 0;
    let totalPending = 0;
    let totalRejected = 0;
    let totalDraft = 0;
    let totalArchived = 0;

    const skillMap = new Map<
      string,
      { total: number; approved: number; pending: number; rejected: number; draft: number }
    >();

    for (const s of skills) {
      skillMap.set(s.id, { total: 0, approved: 0, pending: 0, rejected: 0, draft: 0 });
    }

    for (const q of allQuestions) {
      const counts = skillMap.get(q.skill_id);
      if (!counts) continue;
      counts.total++;
      if (q.verification_status === 'approved' && intToBool(q.is_active)) {
        counts.approved++;
        totalApproved++;
      } else if (q.verification_status === 'pending_review') {
        counts.pending++;
        totalPending++;
      } else if (q.verification_status === 'rejected') {
        counts.rejected++;
        totalRejected++;
      } else if (q.verification_status === 'draft') {
        counts.draft++;
        totalDraft++;
      } else if (q.verification_status === 'archived' || !intToBool(q.is_active)) {
        totalArchived++;
      }
    }

    let allSkillsReady = true;
    const skillReadiness: SkillCoverageStatus[] = skills.map((s) => {
      const counts = skillMap.get(s.id) || {
        total: 0,
        approved: 0,
        pending: 0,
        rejected: 0,
        draft: 0,
      };
      const minRequired = 8;
      const maxRequired = 10;
      const isReady = counts.approved >= minRequired;
      const shortage = Math.max(0, minRequired - counts.approved);
      if (!isReady) allSkillsReady = false;

      return {
        skillId: s.id,
        skillCode: s.skill_code,
        skillName: s.name,
        totalQuestions: counts.total,
        approvedQuestions: counts.approved,
        pendingQuestions: counts.pending,
        rejectedQuestions: counts.rejected,
        draftQuestions: counts.draft,
        minRequired,
        maxRequired,
        isAssessmentReady: isReady,
        shortage,
      };
    });

    return {
      totalQuestions: allQuestions.length,
      approvedQuestions: totalApproved,
      pendingQuestions: totalPending,
      rejectedQuestions: totalRejected,
      draftQuestions: totalDraft,
      archivedQuestions: totalArchived,
      overallAssessmentReady: allSkillsReady,
      totalApprovedQuestions: totalApproved,
      targetAssessmentRange: '48 to 60 Approved Questions (8 to 10 per skill)',
      skillReadiness,
    };
  }

  static parseCsvRecords(csvText: string): Array<Record<string, string>> {
    const text = csvText.replace(/^\uFEFF/, '').trim();
    if (!text) return [];

    const rows: string[][] = [];
    let currentRow: string[] = [];
    let currentField = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          currentField += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          currentField += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\r' && next === '\n') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }

    if (currentField.length > 0 || currentRow.length > 0) {
      currentRow.push(currentField.trim());
      rows.push(currentRow);
    }

    if (rows.length < 2) return [];

    const headers = rows[0].map((h) => h.toLowerCase().replace(/\s+/g, '_'));
    const records: Array<Record<string, string>> = [];

    for (let r = 1; r < rows.length; r++) {
      const cols = rows[r];
      if (cols.every((c) => !c)) continue;
      const obj: Record<string, string> = {};
      headers.forEach((header, idx) => {
        if (header) {
          obj[header] = (cols[idx] ?? '').trim();
        }
      });
      records.push(obj);
    }

    return records;
  }

  static async bulkImportQuestions(
    input: {
      items?: any[];
      csvText?: string;
      defaultSourceName?: string;
      defaultLicense?: string;
    },
    adminUserId: string
  ): Promise<{
    totalRows: number;
    importedCount: number;
    skippedDuplicatesCount: number;
    invalidCount: number;
    importedIds: string[];
    errors: Array<{ row: number; reason: string }>;
  }> {
    let rawRows: any[] = [];
    if (Array.isArray(input.items) && input.items.length > 0) {
      rawRows = input.items;
    } else if (typeof input.csvText === 'string' && input.csvText.trim().length > 0) {
      rawRows = this.parseCsvRecords(input.csvText);
    } else {
      throw new DatabaseError(
        'Provide either non-empty JSON items array or csvText content for bulk import.',
        400
      );
    }

    if (rawRows.length > 250) {
      throw new DatabaseError('Bulk import is limited to 250 questions per batch.', 400);
    }

    const db = getDb();
    const skillRows = db
      .prepare('SELECT id, skill_code, name FROM skills WHERE is_active = 1')
      .all() as Array<{ id: string; skill_code: string; name: string }>;
    const topicRows = db
      .prepare('SELECT id, skill_id, topic_name FROM skill_topics WHERE is_active = 1')
      .all() as Array<{ id: string; skill_id: string; topic_name: string }>;

    const skillLookup = new Map<string, { id: string; skill_code: string; name: string }>();
    for (const s of skillRows) {
      skillLookup.set(s.id.toLowerCase(), s);
      skillLookup.set(s.skill_code.toLowerCase(), s);
      skillLookup.set(s.name.toLowerCase(), s);
    }

    const topicById = new Map(topicRows.map((t) => [t.id.toLowerCase(), t]));
    const topicBySkillAndName = new Map<string, { id: string; skill_id: string; topic_name: string }>();
    for (const t of topicRows) {
      topicBySkillAndName.set(`${t.skill_id}::${t.topic_name.toLowerCase()}`, t);
    }

    const batchNormalizedTexts = new Set<string>();
    const importedIds: string[] = [];
    const errors: Array<{ row: number; reason: string }> = [];
    let skippedDuplicatesCount = 0;
    let invalidCount = 0;

    const now = nowIso();
    const defaultSource = (input.defaultSourceName || 'Bulk Faculty Import').trim();
    const defaultLicense = (input.defaultLicense || 'Internal Academic Curriculum').trim();

    for (let idx = 0; idx < rawRows.length; idx++) {
      const rowNum = idx + 1;
      const item = rawRows[idx] || {};

      const rawSkill = String(
        item.skill_id || item.skillId || item.skill_code || item.skillCode || item.skill_name || item.skill || ''
      )
        .trim()
        .toLowerCase();
      const matchedSkill = skillLookup.get(rawSkill);
      if (!matchedSkill) {
        invalidCount++;
        errors.push({
          row: rowNum,
          reason: `Unapproved or missing skill "${rawSkill}". Must belong to the 6 core skills.`,
        });
        continue;
      }

      const rawTopic = String(
        item.topic_id || item.topicId || item.topic_name || item.topicName || item.topic || ''
      )
        .trim()
        .toLowerCase();
      const matchedTopic =
        (rawTopic && topicById.get(rawTopic)?.skill_id === matchedSkill.id
          ? topicById.get(rawTopic)
          : undefined) || topicBySkillAndName.get(`${matchedSkill.id}::${rawTopic}`);
      if (!matchedTopic) {
        invalidCount++;
        errors.push({
          row: rowNum,
          reason: `Invalid topic "${rawTopic}" for skill ${matchedSkill.name}.`,
        });
        continue;
      }

      const difficulty = String(item.difficulty || '').trim().toLowerCase();
      if (!['easy', 'medium', 'hard'].includes(difficulty)) {
        invalidCount++;
        errors.push({
          row: rowNum,
          reason: `Invalid difficulty "${item.difficulty}". Expected easy, medium, or hard.`,
        });
        continue;
      }

      const questionText = String(item.question_text || item.questionText || item.question || '').trim();
      if (questionText.length <= 5) {
        invalidCount++;
        errors.push({ row: rowNum, reason: 'Question prompt must exceed 5 characters.' });
        continue;
      }

      let normalizedOptions: Array<{ label: OptionLabel; text: string; isCorrect: boolean }> = [];
      if (Array.isArray(item.options) && item.options.length >= 2) {
        normalizedOptions = item.options.map((opt: any, oIdx: number) => ({
          label: String(opt.label || opt.option_label || (['A', 'B', 'C', 'D'][oIdx] || 'A'))
            .trim()
            .toUpperCase() as OptionLabel,
          text: String(opt.text ?? opt.option_text ?? '').trim(),
          isCorrect: Boolean(opt.isCorrect ?? opt.is_correct),
        }));
      } else {
        const correctLabel = String(item.correct_option || item.correctOption || item.correct_answer || '')
          .trim()
          .toUpperCase();
        const candidatePairs: Array<[OptionLabel, string]> = [
          ['A', String(item.option_a ?? item.optionA ?? '').trim()],
          ['B', String(item.option_b ?? item.optionB ?? '').trim()],
          ['C', String(item.option_c ?? item.optionC ?? '').trim()],
          ['D', String(item.option_d ?? item.optionD ?? '').trim()],
        ];
        normalizedOptions = candidatePairs
          .filter(([, txt]) => txt.length > 0)
          .map(([label, txt]) => ({
            label,
            text: txt,
            isCorrect: label === correctLabel,
          }));
      }

      if (normalizedOptions.length !== 4) {
        invalidCount++;
        errors.push({
          row: rowNum,
          reason: `Imported MCQs must provide all 4 options (A, B, C, D); received ${normalizedOptions.length}.`,
        });
        continue;
      }

      try {
        this.validateOptions(normalizedOptions);
      } catch (valErr: any) {
        invalidCount++;
        errors.push({ row: rowNum, reason: valErr?.message || 'Invalid MCQ options.' });
        continue;
      }

      const normText = DuplicateDetectionService.normalizeText(questionText);
      if (batchNormalizedTexts.has(normText)) {
        skippedDuplicatesCount++;
        errors.push({ row: rowNum, reason: 'Duplicate question within uploaded batch.' });
        continue;
      }

      const dupCheck = await DuplicateDetectionService.checkForDuplicates(questionText, matchedSkill.id);
      if (dupCheck.isExactMatch) {
        skippedDuplicatesCount++;
        errors.push({ row: rowNum, reason: 'Exact duplicate already exists in question bank.' });
        continue;
      }

      const marks = item.marks !== undefined && item.marks !== '' ? Number(item.marks) : 1;
      if (Number.isNaN(marks) || marks <= 0) {
        invalidCount++;
        errors.push({ row: rowNum, reason: 'Marks must be a positive number.' });
        continue;
      }

      const explanation = item.explanation ? String(item.explanation).trim() : null;
      const sourceName = String(item.source_name || item.sourceName || defaultSource).trim();
      const licenseInfo = String(item.license_information || item.licenseInformation || defaultLicense).trim();
      const sourceUrl = item.source_url || item.sourceUrl ? String(item.source_url || item.sourceUrl).trim() : null;
      const attributionNotes =
        item.attribution_notes || item.attributionNotes
          ? String(item.attribution_notes || item.attributionNotes).trim()
          : 'Imported via Admin Bulk Question Importer (pending faculty approval).';

      const questionId = generateUuid();
      db.transaction(() => {
        db.prepare(
          `INSERT INTO questions (
            id, skill_id, topic_id, question_text, question_type, difficulty, explanation,
            marks, source_type, verification_status, created_by, is_active, created_at, updated_at
          ) VALUES (?, ?, ?, ?, 'multiple_choice', ?, ?, ?, 'curated', 'pending_review', ?, 1, ?, ?)`
        ).run(
          questionId,
          matchedSkill.id,
          matchedTopic.id,
          questionText,
          difficulty,
          explanation,
          marks,
          adminUserId,
          now,
          now
        );

        const optStmt = db.prepare(
          `INSERT INTO question_options (id, question_id, option_label, option_text, is_correct, display_order, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        );
        normalizedOptions.forEach((opt, oIdx) => {
          optStmt.run(generateUuid(), questionId, opt.label, opt.text, opt.isCorrect ? 1 : 0, oIdx + 1, now);
        });

        db.prepare(
          `INSERT INTO question_sources (
            id, question_id, source_name, source_url, source_type, license_information, attribution_notes, created_at
          ) VALUES (?, ?, ?, ?, 'curated', ?, ?, ?)`
        ).run(generateUuid(), questionId, sourceName, sourceUrl, licenseInfo, attributionNotes, now);

        db.prepare(
          `INSERT INTO question_reviews (
            id, question_id, reviewer_id, review_action, review_comments, previous_status, new_status, created_at
          ) VALUES (?, ?, ?, 'flagged', ?, 'draft', 'pending_review', ?)`
        ).run(
          generateUuid(),
          questionId,
          adminUserId,
          'Bulk imported and staged in pending_review queue for faculty verification.',
          now
        );
      })();

      batchNormalizedTexts.add(normText);
      importedIds.push(questionId);
    }

    return {
      totalRows: rawRows.length,
      importedCount: importedIds.length,
      skippedDuplicatesCount,
      invalidCount,
      importedIds,
      errors,
    };
  }
}

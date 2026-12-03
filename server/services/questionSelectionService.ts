import crypto from 'crypto';
import { getDb, intToBool } from '../database/connection';
import { DatabaseError } from '../utils/databaseErrors';
import {
  AssessmentReadinessReport,
  SkillQuotaInput,
  SkillReadinessDetail,
  StudentSafeOption,
} from '../types/assessments';
import { SystemSettingsService } from './systemSettingsService';

export interface ApprovedSkillRule {
  skill_id: string;
  skill_code: string;
  skill_name: string;
  display_order: number;
  minimum_questions: number;
  maximum_questions: number;
  default_questions: number;
}

export interface FrozenQuestionPayload {
  source_question_id: string;
  skill_id: string;
  topic_id: string;
  topic_name: string | null;
  skill_name: string;
  difficulty: 'easy' | 'medium' | 'hard';
  question_snapshot: {
    question_text: string;
    question_type: 'multiple_choice';
    difficulty: 'easy' | 'medium' | 'hard';
    explanation: string | null;
    topic_id: string;
    topic_name: string | null;
    skill_code: string;
    skill_name: string;
  };
  option_snapshot: StudentSafeOption[];
  correct_answer_snapshot: string;
  marks_snapshot: number;
  display_order: number;
}

export interface SelectionResult {
  questions: FrozenQuestionPayload[];
  selectionMetadata: {
    unseen_count: number;
    cooldown_eligible_seen_count: number;
    reused_after_exhaustion_count: number;
    reused_after_exhaustion: boolean;
    skill_breakdown: Record<string, { selected: number; unseen: number; reused: number }>;
  };
}

function shuffleInPlace<T>(arr: T[]): T[] {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = crypto.randomInt(0, i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export class QuestionSelectionService {
  /**
   * Loads the 6 strictly approved skills and their 8–10 question quota rules from SQLite.
   */
  static async getApprovedSkillRules(): Promise<ApprovedSkillRule[]> {
    const db = getDb();
    const rows = db
      .prepare(
        `SELECT asc_cfg.skill_id, asc_cfg.minimum_questions, asc_cfg.maximum_questions,
                asc_cfg.default_questions, asc_cfg.is_required,
                s.skill_code, s.name AS skill_name, s.display_order
         FROM assessment_skill_config asc_cfg
         INNER JOIN skills s ON s.id = asc_cfg.skill_id
         WHERE s.is_active = 1
         ORDER BY s.display_order ASC`
      )
      .all() as any[];

    if (!rows || rows.length !== 6) {
      throw new DatabaseError(
        `Architectural violation: Expected exactly 6 approved skill configurations, found ${rows?.length ?? 0}.`,
        500,
        'SKILL_CONFIG_INVALID'
      );
    }

    const rules: ApprovedSkillRule[] = rows.map((row) => ({
      skill_id: row.skill_id,
      skill_code: row.skill_code,
      skill_name: row.skill_name,
      display_order: Number(row.display_order),
      minimum_questions: Number(row.minimum_questions),
      maximum_questions: Number(row.maximum_questions),
      default_questions: Number(row.default_questions),
    }));

    for (const r of rules) {
      if (r.minimum_questions < 8 || r.maximum_questions > 10 || r.minimum_questions > r.maximum_questions) {
        throw new DatabaseError(
          `Invalid skill quota configuration for ${r.skill_name}: must remain within [8, 10].`,
          500,
          'SKILL_CONFIG_INVALID'
        );
      }
    }

    return rules;
  }

  /**
   * Validates and normalizes admin-provided skill quotas against the 6 approved skills (8-10 each, 48-60 total).
   */
  static validateSkillQuotas(
    requestedQuotas: SkillQuotaInput[] | undefined,
    rules: ApprovedSkillRule[]
  ): Map<string, number> {
    const ruleMap = new Map(rules.map((r) => [r.skill_id, r]));
    const quotaMap = new Map<string, number>();

    if (!requestedQuotas || requestedQuotas.length === 0) {
      for (const r of rules) {
        quotaMap.set(r.skill_id, r.default_questions);
      }
      return quotaMap;
    }

    for (const item of requestedQuotas) {
      if (!ruleMap.has(item.skill_id)) {
        throw new DatabaseError(
          `Disallowed or unrecognized skill ID "${item.skill_id}". Only the 6 approved skills (Python, OOPs, Data Structures, Algorithms, SQL, Web Development) are permitted.`,
          400,
          'INVALID_SKILL_DOMAIN'
        );
      }
      if (quotaMap.has(item.skill_id)) {
        throw new DatabaseError(
          `Duplicate quota assignment detected for skill ID "${item.skill_id}".`,
          400,
          'DUPLICATE_SKILL_QUOTA'
        );
      }

      const count = Number(item.question_count);
      const rule = ruleMap.get(item.skill_id)!;
      if (!Number.isInteger(count) || count < rule.minimum_questions || count > rule.maximum_questions) {
        throw new DatabaseError(
          `Question count for ${rule.skill_name} must be an integer between ${rule.minimum_questions} and ${rule.maximum_questions} (received ${item.question_count}).`,
          400,
          'INVALID_SKILL_QUOTA'
        );
      }

      quotaMap.set(item.skill_id, count);
    }

    for (const r of rules) {
      if (!quotaMap.has(r.skill_id)) {
        throw new DatabaseError(
          `Missing mandatory skill quota for ${r.skill_name}. All 6 approved skills are required.`,
          400,
          'MISSING_SKILL_QUOTA'
        );
      }
    }

    const total = Array.from(quotaMap.values()).reduce((sum, n) => sum + n, 0);
    if (total < 48 || total > 60) {
      throw new DatabaseError(
        `Total assessment question count must be between 48 and 60 (calculated ${total}).`,
        400,
        'INVALID_TOTAL_QUESTIONS'
      );
    }

    return quotaMap;
  }

  /**
   * Audits live SQLite question bank readiness for a target quota map.
   */
  static async evaluateReadiness(
    quotaBySkillId: Map<string, number>,
    rules?: ApprovedSkillRule[]
  ): Promise<AssessmentReadinessReport> {
    const skillRules = rules ?? (await this.getApprovedSkillRules());
    const db = getDb();

    const approvedQuestions = db
      .prepare(
        `SELECT id, skill_id FROM questions WHERE verification_status = 'approved' AND is_active = 1`
      )
      .all() as Array<{ id: string; skill_id: string }>;

    const optionRows = db
      .prepare(
        `SELECT qo.question_id, qo.is_correct
         FROM question_options qo
         INNER JOIN questions q ON q.id = qo.question_id
         WHERE q.verification_status = 'approved' AND q.is_active = 1`
      )
      .all() as Array<{ question_id: string; is_correct: number }>;

    const optionsByQ = new Map<string, { total: number; correct: number }>();
    for (const o of optionRows) {
      const cur = optionsByQ.get(o.question_id) || { total: 0, correct: 0 };
      cur.total += 1;
      if (intToBool(o.is_correct)) cur.correct += 1;
      optionsByQ.set(o.question_id, cur);
    }

    const validCountBySkill = new Map<string, number>();
    for (const q of approvedQuestions) {
      const stats = optionsByQ.get(q.id);
      if (stats && stats.total >= 2 && stats.correct === 1) {
        validCountBySkill.set(q.skill_id, (validCountBySkill.get(q.skill_id) || 0) + 1);
      }
    }

    const skills: SkillReadinessDetail[] = [];
    const shortages: string[] = [];
    let totalRequired = 0;
    let totalAvailable = 0;

    for (const rule of skillRules) {
      const required = quotaBySkillId.get(rule.skill_id) ?? rule.minimum_questions;
      const available = validCountBySkill.get(rule.skill_id) || 0;
      const shortage = Math.max(0, required - available);
      const isReady = shortage === 0;

      totalRequired += required;
      totalAvailable += available;

      if (!isReady) {
        shortages.push(`${rule.skill_name} (${available}/${required} approved)`);
      }

      skills.push({
        skill_id: rule.skill_id,
        skill_code: rule.skill_code,
        skill_name: rule.skill_name,
        required_count: required,
        approved_available_count: available,
        is_ready: isReady,
        shortage,
      });
    }

    const isReady = shortages.length === 0;
    return {
      is_ready: isReady,
      total_required_questions: totalRequired,
      total_approved_available: totalAvailable,
      skills,
      shortage_summary: isReady
        ? null
        : `Insufficient approved active questions for: ${shortages.join(', ')}. Each skill requires at least its configured 8–10 approved questions.`,
    };
  }

  /**
   * Selects balanced, repeat-resistant approved questions across all 6 skills for a student attempt.
   */
  static async selectQuestionsForAttempt(
    studentId: string,
    quotaBySkillId: Map<string, number>,
    cooldownDaysOverride?: number,
    recentAttemptsLimitOverride?: number
  ): Promise<SelectionResult> {
    const cooldownDays =
      cooldownDaysOverride ??
      SystemSettingsService.getNumericSetting('question_cooldown_days', 30);
    const recentAttemptsLimit =
      recentAttemptsLimitOverride ??
      SystemSettingsService.getNumericSetting('recent_attempts_exclusion_count', 3);

    const skillRules = await this.getApprovedSkillRules();
    const db = getDb();

    // 1. Load all active approved questions with topic & options
    const allApprovedRows = db
      .prepare(
        `SELECT q.id, q.skill_id, q.topic_id, q.question_text, q.question_type, q.difficulty, q.explanation, q.marks,
                st.topic_name
         FROM questions q
         LEFT JOIN skill_topics st ON st.id = q.topic_id
         WHERE q.verification_status = 'approved' AND q.is_active = 1`
      )
      .all() as any[];

    const allOptionRows = db
      .prepare(
        `SELECT qo.id, qo.question_id, qo.option_label, qo.option_text, qo.is_correct, qo.display_order
         FROM question_options qo
         INNER JOIN questions q ON q.id = qo.question_id
         WHERE q.verification_status = 'approved' AND q.is_active = 1
         ORDER BY qo.display_order ASC, qo.option_label ASC`
      )
      .all() as any[];

    const optionsByQuestion = new Map<string, any[]>();
    for (const o of allOptionRows) {
      const list = optionsByQuestion.get(o.question_id) || [];
      list.push({
        id: o.id,
        option_label: o.option_label,
        option_text: o.option_text,
        is_correct: intToBool(o.is_correct),
        display_order: Number(o.display_order),
      });
      optionsByQuestion.set(o.question_id, list);
    }

    const validQuestionsBySkill = new Map<string, any[]>();
    for (const q of allApprovedRows) {
      const options = optionsByQuestion.get(q.id) || [];
      const correctOptions = options.filter((o) => o.is_correct === true);
      if (options.length >= 2 && correctOptions.length === 1) {
        const list = validQuestionsBySkill.get(q.skill_id) || [];
        list.push({
          ...q,
          question_options: options,
        });
        validQuestionsBySkill.set(q.skill_id, list);
      }
    }

    // Strict sufficiency verification across all 6 skills
    const shortages: string[] = [];
    for (const rule of skillRules) {
      const required = quotaBySkillId.get(rule.skill_id) ?? rule.minimum_questions;
      const available = (validQuestionsBySkill.get(rule.skill_id) || []).length;
      if (available < required) {
        shortages.push(`${rule.skill_name}: ${available} approved available, ${required} required`);
      }
    }

    if (shortages.length > 0) {
      throw new DatabaseError(
        `Cannot start assessment because the approved question bank has insufficient questions: ${shortages.join('; ')}.`,
        409,
        'INSUFFICIENT_APPROVED_QUESTIONS'
      );
    }

    // 2. Load student's question exposure history and recent attempt exclusion set
    const historyRows = db
      .prepare(
        `SELECT question_id, times_seen, last_seen_at
         FROM question_attempt_history
         WHERE student_id = ?`
      )
      .all(studentId) as Array<{ question_id: string; times_seen: number; last_seen_at: string }>;

    const historyMap = new Map<string, { times_seen: number; last_seen_at: string }>();
    for (const h of historyRows) {
      historyMap.set(h.question_id, {
        times_seen: Number(h.times_seen),
        last_seen_at: h.last_seen_at,
      });
    }

    const recentSeenQuestionIds = new Set<string>();
    if (recentAttemptsLimit > 0) {
      const recentAttempts = db
        .prepare(
          `SELECT id FROM assessment_attempts
           WHERE student_id = ? AND status IN ('submitted', 'expired', 'in_progress')
           ORDER BY started_at DESC
           LIMIT ?`
        )
        .all(studentId, recentAttemptsLimit) as Array<{ id: string }>;

      if (recentAttempts.length > 0) {
        const placeholders = recentAttempts.map(() => '?').join(',');
        const recentQs = db
          .prepare(
            `SELECT DISTINCT source_question_id
             FROM assessment_questions
             WHERE assessment_attempt_id IN (${placeholders})`
          )
          .all(...recentAttempts.map((a) => a.id)) as Array<{ source_question_id: string }>;
        for (const r of recentQs) {
          recentSeenQuestionIds.add(r.source_question_id);
        }
      }
    }

    const cooldownCutoffMs = Date.now() - Math.max(0, cooldownDays) * 24 * 60 * 60 * 1000;

    const selectedFrozen: FrozenQuestionPayload[] = [];
    let unseenCount = 0;
    let cooldownEligibleSeenCount = 0;
    let reusedAfterExhaustionCount = 0;
    const skillBreakdown: Record<string, { selected: number; unseen: number; reused: number }> = {};

    let displayOrderCounter = 1;

    for (const rule of skillRules) {
      const required = quotaBySkillId.get(rule.skill_id) ?? rule.minimum_questions;
      const skillPool = validQuestionsBySkill.get(rule.skill_id) || [];

      const tier1Unseen: any[] = [];
      const tier2EligibleSeen: any[] = [];
      const tier3CooldownFallback: any[] = [];

      for (const q of skillPool) {
        const hist = historyMap.get(q.id);
        const inRecentAttempt = recentSeenQuestionIds.has(q.id);
        const lastSeenMs = hist?.last_seen_at ? new Date(hist.last_seen_at).getTime() : 0;
        const inCooldown = Boolean(hist && lastSeenMs > cooldownCutoffMs);
        const isEligible = !inRecentAttempt && !inCooldown;

        if (isEligible) {
          if (!hist || hist.times_seen === 0) {
            tier1Unseen.push(q);
          } else {
            tier2EligibleSeen.push(q);
          }
        } else {
          tier3CooldownFallback.push(q);
        }
      }

      const pickedFromTier1 = this.pickBalancedFromPool(tier1Unseen, required);
      const remainingAfterTier1 = required - pickedFromTier1.length;

      let pickedFromTier2: any[] = [];
      if (remainingAfterTier1 > 0) {
        tier2EligibleSeen.sort((a, b) => {
          const ha = historyMap.get(a.id);
          const hb = historyMap.get(b.id);
          const seenDiff = (ha?.times_seen || 0) - (hb?.times_seen || 0);
          if (seenDiff !== 0) return seenDiff;
          return (ha?.last_seen_at || '').localeCompare(hb?.last_seen_at || '');
        });
        pickedFromTier2 = tier2EligibleSeen.slice(0, remainingAfterTier1);
      }

      const remainingAfterTier2 = required - pickedFromTier1.length - pickedFromTier2.length;
      let pickedFromTier3: any[] = [];
      if (remainingAfterTier2 > 0) {
        tier3CooldownFallback.sort((a, b) => {
          const ha = historyMap.get(a.id);
          const hb = historyMap.get(b.id);
          const seenDiff = (ha?.times_seen || 0) - (hb?.times_seen || 0);
          if (seenDiff !== 0) return seenDiff;
          return (ha?.last_seen_at || '').localeCompare(hb?.last_seen_at || '');
        });
        pickedFromTier3 = tier3CooldownFallback.slice(0, remainingAfterTier2);
      }

      const combinedForSkill = shuffleInPlace([
        ...pickedFromTier1,
        ...pickedFromTier2,
        ...pickedFromTier3,
      ]);

      if (combinedForSkill.length !== required) {
        throw new DatabaseError(
          `Selection mismatch for ${rule.skill_name}: expected ${required}, selected ${combinedForSkill.length}.`,
          500
        );
      }

      unseenCount += pickedFromTier1.length;
      cooldownEligibleSeenCount += pickedFromTier2.length;
      reusedAfterExhaustionCount += pickedFromTier3.length;

      skillBreakdown[rule.skill_name] = {
        selected: combinedForSkill.length,
        unseen: pickedFromTier1.length,
        reused: pickedFromTier3.length,
      };

      for (const q of combinedForSkill) {
        const shuffled = this.shuffleOptionsForAttempt(q.question_options || []);

        const topicName = q.topic_name ?? null;

        selectedFrozen.push({
          source_question_id: q.id,
          skill_id: q.skill_id,
          topic_id: q.topic_id,
          topic_name: topicName,
          skill_name: rule.skill_name,
          difficulty: q.difficulty,
          question_snapshot: {
            question_text: q.question_text,
            question_type: 'multiple_choice',
            difficulty: q.difficulty,
            explanation: q.explanation ?? null,
            topic_id: q.topic_id,
            topic_name: topicName,
            skill_code: rule.skill_code,
            skill_name: rule.skill_name,
          },
          option_snapshot: shuffled.options,
          correct_answer_snapshot: shuffled.correctOptionLabel,
          marks_snapshot: Number(q.marks) || 1,
          display_order: displayOrderCounter++,
        });
      }
    }

    return {
      questions: selectedFrozen,
      selectionMetadata: {
        unseen_count: unseenCount,
        cooldown_eligible_seen_count: cooldownEligibleSeenCount,
        reused_after_exhaustion_count: reusedAfterExhaustionCount,
        reused_after_exhaustion: reusedAfterExhaustionCount > 0,
        skill_breakdown: skillBreakdown,
      },
    };
  }

  /**
   * Shuffles MCQ options using crypto.randomInt, assigns sequential A/B/C/D labels,
   * and returns student-safe options paired with the new correct answer label.
   */
  static shuffleOptionsForAttempt(
    rawOptions: Array<{
      id: string;
      option_label: string;
      option_text: string;
      is_correct: boolean;
      display_order: number;
    }>
  ): { options: StudentSafeOption[]; correctOptionLabel: string } {
    const DISPLAY_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];
    const baseOptions = [...(rawOptions || [])].sort(
      (a, b) => a.display_order - b.display_order || a.option_label.localeCompare(b.option_label)
    );
    const randomizedOptions = shuffleInPlace(baseOptions);

    let correctOptionLabel = '';
    const safeOptions: StudentSafeOption[] = randomizedOptions.map((o, oIdx) => {
      const assignedLabel = DISPLAY_LABELS[oIdx] || o.option_label;
      if (o.is_correct === true) {
        correctOptionLabel = assignedLabel;
      }
      return {
        id: o.id,
        option_label: assignedLabel,
        option_text: o.option_text,
        display_order: oIdx + 1,
      };
    });

    if (!correctOptionLabel) {
      throw new DatabaseError('Question is missing a designated correct option.', 500);
    }

    return { options: safeOptions, correctOptionLabel };
  }

  private static pickBalancedFromPool(pool: any[], count: number): any[] {
    if (pool.length <= count) {
      return shuffleInPlace([...pool]);
    }

    const byTopic = new Map<string, any[]>();
    for (const q of shuffleInPlace([...pool])) {
      const list = byTopic.get(q.topic_id) || [];
      list.push(q);
      byTopic.set(q.topic_id, list);
    }

    const difficultyPriority = ['medium', 'easy', 'hard'];
    for (const [topicId, list] of byTopic.entries()) {
      const buckets: Record<string, any[]> = { easy: [], medium: [], hard: [] };
      for (const q of list) {
        (buckets[q.difficulty] || buckets.medium).push(q);
      }
      const interleaved: any[] = [];
      let remaining = list.length;
      while (remaining > 0) {
        for (const diff of difficultyPriority) {
          if (buckets[diff].length > 0) {
            interleaved.push(buckets[diff].pop()!);
            remaining--;
          }
        }
      }
      byTopic.set(topicId, interleaved);
    }

    const topicKeys = shuffleInPlace(Array.from(byTopic.keys()));
    const selected: any[] = [];
    const topicCursors = new Map<string, number>(topicKeys.map((k) => [k, 0]));

    while (selected.length < count) {
      let pickedAny = false;
      for (const topicId of topicKeys) {
        if (selected.length >= count) break;
        const bucket = byTopic.get(topicId)!;
        const cursor = topicCursors.get(topicId)!;
        if (cursor < bucket.length) {
          selected.push(bucket[cursor]);
          topicCursors.set(topicId, cursor + 1);
          pickedAny = true;
        }
      }
      if (!pickedAny) break;
    }

    return selected;
  }
}

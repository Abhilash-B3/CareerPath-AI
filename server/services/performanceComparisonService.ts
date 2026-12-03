import {
  generateUuid,
  getDb,
  nowIso,
  parseJsonSafe,
  toJsonString,
} from '../database/connection';
import { DatabaseError } from '../utils/databaseErrors';
import {
  AssessmentComparisonRecord,
  ComparabilityReport,
  ComparabilityStatus,
  SkillComparisonItem,
  SkillDeltaDirection,
} from '../types/analytics';
import { QuestionSelectionService } from './questionSelectionService';

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export interface AttemptForComparison {
  id: string;
  assessment_id: string;
  student_id: string;
  attempt_type: string;
  status: string;
  started_at: string;
  submitted_at: string | null;
  finalized_at: string | null;
  total_questions: number;
  total_marks: number;
  percentage: number | null;
  skill_results: any[];
  assessment?: {
    id: string;
    assessment_name: string;
    assessment_type: string;
    duration_minutes: number;
    learning_cycle_key?: string | null;
    paired_pre_assessment_id?: string | null;
  };
  question_snapshots?: Array<{
    skill_id: string;
    topic_id: string | null;
    difficulty: string | null;
  }>;
}

export class PerformanceComparisonService {
  static computeComparison(
    preAttempt: AttemptForComparison,
    postAttempt: AttemptForComparison,
    approvedSkills: Array<{ skill_id: string; skill_code: string; skill_name: string; display_order: number }>
  ): Omit<AssessmentComparisonRecord, 'id'> {
    const blockingReasons: string[] = [];
    const warnings: string[] = [];

    if (preAttempt.student_id !== postAttempt.student_id) {
      blockingReasons.push('Pre-assessment and post-assessment must belong to the same student.');
    }

    const isCompleted = (a: AttemptForComparison) =>
      (a.status === 'submitted' || a.status === 'expired') &&
      a.finalized_at !== null &&
      a.percentage !== null;

    if (!isCompleted(preAttempt)) {
      blockingReasons.push('Pre-assessment attempt must be finalized/completed before comparison.');
    }
    if (!isCompleted(postAttempt)) {
      blockingReasons.push('Post-assessment attempt must be finalized/completed before comparison.');
    }

    if (preAttempt.attempt_type !== 'pre') {
      blockingReasons.push(`Baseline attempt has type "${preAttempt.attempt_type}"; expected "pre".`);
    }
    if (postAttempt.attempt_type !== 'post') {
      blockingReasons.push(`Post attempt has type "${postAttempt.attempt_type}"; expected "post".`);
    }

    let pairingMethod: 'paired_pre_assessment_id' | 'learning_cycle_key' | 'none' = 'none';
    const preCycle = preAttempt.assessment?.learning_cycle_key?.trim().toLowerCase() || '';
    const postCycle = postAttempt.assessment?.learning_cycle_key?.trim().toLowerCase() || '';
    const linkedPreId = postAttempt.assessment?.paired_pre_assessment_id || null;

    if (linkedPreId && linkedPreId === preAttempt.assessment_id) {
      pairingMethod = 'paired_pre_assessment_id';
    } else if (preCycle && postCycle && preCycle === postCycle) {
      pairingMethod = 'learning_cycle_key';
    } else {
      blockingReasons.push(
        'Pre and post assessments lack an explicit pairing relationship (paired_pre_assessment_id or matching learning_cycle_key).'
      );
    }

    if (new Date(postAttempt.started_at).getTime() < new Date(preAttempt.started_at).getTime()) {
      warnings.push('Post-assessment was started chronologically earlier than the pre-assessment.');
    }

    if (preAttempt.status === 'expired' || postAttempt.status === 'expired') {
      warnings.push('One or both attempts timed out and were auto-finalized at deadline.');
    }

    const preSkillMap = new Map<string, any>();
    for (const sr of Array.isArray(preAttempt.skill_results) ? preAttempt.skill_results : []) {
      preSkillMap.set(sr.skill_id, sr);
    }
    const postSkillMap = new Map<string, any>();
    for (const sr of Array.isArray(postAttempt.skill_results) ? postAttempt.skill_results : []) {
      postSkillMap.set(sr.skill_id, sr);
    }

    let sixSkillCoverageValid = approvedSkills.length === 6;
    let maxSkillCountDiff = 0;

    const preTopicsBySkill = new Map<string, Set<string>>();
    const postTopicsBySkill = new Map<string, Set<string>>();
    const preDiffDist: Record<string, number> = { easy: 0, medium: 0, hard: 0 };
    const postDiffDist: Record<string, number> = { easy: 0, medium: 0, hard: 0 };

    for (const snap of preAttempt.question_snapshots || []) {
      if (snap.topic_id) {
        const set = preTopicsBySkill.get(snap.skill_id) || new Set<string>();
        set.add(snap.topic_id);
        preTopicsBySkill.set(snap.skill_id, set);
      }
      if (snap.difficulty && preDiffDist[snap.difficulty] !== undefined) {
        preDiffDist[snap.difficulty] += 1;
      }
    }

    for (const snap of postAttempt.question_snapshots || []) {
      if (snap.topic_id) {
        const set = postTopicsBySkill.get(snap.skill_id) || new Set<string>();
        set.add(snap.topic_id);
        postTopicsBySkill.set(snap.skill_id, set);
      }
      if (snap.difficulty && postDiffDist[snap.difficulty] !== undefined) {
        postDiffDist[snap.difficulty] += 1;
      }
    }

    const skillComparisons: SkillComparisonItem[] = [];
    const improvedSkills: string[] = [];
    const unchangedSkills: string[] = [];
    const declinedSkills: string[] = [];

    for (const skill of approvedSkills) {
      const preSr = preSkillMap.get(skill.skill_id);
      const postSr = postSkillMap.get(skill.skill_id);

      const preQ = Number(preSr?.total_questions || 0);
      const postQ = Number(postSr?.total_questions || 0);
      const preMarks = Number(preSr?.total_marks || 0);
      const postMarks = Number(postSr?.total_marks || 0);

      if (preQ < 8 || preQ > 10 || postQ < 8 || postQ > 10) {
        sixSkillCoverageValid = false;
        blockingReasons.push(
          `Skill "${skill.skill_name}" lacks standard 8–10 question coverage (pre=${preQ}, post=${postQ}).`
        );
      }

      const diffQ = Math.abs(preQ - postQ);
      if (diffQ > maxSkillCountDiff) maxSkillCountDiff = diffQ;
      if (diffQ > 0) {
        warnings.push(
          `${skill.skill_name} question count differs slightly between pre (${preQ}) and post (${postQ}).`
        );
      }

      const preTopicCount = preTopicsBySkill.get(skill.skill_id)?.size || 0;
      const postTopicCount = postTopicsBySkill.get(skill.skill_id)?.size || 0;
      if (preTopicCount > 0 && postTopicCount > 0 && Math.abs(preTopicCount - postTopicCount) >= 3) {
        warnings.push(
          `${skill.skill_name} topic breadth differs substantially (pre=${preTopicCount} topics, post=${postTopicCount} topics).`
        );
      }

      const prePct =
        preSr && preMarks > 0 && preSr.percentage !== null && preSr.percentage !== undefined
          ? round2(Number(preSr.percentage))
          : null;
      const postPct =
        postSr && postMarks > 0 && postSr.percentage !== null && postSr.percentage !== undefined
          ? round2(Number(postSr.percentage))
          : null;

      let improvementPp: number | null = null;
      let direction: SkillDeltaDirection = 'missing_score';

      if (prePct !== null && postPct !== null) {
        improvementPp = round2(postPct - prePct);
        if (improvementPp > 0.01) {
          direction = 'improved';
          improvedSkills.push(skill.skill_name);
        } else if (improvementPp < -0.01) {
          direction = 'declined';
          declinedSkills.push(skill.skill_name);
        } else {
          direction = 'unchanged';
          unchangedSkills.push(skill.skill_name);
        }
      } else {
        warnings.push(`Missing valid score for ${skill.skill_name}; excluded from skill delta.`);
      }

      skillComparisons.push({
        skill_id: skill.skill_id,
        skill_code: skill.skill_code,
        skill_name: skill.skill_name,
        pre_questions: preQ,
        post_questions: postQ,
        pre_percentage: prePct,
        post_percentage: postPct,
        improvement_pp: improvementPp,
        direction,
        pre_topic_count: preTopicCount,
        post_topic_count: postTopicCount,
      });
    }

    const preDur = Number(preAttempt.assessment?.duration_minutes || 60);
    const postDur = Number(postAttempt.assessment?.duration_minutes || 60);
    if (Math.abs(preDur - postDur) > 15) {
      warnings.push(
        `Assessment durations differ significantly (pre=${preDur} mins, post=${postDur} mins).`
      );
    }

    const preTotalMarks = round2(preAttempt.total_marks);
    const postTotalMarks = round2(postAttempt.total_marks);
    if (Math.abs(preTotalMarks - postTotalMarks) > 0.01) {
      warnings.push(
        `Maximum marks differ (pre=${preTotalMarks}, post=${postTotalMarks}); comparison uses normalized percentages.`
      );
    }

    const preTotalSnap = preDiffDist.easy + preDiffDist.medium + preDiffDist.hard;
    const postTotalSnap = postDiffDist.easy + postDiffDist.medium + postDiffDist.hard;
    if (preTotalSnap > 0 && postTotalSnap > 0) {
      for (const level of ['easy', 'medium', 'hard']) {
        const preShare = (preDiffDist[level] / preTotalSnap) * 100;
        const postShare = (postDiffDist[level] / postTotalSnap) * 100;
        if (Math.abs(preShare - postShare) > 25) {
          warnings.push(
            `Difficulty mix shifted by more than 25 percentage points for "${level}" questions.`
          );
        }
      }
    }

    let comparabilityStatus: ComparabilityStatus = 'equivalent';
    if (blockingReasons.length > 0) {
      comparabilityStatus = 'ineligible';
    } else if (warnings.length > 0) {
      comparabilityStatus = 'warning';
    }

    const preOverallPct = round2(Number(preAttempt.percentage || 0));
    const postOverallPct = round2(Number(postAttempt.percentage || 0));
    const overallImprovementPp = round2(postOverallPct - preOverallPct);

    const comparability: ComparabilityReport = {
      status: comparabilityStatus,
      is_comparable: comparabilityStatus !== 'ineligible',
      warnings,
      blocking_reasons: blockingReasons,
      details: {
        six_skill_coverage_valid: sixSkillCoverageValid,
        pre_total_questions: preAttempt.total_questions,
        post_total_questions: postAttempt.total_questions,
        pre_total_marks: preTotalMarks,
        post_total_marks: postTotalMarks,
        pre_duration_minutes: preDur,
        post_duration_minutes: postDur,
        max_skill_count_diff: maxSkillCountDiff,
        pre_difficulty_distribution: preDiffDist,
        post_difficulty_distribution: postDiffDist,
        pairing_method: pairingMethod,
      },
    };

    return {
      student_id: preAttempt.student_id,
      pre_attempt_id: preAttempt.id,
      post_attempt_id: postAttempt.id,
      pre_assessment_name: preAttempt.assessment?.assessment_name || 'Pre-Assessment',
      post_assessment_name: postAttempt.assessment?.assessment_name || 'Post-Assessment',
      learning_cycle_key:
        postAttempt.assessment?.learning_cycle_key ||
        preAttempt.assessment?.learning_cycle_key ||
        null,
      pre_started_at: preAttempt.started_at,
      post_started_at: postAttempt.started_at,
      pre_percentage: preOverallPct,
      post_percentage: postOverallPct,
      improvement_pp: overallImprovementPp,
      comparability,
      skill_comparisons: skillComparisons,
      improved_skills: improvedSkills,
      unchanged_skills: unchangedSkills,
      declined_skills: declinedSkills,
    };
  }

  /**
   * Discovers, validates, persists, and returns all eligible Pre/Post comparisons for the authenticated student.
   */
  static async listStudentComparisons(studentId: string): Promise<AssessmentComparisonRecord[]> {
    const db = getDb();
    const approvedSkills = await QuestionSelectionService.getApprovedSkillRules();

    const attempts = db
      .prepare(
        `SELECT aa.id, aa.assessment_id, aa.student_id, aa.attempt_type, aa.status,
                aa.started_at, aa.submitted_at, aa.finalized_at, aa.total_questions,
                aa.total_marks, aa.percentage, aa.skill_results,
                a.id AS a_id, a.assessment_name, a.assessment_type, a.duration_minutes,
                a.learning_cycle_key, a.paired_pre_assessment_id
         FROM assessment_attempts aa
         INNER JOIN assessments a ON a.id = aa.assessment_id
         WHERE aa.student_id = ?
           AND aa.attempt_type IN ('pre', 'post')
           AND aa.status IN ('submitted', 'expired')
           AND aa.finalized_at IS NOT NULL
           AND aa.percentage IS NOT NULL
         ORDER BY aa.started_at ASC`
      )
      .all(studentId) as any[];

    const preAttempts = attempts.filter((a) => a.attempt_type === 'pre');
    const postAttempts = attempts.filter((a) => a.attempt_type === 'post');

    if (preAttempts.length === 0 || postAttempts.length === 0) {
      return [];
    }

    const attemptIds = attempts.map((a) => a.id);
    const placeholders = attemptIds.map(() => '?').join(',');
    const snapRows = db
      .prepare(
        `SELECT assessment_attempt_id, skill_id, topic_id, difficulty
         FROM assessment_questions
         WHERE assessment_attempt_id IN (${placeholders})`
      )
      .all(...attemptIds) as any[];

    const snapsByAttempt = new Map<string, any[]>();
    for (const s of snapRows) {
      const list = snapsByAttempt.get(s.assessment_attempt_id) || [];
      list.push(s);
      snapsByAttempt.set(s.assessment_attempt_id, list);
    }

    const formattedMap = new Map<string, AttemptForComparison>();
    for (const raw of attempts) {
      formattedMap.set(raw.id, {
        id: raw.id,
        assessment_id: raw.assessment_id,
        student_id: raw.student_id,
        attempt_type: raw.attempt_type,
        status: raw.status,
        started_at: raw.started_at,
        submitted_at: raw.submitted_at,
        finalized_at: raw.finalized_at,
        total_questions: Number(raw.total_questions || 0),
        total_marks: Number(raw.total_marks || 0),
        percentage: raw.percentage !== null ? Number(raw.percentage) : null,
        skill_results: parseJsonSafe<any[]>(raw.skill_results, []),
        assessment: {
          id: raw.a_id,
          assessment_name: raw.assessment_name,
          assessment_type: raw.assessment_type,
          duration_minutes: Number(raw.duration_minutes || 60),
          learning_cycle_key: raw.learning_cycle_key,
          paired_pre_assessment_id: raw.paired_pre_assessment_id,
        },
        question_snapshots: snapsByAttempt.get(raw.id) || [],
      });
    }

    const pairs: Array<{ pre: AttemptForComparison; post: AttemptForComparison }> = [];

    for (const postRaw of postAttempts) {
      const post = formattedMap.get(postRaw.id)!;
      const pairedPreAssId = post.assessment?.paired_pre_assessment_id || null;
      const postCycle = post.assessment?.learning_cycle_key?.trim().toLowerCase() || '';

      const matchingPres = preAttempts
        .map((p) => formattedMap.get(p.id)!)
        .filter((pre) => {
          if (pairedPreAssId && pre.assessment_id === pairedPreAssId) return true;
          const preCycle = pre.assessment?.learning_cycle_key?.trim().toLowerCase() || '';
          return Boolean(postCycle && preCycle && postCycle === preCycle);
        });

      if (matchingPres.length === 0) continue;

      const eligibleBeforePost = matchingPres.filter(
        (pre) => new Date(pre.started_at).getTime() <= new Date(post.started_at).getTime()
      );
      const chosenPre =
        eligibleBeforePost.length > 0
          ? eligibleBeforePost[eligibleBeforePost.length - 1]
          : matchingPres[0];

      pairs.push({ pre: chosenPre, post });
    }

    const computedList: AssessmentComparisonRecord[] = [];
    const now = nowIso();

    const upsertStmt = db.prepare(`
      INSERT INTO assessment_comparisons (
        id, student_id, pre_attempt_id, post_attempt_id, learning_cycle_key,
        pre_percentage, post_percentage, improvement_percentage_points,
        comparability_status, comparability_warnings, comparability_details,
        skill_comparisons, improved_skills, unchanged_skills, declined_skills,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (student_id, pre_attempt_id, post_attempt_id) DO UPDATE SET
        learning_cycle_key = excluded.learning_cycle_key,
        pre_percentage = excluded.pre_percentage,
        post_percentage = excluded.post_percentage,
        improvement_percentage_points = excluded.improvement_percentage_points,
        comparability_status = excluded.comparability_status,
        comparability_warnings = excluded.comparability_warnings,
        comparability_details = excluded.comparability_details,
        skill_comparisons = excluded.skill_comparisons,
        improved_skills = excluded.improved_skills,
        unchanged_skills = excluded.unchanged_skills,
        declined_skills = excluded.declined_skills,
        updated_at = excluded.updated_at
    `);

    const selectIdStmt = db.prepare(
      `SELECT id FROM assessment_comparisons WHERE student_id = ? AND pre_attempt_id = ? AND post_attempt_id = ?`
    );

    const tx = db.transaction(() => {
      for (const { pre, post } of pairs) {
        const computed = this.computeComparison(pre, post, approvedSkills);
        upsertStmt.run(
          generateUuid(),
          studentId,
          computed.pre_attempt_id,
          computed.post_attempt_id,
          computed.learning_cycle_key,
          computed.pre_percentage,
          computed.post_percentage,
          computed.improvement_pp,
          computed.comparability.status,
          toJsonString(computed.comparability.warnings, '[]'),
          toJsonString(
            {
              ...computed.comparability.details,
              blocking_reasons: computed.comparability.blocking_reasons,
            },
            '{}'
          ),
          toJsonString(computed.skill_comparisons, '[]'),
          toJsonString(computed.improved_skills, '[]'),
          toJsonString(computed.unchanged_skills, '[]'),
          toJsonString(computed.declined_skills, '[]'),
          now,
          now
        );

        const row = selectIdStmt.get(
          studentId,
          computed.pre_attempt_id,
          computed.post_attempt_id
        ) as { id: string };

        computedList.push({
          id: row.id,
          ...computed,
        });
      }
    });
    tx();

    computedList.sort(
      (a, b) => new Date(b.post_started_at).getTime() - new Date(a.post_started_at).getTime()
    );

    return computedList;
  }

  static async getStudentComparisonById(
    studentId: string,
    comparisonId: string
  ): Promise<AssessmentComparisonRecord> {
    const db = getDb();
    const existing = db
      .prepare(`SELECT id, student_id FROM assessment_comparisons WHERE id = ?`)
      .get(comparisonId) as { id: string; student_id: string } | undefined;

    if (!existing) {
      throw new DatabaseError('Assessment comparison not found.', 404, 'NOT_FOUND');
    }

    if (existing.student_id !== studentId) {
      throw new DatabaseError(
        'Access denied: you are not authorized to inspect another student’s assessment comparison.',
        403,
        'FORBIDDEN'
      );
    }

    const all = await this.listStudentComparisons(studentId);
    const matched = all.find((c) => c.id === comparisonId);
    if (!matched) {
      throw new DatabaseError('Assessment comparison is no longer available.', 404, 'NOT_FOUND');
    }
    return matched;
  }
}

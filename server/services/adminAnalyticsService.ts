import { getDb, intToBool, parseJsonSafe } from '../database/connection';
import { QuestionSelectionService } from './questionSelectionService';
import { PerformanceComparisonService } from './performanceComparisonService';
import { SkillGapService } from './skillGapService';

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

export class AdminAnalyticsService {
  /**
   * Computes aggregate cohort analytics strictly from persisted SQLite tables.
   * Never exposes individual student PII (emails/names/student_numbers).
   */
  static async getPerformanceOverview() {
    const db = getDb();
    const approvedSkills = await QuestionSelectionService.getApprovedSkillRules();

    const countRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM profiles WHERE role = 'student'`)
      .get() as { cnt: number };
    const totalRegisteredStudents = Number(countRow.cnt || 0);

    const rawAttempts = db
      .prepare(
        `SELECT aa.id, aa.assessment_id, aa.student_id, aa.attempt_type, aa.status,
                aa.started_at, aa.submitted_at, aa.finalized_at, aa.total_questions,
                aa.total_marks, aa.percentage, aa.is_passed, aa.skill_results,
                a.id AS a_id, a.assessment_name, a.assessment_type, a.duration_minutes,
                a.learning_cycle_key, a.paired_pre_assessment_id
         FROM assessment_attempts aa
         INNER JOIN assessments a ON a.id = aa.assessment_id`
      )
      .all() as any[];

    const allAttempts = rawAttempts.map((r) => ({
      ...r,
      total_questions: Number(r.total_questions || 0),
      total_marks: Number(r.total_marks || 0),
      percentage: r.percentage !== null && r.percentage !== undefined ? Number(r.percentage) : null,
      is_passed: intToBool(r.is_passed),
      skill_results: parseJsonSafe<any[]>(r.skill_results, []),
      assessment: {
        id: r.a_id,
        assessment_name: r.assessment_name,
        assessment_type: r.assessment_type,
        duration_minutes: Number(r.duration_minutes || 60),
        learning_cycle_key: r.learning_cycle_key,
        paired_pre_assessment_id: r.paired_pre_assessment_id,
      },
    }));

    const completedAttempts = allAttempts.filter(
      (a) =>
        (a.status === 'submitted' || a.status === 'expired') &&
        a.finalized_at !== null &&
        a.percentage !== null
    );
    const inProgressAttempts = allAttempts.filter((a) => a.status === 'in_progress');
    const distinctStudentsCompleted = new Set(completedAttempts.map((a) => a.student_id));

    const averageOverallScore =
      completedAttempts.length > 0
        ? round2(
            completedAttempts.reduce((sum, a) => sum + Number(a.percentage || 0), 0) /
              completedAttempts.length
          )
        : null;

    const passCount = completedAttempts.filter((a) => a.is_passed === true).length;
    const passRatePercentage =
      completedAttempts.length > 0
        ? round2((passCount / completedAttempts.length) * 100)
        : null;

    // Valid Pre/Post paired comparisons across students
    const attemptsByStudent = new Map<string, any[]>();
    for (const a of completedAttempts) {
      if (a.attempt_type !== 'pre' && a.attempt_type !== 'post') continue;
      const list = attemptsByStudent.get(a.student_id) || [];
      list.push(a);
      attemptsByStudent.set(a.student_id, list);
    }

    const validPairImprovements: number[] = [];
    const skillImprovementsMap = new Map<string, number[]>(
      approvedSkills.map((s) => [s.skill_id, []])
    );
    let warningPairsCount = 0;

    for (const [, studentPrePosts] of attemptsByStudent.entries()) {
      const pres = studentPrePosts
        .filter((a) => a.attempt_type === 'pre')
        .sort((a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime());
      const posts = studentPrePosts
        .filter((a) => a.attempt_type === 'post')
        .sort((a, b) => new Date(a.started_at).getTime() - new Date(b.started_at).getTime());

      for (const post of posts) {
        const linkedPreId = post.assessment?.paired_pre_assessment_id || null;
        const postCycle = post.assessment?.learning_cycle_key?.trim().toLowerCase() || '';
        const matchingPre = pres.find((pre) => {
          if (linkedPreId && pre.assessment_id === linkedPreId) return true;
          const preCycle = pre.assessment?.learning_cycle_key?.trim().toLowerCase() || '';
          return Boolean(postCycle && preCycle && postCycle === preCycle);
        });

        if (!matchingPre) continue;

        const comp = PerformanceComparisonService.computeComparison(
          matchingPre,
          post,
          approvedSkills
        );

        if (comp.comparability.is_comparable) {
          validPairImprovements.push(comp.improvement_pp);
          if (comp.comparability.status === 'warning') warningPairsCount += 1;
          for (const sc of comp.skill_comparisons) {
            if (sc.improvement_pp !== null) {
              skillImprovementsMap.get(sc.skill_id)?.push(sc.improvement_pp);
            }
          }
        }
      }
    }

    const aggregatePrePostImprovementPp =
      validPairImprovements.length > 0
        ? round2(
            validPairImprovements.reduce((s, v) => s + v, 0) / validPairImprovements.length
          )
        : null;

    const careerProfiles = await SkillGapService.listCareerProfiles(false);
    const completedByStudent = new Map<string, any[]>();
    for (const a of completedAttempts) {
      const list = completedByStudent.get(a.student_id) || [];
      list.push(a);
      completedByStudent.set(a.student_id, list);
    }

    const careerGapSummaries = careerProfiles.map((cp) => {
      const studentGapsForCareer: number[] = [];
      for (const [stuId, stuAttempts] of completedByStudent.entries()) {
        const analysis = SkillGapService.computeStudentProficiencyFromAttempts(
          stuId,
          stuAttempts,
          approvedSkills
        );
        const gapRes = SkillGapService.computeCareerGapFromData(cp, analysis, approvedSkills);
        if (gapRes.overall_weighted_gap !== null) {
          studentGapsForCareer.push(gapRes.overall_weighted_gap);
        }
      }

      const avgWeightedGap =
        studentGapsForCareer.length > 0
          ? round2(
              studentGapsForCareer.reduce((s, g) => s + g, 0) / studentGapsForCareer.length
            )
          : null;

      return {
        career_profile_id: cp.id,
        career_title: cp.career_title,
        data_source: cp.data_source,
        evaluated_students_count: studentGapsForCareer.length,
        average_weighted_gap: avgWeightedGap,
      };
    });

    const sampleNotice =
      completedAttempts.length === 0
        ? 'No finalized assessment attempts exist yet in the local SQLite database.'
        : validPairImprovements.length === 0
        ? 'No valid explicitly paired Pre/Post attempt pairs recorded yet.'
        : validPairImprovements.length < 5
        ? `Small sample size notice: aggregate pre/post metrics are based on ${validPairImprovements.length} valid pair(s).`
        : null;

    return {
      counts: {
        total_registered_students: totalRegisteredStudents,
        students_with_completed_attempts: distinctStudentsCompleted.size,
        total_attempts: allAttempts.length,
        completed_attempts: completedAttempts.length,
        in_progress_attempts: inProgressAttempts.length,
        valid_pre_post_pairs: validPairImprovements.length,
        warning_pre_post_pairs: warningPairsCount,
      },
      cohort_performance: {
        average_overall_percentage: averageOverallScore,
        pass_rate_percentage: passRatePercentage,
        aggregate_pre_post_improvement_pp: aggregatePrePostImprovementPp,
        skill_average_improvement_pp: approvedSkills.map((s) => {
          const vals = skillImprovementsMap.get(s.skill_id) || [];
          return {
            skill_id: s.skill_id,
            skill_code: s.skill_code,
            skill_name: s.skill_name,
            pair_count: vals.length,
            average_improvement_pp:
              vals.length > 0 ? round2(vals.reduce((a, b) => a + b, 0) / vals.length) : null,
          };
        }),
      },
      career_gap_summaries: careerGapSummaries,
      sample_notice: sampleNotice,
    };
  }

  /**
   * Returns 6-skill cohort score averages and proficiency band distributions from finalized attempts.
   */
  static async getSkillDistribution() {
    const db = getDb();
    const approvedSkills = await QuestionSelectionService.getApprovedSkillRules();

    const rows = db
      .prepare(
        `SELECT id, student_id, status, finalized_at, percentage, skill_results
         FROM assessment_attempts
         WHERE status IN ('submitted', 'expired')
           AND finalized_at IS NOT NULL
           AND percentage IS NOT NULL`
      )
      .all() as any[];

    const completed = rows.map((r) => ({
      ...r,
      skill_results: parseJsonSafe<any[]>(r.skill_results, []),
    }));

    const distribution = approvedSkills.map((skill) => {
      const scores: number[] = [];
      const studentSet = new Set<string>();
      const bands = {
        below_40: 0,
        band_40_to_59: 0,
        band_60_to_79: 0,
        band_80_plus: 0,
      };

      for (const att of completed) {
        const srList = Array.isArray(att.skill_results) ? att.skill_results : [];
        const sr = srList.find((item: any) => item.skill_id === skill.skill_id);
        if (!sr || Number(sr.total_marks || 0) <= 0 || sr.percentage === null || sr.percentage === undefined) {
          continue;
        }
        const pct = round2(Number(sr.percentage));
        scores.push(pct);
        studentSet.add(att.student_id);

        if (pct < 40) bands.below_40 += 1;
        else if (pct < 60) bands.band_40_to_59 += 1;
        else if (pct < 80) bands.band_60_to_79 += 1;
        else bands.band_80_plus += 1;
      }

      const average =
        scores.length > 0 ? round2(scores.reduce((s, v) => s + v, 0) / scores.length) : null;
      const minScore = scores.length > 0 ? round2(Math.min(...scores)) : null;
      const maxScore = scores.length > 0 ? round2(Math.max(...scores)) : null;

      return {
        skill_id: skill.skill_id,
        skill_code: skill.skill_code,
        skill_name: skill.skill_name,
        evidence_attempts_count: scores.length,
        distinct_students_count: studentSet.size,
        average_percentage: average,
        min_percentage: minScore,
        max_percentage: maxScore,
        proficiency_bands: bands,
      };
    });

    return {
      total_completed_attempts_analyzed: completed.length,
      skills: distribution,
    };
  }
}

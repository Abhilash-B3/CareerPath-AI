import {
  generateUuid,
  getDb,
  intToBool,
  nowIso,
  parseJsonSafe,
  toIntBool,
} from '../database/connection';
import { DatabaseError } from '../utils/databaseErrors';
import {
  CareerGapAnalysisPayload,
  CareerProfileItem,
  CareerSkillGapItem,
  CareerSkillRequirementItem,
  SkillGapStatus,
  SkillProficiencyEstimate,
  StudentSkillAnalysisPayload,
} from '../types/analytics';
import { QuestionSelectionService } from './questionSelectionService';

function round2(n: number): number {
  return Math.round((Number(n) || 0) * 100) / 100;
}

const ATTEMPT_TYPE_WEIGHTS: Record<'pre' | 'post' | 'practice', number> = {
  post: 1.2,
  pre: 1.0,
  practice: 0.5,
};

const RECENCY_DECAY_FACTOR = 0.85;

const EDUCATIONAL_DISCLAIMER =
  'Educational guidance indicator derived from finalized assessment performance and configured project reference career requirements. This is not a machine-learning career prediction or validated employability guarantee.';

export class SkillGapService {
  /**
   * Pure calculation of current student proficiency across the 6 approved skills.
   */
  static computeStudentProficiencyFromAttempts(
    studentId: string,
    completedAttempts: Array<{
      id: string;
      attempt_type: string;
      started_at: string;
      finalized_at: string | null;
      status: string;
      percentage: number | null;
      skill_results: any[];
    }>,
    approvedSkills: Array<{ skill_id: string; skill_code: string; skill_name: string; display_order: number }>
  ): StudentSkillAnalysisPayload {
    const eligible = [...completedAttempts]
      .filter(
        (a) =>
          (a.status === 'submitted' || a.status === 'expired') &&
          a.finalized_at !== null &&
          a.percentage !== null
      )
      .sort(
        (a, b) =>
          new Date(b.finalized_at || b.started_at).getTime() -
          new Date(a.finalized_at || a.started_at).getTime()
      );

    const skills: SkillProficiencyEstimate[] = [];
    const strengths: string[] = [];
    const improvementAreas: string[] = [];

    for (const skill of approvedSkills) {
      let weightedSum = 0;
      let totalWeight = 0;
      let evidenceAttemptsCount = 0;
      let evidenceQuestionsAnswered = 0;
      let latestScore: number | null = null;
      const breakdown = { pre_attempts: 0, post_attempts: 0, practice_attempts: 0 };

      eligible.forEach((attempt, ageIdx) => {
        const srList = Array.isArray(attempt.skill_results) ? attempt.skill_results : [];
        const sr = srList.find((item: any) => item.skill_id === skill.skill_id);
        if (!sr || Number(sr.total_marks || 0) <= 0 || sr.percentage === null || sr.percentage === undefined) {
          return;
        }

        const scorePct = round2(Number(sr.percentage));
        if (latestScore === null) {
          latestScore = scorePct;
        }

        const typeKey =
          attempt.attempt_type === 'post'
            ? 'post'
            : attempt.attempt_type === 'practice'
            ? 'practice'
            : 'pre';
        const typeWeight = ATTEMPT_TYPE_WEIGHTS[typeKey];
        const recencyWeight = Math.pow(RECENCY_DECAY_FACTOR, ageIdx);
        const combinedWeight = typeWeight * recencyWeight;

        weightedSum += scorePct * combinedWeight;
        totalWeight += combinedWeight;
        evidenceAttemptsCount += 1;
        evidenceQuestionsAnswered += Number(sr.attempted_questions || 0);

        if (typeKey === 'post') breakdown.post_attempts += 1;
        else if (typeKey === 'practice') breakdown.practice_attempts += 1;
        else breakdown.pre_attempts += 1;
      });

      if (evidenceAttemptsCount === 0 || totalWeight === 0) {
        skills.push({
          skill_id: skill.skill_id,
          skill_code: skill.skill_code,
          skill_name: skill.skill_name,
          current_proficiency: null,
          status: 'insufficient_evidence',
          latest_score: null,
          evidence_attempts_count: 0,
          evidence_questions_answered: 0,
          evidence_breakdown: breakdown,
          evidence_note: 'Not enough assessment data. Complete at least one assessment to establish evidence.',
        });
      } else {
        const currentProficiency = round2(weightedSum / totalWeight);
        if (currentProficiency >= 75) {
          strengths.push(skill.skill_name);
        } else if (currentProficiency < 60) {
          improvementAreas.push(skill.skill_name);
        }

        const evidenceNote =
          evidenceAttemptsCount === 1
            ? 'Preliminary estimate based on 1 completed assessment; complete additional assessments for stronger longitudinal evidence.'
            : `Weighted estimate derived from ${evidenceAttemptsCount} completed assessments (Pre: ${breakdown.pre_attempts}, Post: ${breakdown.post_attempts}, Practice: ${breakdown.practice_attempts}).`;

        skills.push({
          skill_id: skill.skill_id,
          skill_code: skill.skill_code,
          skill_name: skill.skill_name,
          current_proficiency: currentProficiency,
          status: 'evaluated',
          latest_score: latestScore,
          evidence_attempts_count: evidenceAttemptsCount,
          evidence_questions_answered: evidenceQuestionsAnswered,
          evidence_breakdown: breakdown,
          evidence_note: evidenceNote,
        });
      }
    }

    return {
      student_id: studentId,
      proficiency_scale: '0-100',
      weighting_policy: {
        description:
          'Weighted average across finalized assessments using assessment-type weights (Post=1.20, Pre=1.00, Practice=0.50) multiplied by recency decay (0.85^ageIndex). Practice drills never override formal benchmarks alone.',
        attempt_type_weights: ATTEMPT_TYPE_WEIGHTS,
        recency_decay_factor: RECENCY_DECAY_FACTOR,
      },
      completed_attempts_count: eligible.length,
      skills,
      strengths,
      improvement_areas: improvementAreas,
      disclaimer: EDUCATIONAL_DISCLAIMER,
    };
  }

  /**
   * Pure calculation of career skill gaps on the 0-100 scale.
   */
  static computeCareerGapFromData(
    careerProfile: CareerProfileItem,
    studentAnalysis: StudentSkillAnalysisPayload,
    approvedSkills: Array<{ skill_id: string; skill_code: string; skill_name: string; display_order: number }>
  ): CareerGapAnalysisPayload {
    const profMap = new Map(studentAnalysis.skills.map((s) => [s.skill_id, s]));
    const reqMap = new Map(careerProfile.requirements.map((r) => [r.skill_id, r]));

    const gapItems: CareerSkillGapItem[] = [];
    let weightedGapNumerator = 0;
    let weightedGapDenominator = 0;
    let missingAnyEvidence = false;
    let missingAnyRequirement = false;

    for (const skill of approvedSkills) {
      const prof = profMap.get(skill.skill_id);
      const req = reqMap.get(skill.skill_id);

      if (!req) {
        missingAnyRequirement = true;
        gapItems.push({
          skill_id: skill.skill_id,
          skill_code: skill.skill_code,
          skill_name: skill.skill_name,
          current_proficiency: prof?.current_proficiency ?? null,
          target_proficiency: null,
          gap: null,
          gap_status: 'missing_requirement',
          importance_weight: null,
          importance_tier: null,
          evidence_attempts_count: prof?.evidence_attempts_count ?? 0,
          evidence_rationale: 'No target proficiency configured for this skill on this career profile.',
        });
        continue;
      }

      if (!prof || prof.current_proficiency === null) {
        missingAnyEvidence = true;
        gapItems.push({
          skill_id: skill.skill_id,
          skill_code: skill.skill_code,
          skill_name: skill.skill_name,
          current_proficiency: null,
          target_proficiency: round2(req.target_proficiency),
          gap: null,
          gap_status: 'insufficient_evidence',
          importance_weight: round2(req.importance_weight),
          importance_tier: req.importance_tier,
          evidence_attempts_count: 0,
          evidence_rationale: req.evidence_rationale,
        });
        continue;
      }

      const gap = round2(Math.max(0, req.target_proficiency - prof.current_proficiency));
      let gapStatus: SkillGapStatus = 'meets_or_exceeds';
      if (gap === 0) gapStatus = 'meets_or_exceeds';
      else if (gap <= 10) gapStatus = 'small_gap';
      else if (gap <= 25) gapStatus = 'moderate_gap';
      else gapStatus = 'large_gap';

      weightedGapNumerator += gap * req.importance_weight;
      weightedGapDenominator += req.importance_weight;

      gapItems.push({
        skill_id: skill.skill_id,
        skill_code: skill.skill_code,
        skill_name: skill.skill_name,
        current_proficiency: prof.current_proficiency,
        target_proficiency: round2(req.target_proficiency),
        gap,
        gap_status: gapStatus,
        importance_weight: round2(req.importance_weight),
        importance_tier: req.importance_tier,
        evidence_attempts_count: prof.evidence_attempts_count,
        evidence_rationale: req.evidence_rationale,
      });
    }

    const overallWeightedGap =
      weightedGapDenominator > 0 ? round2(weightedGapNumerator / weightedGapDenominator) : null;

    let overallGapStatus: 'complete' | 'partial' | 'insufficient_evidence' = 'complete';
    if (weightedGapDenominator === 0) {
      overallGapStatus = 'insufficient_evidence';
    } else if (missingAnyEvidence || missingAnyRequirement) {
      overallGapStatus = 'partial';
    }

    const priorityImprovementSkills = [...gapItems]
      .filter((item) => item.gap !== null && item.gap > 0)
      .sort((a, b) => (b.gap || 0) * (b.importance_weight || 1) - (a.gap || 0) * (a.importance_weight || 1))
      .slice(0, 3)
      .map((item) => item.skill_name);

    return {
      career_profile: careerProfile,
      proficiency_scale: '0-100',
      gap_thresholds: {
        meets_or_exceeds: '0 points (current >= target)',
        small_gap: '> 0 to 10 points',
        moderate_gap: '> 10 to 25 points',
        large_gap: '> 25 points',
      },
      overall_weighted_gap: overallWeightedGap,
      overall_gap_status: overallGapStatus,
      priority_improvement_skills: priorityImprovementSkills,
      skills: gapItems,
      disclaimer: EDUCATIONAL_DISCLAIMER,
    };
  }

  // ============================================================================
  // SQLITE-BACKED STUDENT & ADMIN OPERATIONS
  // ============================================================================

  static async getStudentSkillAnalysis(studentId: string): Promise<StudentSkillAnalysisPayload> {
    const db = getDb();
    const approvedSkills = await QuestionSelectionService.getApprovedSkillRules();

    const rows = db
      .prepare(
        `SELECT id, attempt_type, started_at, finalized_at, status, percentage, skill_results
         FROM assessment_attempts
         WHERE student_id = ?
           AND status IN ('submitted', 'expired')
           AND finalized_at IS NOT NULL
           AND percentage IS NOT NULL
         ORDER BY finalized_at DESC`
      )
      .all(studentId) as any[];

    const attempts = rows.map((r) => ({
      ...r,
      percentage: r.percentage !== null ? Number(r.percentage) : null,
      skill_results: parseJsonSafe<any[]>(r.skill_results, []),
    }));

    return this.computeStudentProficiencyFromAttempts(studentId, attempts, approvedSkills);
  }

  static async listCareerProfiles(includeInactive = false): Promise<CareerProfileItem[]> {
    const db = getDb();
    const approvedSkills = await QuestionSelectionService.getApprovedSkillRules();
    const skillOrderMap = new Map(approvedSkills.map((s) => [s.skill_id, s]));

    const profiles = db
      .prepare(
        includeInactive
          ? `SELECT * FROM career_profiles ORDER BY career_title ASC`
          : `SELECT * FROM career_profiles WHERE is_active = 1 ORDER BY career_title ASC`
      )
      .all() as any[];

    const reqRows = db
      .prepare(
        `SELECT id, career_profile_id, skill_id, target_proficiency, importance_weight, importance_tier, evidence_rationale, data_source
         FROM career_skill_requirements`
      )
      .all() as any[];

    const reqsByProfile = new Map<string, any[]>();
    for (const r of reqRows) {
      const list = reqsByProfile.get(r.career_profile_id) || [];
      list.push(r);
      reqsByProfile.set(r.career_profile_id, list);
    }

    return profiles.map((cp) => {
      const rawReqs = reqsByProfile.get(cp.id) || [];
      const reqs: CareerSkillRequirementItem[] = rawReqs
        .map((r) => {
          const skill = skillOrderMap.get(r.skill_id);
          if (!skill) return null;
          return {
            id: r.id,
            skill_id: r.skill_id,
            skill_code: skill.skill_code,
            skill_name: skill.skill_name,
            target_proficiency: round2(r.target_proficiency),
            importance_weight: round2(r.importance_weight),
            importance_tier: r.importance_tier,
            evidence_rationale: r.evidence_rationale || null,
            data_source: r.data_source,
            _order: skill.display_order,
          };
        })
        .filter(Boolean)
        .sort((a: any, b: any) => a._order - b._order)
        .map(({ _order, ...rest }: any) => rest);

      return {
        id: cp.id,
        career_code: cp.career_code,
        career_title: cp.career_title,
        career_description: cp.career_description,
        is_active: intToBool(cp.is_active),
        data_source: cp.data_source,
        provenance_notes: cp.provenance_notes || null,
        last_reviewed_at: cp.last_reviewed_at,
        requirements: reqs,
      };
    });
  }

  static async getStudentCareerGap(
    studentId: string,
    careerId: string
  ): Promise<CareerGapAnalysisPayload> {
    const approvedSkills = await QuestionSelectionService.getApprovedSkillRules();
    const profiles = await this.listCareerProfiles(false);
    const matchedProfile = profiles.find((p) => p.id === careerId);

    if (!matchedProfile) {
      throw new DatabaseError('Active career profile not found.', 404, 'NOT_FOUND');
    }

    const analysis = await this.getStudentSkillAnalysis(studentId);
    return this.computeCareerGapFromData(matchedProfile, analysis, approvedSkills);
  }

  static async createCareerProfile(
    adminUserId: string,
    input: {
      career_code?: string;
      career_title: string;
      career_description: string;
      data_source?: string;
      provenance_notes?: string;
      requirements?: Array<{
        skill_id: string;
        target_proficiency: number;
        importance_weight?: number;
        importance_tier?: 'critical' | 'core' | 'supporting';
        evidence_rationale?: string;
      }>;
    }
  ): Promise<CareerProfileItem> {
    const title = (input.career_title || '').trim();
    const desc = (input.career_description || '').trim();
    if (title.length < 2) {
      throw new DatabaseError('Career title must be at least 2 characters.', 400, 'VALIDATION_ERROR');
    }
    if (desc.length < 10) {
      throw new DatabaseError('Career description must be at least 10 characters.', 400, 'VALIDATION_ERROR');
    }

    const code =
      (input.career_code || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_]/g, '_') ||
      `CAREER_${title
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, '_')
        .slice(0, 24)}_${Date.now().toString().slice(-4)}`;

    const approvedSkills = await QuestionSelectionService.getApprovedSkillRules();
    const db = getDb();
    const careerId = generateUuid();
    const now = nowIso();
    const dataSource =
      input.data_source?.trim() || 'Institutional Admin Configuration (Curated Reference Values)';

    try {
      db.prepare(
        `INSERT INTO career_profiles (
           id, career_code, career_title, career_description, is_active,
           data_source, provenance_notes, last_reviewed_at, updated_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)`
      ).run(
        careerId,
        code,
        title,
        desc,
        dataSource,
        input.provenance_notes?.trim() || null,
        now,
        adminUserId,
        now,
        now
      );
    } catch (err: any) {
      throw new DatabaseError(`Failed to create career profile: ${err?.message || err}`, 400);
    }

    if (input.requirements && input.requirements.length > 0) {
      try {
        await this.updateCareerRequirements(adminUserId, careerId, input.requirements);
      } catch (err) {
        db.prepare(`DELETE FROM career_profiles WHERE id = ?`).run(careerId);
        throw err;
      }
    } else {
      const stmt = db.prepare(
        `INSERT INTO career_skill_requirements (
           id, career_profile_id, skill_id, target_proficiency, importance_weight,
           importance_tier, evidence_rationale, data_source, created_at, updated_at
         ) VALUES (?, ?, ?, 70.0, 1.0, 'core', ?, ?, ?, ?)`
      );
      const tx = db.transaction(() => {
        for (const s of approvedSkills) {
          stmt.run(
            generateUuid(),
            careerId,
            s.skill_id,
            'Initial baseline target configured upon profile creation.',
            input.data_source?.trim() || 'Institutional Admin Configuration',
            now,
            now
          );
        }
      });
      tx();
    }

    const all = await this.listCareerProfiles(true);
    return all.find((p) => p.id === careerId)!;
  }

  static async updateCareerProfile(
    adminUserId: string,
    careerId: string,
    input: {
      career_title?: string;
      career_description?: string;
      is_active?: boolean;
      data_source?: string;
      provenance_notes?: string;
    }
  ): Promise<CareerProfileItem> {
    const db = getDb();
    const existing = db.prepare(`SELECT id FROM career_profiles WHERE id = ?`).get(careerId);
    if (!existing) {
      throw new DatabaseError('Career profile not found.', 404, 'NOT_FOUND');
    }

    const sets: string[] = ['updated_by = ?', 'last_reviewed_at = ?', 'updated_at = ?'];
    const now = nowIso();
    const values: any[] = [adminUserId, now, now];

    if (input.career_title !== undefined) {
      if (input.career_title.trim().length < 2) {
        throw new DatabaseError('Career title must be at least 2 characters.', 400, 'VALIDATION_ERROR');
      }
      sets.push('career_title = ?');
      values.push(input.career_title.trim());
    }
    if (input.career_description !== undefined) {
      if (input.career_description.trim().length < 10) {
        throw new DatabaseError('Career description must be at least 10 characters.', 400, 'VALIDATION_ERROR');
      }
      sets.push('career_description = ?');
      values.push(input.career_description.trim());
    }
    if (input.is_active !== undefined) {
      sets.push('is_active = ?');
      values.push(toIntBool(Boolean(input.is_active)));
    }
    if (input.data_source !== undefined) {
      sets.push('data_source = ?');
      values.push(input.data_source.trim());
    }
    if (input.provenance_notes !== undefined) {
      sets.push('provenance_notes = ?');
      values.push(input.provenance_notes.trim());
    }

    values.push(careerId);
    db.prepare(`UPDATE career_profiles SET ${sets.join(', ')} WHERE id = ?`).run(...values);

    const all = await this.listCareerProfiles(true);
    const updated = all.find((p) => p.id === careerId);
    if (!updated) {
      throw new DatabaseError('Career profile not found.', 404, 'NOT_FOUND');
    }
    return updated;
  }

  static async updateCareerRequirements(
    adminUserId: string,
    careerId: string,
    requirements: Array<{
      skill_id: string;
      target_proficiency: number;
      importance_weight?: number;
      importance_tier?: 'critical' | 'core' | 'supporting';
      evidence_rationale?: string;
      data_source?: string;
    }>
  ): Promise<CareerProfileItem> {
    if (!Array.isArray(requirements) || requirements.length === 0) {
      throw new DatabaseError('At least one skill requirement must be provided.', 400, 'VALIDATION_ERROR');
    }

    const approvedSkills = await QuestionSelectionService.getApprovedSkillRules();
    const validSkillIds = new Set(approvedSkills.map((s) => s.skill_id));
    const seenSkills = new Set<string>();

    const rowsToUpsert = requirements.map((r) => {
      if (!validSkillIds.has(r.skill_id)) {
        throw new DatabaseError(
          `Disallowed skill ID "${r.skill_id}". Career requirements may reference ONLY the 6 approved skills (Python, OOPs, Data Structures, Algorithms, SQL, Web Development).`,
          400,
          'INVALID_SKILL_DOMAIN'
        );
      }
      if (seenSkills.has(r.skill_id)) {
        throw new DatabaseError(
          `Duplicate requirement for skill ID "${r.skill_id}".`,
          400,
          'DUPLICATE_SKILL_REQUIREMENT'
        );
      }
      seenSkills.add(r.skill_id);

      const target = Number(r.target_proficiency);
      if (Number.isNaN(target) || target < 0 || target > 100) {
        throw new DatabaseError(
          `Target proficiency must be between 0 and 100 (received ${r.target_proficiency}).`,
          400,
          'VALIDATION_ERROR'
        );
      }

      const weight = r.importance_weight !== undefined ? Number(r.importance_weight) : 1.0;
      if (Number.isNaN(weight) || weight <= 0 || weight > 5) {
        throw new DatabaseError(
          `Importance weight must be > 0 and <= 5 (received ${r.importance_weight}).`,
          400,
          'VALIDATION_ERROR'
        );
      }

      const tier = r.importance_tier || 'core';
      if (!['critical', 'core', 'supporting'].includes(tier)) {
        throw new DatabaseError(`Invalid importance tier "${tier}".`, 400, 'VALIDATION_ERROR');
      }

      return {
        career_profile_id: careerId,
        skill_id: r.skill_id,
        target_proficiency: round2(target),
        importance_weight: round2(weight),
        importance_tier: tier,
        evidence_rationale: r.evidence_rationale?.trim() || null,
        data_source: r.data_source?.trim() || 'Institutional Admin Configuration',
      };
    });

    const db = getDb();
    const profileExists = db.prepare(`SELECT id FROM career_profiles WHERE id = ?`).get(careerId);
    if (!profileExists) {
      throw new DatabaseError('Career profile not found.', 404, 'NOT_FOUND');
    }

    const now = nowIso();
    const upsertStmt = db.prepare(`
      INSERT INTO career_skill_requirements (
        id, career_profile_id, skill_id, target_proficiency, importance_weight,
        importance_tier, evidence_rationale, data_source, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT (career_profile_id, skill_id) DO UPDATE SET
        target_proficiency = excluded.target_proficiency,
        importance_weight = excluded.importance_weight,
        importance_tier = excluded.importance_tier,
        evidence_rationale = excluded.evidence_rationale,
        data_source = excluded.data_source,
        updated_at = excluded.updated_at
    `);

    const tx = db.transaction(() => {
      for (const r of rowsToUpsert) {
        upsertStmt.run(
          generateUuid(),
          r.career_profile_id,
          r.skill_id,
          r.target_proficiency,
          r.importance_weight,
          r.importance_tier,
          r.evidence_rationale,
          r.data_source,
          now,
          now
        );
      }
      db.prepare(
        `UPDATE career_profiles SET updated_by = ?, last_reviewed_at = ?, updated_at = ? WHERE id = ?`
      ).run(adminUserId, now, now, careerId);
    });
    tx();

    const all = await this.listCareerProfiles(true);
    return all.find((p) => p.id === careerId)!;
  }
}

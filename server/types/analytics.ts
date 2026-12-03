/**
 * Backend Types for Phase 6: Pre/Post Performance Comparison & Skill-Gap Analysis
 */

export type ComparabilityStatus = 'equivalent' | 'warning' | 'ineligible';
export type SkillDeltaDirection = 'improved' | 'unchanged' | 'declined' | 'missing_score';
export type SkillGapStatus =
  | 'meets_or_exceeds'
  | 'small_gap'
  | 'moderate_gap'
  | 'large_gap'
  | 'insufficient_evidence'
  | 'missing_requirement';

export interface SkillComparisonItem {
  skill_id: string;
  skill_code: string;
  skill_name: string;
  pre_questions: number;
  post_questions: number;
  pre_percentage: number | null;
  post_percentage: number | null;
  improvement_pp: number | null; // Post - Pre in percentage points
  direction: SkillDeltaDirection;
  pre_topic_count: number;
  post_topic_count: number;
}

export interface ComparabilityReport {
  status: ComparabilityStatus;
  is_comparable: boolean;
  warnings: string[];
  blocking_reasons: string[];
  details: {
    six_skill_coverage_valid: boolean;
    pre_total_questions: number;
    post_total_questions: number;
    pre_total_marks: number;
    post_total_marks: number;
    pre_duration_minutes: number;
    post_duration_minutes: number;
    max_skill_count_diff: number;
    pre_difficulty_distribution: Record<string, number>;
    post_difficulty_distribution: Record<string, number>;
    pairing_method: 'paired_pre_assessment_id' | 'learning_cycle_key' | 'none';
  };
}

export interface AssessmentComparisonRecord {
  id: string;
  student_id: string;
  pre_attempt_id: string;
  post_attempt_id: string;
  pre_assessment_name: string;
  post_assessment_name: string;
  learning_cycle_key: string | null;
  pre_started_at: string;
  post_started_at: string;
  pre_percentage: number;
  post_percentage: number;
  improvement_pp: number; // Post - Pre in percentage points (NOT relative %)
  comparability: ComparabilityReport;
  skill_comparisons: SkillComparisonItem[];
  improved_skills: string[];
  unchanged_skills: string[];
  declined_skills: string[];
}

export interface SkillProficiencyEstimate {
  skill_id: string;
  skill_code: string;
  skill_name: string;
  current_proficiency: number | null; // 0-100 scale, or null when insufficient evidence
  status: 'evaluated' | 'insufficient_evidence';
  latest_score: number | null;
  evidence_attempts_count: number;
  evidence_questions_answered: number;
  evidence_breakdown: {
    pre_attempts: number;
    post_attempts: number;
    practice_attempts: number;
  };
  evidence_note: string;
}

export interface StudentSkillAnalysisPayload {
  student_id: string;
  proficiency_scale: '0-100';
  weighting_policy: {
    description: string;
    attempt_type_weights: Record<'pre' | 'post' | 'practice', number>;
    recency_decay_factor: number;
  };
  completed_attempts_count: number;
  skills: SkillProficiencyEstimate[];
  strengths: string[];
  improvement_areas: string[];
  disclaimer: string;
}

export interface CareerSkillRequirementItem {
  id?: string;
  skill_id: string;
  skill_code: string;
  skill_name: string;
  target_proficiency: number;
  importance_weight: number;
  importance_tier: 'critical' | 'core' | 'supporting';
  evidence_rationale: string | null;
  data_source: string;
}

export interface CareerProfileItem {
  id: string;
  career_code: string;
  career_title: string;
  career_description: string;
  is_active: boolean;
  data_source: string;
  provenance_notes: string | null;
  last_reviewed_at: string;
  requirements: CareerSkillRequirementItem[];
}

export interface CareerSkillGapItem {
  skill_id: string;
  skill_code: string;
  skill_name: string;
  current_proficiency: number | null;
  target_proficiency: number | null;
  gap: number | null; // max(0, target - current) on 0-100 scale
  gap_status: SkillGapStatus;
  importance_weight: number | null;
  importance_tier: string | null;
  evidence_attempts_count: number;
  evidence_rationale: string | null;
}

export interface CareerGapAnalysisPayload {
  career_profile: CareerProfileItem;
  proficiency_scale: '0-100';
  gap_thresholds: {
    meets_or_exceeds: string;
    small_gap: string;
    moderate_gap: string;
    large_gap: string;
  };
  overall_weighted_gap: number | null;
  overall_gap_status: 'complete' | 'partial' | 'insufficient_evidence';
  priority_improvement_skills: string[];
  skills: CareerSkillGapItem[];
  disclaimer: string;
}

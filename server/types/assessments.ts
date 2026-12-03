/**
 * Backend Types for Phase 5: Live Assessment Delivery, Answer Management & Automatic Scoring
 */

export type AssessmentType = 'pre' | 'post' | 'practice';
export type AssessmentTemplateStatus = 'draft' | 'active' | 'inactive' | 'archived';
export type AttemptStatus = 'in_progress' | 'submitted' | 'expired' | 'cancelled';

export interface SkillQuotaInput {
  skill_id: string;
  question_count: number;
}

export interface CreateAssessmentInput {
  assessment_name: string;
  assessment_type: AssessmentType;
  duration_minutes?: number;
  passing_percentage?: number;
  description?: string;
  max_attempts?: number | null;
  status?: 'draft' | 'active';
  skill_quotas?: SkillQuotaInput[];
  learning_cycle_key?: string | null;
  paired_pre_assessment_id?: string | null;
}

export interface SkillReadinessDetail {
  skill_id: string;
  skill_code: string;
  skill_name: string;
  required_count: number;
  approved_available_count: number;
  is_ready: boolean;
  shortage: number;
}

export interface AssessmentReadinessReport {
  is_ready: boolean;
  total_required_questions: number;
  total_approved_available: number;
  skills: SkillReadinessDetail[];
  shortage_summary: string | null;
}

export interface StudentSafeOption {
  id: string;
  option_label: string;
  option_text: string;
  display_order: number;
}

export interface StudentSafeAttemptQuestion {
  assessment_question_id: string;
  display_order: number;
  skill_id: string;
  skill_code: string;
  skill_name: string;
  topic_id: string | null;
  topic_name: string | null;
  difficulty: 'easy' | 'medium' | 'hard';
  question_type: 'multiple_choice';
  question_text: string;
  marks: number;
  selected_option_id: string | null;
  selected_option_label: string | null;
  answered_at: string | null;
  options: StudentSafeOption[];
}

export interface ActiveAttemptPayload {
  attempt_id: string;
  assessment_id: string;
  assessment_name: string;
  attempt_type: AssessmentType;
  status: AttemptStatus;
  duration_minutes: number;
  passing_percentage: number;
  started_at: string;
  deadline_at: string;
  server_time: string;
  remaining_seconds: number;
  total_questions: number;
  attempted_questions: number;
  total_marks: number;
  questions: StudentSafeAttemptQuestion[];
}

export interface SkillScoreResult {
  skill_id: string;
  skill_code: string;
  skill_name: string;
  total_questions: number;
  attempted_questions: number;
  correct_count: number;
  incorrect_count: number;
  unanswered_count: number;
  total_marks: number;
  obtained_marks: number;
  percentage: number;
}

export interface AnswerReviewItem {
  assessment_question_id: string;
  display_order: number;
  skill_id: string;
  skill_code: string;
  skill_name: string;
  topic_name: string | null;
  difficulty: string;
  question_text: string;
  explanation: string | null;
  marks: number;
  marks_awarded: number;
  selected_option_id: string | null;
  selected_option_label: string | null;
  correct_option_label: string;
  is_correct: boolean;
  is_answered: boolean;
  options: StudentSafeOption[];
}

export interface AttemptResultPayload {
  attempt_id: string;
  assessment_id: string;
  assessment_name: string;
  attempt_type: AssessmentType;
  status: AttemptStatus;
  started_at: string;
  deadline_at: string;
  submitted_at: string | null;
  finalized_at: string | null;
  passing_percentage: number;
  is_passed: boolean;
  total_questions: number;
  attempted_questions: number;
  correct_count: number;
  incorrect_count: number;
  unanswered_count: number;
  total_marks: number;
  obtained_marks: number;
  percentage: number;
  skill_results: SkillScoreResult[];
  answer_review?: AnswerReviewItem[];
}

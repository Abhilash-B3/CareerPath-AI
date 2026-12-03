/**
 * Backend Question Bank & AI Generation Types
 * CareerPath AI — Phase 4
 */

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';
export type QuestionVerificationStatus = 'draft' | 'pending_review' | 'approved' | 'rejected' | 'archived';
export type QuestionSourceType = 'admin_authored' | 'curated' | 'gemini_generated';
export type OptionLabel = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface DatabaseOption {
  id?: string;
  question_id?: string;
  option_label: OptionLabel;
  option_text: string;
  is_correct: boolean;
  display_order: number;
}

export interface DatabaseQuestionSource {
  id?: string;
  question_id?: string;
  source_name: string;
  source_url?: string | null;
  source_type: string;
  license_information?: string | null;
  attribution_notes?: string | null;
  created_at?: string;
}

export interface DatabaseQuestionReview {
  id: string;
  question_id: string;
  reviewer_id: string;
  reviewer_name?: string;
  review_action: 'approved' | 'rejected' | 'edited' | 'flagged';
  review_comments?: string | null;
  previous_status: string;
  new_status: string;
  created_at: string;
}

export interface CompleteQuestionRecord {
  id: string;
  skill_id: string;
  skill_code?: string;
  skill_name?: string;
  topic_id: string;
  topic_name?: string;
  question_text: string;
  question_type: 'multiple_choice';
  difficulty: QuestionDifficulty;
  explanation: string | null;
  marks: number;
  source_type: QuestionSourceType;
  verification_status: QuestionVerificationStatus;
  created_by: string | null;
  created_by_name?: string | null;
  reviewed_by: string | null;
  reviewed_by_name?: string | null;
  reviewed_at: string | null;
  approved_at: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  options: DatabaseOption[];
  source?: DatabaseQuestionSource | null;
  reviews?: DatabaseQuestionReview[];
}

export interface QuestionFilterParams {
  skillId?: string;
  topicId?: string;
  difficulty?: QuestionDifficulty;
  status?: QuestionVerificationStatus | 'all';
  search?: string;
  sortBy?: 'created_at' | 'updated_at' | 'difficulty' | 'marks';
  sortOrder?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

export interface QuestionCreationPayload {
  skillId: string;
  topicId: string;
  questionText: string;
  difficulty: QuestionDifficulty;
  explanation?: string;
  marks?: number;
  sourceType?: QuestionSourceType;
  options: Array<{
    label: OptionLabel;
    text: string;
    isCorrect: boolean;
  }>;
  sourceInfo?: {
    sourceName: string;
    sourceUrl?: string;
    licenseInformation?: string;
    attributionNotes?: string;
  };
}

export interface QuestionUpdatePayload {
  questionText?: string;
  topicId?: string;
  difficulty?: QuestionDifficulty;
  explanation?: string;
  marks?: number;
  options?: Array<{
    label: OptionLabel;
    text: string;
    isCorrect: boolean;
  }>;
  sourceInfo?: {
    sourceName: string;
    sourceUrl?: string;
    licenseInformation?: string;
    attributionNotes?: string;
  };
}

export interface DuplicateMatch {
  id: string;
  question_text: string;
  similarityScore: number;
  skill_name?: string;
  topic_name?: string;
  verification_status: QuestionVerificationStatus;
}

export interface DuplicateCheckResult {
  isExactMatch: boolean;
  hasPotentialDuplicate: boolean;
  matches: DuplicateMatch[];
}

export interface SkillCoverageStatus {
  skillId: string;
  skillCode: string;
  skillName: string;
  totalQuestions: number;
  approvedQuestions: number;
  pendingQuestions: number;
  rejectedQuestions: number;
  draftQuestions: number;
  minRequired: number;
  maxRequired: number;
  isAssessmentReady: boolean;
  shortage: number;
}

export interface QuestionBankStatistics {
  totalQuestions: number;
  approvedQuestions: number;
  pendingQuestions: number;
  rejectedQuestions: number;
  draftQuestions: number;
  archivedQuestions: number;
  overallAssessmentReady: boolean;
  totalApprovedQuestions: number;
  targetAssessmentRange: string;
  skillReadiness: SkillCoverageStatus[];
}

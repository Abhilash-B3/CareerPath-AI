/**
 * CareerPath AI - Core Domain Types
 * Strict typing across student, administrator, assessment, and 6 core technical skills.
 */

// The ONLY six approved technical skills for CareerPath AI
export type ApprovedSkillId =
  | 'python'
  | 'oops'
  | 'dsa'
  | 'algorithms'
  | 'sql'
  | 'webdev';

export type QuestionDifficulty = 'easy' | 'medium' | 'hard';

export type QuestionApprovalState = 'draft' | 'pending_review' | 'approved' | 'rejected';

export type QuestionSource = 'manual_admin' | 'ai_generated' | 'faculty_curated';

export interface ApprovedSkill {
  id: ApprovedSkillId;
  name: string;
  code: string;
  domain: string;
  description: string;
  minQuestions: number;
  maxQuestions: number;
  coreTopics: string[];
}

export interface QuestionOption {
  id: string;
  text: string;
}

export interface AssessmentQuestion {
  id: string;
  skillId: ApprovedSkillId;
  title: string;
  text: string;
  codeSnippet?: string;
  options: QuestionOption[];
  correctOptionId?: string;
  explanation?: string;
  difficulty: QuestionDifficulty;
  source: QuestionSource;
  approvalStatus: QuestionApprovalState;
  reviewedBy?: string;
  reviewedAt?: string;
  tags: string[];
}

export interface StudentProfile {
  id: string;
  fullName: string;
  email: string;
  studentId: string;
  degree: string;
  branch: string;
  graduationYear: number;
  institution: string;
  avatarUrl?: string;
  bio?: string;
  profileCompletionPercentage: number;
  createdAt: string;
}

export type AssessmentStatus = 'not_started' | 'in_progress' | 'completed' | 'abandoned';

export interface AssessmentAttempt {
  id: string;
  studentId: string;
  startedAt: string;
  completedAt?: string;
  status: AssessmentStatus;
  totalQuestions: number;
  questionsAnswered: number;
  scorePercentage?: number;
  skillScores?: Record<ApprovedSkillId, number>;
}

export interface SkillGapItem {
  skillId: ApprovedSkillId;
  skillName: string;
  currentProficiency: number; // 0-100%
  benchmarkProficiency: number; // 0-100%
  gap: number; // benchmark - current
  priority: 'high' | 'medium' | 'low';
  recommendedTopics: string[];
}

export interface CareerRecommendation {
  roleTitle: string;
  domain: string;
  matchScore: number;
  confidenceScore: number;
  keyRequirements: string[];
  explanation: {
    strengthContributions: string[];
    skillGapDeficits: string[];
    reasoning: string;
  };
}

export interface RoadmapMilestone {
  id: string;
  title: string;
  skillId: ApprovedSkillId;
  estimatedWeeks: number;
  topics: string[];
  resources: { title: string; type: 'doc' | 'video' | 'practice'; url: string }[];
  isCompleted: boolean;
}

export interface AdminUser {
  id: string;
  fullName: string;
  email: string;
  role: 'super_admin' | 'faculty_reviewer' | 'assessment_lead';
  department: string;
}

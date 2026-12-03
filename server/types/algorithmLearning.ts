/**
 * Backend Types for Phase 7: Algorithm Learning Module
 * Strictly scoped as a learning feature under Data Structures (SKILL_03) & Algorithms (SKILL_04).
 */

export type LearningTopicStatus = 'draft' | 'pending_review' | 'published' | 'archived';
export type LearningDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type ExerciseType = 'multiple_choice' | 'output_prediction' | 'code_reading' | 'problem_solving';
export type ExerciseEvaluationMode = 'objective_key' | 'manual_practice';
export type TopicProgressStatus = 'not_started' | 'in_progress' | 'completed';

export interface LearningCategoryItem {
  id: string;
  category_code: 'DATA_STRUCTURES' | 'ALGORITHMS';
  name: 'Data Structures' | 'Algorithms';
  skill_id: string;
  skill_code: string;
  skill_name: string;
  description: string;
  display_order: number;
  topic_count?: number;
}

export interface LessonStepItem {
  step_number: number;
  title: string;
  detail: string;
}

export interface LessonWorkedExample {
  title: string;
  input: string;
  expected_output: string;
  walkthrough: string;
}

export interface TimeComplexitySpec {
  best: string;
  average: string;
  worst: string;
  notes?: string;
}

export interface SpaceComplexitySpec {
  auxiliary: string;
  total: string;
  notes?: string;
}

export interface StructuredLesson {
  id?: string;
  topic_id: string;
  introduction: string;
  learning_objectives: string[];
  concept_explanation: string;
  how_it_works: string;
  step_by_step_explanation: LessonStepItem[];
  pseudocode: string;
  python_implementation: string;
  worked_example: LessonWorkedExample;
  time_complexity: TimeComplexitySpec;
  space_complexity: SpaceComplexitySpec;
  common_mistakes: string[];
  important_observations: string[];
  source_provenance: string;
}

export interface SanitizedExerciseOption {
  id: string;
  option_label: 'A' | 'B' | 'C' | 'D';
  option_text: string;
  display_order: number;
}

export interface AdminExerciseOption extends SanitizedExerciseOption {
  is_correct: boolean;
}

export interface SampleCaseItem {
  input: string;
  expected_output: string;
  explanation?: string;
}

export interface SanitizedLearningExercise {
  id: string;
  topic_id: string;
  skill_id: string;
  exercise_type: ExerciseType;
  title: string;
  question_statement: string;
  code_snippet: string | null;
  input_format: string | null;
  sample_cases: SampleCaseItem[];
  difficulty: 'easy' | 'medium' | 'hard';
  evaluation_mode: ExerciseEvaluationMode;
  display_order: number;
  source_provenance: string;
  options: SanitizedExerciseOption[];
  latest_attempt?: {
    id: string;
    submitted_option_id: string | null;
    submitted_answer_text: string | null;
    is_correct: boolean | null;
    is_completed: boolean;
    feedback_explanation: string;
    attempted_at: string;
    reference_solution_python?: string | null;
  } | null;
}

export interface TopicProgressRecord {
  topic_id: string;
  status: TopicProgressStatus;
  lesson_read: boolean;
  lesson_read_at: string | null;
  started_at: string | null;
  last_accessed_at: string | null;
  completed_at: string | null;
  exercises_attempted_count: number;
  exercises_correct_count: number;
  exercises_completed_count: number;
  required_exercises_count: number;
}

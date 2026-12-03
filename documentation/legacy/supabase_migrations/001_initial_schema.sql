-- ==============================================================================
-- CareerPath AI — Migration 001: Initial Relational Database Schema
-- Phase 2: Supabase PostgreSQL Architecture
-- Description: Creates the 16 core relational tables, triggers, and constraints.
-- ==============================================================================

-- Enable UUID generation extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ==============================================================================
-- REUSABLE UTILITY FUNCTIONS
-- ==============================================================================

-- Automatic updated_at timestamp maintenance trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ==============================================================================
-- 1. USER AND PROFILE FOUNDATION
-- ==============================================================================

-- 1. profiles
-- Linked to Supabase Auth auth.users(id). Passwords are never stored here.
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL CHECK (char_length(trim(full_name)) >= 2),
    role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    student_number TEXT UNIQUE,
    degree TEXT,
    branch TEXT,
    graduation_year INTEGER CHECK (graduation_year >= 2020 AND graduation_year <= 2040),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==============================================================================
-- 2. SKILLS AND TOPICS HIERARCHY
-- ==============================================================================

-- 2. skills
-- Strictly restricted to the 6 approved technical skills.
CREATE TABLE IF NOT EXISTS public.skills (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    skill_code TEXT NOT NULL UNIQUE CHECK (skill_code IN ('SKILL_01', 'SKILL_02', 'SKILL_03', 'SKILL_04', 'SKILL_05', 'SKILL_06')),
    name TEXT NOT NULL UNIQUE CHECK (name IN ('Python', 'OOPs', 'Data Structures', 'Algorithms', 'SQL', 'Web Development')),
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    display_order INTEGER NOT NULL UNIQUE CHECK (display_order >= 1 AND display_order <= 6),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_skills_updated_at
    BEFORE UPDATE ON public.skills
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 3. skill_topics
-- Subdivisions strictly belonging to one of the six permitted skills.
CREATE TABLE IF NOT EXISTS public.skill_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    topic_name TEXT NOT NULL CHECK (char_length(trim(topic_name)) > 0),
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT true,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_skill_topic_name UNIQUE (skill_id, topic_name)
);

CREATE TRIGGER update_skill_topics_updated_at
    BEFORE UPDATE ON public.skill_topics
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==============================================================================
-- 3. QUESTION BANK & OPTIONS
-- ==============================================================================

-- 4. questions
-- Holds all verified question items strictly mapped to the 6 approved skills.
CREATE TABLE IF NOT EXISTS public.questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    topic_id UUID NOT NULL REFERENCES public.skill_topics(id) ON DELETE RESTRICT,
    question_text TEXT NOT NULL CHECK (char_length(trim(question_text)) > 5),
    question_type TEXT NOT NULL DEFAULT 'multiple_choice' CHECK (question_type IN ('multiple_choice')),
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    explanation TEXT,
    marks NUMERIC(4,2) NOT NULL DEFAULT 1.00 CHECK (marks > 0),
    source_type TEXT NOT NULL CHECK (source_type IN ('admin_authored', 'curated', 'gemini_generated')),
    verification_status TEXT NOT NULL DEFAULT 'draft' CHECK (verification_status IN ('draft', 'pending_review', 'approved', 'rejected', 'archived')),
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    approved_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_questions_updated_at
    BEFORE UPDATE ON public.questions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 5. question_options
-- Stores choices for multiple-choice questions with label uniqueness and correct-answer safeguards.
CREATE TABLE IF NOT EXISTS public.question_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
    option_label TEXT NOT NULL CHECK (option_label IN ('A', 'B', 'C', 'D', 'E', 'F')),
    option_text TEXT NOT NULL CHECK (char_length(trim(option_text)) > 0),
    is_correct BOOLEAN NOT NULL DEFAULT false,
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_question_option_label UNIQUE (question_id, option_label)
);

-- Database-level uniqueness safeguard: at most one correct option per question
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_correct_option_per_question
    ON public.question_options (question_id)
    WHERE is_correct = true;

-- ==============================================================================
-- 4. QUESTION SOURCES & REVIEWS
-- ==============================================================================

-- 6. question_sources
-- Auditable provenance tracking original or curated question material.
CREATE TABLE IF NOT EXISTS public.question_sources (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
    source_name TEXT NOT NULL,
    source_url TEXT,
    source_type TEXT NOT NULL,
    license_information TEXT,
    attribution_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. question_reviews
-- Immutable audit log of faculty and administrator review actions.
CREATE TABLE IF NOT EXISTS public.question_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
    reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    review_action TEXT NOT NULL CHECK (review_action IN ('approved', 'rejected', 'edited', 'flagged')),
    review_comments TEXT,
    previous_status TEXT NOT NULL,
    new_status TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 5. GEMINI QUESTION GENERATION AUDIT & JOBS
-- ==============================================================================

-- 8. question_generation_jobs
-- Tracks asynchronous generation batches restricted to the 6 approved domains.
CREATE TABLE IF NOT EXISTS public.question_generation_jobs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    topic_id UUID NOT NULL REFERENCES public.skill_topics(id) ON DELETE RESTRICT,
    requested_count INTEGER NOT NULL CHECK (requested_count >= 1 AND requested_count <= 20),
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'partially_completed', 'failed')),
    requested_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    generated_count INTEGER NOT NULL DEFAULT 0 CHECK (generated_count >= 0),
    accepted_count INTEGER NOT NULL DEFAULT 0 CHECK (accepted_count >= 0),
    rejected_count INTEGER NOT NULL DEFAULT 0 CHECK (rejected_count >= 0),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_question_generation_jobs_updated_at
    BEFORE UPDATE ON public.question_generation_jobs
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 9. ai_generation_logs
-- Detailed generation logs with request and validation metadata (no secrets).
CREATE TABLE IF NOT EXISTS public.ai_generation_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    generation_job_id UUID NOT NULL REFERENCES public.question_generation_jobs(id) ON DELETE CASCADE,
    model_name TEXT NOT NULL,
    request_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    validation_result JSONB NOT NULL DEFAULT '{}'::jsonb,
    duplicate_count INTEGER NOT NULL DEFAULT 0 CHECK (duplicate_count >= 0),
    invalid_count INTEGER NOT NULL DEFAULT 0 CHECK (invalid_count >= 0),
    error_message TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 6. ASSESSMENT CONFIGURATION & POLICY ENFORCEMENT
-- ==============================================================================

-- 10. assessment_skill_config
-- Strict 8-10 questions per skill rule enforced via database CHECK constraints.
CREATE TABLE IF NOT EXISTS public.assessment_skill_config (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT UNIQUE,
    minimum_questions INTEGER NOT NULL CHECK (minimum_questions >= 8 AND minimum_questions <= 10),
    maximum_questions INTEGER NOT NULL CHECK (maximum_questions >= 8 AND maximum_questions <= 10 AND maximum_questions >= minimum_questions),
    default_questions INTEGER NOT NULL CHECK (default_questions >= 8 AND default_questions <= 10),
    is_required BOOLEAN NOT NULL DEFAULT true CHECK (is_required = true),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_assessment_skill_config_updated_at
    BEFORE UPDATE ON public.assessment_skill_config
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 11. assessments
-- Master definition of standardized assessment templates (pre, post, practice).
CREATE TABLE IF NOT EXISTS public.assessments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_name TEXT NOT NULL CHECK (char_length(trim(assessment_name)) > 2),
    assessment_type TEXT NOT NULL CHECK (assessment_type IN ('pre', 'post', 'practice')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'inactive', 'archived')),
    duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes >= 30 AND duration_minutes <= 180),
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_assessments_updated_at
    BEFORE UPDATE ON public.assessments
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 12. assessment_skill_assignments
-- Defines per-assessment skill allocation (8 to 10 questions per skill).
CREATE TABLE IF NOT EXISTS public.assessment_skill_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    question_count INTEGER NOT NULL CHECK (question_count >= 8 AND question_count <= 10),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_assessment_skill UNIQUE (assessment_id, skill_id)
);

-- ==============================================================================
-- 7. STUDENT ATTEMPTS & SNAPSHOT INTEGRITY
-- ==============================================================================

-- 13. assessment_attempts
-- Records student exam sessions; must enforce 48 to 60 total questions.
CREATE TABLE IF NOT EXISTS public.assessment_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_id UUID NOT NULL REFERENCES public.assessments(id) ON DELETE RESTRICT,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    attempt_type TEXT NOT NULL CHECK (attempt_type IN ('pre', 'post', 'practice')),
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'expired', 'cancelled')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    submitted_at TIMESTAMPTZ,
    total_questions INTEGER NOT NULL CHECK (total_questions >= 48 AND total_questions <= 60),
    attempted_questions INTEGER NOT NULL DEFAULT 0 CHECK (attempted_questions >= 0 AND attempted_questions <= total_questions),
    total_marks NUMERIC(6,2) NOT NULL DEFAULT 0,
    obtained_marks NUMERIC(6,2) DEFAULT 0,
    percentage NUMERIC(5,2),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_assessment_attempts_updated_at
    BEFORE UPDATE ON public.assessment_attempts
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 14. assessment_questions
-- Immutable frozen snapshot of question + options + correct key for historical attempt auditing.
CREATE TABLE IF NOT EXISTS public.assessment_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_attempt_id UUID NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
    source_question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    question_snapshot JSONB NOT NULL,
    option_snapshot JSONB NOT NULL,
    correct_answer_snapshot TEXT NOT NULL,
    marks_snapshot NUMERIC(4,2) NOT NULL CHECK (marks_snapshot > 0),
    display_order INTEGER NOT NULL CHECK (display_order >= 1 AND display_order <= 60),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_attempt_question_order UNIQUE (assessment_attempt_id, display_order),
    CONSTRAINT uq_attempt_source_question UNIQUE (assessment_attempt_id, source_question_id)
);

-- 15. student_answers
-- Student submissions for each question in an attempt.
CREATE TABLE IF NOT EXISTS public.student_answers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    assessment_attempt_id UUID NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE CASCADE,
    assessment_question_id UUID NOT NULL REFERENCES public.assessment_questions(id) ON DELETE CASCADE,
    selected_option_id UUID REFERENCES public.question_options(id) ON DELETE SET NULL,
    answer_text TEXT,
    is_correct BOOLEAN,
    marks_awarded NUMERIC(4,2) DEFAULT 0.00,
    answered_at TIMESTAMPTZ DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_attempt_question_answer UNIQUE (assessment_attempt_id, assessment_question_id)
);

CREATE TRIGGER update_student_answers_updated_at
    BEFORE UPDATE ON public.student_answers
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- 16. question_attempt_history
-- Crucial for repeat prevention: tracks student exposure to each question over time.
CREATE TABLE IF NOT EXISTS public.question_attempt_history (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    question_id UUID NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
    first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    times_seen INTEGER NOT NULL DEFAULT 1 CHECK (times_seen >= 1),
    times_answered INTEGER NOT NULL DEFAULT 0 CHECK (times_answered >= 0),
    last_attempt_id UUID REFERENCES public.assessment_attempts(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_student_question_history UNIQUE (student_id, question_id)
);

CREATE TRIGGER update_question_attempt_history_updated_at
    BEFORE UPDATE ON public.question_attempt_history
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

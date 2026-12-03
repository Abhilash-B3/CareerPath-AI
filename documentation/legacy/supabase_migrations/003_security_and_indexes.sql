-- ==============================================================================
-- CareerPath AI — Migration 003: Indexes, Row Level Security & Access Policies
-- Phase 2: Supabase PostgreSQL Architecture
-- Description: Establishes high-performance indexes and enables Row Level Security (RLS)
--              across all 16 relational tables with strict zero-trust access defaults.
-- ==============================================================================

-- ==============================================================================
-- 1. INDEXES FOR HIGH-THROUGHPUT SEARCH & QUERY OPTIMIZATION
-- ==============================================================================

-- Skills and Topics indexes
CREATE INDEX IF NOT EXISTS idx_skills_code ON public.skills (skill_code);
CREATE INDEX IF NOT EXISTS idx_skills_is_active ON public.skills (is_active) WHERE is_active = true;
CREATE INDEX IF NOT EXISTS idx_skill_topics_skill_id ON public.skill_topics (skill_id);

-- Question Bank indexes
CREATE INDEX IF NOT EXISTS idx_questions_skill_id ON public.questions (skill_id);
CREATE INDEX IF NOT EXISTS idx_questions_topic_id ON public.questions (topic_id);
CREATE INDEX IF NOT EXISTS idx_questions_verification_status ON public.questions (verification_status);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON public.questions (difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_skill_verification ON public.questions (skill_id, verification_status);
CREATE INDEX IF NOT EXISTS idx_questions_active_approved ON public.questions (skill_id, difficulty)
    WHERE is_active = true AND verification_status = 'approved';

-- Question Options indexes
CREATE INDEX IF NOT EXISTS idx_question_options_question_id ON public.question_options (question_id);

-- Question Reviews indexes
CREATE INDEX IF NOT EXISTS idx_question_reviews_question_id ON public.question_reviews (question_id);
CREATE INDEX IF NOT EXISTS idx_question_reviews_reviewer_id ON public.question_reviews (reviewer_id);

-- Gemini Question Generation Jobs & Logs indexes
CREATE INDEX IF NOT EXISTS idx_question_generation_jobs_skill_id ON public.question_generation_jobs (skill_id);
CREATE INDEX IF NOT EXISTS idx_question_generation_jobs_status ON public.question_generation_jobs (status);
CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_job_id ON public.ai_generation_logs (generation_job_id);

-- Assessment Configurations & Assignments indexes
CREATE INDEX IF NOT EXISTS idx_assessment_skill_assignments_assessment_id ON public.assessment_skill_assignments (assessment_id);
CREATE INDEX IF NOT EXISTS idx_assessment_skill_assignments_skill_id ON public.assessment_skill_assignments (skill_id);

-- Student Attempts & Exam Sessions indexes
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_student_id ON public.assessment_attempts (student_id);
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_assessment_id ON public.assessment_attempts (assessment_id);
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_status ON public.assessment_attempts (status);

-- Attempt Question Snapshots & Student Answers indexes
CREATE INDEX IF NOT EXISTS idx_assessment_questions_attempt_id ON public.assessment_questions (assessment_attempt_id);
CREATE INDEX IF NOT EXISTS idx_assessment_questions_skill_id ON public.assessment_questions (skill_id);
CREATE INDEX IF NOT EXISTS idx_student_answers_attempt_id ON public.student_answers (assessment_attempt_id);
CREATE INDEX IF NOT EXISTS idx_student_answers_question_id ON public.student_answers (assessment_question_id);

-- Repeat Prevention History indexes (CRITICAL for cooling down recently attempted questions)
CREATE INDEX IF NOT EXISTS idx_question_attempt_history_student_question
    ON public.question_attempt_history (student_id, question_id);
CREATE INDEX IF NOT EXISTS idx_question_attempt_history_student_last_seen
    ON public.question_attempt_history (student_id, last_seen_at DESC);

-- Profiles index
CREATE INDEX IF NOT EXISTS idx_profiles_role ON public.profiles (role);

-- ==============================================================================
-- 2. ENABLE ROW LEVEL SECURITY (RLS) ON ALL 16 TABLES
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_generation_jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_generation_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_skill_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_skill_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_answers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_attempt_history ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- 3. PHASE 2 ROW LEVEL SECURITY POLICIES
-- ==============================================================================
-- Security Model:
-- - The privileged backend Express server uses SUPABASE_SERVICE_ROLE_KEY to perform
--   authoritative operations. In PostgreSQL, the service_role key automatically
--   bypasses RLS to allow server-side operations while strictly blocking public leaks.
-- - Direct client/browser access:
--   * READ ONLY on active skills, topics, and assessment configuration.
--   * STRICTLY FORBIDDEN on questions, correct options, attempt history, and admin logs.
-- ==============================================================================

-- 3.1 Public Read on Active Master Data (Skills & Topics)
CREATE POLICY "Allow public read access to active skills"
    ON public.skills
    FOR SELECT
    USING (is_active = true);

CREATE POLICY "Allow public read access to active topics"
    ON public.skill_topics
    FOR SELECT
    USING (is_active = true);

CREATE POLICY "Allow public read access to assessment skill config"
    ON public.assessment_skill_config
    FOR SELECT
    USING (is_required = true);

-- 3.2 Question Bank Protection: Prevent Direct Client Option/Key Extraction
-- Questions and options are served exclusively through server-side APIs that strip
-- the `is_correct` attribute for student sessions.
CREATE POLICY "Block direct public reads to question bank"
    ON public.questions
    FOR ALL
    USING (false);

CREATE POLICY "Block direct public reads to question options"
    ON public.question_options
    FOR ALL
    USING (false);

CREATE POLICY "Block direct public reads to question reviews"
    ON public.question_reviews
    FOR ALL
    USING (false);

CREATE POLICY "Block direct public reads to question generation jobs"
    ON public.question_generation_jobs
    FOR ALL
    USING (false);

CREATE POLICY "Block direct public reads to ai generation logs"
    ON public.ai_generation_logs
    FOR ALL
    USING (false);

CREATE POLICY "Block direct public reads to question sources"
    ON public.question_sources
    FOR ALL
    USING (false);

-- 3.3 Assessment Session Protection
CREATE POLICY "Block direct public access to attempts"
    ON public.assessment_attempts
    FOR ALL
    USING (false);

CREATE POLICY "Block direct public access to attempt question snapshots"
    ON public.assessment_questions
    FOR ALL
    USING (false);

CREATE POLICY "Block direct public access to student answers"
    ON public.student_answers
    FOR ALL
    USING (false);

CREATE POLICY "Block direct public access to question history"
    ON public.question_attempt_history
    FOR ALL
    USING (false);

-- ==============================================================================
-- 4. REPEAT-PREVENTION ELIGIBILITY HELPER FUNCTION
-- ==============================================================================
-- Facilitates selecting eligible questions during future assessment generation:
-- 1. Excludes questions seen by the student within a configurable cooldown (default: 30 days).
-- 2. Excludes questions from the student's 3 most recent completed attempts.
-- 3. Restricts selection strictly to approved questions within the 6 skills.
-- ==============================================================================

CREATE OR REPLACE FUNCTION get_eligible_questions_for_student(
    p_student_id UUID,
    p_skill_id UUID,
    p_cooldown_days INTEGER DEFAULT 30,
    p_recent_attempts_limit INTEGER DEFAULT 3
)
RETURNS TABLE (
    question_id UUID,
    topic_id UUID,
    difficulty TEXT,
    marks NUMERIC
) AS $$
BEGIN
    RETURN QUERY
    WITH recent_attempt_questions AS (
        SELECT aq.source_question_id
        FROM public.assessment_attempts aa
        JOIN public.assessment_questions aq ON aq.assessment_attempt_id = aa.id
        WHERE aa.student_id = p_student_id
          AND aa.status = 'submitted'
        ORDER BY aa.submitted_at DESC NULLS LAST
        LIMIT p_recent_attempts_limit * 60 -- Max 60 questions per attempt
    ),
    cooldown_questions AS (
        SELECT qah.question_id
        FROM public.question_attempt_history qah
        WHERE qah.student_id = p_student_id
          AND qah.last_seen_at >= (NOW() - (p_cooldown_days || ' days')::INTERVAL)
    )
    SELECT
        q.id AS question_id,
        q.topic_id,
        q.difficulty,
        q.marks
    FROM public.questions q
    WHERE q.skill_id = p_skill_id
      AND q.verification_status = 'approved'
      AND q.is_active = true
      AND q.id NOT IN (SELECT source_question_id FROM recent_attempt_questions)
      AND q.id NOT IN (SELECT qh.question_id FROM cooldown_questions qh);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

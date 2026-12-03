-- ==============================================================================
-- CareerPath AI — Migration 006: Live Assessment Delivery, Answer Management & Scoring
-- Phase 5: Assessment Engine, Snapshots, Server Timer & Atomic Grading
-- Description: Extends assessments, assessment_attempts, assessment_questions,
--              and student_answers for server-authoritative deadlines, snapshot
--              durability, pass/fail evaluation, skill-wise results, and atomic
--              transactional attempt creation & finalization RPCs.
-- ==============================================================================

-- ==============================================================================
-- 1. EXTEND ASSESSMENTS & ATTEMPT TABLES (NON-DESTRUCTIVE, IDEMPOTENT)
-- ==============================================================================

ALTER TABLE public.assessments
    ADD COLUMN IF NOT EXISTS description TEXT,
    ADD COLUMN IF NOT EXISTS passing_percentage NUMERIC(5,2) NOT NULL DEFAULT 60.00
        CHECK (passing_percentage >= 1 AND passing_percentage <= 100),
    ADD COLUMN IF NOT EXISTS max_attempts INTEGER
        CHECK (max_attempts IS NULL OR max_attempts >= 1),
    ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

ALTER TABLE public.assessment_attempts
    ADD COLUMN IF NOT EXISTS deadline_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '60 minutes'),
    ADD COLUMN IF NOT EXISTS passing_percentage NUMERIC(5,2) NOT NULL DEFAULT 60.00
        CHECK (passing_percentage >= 1 AND passing_percentage <= 100),
    ADD COLUMN IF NOT EXISTS is_passed BOOLEAN,
    ADD COLUMN IF NOT EXISTS correct_count INTEGER NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
    ADD COLUMN IF NOT EXISTS incorrect_count INTEGER NOT NULL DEFAULT 0 CHECK (incorrect_count >= 0),
    ADD COLUMN IF NOT EXISTS unanswered_count INTEGER NOT NULL DEFAULT 0 CHECK (unanswered_count >= 0),
    ADD COLUMN IF NOT EXISTS skill_results JSONB NOT NULL DEFAULT '[]'::jsonb,
    ADD COLUMN IF NOT EXISTS selection_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    ADD COLUMN IF NOT EXISTS finalized_at TIMESTAMPTZ;

ALTER TABLE public.assessment_questions
    ADD COLUMN IF NOT EXISTS topic_id UUID REFERENCES public.skill_topics(id) ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS topic_name TEXT,
    ADD COLUMN IF NOT EXISTS skill_name TEXT,
    ADD COLUMN IF NOT EXISTS difficulty TEXT CHECK (difficulty IS NULL OR difficulty IN ('easy', 'medium', 'hard'));

ALTER TABLE public.student_answers
    ADD COLUMN IF NOT EXISTS selected_option_label TEXT;

-- ==============================================================================
-- 2. CONCURRENCY & PERFORMANCE INDEXES
-- ==============================================================================

-- Prevent concurrent in-progress attempts for the same student (race condition guard)
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_attempt_per_student
    ON public.assessment_attempts (student_id)
    WHERE status = 'in_progress';

CREATE INDEX IF NOT EXISTS idx_assessments_status_type
    ON public.assessments (status, assessment_type);

CREATE INDEX IF NOT EXISTS idx_assessment_attempts_student_status
    ON public.assessment_attempts (student_id, status, started_at DESC);

CREATE INDEX IF NOT EXISTS idx_assessment_attempts_deadline
    ON public.assessment_attempts (status, deadline_at)
    WHERE status = 'in_progress';

-- ==============================================================================
-- 3. RLS PROTECTION FOR ASSESSMENTS & SKILL ASSIGNMENTS
-- ==============================================================================
-- Public/browser clients may not write directly; backend service_role enforces
-- active/published visibility, attempt quotas, and strips answer keys.

DROP POLICY IF EXISTS "Block direct public access to assessments" ON public.assessments;
CREATE POLICY "Block direct public access to assessments"
    ON public.assessments
    FOR ALL
    USING (false);

DROP POLICY IF EXISTS "Block direct public access to assessment skill assignments" ON public.assessment_skill_assignments;
CREATE POLICY "Block direct public access to assessment skill assignments"
    ON public.assessment_skill_assignments
    FOR ALL
    USING (false);

-- ==============================================================================
-- 4. ATOMIC TRANSACTIONAL ATTEMPT CREATION & SNAPSHOT FREEZING
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.create_assessment_attempt_atomic(
    p_assessment_id UUID,
    p_student_id UUID,
    p_attempt_type TEXT,
    p_duration_minutes INTEGER,
    p_passing_percentage NUMERIC,
    p_selection_metadata JSONB,
    p_questions JSONB
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_attempt_id UUID;
    v_started_at TIMESTAMPTZ := NOW();
    v_deadline_at TIMESTAMPTZ;
    v_total_questions INTEGER;
    v_total_marks NUMERIC(6,2) := 0;
    v_q JSONB;
    v_existing_active UUID;
BEGIN
    IF p_duration_minutes < 30 OR p_duration_minutes > 180 THEN
        RAISE EXCEPTION 'INVALID_DURATION: Duration must be between 30 and 180 minutes.';
    END IF;

    v_total_questions := jsonb_array_length(p_questions);
    IF v_total_questions < 48 OR v_total_questions > 60 THEN
        RAISE EXCEPTION 'INVALID_QUESTION_COUNT: Assessment must contain between 48 and 60 questions, received %.', v_total_questions;
    END IF;

    -- Guard against concurrent active attempts for the student
    SELECT id INTO v_existing_active
    FROM public.assessment_attempts
    WHERE student_id = p_student_id
      AND status = 'in_progress'
    LIMIT 1
    FOR UPDATE;

    IF v_existing_active IS NOT NULL THEN
        RAISE EXCEPTION 'ACTIVE_ATTEMPT_EXISTS:%', v_existing_active;
    END IF;

    -- Sum marks from snapshot payload
    SELECT COALESCE(SUM((elem->>'marks_snapshot')::NUMERIC), 0)
    INTO v_total_marks
    FROM jsonb_array_elements(p_questions) AS elem;

    v_deadline_at := v_started_at + (p_duration_minutes || ' minutes')::INTERVAL;

    -- 1. Create attempt header
    INSERT INTO public.assessment_attempts (
        assessment_id,
        student_id,
        attempt_type,
        status,
        started_at,
        deadline_at,
        passing_percentage,
        total_questions,
        attempted_questions,
        total_marks,
        obtained_marks,
        correct_count,
        incorrect_count,
        unanswered_count,
        selection_metadata
    )
    VALUES (
        p_assessment_id,
        p_student_id,
        p_attempt_type,
        'in_progress',
        v_started_at,
        v_deadline_at,
        COALESCE(p_passing_percentage, 60.00),
        v_total_questions,
        0,
        v_total_marks,
        0,
        0,
        0,
        v_total_questions,
        COALESCE(p_selection_metadata, '{}'::jsonb)
    )
    RETURNING id INTO v_attempt_id;

    -- 2. Insert immutable question snapshots
    FOR v_q IN SELECT * FROM jsonb_array_elements(p_questions)
    LOOP
        INSERT INTO public.assessment_questions (
            assessment_attempt_id,
            source_question_id,
            skill_id,
            topic_id,
            topic_name,
            skill_name,
            difficulty,
            question_snapshot,
            option_snapshot,
            correct_answer_snapshot,
            marks_snapshot,
            display_order
        )
        VALUES (
            v_attempt_id,
            (v_q->>'source_question_id')::UUID,
            (v_q->>'skill_id')::UUID,
            NULLIF(v_q->>'topic_id', '')::UUID,
            v_q->>'topic_name',
            v_q->>'skill_name',
            v_q->>'difficulty',
            v_q->'question_snapshot',
            v_q->'option_snapshot',
            v_q->>'correct_answer_snapshot',
            (v_q->>'marks_snapshot')::NUMERIC(4,2),
            (v_q->>'display_order')::INTEGER
        );

        -- 3. Record question exposure in repeat-prevention history (times_seen only)
        INSERT INTO public.question_attempt_history (
            student_id,
            question_id,
            first_seen_at,
            last_seen_at,
            times_seen,
            times_answered,
            last_attempt_id
        )
        VALUES (
            p_student_id,
            (v_q->>'source_question_id')::UUID,
            v_started_at,
            v_started_at,
            1,
            0,
            v_attempt_id
        )
        ON CONFLICT (student_id, question_id) DO UPDATE SET
            last_seen_at = v_started_at,
            times_seen = public.question_attempt_history.times_seen + 1,
            last_attempt_id = v_attempt_id,
            updated_at = NOW();
    END LOOP;

    RETURN v_attempt_id;
END;
$$;

-- ==============================================================================
-- 5. ATOMIC IDEMPOTENT GRADING & ATTEMPT FINALIZATION
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.finalize_assessment_attempt_atomic(
    p_attempt_id UUID,
    p_target_status TEXT DEFAULT 'submitted'
)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_attempt RECORD;
    v_q RECORD;
    v_total_questions INTEGER := 0;
    v_attempted INTEGER := 0;
    v_correct INTEGER := 0;
    v_incorrect INTEGER := 0;
    v_unanswered INTEGER := 0;
    v_total_marks NUMERIC(6,2) := 0;
    v_obtained_marks NUMERIC(6,2) := 0;
    v_percentage NUMERIC(5,2) := 0;
    v_is_passed BOOLEAN := false;
    v_resolved_label TEXT;
    v_has_answer BOOLEAN;
    v_is_correct BOOLEAN;
    v_marks_awarded NUMERIC(4,2);
    v_skill_results JSONB := '[]'::jsonb;
    v_now TIMESTAMPTZ := NOW();
BEGIN
    IF p_target_status NOT IN ('submitted', 'expired') THEN
        RAISE EXCEPTION 'INVALID_FINAL_STATUS: Target status must be submitted or expired.';
    END IF;

    -- Lock attempt row to guarantee idempotency across concurrent submit/timer calls
    SELECT * INTO v_attempt
    FROM public.assessment_attempts
    WHERE id = p_attempt_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'ATTEMPT_NOT_FOUND';
    END IF;

    -- Idempotent guard: already finalized attempts are returned unchanged
    IF v_attempt.status <> 'in_progress' THEN
        RETURN jsonb_build_object(
            'already_finalized', true,
            'attempt_id', v_attempt.id,
            'status', v_attempt.status,
            'percentage', v_attempt.percentage,
            'is_passed', v_attempt.is_passed
        );
    END IF;

    -- Evaluate each frozen snapshot question against student_answers
    FOR v_q IN
        SELECT
            aq.id AS aq_id,
            aq.source_question_id,
            aq.skill_id,
            aq.correct_answer_snapshot,
            aq.marks_snapshot,
            aq.option_snapshot,
            sa.id AS answer_id,
            sa.selected_option_id,
            sa.selected_option_label
        FROM public.assessment_questions aq
        LEFT JOIN public.student_answers sa
            ON sa.assessment_question_id = aq.id
            AND sa.assessment_attempt_id = p_attempt_id
        WHERE aq.assessment_attempt_id = p_attempt_id
        ORDER BY aq.display_order ASC
    LOOP
        v_total_questions := v_total_questions + 1;
        v_total_marks := v_total_marks + v_q.marks_snapshot;

        -- Resolve selected label reliably from persisted label or frozen option_snapshot
        v_resolved_label := NULLIF(TRIM(COALESCE(v_q.selected_option_label, '')), '');
        IF v_resolved_label IS NULL AND v_q.selected_option_id IS NOT NULL THEN
            SELECT opt->>'option_label'
            INTO v_resolved_label
            FROM jsonb_array_elements(v_q.option_snapshot) AS opt
            WHERE opt->>'id' = v_q.selected_option_id::TEXT
            LIMIT 1;
        END IF;

        v_has_answer := (v_q.answer_id IS NOT NULL AND (v_resolved_label IS NOT NULL OR v_q.selected_option_id IS NOT NULL));

        IF v_has_answer THEN
            v_attempted := v_attempted + 1;
            v_is_correct := (UPPER(COALESCE(v_resolved_label, '')) = UPPER(TRIM(v_q.correct_answer_snapshot)));

            IF v_is_correct THEN
                v_correct := v_correct + 1;
                v_marks_awarded := v_q.marks_snapshot;
                v_obtained_marks := v_obtained_marks + v_q.marks_snapshot;
            ELSE
                v_incorrect := v_incorrect + 1;
                v_marks_awarded := 0.00;
            END IF;

            UPDATE public.student_answers
            SET
                selected_option_label = COALESCE(selected_option_label, v_resolved_label),
                is_correct = v_is_correct,
                marks_awarded = v_marks_awarded,
                updated_at = v_now
            WHERE id = v_q.answer_id;

            -- Increment times_answered ONLY for questions actually answered
            UPDATE public.question_attempt_history
            SET
                times_answered = times_answered + 1,
                last_attempt_id = p_attempt_id,
                updated_at = v_now
            WHERE student_id = v_attempt.student_id
              AND question_id = v_q.source_question_id;
        ELSE
            v_unanswered := v_unanswered + 1;
        END IF;
    END LOOP;

    IF v_total_marks > 0 THEN
        v_percentage := ROUND((v_obtained_marks / v_total_marks) * 100.0, 2);
    ELSE
        v_percentage := 0.00;
    END IF;

    v_is_passed := (v_percentage >= COALESCE(v_attempt.passing_percentage, 60.00));

    -- Aggregate consistent skill-wise breakdown across all 6 approved skills
    SELECT COALESCE(jsonb_agg(skill_row ORDER BY display_order ASC), '[]'::jsonb)
    INTO v_skill_results
    FROM (
        SELECT
            s.display_order,
            jsonb_build_object(
                'skill_id', s.id,
                'skill_code', s.skill_code,
                'skill_name', s.name,
                'total_questions', COUNT(aq.id)::INTEGER,
                'attempted_questions', COUNT(sa.id) FILTER (
                    WHERE sa.selected_option_label IS NOT NULL OR sa.selected_option_id IS NOT NULL
                )::INTEGER,
                'correct_count', COUNT(sa.id) FILTER (WHERE sa.is_correct = true)::INTEGER,
                'incorrect_count', COUNT(sa.id) FILTER (
                    WHERE (sa.selected_option_label IS NOT NULL OR sa.selected_option_id IS NOT NULL)
                      AND sa.is_correct = false
                )::INTEGER,
                'unanswered_count', (COUNT(aq.id) - COUNT(sa.id) FILTER (
                    WHERE sa.selected_option_label IS NOT NULL OR sa.selected_option_id IS NOT NULL
                ))::INTEGER,
                'total_marks', ROUND(COALESCE(SUM(aq.marks_snapshot), 0), 2),
                'obtained_marks', ROUND(COALESCE(SUM(COALESCE(sa.marks_awarded, 0)), 0), 2),
                'percentage', CASE
                    WHEN COALESCE(SUM(aq.marks_snapshot), 0) > 0 THEN
                        ROUND((COALESCE(SUM(COALESCE(sa.marks_awarded, 0)), 0) / SUM(aq.marks_snapshot)) * 100.0, 2)
                    ELSE 0.00
                END
            ) AS skill_row
        FROM public.skills s
        JOIN public.assessment_questions aq
            ON aq.skill_id = s.id
            AND aq.assessment_attempt_id = p_attempt_id
        LEFT JOIN public.student_answers sa
            ON sa.assessment_question_id = aq.id
            AND sa.assessment_attempt_id = p_attempt_id
        GROUP BY s.id, s.skill_code, s.name, s.display_order
    ) sub;

    UPDATE public.assessment_attempts
    SET
        status = p_target_status,
        submitted_at = COALESCE(submitted_at, v_now),
        finalized_at = v_now,
        total_questions = v_total_questions,
        attempted_questions = v_attempted,
        correct_count = v_correct,
        incorrect_count = v_incorrect,
        unanswered_count = v_unanswered,
        total_marks = ROUND(v_total_marks, 2),
        obtained_marks = ROUND(v_obtained_marks, 2),
        percentage = v_percentage,
        is_passed = v_is_passed,
        skill_results = v_skill_results,
        updated_at = v_now
    WHERE id = p_attempt_id;

    RETURN jsonb_build_object(
        'already_finalized', false,
        'attempt_id', p_attempt_id,
        'status', p_target_status,
        'total_questions', v_total_questions,
        'attempted_questions', v_attempted,
        'correct_count', v_correct,
        'incorrect_count', v_incorrect,
        'unanswered_count', v_unanswered,
        'total_marks', ROUND(v_total_marks, 2),
        'obtained_marks', ROUND(v_obtained_marks, 2),
        'percentage', v_percentage,
        'is_passed', v_is_passed
    );
END;
$$;

-- ==============================================================================
-- CareerPath AI — Migration 011: Personalized Learning Roadmaps (Phase 10)
-- Description:
--   Stores versioned, snapshot-preserving personalized learning roadmaps
--   derived deterministically from verified 6-skill assessment evidence,
--   Pre/Post comparisons, Career Skill-Gap targets, and Phase 7 Algorithm
--   Learning progress. Historical snapshots are preserved (never silently
--   overwritten) so students can track roadmap progression over time.
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.student_learning_roadmaps (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    trigger_reason TEXT NOT NULL DEFAULT 'manual_refresh' CHECK (
        trigger_reason IN (
            'manual_refresh',
            'assessment_completed',
            'career_target_selected',
            'learning_progress_updated'
        )
    ),
    evidence_status TEXT NOT NULL CHECK (
        evidence_status IN ('insufficient_evidence', 'partial_evidence', 'ready')
    ),
    target_career_profile_id UUID REFERENCES public.career_profiles(id) ON DELETE SET NULL,
    target_career_code TEXT,
    target_career_title TEXT,
    target_career_source TEXT,
    overall_progress_percentage NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (
        overall_progress_percentage >= 0 AND overall_progress_percentage <= 100
    ),
    completed_milestones_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_milestones_count >= 0),
    total_milestones_count INTEGER NOT NULL DEFAULT 0 CHECK (total_milestones_count >= 0),
    evidence_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
    skill_tracks JSONB NOT NULL DEFAULT '[]'::jsonb,
    milestones JSONB NOT NULL DEFAULT '[]'::jsonb,
    plain_language_summary TEXT,
    plain_language_source TEXT NOT NULL DEFAULT 'none' CHECK (
        plain_language_source IN ('none', 'gemini_grounded')
    ),
    is_current BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_learning_roadmaps_student_time
    ON public.student_learning_roadmaps (student_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS uq_student_current_learning_roadmap
    ON public.student_learning_roadmaps (student_id)
    WHERE is_current = true;

-- Enable strict Row Level Security: students read ONLY their own snapshots;
-- direct client inserts/updates/deletes are blocked (written via Express service_role).
ALTER TABLE public.student_learning_roadmaps ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Students read own learning roadmaps" ON public.student_learning_roadmaps;
CREATE POLICY "Students read own learning roadmaps"
    ON public.student_learning_roadmaps FOR SELECT TO authenticated
    USING (auth.uid() = student_id);

DROP POLICY IF EXISTS "Block direct inserts on student_learning_roadmaps" ON public.student_learning_roadmaps;
CREATE POLICY "Block direct inserts on student_learning_roadmaps"
    ON public.student_learning_roadmaps FOR INSERT TO authenticated, anon
    WITH CHECK (false);

DROP POLICY IF EXISTS "Block direct updates on student_learning_roadmaps" ON public.student_learning_roadmaps;
CREATE POLICY "Block direct updates on student_learning_roadmaps"
    ON public.student_learning_roadmaps FOR UPDATE TO authenticated, anon
    USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Block direct deletes on student_learning_roadmaps" ON public.student_learning_roadmaps;
CREATE POLICY "Block direct deletes on student_learning_roadmaps"
    ON public.student_learning_roadmaps FOR DELETE TO authenticated, anon
    USING (false);

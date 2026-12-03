-- ==============================================================================
-- CareerPath AI — Migration 005: Question Bank Triggers & Integrity Rules
-- Phase 4: Question Bank Management & AI-Assisted Question Generation
-- Description:
--   1. Automatically reverts approved questions to 'pending_review' when content changes.
--   2. Adds performance index for text normalization and duplicate detection.
-- ==============================================================================

-- 1. Index for fast duplicate text matching
CREATE INDEX IF NOT EXISTS idx_questions_lower_text ON public.questions (LOWER(TRIM(question_text)));

-- 2. Trigger function: Revert approved questions to pending_review on content modification
CREATE OR REPLACE FUNCTION public.revert_question_review_on_change()
RETURNS TRIGGER AS $$
BEGIN
    -- Only trigger if question was previously approved and substantive content changed
    IF OLD.verification_status = 'approved' THEN
        IF OLD.question_text IS DISTINCT FROM NEW.question_text OR
           OLD.topic_id IS DISTINCT FROM NEW.topic_id OR
           OLD.difficulty IS DISTINCT FROM NEW.difficulty OR
           OLD.marks IS DISTINCT FROM NEW.marks THEN
            NEW.verification_status = 'pending_review';
            NEW.approved_at = NULL;
            NEW.updated_at = NOW();
        END IF;
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_revert_question_review ON public.questions;
CREATE TRIGGER trg_revert_question_review
    BEFORE UPDATE ON public.questions
    FOR EACH ROW
    EXECUTE FUNCTION public.revert_question_review_on_change();

-- ==============================================================================
-- CareerPath AI — Migration 010: Explainable AI (XAI) & Prediction Audit Tables
-- Phase 9: Reproducible Decision Tree Career Predictions & Local/Global Explanations
-- Description: Stores immutable ML career prediction records and associated XAI
--              artifacts (Decision Tree split path, leaf distribution, global
--              feature importance, optional SHAP contributions, and optional
--              grounded plain-language summaries) tied permanently to the exact
--              model_version that produced them.
--              Strict RLS permits students to read ONLY their own predictions and
--              explanations and blocks all direct client writes.
-- ==============================================================================

-- ==============================================================================
-- 1. ML PREDICTIONS (IMMUTABLE STUDENT PREDICTION AUDIT LOG)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.ml_predictions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_prediction_id TEXT NOT NULL UNIQUE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    model_version TEXT NOT NULL,
    model_type TEXT NOT NULL DEFAULT 'decision_tree_classifier',
    feature_schema_version TEXT NOT NULL DEFAULT 'v1.0.0',
    career_profile_id UUID REFERENCES public.career_profiles(id) ON DELETE SET NULL,
    predicted_career_code TEXT NOT NULL,
    predicted_career_title TEXT,
    career_mapping_status TEXT NOT NULL DEFAULT 'mapped' CHECK (
        career_mapping_status IN ('mapped', 'partially_supported', 'unmapped')
    ),
    feature_vector_used JSONB NOT NULL,
    model_output_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
    ranked_predictions JSONB NOT NULL DEFAULT '[]'::jsonb,
    explanation_method TEXT NOT NULL,
    imputation_applied BOOLEAN NOT NULL DEFAULT false,
    disclaimer TEXT NOT NULL,
    predicted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ml_predictions_student_time
    ON public.ml_predictions (student_id, predicted_at DESC);

CREATE INDEX IF NOT EXISTS idx_ml_predictions_model_version
    ON public.ml_predictions (model_version, predicted_at DESC);

-- ==============================================================================
-- 2. ML PREDICTION EXPLANATIONS (IMMUTABLE XAI ARTIFACTS BOUND TO MODEL VERSION)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.ml_prediction_explanations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    prediction_record_id UUID NOT NULL REFERENCES public.ml_predictions(id) ON DELETE CASCADE,
    external_prediction_id TEXT NOT NULL UNIQUE,
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    model_version TEXT NOT NULL,
    feature_schema_version TEXT NOT NULL DEFAULT 'v1.0.0',
    explanation_method TEXT NOT NULL,
    decision_path JSONB NOT NULL DEFAULT '[]'::jsonb,
    leaf_explanation JSONB NOT NULL DEFAULT '{}'::jsonb,
    global_feature_importance JSONB NOT NULL DEFAULT '[]'::jsonb,
    shap_explanation JSONB,
    plain_language_summary TEXT,
    plain_language_source TEXT NOT NULL DEFAULT 'none' CHECK (
        plain_language_source IN ('none', 'gemini_grounded')
    ),
    limitations JSONB NOT NULL DEFAULT '[]'::jsonb,
    career_gap_snapshot JSONB,
    recommended_learning_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
    explanation_timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ml_explanations_student_time
    ON public.ml_prediction_explanations (student_id, explanation_timestamp DESC);

CREATE INDEX IF NOT EXISTS idx_ml_explanations_model_version
    ON public.ml_prediction_explanations (model_version);

-- ==============================================================================
-- 3. ROW LEVEL SECURITY (OWN-STUDENT READ ONLY, SERVICE-ROLE WRITE ONLY)
-- ==============================================================================

ALTER TABLE public.ml_predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ml_prediction_explanations ENABLE ROW LEVEL SECURITY;

-- Students can SELECT only their own prediction rows
DROP POLICY IF EXISTS "Students read own ml_predictions" ON public.ml_predictions;
CREATE POLICY "Students read own ml_predictions"
    ON public.ml_predictions FOR SELECT TO authenticated
    USING (auth.uid() = student_id);

-- Block all direct client inserts, updates, and deletes on ml_predictions
DROP POLICY IF EXISTS "Block direct inserts on ml_predictions" ON public.ml_predictions;
CREATE POLICY "Block direct inserts on ml_predictions"
    ON public.ml_predictions FOR INSERT TO authenticated, anon
    WITH CHECK (false);

DROP POLICY IF EXISTS "Block direct updates on ml_predictions" ON public.ml_predictions;
CREATE POLICY "Block direct updates on ml_predictions"
    ON public.ml_predictions FOR UPDATE TO authenticated, anon
    USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Block direct deletes on ml_predictions" ON public.ml_predictions;
CREATE POLICY "Block direct deletes on ml_predictions"
    ON public.ml_predictions FOR DELETE TO authenticated, anon
    USING (false);

-- Students can SELECT only their own explanation rows
DROP POLICY IF EXISTS "Students read own ml_prediction_explanations" ON public.ml_prediction_explanations;
CREATE POLICY "Students read own ml_prediction_explanations"
    ON public.ml_prediction_explanations FOR SELECT TO authenticated
    USING (auth.uid() = student_id);

-- Block all direct client inserts, updates, and deletes on ml_prediction_explanations
DROP POLICY IF EXISTS "Block direct inserts on ml_prediction_explanations" ON public.ml_prediction_explanations;
CREATE POLICY "Block direct inserts on ml_prediction_explanations"
    ON public.ml_prediction_explanations FOR INSERT TO authenticated, anon
    WITH CHECK (false);

DROP POLICY IF EXISTS "Block direct updates on ml_prediction_explanations" ON public.ml_prediction_explanations;
CREATE POLICY "Block direct updates on ml_prediction_explanations"
    ON public.ml_prediction_explanations FOR UPDATE TO authenticated, anon
    USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Block direct deletes on ml_prediction_explanations" ON public.ml_prediction_explanations;
CREATE POLICY "Block direct deletes on ml_prediction_explanations"
    ON public.ml_prediction_explanations FOR DELETE TO authenticated, anon
    USING (false);

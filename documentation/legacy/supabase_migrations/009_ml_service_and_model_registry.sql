-- ==============================================================================
-- CareerPath AI — Migration 009: Python ML Service Metadata & Model Registry
-- Phase 8: Dataset Provenance, Training Runs, Versioned Models & Evaluations
-- Description: Stores validated ML dataset metadata, Decision Tree training runs,
--              versioned model registry entries (with single-active enforcement),
--              and structured evaluation metrics / confusion matrices.
--              Strict RLS blocks student access to private ML metadata/artifacts.
-- ==============================================================================

-- ==============================================================================
-- 1. ML DATASETS (PROVENANCE, LICENSING & READINESS METADATA)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.ml_datasets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    dataset_identifier TEXT NOT NULL,
    dataset_version TEXT NOT NULL,
    source_name TEXT NOT NULL CHECK (char_length(trim(source_name)) >= 3),
    source_type TEXT NOT NULL CHECK (
        source_type IN (
            'institutional_outcomes',
            'licensed_public_dataset',
            'curated_authorized_dataset',
            'synthetic_test_fixture'
        )
    ),
    license_or_permission TEXT NOT NULL CHECK (char_length(trim(license_or_permission)) >= 3),
    provenance_notes TEXT,
    label_mapping JSONB NOT NULL DEFAULT '{}'::jsonb,
    total_records INTEGER NOT NULL DEFAULT 0 CHECK (total_records >= 0),
    valid_records INTEGER NOT NULL DEFAULT 0 CHECK (valid_records >= 0),
    class_distribution JSONB NOT NULL DEFAULT '{}'::jsonb,
    validation_status TEXT NOT NULL CHECK (
        validation_status IN ('ready', 'insufficient_training_data', 'validation_failed')
    ),
    validation_report JSONB NOT NULL DEFAULT '{}'::jsonb,
    is_synthetic_fixture BOOLEAN NOT NULL DEFAULT false,
    validated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_ml_dataset_identifier_version UNIQUE (dataset_identifier, dataset_version)
);

CREATE TRIGGER update_ml_datasets_updated_at
    BEFORE UPDATE ON public.ml_datasets
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_ml_datasets_status
    ON public.ml_datasets (validation_status, created_at DESC);

-- ==============================================================================
-- 2. ML TRAINING RUNS (IMMUTABLE AUDIT TRAIL OF TRAINING EXECUTIONS)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.ml_training_runs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    external_run_id TEXT NOT NULL UNIQUE,
    dataset_id UUID REFERENCES public.ml_datasets(id) ON DELETE RESTRICT,
    model_type TEXT NOT NULL DEFAULT 'decision_tree_classifier',
    feature_schema_version TEXT NOT NULL DEFAULT 'v1.0.0',
    hyperparameters JSONB NOT NULL DEFAULT '{}'::jsonb,
    status TEXT NOT NULL CHECK (
        status IN ('pending', 'running', 'completed', 'failed', 'rejected_insufficient_data')
    ),
    error_code TEXT,
    error_message TEXT,
    triggered_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_ml_training_runs_status
    ON public.ml_training_runs (status, started_at DESC);

-- ==============================================================================
-- 3. ML MODEL VERSIONS (VERSIONED REGISTRY WITH SINGLE-ACTIVE GUARD)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.ml_model_versions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_version TEXT NOT NULL UNIQUE,
    model_type TEXT NOT NULL DEFAULT 'decision_tree_classifier',
    training_run_id UUID REFERENCES public.ml_training_runs(id) ON DELETE RESTRICT,
    dataset_id UUID REFERENCES public.ml_datasets(id) ON DELETE RESTRICT,
    dataset_identifier TEXT NOT NULL,
    dataset_version TEXT NOT NULL,
    feature_schema_version TEXT NOT NULL DEFAULT 'v1.0.0',
    target_career_labels JSONB NOT NULL DEFAULT '[]'::jsonb,
    training_config JSONB NOT NULL DEFAULT '{}'::jsonb,
    preprocessing_policy JSONB NOT NULL DEFAULT '{}'::jsonb,
    artifact_location TEXT NOT NULL,
    readiness_status TEXT NOT NULL CHECK (
        readiness_status IN ('candidate', 'validated', 'rejected', 'retired')
    ),
    is_active BOOLEAN NOT NULL DEFAULT false,
    is_test_fixture_model BOOLEAN NOT NULL DEFAULT false,
    trained_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    activated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    activated_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_active_requires_validated CHECK (
        NOT is_active OR (readiness_status = 'validated' AND is_test_fixture_model = false)
    )
);

CREATE TRIGGER update_ml_model_versions_updated_at
    BEFORE UPDATE ON public.ml_model_versions
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- Enforce at most one active model version at any point in time
CREATE UNIQUE INDEX IF NOT EXISTS uq_ml_single_active_model
    ON public.ml_model_versions (is_active)
    WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_ml_model_versions_trained_at
    ON public.ml_model_versions (trained_at DESC);

-- ==============================================================================
-- 4. ML MODEL EVALUATIONS (METRICS, BASELINE COMPARISON & CONFUSION MATRIX)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.ml_model_evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    model_version_id UUID NOT NULL REFERENCES public.ml_model_versions(id) ON DELETE CASCADE,
    model_version TEXT NOT NULL UNIQUE,
    sample_count_total INTEGER NOT NULL CHECK (sample_count_total >= 0),
    sample_count_train INTEGER NOT NULL CHECK (sample_count_train >= 0),
    sample_count_test INTEGER NOT NULL CHECK (sample_count_test >= 0),
    split_strategy TEXT NOT NULL,
    accuracy NUMERIC(6,4) NOT NULL,
    macro_precision NUMERIC(6,4) NOT NULL,
    macro_recall NUMERIC(6,4) NOT NULL,
    macro_f1 NUMERIC(6,4) NOT NULL,
    weighted_f1 NUMERIC(6,4) NOT NULL,
    balanced_accuracy NUMERIC(6,4) NOT NULL,
    baseline_model_type TEXT NOT NULL DEFAULT 'DummyClassifier(most_frequent)',
    baseline_accuracy NUMERIC(6,4) NOT NULL,
    baseline_macro_f1 NUMERIC(6,4) NOT NULL,
    per_career_metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
    confusion_matrix JSONB NOT NULL DEFAULT '{}'::jsonb,
    cross_validation_summary JSONB NOT NULL DEFAULT '{}'::jsonb,
    evaluation_limitations JSONB NOT NULL DEFAULT '[]'::jsonb,
    readiness_passed BOOLEAN NOT NULL DEFAULT false,
    evaluated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ==============================================================================
-- 5. ROW LEVEL SECURITY (STRICT ADMIN / SERVICE-ROLE ISOLATION)
-- ==============================================================================

ALTER TABLE public.ml_datasets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ml_training_runs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ml_model_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ml_model_evaluations ENABLE ROW LEVEL SECURITY;

-- Block all direct browser/student reads & writes on private ML registry and dataset tables.
-- Backend Express server accesses these via service_role and exposes sanitized endpoints only.
DROP POLICY IF EXISTS "Block direct client access to ml_datasets" ON public.ml_datasets;
CREATE POLICY "Block direct client access to ml_datasets"
    ON public.ml_datasets FOR ALL TO authenticated, anon
    USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Block direct client access to ml_training_runs" ON public.ml_training_runs;
CREATE POLICY "Block direct client access to ml_training_runs"
    ON public.ml_training_runs FOR ALL TO authenticated, anon
    USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Block direct client access to ml_model_versions" ON public.ml_model_versions;
CREATE POLICY "Block direct client access to ml_model_versions"
    ON public.ml_model_versions FOR ALL TO authenticated, anon
    USING (false) WITH CHECK (false);

DROP POLICY IF EXISTS "Block direct client access to ml_model_evaluations" ON public.ml_model_evaluations;
CREATE POLICY "Block direct client access to ml_model_evaluations"
    ON public.ml_model_evaluations FOR ALL TO authenticated, anon
    USING (false) WITH CHECK (false);

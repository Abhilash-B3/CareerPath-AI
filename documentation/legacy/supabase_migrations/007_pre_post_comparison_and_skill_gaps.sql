-- ==============================================================================
-- CareerPath AI — Migration 007: Pre/Post Comparison & Skill-Gap Analysis
-- Phase 6: Assessment Pairing, Comparability, Career Profiles & Skill Requirements
-- Description: Adds explicit pre/post learning-cycle pairing metadata, verified
--              assessment_comparisons table, maintainable career_profiles and
--              career_skill_requirements tables (strictly bounded to the 6 skills),
--              RLS policies, and curated project reference baseline profiles.
-- ==============================================================================

-- ==============================================================================
-- 1. EXTEND ASSESSMENTS WITH EXPLICIT PRE/POST PAIRING METADATA
-- ==============================================================================

ALTER TABLE public.assessments
    ADD COLUMN IF NOT EXISTS learning_cycle_key TEXT,
    ADD COLUMN IF NOT EXISTS paired_pre_assessment_id UUID REFERENCES public.assessments(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_assessments_learning_cycle_key
    ON public.assessments (learning_cycle_key)
    WHERE learning_cycle_key IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_assessments_paired_pre
    ON public.assessments (paired_pre_assessment_id)
    WHERE paired_pre_assessment_id IS NOT NULL;

-- ==============================================================================
-- 2. VERIFIED PRE/POST ASSESSMENT COMPARISONS TABLE
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.assessment_comparisons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    pre_attempt_id UUID NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE RESTRICT,
    post_attempt_id UUID NOT NULL REFERENCES public.assessment_attempts(id) ON DELETE RESTRICT,
    learning_cycle_key TEXT,
    pre_percentage NUMERIC(5,2) NOT NULL,
    post_percentage NUMERIC(5,2) NOT NULL,
    improvement_percentage_points NUMERIC(6,2) NOT NULL,
    comparability_status TEXT NOT NULL CHECK (comparability_status IN ('equivalent', 'warning', 'ineligible')),
    comparability_warnings JSONB NOT NULL DEFAULT '[]'::jsonb,
    comparability_details JSONB NOT NULL DEFAULT '{}'::jsonb,
    skill_comparisons JSONB NOT NULL DEFAULT '[]'::jsonb,
    improved_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    unchanged_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    declined_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_student_pre_post_pair UNIQUE (student_id, pre_attempt_id, post_attempt_id),
    CONSTRAINT chk_distinct_pre_post_attempts CHECK (pre_attempt_id <> post_attempt_id)
);

CREATE TRIGGER update_assessment_comparisons_updated_at
    BEFORE UPDATE ON public.assessment_comparisons
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_assessment_comparisons_student
    ON public.assessment_comparisons (student_id, created_at DESC);

-- ==============================================================================
-- 3. CAREER PROFILES & CAREER SKILL REQUIREMENTS (6-SKILL BOUNDED)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.career_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    career_code TEXT NOT NULL UNIQUE,
    career_title TEXT NOT NULL CHECK (char_length(trim(career_title)) >= 2),
    career_description TEXT NOT NULL CHECK (char_length(trim(career_description)) >= 10),
    is_active BOOLEAN NOT NULL DEFAULT true,
    data_source TEXT NOT NULL DEFAULT 'Curated Project Reference Values (Educational Guidance Only)',
    provenance_notes TEXT,
    last_reviewed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_career_profiles_updated_at
    BEFORE UPDATE ON public.career_profiles
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE TABLE IF NOT EXISTS public.career_skill_requirements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    career_profile_id UUID NOT NULL REFERENCES public.career_profiles(id) ON DELETE CASCADE,
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    target_proficiency NUMERIC(5,2) NOT NULL CHECK (target_proficiency >= 0 AND target_proficiency <= 100),
    importance_weight NUMERIC(4,2) NOT NULL DEFAULT 1.00 CHECK (importance_weight > 0 AND importance_weight <= 5.00),
    importance_tier TEXT NOT NULL DEFAULT 'core' CHECK (importance_tier IN ('critical', 'core', 'supporting')),
    evidence_rationale TEXT,
    data_source TEXT NOT NULL DEFAULT 'Curated Project Reference Values (Educational Guidance Only)',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_career_skill_requirement UNIQUE (career_profile_id, skill_id)
);

CREATE TRIGGER update_career_skill_requirements_updated_at
    BEFORE UPDATE ON public.career_skill_requirements
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_career_skill_req_profile
    ON public.career_skill_requirements (career_profile_id);

CREATE INDEX IF NOT EXISTS idx_career_skill_req_skill
    ON public.career_skill_requirements (skill_id);

-- ==============================================================================
-- 4. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.assessment_comparisons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_skill_requirements ENABLE ROW LEVEL SECURITY;

-- Students can read ONLY their own comparison rows; direct client writes are blocked
DROP POLICY IF EXISTS "Students can view own assessment comparisons" ON public.assessment_comparisons;
CREATE POLICY "Students can view own assessment comparisons"
    ON public.assessment_comparisons
    FOR SELECT
    TO authenticated
    USING (auth.uid() = student_id);

-- Authenticated users can read active career profiles and skill requirements;
-- direct client writes are blocked (only service_role admin endpoints may mutate)
DROP POLICY IF EXISTS "Authenticated users can view active career profiles" ON public.career_profiles;
CREATE POLICY "Authenticated users can view active career profiles"
    ON public.career_profiles
    FOR SELECT
    TO authenticated
    USING (is_active = true);

DROP POLICY IF EXISTS "Authenticated users can view career skill requirements" ON public.career_skill_requirements;
CREATE POLICY "Authenticated users can view career skill requirements"
    ON public.career_skill_requirements
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.career_profiles cp
            WHERE cp.id = career_profile_id AND cp.is_active = true
        )
    );

-- ==============================================================================
-- 5. SEED CURATED PROJECT REFERENCE CAREER PROFILES (EDITABLE BY ADMINS)
-- ==============================================================================
-- NOTE: These thresholds are explicitly labeled as curated project reference values
--       for educational guidance only — NOT claims of industry-validated hiring standards.

INSERT INTO public.career_profiles (
    career_code,
    career_title,
    career_description,
    is_active,
    data_source,
    provenance_notes,
    last_reviewed_at
)
VALUES
    (
        'CAREER_BACKEND',
        'Backend Systems Engineer',
        'Designs server-side APIs, relational schemas, concurrency-safe services, and efficient data processing pipelines.',
        true,
        'Curated Project Reference Values (Educational Guidance Only)',
        'Initial academic reference profile emphasizing Python, OOPs, Algorithms, and SQL. Editable by institutional admins.',
        NOW()
    ),
    (
        'CAREER_FULLSTACK',
        'Full-Stack Web Engineer',
        'Builds end-to-end web applications combining browser architecture, RESTful services, state management, and relational storage.',
        true,
        'Curated Project Reference Values (Educational Guidance Only)',
        'Initial academic reference profile emphasizing Web Development, SQL, OOPs, and Data Structures. Editable by institutional admins.',
        NOW()
    ),
    (
        'CAREER_DATA_ENG',
        'Data & Analytics Engineer',
        'Constructs analytical SQL queries, Python ETL pipelines, and efficient data structures for scalable reporting.',
        true,
        'Curated Project Reference Values (Educational Guidance Only)',
        'Initial academic reference profile emphasizing SQL, Python, Data Structures, and Algorithms. Editable by institutional admins.',
        NOW()
    ),
    (
        'CAREER_CORE_SWE',
        'Software Engineer — Core CS & Algorithms',
        'Focuses on foundational computer science problem solving, modular object-oriented software design, and asymptotic optimization.',
        true,
        'Curated Project Reference Values (Educational Guidance Only)',
        'Initial academic reference profile emphasizing Data Structures, Algorithms, OOPs, and Python. Editable by institutional admins.',
        NOW()
    )
ON CONFLICT (career_code) DO NOTHING;

-- Populate 6-skill curated reference requirements for each seeded career profile (idempotent)
DO $$
DECLARE
    v_py UUID;
    v_oop UUID;
    v_dsa UUID;
    v_algo UUID;
    v_sql UUID;
    v_web UUID;
    v_c_backend UUID;
    v_c_fullstack UUID;
    v_c_data UUID;
    v_c_swe UUID;
BEGIN
    SELECT id INTO v_py FROM public.skills WHERE skill_code = 'SKILL_01';
    SELECT id INTO v_oop FROM public.skills WHERE skill_code = 'SKILL_02';
    SELECT id INTO v_dsa FROM public.skills WHERE skill_code = 'SKILL_03';
    SELECT id INTO v_algo FROM public.skills WHERE skill_code = 'SKILL_04';
    SELECT id INTO v_sql FROM public.skills WHERE skill_code = 'SKILL_05';
    SELECT id INTO v_web FROM public.skills WHERE skill_code = 'SKILL_06';

    SELECT id INTO v_c_backend FROM public.career_profiles WHERE career_code = 'CAREER_BACKEND';
    SELECT id INTO v_c_fullstack FROM public.career_profiles WHERE career_code = 'CAREER_FULLSTACK';
    SELECT id INTO v_c_data FROM public.career_profiles WHERE career_code = 'CAREER_DATA_ENG';
    SELECT id INTO v_c_swe FROM public.career_profiles WHERE career_code = 'CAREER_CORE_SWE';

    -- Backend Systems Engineer
    IF v_c_backend IS NOT NULL THEN
        INSERT INTO public.career_skill_requirements (career_profile_id, skill_id, target_proficiency, importance_weight, importance_tier, evidence_rationale, data_source)
        VALUES
            (v_c_backend, v_py,   75.00, 1.40, 'critical', 'Server-side scripting, concurrency, and service logic.', 'Curated Project Reference Values'),
            (v_c_backend, v_oop,  75.00, 1.30, 'critical', 'Maintainable service abstractions and modular design patterns.', 'Curated Project Reference Values'),
            (v_c_backend, v_dsa,  70.00, 1.20, 'core',     'In-memory caching, queues, trees, and hash lookups.', 'Curated Project Reference Values'),
            (v_c_backend, v_algo, 70.00, 1.15, 'core',     'Latency-aware complexity and graph/search reasoning.', 'Curated Project Reference Values'),
            (v_c_backend, v_sql,  80.00, 1.50, 'critical', 'Schema design, transactions, joins, and query tuning.', 'Curated Project Reference Values'),
            (v_c_backend, v_web,  65.00, 1.00, 'supporting', 'HTTP/REST contracts, auth headers, and API security.', 'Curated Project Reference Values')
        ON CONFLICT (career_profile_id, skill_id) DO NOTHING;
    END IF;

    -- Full-Stack Web Engineer
    IF v_c_fullstack IS NOT NULL THEN
        INSERT INTO public.career_skill_requirements (career_profile_id, skill_id, target_proficiency, importance_weight, importance_tier, evidence_rationale, data_source)
        VALUES
            (v_c_fullstack, v_py,   65.00, 1.00, 'core',       'Backend service scripting and API integration.', 'Curated Project Reference Values'),
            (v_c_fullstack, v_oop,  70.00, 1.15, 'core',       'Component/domain modeling and reusable architecture.', 'Curated Project Reference Values'),
            (v_c_fullstack, v_dsa,  65.00, 1.05, 'core',       'Client/server state structures and tree/map operations.', 'Curated Project Reference Values'),
            (v_c_fullstack, v_algo, 60.00, 0.95, 'supporting', 'Core problem solving and search/sort efficiency.', 'Curated Project Reference Values'),
            (v_c_fullstack, v_sql,  75.00, 1.30, 'critical',   'Application persistence, relational modeling, and queries.', 'Curated Project Reference Values'),
            (v_c_fullstack, v_web,  85.00, 1.55, 'critical',   'DOM lifecycle, async JS, REST, state management, and web security.', 'Curated Project Reference Values')
        ON CONFLICT (career_profile_id, skill_id) DO NOTHING;
    END IF;

    -- Data & Analytics Engineer
    IF v_c_data IS NOT NULL THEN
        INSERT INTO public.career_skill_requirements (career_profile_id, skill_id, target_proficiency, importance_weight, importance_tier, evidence_rationale, data_source)
        VALUES
            (v_c_data, v_py,   80.00, 1.45, 'critical',   'Data transformation scripts, iterators, and automation.', 'Curated Project Reference Values'),
            (v_c_data, v_oop,  60.00, 0.90, 'supporting', 'Reusable pipeline interfaces and encapsulation.', 'Curated Project Reference Values'),
            (v_c_data, v_dsa,  70.00, 1.20, 'core',       'Efficient batch aggregation structures and hashing.', 'Curated Project Reference Values'),
            (v_c_data, v_algo, 70.00, 1.15, 'core',       'Complexity awareness for large-scale data processing.', 'Curated Project Reference Values'),
            (v_c_data, v_sql,  85.00, 1.60, 'critical',   'Window functions, CTEs, joins, aggregation, and indexing.', 'Curated Project Reference Values'),
            (v_c_data, v_web,  55.00, 0.80, 'supporting', 'Basic API ingestion and HTTP payload conventions.', 'Curated Project Reference Values')
        ON CONFLICT (career_profile_id, skill_id) DO NOTHING;
    END IF;

    -- Software Engineer — Core CS & Algorithms
    IF v_c_swe IS NOT NULL THEN
        INSERT INTO public.career_skill_requirements (career_profile_id, skill_id, target_proficiency, importance_weight, importance_tier, evidence_rationale, data_source)
        VALUES
            (v_c_swe, v_py,   75.00, 1.25, 'core',       'Clean algorithmic implementation and memory semantics.', 'Curated Project Reference Values'),
            (v_c_swe, v_oop,  80.00, 1.40, 'critical',   'SOLID principles, polymorphism, and design patterns.', 'Curated Project Reference Values'),
            (v_c_swe, v_dsa,  85.00, 1.55, 'critical',   'Trees, graphs, heaps, stacks, queues, and hash tables.', 'Curated Project Reference Values'),
            (v_c_swe, v_algo, 85.00, 1.55, 'critical',   'Dynamic programming, greedy, recursion, and Big-O bounds.', 'Curated Project Reference Values'),
            (v_c_swe, v_sql,  65.00, 1.00, 'core',       'Relational modeling and standard query composition.', 'Curated Project Reference Values'),
            (v_c_swe, v_web,  60.00, 0.90, 'supporting', 'Foundational HTTP/REST and client-server concepts.', 'Curated Project Reference Values')
        ON CONFLICT (career_profile_id, skill_id) DO NOTHING;
    END IF;
END $$;

-- ==============================================================================
-- CareerPath AI — Migration 008: Algorithm Learning Module (Phase 7)
-- Description:
--   1. Adds structured learning categories, topics, prerequisites, 13-section
--      lessons, practice exercises, separated answer keys, review audit logs,
--      and private student topic progress / exercise attempt tables.
--   2. Strictly enforces that learning topics belong ONLY to the existing
--      'Data Structures' (SKILL_03) or 'Algorithms' (SKILL_04) skills — never
--      adding a 7th assessment skill or unapproved subjects.
--   3. Enables Row Level Security (RLS) across all new tables so answer keys
--      cannot leak before submission and students can access ONLY their own progress.
--   4. Seeds curated, technically accurate undergraduate Data Structures &
--      Algorithms curriculum topics and exercises (zero fake student progress).
-- ==============================================================================

-- ==============================================================================
-- 1. LEARNING CATEGORIES (BOUNDED TO DATA STRUCTURES & ALGORITHMS SKILLS)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.learning_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_code TEXT NOT NULL UNIQUE CHECK (category_code IN ('DATA_STRUCTURES', 'ALGORITHMS')),
    name TEXT NOT NULL UNIQUE CHECK (name IN ('Data Structures', 'Algorithms')),
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    description TEXT NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 1,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_learning_categories_updated_at
    BEFORE UPDATE ON public.learning_categories
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==============================================================================
-- 2. LEARNING TOPICS & PREREQUISITES
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.learning_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES public.learning_categories(id) ON DELETE RESTRICT,
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 2),
    short_description TEXT NOT NULL CHECK (char_length(trim(short_description)) >= 10),
    difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
    estimated_minutes INTEGER NOT NULL DEFAULT 25 CHECK (estimated_minutes >= 5 AND estimated_minutes <= 240),
    display_order INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'published', 'archived')),
    required_exercises_count INTEGER NOT NULL DEFAULT 2 CHECK (required_exercises_count >= 0 AND required_exercises_count <= 20),
    source_attribution TEXT NOT NULL DEFAULT 'CareerPath AI Institutional Curriculum',
    license_notes TEXT DEFAULT 'Original educational curriculum authored for CareerPath AI',
    ai_assisted BOOLEAN NOT NULL DEFAULT false,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_learning_topics_updated_at
    BEFORE UPDATE ON public.learning_topics
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_learning_topics_category ON public.learning_topics (category_id, display_order);
CREATE INDEX IF NOT EXISTS idx_learning_topics_status ON public.learning_topics (status) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_learning_topics_skill ON public.learning_topics (skill_id);

-- Database safeguard: enforce that every learning topic maps ONLY to Data Structures (SKILL_03)
-- or Algorithms (SKILL_04) and matches its category's skill_id.
CREATE OR REPLACE FUNCTION public.enforce_learning_topic_skill_boundary()
RETURNS TRIGGER AS $$
DECLARE
    v_cat_skill_id UUID;
    v_skill_code TEXT;
BEGIN
    SELECT skill_id INTO v_cat_skill_id
    FROM public.learning_categories
    WHERE id = NEW.category_id;

    IF v_cat_skill_id IS NULL THEN
        RAISE EXCEPTION 'Invalid learning category ID.';
    END IF;

    SELECT skill_code INTO v_skill_code
    FROM public.skills
    WHERE id = NEW.skill_id;

    IF v_skill_code NOT IN ('SKILL_03', 'SKILL_04') THEN
        RAISE EXCEPTION 'Algorithm Learning topics may belong ONLY to Data Structures (SKILL_03) or Algorithms (SKILL_04). Received skill_code=%', v_skill_code;
    END IF;

    IF NEW.skill_id <> v_cat_skill_id THEN
        RAISE EXCEPTION 'Learning topic skill_id must match its learning category skill_id.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_learning_topic_skill_boundary ON public.learning_topics;
CREATE TRIGGER trg_enforce_learning_topic_skill_boundary
    BEFORE INSERT OR UPDATE ON public.learning_topics
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_learning_topic_skill_boundary();

CREATE TABLE IF NOT EXISTS public.learning_topic_prerequisites (
    topic_id UUID NOT NULL REFERENCES public.learning_topics(id) ON DELETE CASCADE,
    prerequisite_topic_id UUID NOT NULL REFERENCES public.learning_topics(id) ON DELETE CASCADE,
    relationship_type TEXT NOT NULL DEFAULT 'prerequisite' CHECK (relationship_type IN ('prerequisite', 'related')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (topic_id, prerequisite_topic_id),
    CONSTRAINT chk_topic_not_self_prereq CHECK (topic_id <> prerequisite_topic_id)
);

-- ==============================================================================
-- 3. STRUCTURED LESSONS (ALL 13 PEDAGOGICAL SECTIONS)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.learning_lessons (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    topic_id UUID NOT NULL UNIQUE REFERENCES public.learning_topics(id) ON DELETE CASCADE,
    introduction TEXT NOT NULL CHECK (char_length(trim(introduction)) >= 10),
    learning_objectives JSONB NOT NULL DEFAULT '[]'::jsonb,
    concept_explanation TEXT NOT NULL CHECK (char_length(trim(concept_explanation)) >= 10),
    how_it_works TEXT NOT NULL CHECK (char_length(trim(how_it_works)) >= 10),
    step_by_step_explanation JSONB NOT NULL DEFAULT '[]'::jsonb,
    pseudocode TEXT NOT NULL,
    python_implementation TEXT NOT NULL,
    worked_example JSONB NOT NULL DEFAULT '{}'::jsonb,
    time_complexity JSONB NOT NULL DEFAULT '{}'::jsonb,
    space_complexity JSONB NOT NULL DEFAULT '{}'::jsonb,
    common_mistakes JSONB NOT NULL DEFAULT '[]'::jsonb,
    important_observations JSONB NOT NULL DEFAULT '[]'::jsonb,
    source_provenance TEXT NOT NULL DEFAULT 'CareerPath AI Institutional Curriculum',
    updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_learning_lessons_updated_at
    BEFORE UPDATE ON public.learning_lessons
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==============================================================================
-- 4. PRACTICE EXERCISES, OPTIONS & ISOLATED ANSWER KEYS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.learning_exercises (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    topic_id UUID NOT NULL REFERENCES public.learning_topics(id) ON DELETE CASCADE,
    skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE RESTRICT,
    exercise_type TEXT NOT NULL CHECK (exercise_type IN ('multiple_choice', 'output_prediction', 'code_reading', 'problem_solving')),
    title TEXT NOT NULL CHECK (char_length(trim(title)) >= 3),
    question_statement TEXT NOT NULL CHECK (char_length(trim(question_statement)) >= 5),
    code_snippet TEXT,
    input_format TEXT,
    sample_cases JSONB NOT NULL DEFAULT '[]'::jsonb,
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    evaluation_mode TEXT NOT NULL CHECK (evaluation_mode IN ('objective_key', 'manual_practice')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'published', 'archived')),
    display_order INTEGER NOT NULL DEFAULT 1,
    source_provenance TEXT NOT NULL DEFAULT 'CareerPath AI Institutional Curriculum',
    ai_assisted BOOLEAN NOT NULL DEFAULT false,
    created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_learning_exercises_updated_at
    BEFORE UPDATE ON public.learning_exercises
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_learning_exercises_topic_status
    ON public.learning_exercises (topic_id, status, display_order);

-- Safeguard: learning exercise skill_id must match parent topic skill_id (SKILL_03 or SKILL_04)
CREATE OR REPLACE FUNCTION public.enforce_learning_exercise_skill()
RETURNS TRIGGER AS $$
DECLARE
    v_topic_skill_id UUID;
BEGIN
    SELECT skill_id INTO v_topic_skill_id
    FROM public.learning_topics
    WHERE id = NEW.topic_id;

    IF v_topic_skill_id IS NULL THEN
        RAISE EXCEPTION 'Parent learning topic not found.';
    END IF;

    IF NEW.skill_id <> v_topic_skill_id THEN
        RAISE EXCEPTION 'Learning exercise skill_id must match its topic skill_id.';
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_enforce_learning_exercise_skill ON public.learning_exercises;
CREATE TRIGGER trg_enforce_learning_exercise_skill
    BEFORE INSERT OR UPDATE ON public.learning_exercises
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_learning_exercise_skill();

CREATE TABLE IF NOT EXISTS public.learning_exercise_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exercise_id UUID NOT NULL REFERENCES public.learning_exercises(id) ON DELETE CASCADE,
    option_label TEXT NOT NULL CHECK (option_label IN ('A', 'B', 'C', 'D')),
    option_text TEXT NOT NULL CHECK (char_length(trim(option_text)) > 0),
    is_correct BOOLEAN NOT NULL DEFAULT false,
    display_order INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_learning_exercise_option_label UNIQUE (exercise_id, option_label)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_correct_learning_option
    ON public.learning_exercise_options (exercise_id)
    WHERE is_correct = true;

-- Isolated answer keys & explanations (blocked from direct client queries via RLS)
CREATE TABLE IF NOT EXISTS public.learning_exercise_keys (
    exercise_id UUID PRIMARY KEY REFERENCES public.learning_exercises(id) ON DELETE CASCADE,
    expected_answer_text TEXT,
    case_sensitive BOOLEAN NOT NULL DEFAULT false,
    reference_solution_python TEXT,
    explanation TEXT NOT NULL CHECK (char_length(trim(explanation)) >= 5),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER update_learning_exercise_keys_updated_at
    BEFORE UPDATE ON public.learning_exercise_keys
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

-- ==============================================================================
-- 5. CONTENT LIFECYCLE AUDIT LOG
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.learning_content_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    entity_type TEXT NOT NULL CHECK (entity_type IN ('topic', 'exercise')),
    entity_id UUID NOT NULL,
    reviewer_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK (action IN ('submitted_for_review', 'published', 'unpublished', 'archived', 'rejected', 'edited')),
    comments TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_learning_content_reviews_entity
    ON public.learning_content_reviews (entity_type, entity_id, created_at DESC);

-- ==============================================================================
-- 6. PRIVATE STUDENT PROGRESS & SNAPSHOT-PRESERVING ATTEMPTS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS public.student_topic_progress (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    topic_id UUID NOT NULL REFERENCES public.learning_topics(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
    lesson_read BOOLEAN NOT NULL DEFAULT false,
    lesson_read_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_accessed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    exercises_attempted_count INTEGER NOT NULL DEFAULT 0 CHECK (exercises_attempted_count >= 0),
    exercises_correct_count INTEGER NOT NULL DEFAULT 0 CHECK (exercises_correct_count >= 0),
    exercises_completed_count INTEGER NOT NULL DEFAULT 0 CHECK (exercises_completed_count >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_student_topic_progress UNIQUE (student_id, topic_id)
);

CREATE TRIGGER update_student_topic_progress_updated_at
    BEFORE UPDATE ON public.student_topic_progress
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_student_topic_progress_student
    ON public.student_topic_progress (student_id, last_accessed_at DESC);

CREATE TABLE IF NOT EXISTS public.student_exercise_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    student_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    topic_id UUID NOT NULL REFERENCES public.learning_topics(id) ON DELETE RESTRICT,
    exercise_id UUID NOT NULL REFERENCES public.learning_exercises(id) ON DELETE RESTRICT,
    exercise_snapshot JSONB NOT NULL,
    submitted_option_id UUID,
    submitted_answer_text TEXT,
    evaluation_mode TEXT NOT NULL CHECK (evaluation_mode IN ('objective_key', 'manual_practice')),
    is_correct BOOLEAN,
    is_completed BOOLEAN NOT NULL DEFAULT true,
    feedback_explanation TEXT NOT NULL,
    attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_student_exercise_attempts_student_topic
    ON public.student_exercise_attempts (student_id, topic_id, attempted_at DESC);

CREATE INDEX IF NOT EXISTS idx_student_exercise_attempts_exercise
    ON public.student_exercise_attempts (student_id, exercise_id, attempted_at DESC);

-- ==============================================================================
-- 7. ROW LEVEL SECURITY (RLS) POLICIES
-- ==============================================================================

ALTER TABLE public.learning_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_topic_prerequisites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_lessons ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_exercises ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_exercise_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_exercise_keys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.learning_content_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_topic_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_exercise_attempts ENABLE ROW LEVEL SECURITY;

-- Public/Authenticated read ONLY for active categories & published curriculum (lessons & metadata)
DROP POLICY IF EXISTS "Authenticated users read active learning categories" ON public.learning_categories;
CREATE POLICY "Authenticated users read active learning categories"
    ON public.learning_categories FOR SELECT TO authenticated
    USING (is_active = true);

DROP POLICY IF EXISTS "Authenticated users read published learning topics" ON public.learning_topics;
CREATE POLICY "Authenticated users read published learning topics"
    ON public.learning_topics FOR SELECT TO authenticated
    USING (status = 'published');

DROP POLICY IF EXISTS "Authenticated users read published topic prerequisites" ON public.learning_topic_prerequisites;
CREATE POLICY "Authenticated users read published topic prerequisites"
    ON public.learning_topic_prerequisites FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.learning_topics t
            WHERE t.id = topic_id AND t.status = 'published'
        )
    );

DROP POLICY IF EXISTS "Authenticated users read lessons of published topics" ON public.learning_lessons;
CREATE POLICY "Authenticated users read lessons of published topics"
    ON public.learning_lessons FOR SELECT TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.learning_topics t
            WHERE t.id = topic_id AND t.status = 'published'
        )
    );

DROP POLICY IF EXISTS "Authenticated users read published exercises" ON public.learning_exercises;
CREATE POLICY "Authenticated users read published exercises"
    ON public.learning_exercises FOR SELECT TO authenticated
    USING (
        status = 'published'
        AND EXISTS (
            SELECT 1 FROM public.learning_topics t
            WHERE t.id = topic_id AND t.status = 'published'
        )
    );

-- Block direct client access to options (contains is_correct), isolated keys, and review logs
DROP POLICY IF EXISTS "Block direct reads to learning exercise options" ON public.learning_exercise_options;
CREATE POLICY "Block direct reads to learning exercise options"
    ON public.learning_exercise_options FOR ALL
    USING (false);

DROP POLICY IF EXISTS "Block direct reads to learning exercise keys" ON public.learning_exercise_keys;
CREATE POLICY "Block direct reads to learning exercise keys"
    ON public.learning_exercise_keys FOR ALL
    USING (false);

DROP POLICY IF EXISTS "Block direct reads to learning content reviews" ON public.learning_content_reviews;
CREATE POLICY "Block direct reads to learning content reviews"
    ON public.learning_content_reviews FOR ALL
    USING (false);

-- Private student progress & exercise attempts: strictly owned by auth.uid() = student_id
DROP POLICY IF EXISTS "Students view own topic progress" ON public.student_topic_progress;
CREATE POLICY "Students view own topic progress"
    ON public.student_topic_progress FOR SELECT TO authenticated
    USING (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students insert own topic progress" ON public.student_topic_progress;
CREATE POLICY "Students insert own topic progress"
    ON public.student_topic_progress FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students update own topic progress" ON public.student_topic_progress;
CREATE POLICY "Students update own topic progress"
    ON public.student_topic_progress FOR UPDATE TO authenticated
    USING (auth.uid() = student_id)
    WITH CHECK (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students view own exercise attempts" ON public.student_exercise_attempts;
CREATE POLICY "Students view own exercise attempts"
    ON public.student_exercise_attempts FOR SELECT TO authenticated
    USING (auth.uid() = student_id);

DROP POLICY IF EXISTS "Students insert own exercise attempts" ON public.student_exercise_attempts;
CREATE POLICY "Students insert own exercise attempts"
    ON public.student_exercise_attempts FOR INSERT TO authenticated
    WITH CHECK (auth.uid() = student_id);

-- ==============================================================================
-- 8. SEED TWO AUTHORIZED LEARNING CATEGORIES (DATA STRUCTURES & ALGORITHMS)
-- ==============================================================================

DO $$
DECLARE
    v_dsa_skill UUID;
    v_algo_skill UUID;
BEGIN
    SELECT id INTO v_dsa_skill FROM public.skills WHERE skill_code = 'SKILL_03';
    SELECT id INTO v_algo_skill FROM public.skills WHERE skill_code = 'SKILL_04';

    IF v_dsa_skill IS NOT NULL THEN
        INSERT INTO public.learning_categories (category_code, name, skill_id, description, display_order)
        VALUES (
            'DATA_STRUCTURES',
            'Data Structures',
            v_dsa_skill,
            'Foundational memory layouts, linear and hierarchical containers, hashing, and graph representations.',
            1
        )
        ON CONFLICT (category_code) DO UPDATE SET
            name = EXCLUDED.name,
            skill_id = EXCLUDED.skill_id,
            description = EXCLUDED.description;
    END IF;

    IF v_algo_skill IS NOT NULL THEN
        INSERT INTO public.learning_categories (category_code, name, skill_id, description, display_order)
        VALUES (
            'ALGORITHMS',
            'Algorithms',
            v_algo_skill,
            'Systematic problem-solving paradigms, asymptotic analysis, searching, sorting, traversal, and optimization.',
            2
        )
        ON CONFLICT (category_code) DO UPDATE SET
            name = EXCLUDED.name,
            skill_id = EXCLUDED.skill_id,
            description = EXCLUDED.description;
    END IF;
END $$;

-- ==============================================================================
-- 9. SEED CURATED PUBLISHED TOPICS, 13-PART LESSONS & PRACTICE EXERCISES
--    (Zero student progress or student activity rows seeded!)
-- ==============================================================================

CREATE OR REPLACE FUNCTION pg_temp.seed_learning_topic(
    p_cat_code TEXT,
    p_slug TEXT,
    p_title TEXT,
    p_short_desc TEXT,
    p_difficulty TEXT,
    p_minutes INTEGER,
    p_order INTEGER,
    p_req_ex INTEGER,
    p_intro TEXT,
    p_objectives JSONB,
    p_concept TEXT,
    p_how TEXT,
    p_steps JSONB,
    p_pseudo TEXT,
    p_python TEXT,
    p_example JSONB,
    p_time JSONB,
    p_space JSONB,
    p_mistakes JSONB,
    p_observations JSONB
) RETURNS UUID AS $$
DECLARE
    v_cat_id UUID;
    v_skill_id UUID;
    v_topic_id UUID;
BEGIN
    SELECT id, skill_id INTO v_cat_id, v_skill_id
    FROM public.learning_categories
    WHERE category_code = p_cat_code;

    INSERT INTO public.learning_topics (
        category_id, skill_id, slug, title, short_description,
        difficulty, estimated_minutes, display_order, status,
        required_exercises_count, published_at
    )
    VALUES (
        v_cat_id, v_skill_id, p_slug, p_title, p_short_desc,
        p_difficulty, p_minutes, p_order, 'published',
        p_req_ex, NOW()
    )
    ON CONFLICT (slug) DO UPDATE SET
        title = EXCLUDED.title,
        short_description = EXCLUDED.short_description,
        difficulty = EXCLUDED.difficulty,
        estimated_minutes = EXCLUDED.estimated_minutes,
        display_order = EXCLUDED.display_order,
        required_exercises_count = EXCLUDED.required_exercises_count
    RETURNING id INTO v_topic_id;

    INSERT INTO public.learning_lessons (
        topic_id, introduction, learning_objectives, concept_explanation,
        how_it_works, step_by_step_explanation, pseudocode, python_implementation,
        worked_example, time_complexity, space_complexity, common_mistakes, important_observations
    )
    VALUES (
        v_topic_id, p_intro, p_objectives, p_concept,
        p_how, p_steps, p_pseudo, p_python,
        p_example, p_time, p_space, p_mistakes, p_observations
    )
    ON CONFLICT (topic_id) DO UPDATE SET
        introduction = EXCLUDED.introduction,
        learning_objectives = EXCLUDED.learning_objectives,
        concept_explanation = EXCLUDED.concept_explanation,
        how_it_works = EXCLUDED.how_it_works,
        step_by_step_explanation = EXCLUDED.step_by_step_explanation,
        pseudocode = EXCLUDED.pseudocode,
        python_implementation = EXCLUDED.python_implementation,
        worked_example = EXCLUDED.worked_example,
        time_complexity = EXCLUDED.time_complexity,
        space_complexity = EXCLUDED.space_complexity,
        common_mistakes = EXCLUDED.common_mistakes,
        important_observations = EXCLUDED.important_observations;

    RETURN v_topic_id;
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION pg_temp.seed_mcq_exercise(
    p_topic_id UUID,
    p_type TEXT,
    p_title TEXT,
    p_statement TEXT,
    p_code TEXT,
    p_diff TEXT,
    p_order INTEGER,
    p_opt_a TEXT,
    p_opt_b TEXT,
    p_opt_c TEXT,
    p_opt_d TEXT,
    p_correct TEXT,
    p_explanation TEXT
) RETURNS VOID AS $$
DECLARE
    v_skill_id UUID;
    v_ex_id UUID;
BEGIN
    SELECT skill_id INTO v_skill_id FROM public.learning_topics WHERE id = p_topic_id;
    IF EXISTS (SELECT 1 FROM public.learning_exercises WHERE topic_id = p_topic_id AND title = p_title) THEN
        RETURN;
    END IF;

    INSERT INTO public.learning_exercises (
        topic_id, skill_id, exercise_type, title, question_statement, code_snippet,
        difficulty, evaluation_mode, status, display_order
    )
    VALUES (
        p_topic_id, v_skill_id, p_type, p_title, p_statement, p_code,
        p_diff, 'objective_key', 'published', p_order
    )
    RETURNING id INTO v_ex_id;

    INSERT INTO public.learning_exercise_options (exercise_id, option_label, option_text, is_correct, display_order)
    VALUES
        (v_ex_id, 'A', p_opt_a, p_correct = 'A', 1),
        (v_ex_id, 'B', p_opt_b, p_correct = 'B', 2),
        (v_ex_id, 'C', p_opt_c, p_correct = 'C', 3),
        (v_ex_id, 'D', p_opt_d, p_correct = 'D', 4);

    INSERT INTO public.learning_exercise_keys (exercise_id, explanation)
    VALUES (v_ex_id, p_explanation);
END;
$$ LANGUAGE plpgsql;

CREATE OR REPLACE FUNCTION pg_temp.seed_manual_exercise(
    p_topic_id UUID,
    p_title TEXT,
    p_statement TEXT,
    p_input_format TEXT,
    p_sample_cases JSONB,
    p_diff TEXT,
    p_order INTEGER,
    p_ref_python TEXT,
    p_explanation TEXT
) RETURNS VOID AS $$
DECLARE
    v_skill_id UUID;
    v_ex_id UUID;
BEGIN
    SELECT skill_id INTO v_skill_id FROM public.learning_topics WHERE id = p_topic_id;
    IF EXISTS (SELECT 1 FROM public.learning_exercises WHERE topic_id = p_topic_id AND title = p_title) THEN
        RETURN;
    END IF;

    INSERT INTO public.learning_exercises (
        topic_id, skill_id, exercise_type, title, question_statement, input_format,
        sample_cases, difficulty, evaluation_mode, status, display_order
    )
    VALUES (
        p_topic_id, v_skill_id, 'problem_solving', p_title, p_statement, p_input_format,
        p_sample_cases, p_diff, 'manual_practice', 'published', p_order
    )
    RETURNING id INTO v_ex_id;

    INSERT INTO public.learning_exercise_keys (exercise_id, reference_solution_python, explanation)
    VALUES (v_ex_id, p_ref_python, p_explanation);
END;
$$ LANGUAGE plpgsql;

DO $$
DECLARE
    t_arrays UUID;
    t_strings UUID;
    t_linked UUID;
    t_stacks UUID;
    t_queues UUID;
    t_hash UUID;
    t_trees UUID;
    t_bst UUID;
    t_heaps UUID;
    t_graphs UUID;
    t_searching UUID;
    t_sorting UUID;
    t_recursion UUID;
    t_two_ptr UUID;
    t_sliding UUID;
    t_dnc UUID;
    t_greedy UUID;
    t_backtrack UUID;
    t_tree_trav UUID;
    t_graph_trav UUID;
    t_dp UUID;
BEGIN
    -- =========================================================================
    -- DATA STRUCTURES TOPICS (10 Core Topics)
    -- =========================================================================
    t_arrays := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-arrays', 'Arrays & Dynamic Arrays',
        'Contiguous indexed memory blocks, amortized dynamic resizing, prefix sums, and in-place element transformations.',
        'beginner', 25, 1, 2,
        'Arrays store elements in contiguous memory locations indexed from 0, enabling constant-time O(1) random access via pointer offset arithmetic.',
        '["Compute memory offset and explain O(1) random access", "Contrast fixed arrays with Python dynamic lists and amortized O(1) append", "Identify O(N) cost of middle insertions and deletions", "Apply prefix sum arrays for O(1) range queries"]'::jsonb,
        'Because element i sits at base_address + i * element_size, reading or overwriting arr[i] performs a single address calculation regardless of array length. Python list stores contiguous object references and doubles/scales capacity geometrically when full.',
        'Dynamic arrays allocate a buffer with capacity >= length. Appending writes at index length while spare capacity remains; when full, a larger buffer is allocated, existing references are copied, and the old buffer is freed.',
        '[{"step_number":1,"title":"Allocate Contiguous Buffer","detail":"Reserve capacity C elements sequentially in memory."},{"step_number":2,"title":"Direct Index Access","detail":"Compute address = base + index * stride for O(1) reads/writes."},{"step_number":3,"title":"Resize on Overflow","detail":"Allocate ~1.5x–2x larger block and copy N items in O(N) time, yielding amortized O(1) per append."},{"step_number":4,"title":"Shift on Middle Edit","detail":"Inserting or deleting at index k shifts N-k elements to preserve contiguity."}]'::jsonb,
        E'FUNCTION prefix_sums(arr):\n  prefix <- array of size length(arr) + 1 filled with 0\n  FOR i FROM 0 TO length(arr) - 1:\n    prefix[i + 1] <- prefix[i] + arr[i]\n  RETURN prefix\n\nFUNCTION range_sum(prefix, left, right):\n  RETURN prefix[right + 1] - prefix[left]',
        E'def build_prefix_sums(nums: list[int]) -> list[int]:\n    prefix = [0] * (len(nums) + 1)\n    for i, val in enumerate(nums):\n        prefix[i + 1] = prefix[i] + val\n    return prefix\n\ndef range_sum(prefix: list[int], left: int, right: int) -> int:\n    return prefix[right + 1] - prefix[left]\n\narr = [3, 1, 4, 1, 5]\nprefix = build_prefix_sums(arr)\nprint(range_sum(prefix, 1, 3))  # 1 + 4 + 1 = 6',
        '{"title":"Range Sum Query with Prefix Sums","input":"nums = [3, 1, 4, 1, 5], query (left=1, right=3)","expected_output":"6","walkthrough":"prefix = [0, 3, 4, 8, 9, 14]. Sum of indices 1..3 is prefix[4] - prefix[1] = 9 - 3 = 6."}'::jsonb,
        '{"best":"O(1) access/append","average":"O(1) access & amortized O(1) append; O(N) insert/delete at arbitrary index","worst":"O(N) single append when resizing buffer or inserting at index 0","notes":"Prefix-sum precomputation takes O(N) build time and O(1) per subarray sum query."}'::jsonb,
        '{"auxiliary":"O(1) in-place operations; O(N) for auxiliary prefix array","total":"O(N) elements stored in contiguous memory","notes":"Python lists store pointers (8 bytes on 64-bit) plus mild overallocation headroom."}'::jsonb,
        '["Assuming list.insert(0, x) or list.pop(0) is O(1) — both shift all N elements in O(N)", "Off-by-one indexing errors in inclusive range prefix[right + 1] - prefix[left]", "Mutating a list while iterating forward over indices"]'::jsonb,
        '["Contiguous storage improves CPU cache locality compared to pointer-based structures.", "Use collections.deque instead of list when frequent O(1) head pops are needed."]'::jsonb
    );

    t_strings := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-strings', 'Strings & Immutability',
        'Character sequences, encoding, immutability trade-offs in Python, and linear-time string building.',
        'beginner', 20, 2, 2,
        'Strings represent ordered sequences of characters. Understanding whether strings are immutable (as in Python) prevents hidden quadratic O(N^2) concatenation loops.',
        '["Explain Python string immutability and memory implications", "Avoid O(N^2) repeated string concatenation using join()", "Trace slicing, frequency counting, and palindrome checks"]'::jsonb,
        'In Python, str is an immutable sequence of Unicode code points. Any operation like s = s + ch allocates a brand-new string copying every existing character.',
        'Collecting fragments in a list and calling "".join(parts) computes total length once and copies each character once in O(N) total time.',
        '[{"step_number":1,"title":"Initialize Buffer List","detail":"Create an empty Python list to hold character pieces."},{"step_number":2,"title":"Append in O(1) Amortized","detail":"Append valid characters or substrings into the list."},{"step_number":3,"title":"Single Linear Allocation","detail":"Join fragments once using \"\".join(buffer) in O(N) time."}]'::jsonb,
        E'FUNCTION clean_alnum_lower(s):\n  buf <- empty list\n  FOR each ch IN s:\n    IF ch is alphanumeric:\n      APPEND lowercase(ch) TO buf\n  RETURN JOIN(buf, "")',
        E'def normalize_string(s: str) -> str:\n    buf = [ch.lower() for ch in s if ch.isalnum()]\n    return "".join(buf)\n\nprint(normalize_string("A man, a plan!"))',
        '{"title":"Alphanumeric Normalization","input":"\"A man, a plan!\"","expected_output":"\"amanaplan\"","walkthrough":"Filters punctuation and spaces in a single O(N) pass and allocates the result string once."}'::jsonb,
        '{"best":"O(1) character index lookup","average":"O(N) traversal, slice of length K is O(K), join is O(N)","worst":"O(N^2) if concatenating strings inside a loop with +=","notes":"Substring search with naive matching is O(N*M) worst case; KMP achieves O(N+M)."}'::jsonb,
        '{"auxiliary":"O(N) for new immutable string output","total":"O(N) character storage","notes":"Because strings are immutable, in-place character swaps require converting to a list[str] first."}'::jsonb,
        '["Building long strings with result += ch inside loops causing O(N^2) runtime", "Assuming slicing s[a:b] is O(1) reference sharing — in Python it copies K characters in O(K)"]'::jsonb,
        '["Fixed-size frequency arrays (length 26 or 128) or dictionaries enable O(N) anagram checks."]'::jsonb
    );

    t_linked := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-linked-lists', 'Linked Lists (Singly & Doubly)',
        'Node-pointer structures supporting O(1) known-position insertion/deletion, sentinel dummy nodes, and cycle detection.',
        'beginner', 30, 3, 2,
        'Linked lists chain dynamically allocated nodes via next (and optionally prev) pointers, trading O(1) indexed lookup for O(1) pointer rewiring.',
        '["Represent singly and doubly linked nodes in Python", "Use dummy head sentinels to eliminate edge-case head bugs", "Implement in-place reversal and Floyd fast/slow pointer patterns"]'::jsonb,
        'Each node stores a value and reference(s) to adjacent nodes. Unlike arrays, nodes need not sit next to each other in RAM.',
        'Traversal begins at head and follows node.next until None. Reversal updates node.next pointers iteratively using prev, curr, and nxt references.',
        '[{"step_number":1,"title":"Save Next Pointer","detail":"Store nxt = curr.next before breaking the link."},{"step_number":2,"title":"Reverse Pointer","detail":"Point curr.next = prev."},{"step_number":3,"title":"Advance Cursors","detail":"Move prev = curr and curr = nxt until curr is None."}]'::jsonb,
        E'FUNCTION reverse_list(head):\n  prev <- NULL\n  curr <- head\n  WHILE curr != NULL:\n    nxt <- curr.next\n    curr.next <- prev\n    prev <- curr\n    curr <- nxt\n  RETURN prev',
        E'class ListNode:\n    def __init__(self, val: int, next=None):\n        self.val = val\n        self.next = next\n\ndef reverse_list(head: ListNode | None) -> ListNode | None:\n    prev = None\n    curr = head\n    while curr is not None:\n        nxt = curr.next\n        curr.next = prev\n        prev = curr\n        curr = nxt\n    return prev',
        '{"title":"In-Place Singly Linked List Reversal","input":"1 -> 2 -> 3 -> None","expected_output":"3 -> 2 -> 1 -> None","walkthrough":"Step 1: 1->None; Step 2: 2->1->None; Step 3: 3->2->1->None; return prev (3)."}'::jsonb,
        '{"best":"O(1) insert/delete at head (or given node pointer)","average":"O(N) search by value or k-th index lookup","worst":"O(N) traversal/reversal","notes":"Doubly linked lists allow O(1) deletion when given the node reference directly."}'::jsonb,
        '{"auxiliary":"O(1) iterative reversal","total":"O(N) nodes + pointer overhead per node","notes":"Recursive reversal consumes O(N) call-stack space."}'::jsonb,
        '["Losing reference to the remainder of the list by overwriting curr.next before saving nxt", "Dereferencing None when advancing fast = fast.next.next without checking fast and fast.next"]'::jsonb,
        '["Always consider a dummy sentinel node when the head itself may be deleted or replaced."]'::jsonb
    );

    t_stacks := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-stacks', 'Stacks & Monotonic Stacks',
        'Last-In-First-Out (LIFO) discipline for expression parsing, function call frames, and next-greater-element scans.',
        'beginner', 25, 4, 2,
        'A stack restricts insertions (push) and removals (pop) to a single top end, enforcing Last-In-First-Out (LIFO) ordering.',
        '["Implement LIFO push/pop/peek in O(1) time", "Validate balanced parentheses and expression nesting", "Apply monotonic stacks for next-greater-element in O(N)"]'::jsonb,
        'Stacks model nested state: the most recently opened scope or deferred item is the first one resolved.',
        'Using Python list.append() and list.pop() operates at the end of the dynamic array in amortized O(1) time.',
        '[{"step_number":1,"title":"Push Opening Tokens","detail":"Push opening brackets onto stack as encountered."},{"step_number":2,"title":"Match Closing Tokens","detail":"When a closing bracket appears, pop and verify the matching opener."},{"step_number":3,"title":"Verify Empty End","detail":"Input is balanced iff no mismatch occurred and stack is empty at end."}]'::jsonb,
        E'FUNCTION is_balanced(s):\n  stack <- empty stack\n  pairs <- {")":"(", "]":"[", "}":"{"}\n  FOR ch IN s:\n    IF ch in opening_set: PUSH(stack, ch)\n    ELSE IF stack is empty OR POP(stack) != pairs[ch]: RETURN FALSE\n  RETURN stack is empty',
        E'def is_valid_parentheses(s: str) -> bool:\n    pairs = {")": "(", "]": "[", "}": "{"}\n    stack: list[str] = []\n    for ch in s:\n        if ch in ("(", "[", "{"):\n            stack.append(ch)\n        elif ch in pairs:\n            if not stack or stack.pop() != pairs[ch]:\n                return False\n    return len(stack) == 0\n\nprint(is_valid_parentheses("{[()]}"))  # True',
        '{"title":"Balanced Brackets Validation","input":"\"{[()]}\"","expected_output":"True","walkthrough":"Pushes {, [, (; matches ), ], } in reverse order; stack ends empty."}'::jsonb,
        '{"best":"O(1) push, pop, peek","average":"O(1) push/pop; O(N) full scan for balanced check or monotonic stack","worst":"O(1) amortized push on resize; O(N) total for monotonic passes","notes":"Each element in a monotonic stack is pushed once and popped at most once -> O(N) total."}'::jsonb,
        '{"auxiliary":"O(N) worst-case stack height","total":"O(N)","notes":"Recursion implicitly uses the OS/runtime call stack."}'::jsonb,
        '["Calling stack.pop() or stack[-1] without checking for an empty stack first", "Returning True at loop end without checking len(stack) == 0 for unclosed openers"]'::jsonb,
        '["Any recursive DFS can be converted to an iterative algorithm using an explicit stack."]'::jsonb
    );

    t_queues := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-queues', 'Queues, Circular Buffers & Deques',
        'First-In-First-Out (FIFO) buffers, circular indexing, double-ended queues, and BFS level-order scheduling.',
        'beginner', 25, 5, 1,
        'A queue enforces First-In-First-Out (FIFO) ordering: items added at the rear are processed in arrival order at the front.',
        '["Contrast FIFO queues with LIFO stacks", "Explain why Python list.pop(0) is O(N) vs collections.deque.popleft() O(1)", "Model fixed-capacity circular ring buffers using modulo arithmetic"]'::jsonb,
        'Circular buffers wrap head and tail pointers modulo capacity, avoiding shifting elements on dequeue.',
        'In Python, collections.deque uses a doubly linked list of fixed blocks, guaranteeing O(1) append and popleft.',
        '[{"step_number":1,"title":"Enqueue at Tail","detail":"Write element at tail index; advance tail = (tail + 1) % cap."},{"step_number":2,"title":"Dequeue from Head","detail":"Read element at head index; advance head = (head + 1) % cap."}]'::jsonb,
        E'CLASS CircularQueue(cap):\n  buf <- array[cap], head <- 0, tail <- 0, size <- 0\n  METHOD enqueue(x):\n    IF size == cap: RETURN FALSE\n    buf[tail] <- x; tail <- (tail + 1) MOD cap; size <- size + 1',
        E'from collections import deque\n\nq: deque[str] = deque()\nq.append("task_1")\nq.append("task_2")\nprint(q.popleft())  # task_1\nprint(q.popleft())  # task_2',
        '{"title":"FIFO Task Scheduling with deque","input":"enqueue(task_1), enqueue(task_2), dequeue(), dequeue()","expected_output":"task_1 then task_2","walkthrough":"popleft() removes the earliest enqueued item in O(1) time."}'::jsonb,
        '{"best":"O(1) enqueue and dequeue","average":"O(1) enqueue, dequeue, front peek","worst":"O(1) with deque/circular buffer (avoid O(N) list.pop(0))","notes":"Monotonic deques enable O(N) sliding window maximum."}'::jsonb,
        '{"auxiliary":"O(K) for capacity K buffer","total":"O(N) stored items","notes":"Circular arrays have zero per-node pointer overhead."}'::jsonb,
        '["Using list.pop(0) inside BFS loops, degrading graph traversal from O(V+E) to O(V^2)"]'::jsonb,
        '["BFS shortest path on unweighted graphs relies strictly on FIFO queue ordering."]'::jsonb
    );

    t_hash := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-hash-tables', 'Hash Tables & Collision Resolution',
        'Hash functions, buckets, separate chaining, open addressing, load factors, and amortized O(1) lookup.',
        'intermediate', 30, 6, 2,
        'Hash tables map arbitrary hashable keys to bucket indices via a deterministic hash function, delivering expected O(1) insert, search, and delete.',
        '["Explain hash function determinism and collision resolution strategies", "Analyze load factor alpha = N / M and rehashing", "Apply dictionaries/sets to eliminate nested O(N^2) lookups"]'::jsonb,
        'Because the key universe is vastly larger than table size M, distinct keys can map to the same slot (a collision). Separate chaining stores a linked list/bucket per slot; open addressing probes alternative slots.',
        'When load factor exceeds a threshold (e.g., 0.66–0.75), the table allocates a larger bucket array and rehashes existing keys.',
        '[{"step_number":1,"title":"Hash Key","detail":"idx = hash(key) % capacity."},{"step_number":2,"title":"Resolve Collision","detail":"Scan bucket chain or probe sequence until matching key or empty slot is found."},{"step_number":3,"title":"Rehash on Load Threshold","detail":"Grow capacity and redistribute items to maintain expected O(1) chains."}]'::jsonb,
        E'FUNCTION two_sum(nums, target):\n  seen <- empty map\n  FOR i FROM 0 TO length(nums) - 1:\n    need <- target - nums[i]\n    IF need IN seen: RETURN [seen[need], i]\n    seen[nums[i]] <- i',
        E'def two_sum(nums: list[int], target: int) -> list[int]:\n    seen: dict[int, int] = {}\n    for idx, val in enumerate(nums):\n        complement = target - val\n        if complement in seen:\n            return [seen[complement], idx]\n        seen[val] = idx\n    return []\n\nprint(two_sum([2, 7, 11, 15], 9))  # [0, 1]',
        '{"title":"Two Sum via Hash Map","input":"nums = [2, 7, 11, 15], target = 9","expected_output":"[0, 1]","walkthrough":"Stores {2: 0}. At idx=1 (val=7), complement 9-7=2 is found in seen in O(1), returning [0, 1]."}'::jsonb,
        '{"best":"O(1) lookup/insert/delete","average":"O(1) expected under uniform hashing and bounded load factor","worst":"O(N) if all keys collide into one bucket (pathological hash)","notes":"Python dict preserves insertion order and uses open addressing."}'::jsonb,
        '{"auxiliary":"O(N) for stored entries","total":"O(N) entries + empty load-factor headroom","notes":"Keys must be immutable/hashable (int, str, tuple of immutables — never list or dict)."}'::jsonb,
        '["Attempting to use mutable types like list as Python dict keys or set elements", "Assuming worst-case O(1) without mentioning collision / load-factor assumptions"]'::jsonb,
        '["Replacing inner linear scans with a hash set/map is the single most common optimization from O(N^2) to O(N)."]'::jsonb
    );

    t_trees := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-trees', 'Trees & Binary Trees',
        'Hierarchical parent-child nodes, height/depth metrics, complete vs balanced trees, and recursive structural properties.',
        'intermediate', 30, 7, 1,
        'A tree is a connected acyclic graph rooted at a single node, representing hierarchies where every non-root node has exactly one parent.',
        '["Distinguish depth (distance from root) vs height (longest path to a leaf)", "Compute tree height and node counts recursively", "Identify full, complete, and balanced binary tree properties"]'::jsonb,
        'Each binary tree node holds a value, a left child reference, and a right child reference. Most binary tree properties decompose cleanly into left-subtree and right-subtree subproblems.',
        'Base case: an empty subtree (None) has height -1 (counting edges) or 0 (counting nodes). Recursive step combines left and right subtree results.',
        '[{"step_number":1,"title":"Handle Empty Subtree","detail":"Return 0 (node-count height) when node is None."},{"step_number":2,"title":"Recurse Left & Right","detail":"Compute lh = height(node.left) and rh = height(node.right)."},{"step_number":3,"title":"Combine","detail":"Return 1 + max(lh, rh)."}]'::jsonb,
        E'FUNCTION height(node):\n  IF node == NULL: RETURN 0\n  RETURN 1 + MAX(height(node.left), height(node.right))',
        E'class TreeNode:\n    def __init__(self, val: int, left=None, right=None):\n        self.val = val\n        self.left = left\n        self.right = right\n\ndef max_depth(root: TreeNode | None) -> int:\n    if root is None:\n        return 0\n    return 1 + max(max_depth(root.left), max_depth(root.right))',
        '{"title":"Maximum Depth of Binary Tree","input":"Root 10 with left child 5 (and leaf 2) and right child 15","expected_output":"3","walkthrough":"Leaf 2 returns 1 -> Node 5 returns 2 -> Root 10 returns 1 + max(2, 1) = 3."}'::jsonb,
        '{"best":"O(N) to visit all nodes for global properties","average":"O(N)","worst":"O(N)","notes":"Every node is visited once during structural recursion."}'::jsonb,
        '{"auxiliary":"O(H) recursion call stack (O(log N) balanced, O(N) skewed)","total":"O(N) tree nodes","notes":"Skewed chains behave like linked lists with O(N) height."}'::jsonb,
        '["Confusing edge-based height (empty = -1, single node = 0) with node-count depth (empty = 0, single node = 1)"]'::jsonb,
        '["A binary tree with N nodes always has exactly N - 1 edges and N + 1 null child pointers."]'::jsonb
    );

    t_bst := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-bst', 'Binary Search Trees (BST)',
        'Ordered binary trees satisfying left < node < right, enabling O(H) search/insert/delete and sorted inorder traversal.',
        'intermediate', 30, 8, 2,
        'A Binary Search Tree maintains the invariant that every key in the left subtree is strictly smaller than the node key, and every key in the right subtree is larger.',
        '["Verify the global BST ordering invariant (not just immediate children)", "Trace O(H) search and insertion", "Explain why inorder traversal yields sorted keys and why skewed trees degrade to O(N)"]'::jsonb,
        'Comparing target with node.val eliminates either the entire left or right subtree at each step, analogous to binary search.',
        'When inserting, descend left or right until hitting a None child slot and attach the new node there.',
        '[{"step_number":1,"title":"Compare Key","detail":"If target == node.val, found; if target < node.val go left, else go right."},{"step_number":2,"title":"Validate Global Bounds","detail":"Pass (low, high) range down recursion so grandchildren cannot violate ancestor constraints."}]'::jsonb,
        E'FUNCTION search_bst(node, target):\n  WHILE node != NULL:\n    IF target == node.val: RETURN node\n    IF target < node.val: node <- node.left\n    ELSE: node <- node.right\n  RETURN NULL',
        E'def is_valid_bst(node, low=float("-inf"), high=float("inf")) -> bool:\n    if node is None:\n        return True\n    if not (low < node.val < high):\n        return False\n    return is_valid_bst(node.left, low, node.val) and is_valid_bst(node.right, node.val, high)',
        '{"title":"BST Validation with Range Bounds","input":"Root=10, Left=5 (Right=12), Right=15","expected_output":"False","walkthrough":"Node 12 is right child of 5, which is valid locally (12 > 5), but violates ancestor 10 (must be < 10)."}'::jsonb,
        '{"best":"O(1) target at root","average":"O(log N) search/insert/delete on balanced BST","worst":"O(N) on unbalanced/skewed BST (e.g., inserting sorted input)","notes":"Self-balancing trees (AVL, Red-Black) guarantee H = O(log N) worst case."}'::jsonb,
        '{"auxiliary":"O(1) iterative search; O(H) recursive validation/search","total":"O(N)","notes":"Iterative search saves stack frames."}'::jsonb,
        '["Checking only node.left.val < node.val < node.right.val without passing ancestor (low, high) bounds"]'::jsonb,
        '["Inorder traversal of a valid BST always visits elements in strictly non-decreasing order."]'::jsonb
    );

    t_heaps := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-heaps', 'Heaps & Priority Queues',
        'Array-backed complete binary trees enforcing min/max heap-order invariants for O(log N) priority extraction and O(N) heapify.',
        'intermediate', 30, 9, 2,
        'A binary heap is a complete binary tree stored compactly in an array where every parent is <= its children (min-heap) or >= its children (max-heap).',
        '["Map parent and child indices in a 0-indexed array", "Trace sift-up (push) and sift-down (pop) in O(log N)", "Use Python heapq for Top-K and priority scheduling problems"]'::jsonb,
        'For index i: left child is 2*i + 1, right child is 2*i + 2, and parent is (i - 1) // 2. No explicit node pointers are required.',
        'Pushing appends at the end and sifts up; popping swaps root with the last element, pops the end, and sifts down. Building a heap bottom-up takes O(N) time.',
        '[{"step_number":1,"title":"Push & Sift Up","detail":"Append element at end; swap with parent while heap property is violated."},{"step_number":2,"title":"Pop Root & Sift Down","detail":"Move last element to index 0; swap downward with smaller child (min-heap) until restored."}]'::jsonb,
        E'FUNCTION k_largest_min_heap(nums, k):\n  heap <- empty min-heap\n  FOR x IN nums:\n    PUSH(heap, x)\n    IF size(heap) > k: POP_MIN(heap)\n  RETURN TOP(heap)',
        E'import heapq\n\ndef kth_largest(nums: list[int], k: int) -> int:\n    min_heap: list[int] = []\n    for x in nums:\n        heapq.heappush(min_heap, x)\n        if len(min_heap) > k:\n            heapq.heappop(min_heap)\n    return min_heap[0]\n\nprint(kth_largest([3, 2, 1, 5, 6, 4], 2))  # 5',
        '{"title":"K-th Largest Element with Size-K Min-Heap","input":"nums = [3, 2, 1, 5, 6, 4], k = 2","expected_output":"5","walkthrough":"Min-heap keeps the top 2 largest elements [5, 6]; heap root is 5."}'::jsonb,
        '{"best":"O(1) peek min/max; O(N) Floyd bottom-up heapify","average":"O(log N) push and pop; O(N log K) for Top-K streaming","worst":"O(log N) push/pop; O(N log N) heapsort","notes":"Bottom-up build_heap is O(N), NOT O(N log N)."}'::jsonb,
        '{"auxiliary":"O(K) for size-K Top-K heap; O(1) in-place heapify","total":"O(N) array storage","notes":"Python heapq implements a min-heap; negate values for max-heap."}'::jsonb,
        '["Assuming a min-heap is fully sorted — only the parent <= child invariant holds, not sibling ordering", "Assuming Python heapq is a max-heap"]'::jsonb,
        '["Maintaining a min-heap of size K solves Top-K Largest in O(N log K) time and O(K) space."]'::jsonb
    );

    t_graphs := pg_temp.seed_learning_topic(
        'DATA_STRUCTURES', 'ds-graphs', 'Graphs & Representations',
        'Vertices and edges modeled via adjacency lists vs adjacency matrices, directed/undirected and weighted topologies.',
        'intermediate', 25, 10, 1,
        'Graphs generalize trees by allowing arbitrary connections (edges) between vertices, including cycles, disconnected components, and edge weights.',
        '["Compare adjacency list O(V+E) space vs adjacency matrix O(V^2) space", "Represent directed, undirected, and weighted graphs cleanly in Python", "Choose the optimal representation for sparse vs dense graphs"]'::jsonb,
        'Sparse graphs (E << V^2) should use adjacency lists (dict[node, list[neighbor]]) so iterating neighbors visits only actual edges.',
        'An undirected edge (u, v) adds v to adj[u] and u to adj[v]; a directed edge adds only v to adj[u].',
        '[{"step_number":1,"title":"Initialize Adjacency Map","detail":"Create empty neighbor lists for each vertex."},{"step_number":2,"title":"Insert Edges","detail":"Append target (and weight if weighted) for each edge pair."}]'::jsonb,
        E'FUNCTION build_undirected_graph(n, edges):\n  adj <- map of i -> empty list for i in 0..n-1\n  FOR (u, v) IN edges:\n    APPEND v TO adj[u]\n    APPEND u TO adj[v]\n  RETURN adj',
        E'from collections import defaultdict\n\ndef build_adj_list(edges: list[tuple[int, int]], directed: bool = False):\n    adj: dict[int, list[int]] = defaultdict(list)\n    for u, v in edges:\n        adj[u].append(v)\n        if not directed:\n            adj[v].append(u)\n    return adj',
        '{"title":"Building an Undirected Adjacency List","input":"edges = [(0, 1), (0, 2), (1, 2)]","expected_output":"{0: [1, 2], 1: [0, 2], 2: [0, 1]}","walkthrough":"Each edge registers both endpoints symmetrically."}'::jsonb,
        '{"best":"O(1) edge check in adjacency matrix","average":"O(V + E) graph build and neighbor scan in adjacency list","worst":"O(V^2) matrix scan even when graph is sparse","notes":"Adjacency lists are preferred for nearly all interview and real-world sparse networks."}'::jsonb,
        '{"auxiliary":"O(V + E) for adjacency list; O(V^2) for adjacency matrix","total":"O(V + E)","notes":"Keep a visited set of size O(V) when traversing graphs with cycles."}'::jsonb,
        '["Forgetting a visited set during traversal, causing infinite loops on cyclic graphs"]'::jsonb,
        '["Isolated vertices with degree 0 still exist in V; initialize all vertices 0..n-1 explicitly."]'::jsonb
    );

    -- =========================================================================
    -- ALGORITHMS TOPICS (11 Core Topics)
    -- =========================================================================
    t_searching := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-searching', 'Searching (Linear & Binary Search)',
        'Linear scans, classic binary search over sorted arrays, lower/upper bounds, and binary search on answer space.',
        'beginner', 25, 11, 2,
        'Binary search locates a target or monotonic decision boundary in O(log N) time by halving the candidate search interval on every comparison.',
        '["Contrast O(N) linear search with O(log N) binary search preconditions", "Avoid infinite loops and off-by-one midpoint errors", "Implement lower_bound (first index >= target)"]'::jsonb,
        'Whenever a predicate P(x) is monotonic (false...false, true...true), binary search finds the first true index in ceil(log2 N) steps.',
        'Maintain inclusive bounds [left, right]. Compute mid = left + (right - left) // 2. Shrink left = mid + 1 or right = mid - 1 based on comparison.',
        '[{"step_number":1,"title":"Initialize Bounds","detail":"Set left = 0 and right = len(nums) - 1."},{"step_number":2,"title":"Check Midpoint","detail":"Compare nums[mid] against target."},{"step_number":3,"title":"Halve Search Space","detail":"Discard the half guaranteed not to contain target until left > right."}]'::jsonb,
        E'FUNCTION binary_search(nums, target):\n  left <- 0, right <- length(nums) - 1\n  WHILE left <= right:\n    mid <- left + (right - left) DIV 2\n    IF nums[mid] == target: RETURN mid\n    IF nums[mid] < target: left <- mid + 1\n    ELSE: right <- mid - 1\n  RETURN -1',
        E'def binary_search(nums: list[int], target: int) -> int:\n    left, right = 0, len(nums) - 1\n    while left <= right:\n        mid = left + (right - left) // 2\n        if nums[mid] == target:\n            return mid\n        if nums[mid] < target:\n            left = mid + 1\n        else:\n            right = mid - 1\n    return -1\n\nprint(binary_search([2, 5, 8, 12, 16, 23], 12))  # 3',
        '{"title":"Binary Search Trace","input":"nums = [2, 5, 8, 12, 16, 23], target = 12","expected_output":"3","walkthrough":"mid=2 (val 8 < 12) -> left=3; mid=4 (val 16 > 12) -> right=3; mid=3 (val 12 == 12) -> returns 3."}'::jsonb,
        '{"best":"O(1) target sits at initial midpoint","average":"O(log N)","worst":"O(log N) target missing or at leaf boundary","notes":"Linear search is O(1) best, O(N) average/worst, requiring no sorted precondition."}'::jsonb,
        '{"auxiliary":"O(1) iterative binary search","total":"O(1) extra memory","notes":"Recursive binary search uses O(log N) call-stack frames."}'::jsonb,
        '["Using binary search on an unsorted array", "Updating left = mid instead of mid + 1 when while left <= right, causing an infinite loop"]'::jsonb,
        '["Binary search applies not just to arrays, but to any monotonic feasibility check f(k) on integer ranges."]'::jsonb
    );

    t_sorting := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-sorting', 'Sorting (Merge Sort & Quick Sort)',
        'Comparison sorting mechanics, stability, Merge Sort worst-case O(N log N), and Quick Sort partitioning trade-offs.',
        'intermediate', 35, 12, 2,
        'Sorting arranges items into a total order, unlocking binary search, duplicate detection, and greedy scheduling.',
        '["Compare Merge Sort vs Quick Sort on worst-case time, space, and stability", "Trace two-way merge and Lomuto/Hoare partition", "State the Omega(N log N) lower bound for comparison sorting"]'::jsonb,
        'Merge Sort splits the array recursively in half and merges sorted halves in O(N). Quick Sort picks a pivot, partitions smaller items left and larger items right, and recurses.',
        'Merge Sort guarantees O(N log N) worst-case time at the cost of O(N) auxiliary buffer space. Quick Sort runs in-place O(log N) average stack space but degrades to O(N^2) on bad pivots unless randomized.',
        '[{"step_number":1,"title":"Base Case","detail":"Arrays of length <= 1 are trivially sorted."},{"step_number":2,"title":"Divide at Midpoint","detail":"Split array into left and right halves."},{"step_number":3,"title":"Conquer & Merge","detail":"Recursively sort halves, then merge with two pointers comparing front elements."}]'::jsonb,
        E'FUNCTION merge_sort(arr):\n  IF length(arr) <= 1: RETURN arr\n  mid <- length(arr) DIV 2\n  left <- merge_sort(arr[0..mid])\n  right <- merge_sort(arr[mid..end])\n  RETURN merge(left, right)',
        E'def merge_sort(nums: list[int]) -> list[int]:\n    if len(nums) <= 1:\n        return nums\n    mid = len(nums) // 2\n    left = merge_sort(nums[:mid])\n    right = merge_sort(nums[mid:])\n    merged: list[int] = []\n    i = j = 0\n    while i < len(left) and j < len(right):\n        if left[i] <= right[j]:\n            merged.append(left[i]); i += 1\n        else:\n            merged.append(right[j]); j += 1\n    merged.extend(left[i:])\n    merged.extend(right[j:])\n    return merged',
        '{"title":"Merge Sort Trace","input":"[38, 27, 43, 3]","expected_output":"[3, 27, 38, 43]","walkthrough":"Splits into [38,27] and [43,3], sorts to [27,38] and [3,43], then merges into [3,27,38,43]."}'::jsonb,
        '{"best":"O(N log N) Merge Sort; O(N log N) Quick Sort","average":"O(N log N) for both Merge Sort and Quick Sort","worst":"O(N log N) Merge Sort (guaranteed); O(N^2) Quick Sort (degenerate pivots)","notes":"Python Timsort (sorted / .sort) is O(N) best on nearly-sorted data and O(N log N) worst case."}'::jsonb,
        '{"auxiliary":"O(N) Merge Sort; O(log N) avg / O(N) worst call stack for in-place Quick Sort","total":"O(N)","notes":"Using <= in left[i] <= right[j] preserves stability."}'::jsonb,
        '["Using < instead of <= during merge, breaking stability for equal keys", "Picking fixed first/last element as Quick Sort pivot on already-sorted input (triggers O(N^2))"]'::jsonb,
        '["No comparison-based sort can beat Omega(N log N) in the worst case."]'::jsonb
    );

    t_recursion := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-recursion', 'Recursion & Recurrence Relations',
        'Base cases, recursive decomposition, call-stack frames, and recurrence tree / Master Theorem intuition.',
        'beginner', 25, 13, 1,
        'Recursion solves a problem by reducing it to smaller self-similar subproblems until reaching an explicit base case.',
        '["Identify mandatory base cases and shrinking subproblem steps", "Trace recursion trees and active call-stack depth", "Recognize overlapping subproblems that cause exponential blowup"]'::jsonb,
        'Every recursive call pushes a stack frame holding parameters, local variables, and return address. Without a base case or guaranteed progress toward it, RecursionError occurs.',
        'Compute binary exponentiation power(x, n) in O(log N) steps by squaring half-powers instead of N multiplications.',
        '[{"step_number":1,"title":"Base Case","detail":"If n == 0 return 1."},{"step_number":2,"title":"Half Subproblem","detail":"half = fast_pow(x, n // 2)."},{"step_number":3,"title":"Combine","detail":"Return half * half if n even, else x * half * half."}]'::jsonb,
        E'FUNCTION fast_pow(x, n):\n  IF n == 0: RETURN 1\n  half <- fast_pow(x, n DIV 2)\n  IF n MOD 2 == 0: RETURN half * half\n  RETURN x * half * half',
        E'def fast_pow(base: float, exp: int) -> float:\n    if exp == 0:\n        return 1.0\n    if exp < 0:\n        return 1.0 / fast_pow(base, -exp)\n    half = fast_pow(base, exp // 2)\n    return half * half if exp % 2 == 0 else base * half * half\n\nprint(fast_pow(2, 10))  # 1024.0',
        '{"title":"Fast Exponentiation","input":"base = 2, exp = 10","expected_output":"1024.0","walkthrough":"fast_pow(2,10) -> fast_pow(2,5) -> fast_pow(2,2) -> fast_pow(2,1) -> 1; only 4 recursive calls."}'::jsonb,
        '{"best":"O(1) when exp == 0","average":"O(log N) recursive calls","worst":"O(log N)","notes":"Naive fib(n) without memoization is O(2^n) due to overlapping calls."}'::jsonb,
        '{"auxiliary":"O(log N) stack frames for binary recursion","total":"O(log N)","notes":"Python default recursion limit is ~1000 frames."}'::jsonb,
        '["Calling fast_pow(base, exp // 2) * fast_pow(base, exp // 2) twice, turning O(log N) into O(N)"]'::jsonb,
        '["Always store intermediate recursive results when reused in the same expression."]'::jsonb
    );

    t_two_ptr := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-two-pointers', 'Two Pointers Technique',
        'Converging opposite-end cursors and same-direction fast/slow pointers reducing O(N^2) pairs to linear O(N).',
        'beginner', 20, 14, 1,
        'The two-pointers pattern maintains two indices moving monotonically across a sequence so each element is visited at most a constant number of times.',
        '["Apply converging left/right pointers on sorted sequences", "Apply same-direction read/write pointers for in-place filtering"]'::jsonb,
        'When an array is sorted, if arr[left] + arr[right] < target, moving left rightward is the only way to increase the sum; moving right leftward decreases it.',
        'Both pointers move monotonically inward until left >= right in at most N steps.',
        '[{"step_number":1,"title":"Initialize Opposite Ends","detail":"left = 0, right = n - 1."},{"step_number":2,"title":"Adjust Monotonically","detail":"If sum < target increment left; if sum > target decrement right."}]'::jsonb,
        E'FUNCTION sorted_two_sum(nums, target):\n  l <- 0, r <- length(nums) - 1\n  WHILE l < r:\n    s <- nums[l] + nums[r]\n    IF s == target: RETURN [l, r]\n    IF s < target: l <- l + 1 ELSE r <- r - 1',
        E'def remove_duplicates_sorted(nums: list[int]) -> int:\n    if not nums:\n        return 0\n    write = 1\n    for read in range(1, len(nums)):\n        if nums[read] != nums[read - 1]:\n            nums[write] = nums[read]\n            write += 1\n    return write',
        '{"title":"In-Place Deduplication of Sorted Array","input":"[1, 1, 2, 2, 3]","expected_output":"3 (array prefix becomes [1, 2, 3])","walkthrough":"write pointer advances only when read encounters a strictly new value."}'::jsonb,
        '{"best":"O(1) or O(N)","average":"O(N)","worst":"O(N)","notes":"Requires sorted input for opposite-end sum elimination."}'::jsonb,
        '{"auxiliary":"O(1)","total":"O(1) extra space","notes":"Modifies array in place when deduplicating."}'::jsonb,
        '["Applying opposite-end sum pointers on an unsorted array without sorting first"]'::jsonb,
        '["Two pointers achieves O(1) space whereas hash-map Two Sum trades O(N) space for unsorted inputs."]'::jsonb
    );

    t_sliding := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-sliding-window', 'Sliding Window',
        'Fixed-size and variable-size contiguous subarray/substring optimization in O(N) time.',
        'intermediate', 25, 15, 2,
        'Sliding window maintains incremental state over a contiguous range [left..right], avoiding recomputing the window from scratch on every shift.',
        '["Contrast fixed-length and variable-length shrink/expand windows", "Maintain incremental window invariants (sum, distinct count)", "Identify when negative numbers break monotonic shrinking"]'::jsonb,
        'Expand right to include new elements; while a window constraint is violated (or satisfied for minimum length), shrink left incrementally.',
        'Because left and right each advance at most N times without moving backward, total work is O(N).',
        '[{"step_number":1,"title":"Expand Right","detail":"Add nums[right] to window state."},{"step_number":2,"title":"Restore Invariant","detail":"While window exceeds constraint, subtract nums[left] and increment left."},{"step_number":3,"title":"Update Best Answer","detail":"Record max/min valid window length."}]'::jsonb,
        E'FUNCTION longest_unique_substring(s):\n  last_seen <- empty map; left <- 0; best <- 0\n  FOR right FROM 0 TO length(s) - 1:\n    IF s[right] in last_seen AND last_seen[s[right]] >= left:\n      left <- last_seen[s[right]] + 1\n    last_seen[s[right]] <- right\n    best <- MAX(best, right - left + 1)\n  RETURN best',
        E'def max_sum_subarray_k(nums: list[int], k: int) -> int:\n    if k <= 0 or k > len(nums):\n        return 0\n    window_sum = sum(nums[:k])\n    best = window_sum\n    for right in range(k, len(nums)):\n        window_sum += nums[right] - nums[right - k]\n        if window_sum > best:\n            best = window_sum\n    return best',
        '{"title":"Max Sum Subarray of Fixed Size K","input":"nums = [2, 1, 5, 1, 3, 2], k = 3","expected_output":"9","walkthrough":"Windows: [2,1,5]=8, [1,5,1]=7, [5,1,3]=9, [1,3,2]=6 -> max is 9."}'::jsonb,
        '{"best":"O(N)","average":"O(N)","worst":"O(N)","notes":"Both left and right pointers traverse the array once."}'::jsonb,
        '{"auxiliary":"O(1) for numeric window; O(min(N, Alphabet)) for character set tracking","total":"O(1) or O(K)","notes":"Negative numbers in variable-sum windows cannot use simple shrinking — use prefix sum + hashmap instead."}'::jsonb,
        '["Forgetting last_seen[ch] >= left when jumping left forward, allowing left to move backward!"]'::jsonb,
        '["Verify monotonicity before applying variable-size sliding window."]'::jsonb
    );

    t_dnc := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-divide-conquer', 'Divide and Conquer',
        'Breaking problems into independent subproblems, solving recursively, and combining results efficiently.',
        'intermediate', 25, 16, 1,
        'Divide and Conquer splits a problem into disjoint subproblems (unlike DP where subproblems overlap), solves them recursively, and merges the answers.',
        '["Distinguish Divide and Conquer from Dynamic Programming", "Apply Master Theorem T(n) = aT(n/b) + f(n) intuition"]'::jsonb,
        'When subproblems are independent, memoization is unnecessary; efficiency comes from balanced problem splitting and fast combine steps.',
        'Example: Counting inversions or finding maximum subarray crossing sums divides [low..high] at mid.',
        '[{"step_number":1,"title":"Divide","detail":"Split input into independent halves."},{"step_number":2,"title":"Conquer","detail":"Solve left and right recursively."},{"step_number":3,"title":"Combine","detail":"Merge results across the split boundary."}]'::jsonb,
        E'FUNCTION max_subarray_dnc(arr, l, r):\n  IF l == r: RETURN arr[l]\n  m <- (l + r) DIV 2\n  RETURN MAX(max_subarray_dnc(arr, l, m), max_subarray_dnc(arr, m+1, r), max_crossing(arr, l, m, r))',
        E'def count_inversions(nums: list[int]) -> tuple[list[int], int]:\n    if len(nums) <= 1:\n        return nums, 0\n    mid = len(nums) // 2\n    left, inv_l = count_inversions(nums[:mid])\n    right, inv_r = count_inversions(nums[mid:])\n    merged, inv_split = [], 0\n    i = j = 0\n    while i < len(left) and j < len(right):\n        if left[i] <= right[j]:\n            merged.append(left[i]); i += 1\n        else:\n            merged.append(right[j]); inv_split += len(left) - i; j += 1\n    merged.extend(left[i:]); merged.extend(right[j:])\n    return merged, inv_l + inv_r + inv_split',
        '{"title":"Inversion Count via Merge Sort","input":"[2, 4, 1, 3, 5]","expected_output":"3","walkthrough":"Inversions are (2,1), (4,1), and (4,3) counted during the merge step in O(N log N)."}'::jsonb,
        '{"best":"O(N log N)","average":"O(N log N)","worst":"O(N log N) for balanced 2-way split with O(N) merge","notes":"T(N) = 2T(N/2) + O(N) solves to O(N log N)."}'::jsonb,
        '{"auxiliary":"O(N) merge buffers + O(log N) stack","total":"O(N)","notes":"Independent subproblems mean zero memoization table needed."}'::jsonb,
        '["Applying Divide and Conquer to overlapping subproblems like Fibonacci without memoization"]'::jsonb,
        '["Notice Kadane algorithm solves maximum subarray even faster in O(N), while D&C generalizes to inversion counting."]'::jsonb
    );

    t_greedy := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-greedy', 'Greedy Algorithms',
        'Making locally optimal choices that yield global optima via exchange arguments (Interval Scheduling, Dijkstra, Fractional Knapsack).',
        'intermediate', 30, 17, 2,
        'A greedy algorithm constructs a solution step by step, always selecting the choice that looks best at the current moment without reconsidering earlier choices.',
        '["Identify greedy-choice property and optimal substructure", "Contrast Fractional Knapsack (greedy works) vs 0/1 Knapsack (greedy fails -> needs DP)", "Implement Interval Scheduling sorted by earliest finish time"]'::jsonb,
        'Greedy algorithms succeed only when a local choice never locks out a globally optimal completion (provable by an exchange argument).',
        'In interval scheduling, picking the interval that finishes earliest leaves maximum remaining time for future non-overlapping intervals.',
        '[{"step_number":1,"title":"Sort by Greedy Key","detail":"Sort intervals by ascending end time."},{"step_number":2,"title":"Greedily Select","detail":"Accept interval if start >= last_end; update last_end = end."}]'::jsonb,
        E'FUNCTION max_non_overlapping(intervals):\n  SORT intervals BY end_time ASC\n  count <- 0; last_end <- -INFINITY\n  FOR (start, end) IN intervals:\n    IF start >= last_end:\n      count <- count + 1; last_end <- end\n  RETURN count',
        E'def max_non_overlapping_intervals(intervals: list[tuple[int, int]]) -> int:\n    sorted_iv = sorted(intervals, key=lambda x: x[1])\n    count = 0\n    last_end = float("-inf")\n    for start, end in sorted_iv:\n        if start >= last_end:\n            count += 1\n            last_end = end\n    return count\n\nprint(max_non_overlapping_intervals([(1, 4), (2, 3), (3, 5), (0, 6)]))  # 2',
        '{"title":"Activity / Interval Scheduling","input":"[(1,4), (2,3), (3,5), (0,6)]","expected_output":"2","walkthrough":"Sorted by end: (2,3), (1,4), (3,5), (0,6). Picks (2,3), skips (1,4), picks (3,5) -> 2 intervals."}'::jsonb,
        '{"best":"O(N log N) dominated by sorting","average":"O(N log N)","worst":"O(N log N)","notes":"Once sorted, the greedy selection pass runs in O(N)."}'::jsonb,
        '{"auxiliary":"O(N) sorted copy (or O(1) if sorted in place)","total":"O(N)","notes":"Dijkstra greedy shortest paths uses O((V+E) log V) with a min-heap."}'::jsonb,
        '["Sorting intervals by start time or duration instead of earliest finish time (counterexample fails!)", "Applying greedy coin change on arbitrary coin denominations or 0/1 knapsack"]'::jsonb,
        '["Always test your greedy hypothesis with a small counterexample before trusting it."]'::jsonb
    );

    t_backtrack := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-backtracking', 'Backtracking & Pruning',
        'Systematic state-space DFS with choice, recursion, undo (backtrack), and constraint pruning for permutations, subsets, and N-Queens.',
        'intermediate', 30, 18, 1,
        'Backtracking explores a decision tree incrementally, abandoning ("pruning") partial paths as soon as they violate constraints.',
        '["Structure the choose-explore-unchoose recursive template", "Generate subsets and permutations cleanly", "Prune invalid branches early to reduce search space"]'::jsonb,
        'Because many combinatorial problems have exponential outputs (e.g., 2^N subsets, N! permutations), clean state cleanup on return lets a single mutable path list represent all states.',
        'Append candidate to path, recurse to next decision, then pop candidate from path so sibling branches start clean.',
        '[{"step_number":1,"title":"Record Valid Solution","detail":"If base condition met, append copy(path) to results."},{"step_number":2,"title":"Iterate Candidates","detail":"Skip invalid candidates (pruning)."},{"step_number":3,"title":"Choose, Recurse, Unchoose","detail":"path.append(c); backtrack(...); path.pop()."}]'::jsonb,
        E'FUNCTION subsets(nums):\n  res <- []\n  FUNCTION dfs(i, path):\n    IF i == length(nums): APPEND copy(path) TO res; RETURN\n    dfs(i + 1, path)\n    APPEND nums[i] TO path; dfs(i + 1, path); POP path\n  dfs(0, []); RETURN res',
        E'def generate_subsets(nums: list[int]) -> list[list[int]]:\n    result: list[list[int]] = []\n    path: list[int] = []\n    def dfs(idx: int) -> None:\n        if idx == len(nums):\n            result.append(path.copy())\n            return\n        dfs(idx + 1)\n        path.append(nums[idx])\n        dfs(idx + 1)\n        path.pop()\n    dfs(0)\n    return result',
        '{"title":"Power Set Generation","input":"nums = [1, 2]","expected_output":"[[], [2], [1], [1, 2]]","walkthrough":"Each index branches into exclude vs include, popping cleanly after recursion returns."}'::jsonb,
        '{"best":"O(N * 2^N) subsets; O(N * N!) permutations","average":"Exponential in N (problem-dependent with pruning)","worst":"O(N * 2^N) or O(N * N!)","notes":"Copying path of length up to N adds an O(N) factor per leaf."}'::jsonb,
        '{"auxiliary":"O(N) recursion stack + path buffer (excluding output list)","total":"O(N) working space","notes":"Output size itself is exponential."}'::jsonb,
        '["Appending path directly instead of path.copy(), resulting in identical mutated empty lists in result!"]'::jsonb,
        '["Using sets for O(1) column/diagonal conflict checks accelerates N-Queens pruning."]'::jsonb
    );

    t_tree_trav := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-tree-traversal', 'Tree Traversal (DFS & Level-Order BFS)',
        'Preorder, Inorder, Postorder depth-first traversals and queue-driven level-order breadth-first traversal.',
        'beginner', 25, 19, 2,
        'Tree traversal visits every node in a tree in a systematic order, forming the backbone of serialization, evaluation, and BST sorting.',
        '["Distinguish Preorder (N-L-R), Inorder (L-N-R), and Postorder (L-R-N)", "Implement queue-based BFS level-by-level grouping", "Select Postorder for bottom-up deletions/evaluations"]'::jsonb,
        'DFS dives along branches before backtracking; BFS visits all nodes at depth d before depth d+1 using a FIFO queue.',
        'In level-order traversal, record level_size = len(queue) at the start of each outer loop iteration to group nodes by depth.',
        '[{"step_number":1,"title":"Enqueue Root","detail":"Initialize deque([root]) if root is not None."},{"step_number":2,"title":"Process Current Level","detail":"Pop level_size nodes, recording values and enqueueing non-null children."}]'::jsonb,
        E'FUNCTION level_order(root):\n  IF root == NULL: RETURN []\n  q <- deque([root]); res <- []\n  WHILE q not empty:\n    level <- []\n    FOR i FROM 1 TO size(q):\n      node <- popleft(q); APPEND node.val TO level\n      IF node.left: APPEND node.left TO q\n      IF node.right: APPEND node.right TO q\n    APPEND level TO res',
        E'from collections import deque\n\ndef level_order(root) -> list[list[int]]:\n    if root is None:\n        return []\n    q = deque([root])\n    levels: list[list[int]] = []\n    while q:\n        level_vals: list[int] = []\n        for _ in range(len(q)):\n            node = q.popleft()\n            level_vals.append(node.val)\n            if node.left: q.append(node.left)\n            if node.right: q.append(node.right)\n        levels.append(level_vals)\n    return levels',
        '{"title":"Level-Order BFS","input":"Root 3 -> [9, 20], 20 -> [15, 7]","expected_output":"[[3], [9, 20], [15, 7]]","walkthrough":"Each while iteration snapshots len(q) to separate depths cleanly."}'::jsonb,
        '{"best":"O(N)","average":"O(N)","worst":"O(N)","notes":"Every node enters and leaves the stack or queue exactly once."}'::jsonb,
        '{"auxiliary":"O(H) DFS stack; O(W) BFS queue where W <= N/2 max tree width","total":"O(N)","notes":"BFS takes O(N) space on complete trees because the bottom level holds ~N/2 nodes."}'::jsonb,
        '["Not capturing len(q) before looping in BFS, mixing multiple tree levels together"]'::jsonb,
        '["Inorder yields sorted keys on a BST; Preorder helps reconstruct a tree when paired with Inorder."]'::jsonb
    );

    t_graph_trav := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-graph-traversal', 'Graph Traversal (BFS, DFS & Topological Sort)',
        'Linear O(V+E) exploration, shortest paths in unweighted graphs via BFS, cycle detection, and DAG ordering.',
        'intermediate', 35, 20, 2,
        'Graph traversal systematically explores reachable vertices from source nodes while guarding against cycles via visited tracking.',
        '["Compute unweighted shortest-path distances using BFS", "Detect cycles and disconnected components with DFS", "Explain Kahn BFS topological sort on Directed Acyclic Graphs (DAGs)"]'::jsonb,
        'Unlike trees, graphs may contain cycles and multiple paths to the same vertex. Marking a vertex visited *when enqueueing* in BFS prevents duplicate queue entries.',
        'BFS expands in concentric distance waves (hop 1, hop 2...), guaranteeing the first time a vertex is reached is via a minimum-edge path.',
        '[{"step_number":1,"title":"Mark Source Visited","detail":"Initialize visited = {start} and queue = deque([(start, 0)])."},{"step_number":2,"title":"Explore Neighbors","detail":"Pop (u, dist); for unvisited v in adj[u], mark visited and enqueue (v, dist + 1)."}]'::jsonb,
        E'FUNCTION bfs_shortest_hops(adj, start, target):\n  q <- deque([(start, 0)]); visited <- {start}\n  WHILE q not empty:\n    (u, dist) <- popleft(q)\n    IF u == target: RETURN dist\n    FOR v IN adj[u]:\n      IF v NOT IN visited: ADD v TO visited; APPEND (v, dist+1) TO q\n  RETURN -1',
        E'from collections import deque\n\ndef bfs_shortest_path(adj: dict[int, list[int]], start: int, target: int) -> int:\n    visited = {start}\n    q = deque([(start, 0)])\n    while q:\n        node, dist = q.popleft()\n        if node == target:\n            return dist\n        for nxt in adj.get(node, []):\n            if nxt not in visited:\n                visited.add(nxt)\n                q.append((nxt, dist + 1))\n    return -1',
        '{"title":"Unweighted Shortest Path via BFS","input":"adj={0:[1,2], 1:[3], 2:[3], 3:[]}, start=0, target=3","expected_output":"2","walkthrough":"0 is at dist 0; 1 and 2 at dist 1; 3 is first discovered from 1 at dist 2."}'::jsonb,
        '{"best":"O(1) if start == target","average":"O(V + E)","worst":"O(V + E)","notes":"Each vertex is enqueued once and each edge is inspected at most twice (undirected) or once (directed)."}'::jsonb,
        '{"auxiliary":"O(V) visited set and queue/recursion stack","total":"O(V + E) including graph","notes":"Iterative DFS or BFS avoids Python recursion limit on large line graphs."}'::jsonb,
        '["Marking visited on popleft() instead of on enqueue(), causing exponential/duplicate queue insertions in dense graphs"]'::jsonb,
        '["BFS guarantees shortest paths ONLY when all edge weights are equal; use Dijkstra for non-negative varying weights."]'::jsonb
    );

    t_dp := pg_temp.seed_learning_topic(
        'ALGORITHMS', 'algo-dp', 'Dynamic Programming (Memoization & Tabulation)',
        'Optimal substructure, overlapping subproblems, top-down caching vs bottom-up state transitions (0/1 Knapsack, Coin Change, LCS).',
        'advanced', 40, 21, 2,
        'Dynamic Programming transforms exponential overlapping-subproblem recursion into polynomial time by storing and reusing each subproblem result once.',
        '["Verify the two DP prerequisites: optimal substructure and overlapping subproblems", "Contrast top-down memoization with bottom-up tabulation", "Formulate 1D/2D recurrence states and space-optimized transitions"]'::jsonb,
        'Identify a minimal state tuple describing a subproblem uniquely, express its value in terms of smaller states, define base cases, and evaluate in topological order (tabulation) or lazily with a cache (memoization).',
        'In 0/1 Knapsack, iterating capacity backward in a 1D dp array prevents reusing the same item multiple times in one iteration.',
        '[{"step_number":1,"title":"Define State","detail":"dp[w] = max value achievable with capacity w."},{"step_number":2,"title":"Base Case","detail":"dp[0..W] = 0."},{"step_number":3,"title":"Transition","detail":"For each item (wt, val), for w from W down to wt: dp[w] = max(dp[w], dp[w - wt] + val)."}]'::jsonb,
        E'FUNCTION knapsack_01(weights, values, W):\n  dp <- array of size W + 1 filled with 0\n  FOR i FROM 0 TO length(weights) - 1:\n    FOR w FROM W DOWN TO weights[i]:\n      dp[w] <- MAX(dp[w], dp[w - weights[i]] + values[i])\n  RETURN dp[W]',
        E'def knapsack_01(weights: list[int], values: list[int], capacity: int) -> int:\n    dp = [0] * (capacity + 1)\n    for wt, val in zip(weights, values):\n        for w in range(capacity, wt - 1, -1):\n            dp[w] = max(dp[w], dp[w - wt] + val)\n    return dp[capacity]\n\nprint(knapsack_01([1, 3, 4], [15, 20, 30], 4))  # 35',
        '{"title":"0/1 Knapsack Space-Optimized DP","input":"weights=[1, 3, 4], values=[15, 20, 30], capacity=4","expected_output":"35","walkthrough":"Combining weight 1 (val 15) + weight 3 (val 20) yields 35, beating single weight 4 (val 30)."}'::jsonb,
        '{"best":"O(N * W) 0/1 Knapsack; O(M * N) LCS","average":"O(states * transition_cost)","worst":"O(N * W) pseudo-polynomial in capacity W","notes":"Number of unique states * work per state gives exact DP complexity."}'::jsonb,
        '{"auxiliary":"O(W) 1D rolling DP (vs O(N * W) 2D table)","total":"O(W)","notes":"Reverse inner loop preserves 0/1 item-once constraint."}'::jsonb,
        '["Iterating capacity forward (0..W) in 1D 0/1 Knapsack — that turns it into Unbounded Knapsack!"]'::jsonb,
        '["Start by writing the clean top-down recursive relation, verify overlapping calls, then memoize or tabulate."]'::jsonb
    );

    -- =========================================================================
    -- PREREQUISITES & RELATED TOPIC LINKS
    -- =========================================================================
    INSERT INTO public.learning_topic_prerequisites (topic_id, prerequisite_topic_id, relationship_type)
    VALUES
        (t_strings, t_arrays, 'related'),
        (t_stacks, t_arrays, 'prerequisite'),
        (t_queues, t_linked, 'related'),
        (t_bst, t_trees, 'prerequisite'),
        (t_heaps, t_trees, 'prerequisite'),
        (t_graphs, t_hash, 'related'),
        (t_searching, t_arrays, 'prerequisite'),
        (t_sorting, t_recursion, 'prerequisite'),
        (t_two_ptr, t_arrays, 'prerequisite'),
        (t_sliding, t_two_ptr, 'prerequisite'),
        (t_dnc, t_recursion, 'prerequisite'),
        (t_greedy, t_sorting, 'prerequisite'),
        (t_backtrack, t_recursion, 'prerequisite'),
        (t_tree_trav, t_trees, 'prerequisite'),
        (t_tree_trav, t_queues, 'prerequisite'),
        (t_graph_trav, t_graphs, 'prerequisite'),
        (t_graph_trav, t_queues, 'prerequisite'),
        (t_dp, t_recursion, 'prerequisite')
    ON CONFLICT (topic_id, prerequisite_topic_id) DO NOTHING;

    -- =========================================================================
    -- PRACTICE EXERCISES ACROSS ALL FOUR SUPPORTED MODES
    -- =========================================================================
    -- Arrays exercises
    PERFORM pg_temp.seed_mcq_exercise(t_arrays, 'multiple_choice', 'Random Access vs Front Insertion',
        'Why does accessing arr[k] take O(1) time while list.insert(0, x) takes O(N) time in a contiguous dynamic array?', NULL, 'easy', 1,
        'arr[k] uses direct base + k * stride address calculation, whereas insert(0, x) must shift all N existing elements right.',
        'insert(0, x) recalculates every element hash value.',
        'arr[k] uses binary search internally.',
        'Python lists are singly linked lists.',
        'A', 'Contiguous arrays compute any index address in O(1), while inserting at index 0 requires shifting N elements to maintain contiguity.');
    PERFORM pg_temp.seed_mcq_exercise(t_arrays, 'output_prediction', 'Prefix Sum Query Output',
        'What does the Python snippet print?',
        E'nums = [4, -1, 6, 2]\nprefix = [0]\nfor x in nums:\n    prefix.append(prefix[-1] + x)\nprint(prefix[3] - prefix[1])',
        'easy', 2, '9', '5', '7', '11',
        'B', 'prefix = [0, 4, 3, 9, 11]. prefix[3] - prefix[1] = 9 - 4 = 5 (sum of nums[1] + nums[2] = -1 + 6).');
    PERFORM pg_temp.seed_manual_exercise(t_arrays, 'Product of Array Except Self (Manual Practice)',
        'Given an integer list nums, describe and implement a Python function returning answer[i] equal to the product of all elements except nums[i] in O(N) time without division.',
        'List of integers nums (length >= 2)',
        '[{"input":"[1, 2, 3, 4]","expected_output":"[24, 12, 8, 6]","explanation":"Prefix products [1,1,2,6] * Suffix products [24,12,4,1]."}]'::jsonb,
        'medium', 3,
        E'def product_except_self(nums: list[int]) -> list[int]:\n    n = len(nums)\n    out = [1] * n\n    left = 1\n    for i in range(n):\n        out[i] = left\n        left *= nums[i]\n    right = 1\n    for i in range(n - 1, -1, -1):\n        out[i] *= right\n        right *= nums[i]\n    return out',
        'Two linear passes accumulate prefix products from left and suffix products from right in O(N) time and O(1) extra space beyond output.');

    -- Strings
    PERFORM pg_temp.seed_mcq_exercise(t_strings, 'multiple_choice', 'String Building Complexity',
        'In Python, what is the worst-case time complexity of building a length-N string by calling s = s + ch inside an N-iteration loop?', NULL, 'easy', 1,
        'O(1)', 'O(log N)', 'O(N)', 'O(N^2)',
        'D', 'Because Python strings are immutable, each += copies all characters accumulated so far: 1 + 2 + ... + N = O(N^2).');
    PERFORM pg_temp.seed_mcq_exercise(t_strings, 'code_reading', 'Anagram Counter Logic',
        'What does this code return when called as check("listen", "silent")?',
        E'def check(a: str, b: str) -> bool:\n    if len(a) != len(b): return False\n    counts = {}\n    for ch in a: counts[ch] = counts.get(ch, 0) + 1\n    for ch in b:\n        counts[ch] = counts.get(ch, 0) - 1\n        if counts[ch] < 0: return False\n    return True',
        'easy', 2, 'True', 'False', 'Raises KeyError', 'Returns None',
        'A', 'Lengths match (6 == 6) and every character count balances cleanly to 0, returning True in O(N) time.');

    -- Linked Lists
    PERFORM pg_temp.seed_mcq_exercise(t_linked, 'multiple_choice', 'Head Insertion Complexity',
        'What is the time complexity of inserting a new node at the head of a singly linked list?', NULL, 'easy', 1,
        'O(1)', 'O(log N)', 'O(N)', 'O(N log N)',
        'A', 'Pointing new_node.next = head and updating head = new_node takes constant O(1) pointer operations.');
    PERFORM pg_temp.seed_mcq_exercise(t_linked, 'code_reading', 'Fast/Slow Pointer Outcome',
        'In a cycle-free list 10 -> 20 -> 30 -> 40 -> 50 -> None, what value does slow.val hold when the loop ends?',
        E'slow = fast = head\nwhile fast and fast.next:\n    slow = slow.next\n    fast = fast.next.next',
        'medium', 2, '20', '30', '40', '50',
        'B', 'Starts at 10/10 -> 20/30 -> 30/50; fast.next is None so loop terminates with slow at middle node 30.');

    -- Stacks & Queues & Hash Tables & Trees & BST & Heaps & Graphs
    PERFORM pg_temp.seed_mcq_exercise(t_stacks, 'output_prediction', 'LIFO Stack Trace',
        'What is printed by the following Python stack operations?',
        E'st = []\nfor x in [3, 6, 9]:\n    st.append(x)\nst.pop()\nst.append(12)\nprint(st[-1], len(st))',
        'easy', 1, '9 3', '12 3', '12 4', '6 2',
        'B', 'Stack goes [3,6,9] -> pop 9 -> [3,6] -> push 12 -> [3,6,12]. Top is 12 and length is 3.');
    PERFORM pg_temp.seed_mcq_exercise(t_stacks, 'multiple_choice', 'Monotonic Stack Amortization',
        'Why is the Next Greater Element monotonic stack algorithm O(N) overall rather than O(N^2) despite the inner while loop?', NULL, 'medium', 2,
        'Because the input must be sorted first.',
        'Because each element is pushed onto the stack once and popped at most once across the entire traversal.',
        'Because the inner while loop runs at most log N times.',
        'Because Python optimizes nested loops automatically.',
        'B', 'Amortized aggregate analysis: at most N pushes and N pops occur in total, giving O(N).');

    PERFORM pg_temp.seed_mcq_exercise(t_queues, 'multiple_choice', 'Python Queue Data Structure Choice',
        'Which Python standard-library structure guarantees O(1) removals from the front of a queue?', NULL, 'easy', 1,
        'list.pop(0)', 'collections.deque.popleft()', 'set.pop()', 'tuple slicing',
        'B', 'collections.deque supports O(1) append and popleft, whereas list.pop(0) shifts all elements in O(N).');

    PERFORM pg_temp.seed_mcq_exercise(t_hash, 'multiple_choice', 'Dictionary Key Constraint',
        'Which of the following can safely be used as a key in a Python dict?', NULL, 'easy', 1,
        '[1, 2, 3]', '{"a": 1}', '(1, "py")', '{1, 2}',
        'C', 'Dictionary keys must be immutable/hashable. Tuples of immutable values are hashable, while lists, dicts, and sets are mutable.');
    PERFORM pg_temp.seed_mcq_exercise(t_hash, 'code_reading', 'Frequency Duplicate Check',
        'What is the time complexity of finding the first duplicate via a hash set in an array of N integers (expected)?',
        E'seen = set()\nfor x in nums:\n    if x in seen:\n        return x\n    seen.add(x)',
        'easy', 2, 'O(1)', 'O(log N)', 'O(N)', 'O(N^2)',
        'C', 'Single pass of N elements with expected O(1) set lookup/insert per step takes O(N) average time.');

    PERFORM pg_temp.seed_mcq_exercise(t_trees, 'multiple_choice', 'Binary Tree Edge Count',
        'Every non-empty tree with N nodes has exactly how many edges?', NULL, 'easy', 1,
        'N edges', 'N - 1 edges', 'N + 1 edges', '2 * N edges',
        'B', 'Every node except the root has exactly 1 incoming parent edge, totaling N - 1 edges.');

    PERFORM pg_temp.seed_mcq_exercise(t_bst, 'multiple_choice', 'BST Worst-Case Search Complexity',
        'What is the worst-case time complexity to search in an unbalanced BST formed by inserting [1, 2, 3, ..., N] in sorted order?', NULL, 'easy', 1,
        'O(1)', 'O(log N)', 'O(N)', 'O(N log N)',
        'C', 'Inserting sorted keys into an unbalanced BST produces a right-skewed chain of height N, degrading search to O(N).');
    PERFORM pg_temp.seed_mcq_exercise(t_bst, 'code_reading', 'Inorder Traversal Order',
        'For any valid Binary Search Tree, visiting left subtree, then node.val, then right subtree outputs keys in what order?',
        E'def inorder(node):\n    if not node: return\n    inorder(node.left)\n    print(node.val)\n    inorder(node.right)',
        'easy', 2, 'Reverse descending order', 'Level-by-level BFS order', 'Ascending sorted order', 'Insertion order',
        'C', 'Left < Node < Right guarantees inorder traversal emits keys in ascending order.');

    PERFORM pg_temp.seed_mcq_exercise(t_heaps, 'multiple_choice', 'Bottom-Up Heapify Complexity',
        'What is the tightest time complexity of building a binary heap from an unsorted array of N items using Floyd bottom-up heapify (heapq.heapify)?', NULL, 'medium', 1,
        'O(N)', 'O(N log N)', 'O(log N)', 'O(N^2)',
        'A', 'Most nodes sit near the leaves with small sift-down distances; summing work across levels converges to linear O(N) time.');
    PERFORM pg_temp.seed_mcq_exercise(t_heaps, 'output_prediction', 'Python heapq Output',
        'What does this Python snippet print?',
        E'import heapq\nh = [7, 2, 9, 4]\nheapq.heapify(h)\nprint(heapq.heappop(h), heapq.heappop(h))',
        'easy', 2, '9 7', '7 2', '2 4', '4 2',
        'C', 'Python heapq implements a min-heap, so consecutive heappop calls extract the smallest elements: 2 then 4.');

    PERFORM pg_temp.seed_mcq_exercise(t_graphs, 'multiple_choice', 'Sparse Graph Space Efficiency',
        'For a sparse graph with V = 10,000 vertices and E = 20,000 edges, which representation uses asymptotically less memory?', NULL, 'easy', 1,
        'Adjacency Matrix O(V^2)', 'Adjacency List O(V + E)', 'Both require identical O(V^2) space', 'Complete Binary Tree',
        'B', 'An adjacency list uses O(V + E) = ~30k entries, whereas an adjacency matrix requires V^2 = 100,000,000 cells.');

    -- Algorithms exercises
    PERFORM pg_temp.seed_mcq_exercise(t_searching, 'multiple_choice', 'Binary Search Precondition',
        'Which condition is strictly required for standard binary search to guarantee correctness?', NULL, 'easy', 1,
        'Elements must all be distinct.',
        'The array or predicate space must be monotonic / sorted.',
        'Array length must be a power of 2.',
        'All elements must be positive integers.',
        'B', 'Binary search eliminates half the interval only when elements/predicates are ordered monotonically.');
    PERFORM pg_temp.seed_mcq_exercise(t_searching, 'output_prediction', 'Midpoint Steps Count',
        'On a sorted array of 1,000,000 elements, approximately how many comparisons does binary search need in the worst case?', NULL, 'easy', 2,
        '~20 comparisons', '~1,000 comparisons', '~500,000 comparisons', '~100 comparisons',
        'A', 'log2(1,000,000) is ~19.93, so at most ~20 halvings are needed.');

    PERFORM pg_temp.seed_mcq_exercise(t_sorting, 'multiple_choice', 'Merge Sort vs Quick Sort Guarantees',
        'Which statement accurately compares Merge Sort and standard Quick Sort?', NULL, 'medium', 1,
        'Quick Sort guarantees O(N log N) worst-case time while Merge Sort is O(N^2).',
        'Merge Sort guarantees O(N log N) worst-case time and stability, using O(N) auxiliary space.',
        'Merge Sort runs in O(1) extra space on arrays.',
        'Quick Sort is always stable.',
        'B', 'Merge Sort guarantees O(N log N) worst-case time and stability with O(N) auxiliary buffer; Quick Sort has O(N^2) worst case.');
    PERFORM pg_temp.seed_mcq_exercise(t_sorting, 'code_reading', 'Merge Stability Detail',
        'Why does using `left[i] <= right[j]` instead of `<` matter when merging sorted subarrays?',
        E'if left[i] <= right[j]:\n    merged.append(left[i])',
        'medium', 2, 'It avoids IndexError.', 'It preserves relative order of equal elements (stability).', 'It improves worst-case time to O(N).', 'It sorts in descending order.',
        'B', 'Taking from the left half on ties ensures elements originally earlier remain earlier.');

    PERFORM pg_temp.seed_mcq_exercise(t_recursion, 'output_prediction', 'Binary Exponentiation Trace',
        'How many recursive calls to fast_pow execute for fast_pow(2, 8) including the initial call (when base case exp==0 returns)?',
        E'def fast_pow(x, n):\n    if n == 0: return 1\n    h = fast_pow(x, n // 2)\n    return h * h if n % 2 == 0 else x * h * h',
        'easy', 1, '8 calls', '5 calls', '9 calls', '2 calls',
        'B', 'n progresses: 8 -> 4 -> 2 -> 1 -> 0 (5 calls total), O(log N).');

    PERFORM pg_temp.seed_mcq_exercise(t_two_ptr, 'multiple_choice', 'Two-Pointer Precondition',
        'Why does opposite-end sum shrinking (left++ if sum < target, right-- if sum > target) fail on unsorted arrays?', NULL, 'easy', 1,
        'Because Python cannot index unsorted arrays.',
        'Moving left rightward might decrease the sum and moving right leftward might increase it.',
        'Two pointers always takes O(N^2) time.',
        'It only works on even-length arrays.',
        'B', 'Monotonic elimination depends on sorted ordering so left++ strictly non-decreases and right-- strictly non-increases the sum.');

    PERFORM pg_temp.seed_mcq_exercise(t_sliding, 'output_prediction', 'Fixed Window Update',
        'What does this sliding window code print?',
        E'nums = [1, 4, 2, 10, 2, 3]\nw = sum(nums[:3])\nbest = w\nfor r in range(3, len(nums)):\n    w += nums[r] - nums[r - 3]\n    best = max(best, w)\nprint(best)',
        'easy', 1, '15', '16', '14', '12',
        'B', 'Subarray [4, 2, 10] has sum 16, which is larger than [1,4,2]=7, [2,10,2]=14, [10,2,3]=15.');
    PERFORM pg_temp.seed_mcq_exercise(t_sliding, 'multiple_choice', 'Negative Numbers & Variable Windows',
        'When finding the longest subarray with sum == K, if the array contains negative numbers, what happens to the standard shrinking two-pointer sliding window?', NULL, 'medium', 2,
        'It continues to work in O(N) without modification.',
        'It breaks because shrinking left might increase the sum, violating monotonicity; use prefix sums + hash map instead.',
        'It becomes O(log N).',
        'It works if you sort the array first.',
        'B', 'Negative elements prevent monotonic window shrinking; prefix-sum differences with a hash map handle arbitrary integers in O(N).');

    PERFORM pg_temp.seed_mcq_exercise(t_dnc, 'multiple_choice', 'Divide and Conquer vs Dynamic Programming',
        'What key property distinguishes Dynamic Programming from Divide and Conquer?', NULL, 'medium', 1,
        'Divide and Conquer cannot use recursion.',
        'DP solves problems with overlapping subproblems by caching results, whereas Divide and Conquer splits into independent subproblems.',
        'DP always uses less memory than Divide and Conquer.',
        'Divide and Conquer has exponential complexity.',
        'B', 'Independent subproblems belong to Divide and Conquer; overlapping subproblems justify DP memoization/tabulation.');

    PERFORM pg_temp.seed_mcq_exercise(t_greedy, 'multiple_choice', 'Greedy Choice Validity',
        'For Interval Scheduling (maximum number of non-overlapping intervals), which sorting criterion guarantees an optimal greedy solution?', NULL, 'medium', 1,
        'Sort by shortest duration.', 'Sort by earliest start time.', 'Sort by earliest end/finish time.', 'Sort by longest duration.',
        'C', 'Choosing the interval with the earliest end time always leaves maximum remaining room for subsequent intervals.');
    PERFORM pg_temp.seed_mcq_exercise(t_greedy, 'multiple_choice', 'Greedy Failure Case',
        'Why does sorting items by value/weight ratio fail for the 0/1 Knapsack problem?', NULL, 'medium', 2,
        'Because items cannot be split fractionally; taking a high-ratio item may waste remaining capacity that two other items could fill better.',
        'Because sorting takes O(N log N).',
        'Because weights cannot be integers.',
        'It actually always succeeds for 0/1 Knapsack.',
        'A', 'In 0/1 Knapsack items are indivisible; greedy works for Fractional Knapsack, while 0/1 requires DP.');

    PERFORM pg_temp.seed_mcq_exercise(t_backtrack, 'code_reading', 'Backtracking State Cleanup',
        'Why is `path.pop()` essential after the recursive call in backtracking?',
        E'path.append(choice)\ndfs(next_idx)\npath.pop()',
        'easy', 1,
        'To prevent stack overflow.',
        'To undo the current choice so sibling branches reuse a clean path state.',
        'To sort the final results.',
        'To convert list to tuple.',
        'B', 'Because path is mutated in place, popping restores the state before exploring the next candidate.');

    PERFORM pg_temp.seed_mcq_exercise(t_tree_trav, 'output_prediction', 'Preorder Traversal Sequence',
        'Given root 1 with left child 2 (children 4, 5) and right child 3, what is the Preorder (Node, Left, Right) sequence?', NULL, 'easy', 1,
        '4, 2, 5, 1, 3', '1, 2, 4, 5, 3', '4, 5, 2, 3, 1', '1, 2, 3, 4, 5',
        'B', 'Preorder visits root 1 -> left subtree (2 -> 4 -> 5) -> right subtree (3) = 1, 2, 4, 5, 3.');
    PERFORM pg_temp.seed_mcq_exercise(t_tree_trav, 'multiple_choice', 'BFS Level-Order Space',
        'What is the worst-case auxiliary space complexity of BFS level-order traversal on a complete binary tree with N nodes?', NULL, 'medium', 2,
        'O(1)', 'O(log N)', 'O(N)', 'O(N^2)',
        'C', 'The bottom level of a complete binary tree holds ~N/2 nodes simultaneously in the queue, which is O(N).');

    PERFORM pg_temp.seed_mcq_exercise(t_graph_trav, 'multiple_choice', 'BFS Unweighted Shortest Path',
        'Which traversal guarantees finding the shortest path (fewest edges) from a source vertex in an unweighted graph?', NULL, 'easy', 1,
        'Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Postorder Traversal', 'Heapify',
        'B', 'BFS explores vertices in non-decreasing order of hop distance from the start vertex.');
    PERFORM pg_temp.seed_mcq_exercise(t_graph_trav, 'multiple_choice', 'Graph Traversal Complexity',
        'Using an adjacency list and a visited set, what is the time complexity of BFS/DFS on a connected graph with V vertices and E edges?', NULL, 'easy', 2,
        'O(V * E)', 'O(V + E)', 'O(V^2)', 'O(E log V)',
        'B', 'Each vertex is visited once and each edge is examined a constant number of times -> O(V + E).');

    PERFORM pg_temp.seed_mcq_exercise(t_dp, 'multiple_choice', '0/1 Knapsack 1D Loop Direction',
        'When optimizing 0/1 Knapsack space from a 2D table to a 1D array dp[0..W], why must the capacity loop run backward from W down to wt?', NULL, 'hard', 1,
        'Backward loops run faster in CPU cache.',
        'To ensure dp[w - wt] reflects the previous row (without reusing the current item multiple times).',
        'To sort weights in descending order.',
        'It makes the time complexity O(N).',
        'B', 'Iterating forward overwrites dp[w - wt] with values that may already include the current item, converting 0/1 into Unbounded Knapsack.');
    PERFORM pg_temp.seed_manual_exercise(t_dp, 'Coin Change Minimum Coins (Manual Practice)',
        'Given coin denominations coins and target amount, write a bottom-up Python DP function returning the fewest coins needed to make amount (or -1 if impossible).',
        'coins: list[int], amount: int >= 0',
        '[{"input":"coins = [1, 2, 5], amount = 11","expected_output":"3","explanation":"11 = 5 + 5 + 1 uses 3 coins."},{"input":"coins = [2], amount = 3","expected_output":"-1","explanation":"Cannot form 3 using only 2s."}]'::jsonb,
        'medium', 2,
        E'def coin_change(coins: list[int], amount: int) -> int:\n    INF = amount + 1\n    dp = [INF] * (amount + 1)\n    dp[0] = 0\n    for a in range(1, amount + 1):\n        for c in coins:\n            if c <= a:\n                dp[a] = min(dp[a], dp[a - c] + 1)\n    return dp[amount] if dp[amount] <= amount else -1',
        'Bottom-up tabulation computes optimal minimum coins for every sub-amount 1..amount in O(amount * len(coins)) time and O(amount) space.');
END $$;

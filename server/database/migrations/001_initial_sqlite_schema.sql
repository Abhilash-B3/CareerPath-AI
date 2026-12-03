-- ==============================================================================
-- CareerPath AI — SQLite Migration 001: Complete Relational Schema
-- Description: Local SQLite schema preserving Phases 1–10 domain integrity,
--              strict 6-skill & DS/Algorithm boundaries, local authentication,
--              session & CSRF protection, system settings, and audit logging.
-- ==============================================================================

-- ==============================================================================
-- 1. LOCAL AUTHENTICATION, PROFILES, SESSIONS, SETTINGS & AUDIT LOGS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS profiles (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    full_name TEXT NOT NULL CHECK (length(trim(full_name)) >= 2),
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'admin')),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    last_login_at TEXT,
    student_number TEXT UNIQUE,
    degree TEXT,
    branch TEXT,
    institution TEXT,
    graduation_year INTEGER CHECK (graduation_year IS NULL OR (graduation_year >= 2020 AND graduation_year <= 2040)),
    bio TEXT,
    avatar_url TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_profiles_email ON profiles (email);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles (role);
CREATE INDEX IF NOT EXISTS idx_profiles_student_number ON profiles (student_number);

CREATE TABLE IF NOT EXISTS sessions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    csrf_token TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    revoked_at TEXT,
    ip_address TEXT,
    user_agent TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions (token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);

CREATE TABLE IF NOT EXISTS password_reset_tokens (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expires_at TEXT NOT NULL,
    used_at TEXT,
    requested_by TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_password_reset_tokens_user ON password_reset_tokens (user_id, expires_at);

CREATE TABLE IF NOT EXISTS system_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL,
    description TEXT,
    updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS audit_logs (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    actor_user_id TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT,
    details_json TEXT NOT NULL DEFAULT '{}',
    ip_address TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_time ON audit_logs (actor_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_time ON audit_logs (action, created_at DESC);

-- ==============================================================================
-- 2. SKILLS AND TOPICS HIERARCHY (STRICTLY 6 APPROVED TECHNICAL SKILLS)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS skills (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    skill_code TEXT NOT NULL UNIQUE CHECK (skill_code IN ('SKILL_01', 'SKILL_02', 'SKILL_03', 'SKILL_04', 'SKILL_05', 'SKILL_06')),
    name TEXT NOT NULL UNIQUE CHECK (name IN ('Python', 'OOPs', 'Data Structures', 'Algorithms', 'SQL', 'Web Development')),
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    display_order INTEGER NOT NULL UNIQUE CHECK (display_order >= 1 AND display_order <= 6),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_skills_code ON skills (skill_code);
CREATE INDEX IF NOT EXISTS idx_skills_is_active ON skills (is_active) WHERE is_active = 1;

CREATE TABLE IF NOT EXISTS skill_topics (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    topic_name TEXT NOT NULL CHECK (length(trim(topic_name)) > 0),
    description TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_skill_topic_name UNIQUE (skill_id, topic_name)
);

CREATE INDEX IF NOT EXISTS idx_skill_topics_skill_id ON skill_topics (skill_id);

-- ==============================================================================
-- 3. QUESTION BANK, OPTIONS, SOURCES, REVIEWS & AI GENERATION LOGS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS questions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    topic_id TEXT NOT NULL REFERENCES skill_topics(id) ON DELETE RESTRICT,
    question_text TEXT NOT NULL CHECK (length(trim(question_text)) > 5),
    question_type TEXT NOT NULL DEFAULT 'multiple_choice' CHECK (question_type IN ('multiple_choice')),
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    explanation TEXT,
    marks REAL NOT NULL DEFAULT 1.0 CHECK (marks > 0),
    source_type TEXT NOT NULL CHECK (source_type IN ('admin_authored', 'curated', 'gemini_generated')),
    verification_status TEXT NOT NULL DEFAULT 'draft' CHECK (verification_status IN ('draft', 'pending_review', 'approved', 'rejected', 'archived')),
    created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    reviewed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    reviewed_at TEXT,
    approved_at TEXT,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_questions_skill_id ON questions (skill_id);
CREATE INDEX IF NOT EXISTS idx_questions_topic_id ON questions (topic_id);
CREATE INDEX IF NOT EXISTS idx_questions_verification_status ON questions (verification_status);
CREATE INDEX IF NOT EXISTS idx_questions_difficulty ON questions (difficulty);
CREATE INDEX IF NOT EXISTS idx_questions_skill_verification ON questions (skill_id, verification_status);
CREATE INDEX IF NOT EXISTS idx_questions_active_approved ON questions (skill_id, difficulty) WHERE is_active = 1 AND verification_status = 'approved';
CREATE INDEX IF NOT EXISTS idx_questions_lower_text ON questions (LOWER(TRIM(question_text)));

CREATE TRIGGER IF NOT EXISTS trg_revert_question_review
AFTER UPDATE OF question_text, topic_id, difficulty, marks ON questions
FOR EACH ROW
WHEN OLD.verification_status = 'approved'
  AND (
    COALESCE(OLD.question_text, '') != COALESCE(NEW.question_text, '')
    OR COALESCE(OLD.topic_id, '') != COALESCE(NEW.topic_id, '')
    OR COALESCE(OLD.difficulty, '') != COALESCE(NEW.difficulty, '')
    OR COALESCE(OLD.marks, 0) != COALESCE(NEW.marks, 0)
  )
BEGIN
    UPDATE questions
    SET verification_status = 'pending_review',
        approved_at = NULL,
        updated_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')
    WHERE id = NEW.id;
END;

CREATE TABLE IF NOT EXISTS question_options (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    option_label TEXT NOT NULL CHECK (option_label IN ('A', 'B', 'C', 'D', 'E', 'F')),
    option_text TEXT NOT NULL CHECK (length(trim(option_text)) > 0),
    is_correct INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
    display_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_question_option_label UNIQUE (question_id, option_label)
);

CREATE INDEX IF NOT EXISTS idx_question_options_question_id ON question_options (question_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_one_correct_option_per_question ON question_options (question_id) WHERE is_correct = 1;

CREATE TABLE IF NOT EXISTS question_sources (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    source_name TEXT NOT NULL,
    source_url TEXT,
    source_type TEXT NOT NULL,
    license_information TEXT,
    attribution_notes TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS question_reviews (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    reviewer_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    review_action TEXT NOT NULL CHECK (review_action IN ('approved', 'rejected', 'edited', 'flagged')),
    review_comments TEXT,
    previous_status TEXT NOT NULL,
    new_status TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_question_reviews_question_id ON question_reviews (question_id);
CREATE INDEX IF NOT EXISTS idx_question_reviews_reviewer_id ON question_reviews (reviewer_id);

CREATE TABLE IF NOT EXISTS question_generation_jobs (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    topic_id TEXT NOT NULL REFERENCES skill_topics(id) ON DELETE RESTRICT,
    requested_count INTEGER NOT NULL CHECK (requested_count >= 1 AND requested_count <= 20),
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    status TEXT NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'processing', 'completed', 'partially_completed', 'failed')),
    requested_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    generated_count INTEGER NOT NULL DEFAULT 0 CHECK (generated_count >= 0),
    accepted_count INTEGER NOT NULL DEFAULT 0 CHECK (accepted_count >= 0),
    rejected_count INTEGER NOT NULL DEFAULT 0 CHECK (rejected_count >= 0),
    error_message TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_question_generation_jobs_skill_id ON question_generation_jobs (skill_id);
CREATE INDEX IF NOT EXISTS idx_question_generation_jobs_status ON question_generation_jobs (status);

CREATE TABLE IF NOT EXISTS ai_generation_logs (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    generation_job_id TEXT NOT NULL REFERENCES question_generation_jobs(id) ON DELETE CASCADE,
    model_name TEXT NOT NULL,
    request_metadata TEXT NOT NULL DEFAULT '{}',
    validation_result TEXT NOT NULL DEFAULT '{}',
    duplicate_count INTEGER NOT NULL DEFAULT 0 CHECK (duplicate_count >= 0),
    invalid_count INTEGER NOT NULL DEFAULT 0 CHECK (invalid_count >= 0),
    error_message TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_ai_generation_logs_job_id ON ai_generation_logs (generation_job_id);

-- ==============================================================================
-- 4. ASSESSMENT CONFIGURATION, TEMPLATES, ATTEMPTS & SNAPSHOTS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS assessment_skill_config (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    skill_id TEXT NOT NULL UNIQUE REFERENCES skills(id) ON DELETE RESTRICT,
    minimum_questions INTEGER NOT NULL CHECK (minimum_questions >= 8 AND minimum_questions <= 10),
    maximum_questions INTEGER NOT NULL CHECK (maximum_questions >= 8 AND maximum_questions <= 10 AND maximum_questions >= minimum_questions),
    default_questions INTEGER NOT NULL CHECK (default_questions >= 8 AND default_questions <= 10),
    is_required INTEGER NOT NULL DEFAULT 1 CHECK (is_required = 1),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS assessments (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    assessment_name TEXT NOT NULL CHECK (length(trim(assessment_name)) > 2),
    assessment_type TEXT NOT NULL CHECK (assessment_type IN ('pre', 'post', 'practice')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'active', 'inactive', 'archived')),
    duration_minutes INTEGER NOT NULL DEFAULT 60 CHECK (duration_minutes >= 30 AND duration_minutes <= 180),
    description TEXT,
    passing_percentage REAL NOT NULL DEFAULT 60.0 CHECK (passing_percentage >= 1 AND passing_percentage <= 100),
    max_attempts INTEGER CHECK (max_attempts IS NULL OR max_attempts >= 1),
    published_at TEXT,
    learning_cycle_key TEXT,
    paired_pre_assessment_id TEXT REFERENCES assessments(id) ON DELETE SET NULL,
    created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_assessments_status_type ON assessments (status, assessment_type);
CREATE INDEX IF NOT EXISTS idx_assessments_learning_cycle_key ON assessments (learning_cycle_key) WHERE learning_cycle_key IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_assessments_paired_pre ON assessments (paired_pre_assessment_id) WHERE paired_pre_assessment_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS assessment_skill_assignments (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE CASCADE,
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    question_count INTEGER NOT NULL CHECK (question_count >= 8 AND question_count <= 10),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_assessment_skill UNIQUE (assessment_id, skill_id)
);

CREATE INDEX IF NOT EXISTS idx_assessment_skill_assignments_assessment_id ON assessment_skill_assignments (assessment_id);
CREATE INDEX IF NOT EXISTS idx_assessment_skill_assignments_skill_id ON assessment_skill_assignments (skill_id);

CREATE TABLE IF NOT EXISTS assessment_attempts (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    assessment_id TEXT NOT NULL REFERENCES assessments(id) ON DELETE RESTRICT,
    student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    attempt_type TEXT NOT NULL CHECK (attempt_type IN ('pre', 'post', 'practice')),
    status TEXT NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'expired', 'cancelled')),
    started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    deadline_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now', '+60 minutes')),
    submitted_at TEXT,
    passing_percentage REAL NOT NULL DEFAULT 60.0 CHECK (passing_percentage >= 1 AND passing_percentage <= 100),
    total_questions INTEGER NOT NULL CHECK (total_questions >= 48 AND total_questions <= 60),
    attempted_questions INTEGER NOT NULL DEFAULT 0 CHECK (attempted_questions >= 0 AND attempted_questions <= total_questions),
    total_marks REAL NOT NULL DEFAULT 0,
    obtained_marks REAL DEFAULT 0,
    percentage REAL,
    is_passed INTEGER CHECK (is_passed IS NULL OR is_passed IN (0, 1)),
    correct_count INTEGER NOT NULL DEFAULT 0 CHECK (correct_count >= 0),
    incorrect_count INTEGER NOT NULL DEFAULT 0 CHECK (incorrect_count >= 0),
    unanswered_count INTEGER NOT NULL DEFAULT 0 CHECK (unanswered_count >= 0),
    skill_results TEXT NOT NULL DEFAULT '[]',
    selection_metadata TEXT NOT NULL DEFAULT '{}',
    finalized_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_active_attempt_per_student ON assessment_attempts (student_id) WHERE status = 'in_progress';
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_student_id ON assessment_attempts (student_id);
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_assessment_id ON assessment_attempts (assessment_id);
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_status ON assessment_attempts (status);
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_student_status ON assessment_attempts (student_id, status, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_assessment_attempts_deadline ON assessment_attempts (status, deadline_at) WHERE status = 'in_progress';

CREATE TABLE IF NOT EXISTS assessment_questions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    assessment_attempt_id TEXT NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
    source_question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE RESTRICT,
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    topic_id TEXT REFERENCES skill_topics(id) ON DELETE SET NULL,
    topic_name TEXT,
    skill_name TEXT,
    difficulty TEXT CHECK (difficulty IS NULL OR difficulty IN ('easy', 'medium', 'hard')),
    question_snapshot TEXT NOT NULL,
    option_snapshot TEXT NOT NULL,
    correct_answer_snapshot TEXT NOT NULL,
    marks_snapshot REAL NOT NULL CHECK (marks_snapshot > 0),
    display_order INTEGER NOT NULL CHECK (display_order >= 1 AND display_order <= 60),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_attempt_question_order UNIQUE (assessment_attempt_id, display_order),
    CONSTRAINT uq_attempt_source_question UNIQUE (assessment_attempt_id, source_question_id)
);

CREATE INDEX IF NOT EXISTS idx_assessment_questions_attempt_id ON assessment_questions (assessment_attempt_id);
CREATE INDEX IF NOT EXISTS idx_assessment_questions_skill_id ON assessment_questions (skill_id);

CREATE TABLE IF NOT EXISTS student_answers (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    assessment_attempt_id TEXT NOT NULL REFERENCES assessment_attempts(id) ON DELETE CASCADE,
    assessment_question_id TEXT NOT NULL REFERENCES assessment_questions(id) ON DELETE CASCADE,
    selected_option_id TEXT REFERENCES question_options(id) ON DELETE SET NULL,
    selected_option_label TEXT,
    answer_text TEXT,
    is_correct INTEGER CHECK (is_correct IS NULL OR is_correct IN (0, 1)),
    marks_awarded REAL DEFAULT 0.0,
    answered_at TEXT DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_attempt_question_answer UNIQUE (assessment_attempt_id, assessment_question_id)
);

CREATE INDEX IF NOT EXISTS idx_student_answers_attempt_id ON student_answers (assessment_attempt_id);
CREATE INDEX IF NOT EXISTS idx_student_answers_question_id ON student_answers (assessment_question_id);

CREATE TABLE IF NOT EXISTS question_attempt_history (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    question_id TEXT NOT NULL REFERENCES questions(id) ON DELETE RESTRICT,
    first_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    last_seen_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    times_seen INTEGER NOT NULL DEFAULT 1 CHECK (times_seen >= 1),
    times_answered INTEGER NOT NULL DEFAULT 0 CHECK (times_answered >= 0),
    last_attempt_id TEXT REFERENCES assessment_attempts(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_student_question_history UNIQUE (student_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_question_attempt_history_student_question ON question_attempt_history (student_id, question_id);
CREATE INDEX IF NOT EXISTS idx_question_attempt_history_student_last_seen ON question_attempt_history (student_id, last_seen_at DESC);

-- ==============================================================================
-- 5. PRE/POST COMPARISONS, CAREER PROFILES & SKILL-GAP REQUIREMENTS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS assessment_comparisons (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    pre_attempt_id TEXT NOT NULL REFERENCES assessment_attempts(id) ON DELETE RESTRICT,
    post_attempt_id TEXT NOT NULL REFERENCES assessment_attempts(id) ON DELETE RESTRICT,
    learning_cycle_key TEXT,
    pre_percentage REAL NOT NULL,
    post_percentage REAL NOT NULL,
    improvement_percentage_points REAL NOT NULL,
    comparability_status TEXT NOT NULL CHECK (comparability_status IN ('equivalent', 'warning', 'ineligible')),
    comparability_warnings TEXT NOT NULL DEFAULT '[]',
    comparability_details TEXT NOT NULL DEFAULT '{}',
    skill_comparisons TEXT NOT NULL DEFAULT '[]',
    improved_skills TEXT NOT NULL DEFAULT '[]',
    unchanged_skills TEXT NOT NULL DEFAULT '[]',
    declined_skills TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_student_pre_post_pair UNIQUE (student_id, pre_attempt_id, post_attempt_id),
    CONSTRAINT chk_distinct_pre_post_attempts CHECK (pre_attempt_id != post_attempt_id)
);

CREATE INDEX IF NOT EXISTS idx_assessment_comparisons_student ON assessment_comparisons (student_id, created_at DESC);

CREATE TABLE IF NOT EXISTS career_profiles (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    career_code TEXT NOT NULL UNIQUE,
    career_title TEXT NOT NULL CHECK (length(trim(career_title)) >= 2),
    career_description TEXT NOT NULL CHECK (length(trim(career_description)) >= 10),
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    data_source TEXT NOT NULL DEFAULT 'Curated Project Reference Values (Educational Guidance Only)',
    provenance_notes TEXT,
    last_reviewed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS career_skill_requirements (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    career_profile_id TEXT NOT NULL REFERENCES career_profiles(id) ON DELETE CASCADE,
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    target_proficiency REAL NOT NULL CHECK (target_proficiency >= 0 AND target_proficiency <= 100),
    importance_weight REAL NOT NULL DEFAULT 1.0 CHECK (importance_weight > 0 AND importance_weight <= 5.0),
    importance_tier TEXT NOT NULL DEFAULT 'core' CHECK (importance_tier IN ('critical', 'core', 'supporting')),
    evidence_rationale TEXT,
    data_source TEXT NOT NULL DEFAULT 'Curated Project Reference Values (Educational Guidance Only)',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_career_skill_requirement UNIQUE (career_profile_id, skill_id)
);

CREATE INDEX IF NOT EXISTS idx_career_skill_req_profile ON career_skill_requirements (career_profile_id);
CREATE INDEX IF NOT EXISTS idx_career_skill_req_skill ON career_skill_requirements (skill_id);

-- ==============================================================================
-- 6. ALGORITHM LEARNING MODULE (BOUNDED STRICTLY TO SKILL_03 & SKILL_04)
-- ==============================================================================

CREATE TABLE IF NOT EXISTS learning_categories (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    category_code TEXT NOT NULL UNIQUE CHECK (category_code IN ('DATA_STRUCTURES', 'ALGORITHMS')),
    name TEXT NOT NULL UNIQUE CHECK (name IN ('Data Structures', 'Algorithms')),
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    description TEXT NOT NULL,
    display_order INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS learning_topics (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    category_id TEXT NOT NULL REFERENCES learning_categories(id) ON DELETE RESTRICT,
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL CHECK (length(trim(title)) >= 2),
    short_description TEXT NOT NULL CHECK (length(trim(short_description)) >= 10),
    difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
    estimated_minutes INTEGER NOT NULL DEFAULT 25 CHECK (estimated_minutes >= 5 AND estimated_minutes <= 240),
    display_order INTEGER NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'published', 'archived')),
    required_exercises_count INTEGER NOT NULL DEFAULT 2 CHECK (required_exercises_count >= 0 AND required_exercises_count <= 20),
    source_attribution TEXT NOT NULL DEFAULT 'CareerPath AI Institutional Curriculum',
    license_notes TEXT DEFAULT 'Original educational curriculum authored for CareerPath AI',
    ai_assisted INTEGER NOT NULL DEFAULT 0 CHECK (ai_assisted IN (0, 1)),
    created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    reviewed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    reviewed_at TEXT,
    published_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_learning_topics_category ON learning_topics (category_id, display_order);
CREATE INDEX IF NOT EXISTS idx_learning_topics_status ON learning_topics (status) WHERE status = 'published';
CREATE INDEX IF NOT EXISTS idx_learning_topics_skill ON learning_topics (skill_id);

CREATE TRIGGER IF NOT EXISTS trg_enforce_learning_topic_skill_boundary_ins
BEFORE INSERT ON learning_topics
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN (SELECT skill_id FROM learning_categories WHERE id = NEW.category_id) IS NULL
            THEN RAISE(ABORT, 'Invalid learning category ID.')
        WHEN COALESCE((SELECT skill_code FROM skills WHERE id = NEW.skill_id), '') NOT IN ('SKILL_03', 'SKILL_04')
            THEN RAISE(ABORT, 'Algorithm Learning topics may belong ONLY to Data Structures (SKILL_03) or Algorithms (SKILL_04).')
        WHEN NEW.skill_id != (SELECT skill_id FROM learning_categories WHERE id = NEW.category_id)
            THEN RAISE(ABORT, 'Learning topic skill_id must match its learning category skill_id.')
    END;
END;

CREATE TRIGGER IF NOT EXISTS trg_enforce_learning_topic_skill_boundary_upd
BEFORE UPDATE ON learning_topics
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN (SELECT skill_id FROM learning_categories WHERE id = NEW.category_id) IS NULL
            THEN RAISE(ABORT, 'Invalid learning category ID.')
        WHEN COALESCE((SELECT skill_code FROM skills WHERE id = NEW.skill_id), '') NOT IN ('SKILL_03', 'SKILL_04')
            THEN RAISE(ABORT, 'Algorithm Learning topics may belong ONLY to Data Structures (SKILL_03) or Algorithms (SKILL_04).')
        WHEN NEW.skill_id != (SELECT skill_id FROM learning_categories WHERE id = NEW.category_id)
            THEN RAISE(ABORT, 'Learning topic skill_id must match its learning category skill_id.')
    END;
END;

CREATE TABLE IF NOT EXISTS learning_topic_prerequisites (
    topic_id TEXT NOT NULL REFERENCES learning_topics(id) ON DELETE CASCADE,
    prerequisite_topic_id TEXT NOT NULL REFERENCES learning_topics(id) ON DELETE CASCADE,
    relationship_type TEXT NOT NULL DEFAULT 'prerequisite' CHECK (relationship_type IN ('prerequisite', 'related')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    PRIMARY KEY (topic_id, prerequisite_topic_id),
    CONSTRAINT chk_topic_not_self_prereq CHECK (topic_id != prerequisite_topic_id)
);

CREATE TABLE IF NOT EXISTS learning_lessons (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    topic_id TEXT NOT NULL UNIQUE REFERENCES learning_topics(id) ON DELETE CASCADE,
    introduction TEXT NOT NULL CHECK (length(trim(introduction)) >= 10),
    learning_objectives TEXT NOT NULL DEFAULT '[]',
    concept_explanation TEXT NOT NULL CHECK (length(trim(concept_explanation)) >= 10),
    how_it_works TEXT NOT NULL CHECK (length(trim(how_it_works)) >= 10),
    step_by_step_explanation TEXT NOT NULL DEFAULT '[]',
    pseudocode TEXT NOT NULL,
    python_implementation TEXT NOT NULL,
    worked_example TEXT NOT NULL DEFAULT '{}',
    time_complexity TEXT NOT NULL DEFAULT '{}',
    space_complexity TEXT NOT NULL DEFAULT '{}',
    common_mistakes TEXT NOT NULL DEFAULT '[]',
    important_observations TEXT NOT NULL DEFAULT '[]',
    source_provenance TEXT NOT NULL DEFAULT 'CareerPath AI Institutional Curriculum',
    updated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS learning_exercises (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    topic_id TEXT NOT NULL REFERENCES learning_topics(id) ON DELETE CASCADE,
    skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE RESTRICT,
    exercise_type TEXT NOT NULL CHECK (exercise_type IN ('multiple_choice', 'output_prediction', 'code_reading', 'problem_solving')),
    title TEXT NOT NULL CHECK (length(trim(title)) >= 3),
    question_statement TEXT NOT NULL CHECK (length(trim(question_statement)) >= 5),
    code_snippet TEXT,
    input_format TEXT,
    sample_cases TEXT NOT NULL DEFAULT '[]',
    difficulty TEXT NOT NULL CHECK (difficulty IN ('easy', 'medium', 'hard')),
    evaluation_mode TEXT NOT NULL CHECK (evaluation_mode IN ('objective_key', 'manual_practice')),
    status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'pending_review', 'published', 'archived')),
    display_order INTEGER NOT NULL DEFAULT 1,
    source_provenance TEXT NOT NULL DEFAULT 'CareerPath AI Institutional Curriculum',
    ai_assisted INTEGER NOT NULL DEFAULT 0 CHECK (ai_assisted IN (0, 1)),
    created_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    reviewed_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_learning_exercises_topic_status ON learning_exercises (topic_id, status, display_order);

CREATE TRIGGER IF NOT EXISTS trg_enforce_learning_exercise_skill_ins
BEFORE INSERT ON learning_exercises
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN (SELECT skill_id FROM learning_topics WHERE id = NEW.topic_id) IS NULL
            THEN RAISE(ABORT, 'Parent learning topic not found.')
        WHEN NEW.skill_id != (SELECT skill_id FROM learning_topics WHERE id = NEW.topic_id)
            THEN RAISE(ABORT, 'Learning exercise skill_id must match its topic skill_id.')
    END;
END;

CREATE TRIGGER IF NOT EXISTS trg_enforce_learning_exercise_skill_upd
BEFORE UPDATE ON learning_exercises
FOR EACH ROW
BEGIN
    SELECT CASE
        WHEN (SELECT skill_id FROM learning_topics WHERE id = NEW.topic_id) IS NULL
            THEN RAISE(ABORT, 'Parent learning topic not found.')
        WHEN NEW.skill_id != (SELECT skill_id FROM learning_topics WHERE id = NEW.topic_id)
            THEN RAISE(ABORT, 'Learning exercise skill_id must match its topic skill_id.')
    END;
END;

CREATE TABLE IF NOT EXISTS learning_exercise_options (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    exercise_id TEXT NOT NULL REFERENCES learning_exercises(id) ON DELETE CASCADE,
    option_label TEXT NOT NULL CHECK (option_label IN ('A', 'B', 'C', 'D')),
    option_text TEXT NOT NULL CHECK (length(trim(option_text)) > 0),
    is_correct INTEGER NOT NULL DEFAULT 0 CHECK (is_correct IN (0, 1)),
    display_order INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_learning_exercise_option_label UNIQUE (exercise_id, option_label)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_one_correct_learning_option ON learning_exercise_options (exercise_id) WHERE is_correct = 1;

CREATE TABLE IF NOT EXISTS learning_exercise_keys (
    exercise_id TEXT PRIMARY KEY REFERENCES learning_exercises(id) ON DELETE CASCADE,
    expected_answer_text TEXT,
    case_sensitive INTEGER NOT NULL DEFAULT 0 CHECK (case_sensitive IN (0, 1)),
    reference_solution_python TEXT,
    explanation TEXT NOT NULL CHECK (length(trim(explanation)) >= 5),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS learning_content_reviews (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    entity_type TEXT NOT NULL CHECK (entity_type IN ('topic', 'exercise')),
    entity_id TEXT NOT NULL,
    reviewer_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE RESTRICT,
    action TEXT NOT NULL CHECK (action IN ('submitted_for_review', 'published', 'unpublished', 'archived', 'rejected', 'edited')),
    comments TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_learning_content_reviews_entity ON learning_content_reviews (entity_type, entity_id, created_at DESC);

CREATE TABLE IF NOT EXISTS student_topic_progress (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    topic_id TEXT NOT NULL REFERENCES learning_topics(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed')),
    lesson_read INTEGER NOT NULL DEFAULT 0 CHECK (lesson_read IN (0, 1)),
    lesson_read_at TEXT,
    started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    last_accessed_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    completed_at TEXT,
    exercises_attempted_count INTEGER NOT NULL DEFAULT 0 CHECK (exercises_attempted_count >= 0),
    exercises_correct_count INTEGER NOT NULL DEFAULT 0 CHECK (exercises_correct_count >= 0),
    exercises_completed_count INTEGER NOT NULL DEFAULT 0 CHECK (exercises_completed_count >= 0),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_student_topic_progress UNIQUE (student_id, topic_id)
);

CREATE INDEX IF NOT EXISTS idx_student_topic_progress_student ON student_topic_progress (student_id, last_accessed_at DESC);

CREATE TABLE IF NOT EXISTS student_exercise_attempts (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    topic_id TEXT NOT NULL REFERENCES learning_topics(id) ON DELETE RESTRICT,
    exercise_id TEXT NOT NULL REFERENCES learning_exercises(id) ON DELETE RESTRICT,
    exercise_snapshot TEXT NOT NULL,
    submitted_option_id TEXT,
    submitted_answer_text TEXT,
    evaluation_mode TEXT NOT NULL CHECK (evaluation_mode IN ('objective_key', 'manual_practice')),
    is_correct INTEGER CHECK (is_correct IS NULL OR is_correct IN (0, 1)),
    is_completed INTEGER NOT NULL DEFAULT 1 CHECK (is_completed IN (0, 1)),
    feedback_explanation TEXT NOT NULL,
    attempted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_student_exercise_attempts_student_topic ON student_exercise_attempts (student_id, topic_id, attempted_at DESC);
CREATE INDEX IF NOT EXISTS idx_student_exercise_attempts_exercise ON student_exercise_attempts (student_id, exercise_id, attempted_at DESC);

-- ==============================================================================
-- 7. ML REGISTRY, TRAINING RUNS, EVALUATIONS, XAI PREDICTIONS & ROADMAPS
-- ==============================================================================

CREATE TABLE IF NOT EXISTS ml_datasets (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    dataset_identifier TEXT NOT NULL,
    dataset_version TEXT NOT NULL,
    source_name TEXT NOT NULL CHECK (length(trim(source_name)) >= 3),
    source_type TEXT NOT NULL CHECK (source_type IN ('institutional_outcomes', 'licensed_public_dataset', 'curated_authorized_dataset', 'synthetic_test_fixture')),
    license_or_permission TEXT NOT NULL CHECK (length(trim(license_or_permission)) >= 3),
    provenance_notes TEXT,
    label_mapping TEXT NOT NULL DEFAULT '{}',
    total_records INTEGER NOT NULL DEFAULT 0 CHECK (total_records >= 0),
    valid_records INTEGER NOT NULL DEFAULT 0 CHECK (valid_records >= 0),
    class_distribution TEXT NOT NULL DEFAULT '{}',
    validation_status TEXT NOT NULL CHECK (validation_status IN ('ready', 'insufficient_training_data', 'validation_failed')),
    validation_report TEXT NOT NULL DEFAULT '{}',
    is_synthetic_fixture INTEGER NOT NULL DEFAULT 0 CHECK (is_synthetic_fixture IN (0, 1)),
    validated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT uq_ml_dataset_identifier_version UNIQUE (dataset_identifier, dataset_version)
);

CREATE INDEX IF NOT EXISTS idx_ml_datasets_status ON ml_datasets (validation_status, created_at DESC);

CREATE TABLE IF NOT EXISTS ml_training_runs (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    external_run_id TEXT NOT NULL UNIQUE,
    dataset_id TEXT REFERENCES ml_datasets(id) ON DELETE RESTRICT,
    model_type TEXT NOT NULL DEFAULT 'decision_tree_classifier',
    feature_schema_version TEXT NOT NULL DEFAULT 'v1.0.0',
    hyperparameters TEXT NOT NULL DEFAULT '{}',
    status TEXT NOT NULL CHECK (status IN ('pending', 'running', 'completed', 'failed', 'rejected_insufficient_data')),
    error_code TEXT,
    error_message TEXT,
    triggered_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    started_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    completed_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_ml_training_runs_status ON ml_training_runs (status, started_at DESC);

CREATE TABLE IF NOT EXISTS ml_model_versions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    model_version TEXT NOT NULL UNIQUE,
    model_type TEXT NOT NULL DEFAULT 'decision_tree_classifier',
    training_run_id TEXT REFERENCES ml_training_runs(id) ON DELETE RESTRICT,
    dataset_id TEXT REFERENCES ml_datasets(id) ON DELETE RESTRICT,
    dataset_identifier TEXT NOT NULL,
    dataset_version TEXT NOT NULL,
    feature_schema_version TEXT NOT NULL DEFAULT 'v1.0.0',
    target_career_labels TEXT NOT NULL DEFAULT '[]',
    training_config TEXT NOT NULL DEFAULT '{}',
    preprocessing_policy TEXT NOT NULL DEFAULT '{}',
    artifact_location TEXT NOT NULL,
    readiness_status TEXT NOT NULL CHECK (readiness_status IN ('candidate', 'validated', 'rejected', 'retired')),
    is_active INTEGER NOT NULL DEFAULT 0 CHECK (is_active IN (0, 1)),
    is_test_fixture_model INTEGER NOT NULL DEFAULT 0 CHECK (is_test_fixture_model IN (0, 1)),
    trained_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    activated_by TEXT REFERENCES profiles(id) ON DELETE SET NULL,
    activated_at TEXT,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    CONSTRAINT chk_active_requires_validated CHECK (
        is_active = 0 OR (readiness_status = 'validated' AND is_test_fixture_model = 0)
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS uq_ml_single_active_model ON ml_model_versions (is_active) WHERE is_active = 1;
CREATE INDEX IF NOT EXISTS idx_ml_model_versions_trained_at ON ml_model_versions (trained_at DESC);

CREATE TABLE IF NOT EXISTS ml_model_evaluations (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    model_version_id TEXT NOT NULL REFERENCES ml_model_versions(id) ON DELETE CASCADE,
    model_version TEXT NOT NULL UNIQUE,
    sample_count_total INTEGER NOT NULL CHECK (sample_count_total >= 0),
    sample_count_train INTEGER NOT NULL CHECK (sample_count_train >= 0),
    sample_count_test INTEGER NOT NULL CHECK (sample_count_test >= 0),
    split_strategy TEXT NOT NULL,
    accuracy REAL NOT NULL,
    macro_precision REAL NOT NULL,
    macro_recall REAL NOT NULL,
    macro_f1 REAL NOT NULL,
    weighted_f1 REAL NOT NULL,
    balanced_accuracy REAL NOT NULL,
    baseline_model_type TEXT NOT NULL DEFAULT 'DummyClassifier(most_frequent)',
    baseline_accuracy REAL NOT NULL,
    baseline_macro_f1 REAL NOT NULL,
    per_career_metrics TEXT NOT NULL DEFAULT '{}',
    confusion_matrix TEXT NOT NULL DEFAULT '{}',
    cross_validation_summary TEXT NOT NULL DEFAULT '{}',
    evaluation_limitations TEXT NOT NULL DEFAULT '[]',
    readiness_passed INTEGER NOT NULL DEFAULT 0 CHECK (readiness_passed IN (0, 1)),
    evaluated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS ml_predictions (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    external_prediction_id TEXT NOT NULL UNIQUE,
    student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    model_version TEXT NOT NULL,
    model_type TEXT NOT NULL DEFAULT 'decision_tree_classifier',
    feature_schema_version TEXT NOT NULL DEFAULT 'v1.0.0',
    career_profile_id TEXT REFERENCES career_profiles(id) ON DELETE SET NULL,
    predicted_career_code TEXT NOT NULL,
    predicted_career_title TEXT,
    career_mapping_status TEXT NOT NULL DEFAULT 'mapped' CHECK (career_mapping_status IN ('mapped', 'partially_supported', 'unmapped')),
    feature_vector_used TEXT NOT NULL,
    model_output_scores TEXT NOT NULL DEFAULT '{}',
    ranked_predictions TEXT NOT NULL DEFAULT '[]',
    explanation_method TEXT NOT NULL,
    imputation_applied INTEGER NOT NULL DEFAULT 0 CHECK (imputation_applied IN (0, 1)),
    disclaimer TEXT NOT NULL,
    predicted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_ml_predictions_student_time ON ml_predictions (student_id, predicted_at DESC);
CREATE INDEX IF NOT EXISTS idx_ml_predictions_model_version ON ml_predictions (model_version, predicted_at DESC);

CREATE TABLE IF NOT EXISTS ml_prediction_explanations (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    prediction_record_id TEXT NOT NULL REFERENCES ml_predictions(id) ON DELETE CASCADE,
    external_prediction_id TEXT NOT NULL UNIQUE,
    student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    model_version TEXT NOT NULL,
    feature_schema_version TEXT NOT NULL DEFAULT 'v1.0.0',
    explanation_method TEXT NOT NULL,
    decision_path TEXT NOT NULL DEFAULT '[]',
    leaf_explanation TEXT NOT NULL DEFAULT '{}',
    global_feature_importance TEXT NOT NULL DEFAULT '[]',
    shap_explanation TEXT,
    plain_language_summary TEXT,
    plain_language_source TEXT NOT NULL DEFAULT 'none' CHECK (plain_language_source IN ('none', 'gemini_grounded')),
    limitations TEXT NOT NULL DEFAULT '[]',
    career_gap_snapshot TEXT,
    recommended_learning_topics TEXT NOT NULL DEFAULT '[]',
    explanation_timestamp TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_ml_explanations_student_time ON ml_prediction_explanations (student_id, explanation_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_ml_explanations_model_version ON ml_prediction_explanations (model_version);

CREATE TABLE IF NOT EXISTS student_learning_roadmaps (
    id TEXT PRIMARY KEY DEFAULT (lower(hex(randomblob(4))||'-'||hex(randomblob(2))||'-4'||substr(hex(randomblob(2)),2)||'-8'||substr(hex(randomblob(2)),2)||'-'||hex(randomblob(6)))),
    student_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
    trigger_reason TEXT NOT NULL DEFAULT 'manual_refresh' CHECK (
        trigger_reason IN (
            'manual_refresh',
            'assessment_completed',
            'career_target_selected',
            'learning_progress_updated'
        )
    ),
    evidence_status TEXT NOT NULL CHECK (evidence_status IN ('insufficient_evidence', 'partial_evidence', 'ready')),
    target_career_profile_id TEXT REFERENCES career_profiles(id) ON DELETE SET NULL,
    target_career_code TEXT,
    target_career_title TEXT,
    target_career_source TEXT,
    overall_progress_percentage REAL NOT NULL DEFAULT 0 CHECK (overall_progress_percentage >= 0 AND overall_progress_percentage <= 100),
    completed_milestones_count INTEGER NOT NULL DEFAULT 0 CHECK (completed_milestones_count >= 0),
    total_milestones_count INTEGER NOT NULL DEFAULT 0 CHECK (total_milestones_count >= 0),
    evidence_snapshot TEXT NOT NULL DEFAULT '{}',
    skill_tracks TEXT NOT NULL DEFAULT '[]',
    milestones TEXT NOT NULL DEFAULT '[]',
    plain_language_summary TEXT,
    plain_language_source TEXT NOT NULL DEFAULT 'none' CHECK (plain_language_source IN ('none', 'gemini_grounded')),
    is_current INTEGER NOT NULL DEFAULT 1 CHECK (is_current IN (0, 1)),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_student_learning_roadmaps_student_time ON student_learning_roadmaps (student_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS uq_student_current_learning_roadmap ON student_learning_roadmaps (student_id) WHERE is_current = 1;

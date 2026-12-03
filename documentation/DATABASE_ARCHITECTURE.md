# CareerPath AI — Database Architecture Specification
## Phase 2: Supabase PostgreSQL Relational Schema

### 1. Architectural Overview & Design Philosophy

CareerPath AI requires an industrial-grade, relational PostgreSQL database foundation capable of supporting standardized technical skill assessments, transparent career guidance, question curation auditability, and question-repeat prevention.

The database architecture is designed with the following core principles:
1. **Strict Six-Skill Invariant**: The database strictly permits **only six technical skills**: Python, OOPs, Data Structures, Algorithms, SQL, and Web Development. Unapproved subjects (such as C, C++, Java, aptitude, OS, or computer networks) are prevented via database CHECK constraints and foreign-key restrictions.
2. **Assessment Boundary Quotas**: Every complete assessment mandates **8 to 10 questions per skill**, totaling **48 to 60 questions per attempt**. Enforced via database CHECK constraints on `assessment_skill_config` and `assessment_attempts`.
3. **Immutable Attempt Snapshots**: Historical student assessments must remain immutable even if the master question in the question bank is updated or re-worded later. The `assessment_questions` table captures complete JSON snapshots of the question prompt, options, and scoring weights at the instant the attempt is launched.
4. **Repeat Prevention & History Tracking**: The `question_attempt_history` table records every time a student views or answers a question, enabling future assessment generation algorithms to enforce a 30-day cooldown and exclude questions from the student's 3 most recent attempts.
5. **Zero-Trust Privilege Separation**: Correct answers (`is_correct`, `correct_answer_snapshot`) are locked behind server-side access and Row Level Security, preventing client-side examination leaks.

---

### 2. Entity Relationship Overview

```
                                 auth.users (Supabase Auth)
                                      │
                                      ▼ (1:1 cascade)
                                   profiles
                                  /   │   \
            ┌────────────────────┘    │    └───────────────────────┐
            ▼ (1:N)                   ▼ (1:N)                      ▼ (1:N)
   assessment_attempts        question_reviews            question_generation_jobs
        │         │                   │                            │
        │ (1:N)   │ (1:N)             ▼ (N:1)                      ▼ (1:N)
        │         ▼              questions ───────────────► ai_generation_logs
        │   student_answers       │      ▲
        │         │               │ (1:N)│ (N:1)
        ▼ (1:N)   │ (N:1)         ▼      │
   assessment_questions ───► question_options
        ▲                         │
        │                         ▼ (1:N)
        │                  question_sources
        │
   skills (Strict 6 Permitted)
   ├──► skill_topics (Subdivisions of the 6 skills)
   ├──► assessment_skill_config (8-10 min/max quota constraints)
   ├──► assessment_skill_assignments
   └──► question_attempt_history (student_id + question_id cooldown)
```

---

### 3. Detailed Table Specifications (16 Relational Tables)

#### Group A: User & Identity Foundation

##### 1. `profiles`
Represents student and administrator academic profiles. Passwords and credentials are never stored in this table (managed exclusively by Supabase Auth).
- `id` (UUID, PK): References `auth.users(id)` ON DELETE CASCADE.
- `full_name` (TEXT, NOT NULL): Legal student or faculty name.
- `role` (TEXT, NOT NULL): `'student'` or `'admin'`.
- `student_number` (TEXT, UNIQUE, NULLABLE): University roll / registration number.
- `degree` (TEXT): Degree program (e.g. B.Tech, B.E., M.Tech).
- `branch` (TEXT): Academic department (e.g. Computer Science, Information Technology).
- `graduation_year` (INTEGER): Graduation cohort year (2020–2040).
- `created_at` / `updated_at` (TIMESTAMPTZ).

---

#### Group B: Skills & Topics Catalog

##### 2. `skills`
Master catalog of the exactly six approved technical domains.
- `id` (UUID, PK, DEFAULT gen_random_uuid()).
- `skill_code` (TEXT, NOT NULL, UNIQUE): Restricted to `('SKILL_01', 'SKILL_02', 'SKILL_03', 'SKILL_04', 'SKILL_05', 'SKILL_06')`.
- `name` (TEXT, NOT NULL, UNIQUE): Restricted to `('Python', 'OOPs', 'Data Structures', 'Algorithms', 'SQL', 'Web Development')`.
- `description` (TEXT): Domain description and academic scope.
- `is_active` (BOOLEAN, DEFAULT true).
- `display_order` (INTEGER, UNIQUE): 1 through 6.
- `created_at` / `updated_at` (TIMESTAMPTZ).

##### 3. `skill_topics`
Topical subdivisions belonging strictly to one of the six permitted skills.
- `id` (UUID, PK).
- `skill_id` (UUID, NOT NULL): FK references `skills(id)` ON DELETE RESTRICT.
- `topic_name` (TEXT, NOT NULL): Topic title.
- `description` (TEXT): Topic syllabus coverage.
- `is_active` (BOOLEAN, DEFAULT true).
- `display_order` (INTEGER, DEFAULT 0).
- `created_at` / `updated_at` (TIMESTAMPTZ).
- *Constraint*: `UNIQUE (skill_id, topic_name)`.

---

#### Group C: Question Bank & Options

##### 4. `questions`
Verified technical items mapped to the 6 approved skills and their approved topics.
- `id` (UUID, PK).
- `skill_id` (UUID, NOT NULL): FK references `skills(id)` ON DELETE RESTRICT.
- `topic_id` (UUID, NOT NULL): FK references `skill_topics(id)` ON DELETE RESTRICT.
- `question_text` (TEXT, NOT NULL): Full question formulation.
- `question_type` (TEXT, NOT NULL): `'multiple_choice'`.
- `difficulty` (TEXT, NOT NULL): `'easy'`, `'medium'`, or `'hard'`.
- `explanation` (TEXT): Pedagogical rationale for the correct answer.
- `marks` (NUMERIC(4,2), DEFAULT 1.00): Credit awarded.
- `source_type` (TEXT, NOT NULL): `'admin_authored'`, `'curated'`, or `'gemini_generated'`.
- `verification_status` (TEXT, NOT NULL): `'draft'`, `'pending_review'`, `'approved'`, `'rejected'`, or `'archived'`.
- `created_by` / `reviewed_by` (UUID, FK references `profiles(id)` ON DELETE SET NULL).
- `reviewed_at` / `approved_at` (TIMESTAMPTZ).
- `is_active` (BOOLEAN, DEFAULT true).
- `created_at` / `updated_at` (TIMESTAMPTZ).

##### 5. `question_options`
Choices for each multiple-choice question.
- `id` (UUID, PK).
- `question_id` (UUID, NOT NULL): FK references `questions(id)` ON DELETE CASCADE.
- `option_label` (TEXT, NOT NULL): `'A'`, `'B'`, `'C'`, `'D'`, `'E'`, or `'F'`.
- `option_text` (TEXT, NOT NULL).
- `is_correct` (BOOLEAN, NOT NULL, DEFAULT false).
- `display_order` (INTEGER, DEFAULT 0).
- `created_at` (TIMESTAMPTZ).
- *Constraint*: `UNIQUE (question_id, option_label)`.
- *Invariant Constraint*: Partial unique index `idx_one_correct_option_per_question` prevents multiple correct options for the same question.

---

#### Group D: Provenance & Review Auditing

##### 6. `question_sources`
Tracks original and licensed provenance for every question item.
- `id` (UUID, PK).
- `question_id` (UUID, NOT NULL): FK references `questions(id)` ON DELETE CASCADE.
- `source_name` (TEXT, NOT NULL).
- `source_url` (TEXT).
- `source_type` (TEXT, NOT NULL).
- `license_information` (TEXT).
- `attribution_notes` (TEXT).
- `created_at` (TIMESTAMPTZ).

##### 7. `question_reviews`
Immutable audit ledger recording peer review actions by faculty.
- `id` (UUID, PK).
- `question_id` (UUID, NOT NULL): FK references `questions(id)` ON DELETE CASCADE.
- `reviewer_id` (UUID, NOT NULL): FK references `profiles(id)`.
- `review_action` (TEXT, NOT NULL): `'approved'`, `'rejected'`, `'edited'`, or `'flagged'`.
- `review_comments` (TEXT).
- `previous_status` / `new_status` (TEXT, NOT NULL).
- `created_at` (TIMESTAMPTZ).

---

#### Group E: AI Question Generation Jobs & Logs

##### 8. `question_generation_jobs`
Tracks asynchronous server-side Gemini question generation batches.
- `id` (UUID, PK).
- `skill_id` (UUID, NOT NULL): FK references `skills(id)` ON DELETE RESTRICT.
- `topic_id` (UUID, NOT NULL): FK references `skill_topics(id)` ON DELETE RESTRICT.
- `requested_count` (INTEGER, NOT NULL): 1 to 20 questions per batch.
- `difficulty` (TEXT, NOT NULL): `'easy'`, `'medium'`, or `'hard'`.
- `status` (TEXT, NOT NULL): `'queued'`, `'processing'`, `'completed'`, `'partially_completed'`, or `'failed'`.
- `requested_by` (UUID, FK references `profiles(id)`).
- `generated_count` / `accepted_count` / `rejected_count` (INTEGER).
- `error_message` (TEXT).
- `created_at` / `updated_at` (TIMESTAMPTZ).

##### 9. `ai_generation_logs`
Operational telemetry for Gemini prompt runs (without exposing credentials).
- `id` (UUID, PK).
- `generation_job_id` (UUID, NOT NULL): FK references `question_generation_jobs(id)` ON DELETE CASCADE.
- `model_name` (TEXT, NOT NULL).
- `request_metadata` (JSONB, NOT NULL, DEFAULT '{}').
- `validation_result` (JSONB, NOT NULL, DEFAULT '{}').
- `duplicate_count` / `invalid_count` (INTEGER).
- `error_message` (TEXT).
- `created_at` (TIMESTAMPTZ).

---

#### Group F: Assessment Configuration & Quotas

##### 10. `assessment_skill_config`
Hard constraints guaranteeing that all 6 skills are evaluated with 8 to 10 questions.
- `id` (UUID, PK).
- `skill_id` (UUID, NOT NULL, UNIQUE): FK references `skills(id)` ON DELETE RESTRICT.
- `minimum_questions` (INTEGER, NOT NULL): CHECK `(minimum_questions >= 8 AND minimum_questions <= 10)`.
- `maximum_questions` (INTEGER, NOT NULL): CHECK `(maximum_questions >= 8 AND maximum_questions <= 10)`.
- `default_questions` (INTEGER, NOT NULL): CHECK `(default_questions >= 8 AND default_questions <= 10)`.
- `is_required` (BOOLEAN, NOT NULL, DEFAULT true): CHECK `(is_required = true)`.
- `created_at` / `updated_at` (TIMESTAMPTZ).

##### 11. `assessments`
Templates for diagnostic exams (Pre-Assessment, Post-Assessment, Practice).
- `id` (UUID, PK).
- `assessment_name` (TEXT, NOT NULL).
- `assessment_type` (TEXT, NOT NULL): `'pre'`, `'post'`, or `'practice'`.
- `status` (TEXT, NOT NULL): `'draft'`, `'active'`, `'inactive'`, or `'archived'`.
- `duration_minutes` (INTEGER, NOT NULL, DEFAULT 60): 30 to 180 minutes.
- `created_by` (UUID, FK references `profiles(id)`).
- `created_at` / `updated_at` (TIMESTAMPTZ).

##### 12. `assessment_skill_assignments`
Enforces that assessments map to the approved skills with specific counts.
- `id` (UUID, PK).
- `assessment_id` (UUID, NOT NULL): FK references `assessments(id)` ON DELETE CASCADE.
- `skill_id` (UUID, NOT NULL): FK references `skills(id)` ON DELETE RESTRICT.
- `question_count` (INTEGER, NOT NULL): CHECK `(question_count >= 8 AND question_count <= 10)`.
- `created_at` (TIMESTAMPTZ).
- *Constraint*: `UNIQUE (assessment_id, skill_id)`.

---

#### Group G: Student Attempts, Snapshots & Repeat Prevention

##### 13. `assessment_attempts`
Records an individual student test attempt.
- `id` (UUID, PK).
- `assessment_id` (UUID, NOT NULL): FK references `assessments(id)`.
- `student_id` (UUID, NOT NULL): FK references `profiles(id)`.
- `attempt_type` (TEXT, NOT NULL): `'pre'`, `'post'`, or `'practice'`.
- `status` (TEXT, NOT NULL): `'in_progress'`, `'submitted'`, `'expired'`, or `'cancelled'`.
- `started_at` / `submitted_at` (TIMESTAMPTZ).
- `total_questions` (INTEGER, NOT NULL): CHECK `(total_questions >= 48 AND total_questions <= 60)`.
- `attempted_questions` (INTEGER, NOT NULL, DEFAULT 0).
- `total_marks` / `obtained_marks` (NUMERIC(6,2)).
- `percentage` (NUMERIC(5,2)).
- `created_at` / `updated_at` (TIMESTAMPTZ).

##### 14. `assessment_questions`
Immutable question snapshots frozen at attempt creation time.
- `id` (UUID, PK).
- `assessment_attempt_id` (UUID, NOT NULL): FK references `assessment_attempts(id)` ON DELETE CASCADE.
- `source_question_id` (UUID, NOT NULL): FK references `questions(id)` ON DELETE RESTRICT.
- `skill_id` (UUID, NOT NULL): FK references `skills(id)` ON DELETE RESTRICT.
- `question_snapshot` (JSONB, NOT NULL): Complete frozen text and formatting.
- `option_snapshot` (JSONB, NOT NULL): Complete frozen option list.
- `correct_answer_snapshot` (TEXT, NOT NULL): Correct key (server-side evaluation only).
- `marks_snapshot` (NUMERIC(4,2), NOT NULL).
- `display_order` (INTEGER, NOT NULL): 1 through 60.
- `created_at` (TIMESTAMPTZ).
- *Constraints*: `UNIQUE (assessment_attempt_id, display_order)` and `UNIQUE (assessment_attempt_id, source_question_id)`.

##### 15. `student_answers`
Student answer submissions per question.
- `id` (UUID, PK).
- `assessment_attempt_id` (UUID, NOT NULL): FK references `assessment_attempts(id)` ON DELETE CASCADE.
- `assessment_question_id` (UUID, NOT NULL): FK references `assessment_questions(id)` ON DELETE CASCADE.
- `selected_option_id` (UUID, NULLABLE): FK references `question_options(id)`.
- `answer_text` (TEXT, NULLABLE).
- `is_correct` (BOOLEAN, NULLABLE).
- `marks_awarded` (NUMERIC(4,2), DEFAULT 0.00).
- `answered_at` (TIMESTAMPTZ).
- `created_at` / `updated_at` (TIMESTAMPTZ).
- *Constraint*: `UNIQUE (assessment_attempt_id, assessment_question_id)`.

##### 16. `question_attempt_history`
Maintains exposure frequency to prevent question repetition.
- `id` (UUID, PK).
- `student_id` (UUID, NOT NULL): FK references `profiles(id)` ON DELETE RESTRICT.
- `question_id` (UUID, NOT NULL): FK references `questions(id)` ON DELETE RESTRICT.
- `first_seen_at` (TIMESTAMPTZ, NOT NULL, DEFAULT NOW()).
- `last_seen_at` (TIMESTAMPTZ, NOT NULL, DEFAULT NOW()).
- `times_seen` (INTEGER, NOT NULL, DEFAULT 1).
- `times_answered` (INTEGER, NOT NULL, DEFAULT 0).
- `last_attempt_id` (UUID, FK references `assessment_attempts(id)` ON DELETE SET NULL).
- `created_at` / `updated_at` (TIMESTAMPTZ).
- *Constraint*: `UNIQUE (student_id, question_id)`.

---

### 4. Repeat Prevention Architecture

When generating an assessment attempt for a student:
1. **Unseen Preference**: The engine first selects questions where no record exists in `question_attempt_history` for `(student_id, question_id)`.
2. **30-Day Cooldown**: If sufficient unseen questions are unavailable, questions where `last_seen_at < NOW() - INTERVAL '30 days'` are eligible.
3. **Recent Attempt Exclusion**: Questions from the student's 3 most recent submitted attempts are strictly excluded.
4. **Quota Guarantee**: If fewer than 8 eligible questions exist in any domain, the engine halts and reports a question shortage—**never fabricating questions or reducing the 8-question quota**.
5. Stored procedure `get_eligible_questions_for_student()` in `003_security_and_indexes.sql` encapsulates this logic.

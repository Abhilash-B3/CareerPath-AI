# CareerPath AI — Question Bank Management Architecture
## Phase 4: Curated Technical Question Repository & Review Lifecycle

This document describes the production-grade Question Bank Management system implemented on top of local SQLite (`server/database/migrations/001_initial_sqlite_schema.sql`) and the Express server.

---

### 1. Strict Six-Skill Boundary

Every question and curriculum topic stored in the database is strictly restricted to the six approved technical domains:
1. `SKILL_01` — **Python**
2. `SKILL_02` — **OOPs**
3. `SKILL_03` — **Data Structures**
4. `SKILL_04` — **Algorithms**
5. `SKILL_05` — **SQL**
6. `SKILL_06` — **Web Development**

Both database-level foreign keys/CHECK constraints (`001_initial_schema.sql`) and `QuestionService.validateSkillAndTopic()` enforce that:
- No unapproved domains (e.g., C, C++, Java, OS, Computer Networks, Aptitude) can be inserted.
- A question's `topic_id` must belong strictly to its `skill_id`.

---

### 2. Question Lifecycle & Re-Review Policy

Questions progress through a controlled verification workflow:
- **`draft`**: Initial state for manually authored questions (`admin_authored` or `curated`). Not eligible for assessment delivery.
- **`pending_review`**: Staging state for AI-generated candidates (`gemini_generated`), submitted drafts, or edited previously-approved questions.
- **`approved`**: Verified by an administrator (`reviewed_by`, `reviewed_at`, `approved_at`). Only `approved` and `is_active = true` questions are eligible for diagnostic assessments.
- **`rejected`**: Declined during review with mandatory reviewer comments (`review_comments`, minimum 5 characters).
- **`archived`**: Soft-deactivated (`is_active = false`), excluded from new assessments while preserving historical `assessment_questions` snapshots.

#### Automatic Re-Review Safeguard
- Implemented at both the Express service layer (`QuestionService.updateQuestion`) and the SQLite trigger (`trg_revert_question_review` in `server/database/migrations/001_initial_sqlite_schema.sql`).
- Whenever an `approved` question's statement, topic, difficulty, marks, options, or correct answer key is modified, `verification_status` automatically reverts to `pending_review` and `approved_at` is cleared.
- Every state change, edit, approval, rejection, or archive appends an immutable audit record to `question_reviews`.

---

### 3. Quality Validation & Duplicate Detection

`QuestionService` enforces server-side validation for every create, update, and approval operation:
- **Question Statement**: Must be non-empty and longer than 5 characters.
- **Multiple-Choice Options**: Minimum 2 options (4 standard A–D), no empty option text, no duplicate option labels, and **exactly one** option marked `is_correct = true` (backed by partial unique index `idx_one_correct_option_per_question`).
- **Duplicate Detection (`DuplicateDetectionService`)**:
  - Normalizes casing, punctuation, and whitespace (`idx_questions_lower_text`).
  - Computes weighted similarity blending word-token Jaccard overlap (60%) and character trigram overlap (40%).
  - Exact normalized matches are blocked (`409 Conflict`) on manual creation; near-duplicates (>= 70% similarity) surface real-time similarity warnings in the Admin Question Bank UI.

---

### 4. Assessment Readiness Reporting

`QuestionService.getQuestionStats()` computes live counts per skill and evaluates assessment readiness:
- Each of the 6 skills requires **8 to 10 approved active questions** (`minRequired = 8`, `maxRequired = 10`).
- Overall assessment readiness requires all 6 skills to meet their minimum threshold (**48 to 60 total approved questions**).
- Displayed live in `/admin/dashboard`, `/admin/skills`, and `/admin/assessment-management`.

---

### 5. Security & Student Isolation

- All question-bank routes (`/api/admin/questions*`) are protected by `requireAuth` + `requireAdmin` (401 for unauthenticated, 403 for students).
- Supabase RLS (`003_security_and_indexes.sql`) blocks direct public/browser queries to `questions`, `question_options`, `question_sources`, and `question_reviews` (`USING (false)`).
- Student users never have access to correct answer keys, admin review notes, or source prompts.

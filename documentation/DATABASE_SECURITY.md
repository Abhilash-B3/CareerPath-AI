# CareerPath AI — Database Security & Integrity Controls

### 1. Zero-Trust Local Security Architecture

1. **Server-Side Database Isolation**: SQLite (`./data/careerpath.db`) is accessed exclusively by the Express server (`server/database/db.ts`). The browser client has zero direct SQL access and receives only sanitized API JSON responses.
2. **Exam Answer Key Protection**: `question_options.is_correct` and `assessment_questions.correct_answer_snapshot` are stripped from all active student assessment payloads and computed strictly server-side during grading inside SQLite transactions.
3. **Database Constraint Enforcement**:
   - `PRAGMA foreign_keys = ON` and `PRAGMA journal_mode = WAL` enforced on every connection.
   - Strict `CHECK` constraints enforce the 6 approved skills (`SKILL_01`–`SKILL_06`) and per-skill assessment quotas (`8` to `10`, totaling `48` to `60`).
   - Partial unique index `idx_one_correct_option_per_question` allows at most one correct answer key per question.
   - Trigger `trg_re_review_on_question_edit` resets an approved question to `pending_review` if its prompt, answer key, or options are altered.
4. **Secret Isolation**:
   - `GEMINI_API_KEY`, `ML_SERVICE_API_TOKEN`, `SESSION_SECRET`, and password hashes/salts never appear in `src/`, `VITE_*` variables, or `system_settings`.
   - `SystemSettingsService` explicitly rejects saving secret-like setting keys into the database.

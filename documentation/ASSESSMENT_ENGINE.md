# CareerPath AI — Phase 5: Live Assessment Engine, Answer Management & Automatic Scoring

## 1. Architectural Guarantees
The Phase 5 assessment engine executes strictly on top of the existing Express + Supabase PostgreSQL architecture while enforcing institutional grading invariants:

1. **Strict Six-Skill Boundary (8–10 per Skill; 48–60 Total)**:
   - Every assessment must cover all six approved technical domains (`Python`, `OOPs`, `Data Structures`, `Algorithms`, `SQL`, `Web Development`) loaded dynamically from `skills` and `assessment_skill_config`.
   - Question quotas are validated on creation (`8 <= quota <= 10` per skill, `48 <= total <= 60`).
   - Assessment creation, publishing (`status = 'active'`), and student attempt creation fail explicitly with `409 INSUFFICIENT_APPROVED_QUESTIONS` and a per-skill shortage breakdown if any skill has fewer than its required approved active MCQs. Quotas are never silently lowered, and AI question generation is never invoked during live assessments.

2. **Balanced, Repeat-Resistant Question Selection**:
   - Uses `get_eligible_questions_for_student(student_id, skill_id, cooldown_days=30, recent_attempts_limit=3)` combined with `question_attempt_history`.
   - Prioritizes:
     1. Unseen eligible questions (`times_seen = 0`), stratified round-robin across topics (`skill_topics`) and difficulty (`easy`, `medium`, `hard`).
     2. Eligible previously seen questions outside cooldown/recent window, ordered by lowest `times_seen` and oldest `last_seen_at`.
     3. Cooldown fallback only if a student exhausts unseen questions while the skill bank still meets the 8–10 approved threshold (recorded in `selection_metadata`).

3. **Immutable Attempt Snapshots & Historical Integrity**:
   - Upon attempt start, `create_assessment_attempt_atomic()` creates `assessment_attempts` and freezes each question's text, topic, difficulty, marks, safe options (`option_snapshot`), and `correct_answer_snapshot` into `assessment_questions`.
   - Student responses record both `selected_option_id` and `selected_option_label` (`student_answers`), ensuring historical attempts and scorecards remain intact even if administrators later edit or replace options in the question bank.
   - `question_attempt_history.times_seen` is incremented at attempt start; `times_answered` is incremented inside `finalize_assessment_attempt_atomic()` **only** for questions the student actually answered.

4. **Server-Authoritative Timer & Near-Deadline Handling**:
   - `started_at` and `deadline_at = started_at + duration_minutes` are generated exclusively on PostgreSQL (`NOW()`).
   - Client countdown timers sync against `server_time` and `deadline_at` and automatically restore after refresh/relogin via `GET /api/student/attempts/active`.
   - **Answer edits (`PUT .../answers/:questionId`)**: Any edit request arriving after `deadline_at` is rejected with `409 ATTEMPT_EXPIRED` and triggers automatic finalization (`status = 'expired'`).
   - **Near-deadline submission (`POST .../submit`)**: Manual or auto-submit arriving within a 5-second transit grace window (`<= deadline_at + 5000ms`) finalizes as `'submitted'`; submissions past `deadline_at + 5000ms` finalize as `'expired'`, grading all previously saved answers fairly. Overdue `in_progress` attempts are automatically finalized as `'expired'` on directory/history/active checks.

5. **Security & Zero Answer-Key Leakage**:
   - All student assessment routes enforce `requireAuth` + `requireStudent` (blocking unauthenticated calls with `401` and admin accounts with `403`).
   - Every attempt endpoint verifies `attempt.student_id === req.profile.id` (returning `403 FORBIDDEN` for cross-student access).
   - While `status === 'in_progress'`, `formatAttemptState()` omits `correct_answer_snapshot`, `explanation`, and `is_correct`. `GET /api/student/attempts/:attemptId/result` returns `409 ATTEMPT_NOT_FINALIZED` until the attempt is `submitted` or `expired`.
   - Client-supplied marks, scores, correctness flags, timestamps, or student IDs are ignored.

6. **Idempotent Grading & Precision**:
   - `finalize_assessment_attempt_atomic(attempt_id, target_status)` acquires a row-level `FOR UPDATE` lock on `assessment_attempts`. Repeated submit/timer requests return existing finalized scores idempotently without re-grading or double-counting `times_answered`.
   - Percentages are rounded consistently to 2 decimal places (`ROUND(obtained / total * 100, 2)`), `is_passed` compares `percentage >= passing_percentage` (default `60.00%`), unanswered questions award `0`, and `skill_results` sums identically to the attempt totals.

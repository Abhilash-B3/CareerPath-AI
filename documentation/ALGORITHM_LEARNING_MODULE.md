# CareerPath AI — Phase 7: Algorithm Learning Module Architecture

## 1. Domain Boundary & Skill Scoping
The Algorithm Learning Module is a structured Computer Science **learning feature**, strictly not a seventh assessment skill. All curriculum topics and practice exercises map exclusively to two existing approved assessment skills stored in `public.skills`:
- **Data Structures (`SKILL_03`)** — 10 foundational topics (Arrays, Strings, Linked Lists, Stacks, Queues, Hash Tables, Trees, Binary Search Trees, Heaps, Graphs).
- **Algorithms (`SKILL_04`)** — 11 core topics (Asymptotic Complexity & Big-O, Recursion & Backtracking, Linear Search, Binary Search, Bubble/Selection/Insertion Sort, Merge Sort, Quick Sort, Greedy Algorithms, Divide and Conquer, Dynamic Programming, Graph Traversal BFS & DFS).

Database `BEFORE INSERT OR UPDATE` triggers (`trg_enforce_learning_topic_skill`, `trg_enforce_learning_exercise_skill`) and backend service validation (`AlgorithmLearningService.validateCategoryAndSkill`) reject any attempt to introduce unapproved assessment skills or cross-mapped categories. Python 3 is used for all code examples because Python is already an approved CareerPath AI skill.

---

## 2. Database Schema & Security (`008_algorithm_learning_module.sql`)
Migration `008` creates 10 PostgreSQL tables with strict Row Level Security (RLS):
1. `learning_categories`: `DATA_STRUCTURES` (`SKILL_03`) and `ALGORITHMS` (`SKILL_04`).
2. `learning_topics`: Curriculum catalog with lifecycle status (`draft`, `pending_review`, `published`, `archived`), difficulty, estimated duration, `required_exercises_count`, and provenance notes.
3. `learning_topic_prerequisites`: Directed prerequisite/related topic links.
4. `learning_lessons`: 13-part structured lesson payload (`introduction`, `learning_objectives`, `concept_explanation`, `how_it_works`, `step_by_step_explanation`, `pseudocode`, `python_implementation`, `worked_example`, `time_complexity`, `space_complexity`, `common_mistakes`, `important_observations`, `source_provenance`).
5. `learning_exercises`: Practice items supporting `multiple_choice`, `output_prediction`, `code_reading`, and `problem_solving`.
6. `learning_exercise_options`: Objective options (`is_correct` flag strictly blocked from direct client RLS reads with `USING (false)`).
7. `learning_exercise_keys`: Expected answers, explanations, and reference Python solutions (strictly blocked from direct client RLS reads with `USING (false)`).
8. `learning_content_reviews`: Immutable CMS edit/review/publish/archive audit log.
9. `student_topic_progress`: Real per-student progress (`auth.uid() = student_id` RLS). Zero fake rows are seeded.
10. `student_exercise_attempts`: Per-student exercise submissions freezing an immutable `exercise_snapshot` JSONB record at submission time so future admin edits never distort historical attempts.

---

## 3. Consistent Completion Rule
A topic's progress transitions deterministically (`AlgorithmLearningService.computeTopicCompletionStatus`):
- **`not_started`**: No recorded student visit or submission.
- **`in_progress`**: Student opened the topic (`started_at`, `last_accessed_at` recorded) OR completed only one requirement.
- **`completed`**: Triggered **only when both** conditions hold:
  1. `lesson_read = true` (explicitly marked by the student), **AND**
  2. `exercises_completed_count >= required_exercises_count` (capped at `published_exercises_count` if fewer published exercises exist).

Opening a topic never automatically marks it completed.

---

## 4. Exercise Evaluation & Honesty Policy
- **`multiple_choice`, `code_reading`, `output_prediction` (`objective_key`)**: Evaluated deterministically on the backend against `learning_exercise_options.is_correct` or `learning_exercise_keys.expected_answer_text`. No LLM calls occur during grading, and answer keys are omitted from student GET endpoints.
- **`problem_solving` (`manual_practice`)**: Presented explicitly in **Manual Code-Practice Mode**. CareerPath AI does not run untrusted arbitrary student code in an execution sandbox and never claims automated judge pass/fail (`is_correct` is stored honestly as `NULL`). Submitting an approach or Python draft marks the practice step completed (`is_completed = true`) and reveals the verified reference Python 3 solution and explanation.

---

## 5. Admin CMS Lifecycle & Server-Side Gemini Drafting
- Topics and exercises follow `draft` -> `pending_review` -> `published` -> `archived`.
- Students see only `published` topics and `published` exercises.
- Editing a `published` topic's structured lesson automatically transitions the topic back to `pending_review` until re-approved by an administrator.
- Server-side Gemini (`gemini-4-hydrogen`) drafting (`/api/admin/algorithm-learning/generate-draft`) stages generated candidates strictly into `pending_review` (never auto-published) and degrades cleanly with `400 GEMINI_API_KEY_MISSING` if `GEMINI_API_KEY` is not set.

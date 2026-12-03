# CareerPath AI — Backend API Reference
## Phase 3–10: Express Server, Local Cookie/CSRF Session Auth & RBAC

This document describes all server-side API endpoints implemented in CareerPath AI backed by local SQLite persistence (`./data/careerpath.db`) and local cookie/CSRF authentication.

---

### Authentication Overview, Cookies & CSRF Headers

Protected endpoints authenticate via the `HttpOnly`, `SameSite=Lax` cookie `cp_session` issued on login/registration, and state-changing requests (`POST`, `PUT`, `PATCH`, `DELETE`) enforce double-submit CSRF protection via the `cp_csrf` cookie + matching `X-CSRF-Token` request header. Server-to-server automated callers may also pass `Authorization: Bearer <SESSION_TOKEN>`.

- **401 Unauthorized**: Returned if the session cookie/token is missing, malformed, revoked, or expired.
- **403 Forbidden (`CSRF_INVALID`)**: Returned if a state-changing request is missing matching `cp_csrf` cookie and `X-CSRF-Token` header.
- **403 Forbidden**: Returned if the authenticated caller's verified role does not satisfy the endpoint's role requirement (e.g., student accessing admin endpoints).
- **Credentials & Hashing**: Local passwords use per-user 16-byte random salts + `crypto.scryptSync` and constant-time `timingSafeEqual`; `SESSION_SECRET`, `GEMINI_API_KEY`, and `ML_SERVICE_API_TOKEN` are strictly server-side.

---

### 1. `GET /api/auth/csrf`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`

Local browser authentication & session lifecycle endpoints.

- **Access**: Public (`GET /api/auth/csrf`, `POST /api/auth/register`, `POST /api/auth/login` require valid `X-CSRF-Token` matching `cp_csrf` cookie on POST mutations).
- **Security**: `POST /api/auth/register` always assigns `role: "student"` regardless of body payload. `POST /api/auth/logout` revokes the session row in SQLite `sessions` and clears `cp_session` + `cp_csrf` cookies.

#### `GET /api/auth/csrf` Response (200 OK)
```json
{
  "success": true,
  "csrfToken": "<random-csrf-token>",
  "timestamp": "2026-11-15T12:00:00.000Z"
}
```

---

### 2. `GET /api/auth/me`

Retrieves the authenticated user's account details and authoritative database profile.

- **Access**: Authenticated (`student` or `admin`)
- **Headers**: `Authorization: Bearer <token>`

#### Response (200 OK)
```json
{
  "success": true,
  "user": {
    "id": "e21a3b56-7811-419a-9011-888999aabb11",
    "email": "student@university.edu",
    "created_at": "2026-11-12T12:00:00.000Z"
  },
  "profile": {
    "id": "e21a3b56-7811-419a-9011-888999aabb11",
    "full_name": "Alex Morgan",
    "email": "student@university.edu",
    "role": "student",
    "student_number": "21IT045",
    "degree": "B.Tech",
    "branch": "Computer Science and Engineering",
    "institution": "National Institute of Technology",
    "graduation_year": 2027,
    "bio": "Engineering undergraduate interested in distributed systems.",
    "created_at": "2026-11-12T12:00:00.000Z",
    "updated_at": "2026-11-12T12:00:00.000Z"
  },
  "timestamp": "2026-11-12T13:20:00.000Z"
}
```

#### Error Responses
- `401 Unauthorized`: Token missing or invalid.

---

### 3. `POST /api/auth/profile`

Establishes or self-heals a student profile for a newly registered user.

- **Access**: Authenticated (`student` or `admin`)
- **Headers**: `Authorization: Bearer <token>`
- **Security**: Strictly assigns `role = 'student'`. Never permits self-assignment of `admin`. Preserves existing `admin` accounts if invoked by an administrator.

#### Request Body
```json
{
  "fullName": "Alex Morgan",
  "studentId": "21IT045",
  "degree": "B.Tech",
  "branch": "Computer Science and Engineering",
  "institution": "National Institute of Technology",
  "graduationYear": 2027
}
```

#### Response (200 OK)
```json
{
  "success": true,
  "message": "Student profile recorded successfully.",
  "profile": { ... },
  "timestamp": "2026-11-12T13:20:00.000Z"
}
```

---

### 4. `PATCH /api/auth/profile`

Updates permitted academic profile fields for the authenticated student.

- **Access**: Authenticated
- **Headers**: `Authorization: Bearer <token>`
- **Security**: Updates are strictly scoped to `req.user.id`. The caller cannot modify another student's profile or change their account `role`. Supplying `"role"` in the payload yields a 403 response.

#### Request Body (All fields optional)
```json
{
  "full_name": "Alex Morgan",
  "student_number": "21IT045",
  "degree": "B.Tech",
  "branch": "Computer Science and Engineering",
  "institution": "National Institute of Technology",
  "graduation_year": 2027,
  "bio": "Updated academic interests."
}
```

#### Response (200 OK)
```json
{
  "success": true,
  "message": "Profile updated successfully.",
  "profile": { ... },
  "timestamp": "2026-11-12T13:20:00.000Z"
}
```

---

### 5. `GET /api/auth/admin-check`

Verifies that the caller possesses verified administrative authority.

- **Access**: Administrator only (`requireAuth` + `requireAdmin`)
- **Headers**: `Authorization: Bearer <token>`

#### Response (200 OK — Admin Verified)
```json
{
  "success": true,
  "isAdmin": true,
  "adminUser": {
    "id": "admin-uuid",
    "email": "admin@institution.edu",
    "name": "Faculty Administrator",
    "role": "admin"
  },
  "message": "Verified administrator session.",
  "timestamp": "2026-11-12T13:20:00.000Z"
}
```

#### Response (403 Forbidden — Non-Admin Authenticated User)
```json
{
  "success": false,
  "error": "Access denied. Endpoint requires admin privileges.",
  "code": "FORBIDDEN",
  "userRole": "student",
  "timestamp": "2026-11-12T13:20:00.000Z"
}
```

---

### 6. `GET /api/admin/users`

Retrieves the directory of registered engineering students for administrative oversight.

- **Access**: Administrator only (`requireAdmin`)
- **Headers**: `Authorization: Bearer <token>`

#### Response (200 OK)
```json
{
  "success": true,
  "count": 1,
  "data": [
    {
      "id": "e21a3b56-7811-419a-9011-888999aabb11",
      "full_name": "Alex Morgan",
      "email": "student@university.edu",
      "role": "student",
      "student_number": "21IT045",
      "degree": "B.Tech",
      "branch": "Computer Science and Engineering",
      "institution": "National Institute of Technology",
      "graduation_year": 2027,
      "bio": "Engineering student.",
      "created_at": "2026-11-12T12:00:00.000Z",
      "updated_at": "2026-11-12T12:00:00.000Z"
    }
  ],
  "timestamp": "2026-11-12T13:20:00.000Z"
}
```

---

### 7. Phase 2 Endpoints Reference

- `GET /api/health`: Health status & live Supabase connection verification.
- `GET /api/skills`: Verified 6 technical skills and 36 topics.
- `GET /api/assessment-config`: 8–10 questions quota per skill, 48–60 total assessment question rules.

---

### 8. Phase 4 Question Bank & AI Generation Endpoints (`requireAuth` + `requireAdmin`)

All endpoints below require `Authorization: Bearer <token>` from a verified `admin` user. Student tokens receive `403 FORBIDDEN`.

- **`GET /api/admin/questions/stats`**: Returns live question counts (`totalQuestions`, `approvedQuestions`, `pendingQuestions`, `rejectedQuestions`, `draftQuestions`, `archivedQuestions`), `overallAssessmentReady` boolean, and `skillReadiness` breakdown enforcing 8–10 approved questions per skill.
- **`GET /api/admin/questions`**: Filter, search, sort, and paginate questions.
  - Query params: `skill_id`, `topic_id`, `difficulty` (`easy|medium|hard`), `verification_status` (`draft|pending_review|approved|rejected|archived`), `search`, `sort_by` (`created_at|updated_at|difficulty|marks`), `sort_order` (`asc|desc`), `page`, `limit`.
- **`GET /api/admin/questions/:id`**: Returns complete question record including `options`, `source` provenance, and immutable `reviews` audit trail.
- **`POST /api/admin/questions/check-duplicate`**: Checks candidate `question_text` for exact or near-duplicate matches (>= 70% similarity).
- **`POST /api/admin/questions`**: Creates a new question in `draft` status with strict skill/topic validation, duplicate safeguard, and 4 options (exactly 1 `isCorrect: true`).
- **`PUT /api/admin/questions/:id`**: Updates question content, options, or source attribution. Automatically reverts `approved` or `rejected` questions to `pending_review` when content changes.
- **`POST /api/admin/questions/:id/review`**: Transitions verification status (`decision`: `'approved' | 'rejected' | 'flagged'`) with mandatory `comments` (min 5 chars) on rejection, appending to `question_reviews`.
- **`DELETE /api/admin/questions/:id`**: Soft-archives and deactivates (`is_active = false`) a question while preserving audit history.
- **`POST /api/admin/generate-questions`**: Invokes server-side Gemini (`gemini-4-hydrogen`) with strict JSON schema to stage 1–10 candidate questions in `pending_review` status. Returns `job`, `questions`, `skippedDuplicates`, and `skippedInvalid`.
- **`GET /api/admin/generation-jobs`**: Lists recent AI question generation jobs and yield metrics.

---

### 9. Phase 5 Live Assessment Delivery, Answer Management & Automatic Scoring Endpoints

#### Student Endpoints (`requireAuth` + `requireStudent`)
- **`GET /api/student/assessments`**: Lists published (`status = 'active'`) assessments, attempt counts/limits, active attempt pointer, and live bank readiness.
- **`POST /api/student/assessments/:assessmentId/start`**: Starts a new timed attempt (`30–180` mins), enforces attempt quotas and single active attempt lock, selects 48–60 repeat-resistant approved questions (8–10 per skill), freezes snapshots atomically, and returns a **student-safe** attempt payload (no answer keys).
- **`GET /api/student/attempts/active`**: Restores the student's current `in_progress` attempt after refresh or relogin (auto-expiring overdue attempts).
- **`GET /api/student/attempts/:attemptId`**: Retrieves current student-safe questions, saved selections, and server-computed `remaining_seconds` (403 on cross-student access).
- **`PUT /api/student/attempts/:attemptId/answers/:questionId`**: Idempotently saves `{ "selected_option_id": "<uuid|null>" }` for one attempt question. Rejects edits after `deadline_at` (`409 ATTEMPT_EXPIRED`).
- **`POST /api/student/attempts/:attemptId/submit`**: Atomically and idempotently finalizes and grades the attempt on the server, returning overall and 6-skill breakdown scores plus post-submission answer review.
- **`GET /api/student/attempts/:attemptId/result`**: Returns finalized score breakdown and optional answer review (`include_review=true|false`). Blocked with `409` while `in_progress`.
- **`GET /api/student/assessment-history`**: Lists all real database attempts for the authenticated student.

#### Admin Endpoints (`requireAuth` + `requireAdmin`)
- **`GET /api/admin/assessments`**: Lists all assessment templates, per-skill quotas, live bank readiness, and aggregate attempt metrics.
- **`POST /api/admin/assessments`**: Creates an assessment template enforcing 8–10 questions per skill (48–60 total) and sufficient approved active questions in Supabase.
- **`GET /api/admin/assessments/:assessmentId/readiness`**: Audits per-skill approved active question readiness for a template.
- **`PATCH /api/admin/assessments/:assessmentId/status`**: Transitions status (`draft`, `active`, `inactive`, `archived`); activating requires full 6-skill readiness.
- **`GET /api/admin/assessments/:assessmentId/attempts`**: Lists all student attempts for the assessment.
- **`GET /api/admin/assessments/:assessmentId/attempts/:attemptId`**: Admin audit view of a student's attempt snapshots and grading details.

---

### 10. Phase 6 Pre/Post Comparison, Skill-Gap Analysis & Institutional Analytics Endpoints

#### Student Endpoints (`requireAuth` + `requireStudent`)
- **`GET /api/student/performance/comparisons`**: Computes and returns paired Pre/Post comparisons for the authenticated student (`req.profile.id`), including comparability reports and per-skill deltas in percentage points (`pp`).
- **`GET /api/student/performance/comparisons/:id`**: Retrieves a single persisted comparison record; returns `403 FORBIDDEN` if the record belongs to a different student.
- **`GET /api/student/skill-analysis`**: Returns derived `0–100` proficiency across the 6 approved skills with attempt-type weights, recency decay policy, and evidence counts (`null` / `insufficient_evidence` when 0 completed attempts exist).
- **`GET /api/student/career-profiles`**: Lists active configured career reference profiles and their 6-skill target proficiencies and provenance metadata.
- **`GET /api/student/career-gap/:careerId`**: Computes per-skill gaps (`max(0, target - current)`), gap severity tiers, weighted average gap, and top priority skills against the requested active career profile.

#### Admin Endpoints (`requireAuth` + `requireAdmin`)
- **`GET /api/admin/analytics/performance`**: Returns cohort-level aggregate metrics (student count vs completed attempt count vs valid Pre/Post pair count, mean score, pass rate, aggregate `pp` improvement, career gap summaries, and small/zero sample notices) with zero student PII.
- **`GET /api/admin/analytics/skill-distribution`**: Returns 6-skill cohort score averages, min/max, evidence counts, and proficiency band histograms (`<40%`, `40–59%`, `60–79%`, `>=80%`).
- **`GET /api/admin/career-profiles`**: Lists all career reference profiles (including inactive) with skill requirements and provenance fields.
- **`POST /api/admin/career-profiles`**: Creates a new career reference profile seeded with baseline 6-skill requirements.
- **`PATCH /api/admin/career-profiles/:careerId`**: Updates career profile title, description, active status, data source, or provenance notes.
- **`PUT /api/admin/career-profiles/:careerId/requirements`**: Updates `target_proficiency` (`0–100`), `importance_weight` (`0.1–5`), `importance_tier`, and `evidence_rationale` strictly bounded to the 6 approved skills.

---

### 11. Phase 7 Algorithm Learning Module Endpoints

#### Student Endpoints (`requireAuth` + `requireStudent`)
- **`GET /api/student/algorithm-learning/categories`**: Lists active learning categories (`DATA_STRUCTURES` mapped to `SKILL_03` and `ALGORITHMS` mapped to `SKILL_04`) with published topic counts.
- **`GET /api/student/algorithm-learning/topics`**: Lists `published` learning topics alongside the authenticated student's real completion status. Query params: `category`, `difficulty`, `status`, `search`.
- **`GET /api/student/algorithm-learning/topics/:topicId`**: Returns a published topic's 13-part structured lesson, published related topics, sanitized exercises (omitting `is_correct` and keys), and updates `last_accessed_at` (sets `in_progress`, never auto-completes).
- **`GET /api/student/algorithm-learning/topics/:topicId/exercises`**: Returns sanitized published exercises and the student's latest recorded attempt per exercise.
- **`POST /api/student/algorithm-learning/exercises/:exerciseId/submit`**: Submits `selected_option_id` or `answer_text`, evaluates deterministically (or records manual code-practice with `is_correct: null`), freezes an immutable `exercise_snapshot`, and recalculates topic completion status.
- **`GET /api/student/algorithm-learning/progress`**: Returns overall & per-category progress totals plus `last_accessed_topic` Continue Learning pointer.
- **`GET /api/student/algorithm-learning/progress/:topicId`** & **`POST /api/student/algorithm-learning/progress/:topicId`**: Reads or updates `{ "mark_lesson_read": boolean }` applying the consistent completion rule.

#### Admin CMS Endpoints (`requireAuth` + `requireAdmin`)
- **`GET /api/admin/algorithm-learning/categories`**: Lists learning domain categories.
- **`GET /api/admin/algorithm-learning/topics`**: Lists all topics across `draft`, `pending_review`, `published`, and `archived` statuses.
- **`POST /api/admin/algorithm-learning/topics`** & **`PATCH /api/admin/algorithm-learning/topics/:topicId`**: Creates or updates topic metadata, category (`SKILL_03`/`SKILL_04` enforced), required exercises threshold, and prerequisites.
- **`GET /api/admin/algorithm-learning/topics/:topicId/content`** & **`PUT /api/admin/algorithm-learning/topics/:topicId/content`**: Retrieves full CMS payload (including keys & audit log) or saves structured 13-part lesson edits (reverts `published` topics to `pending_review`).
- **`POST /api/admin/algorithm-learning/topics/:topicId/submit-review | publish | unpublish | archive`**: Executes lifecycle transitions and records immutable entries in `learning_content_reviews`.
- **`POST /api/admin/algorithm-learning/topics/:topicId/exercises`** & **`PATCH /api/admin/algorithm-learning/exercises/:exerciseId`**: Creates or updates exercises and answer keys while preserving historical `student_exercise_attempts.exercise_snapshot` records.
- **`POST /api/admin/algorithm-learning/generate-draft`**: Server-side Gemini (`gemini-4-hydrogen`) drafting helper staging candidate lessons or exercises into `pending_review` (returns `400 GEMINI_API_KEY_MISSING` if unconfigured).

---

### 12. Phase 8 Python ML Service & Express ML Proxy Endpoints

#### Express Student Endpoints (`requireAuth` + `requireStudent`)
- **`GET /api/student/ml/readiness`**: Inspects both Python ML service readiness (`MODEL_READY` vs `MODEL_NOT_READY` vs `SERVICE_UNAVAILABLE`) and the authenticated student's Phase 6 6-skill evaluation completeness (`evaluated_skills_count`, `missing_skills`).
- **`POST /api/student/ml/predict`**: Derives the canonical `v1.0.0` 6-skill feature vector strictly on the server via `SkillGapService.getStudentSkillAnalysis(req.profile.id)` (ignores any client-submitted scores) and requests classification from Python `POST /api/v1/ml/predict`. Returns `MODEL_NOT_READY`, `INSUFFICIENT_SKILL_EVIDENCE`, or `PREDICTION_OK` with `predicted_career_code`, `predicted_career_title`, `model_output_scores`, and statistical disclaimer.

#### Express Admin Endpoints (`requireAuth` + `requireAdmin`)
- **`GET /api/admin/ml/status`**: Reports Python ML service connectivity, `model_readiness`, `training_data_status`, `active_model_version`, registered model/run counts, and dataset requirements.
- **`POST /api/admin/ml/validate-dataset`**: Proxies dataset provenance + 6-skill schema + bounds + sensitive-attribute + sufficiency validation to Python and mirrors metadata to Supabase `ml_datasets`.
- **`POST /api/admin/ml/train`**: Triggers Decision Tree + `DummyClassifier` training & evaluation in Python (blocking synthetic fixture activation in production) and logs runs/candidates in Supabase `ml_training_runs`, `ml_model_versions`, and `ml_model_evaluations`.
- **`GET /api/admin/ml/training-runs`** & **`GET /api/admin/ml/training-runs/:runId`**: Lists or inspects individual training run outcomes.
- **`GET /api/admin/ml/models`** & **`GET /api/admin/ml/models/:version/evaluation`**: Lists registered Decision Tree artifacts and returns held-out metrics, per-career scores, baseline comparison, CV summary, and confusion matrix.
- **`POST /api/admin/ml/models/:version/activate`**: Promotes a `validated` non-synthetic Decision Tree model to active status while retiring any prior active model.

#### Python FastAPI Microservice Endpoints (`python-ml-service/`, port `8001`)
- **`GET /health`** & **`GET /ready`**: Unauthenticated service health and readiness probes exposing zero PII or secrets.
- **`GET /api/v1/ml/status`**, **`POST /api/v1/ml/validate-dataset`**, **`POST /api/v1/ml/train`**, **`GET /api/v1/ml/training-runs`**, **`GET /api/v1/ml/models`**, **`GET /api/v1/ml/models/{version}/evaluation`**, **`POST /api/v1/ml/models/{version}/activate`**, **`POST /api/v1/ml/predict`**: Internal server-to-server endpoints authenticated with `Authorization: Bearer <ML_SERVICE_API_TOKEN>`.

---

### 13. Phase 9 Explainable AI (XAI) & Intelligent Career Recommendation Endpoints

#### Express Student Endpoints (`requireAuth` + `requireStudent`)
- **`GET /api/student/ml/career-recommendations`**: Aggregated workspace endpoint returning `ml_readiness`, `active_global_feature_importance`, `latest_explanation` (bound to its original `model_version`), `recent_predictions`, separate `phase6_skill_analysis`, active `career_profiles`, and published Phase 7 topic count.
- **`POST /api/student/ml/predict-with-explanation`**: Computes the student's authoritative 6-skill proficiency vector on the server (`SkillGapService`), executes Decision Tree XAI in Python (`/api/v1/ml/explain`), maps career codes strictly against `career_profiles`, pairs separate Phase 6 gaps and Phase 7 Algorithm Learning topics (`DATA_STRUCTURES`/`ALGORITHMS`), optionally generates a strictly grounded Gemini plain-language summary (`gemini_grounded` if `GEMINI_API_KEY` exists, otherwise `none`), and persists immutable records in `ml_predictions` and `ml_prediction_explanations`.
- **`GET /api/student/ml/explanations/:predictionId`**: Retrieves a stored historical prediction and XAI snapshot bound to its original `model_version`. Enforces strict own-student access (`403 FORBIDDEN` if the record belongs to another student).

#### Express Admin Endpoints (`requireAuth` + `requireAdmin`)
- **`GET /api/admin/ml/feature-importance`**: Returns active Decision Tree Gini feature importances across all 6 approved skills (including zero-importance features) and a `career_label_mapping_audit` against `career_profiles`.
- **`GET /api/admin/ml/model-explainability`** & **`GET /api/admin/ml/models/:version/explainability`**: Returns tree structure metrics (`tree_depth`, `tree_leaf_count`, `tree_node_count`), supported XAI methods, `shap.TreeExplainer` compatibility status, global feature importance, `career_label_mapping_audit`, evaluation summary, and documented limitations with zero student PII.

#### Python FastAPI XAI Microservice Endpoints (`python-ml-service/`, port `8001`, Bearer auth required)
- **`GET /api/v1/ml/models/active/feature-importance`** & **`GET /api/v1/ml/models/{version}/feature-importance`**: Returns normalized Gini feature importances across all 6 approved skills.
- **`GET /api/v1/ml/models/{version}/explainability`**: Returns tree complexity, global importances, SHAP `TreeExplainer` verification status, and model limitations.
- **`POST /api/v1/ml/explain`**, **`POST /api/v1/ml/explain/decision-path`**, **`POST /api/v1/ml/explain/shap`**: Computes exact split-node decision paths, terminal leaf sample & class distributions, ranked output scores, and optional verified SHAP local attributions (`UNAVAILABLE` cleanly on failure/incompatibility).
- **`GET /api/v1/ml/explanations/{prediction_id}`**: Retrieves immutable stored Python explanation artifact by `prediction_id`.

---

### 14. Phase 10 Personalized Roadmaps, Unified Dashboards & Hardened System Health Endpoints

#### Express Student Endpoints (`requireAuth` + `requireStudent`)
- **`GET /api/student/dashboard/overview`**: Aggregates profile summary, explicit assessment lifecycle state (`no_assessment` vs `in_progress` vs `submitted` vs `expired`), Pre/Post comparison summary, 6-skill proficiency, Personalized Roadmap snapshot, Phase 7 Algorithm Learning summary, cleanly separated ML service/model readiness, and chronologically sorted `recent_activity`.
- **`GET /api/student/learning-roadmap`**: Deterministically prioritizes all 6 approved skills using verified assessment scores, career skill-gap targets, Pre/Post deltas, weak assessment subtopics, prerequisite order, and live Phase 7 `DATA_STRUCTURES` / `ALGORITHMS` progress. Supports optional `?careerProfileId=<uuid>` and `?includeAiSummary=true`.
- **`POST /api/student/learning-roadmap/generate`** *(rate-limited)*: Computes and persists an immutable historical roadmap snapshot into `public.student_learning_roadmaps` (marking prior rows `is_current = false` without deleting history), optionally generating a strictly grounded Gemini study summary (`plain_language_source: "gemini_grounded"` or `"none"`). Degrades cleanly with `persistence_status: "migration_011_pending"` if Migration 011 has not yet been executed.
- **`GET /api/student/learning-roadmap/history`**: Lists historical immutable roadmap snapshots owned strictly by the authenticated student.

#### Express Admin Endpoints (`requireAuth` + `requireAdmin`)
- **`GET /api/admin/dashboard/overview`**: Returns real institutional KPIs across registered students/admins, 6-skill question bank coverage matrix (`8 min / 10 max` per skill), assessment template lifecycle counts, cohort analytics, Algorithm Learning CMS + student engagement metrics, ML/XAI service & model readiness, and live integration health with zero student PII.

#### Hardened Health & Security Controls
- **`GET /api/health`**: Reports live local SQLite WAL connectivity, latency, and sanitized integration booleans (`databaseConfigured`, `sqliteConfigured`, `mlServiceConfigured`, `mlServiceAvailable`, `mlModelReadiness`, `geminiConfigured`) with zero credential values exposed.
- **Middleware (`server/middleware/securityMiddleware.ts`)**: Enforces `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, origin-checked CORS (`APP_URL`/localhost), `1mb` JSON payload limit, and sliding-window `429 RATE_LIMIT_EXCEEDED` guards across auth, AI generation, ML training/prediction, and roadmap snapshot generation routes.


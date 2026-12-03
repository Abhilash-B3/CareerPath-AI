# CareerPath AI — AI-Assisted Question Generation Architecture
## Phase 4: Server-Side Google Gemini Synthesis & Faculty Review Pipeline

This document details the server-side Gemini integration for generating candidate multiple-choice questions within the CareerPath AI platform.

---

### 1. Server-Side Isolation & Security

- **SDK**: `@google/genai` executed exclusively inside Node.js (`server/services/geminiGenerationService.ts`).
- **API Key**: `GEMINI_API_KEY` is read strictly from server-side environment variables (`process.env.GEMINI_API_KEY`). It is never injected into Vite client bundles (`vite.config.ts`), never sent to browsers, and never logged to `ai_generation_logs`.
- **Graceful Degradation**: If `GEMINI_API_KEY` is not configured, `GeminiGenerationService.generateQuestions()` throws a structured `400 GEMINI_API_KEY_MISSING` error with clear setup instructions without crashing the server.
- **Authorization**: Generation endpoints (`/api/admin/generate-questions`, `/api/admin/generation-jobs`) require verified `admin` role via `requireAuth` + `requireAdmin`.

---

### 2. Structured Generation Workflow

When an administrator initiates a batch in `/admin/question-generation`:
1. **Domain Validation**: Validates `skillId` and `topicId` against the 6 approved skills and ensures `topic.skill_id === skill.id`.
2. **Job Initialization**: Inserts a tracking row into `public.question_generation_jobs` with `status = 'processing'` and `requested_count` (1–10).
3. **Structured Gemini Request**: Calls `gemini-4-hydrogen` with `responseMimeType: 'application/json'` and an explicit `responseSchema` requiring:
   - `question_text`
   - `difficulty` (`easy` | `medium` | `hard`)
   - `marks` (1, 2, or 3)
   - `explanation` (pedagogical rationale)
   - `options` (4 distinct choices labeled `A`, `B`, `C`, `D` with boolean `is_correct`)
4. **Validation & Filtering**:
   - Verifies statement length > 5 characters and 4 non-empty options.
   - Runs `QuestionService.validateOptions()` to guarantee **exactly one** correct answer option.
   - Runs `DuplicateDetectionService.checkForDuplicates()` against active questions in the database: exact matches are skipped; near-duplicates (>= 70%) are flagged with similarity warnings for reviewers.
5. **Staging in `pending_review`**:
   - Valid candidates are inserted into `public.questions` with `source_type = 'gemini_generated'` and `verification_status = 'pending_review'`.
   - **Zero unverified AI content** can ever enter active assessments.
   - Provenance metadata is recorded in `public.question_sources`.
6. **Audit Logging**:
   - Updates `question_generation_jobs` (`completed`, `partially_completed`, or `failed`, with `generated_count` and `rejected_count`).
   - Writes sanitized execution metadata (`request_metadata`, `validation_result`, `duplicate_count`, `invalid_count`) to `public.ai_generation_logs`.

---

### 3. Faculty Review Queue

In `/admin/question-generation`, administrators review staged `pending_review` questions with full option previews, correct key highlighting, pedagogical explanations, and duplicate overlap alerts before approving or rejecting (with mandatory feedback).

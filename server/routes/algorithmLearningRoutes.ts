import { Router, Response, NextFunction } from 'express';
import { requireAuth, requireAdmin, requireStudent } from '../middleware/authMiddleware';
import { AuthenticatedRequest } from '../types/auth';
import { AlgorithmLearningService } from '../services/algorithmLearningService';
import { DatabaseError } from '../utils/databaseErrors';

export const algorithmLearningRouter = Router();

function handleError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof DatabaseError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.message,
      message: err.message,
      code: err.code,
      timestamp: new Date().toISOString(),
    });
    return;
  }
  next(err);
}

// ============================================================================
// STUDENT ALGORITHM LEARNING ENDPOINTS (requireAuth + requireStudent)
// Strictly scoped to published topics & exercises under Data Structures & Algorithms
// ============================================================================

/**
 * GET /api/student/algorithm-learning/categories
 * Lists active learning categories mapped exclusively to Data Structures (SKILL_03) & Algorithms (SKILL_04).
 */
algorithmLearningRouter.get(
  '/student/algorithm-learning/categories',
  requireAuth,
  requireStudent,
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const categories = await AlgorithmLearningService.listCategories();
      res.json({
        success: true,
        count: categories.length,
        data: categories,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/algorithm-learning/topics
 * Lists published learning topics with the authenticated student's own real progress.
 */
algorithmLearningRouter.get(
  '/student/algorithm-learning/topics',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const topics = await AlgorithmLearningService.listPublishedTopics(studentId, {
        category: req.query.category ? String(req.query.category) : undefined,
        difficulty: req.query.difficulty ? String(req.query.difficulty) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
      });
      res.json({
        success: true,
        count: topics.length,
        data: topics,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/algorithm-learning/topics/:topicId
 * Retrieves structured 13-part lesson, sanitized exercises, related topics, and touches access timestamp.
 */
algorithmLearningRouter.get(
  '/student/algorithm-learning/topics/:topicId',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const topicId = String(req.params.topicId);
      const detail = await AlgorithmLearningService.getPublishedTopicDetail(studentId, topicId);
      res.json({
        success: true,
        data: detail,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/algorithm-learning/topics/:topicId/exercises
 * Returns published sanitized exercises (answer keys & is_correct strictly omitted).
 */
algorithmLearningRouter.get(
  '/student/algorithm-learning/topics/:topicId/exercises',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const topicId = String(req.params.topicId);
      const exercises = await AlgorithmLearningService.getTopicExercisesSanitized(
        studentId,
        topicId
      );
      res.json({
        success: true,
        count: exercises.length,
        data: exercises,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * POST /api/student/algorithm-learning/exercises/:exerciseId/submit
 * Submits a student attempt, grades deterministically against DB keys (or records manual practice),
 * freezes an immutable snapshot, and recalculates topic completion status.
 */
algorithmLearningRouter.post(
  '/student/algorithm-learning/exercises/:exerciseId/submit',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const exerciseId = String(req.params.exerciseId);
      const result = await AlgorithmLearningService.submitExerciseAttempt(studentId, exerciseId, {
        selected_option_id: req.body?.selected_option_id || null,
        answer_text: req.body?.answer_text || null,
      });
      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/algorithm-learning/progress
 * Returns overall & per-category progress summary + continue-learning shortcut.
 */
algorithmLearningRouter.get(
  '/student/algorithm-learning/progress',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const summary = await AlgorithmLearningService.getStudentProgressSummary(studentId);
      res.json({
        success: true,
        data: summary,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/algorithm-learning/progress/:topicId
 * Returns authenticated student's progress for one published topic.
 */
algorithmLearningRouter.get(
  '/student/algorithm-learning/progress/:topicId',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const topicId = String(req.params.topicId);
      const progress = await AlgorithmLearningService.getTopicProgress(studentId, topicId);
      res.json({
        success: true,
        data: progress,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * POST /api/student/algorithm-learning/progress/:topicId
 * Marks lesson as read (or unread) and applies consistent completion rule.
 */
algorithmLearningRouter.post(
  '/student/algorithm-learning/progress/:topicId',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const topicId = String(req.params.topicId);
      const progress = await AlgorithmLearningService.updateTopicProgress(studentId, topicId, {
        mark_lesson_read: req.body?.mark_lesson_read,
      });
      res.json({
        success: true,
        data: progress,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

// ============================================================================
// ADMIN ALGORITHM LEARNING CMS ENDPOINTS (requireAuth + requireAdmin)
// ============================================================================

/**
 * GET /api/admin/algorithm-learning/categories
 */
algorithmLearningRouter.get(
  '/admin/algorithm-learning/categories',
  requireAuth,
  requireAdmin,
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const categories = await AlgorithmLearningService.listCategories();
      res.json({
        success: true,
        count: categories.length,
        data: categories,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/admin/algorithm-learning/topics
 */
algorithmLearningRouter.get(
  '/admin/algorithm-learning/topics',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const topics = await AlgorithmLearningService.adminListTopics({
        category: req.query.category ? String(req.query.category) : undefined,
        status: req.query.status ? String(req.query.status) : undefined,
        search: req.query.search ? String(req.query.search) : undefined,
      });
      res.json({
        success: true,
        count: topics.length,
        data: topics,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * POST /api/admin/algorithm-learning/topics
 */
algorithmLearningRouter.post(
  '/admin/algorithm-learning/topics',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminId = req.profile!.id;
      const created = await AlgorithmLearningService.adminCreateTopic(adminId, req.body || {});
      res.status(201).json({
        success: true,
        data: created,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * PATCH /api/admin/algorithm-learning/topics/:topicId
 */
algorithmLearningRouter.patch(
  '/admin/algorithm-learning/topics/:topicId',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminId = req.profile!.id;
      const topicId = String(req.params.topicId);
      const updated = await AlgorithmLearningService.adminUpdateTopic(
        adminId,
        topicId,
        req.body || {}
      );
      res.json({
        success: true,
        data: updated,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/admin/algorithm-learning/topics/:topicId/content
 * Full CMS payload: topic, structured lesson, exercises WITH keys/options, and audit review log.
 */
algorithmLearningRouter.get(
  '/admin/algorithm-learning/topics/:topicId/content',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const topicId = String(req.params.topicId);
      const content = await AlgorithmLearningService.adminGetTopicContent(topicId);
      res.json({
        success: true,
        data: content,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * PUT /api/admin/algorithm-learning/topics/:topicId/content
 * Creates/updates structured lesson. Automatically returns published topic to pending_review.
 */
algorithmLearningRouter.put(
  '/admin/algorithm-learning/topics/:topicId/content',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminId = req.profile!.id;
      const topicId = String(req.params.topicId);
      const saved = await AlgorithmLearningService.adminUpsertTopicLesson(
        adminId,
        topicId,
        req.body || {}
      );
      res.json({
        success: true,
        data: saved,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * Lifecycle Transitions: submit-review | publish | unpublish | archive
 */
algorithmLearningRouter.post(
  '/admin/algorithm-learning/topics/:topicId/submit-review',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await AlgorithmLearningService.adminTransitionTopicStatus(
        req.profile!.id,
        String(req.params.topicId),
        'submit_review',
        req.body?.comments
      );
      res.json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

algorithmLearningRouter.post(
  '/admin/algorithm-learning/topics/:topicId/publish',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await AlgorithmLearningService.adminTransitionTopicStatus(
        req.profile!.id,
        String(req.params.topicId),
        'publish',
        req.body?.comments
      );
      res.json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

algorithmLearningRouter.post(
  '/admin/algorithm-learning/topics/:topicId/unpublish',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await AlgorithmLearningService.adminTransitionTopicStatus(
        req.profile!.id,
        String(req.params.topicId),
        'unpublish',
        req.body?.comments
      );
      res.json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

algorithmLearningRouter.post(
  '/admin/algorithm-learning/topics/:topicId/archive',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await AlgorithmLearningService.adminTransitionTopicStatus(
        req.profile!.id,
        String(req.params.topicId),
        'archive',
        req.body?.comments
      );
      res.json({ success: true, data: updated, timestamp: new Date().toISOString() });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * POST /api/admin/algorithm-learning/topics/:topicId/exercises
 */
algorithmLearningRouter.post(
  '/admin/algorithm-learning/topics/:topicId/exercises',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const created = await AlgorithmLearningService.adminCreateExercise(
        req.profile!.id,
        String(req.params.topicId),
        req.body || {}
      );
      res.status(201).json({
        success: true,
        data: created,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * PATCH /api/admin/algorithm-learning/exercises/:exerciseId
 */
algorithmLearningRouter.patch(
  '/admin/algorithm-learning/exercises/:exerciseId',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const updated = await AlgorithmLearningService.adminUpdateExercise(
        req.profile!.id,
        String(req.params.exerciseId),
        req.body || {}
      );
      res.json({
        success: true,
        data: updated,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * POST /api/admin/algorithm-learning/generate-draft
 * Invokes server-side Gemini (gemini-4-hydrogen) to stage draft lesson or exercise into pending_review.
 */
algorithmLearningRouter.post(
  '/admin/algorithm-learning/generate-draft',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { topic_id, draft_type, exercise_type, difficulty, notes } = req.body || {};
      if (!topic_id || !['lesson', 'exercise'].includes(draft_type)) {
        res.status(400).json({
          success: false,
          error: 'topic_id and draft_type ("lesson" or "exercise") are required.',
          code: 'VALIDATION_ERROR',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await AlgorithmLearningService.adminGenerateLearningDraft(req.profile!.id, {
        topicId: String(topic_id),
        draftType: draft_type,
        exerciseType: exercise_type,
        difficulty,
        notes,
      });

      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

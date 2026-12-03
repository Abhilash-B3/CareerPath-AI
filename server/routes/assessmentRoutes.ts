import { Router, Response, NextFunction } from 'express';
import { requireAuth, requireAdmin, requireStudent } from '../middleware/authMiddleware';
import { AuthenticatedRequest } from '../types/auth';
import { AssessmentService } from '../services/assessmentService';
import { DatabaseError } from '../utils/databaseErrors';

export const assessmentRouter = Router();

function sendErrorOrNext(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof DatabaseError) {
    const payload: any = {
      success: false,
      error: err.message,
      message: err.message,
      code: err.code,
      timestamp: new Date().toISOString(),
    };
    if ((err as any).readiness) {
      payload.readiness = (err as any).readiness;
    }
    res.status(err.statusCode).json(payload);
    return;
  }
  next(err);
}

// ==============================================================================
// STUDENT ASSESSMENT DELIVERY, ANSWER MANAGEMENT & SCORING ENDPOINTS
// ==============================================================================

/**
 * GET /api/student/assessments
 * Lists active published assessments eligible for the authenticated student,
 * alongside any in-progress attempt pointer and bank readiness metadata.
 */
assessmentRouter.get(
  '/student/assessments',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const result = await AssessmentService.listAvailableAssessmentsForStudent(studentId);
      res.json({
        success: true,
        data: result.assessments,
        active_attempt_id: result.active_attempt_id,
        bank_readiness: result.bank_readiness,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * POST /api/student/assessments/:assessmentId/start
 * Starts a new assessment attempt for the authenticated student:
 * - Verifies active assessment & attempt limits
 * - Prevents concurrent active attempts
 * - Selects balanced, repeat-resistant approved questions (8-10 per skill, 48-60 total)
 * - Atomically freezes question/option snapshots & records exposure history
 * - Returns student-safe payload (zero correct answer keys)
 */
assessmentRouter.post(
  '/student/assessments/:assessmentId/start',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const assessmentId = String(req.params.assessmentId);
      const attemptState = await AssessmentService.startAssessment(assessmentId, studentId);
      res.status(201).json({
        success: true,
        data: attemptState,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * GET /api/student/attempts/active
 * Restores the student's active in-progress attempt (if any) on page refresh/relogin.
 * Auto-expires if the server deadline has passed.
 */
assessmentRouter.get(
  '/student/attempts/active',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const activeAttempt = await AssessmentService.getActiveAttemptForStudent(studentId);
      res.json({
        success: true,
        data: activeAttempt,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * GET /api/student/attempts/:attemptId
 * Retrieves the student-safe state, remaining server seconds, and saved answers for an attempt.
 * Strictly verifies student ownership (403 if accessing another student's attempt).
 */
assessmentRouter.get(
  '/student/attempts/:attemptId',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const attemptId = String(req.params.attemptId);
      const state = await AssessmentService.getAttemptState(attemptId, studentId);
      res.json({
        success: true,
        data: state,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * PUT /api/student/attempts/:attemptId/answers/:questionId
 * Idempotently saves or updates the student's selected option for one attempt question.
 * Enforces ownership, active status, and server-authoritative deadline.
 * Never trusts client-supplied marks, correctness, or student IDs.
 */
assessmentRouter.put(
  '/student/attempts/:attemptId/answers/:questionId',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const attemptId = String(req.params.attemptId);
      const questionId = String(req.params.questionId);
      const selectedOptionId =
        req.body?.selected_option_id !== undefined
          ? (req.body.selected_option_id as string | null)
          : null;

      if (selectedOptionId !== null && typeof selectedOptionId !== 'string') {
        res.status(400).json({
          success: false,
          error: 'selected_option_id must be a valid option UUID string or null.',
          code: 'VALIDATION_ERROR',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const saved = await AssessmentService.saveAnswer(
        attemptId,
        studentId,
        questionId,
        selectedOptionId
      );

      res.json({
        success: true,
        data: saved,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * POST /api/student/attempts/:attemptId/submit
 * Atomically and idempotently finalizes and grades the assessment attempt on the backend.
 * Repeated submissions return the already-finalized score without double counting.
 */
assessmentRouter.post(
  '/student/attempts/:attemptId/submit',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const attemptId = String(req.params.attemptId);
      const result = await AssessmentService.submitAttempt(attemptId, studentId);
      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * GET /api/student/attempts/:attemptId/result
 * Returns finalized score breakdown across all 6 skills + post-submission answer review.
 * Blocked with 409 if the attempt is still in progress.
 */
assessmentRouter.get(
  '/student/attempts/:attemptId/result',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const attemptId = String(req.params.attemptId);
      const includeReview = req.query.include_review !== 'false';
      const result = await AssessmentService.getAttemptResult(attemptId, studentId, includeReview);
      res.json({
        success: true,
        data: result,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * GET /api/student/assessment-history
 * Lists all real assessment attempts recorded for the authenticated student.
 */
assessmentRouter.get(
  '/student/assessment-history',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const history = await AssessmentService.getStudentAssessmentHistory(studentId);
      res.json({
        success: true,
        count: history.length,
        data: history,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

// ==============================================================================
// ADMIN ASSESSMENT MANAGEMENT & ATTEMPT MONITORING ENDPOINTS
// ==============================================================================

/**
 * GET /api/admin/assessments
 * Lists all configured assessments, aggregate attempt statistics, and live question-bank readiness.
 */
assessmentRouter.get(
  '/admin/assessments',
  requireAuth,
  requireAdmin,
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const result = await AssessmentService.listAdminAssessments();
      res.json({
        success: true,
        data: result.assessments,
        bank_readiness: result.bank_readiness,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * POST /api/admin/assessments
 * Creates a new assessment template strictly enforcing 8-10 approved questions per skill (48-60 total).
 * Fails clearly if any of the 6 skills lacks enough approved active questions.
 */
assessmentRouter.post(
  '/admin/assessments',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminUserId = req.profile!.id;
      const result = await AssessmentService.createAssessment(adminUserId, req.body || {});
      res.status(201).json({
        success: true,
        data: result.assessment,
        readiness: result.readiness,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * GET /api/admin/assessments/:assessmentId/readiness
 * Inspects live approved question readiness per skill for an assessment template.
 */
assessmentRouter.get(
  '/admin/assessments/:assessmentId/readiness',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const assessmentId = String(req.params.assessmentId);
      const readiness = await AssessmentService.getAssessmentReadiness(assessmentId);
      res.json({
        success: true,
        data: readiness,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * PATCH /api/admin/assessments/:assessmentId/status
 * Publishes ('active'), pauses ('inactive'), returns to 'draft', or archives an assessment.
 * Publishing to 'active' is blocked unless all 6 skills have sufficient approved questions.
 */
assessmentRouter.patch(
  '/admin/assessments/:assessmentId/status',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const assessmentId = String(req.params.assessmentId);
      const status = req.body?.status;
      const updated = await AssessmentService.updateAssessmentStatus(assessmentId, status);
      res.json({
        success: true,
        data: updated,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * GET /api/admin/assessments/:assessmentId/attempts
 * Lists student attempts and scoring outcomes for a given assessment.
 */
assessmentRouter.get(
  '/admin/assessments/:assessmentId/attempts',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const assessmentId = String(req.params.assessmentId);
      const attempts = await AssessmentService.listAssessmentAttempts(assessmentId);
      res.json({
        success: true,
        count: attempts.length,
        data: attempts,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

/**
 * GET /api/admin/assessments/:assessmentId/attempts/:attemptId
 * Inspects a single student attempt with frozen snapshots and answer grading audit.
 */
assessmentRouter.get(
  '/admin/assessments/:assessmentId/attempts/:attemptId',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const assessmentId = String(req.params.assessmentId);
      const attemptId = String(req.params.attemptId);
      const detail = await AssessmentService.getAdminAttemptDetail(assessmentId, attemptId);
      res.json({
        success: true,
        data: detail,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      sendErrorOrNext(err, res, next);
    }
  }
);

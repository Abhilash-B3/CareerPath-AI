import { Router, Response, NextFunction } from 'express';
import { requireAuth, requireAdmin } from '../middleware/authMiddleware';
import { QuestionService } from '../services/questionService';
import { GeminiGenerationService } from '../services/geminiGenerationService';
import { DuplicateDetectionService } from '../services/duplicateDetectionService';
import { AuthenticatedRequest } from '../types/auth';
import { DatabaseError } from '../utils/databaseErrors';
import type {
  QuestionFilterParams,
  QuestionCreationPayload,
  QuestionUpdatePayload,
  QuestionDifficulty,
  QuestionVerificationStatus,
  QuestionSourceType,
} from '../types/questions';

export const questionRouter = Router();

// ==========================================
// ADMIN QUESTION BANK ROUTES
// (Strictly guarded by requireAuth + requireAdmin)
// ==========================================

/**
 * GET /api/admin/questions/stats
 * Coverage analysis and assessment readiness across the 6 approved skills.
 */
questionRouter.get(
  '/admin/questions/stats',
  requireAuth,
  requireAdmin,
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const stats = await QuestionService.getQuestionStats();
      return res.json({
        success: true,
        data: stats,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/questions
 * Filter, search, sort, and paginate questions.
 */
questionRouter.get(
  '/admin/questions',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const params: QuestionFilterParams = {
        skillId: (req.query.skill_id as string) || (req.query.skillId as string),
        topicId: (req.query.topic_id as string) || (req.query.topicId as string),
        difficulty: req.query.difficulty as QuestionDifficulty,
        status: ((req.query.verification_status as string) || (req.query.status as string)) as QuestionVerificationStatus,
        search: req.query.search as string,
        page: req.query.page ? parseInt(req.query.page as string, 10) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string, 10) : 15,
        sortBy: ((req.query.sort_by as string) || (req.query.sortBy as string) || 'created_at') as any,
        sortOrder: ((req.query.sort_order as string) || (req.query.sortOrder as string) || 'desc') as 'asc' | 'desc',
      };

      const result = await QuestionService.listQuestions(params);
      return res.json({
        success: true,
        ...result,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * GET /api/admin/questions/:id
 * Retrieve a single question with options, review history, and source metadata.
 */
questionRouter.get(
  '/admin/questions/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const question = await QuestionService.getQuestionById(req.params.id);
      return res.json({
        success: true,
        question,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/admin/questions/check-duplicate
 * Real-time similarity check before creating or updating a question.
 */
questionRouter.post(
  '/admin/questions/check-duplicate',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const { question_text, questionText, skill_id, topic_id, exclude_question_id } = req.body;
      const textToCheck = question_text || questionText;
      if (!textToCheck || typeof textToCheck !== 'string') {
        return res.status(400).json({
          success: false,
          message: 'question_text is required for duplicate checking.',
        });
      }

      const dupResult = await DuplicateDetectionService.checkForDuplicates(
        textToCheck,
        skill_id || topic_id,
        exclude_question_id
      );

      return res.json({
        success: true,
        ...dupResult,
      });
    } catch (err) {
      next(err);
    }
  }
);

/**
 * POST /api/admin/questions/import
 * Bulk import questions via JSON array or CSV text. Always stages as pending_review.
 */
questionRouter.post(
  '/admin/questions/import',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminUserId = req.user!.id;
      const { items, csv_text, csvText, default_source_name, default_license } = req.body;

      const summary = await QuestionService.bulkImportQuestions(
        {
          items,
          csvText: csv_text ?? csvText,
          defaultSourceName: default_source_name,
          defaultLicense: default_license,
        },
        adminUserId
      );

      return res.status(summary.importedCount > 0 ? 201 : 200).json({
        success: true,
        message: `Imported ${summary.importedCount} question(s) into pending_review queue.`,
        summary,
      });
    } catch (err) {
      if (err instanceof DatabaseError) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message,
          code: err.code,
        });
      }
      next(err);
    }
  }
);

/**
 * POST /api/admin/questions
 * Manually create a new question with options and strict backend validation.
 */
questionRouter.post(
  '/admin/questions',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminUserId = req.user!.id;
      const body = req.body;

      const skillId = body.skill_id || body.skillId;
      const topicId = body.topic_id || body.topicId;
      const questionText = body.question_text || body.questionText;
      const difficulty = body.difficulty as QuestionDifficulty;
      const marks = body.marks !== undefined ? Number(body.marks) : undefined;
      const explanation = body.explanation;
      const rawSourceType = body.source_type || body.sourceType || 'admin_authored';
      const sourceType: QuestionSourceType = ['admin_authored', 'curated', 'gemini_generated'].includes(rawSourceType)
        ? rawSourceType
        : 'admin_authored';

      if (!skillId || !topicId || !questionText || !difficulty || !body.options) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: skill_id, topic_id, question_text, difficulty, and options are required.',
        });
      }

      if (!['easy', 'medium', 'hard'].includes(difficulty)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid difficulty. Must be easy, medium, or hard.',
        });
      }

      if (marks !== undefined && (Number.isNaN(marks) || marks <= 0)) {
        return res.status(400).json({
          success: false,
          message: 'Marks must be a positive number.',
        });
      }

      if (!Array.isArray(body.options) || body.options.length < 2) {
        return res.status(400).json({
          success: false,
          message: 'Question must include at least two answer options.',
        });
      }

      const normalizedOptions = body.options.map((opt: any) => ({
        label: (opt.label || opt.option_label) as any,
        text: String(opt.text ?? opt.option_text ?? ''),
        isCorrect: Boolean(opt.isCorrect ?? opt.is_correct),
      }));

      const payload: QuestionCreationPayload = {
        skillId,
        topicId,
        questionText,
        difficulty,
        marks,
        explanation,
        sourceType,
        options: normalizedOptions,
        sourceInfo: body.sourceInfo || (body.source_name ? {
          sourceName: body.source_name,
          sourceUrl: body.source_url,
          licenseInformation: body.license_information,
          attributionNotes: body.attribution_notes,
        } : undefined),
      };

      const newQuestion = await QuestionService.createQuestion(payload, adminUserId);

      return res.status(201).json({
        success: true,
        message: 'Question created successfully in draft state.',
        question: newQuestion,
      });
    } catch (err) {
      if (err instanceof DatabaseError) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message,
          code: err.code,
        });
      }
      next(err);
    }
  }
);

/**
 * PUT /api/admin/questions/:id
 * Update question content or options. Automatically reverts approved questions to pending_review.
 */
questionRouter.put(
  '/admin/questions/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminUserId = req.user!.id;
      const body = req.body;

      const normalizedOptions = Array.isArray(body.options)
        ? body.options.map((opt: any) => ({
            label: (opt.label || opt.option_label) as any,
            text: String(opt.text ?? opt.option_text ?? ''),
            isCorrect: Boolean(opt.isCorrect ?? opt.is_correct),
          }))
        : undefined;

      const payload: QuestionUpdatePayload = {
        questionText: body.question_text ?? body.questionText,
        topicId: body.topic_id ?? body.topicId,
        difficulty: body.difficulty,
        marks: body.marks !== undefined ? Number(body.marks) : undefined,
        explanation: body.explanation,
        options: normalizedOptions,
        sourceInfo: body.sourceInfo || (body.source_name ? {
          sourceName: body.source_name,
          sourceUrl: body.source_url,
          licenseInformation: body.license_information,
          attributionNotes: body.attribution_notes,
        } : undefined),
      };

      const updated = await QuestionService.updateQuestion(req.params.id, payload, adminUserId);

      return res.json({
        success: true,
        message:
          updated.verification_status === 'pending_review'
            ? 'Question updated. Verification status returned to pending_review for re-approval.'
            : 'Question updated successfully.',
        question: updated,
      });
    } catch (err) {
      if (err instanceof DatabaseError) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message,
          code: err.code,
        });
      }
      next(err);
    }
  }
);

/**
 * POST /api/admin/questions/:id/review
 * Approve, reject, or flag (submit for review) a question with mandatory audit trail.
 */
questionRouter.post(
  '/admin/questions/:id/review',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminUserId = req.user!.id;
      const { decision, comments } = req.body;

      if (!decision || !['approved', 'rejected', 'flagged'].includes(decision)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid review decision. Must be "approved", "rejected", or "flagged".',
        });
      }

      if (decision === 'rejected' && (!comments || comments.trim().length < 5)) {
        return res.status(400).json({
          success: false,
          message: 'Rejection requires detailed reviewer feedback/comments (minimum 5 characters).',
        });
      }

      const reviewed = await QuestionService.reviewQuestion(
        req.params.id,
        decision,
        adminUserId,
        comments
      );

      return res.json({
        success: true,
        message: `Question status updated to ${reviewed.verification_status}.`,
        question: reviewed,
      });
    } catch (err) {
      if (err instanceof DatabaseError) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message,
          code: err.code,
        });
      }
      next(err);
    }
  }
);

/**
 * DELETE /api/admin/questions/:id
 * Soft-delete / archive question.
 */
questionRouter.delete(
  '/admin/questions/:id',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminUserId = req.user!.id;
      const archived = await QuestionService.archiveQuestion(req.params.id, adminUserId);
      return res.json({
        success: true,
        message: 'Question archived and deactivated successfully.',
        question: archived,
      });
    } catch (err) {
      if (err instanceof DatabaseError) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message,
          code: err.code,
        });
      }
      next(err);
    }
  }
);

// ==========================================
// GEMINI AI GENERATION ROUTES
// ==========================================

/**
 * POST /api/admin/generate-questions
 * Request candidate questions using Google Gemini on the backend.
 */
questionRouter.post(
  '/admin/generate-questions',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminUserId = req.user!.id;
      const { skill_id, topic_id, difficulty, count, prompt_notes } = req.body;

      if (!skill_id || !topic_id || !difficulty) {
        return res.status(400).json({
          success: false,
          message: 'skill_id, topic_id, and difficulty are required to trigger AI question generation.',
        });
      }

      if (!['easy', 'medium', 'hard'].includes(difficulty)) {
        return res.status(400).json({
          success: false,
          message: 'Invalid difficulty level. Must be easy, medium, or hard.',
        });
      }

      const result = await GeminiGenerationService.generateQuestions({
        skillId: skill_id,
        topicId: topic_id,
        difficulty,
        count: count ? parseInt(count, 10) : 3,
        promptNotes: prompt_notes,
        adminUserId,
      });

      return res.status(201).json({
        success: true,
        message: `Successfully generated ${result.generatedQuestions.length} candidate question(s) in pending_review status.`,
        job: result.job,
        questions: result.generatedQuestions,
        skippedDuplicates: result.skippedDuplicates,
        skippedInvalid: result.skippedInvalid,
      });
    } catch (err: any) {
      if (err instanceof DatabaseError) {
        return res.status(err.statusCode).json({
          success: false,
          message: err.message,
          code: err.code,
        });
      }
      next(err);
    }
  }
);

/**
 * GET /api/admin/generation-jobs
 * Retrieve recent AI question generation jobs.
 */
questionRouter.get(
  '/admin/generation-jobs',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;
      const jobs = await GeminiGenerationService.listJobs(limit);
      return res.json({
        success: true,
        jobs,
      });
    } catch (err) {
      next(err);
    }
  }
);

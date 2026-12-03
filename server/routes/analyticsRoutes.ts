import { Router, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { requireAuth, requireAdmin, requireStudent } from '../middleware/authMiddleware';
import { createRateLimiter } from '../middleware/securityMiddleware';
import { AuthenticatedRequest } from '../types/auth';
import { PerformanceComparisonService } from '../services/performanceComparisonService';
import { SkillGapService } from '../services/skillGapService';
import { AdminAnalyticsService } from '../services/adminAnalyticsService';
import { RoadmapService } from '../services/roadmapService';
import { DashboardService } from '../services/dashboardService';
import { DatabaseError } from '../utils/databaseErrors';

export const analyticsRouter = Router();

const roadmapGenerateRateLimit = createRateLimiter({
  windowMs: 60_000,
  maxRequests: 20,
  keyPrefix: 'roadmap-generate',
  message: 'Too many roadmap snapshot requests. Please wait before regenerating.',
});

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

// ==============================================================================
// STUDENT PERFORMANCE COMPARISON & SKILL-GAP ANALYSIS ENDPOINTS
// ==============================================================================

/**
 * GET /api/student/performance/comparisons
 * Derives student identity strictly from req.profile.id and returns all eligible
 * paired Pre/Post comparisons with comparability status & percentage-point deltas.
 */
analyticsRouter.get(
  '/student/performance/comparisons',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const comparisons = await PerformanceComparisonService.listStudentComparisons(studentId);
      res.json({
        success: true,
        count: comparisons.length,
        data: comparisons,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/performance/comparisons/:id
 * Returns one comparison record verifying strict ownership (403 if foreign student).
 */
analyticsRouter.get(
  '/student/performance/comparisons/:id',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const comparisonId = String(req.params.id);
      const comparison = await PerformanceComparisonService.getStudentComparisonById(
        studentId,
        comparisonId
      );
      res.json({
        success: true,
        data: comparison,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/skill-analysis
 * Derives current student proficiency across the 6 approved skills with evidence counts
 * and transparent weighting/recency policy.
 */
analyticsRouter.get(
  '/student/skill-analysis',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const analysis = await SkillGapService.getStudentSkillAnalysis(studentId);
      res.json({
        success: true,
        data: analysis,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/career-profiles
 * Returns active configured career profiles and their 6-skill target proficiency requirements.
 */
analyticsRouter.get(
  '/student/career-profiles',
  requireAuth,
  requireStudent,
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const profiles = await SkillGapService.listCareerProfiles(false);
      res.json({
        success: true,
        count: profiles.length,
        data: profiles,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/career-gap/:careerId
 * Computes skill gaps (0-100 scale) comparing the authenticated student's proficiency
 * against a selected career profile's configured requirements.
 */
analyticsRouter.get(
  '/student/career-gap/:careerId',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const careerId = String(req.params.careerId);
      const gapReport = await SkillGapService.getStudentCareerGap(studentId, careerId);
      res.json({
        success: true,
        data: gapReport,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

// ==============================================================================
// PHASE 10: STUDENT DASHBOARD OVERVIEW & PERSONALIZED LEARNING ROADMAPS
// ==============================================================================

/**
 * GET /api/student/dashboard/overview
 * Consolidated student dashboard metrics grounded in real local SQLite & ML service records.
 */
analyticsRouter.get(
  '/student/dashboard/overview',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const cid =
        typeof req.headers['x-correlation-id'] === 'string'
          ? req.headers['x-correlation-id']
          : crypto.randomUUID();
      const overview = await DashboardService.getStudentDashboardOverview(studentId, cid);
      res.json({
        success: true,
        data: overview,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/student/learning-roadmap
 * Computes the student's live personalized learning roadmap across the 6 approved skills.
 */
analyticsRouter.get(
  '/student/learning-roadmap',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const careerProfileId = req.query.career_profile_id
        ? String(req.query.career_profile_id)
        : null;
      const includeAiSummary = req.query.include_ai_summary === 'true';
      const result = await RoadmapService.getStudentRoadmap(studentId, {
        careerProfileId,
        includeAiSummary,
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
 * POST /api/student/learning-roadmap/generate
 * Computes and stores a new immutable roadmap snapshot for historical tracking.
 */
analyticsRouter.post(
  '/student/learning-roadmap/generate',
  requireAuth,
  requireStudent,
  roadmapGenerateRateLimit,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const careerProfileId = req.body?.career_profile_id
        ? String(req.body.career_profile_id)
        : null;
      const rawTrigger = String(req.body?.trigger_reason || 'manual_refresh');
      const allowedTriggers = new Set([
        'manual_refresh',
        'assessment_completed',
        'career_target_selected',
        'learning_progress_updated',
      ]);
      const triggerReason = (
        allowedTriggers.has(rawTrigger) ? rawTrigger : 'manual_refresh'
      ) as any;

      const result = await RoadmapService.generateAndPersistRoadmapSnapshot(studentId, {
        careerProfileId,
        triggerReason,
        includeAiSummary: req.body?.include_ai_summary !== false,
      });

      res.status(201).json({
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
 * GET /api/student/learning-roadmap/history
 * Returns historical roadmap snapshots owned strictly by the authenticated student.
 */
analyticsRouter.get(
  '/student/learning-roadmap/history',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const limit = req.query.limit ? parseInt(String(req.query.limit), 10) : 15;
      const result = await RoadmapService.listStudentRoadmapHistory(studentId, limit);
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

// ==============================================================================
// ADMIN ANALYTICS, DASHBOARD OVERVIEW & CAREER REQUIREMENT MANAGEMENT ENDPOINTS
// ==============================================================================

/**
 * GET /api/admin/dashboard/overview
 * Consolidated institutional administration metrics across users, question bank, assessments,
 * Algorithm Learning CMS, Python ML/XAI readiness, and system health (no student PII).
 */
analyticsRouter.get(
  '/admin/dashboard/overview',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const cid =
        typeof req.headers['x-correlation-id'] === 'string'
          ? req.headers['x-correlation-id']
          : crypto.randomUUID();
      const overview = await DashboardService.getAdminDashboardOverview(cid);
      res.json({
        success: true,
        data: overview,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/admin/analytics/performance
 * Aggregate cohort performance, valid pre/post improvement, and career gap summaries (no PII).
 */
analyticsRouter.get(
  '/admin/analytics/performance',
  requireAuth,
  requireAdmin,
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const overview = await AdminAnalyticsService.getPerformanceOverview();
      res.json({
        success: true,
        data: overview,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/admin/analytics/skill-distribution
 * Average score and proficiency band distribution across the 6 approved skills.
 */
analyticsRouter.get(
  '/admin/analytics/skill-distribution',
  requireAuth,
  requireAdmin,
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const dist = await AdminAnalyticsService.getSkillDistribution();
      res.json({
        success: true,
        data: dist,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * GET /api/admin/career-profiles
 * Lists all career profiles (including inactive) with skill requirements and provenance.
 */
analyticsRouter.get(
  '/admin/career-profiles',
  requireAuth,
  requireAdmin,
  async (_req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const profiles = await SkillGapService.listCareerProfiles(true);
      res.json({
        success: true,
        count: profiles.length,
        data: profiles,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleError(err, res, next);
    }
  }
);

/**
 * POST /api/admin/career-profiles
 * Creates a new career profile with 6-skill reference target proficiencies.
 */
analyticsRouter.post(
  '/admin/career-profiles',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminId = req.profile!.id;
      const created = await SkillGapService.createCareerProfile(adminId, req.body || {});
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
 * PATCH /api/admin/career-profiles/:careerId
 * Updates career profile metadata, active status, provenance, or description.
 */
analyticsRouter.patch(
  '/admin/career-profiles/:careerId',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminId = req.profile!.id;
      const careerId = String(req.params.careerId);
      const updated = await SkillGapService.updateCareerProfile(
        adminId,
        careerId,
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
 * PUT /api/admin/career-profiles/:careerId/requirements
 * Updates skill target proficiencies (strictly bounded to the 6 approved skills).
 */
analyticsRouter.put(
  '/admin/career-profiles/:careerId/requirements',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const adminId = req.profile!.id;
      const careerId = String(req.params.careerId);
      const requirements = req.body?.requirements;
      const updated = await SkillGapService.updateCareerRequirements(
        adminId,
        careerId,
        requirements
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

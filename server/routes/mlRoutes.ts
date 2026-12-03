import crypto from 'crypto';
import { Router, Response, NextFunction } from 'express';
import { requireAuth, requireAdmin, requireStudent } from '../middleware/authMiddleware';
import { AuthenticatedRequest } from '../types/auth';
import { MlServiceClient, MlServiceError } from '../services/mlServiceClient';
import { SkillGapService } from '../services/skillGapService';
import { AlgorithmLearningService } from '../services/algorithmLearningService';
import { QuestionSelectionService } from '../services/questionSelectionService';
import { XaiGuidanceService } from '../services/xaiGuidanceService';
import { DatabaseError } from '../utils/databaseErrors';

export const mlRouter = Router();

function getCorrelationId(req: AuthenticatedRequest): string {
  const headerVal = req.headers['x-correlation-id'];
  if (typeof headerVal === 'string' && headerVal.trim()) {
    return headerVal.trim();
  }
  return crypto.randomUUID();
}

function handleMlError(err: unknown, res: Response, next: NextFunction) {
  if (err instanceof MlServiceError) {
    res.status(err.statusCode).json({
      success: false,
      error: err.message,
      message: err.message,
      code: err.code,
      details: err.details,
      timestamp: new Date().toISOString(),
    });
    return;
  }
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

async function resolveAllowedCareerCodes(): Promise<string[] | undefined> {
  try {
    const profiles = await SkillGapService.listCareerProfiles(false);
    const codes = profiles.map((p) => p.career_code).filter(Boolean);
    return codes.length > 0 ? codes : undefined;
  } catch {
    return undefined;
  }
}

// ==============================================================================
// ADMIN ML MANAGEMENT ENDPOINTS
// ==============================================================================

/**
 * GET /api/admin/ml/status
 * Reports Python ML service connectivity, active model readiness, and training requirements.
 */
mlRouter.get(
  '/admin/ml/status',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const cid = getCorrelationId(req);
    try {
      const statusData = await MlServiceClient.getStatus(cid);
      res.json({
        success: true,
        data: {
          service_available: true,
          configured: MlServiceClient.isConfigured(),
          ...statusData,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      if (err instanceof MlServiceError && req.query.strict !== 'true') {
        res.json({
          success: true,
          data: {
            service_available: false,
            configured: MlServiceClient.isConfigured(),
            service: 'careerpath-python-ml-service',
            service_status: 'unavailable',
            model_readiness: 'MODEL_NOT_READY',
            training_data_status: 'NOT_CONFIGURED',
            active_model_version: null,
            active_model_type: null,
            feature_schema_version: 'v1.0.0',
            approved_features: [
              'python_score',
              'oops_score',
              'data_structures_score',
              'algorithms_score',
              'sql_score',
              'web_development_score',
            ],
            total_registered_models: 0,
            total_training_runs: 0,
            error_code: err.code,
            message: err.message,
            required_for_training: [
              'Configure ML_SERVICE_URL and ML_SERVICE_API_TOKEN on the Express server and run python-ml-service.',
              'Provide a documented, authorized labeled career dataset containing all 6 approved skill features (0-100 scale).',
            ],
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }
      handleMlError(err, res, next);
    }
  }
);

/**
 * POST /api/admin/ml/validate-dataset
 * Validates a supplied labeled dataset's provenance, schema, bounds, duplicates & sufficiency.
 */
mlRouter.post(
  '/admin/ml/validate-dataset',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const cid = getCorrelationId(req);
      const allowedCodes = await resolveAllowedCareerCodes();
      const body = { ...(req.body || {}) };
      if (!body.allowed_career_codes && allowedCodes) {
        body.allowed_career_codes = allowedCodes;
      }
      const summary = await MlServiceClient.validateDataset(body, {
        correlationId: cid,
        adminUserId: req.profile!.id,
      });
      res.json({
        success: true,
        data: summary,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

/**
 * POST /api/admin/ml/train
 * Triggers Decision Tree training & evaluation on an authorized dataset.
 * Never activates synthetic test fixtures in production.
 */
mlRouter.post(
  '/admin/ml/train',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const cid = getCorrelationId(req);
      const allowedCodes = await resolveAllowedCareerCodes();
      const body = {
        ...(req.body || {}),
        allow_synthetic_test_fixture: false,
      };
      if (!body.allowed_career_codes && allowedCodes) {
        body.allowed_career_codes = allowedCodes;
      }
      const run = await MlServiceClient.trainModel(body, {
        correlationId: cid,
        adminUserId: req.profile!.id,
      });
      res.json({
        success: true,
        data: run,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

mlRouter.get(
  '/admin/ml/training-runs',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const data = await MlServiceClient.listTrainingRuns(getCorrelationId(req));
      res.json({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

mlRouter.get(
  '/admin/ml/training-runs/:runId',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const data = await MlServiceClient.getTrainingRun(
        String(req.params.runId),
        getCorrelationId(req)
      );
      res.json({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

mlRouter.get(
  '/admin/ml/models',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const data = await MlServiceClient.listModels(getCorrelationId(req));
      res.json({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

mlRouter.get(
  '/admin/ml/models/:version/evaluation',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const data = await MlServiceClient.getModelEvaluation(
        String(req.params.version),
        getCorrelationId(req)
      );
      res.json({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

mlRouter.post(
  '/admin/ml/models/:version/activate',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const data = await MlServiceClient.activateModel(
        String(req.params.version),
        req.profile!.id,
        req.body?.notes,
        getCorrelationId(req)
      );
      res.json({
        success: true,
        data,
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

// ==============================================================================
// STUDENT ML READINESS & PREDICTION ENDPOINTS
// Authoritative 6-skill proficiencies ALWAYS come from Phase 6 SkillGapService.
// ==============================================================================

/**
 * GET /api/student/ml/readiness
 * Returns whether the Python Decision Tree model is ready AND whether the authenticated
 * student has completed assessment evidence across all 6 approved skills.
 */
mlRouter.get(
  '/student/ml/readiness',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const cid = getCorrelationId(req);
    try {
      const studentId = req.profile!.id;
      const skillAnalysis = await SkillGapService.getStudentSkillAnalysis(studentId);
      const vectorInfo = MlServiceClient.buildStudentFeatureVector(skillAnalysis);

      let serviceAvailable = false;
      let modelReadiness: 'MODEL_READY' | 'MODEL_NOT_READY' | 'SERVICE_UNAVAILABLE' =
        'SERVICE_UNAVAILABLE';
      let activeModelVersion: string | null = null;
      let statusMessage =
        'Career prediction is not available yet because the ML service is offline or not configured.';

      try {
        const mlStatus = await MlServiceClient.getStatus(cid);
        serviceAvailable = true;
        modelReadiness =
          mlStatus.model_readiness === 'MODEL_READY' ? 'MODEL_READY' : 'MODEL_NOT_READY';
        activeModelVersion = mlStatus.active_model_version || null;
        statusMessage =
          modelReadiness === 'MODEL_READY'
            ? vectorInfo.isComplete
              ? 'Active Decision Tree model and complete 6-skill evidence are ready for classification.'
              : `Model is ready, but assessment evidence is incomplete for: ${vectorInfo.missingSkills.join(', ')}.`
            : 'Career prediction is not available yet because the validated Decision Tree model has not been trained.';
      } catch {
        serviceAvailable = false;
        modelReadiness = 'SERVICE_UNAVAILABLE';
      }

      res.json({
        success: true,
        data: {
          service_available: serviceAvailable,
          model_readiness: modelReadiness,
          active_model_version: activeModelVersion,
          student_evidence_complete: vectorInfo.isComplete,
          evaluated_skills_count: vectorInfo.evaluatedCount,
          missing_skills: vectorInfo.missingSkills,
          completed_attempts_count: vectorInfo.completedAttemptsCount,
          feature_schema_version: 'v1.0.0',
          feature_vector_preview: vectorInfo.features,
          message: statusMessage,
          disclaimer:
            'Decision Tree classification reflects patterns in authorized training data and does NOT guarantee employability, placement, or hiring outcomes.',
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

/**
 * POST /api/student/ml/predict
 * Derives the 6-skill proficiency vector strictly from the authenticated student's SQLite
 * assessment records (Phase 6 SkillGapService) and requests classification from Python ML service.
 */
mlRouter.post(
  '/student/ml/predict',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const cid = getCorrelationId(req);
    try {
      const studentId = req.profile!.id;
      const skillAnalysis = await SkillGapService.getStudentSkillAnalysis(studentId);
      const vectorInfo = MlServiceClient.buildStudentFeatureVector(skillAnalysis);

      const prediction = await MlServiceClient.predict(vectorInfo.features, {
        correlationId: cid,
        allowImputation: false,
      });

      let predictedCareerTitle: string | null = null;
      if (prediction.predicted_career_code) {
        try {
          const profiles = await SkillGapService.listCareerProfiles(false);
          const matched = profiles.find((p) => p.career_code === prediction.predicted_career_code);
          predictedCareerTitle = matched?.career_title || prediction.predicted_career_code;
        } catch {
          predictedCareerTitle = prediction.predicted_career_code;
        }
      }

      res.json({
        success: true,
        data: {
          ...prediction,
          predicted_career_title: predictedCareerTitle,
          student_evidence_complete: vectorInfo.isComplete,
          missing_skills: vectorInfo.missingSkills,
          feature_vector_used: vectorInfo.features,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

// ==============================================================================
// PHASE 9: ADMIN EXPLAINABLE AI (XAI) DIAGNOSTICS
// ==============================================================================

async function buildAdminLabelMappingAudit(targetLabels: string[]) {
  try {
    const profiles = await SkillGapService.listCareerProfiles(true);
    const byCode = new Map(profiles.map((p) => [p.career_code, p]));
    return (targetLabels || []).map((code) => {
      const matched = byCode.get(code);
      return {
        career_code: code,
        mapped: Boolean(matched),
        career_title: matched?.career_title || null,
        is_active: matched ? matched.is_active : false,
      };
    });
  } catch {
    return (targetLabels || []).map((code) => ({
      career_code: code,
      mapped: false,
      career_title: null,
      is_active: false,
    }));
  }
}

mlRouter.get(
  '/admin/ml/feature-importance',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const data = await MlServiceClient.getActiveFeatureImportance(getCorrelationId(req));
      const audit = await buildAdminLabelMappingAudit(data.target_career_labels || []);
      res.json({
        success: true,
        data: {
          ...data,
          career_label_mapping_audit: audit,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

mlRouter.get(
  '/admin/ml/model-explainability',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const cid = getCorrelationId(req);
    try {
      const mlStatus = await MlServiceClient.getStatus(cid);
      const activeVersion = mlStatus.active_model_version;
      if (!activeVersion) {
        res.json({
          success: true,
          data: {
            status: 'MODEL_NOT_READY',
            model_version: null,
            message:
              'Model explainability is not available yet because no validated ML model is trained and active.',
            supported_xai_methods: [],
            global_feature_importance: [],
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const [explainability, evalData] = await Promise.all([
        MlServiceClient.getModelExplainability(activeVersion, cid),
        MlServiceClient.getModelEvaluation(activeVersion, cid).catch(() => null),
      ]);
      const audit = await buildAdminLabelMappingAudit(explainability.target_career_labels || []);
      const supportedMethods = [
        'scikit_learn_gini_importance',
        'decision_tree_node_path_trace',
        'leaf_class_distribution',
      ];
      if (explainability.shap_available) {
        supportedMethods.push('shap_tree_explainer');
      }

      res.json({
        success: true,
        data: {
          status: 'OK',
          ...explainability,
          supported_xai_methods: supportedMethods,
          career_label_mapping_audit: audit,
          evaluation_summary: evalData?.evaluation
            ? {
                accuracy: evalData.evaluation.accuracy,
                macro_f1: evalData.evaluation.macro_f1,
                balanced_accuracy: evalData.evaluation.balanced_accuracy,
                baseline_accuracy: evalData.evaluation.baseline_accuracy,
                sample_count_train: evalData.evaluation.sample_count_train,
                sample_count_test: evalData.evaluation.sample_count_test,
              }
            : null,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

mlRouter.get(
  '/admin/ml/models/:version/explainability',
  requireAuth,
  requireAdmin,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const cid = getCorrelationId(req);
    const version = String(req.params.version);
    try {
      const [explainability, evalData] = await Promise.all([
        MlServiceClient.getModelExplainability(version, cid),
        MlServiceClient.getModelEvaluation(version, cid).catch(() => null),
      ]);
      const audit = await buildAdminLabelMappingAudit(explainability.target_career_labels || []);
      const supportedMethods = [
        'scikit_learn_gini_importance',
        'decision_tree_node_path_trace',
        'leaf_class_distribution',
      ];
      if (explainability.shap_available) {
        supportedMethods.push('shap_tree_explainer');
      }

      res.json({
        success: true,
        data: {
          status: 'OK',
          ...explainability,
          supported_xai_methods: supportedMethods,
          career_label_mapping_audit: audit,
          evaluation_summary: evalData?.evaluation
            ? {
                accuracy: evalData.evaluation.accuracy,
                macro_f1: evalData.evaluation.macro_f1,
                balanced_accuracy: evalData.evaluation.balanced_accuracy,
                baseline_accuracy: evalData.evaluation.baseline_accuracy,
                sample_count_train: evalData.evaluation.sample_count_train,
                sample_count_test: evalData.evaluation.sample_count_test,
              }
            : null,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

// ==============================================================================
// PHASE 9: STUDENT EXPLAINABLE AI & INTELLIGENT CAREER RECOMMENDATIONS
// Strictly separates ML Career Prediction (Phase 8-9) vs Career Skill-Gap (Phase 6).
// ==============================================================================

mlRouter.post(
  '/student/ml/predict-with-explanation',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const cid = getCorrelationId(req);
    try {
      const studentId = req.profile!.id;
      const skillAnalysis = await SkillGapService.getStudentSkillAnalysis(studentId);
      const vectorInfo = MlServiceClient.buildStudentFeatureVector(skillAnalysis);

      const includeShap = req.body?.include_shap !== false;
      const includeAiSummary = req.body?.include_ai_summary !== false;

      const xaiResponse = await MlServiceClient.explainPrediction(vectorInfo.features, {
        correlationId: cid,
        allowImputation: false,
        includeShap,
      });

      if (xaiResponse.status !== 'EXPLANATION_OK') {
        res.json({
          success: true,
          data: {
            ...xaiResponse,
            student_evidence_complete: vectorInfo.isComplete,
            evaluated_skills_count: vectorInfo.evaluatedCount,
            missing_skills: vectorInfo.missingSkills,
            feature_vector_used: vectorInfo.features,
            phase6_skill_analysis: skillAnalysis,
          },
          timestamp: new Date().toISOString(),
        });
        return;
      }

      // Strictly map model output classes against active SQLite career_profiles
      const [approvedSkills, careerProfiles, publishedTopics, evalReport] = await Promise.all([
        QuestionSelectionService.getApprovedSkillRules(),
        SkillGapService.listCareerProfiles(false).catch(() => []),
        AlgorithmLearningService.listPublishedTopics(studentId, {}).catch(() => []),
        xaiResponse.model_version
          ? MlServiceClient.getModelEvaluation(xaiResponse.model_version, cid).catch(() => null)
          : Promise.resolve(null),
      ]);

      const mapping = XaiGuidanceService.mapModelLabelsToCareerProfiles(
        xaiResponse.predicted_career_code,
        xaiResponse.ranked_predictions || [],
        careerProfiles
      );

      // Compute separate Phase 6 Career Skill-Gap Analysis ONLY for the exact mapped career profile
      const phase6GapAnalysis = mapping.matchedCareerProfile
        ? SkillGapService.computeCareerGapFromData(
            mapping.matchedCareerProfile,
            skillAnalysis,
            approvedSkills
          )
        : null;

      const guidance = XaiGuidanceService.buildPersonalizedGuidance({
        gapReport: phase6GapAnalysis,
        studentAnalysis: skillAnalysis,
        publishedTopics,
      });

      // Optional Gemini plain-language translation strictly grounded in verified XAI JSON
      const topRanked = mapping.rankedPredictions[0];
      const aiTranslation = includeAiSummary
        ? await XaiGuidanceService.generateGroundedPlainLanguageSummary({
            predictedCareerCode: xaiResponse.predicted_career_code,
            predictedCareerTitle: mapping.predictedCareerTitle,
            modelVersion: xaiResponse.model_version,
            topProbabilityPct: topRanked ? topRanked.probability_percentage : 0,
            decisionPath: xaiResponse.decision_path || [],
            leafSummary: xaiResponse.leaf_explanation?.summary || '',
            topGlobalFeatures: xaiResponse.global_feature_importance || [],
            priorityGapSkills: phase6GapAnalysis?.priority_improvement_skills || [],
          })
        : {
            plain_language_summary: null,
            plain_language_source: 'none' as const,
            note: 'Plain-language summary omitted by request.',
          };

      const persistenceStatus = xaiResponse.prediction_id
        ? await MlServiceClient.saveStudentPredictionExplanation({
            externalPredictionId: xaiResponse.prediction_id,
            studentId,
            modelVersion: xaiResponse.model_version,
            modelType: xaiResponse.model_type || 'decision_tree_classifier',
            featureSchemaVersion: xaiResponse.feature_schema_version || 'v1.0.0',
            careerProfileId: mapping.matchedCareerProfile?.id || null,
            predictedCareerCode: xaiResponse.predicted_career_code,
            predictedCareerTitle: mapping.predictedCareerTitle,
            careerMappingStatus: mapping.careerMappingStatus,
            featureVectorUsed: xaiResponse.feature_vector_used || vectorInfo.features,
            modelOutputScores: xaiResponse.model_output_scores || {},
            rankedPredictions: mapping.rankedPredictions,
            explanationMethod: xaiResponse.explanation_method,
            imputationApplied: Boolean(xaiResponse.imputation_applied),
            disclaimer: xaiResponse.disclaimer,
            decisionPath: xaiResponse.decision_path || [],
            leafExplanation: xaiResponse.leaf_explanation || null,
            globalFeatureImportance: xaiResponse.global_feature_importance || [],
            shapExplanation: xaiResponse.shap_explanation || null,
            plainLanguageSummary: aiTranslation.plain_language_summary,
            plainLanguageSource: aiTranslation.plain_language_source,
            limitations: xaiResponse.limitations || [],
            careerGapSnapshot: phase6GapAnalysis,
            recommendedLearningTopics: guidance.recommendations,
            explanationTimestamp: xaiResponse.explanation_timestamp,
          })
        : 'skipped';

      res.json({
        success: true,
        data: {
          ...xaiResponse,
          predicted_career_title: mapping.predictedCareerTitle,
          career_profile_id: mapping.matchedCareerProfile?.id || null,
          career_mapping_status: mapping.careerMappingStatus,
          unmapped_career_codes: mapping.unmappedCareerCodes,
          ranked_predictions: mapping.rankedPredictions,
          evaluation_summary: evalReport?.evaluation
            ? {
                accuracy: evalReport.evaluation.accuracy,
                macro_f1: evalReport.evaluation.macro_f1,
                balanced_accuracy: evalReport.evaluation.balanced_accuracy,
                baseline_accuracy: evalReport.evaluation.baseline_accuracy,
                sample_count_train: evalReport.evaluation.sample_count_train,
                sample_count_test: evalReport.evaluation.sample_count_test,
              }
            : null,
          plain_language_summary: aiTranslation.plain_language_summary,
          plain_language_source: aiTranslation.plain_language_source,
          plain_language_note: aiTranslation.note,
          student_evidence_complete: vectorInfo.isComplete,
          evaluated_skills_count: vectorInfo.evaluatedCount,
          missing_skills: vectorInfo.missingSkills,
          // Explicit separation of Phase 8-9 ML prediction vs Phase 6 Career Skill-Gap Analysis
          section_labels: {
            ml_prediction: 'ML Career Prediction (Decision Tree Classification)',
            skill_gap_analysis: 'Career Skill-Gap Analysis (Rule-Based Proficiency vs Target)',
          },
          phase6_skill_analysis: skillAnalysis,
          career_gap_analysis: phase6GapAnalysis,
          personalized_guidance: guidance.recommendations,
          guidance_note: guidance.guidance_note,
          persistence_status: persistenceStatus,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

mlRouter.get(
  '/student/ml/explanations/:predictionId',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    try {
      const studentId = req.profile!.id;
      const predictionId = String(req.params.predictionId);
      const record = await MlServiceClient.getStudentPredictionByExternalId(studentId, predictionId);
      if (!record) {
        res.status(404).json({
          success: false,
          error: `Prediction explanation '${predictionId}' was not found for your account.`,
          code: 'NOT_FOUND',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.json({
        success: true,
        data: {
          ...record,
          section_labels: {
            ml_prediction: 'ML Career Prediction (Historical Snapshot)',
            skill_gap_analysis: 'Career Skill-Gap Analysis (Rule-Based Proficiency vs Target)',
          },
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

mlRouter.get(
  '/student/ml/career-recommendations',
  requireAuth,
  requireStudent,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const cid = getCorrelationId(req);
    try {
      const studentId = req.profile!.id;
      const [skillAnalysis, careerProfiles, recentPredictions, publishedTopics] = await Promise.all([
        SkillGapService.getStudentSkillAnalysis(studentId),
        SkillGapService.listCareerProfiles(false).catch(() => []),
        MlServiceClient.listStudentPredictions(studentId, 8),
        AlgorithmLearningService.listPublishedTopics(studentId, {}).catch(() => []),
      ]);

      const vectorInfo = MlServiceClient.buildStudentFeatureVector(skillAnalysis);

      let serviceAvailable = false;
      let modelReadiness: 'MODEL_READY' | 'MODEL_NOT_READY' | 'SERVICE_UNAVAILABLE' =
        'SERVICE_UNAVAILABLE';
      let activeModelVersion: string | null = null;
      let globalFeatureImportance: any[] = [];

      try {
        const mlStatus = await MlServiceClient.getStatus(cid);
        serviceAvailable = true;
        modelReadiness =
          mlStatus.model_readiness === 'MODEL_READY' ? 'MODEL_READY' : 'MODEL_NOT_READY';
        activeModelVersion = mlStatus.active_model_version || null;
        if (modelReadiness === 'MODEL_READY') {
          const impRes = await MlServiceClient.getActiveFeatureImportance(cid).catch(() => null);
          globalFeatureImportance = impRes?.importances || [];
        }
      } catch {
        serviceAvailable = false;
        modelReadiness = 'SERVICE_UNAVAILABLE';
      }

      let latestExplanation: Record<string, any> | null = null;
      if (recentPredictions.length > 0 && recentPredictions[0].external_prediction_id) {
        latestExplanation = await MlServiceClient.getStudentPredictionByExternalId(
          studentId,
          recentPredictions[0].external_prediction_id
        ).catch(() => null);
      }

      res.json({
        success: true,
        data: {
          ml_readiness: {
            service_available: serviceAvailable,
            model_readiness: modelReadiness,
            active_model_version: activeModelVersion,
            student_evidence_complete: vectorInfo.isComplete,
            evaluated_skills_count: vectorInfo.evaluatedCount,
            missing_skills: vectorInfo.missingSkills,
            completed_attempts_count: vectorInfo.completedAttemptsCount,
            feature_schema_version: 'v1.0.0',
            feature_vector_preview: vectorInfo.features,
          },
          active_global_feature_importance: globalFeatureImportance,
          latest_explanation: latestExplanation,
          recent_predictions: recentPredictions,
          phase6_skill_analysis: skillAnalysis,
          career_profiles: careerProfiles,
          algorithm_learning_topics_count: publishedTopics.length,
        },
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      handleMlError(err, res, next);
    }
  }
);

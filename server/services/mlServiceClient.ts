import crypto from 'crypto';
import {
  generateUuid,
  getDb,
  intToBool,
  nowIso,
  parseJsonSafe,
  toIntBool,
  toJsonString,
} from '../database/connection';
import { serverEnv } from '../config/env';
import { StudentSkillAnalysisPayload } from '../types/analytics';
import { DatabaseError } from '../utils/databaseErrors';
import { SystemSettingsService } from './systemSettingsService';
import { XaiGuidanceService } from './xaiGuidanceService';

export interface SkillFeatureVector {
  python_score: number | null;
  oops_score: number | null;
  data_structures_score: number | null;
  algorithms_score: number | null;
  sql_score: number | null;
  web_development_score: number | null;
}

export interface StudentFeatureBuildResult {
  features: SkillFeatureVector;
  evaluatedCount: number;
  missingSkills: string[];
  isComplete: boolean;
  completedAttemptsCount: number;
}

export class MlServiceError extends DatabaseError {
  public readonly details?: unknown;

  constructor(message: string, statusCode = 503, code = 'ML_SERVICE_UNAVAILABLE', details?: unknown) {
    super(message, statusCode, code);
    this.name = 'MlServiceError';
    this.details = details;
  }
}

const SKILL_CODE_TO_FEATURE: Record<string, keyof SkillFeatureVector> = {
  SKILL_01: 'python_score',
  SKILL_02: 'oops_score',
  SKILL_03: 'data_structures_score',
  SKILL_04: 'algorithms_score',
  SKILL_05: 'sql_score',
  SKILL_06: 'web_development_score',
};

export class MlServiceClient {
  static getConfig() {
    const settingUrl = SystemSettingsService.getSettingValue('ml_service_url', '').trim();
    const envUrl = (serverEnv.ML_SERVICE_URL || process.env.ML_SERVICE_URL || '').trim();
    const baseUrl = (settingUrl || envUrl).replace(/\/+$/, '');
    const apiToken = (serverEnv.ML_SERVICE_API_TOKEN || process.env.ML_SERVICE_API_TOKEN || '').trim();
    const timeoutMs = serverEnv.ML_SERVICE_TIMEOUT_MS || 10000;

    return { baseUrl, apiToken, timeoutMs };
  }

  static isConfigured(): boolean {
    const { baseUrl, apiToken } = this.getConfig();
    return Boolean(baseUrl && apiToken);
  }

  /**
   * Maps Phase 6 StudentSkillAnalysisPayload into the canonical v1.0.0 6-skill ML feature vector.
   */
  static buildStudentFeatureVector(analysis: StudentSkillAnalysisPayload): StudentFeatureBuildResult {
    const features: SkillFeatureVector = {
      python_score: null,
      oops_score: null,
      data_structures_score: null,
      algorithms_score: null,
      sql_score: null,
      web_development_score: null,
    };

    const missingSkills: string[] = [];
    let evaluatedCount = 0;

    for (const skill of analysis.skills) {
      const featureKey = SKILL_CODE_TO_FEATURE[skill.skill_code];
      if (!featureKey) continue;
      if (skill.status === 'evaluated' && skill.current_proficiency !== null) {
        features[featureKey] = skill.current_proficiency;
        evaluatedCount += 1;
      } else {
        features[featureKey] = null;
        missingSkills.push(skill.skill_name);
      }
    }

    for (const [code, key] of Object.entries(SKILL_CODE_TO_FEATURE)) {
      if (features[key] === null && !analysis.skills.some((s) => s.skill_code === code)) {
        missingSkills.push(code);
      }
    }

    return {
      features,
      evaluatedCount,
      missingSkills,
      isComplete: evaluatedCount === 6 && missingSkills.length === 0,
      completedAttemptsCount: analysis.completed_attempts_count,
    };
  }

  private static async request<T>(
    method: 'GET' | 'POST',
    endpointPath: string,
    options: {
      body?: unknown;
      correlationId?: string;
      requireAuthToken?: boolean;
      overrideBaseUrl?: string;
      overrideToken?: string;
      overrideTimeoutMs?: number;
    } = {}
  ): Promise<T> {
    const cfg = this.getConfig();
    const baseUrl = (options.overrideBaseUrl ?? cfg.baseUrl).replace(/\/+$/, '');
    const apiToken = options.overrideToken ?? cfg.apiToken;
    const timeoutMs = options.overrideTimeoutMs ?? cfg.timeoutMs;
    const requireAuth = options.requireAuthToken !== false;

    if (!baseUrl) {
      throw new MlServiceError(
        'Python ML service URL (ML_SERVICE_URL) is not configured on the backend server.',
        503,
        'ML_SERVICE_NOT_CONFIGURED'
      );
    }

    if (requireAuth && !apiToken) {
      throw new MlServiceError(
        'Python ML service token (ML_SERVICE_API_TOKEN) is not configured on the backend server.',
        503,
        'ML_SERVICE_TOKEN_MISSING'
      );
    }

    const correlationId = options.correlationId || crypto.randomUUID();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const url = `${baseUrl}${endpointPath}`;
    const startMs = Date.now();

    try {
      const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Correlation-Id': correlationId,
      };
      if (requireAuth) {
        headers.Authorization = `Bearer ${apiToken}`;
      }
      if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }

      const res = await fetch(url, {
        method,
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
        signal: controller.signal,
      });

      const rawText = await res.text();
      let parsed: any = null;
      if (rawText) {
        try {
          parsed = JSON.parse(rawText);
        } catch {
          throw new MlServiceError(
            `Python ML service returned malformed JSON (status ${res.status}).`,
            502,
            'ML_SERVICE_INVALID_RESPONSE'
          );
        }
      }

      if (!res.ok) {
        const upstreamDetail =
          parsed?.detail || parsed?.message || parsed?.error || res.statusText || 'Upstream ML error';
        const statusCode = res.status >= 400 && res.status < 500 ? res.status : 502;
        throw new MlServiceError(
          String(upstreamDetail),
          statusCode,
          res.status === 401 || res.status === 403 ? 'ML_SERVICE_AUTH_ERROR' : 'ML_SERVICE_UPSTREAM_ERROR',
          parsed
        );
      }

      return parsed as T;
    } catch (err: any) {
      if (err instanceof MlServiceError) {
        throw err;
      }
      if (err?.name === 'AbortError') {
        console.warn(`[MLClient] Timeout after ${timeoutMs}ms calling ${endpointPath} cid=${correlationId}`);
        throw new MlServiceError(
          `Python ML service timed out after ${timeoutMs}ms.`,
          504,
          'ML_SERVICE_TIMEOUT'
        );
      }
      console.warn(
        `[MLClient] Connection failure calling ${endpointPath} (${Date.now() - startMs}ms) cid=${correlationId}: ${err?.message || err}`
      );
      throw new MlServiceError(
        'Python ML service is unreachable or offline.',
        503,
        'ML_SERVICE_UNAVAILABLE'
      );
    } finally {
      clearTimeout(timer);
    }
  }

  static async getHealth(overrides?: { baseUrl?: string; timeoutMs?: number }) {
    return this.request<Record<string, any>>('GET', '/health', {
      requireAuthToken: false,
      overrideBaseUrl: overrides?.baseUrl,
      overrideTimeoutMs: overrides?.timeoutMs,
    });
  }

  static async getStatus(
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    return this.request<Record<string, any>>('GET', '/api/v1/ml/status', {
      correlationId,
      overrideBaseUrl: overrides?.baseUrl,
      overrideToken: overrides?.token,
      overrideTimeoutMs: overrides?.timeoutMs,
    });
  }

  static async validateDataset(
    payload: Record<string, any>,
    context: { correlationId?: string; adminUserId?: string } = {},
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    const summary = await this.request<Record<string, any>>('POST', '/api/v1/ml/validate-dataset', {
      body: payload,
      correlationId: context.correlationId,
      overrideBaseUrl: overrides?.baseUrl,
      overrideToken: overrides?.token,
      overrideTimeoutMs: overrides?.timeoutMs,
    });

    this.syncDatasetMetadata(payload.provenance, summary, context.adminUserId);
    return summary;
  }

  static async trainModel(
    payload: Record<string, any>,
    context: { correlationId?: string; adminUserId?: string } = {},
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    const run = await this.request<Record<string, any>>('POST', '/api/v1/ml/train', {
      body: payload,
      correlationId: context.correlationId,
      overrideBaseUrl: overrides?.baseUrl,
      overrideToken: overrides?.token,
      overrideTimeoutMs: overrides?.timeoutMs,
    });

    this.syncTrainingRunMetadata(payload, run, context.adminUserId);
    return run;
  }

  static async listTrainingRuns(
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    return this.request<{ runs: any[]; total: number }>('GET', '/api/v1/ml/training-runs', {
      correlationId,
      overrideBaseUrl: overrides?.baseUrl,
      overrideToken: overrides?.token,
      overrideTimeoutMs: overrides?.timeoutMs,
    });
  }

  static async getTrainingRun(
    runId: string,
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    return this.request<Record<string, any>>('GET', `/api/v1/ml/training-runs/${encodeURIComponent(runId)}`, {
      correlationId,
      overrideBaseUrl: overrides?.baseUrl,
      overrideToken: overrides?.token,
      overrideTimeoutMs: overrides?.timeoutMs,
    });
  }

  static async listModels(
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    return this.request<{ active_version: string | null; models: any[]; total: number }>(
      'GET',
      '/api/v1/ml/models',
      {
        correlationId,
        overrideBaseUrl: overrides?.baseUrl,
        overrideToken: overrides?.token,
        overrideTimeoutMs: overrides?.timeoutMs,
      }
    );
  }

  static async getModelEvaluation(
    version: string,
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    return this.request<Record<string, any>>(
      'GET',
      `/api/v1/ml/models/${encodeURIComponent(version)}/evaluation`,
      {
        correlationId,
        overrideBaseUrl: overrides?.baseUrl,
        overrideToken: overrides?.token,
        overrideTimeoutMs: overrides?.timeoutMs,
      }
    );
  }

  static async activateModel(
    version: string,
    activatedBy: string,
    notes?: string,
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    const result = await this.request<Record<string, any>>(
      'POST',
      `/api/v1/ml/models/${encodeURIComponent(version)}/activate`,
      {
        body: { activated_by: activatedBy, notes },
        correlationId,
        overrideBaseUrl: overrides?.baseUrl,
        overrideToken: overrides?.token,
        overrideTimeoutMs: overrides?.timeoutMs,
      }
    );

    this.syncModelActivationMetadata(version, activatedBy, result.activated_at);
    return result;
  }

  static async predict(
    features: SkillFeatureVector,
    options: {
      correlationId?: string;
      allowImputation?: boolean;
      overrideBaseUrl?: string;
      overrideToken?: string;
      overrideTimeoutMs?: number;
    } = {}
  ) {
    return this.request<Record<string, any>>('POST', '/api/v1/ml/predict', {
      body: {
        features,
        feature_schema_version: 'v1.0.0',
        correlation_id: options.correlationId,
        allow_imputation: Boolean(options.allowImputation),
      },
      correlationId: options.correlationId,
      overrideBaseUrl: options.overrideBaseUrl,
      overrideToken: options.overrideToken,
      overrideTimeoutMs: options.overrideTimeoutMs,
    });
  }

  // ============================================================================
  // PHASE 9: PYTHON XAI ENDPOINTS & LOCAL SQLITE PERSISTENCE
  // ============================================================================

  static async getActiveFeatureImportance(
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    return this.request<Record<string, any>>('GET', '/api/v1/ml/models/active/feature-importance', {
      correlationId,
      overrideBaseUrl: overrides?.baseUrl,
      overrideToken: overrides?.token,
      overrideTimeoutMs: overrides?.timeoutMs,
    });
  }

  static async getVersionFeatureImportance(
    version: string,
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    return this.request<Record<string, any>>(
      'GET',
      `/api/v1/ml/models/${encodeURIComponent(version)}/feature-importance`,
      {
        correlationId,
        overrideBaseUrl: overrides?.baseUrl,
        overrideToken: overrides?.token,
        overrideTimeoutMs: overrides?.timeoutMs,
      }
    );
  }

  static async getModelExplainability(
    version: string,
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    return this.request<Record<string, any>>(
      'GET',
      `/api/v1/ml/models/${encodeURIComponent(version)}/explainability`,
      {
        correlationId,
        overrideBaseUrl: overrides?.baseUrl,
        overrideToken: overrides?.token,
        overrideTimeoutMs: overrides?.timeoutMs,
      }
    );
  }

  static async explainPrediction(
    features: SkillFeatureVector,
    options: {
      correlationId?: string;
      allowImputation?: boolean;
      includeShap?: boolean;
      overrideBaseUrl?: string;
      overrideToken?: string;
      overrideTimeoutMs?: number;
    } = {}
  ) {
    const defaultMode = SystemSettingsService.getSettingValue(
      'ml_explanation_default_mode',
      'shap_with_tree_path'
    );
    const includeShap =
      options.includeShap !== undefined
        ? options.includeShap
        : defaultMode === 'shap_with_tree_path';

    return this.request<Record<string, any>>('POST', '/api/v1/ml/explain', {
      body: {
        features,
        feature_schema_version: 'v1.0.0',
        correlation_id: options.correlationId,
        allow_imputation: Boolean(options.allowImputation),
        include_shap: includeShap,
      },
      correlationId: options.correlationId,
      overrideBaseUrl: options.overrideBaseUrl,
      overrideToken: options.overrideToken,
      overrideTimeoutMs: options.overrideTimeoutMs,
    });
  }

  static async explainDecisionPath(
    features: SkillFeatureVector,
    options: {
      correlationId?: string;
      allowImputation?: boolean;
      overrideBaseUrl?: string;
      overrideToken?: string;
      overrideTimeoutMs?: number;
    } = {}
  ) {
    return this.request<Record<string, any>>('POST', '/api/v1/ml/explain/decision-path', {
      body: {
        features,
        feature_schema_version: 'v1.0.0',
        correlation_id: options.correlationId,
        allow_imputation: Boolean(options.allowImputation),
        include_shap: false,
      },
      correlationId: options.correlationId,
      overrideBaseUrl: options.overrideBaseUrl,
      overrideToken: options.overrideToken,
      overrideTimeoutMs: options.overrideTimeoutMs,
    });
  }

  static async explainShap(
    features: SkillFeatureVector,
    options: {
      correlationId?: string;
      allowImputation?: boolean;
      overrideBaseUrl?: string;
      overrideToken?: string;
      overrideTimeoutMs?: number;
    } = {}
  ) {
    return this.request<Record<string, any>>('POST', '/api/v1/ml/explain/shap', {
      body: {
        features,
        feature_schema_version: 'v1.0.0',
        correlation_id: options.correlationId,
        allow_imputation: Boolean(options.allowImputation),
        include_shap: true,
      },
      correlationId: options.correlationId,
      overrideBaseUrl: options.overrideBaseUrl,
      overrideToken: options.overrideToken,
      overrideTimeoutMs: options.overrideTimeoutMs,
    });
  }

  static async getStoredPythonExplanation(
    predictionId: string,
    correlationId?: string,
    overrides?: { baseUrl?: string; token?: string; timeoutMs?: number }
  ) {
    return this.request<Record<string, any>>(
      'GET',
      `/api/v1/ml/explanations/${encodeURIComponent(predictionId)}`,
      {
        correlationId,
        overrideBaseUrl: overrides?.baseUrl,
        overrideToken: overrides?.token,
        overrideTimeoutMs: overrides?.timeoutMs,
      }
    );
  }

  static async saveStudentPredictionExplanation(record: {
    externalPredictionId: string;
    studentId: string;
    modelVersion: string;
    modelType: string;
    featureSchemaVersion: string;
    careerProfileId: string | null;
    predictedCareerCode: string;
    predictedCareerTitle: string | null;
    careerMappingStatus: 'mapped' | 'partially_supported' | 'unmapped';
    featureVectorUsed: Record<string, any>;
    modelOutputScores: Record<string, number>;
    rankedPredictions: any[];
    explanationMethod: string;
    imputationApplied: boolean;
    disclaimer: string;
    decisionPath: any[];
    leafExplanation: Record<string, any> | null;
    globalFeatureImportance: any[];
    shapExplanation: Record<string, any> | null;
    plainLanguageSummary: string | null;
    plainLanguageSource: 'none' | 'gemini_grounded';
    limitations: string[];
    careerGapSnapshot: any | null;
    recommendedLearningTopics: any[];
    explanationTimestamp: string;
  }): Promise<'persisted' | 'skipped'> {
    try {
      const db = getDb();
      const predId = generateUuid();
      const expId = generateUuid();
      const now = nowIso();

      const tx = db.transaction(() => {
        db.prepare(
          `INSERT INTO ml_predictions (
             id, external_prediction_id, student_id, model_version, model_type,
             feature_schema_version, career_profile_id, predicted_career_code,
             predicted_career_title, career_mapping_status, feature_vector_used,
             model_output_scores, ranked_predictions, explanation_method,
             imputation_applied, disclaimer, predicted_at, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          predId,
          record.externalPredictionId,
          record.studentId,
          record.modelVersion,
          record.modelType,
          record.featureSchemaVersion,
          record.careerProfileId,
          record.predictedCareerCode,
          record.predictedCareerTitle,
          record.careerMappingStatus,
          toJsonString(record.featureVectorUsed, '{}'),
          toJsonString(record.modelOutputScores, '{}'),
          toJsonString(record.rankedPredictions, '[]'),
          record.explanationMethod,
          toIntBool(record.imputationApplied),
          record.disclaimer,
          record.explanationTimestamp,
          now
        );

        db.prepare(
          `INSERT INTO ml_prediction_explanations (
             id, prediction_record_id, external_prediction_id, student_id, model_version,
             feature_schema_version, explanation_method, decision_path, leaf_explanation,
             global_feature_importance, shap_explanation, plain_language_summary,
             plain_language_source, limitations, career_gap_snapshot,
             recommended_learning_topics, explanation_timestamp, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          expId,
          predId,
          record.externalPredictionId,
          record.studentId,
          record.modelVersion,
          record.featureSchemaVersion,
          record.explanationMethod,
          toJsonString(record.decisionPath, '[]'),
          toJsonString(record.leafExplanation || {}, '{}'),
          toJsonString(record.globalFeatureImportance, '[]'),
          record.shapExplanation ? toJsonString(record.shapExplanation, 'null') : null,
          record.plainLanguageSummary,
          record.plainLanguageSource,
          toJsonString(record.limitations, '[]'),
          record.careerGapSnapshot ? toJsonString(record.careerGapSnapshot, 'null') : null,
          toJsonString(record.recommendedLearningTopics, '[]'),
          record.explanationTimestamp,
          now
        );
      });
      tx();
      return 'persisted';
    } catch (err: any) {
      console.warn('[MLClient] Non-fatal error saving ML prediction/explanation:', err?.message || err);
      return 'skipped';
    }
  }

  static async getStudentPredictionByExternalId(
    requestingStudentId: string,
    externalPredictionId: string
  ): Promise<Record<string, any> | null> {
    const db = getDb();
    const pred = db
      .prepare(`SELECT * FROM ml_predictions WHERE external_prediction_id = ?`)
      .get(externalPredictionId) as any;

    if (!pred) {
      return null;
    }

    XaiGuidanceService.assertExplanationOwnership(pred.student_id, requestingStudentId);

    const exp = db
      .prepare(`SELECT * FROM ml_prediction_explanations WHERE external_prediction_id = ?`)
      .get(externalPredictionId) as any;

    return {
      status: 'EXPLANATION_OK',
      prediction_id: pred.external_prediction_id,
      explanation_timestamp: exp?.explanation_timestamp || pred.predicted_at,
      model_version: pred.model_version,
      model_type: pred.model_type,
      feature_schema_version: pred.feature_schema_version,
      prediction_readiness: 'MODEL_READY',
      predicted_career_code: pred.predicted_career_code,
      predicted_career_title: pred.predicted_career_title,
      career_profile_id: pred.career_profile_id,
      career_mapping_status: pred.career_mapping_status,
      model_output_scores: parseJsonSafe<Record<string, number>>(pred.model_output_scores, {}),
      ranked_predictions: parseJsonSafe<any[]>(pred.ranked_predictions, []),
      feature_vector_used: parseJsonSafe<Record<string, any>>(pred.feature_vector_used, {}),
      explanation_method: exp?.explanation_method || pred.explanation_method,
      global_feature_importance: parseJsonSafe<any[]>(exp?.global_feature_importance, []),
      decision_path: parseJsonSafe<any[]>(exp?.decision_path, []),
      leaf_explanation: parseJsonSafe<Record<string, any> | null>(exp?.leaf_explanation, null),
      shap_explanation: parseJsonSafe<Record<string, any> | null>(exp?.shap_explanation, null),
      plain_language_summary: exp?.plain_language_summary || null,
      plain_language_source: exp?.plain_language_source || 'none',
      limitations: parseJsonSafe<string[]>(exp?.limitations, []),
      career_gap_snapshot: parseJsonSafe<any>(exp?.career_gap_snapshot, null),
      personalized_guidance: parseJsonSafe<any[]>(exp?.recommended_learning_topics, []),
      imputation_applied: intToBool(pred.imputation_applied),
      disclaimer: pred.disclaimer,
      persisted: true,
    };
  }

  static async listStudentPredictions(studentId: string, limit = 10): Promise<any[]> {
    try {
      const db = getDb();
      const rows = db
        .prepare(
          `SELECT external_prediction_id, model_version, predicted_career_code,
                  predicted_career_title, career_mapping_status, explanation_method,
                  model_output_scores, predicted_at
           FROM ml_predictions
           WHERE student_id = ?
           ORDER BY predicted_at DESC
           LIMIT ?`
        )
        .all(studentId, limit) as any[];

      return rows.map((r) => ({
        ...r,
        model_output_scores: parseJsonSafe<Record<string, number>>(r.model_output_scores, {}),
      }));
    } catch {
      return [];
    }
  }

  // ============================================================================
  // SQLITE ML REGISTRY METADATA SYNCHRONIZATION
  // ============================================================================

  private static syncDatasetMetadata(
    provenance: any,
    summary: Record<string, any>,
    adminUserId?: string
  ): string | null {
    if (!provenance) return null;
    try {
      const db = getDb();
      const now = nowIso();
      const statusMap: Record<string, string> = {
        READY: 'ready',
        INSUFFICIENT_TRAINING_DATA: 'insufficient_training_data',
        VALIDATION_FAILED: 'validation_failed',
      };

      db.prepare(
        `INSERT INTO ml_datasets (
           id, dataset_identifier, dataset_version, source_name, source_type,
           license_or_permission, provenance_notes, label_mapping,
           total_records, valid_records, class_distribution, validation_status,
           validation_report, is_synthetic_fixture, validated_by, created_at, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (dataset_identifier, dataset_version) DO UPDATE SET
           source_name = excluded.source_name,
           source_type = excluded.source_type,
           license_or_permission = excluded.license_or_permission,
           provenance_notes = excluded.provenance_notes,
           label_mapping = excluded.label_mapping,
           total_records = excluded.total_records,
           valid_records = excluded.valid_records,
           class_distribution = excluded.class_distribution,
           validation_status = excluded.validation_status,
           validation_report = excluded.validation_report,
           is_synthetic_fixture = excluded.is_synthetic_fixture,
           validated_by = excluded.validated_by,
           updated_at = excluded.updated_at`
      ).run(
        generateUuid(),
        provenance.dataset_identifier,
        provenance.dataset_version,
        provenance.source_name,
        provenance.source_type,
        provenance.license_or_permission,
        provenance.provenance_notes || null,
        toJsonString(provenance.label_mapping || {}, '{}'),
        Number(summary.total_records || 0),
        Number(summary.valid_records || 0),
        toJsonString(summary.class_distribution || {}, '{}'),
        statusMap[summary.status] || 'validation_failed',
        toJsonString(summary, '{}'),
        toIntBool(provenance.source_type === 'synthetic_test_fixture'),
        adminUserId || null,
        now,
        now
      );

      const row = db
        .prepare(
          `SELECT id FROM ml_datasets WHERE dataset_identifier = ? AND dataset_version = ?`
        )
        .get(provenance.dataset_identifier, provenance.dataset_version) as { id: string } | undefined;

      return row?.id || null;
    } catch {
      return null;
    }
  }

  private static syncTrainingRunMetadata(
    requestPayload: Record<string, any>,
    run: Record<string, any>,
    adminUserId?: string
  ): void {
    try {
      const db = getDb();
      const now = nowIso();
      const datasetId = this.syncDatasetMetadata(
        requestPayload.provenance,
        run.validation || {},
        adminUserId
      );

      const runStatus =
        run.status === 'validation_failed' ? 'failed' : run.status || 'failed';
      const runDbId = generateUuid();

      db.prepare(
        `INSERT INTO ml_training_runs (
           id, external_run_id, dataset_id, model_type, feature_schema_version,
           hyperparameters, status, error_code, error_message, triggered_by,
           started_at, completed_at, created_at
         ) VALUES (?, ?, ?, 'decision_tree_classifier', 'v1.0.0', ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        runDbId,
        run.run_id,
        datasetId,
        toJsonString(requestPayload.config || {}, '{}'),
        runStatus,
        run.error_code || null,
        run.status !== 'completed' ? run.message : null,
        adminUserId || null,
        run.started_at || now,
        run.completed_at || null,
        now
      );

      if (run.status === 'completed' && run.model_version && run.evaluation) {
        const evalObj = run.evaluation;
        const modelDbId = generateUuid();

        db.prepare(
          `INSERT INTO ml_model_versions (
             id, model_version, model_type, training_run_id, dataset_id,
             dataset_identifier, dataset_version, feature_schema_version,
             target_career_labels, training_config, preprocessing_policy,
             artifact_location, readiness_status, is_active, is_test_fixture_model,
             trained_at, created_at, updated_at
           ) VALUES (?, ?, 'decision_tree_classifier', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?)`
        ).run(
          modelDbId,
          run.model_version,
          runDbId,
          datasetId,
          requestPayload.provenance?.dataset_identifier || 'unknown',
          requestPayload.provenance?.dataset_version || '1.0.0',
          evalObj.feature_schema_version || 'v1.0.0',
          toJsonString(evalObj.target_career_labels || [], '[]'),
          toJsonString(requestPayload.config || {}, '{}'),
          toJsonString({ imputer: 'SimpleImputer(strategy=median)' }, '{}'),
          `python-ml-service/app/models/registry/${run.model_version}.joblib`,
          run.readiness_status || 'candidate',
          toIntBool(requestPayload.provenance?.source_type === 'synthetic_test_fixture'),
          evalObj.evaluated_at || run.completed_at || now,
          now,
          now
        );

        db.prepare(
          `INSERT INTO ml_model_evaluations (
             id, model_version_id, model_version, sample_count_total, sample_count_train,
             sample_count_test, split_strategy, accuracy, macro_precision, macro_recall,
             macro_f1, weighted_f1, balanced_accuracy, baseline_model_type,
             baseline_accuracy, baseline_macro_f1, per_career_metrics, confusion_matrix,
             cross_validation_summary, evaluation_limitations, readiness_passed,
             evaluated_at, created_at
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        ).run(
          generateUuid(),
          modelDbId,
          run.model_version,
          Number(evalObj.sample_count_total || 0),
          Number(evalObj.sample_count_train || 0),
          Number(evalObj.sample_count_test || 0),
          evalObj.split_strategy || 'StratifiedShuffleSplit',
          Number(evalObj.accuracy || 0),
          Number(evalObj.macro_precision || 0),
          Number(evalObj.macro_recall || 0),
          Number(evalObj.macro_f1 || 0),
          Number(evalObj.weighted_f1 || 0),
          Number(evalObj.balanced_accuracy || 0),
          evalObj.baseline_model_type || "DummyClassifier(strategy='most_frequent')",
          Number(evalObj.baseline_accuracy || 0),
          Number(evalObj.baseline_macro_f1 || 0),
          toJsonString(evalObj.per_career_metrics || {}, '{}'),
          toJsonString(evalObj.confusion_matrix || {}, '{}'),
          toJsonString(evalObj.cross_validation_summary || {}, '{}'),
          toJsonString(evalObj.evaluation_limitations || [], '[]'),
          toIntBool(Boolean(evalObj.readiness_passed)),
          evalObj.evaluated_at || run.completed_at || now,
          now
        );
      }
    } catch {
      // Non-fatal metadata sync
    }
  }

  private static syncModelActivationMetadata(
    version: string,
    activatedBy: string,
    activatedAt?: string
  ): void {
    try {
      const db = getDb();
      const now = nowIso();
      const tx = db.transaction(() => {
        db.prepare(
          `UPDATE ml_model_versions
           SET is_active = 0, readiness_status = 'retired', updated_at = ?
           WHERE is_active = 1 AND model_version != ?`
        ).run(now, version);

        db.prepare(
          `UPDATE ml_model_versions
           SET is_active = 1, readiness_status = 'validated', activated_by = ?, activated_at = ?, updated_at = ?
           WHERE model_version = ?`
        ).run(activatedBy, activatedAt || now, now, version);
      });
      tx();
    } catch {
      // Non-fatal metadata sync
    }
  }
}

/**
 * API Service Client
 * Connects frontend requests to the server-side Express endpoints using
 * HttpOnly session cookies (credentials: 'include') and CSRF protection.
 * Privileged database access and secrets remain strictly server-side.
 */

const CSRF_COOKIE_NAME = 'cp_csrf';
const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
let cachedCsrfToken = '';

export function setCachedCsrfToken(token?: string | null): void {
  cachedCsrfToken = typeof token === 'string' ? token.trim() : '';
}

export function readCookie(name: string): string {
  if (typeof document === 'undefined') return '';
  const encodedName = `${encodeURIComponent(name)}=`;
  const parts = document.cookie.split(';');
  for (const part of parts) {
    const trimmed = part.trim();
    if (trimmed.startsWith(encodedName)) {
      return decodeURIComponent(trimmed.slice(encodedName.length));
    }
  }
  return '';
}

export async function ensureCsrfToken(forceRefresh = false): Promise<string> {
  if (!forceRefresh) {
    if (cachedCsrfToken && cachedCsrfToken.length >= 16) {
      return cachedCsrfToken;
    }
    const existing = readCookie(CSRF_COOKIE_NAME);
    if (existing && existing.length >= 16) {
      cachedCsrfToken = existing;
      return existing;
    }
  }

  const res = await fetch('/api/auth/csrf', {
    method: 'GET',
    credentials: 'include',
  });
  if (!res.ok) {
    const cookieVal = readCookie(CSRF_COOKIE_NAME);
    if (cookieVal) cachedCsrfToken = cookieVal;
    return cachedCsrfToken;
  }
  const data = await res.json().catch(() => ({}));
  const resolved = data.csrfToken || readCookie(CSRF_COOKIE_NAME) || '';
  if (resolved) {
    cachedCsrfToken = resolved;
  }
  return resolved;
}

export async function apiRequest<T = any>(
  url: string,
  options: RequestInit & { fallbackError?: string } = {}
): Promise<T> {
  const { fallbackError = 'Request failed', headers: customHeaders, method = 'GET', ...rest } = options;
  const upperMethod = method.toUpperCase();
  const isMutation = MUTATING_METHODS.has(upperMethod);

  const buildHeaders = async (forceCsrfRefresh = false): Promise<HeadersInit> => {
    const headers: Record<string, string> = {};
    if (customHeaders) {
      const h = new Headers(customHeaders);
      h.forEach((value, key) => {
        headers[key] = value;
      });
    }
    if (options.body !== undefined && !headers['Content-Type']) {
      headers['Content-Type'] = 'application/json';
    }
    if (isMutation) {
      const csrf = await ensureCsrfToken(forceCsrfRefresh);
      if (csrf) {
        headers['X-CSRF-Token'] = csrf;
      }
    }
    return headers;
  };

  let res = await fetch(url, {
    ...rest,
    method: upperMethod,
    credentials: 'include',
    headers: await buildHeaders(false),
  });

  if (isMutation && res.status === 403) {
    const cloneData = await res.clone().json().catch(() => ({}));
    if (cloneData?.code === 'CSRF_INVALID') {
      res = await fetch(url, {
        ...rest,
        method: upperMethod,
        credentials: 'include',
        headers: await buildHeaders(true),
      });
    }
  }

  if (!res.ok) {
    const errorData = await res.json().catch(() => ({}));
    if (
      res.status === 401 &&
      typeof window !== 'undefined' &&
      !url.startsWith('/api/auth/login') &&
      !url.startsWith('/api/auth/register') &&
      !url.startsWith('/api/auth/me')
    ) {
      window.dispatchEvent(new CustomEvent('careerpath:auth-invalid', { detail: { url } }));
    }
    const err: any = new Error(errorData.error || errorData.message || `${fallbackError}: ${res.statusText}`);
    err.status = res.status;
    err.code = errorData.code;
    if (errorData.readiness !== undefined) {
      err.readiness = errorData.readiness;
    }
    throw err;
  }

  const payload = await res.json();
  if (payload && typeof payload === 'object' && typeof payload.csrfToken === 'string') {
    setCachedCsrfToken(payload.csrfToken);
  } else if (url.startsWith('/api/auth/logout')) {
    setCachedCsrfToken('');
  }
  return payload;
}

export interface HealthResponse {
  status: string;
  project: string;
  phase: string;
  runtime: string;
  frontend: string;
  database: {
    connected: boolean;
    provider: string;
    status: 'operational' | 'pending_configuration' | 'unavailable';
    message: string;
    latencyMs?: number;
    tablesVerified?: number;
    filePath?: string;
    fileSizeBytes?: number;
    journalMode?: string;
    foreignKeysEnabled?: boolean;
    integrityCheck?: string;
    migrationCount?: number;
    lastMigrationVersion?: string | null;
    backupCount?: number;
    timestamp: string;
  };
  integrations?: {
    databaseConfigured: boolean;
    sqliteConfigured: boolean;
    databaseProvider: string;
    mlServiceConfigured: boolean;
    mlServiceAvailable: boolean;
    mlModelReadiness: string;
    geminiConfigured: boolean;
  };
  assessmentRules: {
    enforcedSkillCount: number;
    minTotalQuestions: number;
    maxTotalQuestions: number;
    skills: string[];
  };
  timestamp: string;
}

export interface AssessmentConfigResponse {
  success: boolean;
  data: {
    totalSkills: number;
    minTotalQuestions: number;
    maxTotalQuestions: number;
    defaultTotalQuestions: number;
    passingScorePercentage: number;
    skillConfigs: Array<{
      id: string;
      skill_id: string;
      skill_code: string;
      skill_name: string;
      minimum_questions: number;
      maximum_questions: number;
      default_questions: number;
      is_required: boolean;
    }>;
  };
  source?: string;
  timestamp: string;
}

export const api = {
  async getHealth(): Promise<HealthResponse> {
    return apiRequest<HealthResponse>('/api/health', {
      fallbackError: 'Failed to fetch health status',
    });
  },

  async getSkills() {
    return apiRequest('/api/skills', { fallbackError: 'Failed to fetch skills' });
  },

  async getAssessmentConfig(): Promise<AssessmentConfigResponse> {
    return apiRequest<AssessmentConfigResponse>('/api/assessment-config', {
      fallbackError: 'Failed to fetch assessment configuration',
    });
  },

  async getMe() {
    return apiRequest('/api/auth/me', { fallbackError: 'Failed to fetch user profile' });
  },

  async updateProfile(payload: any) {
    return apiRequest('/api/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to update profile',
    });
  },

  async checkAdmin() {
    return apiRequest('/api/auth/admin-check', { fallbackError: 'Admin verification failed' });
  },

  async getAdminStudents() {
    return apiRequest('/api/admin/users', { fallbackError: 'Failed to fetch student roster' });
  },

  async adminIssuePasswordResetToken(studentId: string) {
    return apiRequest(`/api/admin/users/${encodeURIComponent(studentId)}/reset-password-token`, {
      method: 'POST',
      body: JSON.stringify({}),
      fallbackError: 'Failed to generate password recovery token',
    });
  },

  // Admin System Settings, SQLite Status, Backup & Restore
  async getAdminSystemSettings() {
    return apiRequest('/api/admin/settings', {
      fallbackError: 'Failed to load system settings',
    });
  },

  async updateAdminSystemSettings(settings: Record<string, string>) {
    return apiRequest('/api/admin/settings', {
      method: 'PUT',
      body: JSON.stringify({ settings }),
      fallbackError: 'Failed to save system settings',
    });
  },

  async getAdminDatabaseStatus() {
    return apiRequest('/api/admin/database/status', {
      fallbackError: 'Failed to fetch local SQLite status',
    });
  },

  async getAdminDatabaseBackups() {
    return apiRequest('/api/admin/database/backups', {
      fallbackError: 'Failed to list SQLite backup snapshots',
    });
  },

  async createAdminDatabaseBackup(reason = 'admin-manual') {
    return apiRequest('/api/admin/database/backup', {
      method: 'POST',
      body: JSON.stringify({ reason }),
      fallbackError: 'Failed to create SQLite backup',
    });
  },

  async restoreAdminDatabaseBackup(filename: string) {
    return apiRequest('/api/admin/database/restore', {
      method: 'POST',
      body: JSON.stringify({ filename }),
      fallbackError: 'Failed to restore SQLite backup',
    });
  },

  async getAdminAuditLogs(limit = 30) {
    return apiRequest(`/api/admin/audit-logs?limit=${limit}`, {
      fallbackError: 'Failed to load security audit logs',
    });
  },

  // Question Bank & Gemini AI Generation Endpoints (Phase 4)
  async getQuestionStats() {
    return apiRequest('/api/admin/questions/stats', {
      fallbackError: 'Failed to fetch question bank stats',
    });
  },

  async getQuestions(params: Record<string, any> = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== 'all') {
        query.set(k, String(v));
      }
    });

    return apiRequest(`/api/admin/questions?${query.toString()}`, {
      fallbackError: 'Failed to fetch questions',
    });
  },

  async getQuestion(id: string) {
    return apiRequest(`/api/admin/questions/${id}`, {
      fallbackError: 'Failed to fetch question details',
    });
  },

  async checkDuplicateQuestion(questionText: string, topicId?: string, excludeId?: string) {
    return apiRequest('/api/admin/questions/check-duplicate', {
      method: 'POST',
      body: JSON.stringify({
        question_text: questionText,
        topic_id: topicId,
        exclude_question_id: excludeId,
      }),
      fallbackError: 'Duplicate check failed',
    });
  },

  async createQuestion(payload: any) {
    return apiRequest('/api/admin/questions', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to create question',
    });
  },

  async importQuestionsBulk(payload: {
    items?: any[];
    csv_text?: string;
    default_source_name?: string;
    default_license?: string;
  }) {
    return apiRequest('/api/admin/questions/import', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to bulk import questions',
    });
  },

  async updateQuestion(id: string, payload: any) {
    return apiRequest(`/api/admin/questions/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to update question',
    });
  },

  async reviewQuestion(id: string, decision: 'approved' | 'rejected' | 'flagged', comments?: string) {
    return apiRequest(`/api/admin/questions/${id}/review`, {
      method: 'POST',
      body: JSON.stringify({ decision, comments }),
      fallbackError: 'Failed to review question',
    });
  },

  async archiveQuestion(id: string) {
    return apiRequest(`/api/admin/questions/${id}`, {
      method: 'DELETE',
      fallbackError: 'Failed to archive question',
    });
  },

  async generateQuestions(payload: {
    skill_id: string;
    topic_id: string;
    difficulty: string;
    count?: number;
    prompt_notes?: string;
  }) {
    return apiRequest('/api/admin/generate-questions', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to generate questions',
    });
  },

  async getGenerationJobs(limit = 20) {
    return apiRequest(`/api/admin/generation-jobs?limit=${limit}`, {
      fallbackError: 'Failed to fetch generation jobs',
    });
  },

  // Phase 5: Live Assessment Delivery, Answer Management & Automatic Scoring
  async getStudentAssessments() {
    return apiRequest('/api/student/assessments', {
      fallbackError: 'Failed to load available assessments',
    });
  },

  async startAssessment(assessmentId: string) {
    return apiRequest(`/api/student/assessments/${assessmentId}/start`, {
      method: 'POST',
      body: JSON.stringify({}),
      fallbackError: 'Failed to start assessment',
    });
  },

  async getActiveAttempt() {
    return apiRequest('/api/student/attempts/active', {
      fallbackError: 'Failed to check active attempt',
    });
  },

  async getAttemptState(attemptId: string) {
    return apiRequest(`/api/student/attempts/${attemptId}`, {
      fallbackError: 'Failed to fetch attempt state',
    });
  },

  async saveAttemptAnswer(attemptId: string, questionId: string, selectedOptionId: string | null) {
    return apiRequest(`/api/student/attempts/${attemptId}/answers/${questionId}`, {
      method: 'PUT',
      body: JSON.stringify({ selected_option_id: selectedOptionId }),
      fallbackError: 'Failed to save answer',
    });
  },

  async submitAttempt(attemptId: string) {
    return apiRequest(`/api/student/attempts/${attemptId}/submit`, {
      method: 'POST',
      body: JSON.stringify({}),
      fallbackError: 'Failed to submit assessment',
    });
  },

  async getAttemptResult(attemptId: string, includeReview = true) {
    return apiRequest(
      `/api/student/attempts/${attemptId}/result?include_review=${includeReview ? 'true' : 'false'}`,
      { fallbackError: 'Failed to fetch assessment result' }
    );
  },

  async getStudentAssessmentHistory() {
    return apiRequest('/api/student/assessment-history', {
      fallbackError: 'Failed to fetch assessment history',
    });
  },

  async getAdminAssessments() {
    return apiRequest('/api/admin/assessments', {
      fallbackError: 'Failed to load assessments',
    });
  },

  async createAdminAssessment(payload: any) {
    return apiRequest('/api/admin/assessments', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to create assessment',
    });
  },

  async getAdminAssessmentReadiness(assessmentId: string) {
    return apiRequest(`/api/admin/assessments/${assessmentId}/readiness`, {
      fallbackError: 'Failed to check assessment readiness',
    });
  },

  async updateAdminAssessmentStatus(
    assessmentId: string,
    status: 'draft' | 'active' | 'inactive' | 'archived'
  ) {
    return apiRequest(`/api/admin/assessments/${assessmentId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
      fallbackError: 'Failed to update assessment status',
    });
  },

  async getAdminAssessmentAttempts(assessmentId: string) {
    return apiRequest(`/api/admin/assessments/${assessmentId}/attempts`, {
      fallbackError: 'Failed to fetch assessment attempts',
    });
  },

  async getAdminAssessmentAttemptDetail(assessmentId: string, attemptId: string) {
    return apiRequest(`/api/admin/assessments/${assessmentId}/attempts/${attemptId}`, {
      fallbackError: 'Failed to fetch attempt details',
    });
  },

  // Phase 6: Pre/Post Performance Comparison & Skill-Gap Analysis
  async getStudentComparisons() {
    return apiRequest('/api/student/performance/comparisons', {
      fallbackError: 'Failed to load performance comparisons',
    });
  },

  async getStudentComparisonById(comparisonId: string) {
    return apiRequest(`/api/student/performance/comparisons/${comparisonId}`, {
      fallbackError: 'Failed to load comparison details',
    });
  },

  async getStudentSkillAnalysis() {
    return apiRequest('/api/student/skill-analysis', {
      fallbackError: 'Failed to load skill analysis',
    });
  },

  async getStudentCareerProfiles() {
    return apiRequest('/api/student/career-profiles', {
      fallbackError: 'Failed to load career profiles',
    });
  },

  async getStudentCareerGap(careerId: string) {
    return apiRequest(`/api/student/career-gap/${careerId}`, {
      fallbackError: 'Failed to calculate career skill gap',
    });
  },

  async getAdminAnalyticsPerformance() {
    return apiRequest('/api/admin/analytics/performance', {
      fallbackError: 'Failed to load cohort analytics',
    });
  },

  async getAdminAnalyticsSkillDistribution() {
    return apiRequest('/api/admin/analytics/skill-distribution', {
      fallbackError: 'Failed to load skill distribution',
    });
  },

  async getAdminCareerProfiles() {
    return apiRequest('/api/admin/career-profiles', {
      fallbackError: 'Failed to load career profiles',
    });
  },

  async createAdminCareerProfile(payload: any) {
    return apiRequest('/api/admin/career-profiles', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to create career profile',
    });
  },

  async updateAdminCareerProfile(careerId: string, payload: any) {
    return apiRequest(`/api/admin/career-profiles/${careerId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to update career profile',
    });
  },

  async updateAdminCareerRequirements(careerId: string, requirements: any[]) {
    return apiRequest(`/api/admin/career-profiles/${careerId}/requirements`, {
      method: 'PUT',
      body: JSON.stringify({ requirements }),
      fallbackError: 'Failed to update career skill requirements',
    });
  },

  // Phase 7: Algorithm Learning Module (Student)
  async getLearningCategories() {
    return apiRequest('/api/student/algorithm-learning/categories', {
      fallbackError: 'Failed to load learning categories',
    });
  },

  async getLearningTopics(
    params: { category?: string; difficulty?: string; status?: string; search?: string } = {}
  ) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== 'all') query.set(k, v);
    });
    return apiRequest(`/api/student/algorithm-learning/topics?${query.toString()}`, {
      fallbackError: 'Failed to load learning topics',
    });
  },

  async getLearningTopicDetail(topicId: string) {
    return apiRequest(`/api/student/algorithm-learning/topics/${topicId}`, {
      fallbackError: 'Failed to load topic lesson',
    });
  },

  async submitLearningExercise(
    exerciseId: string,
    payload: { selected_option_id?: string | null; answer_text?: string | null }
  ) {
    return apiRequest(`/api/student/algorithm-learning/exercises/${exerciseId}/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to submit exercise attempt',
    });
  },

  async getLearningProgressSummary() {
    return apiRequest('/api/student/algorithm-learning/progress', {
      fallbackError: 'Failed to load learning progress',
    });
  },

  async updateLearningTopicProgress(topicId: string, payload: { mark_lesson_read: boolean }) {
    return apiRequest(`/api/student/algorithm-learning/progress/${topicId}`, {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to update lesson progress',
    });
  },

  // Phase 7: Algorithm Learning Module (Admin CMS)
  async getAdminLearningCategories() {
    return apiRequest('/api/admin/algorithm-learning/categories', {
      fallbackError: 'Failed to load admin categories',
    });
  },

  async getAdminLearningTopics(params: { category?: string; status?: string; search?: string } = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v && v !== 'all') query.set(k, v);
    });
    return apiRequest(`/api/admin/algorithm-learning/topics?${query.toString()}`, {
      fallbackError: 'Failed to load admin topics',
    });
  },

  async createAdminLearningTopic(payload: any) {
    return apiRequest('/api/admin/algorithm-learning/topics', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to create topic',
    });
  },

  async updateAdminLearningTopic(topicId: string, payload: any) {
    return apiRequest(`/api/admin/algorithm-learning/topics/${topicId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to update topic',
    });
  },

  async getAdminLearningTopicContent(topicId: string) {
    return apiRequest(`/api/admin/algorithm-learning/topics/${topicId}/content`, {
      fallbackError: 'Failed to load topic content',
    });
  },

  async saveAdminLearningLesson(topicId: string, payload: any) {
    return apiRequest(`/api/admin/algorithm-learning/topics/${topicId}/content`, {
      method: 'PUT',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to save lesson content',
    });
  },

  async transitionAdminLearningTopic(
    topicId: string,
    action: 'submit-review' | 'publish' | 'unpublish' | 'archive',
    comments?: string
  ) {
    return apiRequest(`/api/admin/algorithm-learning/topics/${topicId}/${action}`, {
      method: 'POST',
      body: JSON.stringify({ comments }),
      fallbackError: `Failed to ${action} topic`,
    });
  },

  async createAdminLearningExercise(topicId: string, payload: any) {
    return apiRequest(`/api/admin/algorithm-learning/topics/${topicId}/exercises`, {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to create practice exercise',
    });
  },

  async updateAdminLearningExercise(exerciseId: string, payload: any) {
    return apiRequest(`/api/admin/algorithm-learning/exercises/${exerciseId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to update practice exercise',
    });
  },

  async generateAdminLearningDraft(payload: {
    topic_id: string;
    draft_type: 'lesson' | 'exercise';
    exercise_type?: 'multiple_choice' | 'output_prediction' | 'code_reading' | 'problem_solving';
    difficulty?: 'easy' | 'medium' | 'hard';
    notes?: string;
  }) {
    return apiRequest('/api/admin/algorithm-learning/generate-draft', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to generate AI draft',
    });
  },

  // Phase 8: Python ML Service & Decision Tree Model (Admin & Student)
  async getAdminMlStatus() {
    return apiRequest('/api/admin/ml/status', {
      fallbackError: 'Failed to load ML service status',
    });
  },

  async validateAdminMlDataset(payload: Record<string, any>) {
    return apiRequest('/api/admin/ml/validate-dataset', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to validate ML dataset',
    });
  },

  async trainAdminMlModel(payload: Record<string, any>) {
    return apiRequest('/api/admin/ml/train', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to execute Decision Tree training',
    });
  },

  async getAdminMlTrainingRuns() {
    return apiRequest('/api/admin/ml/training-runs', {
      fallbackError: 'Failed to fetch ML training runs',
    });
  },

  async getAdminMlModels() {
    return apiRequest('/api/admin/ml/models', {
      fallbackError: 'Failed to fetch registered ML models',
    });
  },

  async getAdminMlModelEvaluation(version: string) {
    return apiRequest(`/api/admin/ml/models/${encodeURIComponent(version)}/evaluation`, {
      fallbackError: 'Failed to fetch model evaluation report',
    });
  },

  async activateAdminMlModel(version: string, notes?: string) {
    return apiRequest(`/api/admin/ml/models/${encodeURIComponent(version)}/activate`, {
      method: 'POST',
      body: JSON.stringify({ notes }),
      fallbackError: 'Failed to activate Decision Tree model',
    });
  },

  async getStudentMlReadiness() {
    return apiRequest('/api/student/ml/readiness', {
      fallbackError: 'Failed to check career prediction readiness',
    });
  },

  async requestStudentMlPrediction() {
    return apiRequest('/api/student/ml/predict', {
      method: 'POST',
      body: JSON.stringify({}),
      fallbackError: 'Career prediction service unavailable',
    });
  },

  // Phase 9: Explainable AI (XAI) & Intelligent Career Recommendations
  async getAdminMlFeatureImportance() {
    return apiRequest('/api/admin/ml/feature-importance', {
      fallbackError: 'Failed to load model feature importance',
    });
  },

  async getAdminMlModelExplainability(version?: string) {
    const url = version
      ? `/api/admin/ml/models/${encodeURIComponent(version)}/explainability`
      : '/api/admin/ml/model-explainability';
    return apiRequest(url, {
      fallbackError: 'Failed to load model explainability diagnostics',
    });
  },

  async getStudentCareerRecommendationsOverview() {
    return apiRequest('/api/student/ml/career-recommendations', {
      fallbackError: 'Failed to load career recommendations workspace',
    });
  },

  async requestStudentMlPredictionWithExplanation(
    options: { include_shap?: boolean; include_ai_summary?: boolean } = {}
  ) {
    return apiRequest('/api/student/ml/predict-with-explanation', {
      method: 'POST',
      body: JSON.stringify({
        include_shap: options.include_shap !== false,
        include_ai_summary: options.include_ai_summary !== false,
      }),
      fallbackError: 'Career prediction & explanation service unavailable',
    });
  },

  async getStudentMlExplanationById(predictionId: string) {
    return apiRequest(`/api/student/ml/explanations/${encodeURIComponent(predictionId)}`, {
      fallbackError: 'Failed to retrieve stored prediction explanation',
    });
  },

  // Phase 10: Personalized Learning Roadmap & Consolidated Dashboards
  async getStudentDashboardOverview() {
    return apiRequest('/api/student/dashboard/overview', {
      fallbackError: 'Failed to load student dashboard overview',
    });
  },

  async getStudentLearningRoadmap(
    options: { careerProfileId?: string | null; includeAiSummary?: boolean } = {}
  ) {
    const query = new URLSearchParams();
    if (options.careerProfileId) query.set('career_profile_id', options.careerProfileId);
    if (options.includeAiSummary) query.set('include_ai_summary', 'true');
    const qs = query.toString();
    return apiRequest(`/api/student/learning-roadmap${qs ? `?${qs}` : ''}`, {
      fallbackError: 'Failed to load personalized learning roadmap',
    });
  },

  async generateStudentLearningRoadmap(
    payload: {
      career_profile_id?: string | null;
      trigger_reason?: string;
      include_ai_summary?: boolean;
    } = {}
  ) {
    return apiRequest('/api/student/learning-roadmap/generate', {
      method: 'POST',
      body: JSON.stringify(payload),
      fallbackError: 'Failed to save roadmap snapshot',
    });
  },

  async getStudentLearningRoadmapHistory(limit = 15) {
    return apiRequest(`/api/student/learning-roadmap/history?limit=${limit}`, {
      fallbackError: 'Failed to load roadmap history',
    });
  },

  async getAdminDashboardOverview() {
    return apiRequest('/api/admin/dashboard/overview', {
      fallbackError: 'Failed to load admin dashboard overview',
    });
  },
};

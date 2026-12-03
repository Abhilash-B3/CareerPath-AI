import { getDb } from '../database/connection';
import { serverEnv } from '../config/env';
import { AuthService } from './authService';
import { AssessmentService } from './assessmentService';
import { PerformanceComparisonService } from './performanceComparisonService';
import { SkillGapService } from './skillGapService';
import { AlgorithmLearningService } from './algorithmLearningService';
import { MlServiceClient } from './mlServiceClient';
import { RoadmapService } from './roadmapService';
import { QuestionService } from './questionService';
import { AdminAnalyticsService } from './adminAnalyticsService';
import { checkDatabaseHealth } from './databaseHealthService';
import { QuestionSelectionService } from './questionSelectionService';

export interface StudentActivityItem {
  id: string;
  category: 'assessment' | 'learning' | 'ml_prediction';
  title: string;
  detail: string;
  status: string;
  timestamp: string;
  route: string;
}

export class DashboardService {
  static buildStudentRecentActivity(params: {
    history: any[];
    topics: any[];
    predictions: any[];
  }): StudentActivityItem[] {
    const items: StudentActivityItem[] = [];

    for (const att of params.history || []) {
      const scoreLabel =
        att.percentage !== null && att.percentage !== undefined
          ? `${Number(att.percentage).toFixed(2)}% (${att.is_passed ? 'Passed' : 'Below Benchmark'})`
          : att.status === 'in_progress'
          ? 'In Progress'
          : att.status;
      items.push({
        id: `att-${att.attempt_id}`,
        category: 'assessment',
        title: att.assessment_name || 'Diagnostic Assessment',
        detail: `${att.attempt_type?.toUpperCase() || 'DIAGNOSTIC'} · ${att.attempted_questions ?? 0}/${att.total_questions ?? 0} answered · ${scoreLabel}`,
        status: att.status || 'unknown',
        timestamp: att.finalized_at || att.started_at,
        route:
          att.status === 'in_progress'
            ? '/student/assessments'
            : `/student/assessments?resultAttemptId=${att.attempt_id}`,
      });
    }

    for (const topic of params.topics || []) {
      if (topic.progress?.status === 'not_started' || !topic.progress?.last_accessed_at) continue;
      items.push({
        id: `learn-${topic.id}`,
        category: 'learning',
        title: `Algorithm Learning: ${topic.title}`,
        detail: `${topic.category_name} · ${topic.progress.exercises_completed_count}/${topic.progress.required_exercises_count} exercises completed`,
        status: topic.progress.status,
        timestamp: topic.progress.completed_at || topic.progress.last_accessed_at,
        route: `/student/algorithm-learning?category=${topic.category_code}&topicId=${topic.id}`,
      });
    }

    for (const pred of params.predictions || []) {
      items.push({
        id: `ml-${pred.external_prediction_id || pred.id}`,
        category: 'ml_prediction',
        title: `Career Prediction: ${pred.predicted_career_title || pred.predicted_career_code}`,
        detail: `Decision Tree ${pred.model_version} · ${pred.career_mapping_status}`,
        status: 'saved',
        timestamp: pred.predicted_at,
        route: '/student/career-recommendations',
      });
    }

    return items
      .filter((i) => Boolean(i.timestamp))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
      .slice(0, 8);
  }

  static async getStudentDashboardOverview(studentId: string, correlationId?: string) {
    const [
      profile,
      history,
      availableResult,
      comparisons,
      skillAnalysis,
      learningSummary,
      publishedTopics,
      recentPredictions,
      roadmapResult,
    ] = await Promise.all([
      AuthService.getProfileByUserId(studentId),
      AssessmentService.getStudentAssessmentHistory(studentId).catch(() => []),
      AssessmentService.listAvailableAssessmentsForStudent(studentId).catch(() => ({
        assessments: [],
        active_attempt_id: null,
        bank_readiness: null,
      })),
      PerformanceComparisonService.listStudentComparisons(studentId).catch(() => []),
      SkillGapService.getStudentSkillAnalysis(studentId),
      AlgorithmLearningService.getStudentProgressSummary(studentId).catch(() => null),
      AlgorithmLearningService.listPublishedTopics(studentId, {}).catch(() => []),
      MlServiceClient.listStudentPredictions(studentId, 5).catch(() => []),
      RoadmapService.getStudentRoadmap(studentId).catch(() => null),
    ]);

    const completedAttempts = (history || []).filter(
      (h: any) =>
        (h.status === 'submitted' || h.status === 'expired') &&
        h.finalized_at !== null &&
        h.percentage !== null
    );
    const inProgressAttempts = (history || []).filter((h: any) => h.status === 'in_progress');
    const latestCompleted = completedAttempts[0] || null;
    const latestComparable =
      (comparisons || []).find((c: any) => c.comparability?.is_comparable) ||
      (comparisons || [])[0] ||
      null;

    let latestAssessmentLifecycle: 'no_assessment' | 'in_progress' | 'submitted' | 'expired' =
      'no_assessment';
    if (
      inProgressAttempts.length > 0 &&
      (!latestCompleted || new Date(inProgressAttempts[0].started_at) > new Date(latestCompleted.started_at))
    ) {
      latestAssessmentLifecycle = 'in_progress';
    } else if (latestCompleted) {
      latestAssessmentLifecycle = latestCompleted.status === 'expired' ? 'expired' : 'submitted';
    }

    const vectorInfo = MlServiceClient.buildStudentFeatureVector(skillAnalysis);
    let mlServiceAvailable = false;
    let mlModelReadiness: 'MODEL_READY' | 'MODEL_NOT_READY' | 'SERVICE_UNAVAILABLE' =
      'SERVICE_UNAVAILABLE';
    let activeModelVersion: string | null = null;
    try {
      const mlStatus = await MlServiceClient.getStatus(correlationId);
      mlServiceAvailable = true;
      mlModelReadiness =
        mlStatus.model_readiness === 'MODEL_READY' ? 'MODEL_READY' : 'MODEL_NOT_READY';
      activeModelVersion = mlStatus.active_model_version || null;
    } catch {
      mlServiceAvailable = false;
      mlModelReadiness = 'SERVICE_UNAVAILABLE';
    }

    const recentActivity = this.buildStudentRecentActivity({
      history,
      topics: publishedTopics,
      predictions: recentPredictions,
    });

    return {
      profile_summary: {
        id: profile.id,
        full_name: profile.full_name,
        email: profile.email,
        degree: profile.degree,
        branch: profile.branch,
        graduation_year: profile.graduation_year,
        role: profile.role,
      },
      assessment_summary: {
        lifecycle_status: latestAssessmentLifecycle,
        active_attempt_id: availableResult.active_attempt_id || null,
        available_assessments_count: (availableResult.assessments || []).length,
        total_attempts_count: (history || []).length,
        completed_attempts_count: completedAttempts.length,
        in_progress_attempts_count: inProgressAttempts.length,
        latest_completed_attempt: latestCompleted,
        history_preview: (history || []).slice(0, 5),
      },
      pre_post_summary: {
        total_pairs_count: (comparisons || []).length,
        comparable_pairs_count: (comparisons || []).filter((c: any) => c.comparability?.is_comparable).length,
        latest_comparison: latestComparable,
      },
      skill_analysis: skillAnalysis,
      learning_roadmap_summary: roadmapResult
        ? {
            evidence_status: roadmapResult.roadmap.evidence_status,
            overall_progress_percentage: roadmapResult.roadmap.overall_progress_percentage,
            completed_milestones_count: roadmapResult.roadmap.completed_milestones_count,
            total_milestones_count: roadmapResult.roadmap.total_milestones_count,
            target_career_title: roadmapResult.roadmap.target_career.career_title,
            top_priority_skills: roadmapResult.roadmap.skill_tracks.slice(0, 3).map((t) => ({
              skill_code: t.skill_code,
              skill_name: t.skill_name,
              priority_tier: t.priority_tier,
              skill_gap: t.skill_gap,
              current_proficiency: t.current_proficiency,
            })),
            next_recommended_milestone: roadmapResult.roadmap.next_recommended_milestone,
            persistence_status: roadmapResult.persistence_status,
          }
        : null,
      algorithm_learning_summary: learningSummary,
      career_ml_summary: {
        service_available: mlServiceAvailable,
        model_readiness: mlModelReadiness,
        active_model_version: activeModelVersion,
        student_evidence_complete: vectorInfo.isComplete,
        evaluated_skills_count: vectorInfo.evaluatedCount,
        missing_skills: vectorInfo.missingSkills,
        latest_prediction: recentPredictions[0] || null,
      },
      recent_activity: recentActivity,
    };
  }

  static buildSixSkillCoverageSummary(
    approvedSkills: Array<{ skill_id: string; skill_code: string; skill_name: string }>,
    countsBySkillId: Map<string, number>
  ) {
    const skills = approvedSkills.map((s) => {
      const count = countsBySkillId.get(s.skill_id) || 0;
      return {
        skill_id: s.skill_id,
        skill_code: s.skill_code,
        skill_name: s.skill_name,
        approved_active_count: count,
        minimum_required: 8,
        maximum_configured: 10,
        min_satisfied: count >= 8,
      };
    });

    return {
      minimum_per_skill: 8,
      maximum_per_skill: 10,
      minimum_total: 48,
      maximum_total: 60,
      all_skills_satisfied: skills.every((s) => s.min_satisfied),
      skills,
    };
  }

  static async getAdminDashboardOverview(correlationId?: string) {
    const db = getDb();

    const [
      approvedSkills,
      questionStats,
      assessmentsRes,
      perfOverview,
      dbHealth,
    ] = await Promise.all([
      QuestionSelectionService.getApprovedSkillRules(),
      QuestionService.getQuestionStats().catch(() => null),
      AssessmentService.listAdminAssessments().catch(() => ({ assessments: [], bank_readiness: null })),
      AdminAnalyticsService.getPerformanceOverview().catch(() => null),
      checkDatabaseHealth(),
    ]);

    const roleCounts = db
      .prepare(`SELECT role, COUNT(*) AS cnt FROM profiles GROUP BY role`)
      .all() as Array<{ role: string; cnt: number }>;

    const totalStudents = Number(roleCounts.find((r) => r.role === 'student')?.cnt || 0);
    const totalAdmins = Number(roleCounts.find((r) => r.role === 'admin')?.cnt || 0);

    const templates = assessmentsRes.assessments || [];
    const assessmentsByStatus = {
      draft: templates.filter((a: any) => a.status === 'draft').length,
      active: templates.filter((a: any) => a.status === 'active').length,
      inactive: templates.filter((a: any) => a.status === 'inactive').length,
      archived: templates.filter((a: any) => a.status === 'archived').length,
      total: templates.length,
    };

    const countsBySkillId = new Map<string, number>();
    if (questionStats?.skillReadiness) {
      for (const sc of questionStats.skillReadiness) {
        countsBySkillId.set(sc.skillId, Number(sc.approvedQuestions || 0));
      }
    }
    const sixSkillCoverage = this.buildSixSkillCoverageSummary(approvedSkills, countsBySkillId);

    const [topicsList, catsList] = await Promise.all([
      AlgorithmLearningService.adminListTopics({}),
      AlgorithmLearningService.listCategories(),
    ]);
    const progRows = db
      .prepare(`SELECT student_id, status FROM student_topic_progress`)
      .all() as Array<{ student_id: string; status: string }>;
    const exAttemptCountRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM student_exercise_attempts`)
      .get() as { cnt: number };

    const engagedSet = new Set(
      progRows.filter((r) => r.status !== 'not_started').map((r) => r.student_id)
    );
    const completedRows = progRows.filter((r) => r.status === 'completed').length;

    const algorithmLearningSummary = {
      schema_applied: true,
      categories_count: catsList.length,
      topics_by_status: {
        draft: topicsList.filter((t: any) => t.status === 'draft').length,
        pending_review: topicsList.filter((t: any) => t.status === 'pending_review').length,
        published: topicsList.filter((t: any) => t.status === 'published').length,
        archived: topicsList.filter((t: any) => t.status === 'archived').length,
        total: topicsList.length,
      },
      exercises_total: topicsList.reduce((s: number, t: any) => s + Number(t.exercises_total || 0), 0),
      exercises_published: topicsList.reduce((s: number, t: any) => s + Number(t.exercises_published || 0), 0),
      students_engaged_count: engagedSet.size,
      topic_completions_count: completedRows,
      exercise_submissions_count: Number(exAttemptCountRow.cnt || 0),
    };

    let mlAndXaiStatus: any = {
      service_configured: MlServiceClient.isConfigured(),
      service_available: false,
      service_status: 'unavailable',
      model_readiness: 'MODEL_NOT_READY',
      training_data_status: 'NOT_CONFIGURED',
      active_model_version: null,
      active_model_type: null,
      total_registered_models: 0,
      total_training_runs: 0,
      latest_evaluation_summary: null,
      xai_ready: false,
      xai_supported_methods: [],
    };

    try {
      const mlStatus = await MlServiceClient.getStatus(correlationId);
      const isModelReady = mlStatus.model_readiness === 'MODEL_READY';
      let latestEvalSummary = null;
      let xaiMethods: string[] = [];

      if (isModelReady && mlStatus.active_model_version) {
        const [evalRes, xaiRes] = await Promise.all([
          MlServiceClient.getModelEvaluation(mlStatus.active_model_version, correlationId).catch(() => null),
          MlServiceClient.getModelExplainability(mlStatus.active_model_version, correlationId).catch(() => null),
        ]);
        if (evalRes?.evaluation) {
          latestEvalSummary = {
            accuracy: evalRes.evaluation.accuracy,
            macro_f1: evalRes.evaluation.macro_f1,
            balanced_accuracy: evalRes.evaluation.balanced_accuracy,
            baseline_accuracy: evalRes.evaluation.baseline_accuracy,
            evaluated_at: evalRes.evaluation.evaluated_at,
          };
        }
        xaiMethods = ['scikit_learn_gini_importance', 'decision_tree_node_path_trace', 'leaf_class_distribution'];
        if (xaiRes?.shap_available) xaiMethods.push('shap_tree_explainer');
      }

      mlAndXaiStatus = {
        service_configured: MlServiceClient.isConfigured(),
        service_available: true,
        service_status: mlStatus.service_status || 'operational',
        model_readiness: isModelReady ? 'MODEL_READY' : 'MODEL_NOT_READY',
        training_data_status: mlStatus.training_data_status || 'NOT_CONFIGURED',
        active_model_version: mlStatus.active_model_version || null,
        active_model_type: mlStatus.active_model_type || null,
        total_registered_models: mlStatus.total_registered_models ?? 0,
        total_training_runs: mlStatus.total_training_runs ?? 0,
        latest_evaluation_summary: latestEvalSummary,
        xai_ready: isModelReady,
        xai_supported_methods: xaiMethods,
      };
    } catch (err: any) {
      mlAndXaiStatus.error_message = err?.message || 'Python ML service unreachable.';
    }

    const studentsWithCompletedAssessments =
      perfOverview?.counts?.students_with_completed_attempts ?? 0;

    return {
      users_summary: {
        total_registered_students: totalStudents,
        total_registered_admins: totalAdmins,
        students_with_completed_assessments: studentsWithCompletedAssessments,
        students_engaged_in_learning: algorithmLearningSummary.students_engaged_count,
      },
      question_bank_summary: {
        total_questions: questionStats?.totalQuestions ?? 0,
        approved_questions: questionStats?.approvedQuestions ?? 0,
        pending_review_questions: questionStats?.pendingQuestions ?? 0,
        draft_questions: questionStats?.draftQuestions ?? 0,
        rejected_questions: questionStats?.rejectedQuestions ?? 0,
        overall_assessment_ready: Boolean(questionStats?.overallAssessmentReady),
        six_skill_coverage: sixSkillCoverage,
      },
      assessments_summary: {
        templates_by_status: assessmentsByStatus,
        total_attempts: perfOverview?.counts?.total_attempts ?? 0,
        completed_attempts: perfOverview?.counts?.completed_attempts ?? 0,
        in_progress_attempts: perfOverview?.counts?.in_progress_attempts ?? 0,
        valid_pre_post_pairs: perfOverview?.counts?.valid_pre_post_pairs ?? 0,
        average_overall_percentage: perfOverview?.cohort_performance?.average_overall_percentage ?? null,
        pass_rate_percentage: perfOverview?.cohort_performance?.pass_rate_percentage ?? null,
        aggregate_pre_post_improvement_pp:
          perfOverview?.cohort_performance?.aggregate_pre_post_improvement_pp ?? null,
      },
      algorithm_learning_summary: algorithmLearningSummary,
      ml_and_xai_status: mlAndXaiStatus,
      system_health: {
        database: {
          connected: dbHealth.connected,
          status: dbHealth.status,
          latency_ms: dbHealth.latencyMs ?? null,
          provider: dbHealth.provider,
        },
        python_ml_service: {
          configured: mlAndXaiStatus.service_configured,
          available: mlAndXaiStatus.service_available,
          status: mlAndXaiStatus.service_status,
        },
        gemini_ai: {
          configured: Boolean(serverEnv.GEMINI_API_KEY?.trim()),
          server_side_only: true,
        },
      },
    };
  }
}

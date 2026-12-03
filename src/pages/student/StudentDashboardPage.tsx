import React, { useCallback, useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { APPROVED_SKILLS, ASSESSMENT_RULES } from '../../constants/skills';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  FileCheck,
  Target,
  TrendingUp,
  Map,
  History,
  ArrowRight,
  Database,
  ShieldAlert,
  PlayCircle,
  Code2,
  Cpu,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';

export const StudentDashboardPage: React.FC = () => {
  const { profile, user, isAuthenticated } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const unauthorizedNotice = (location.state as any)?.unauthorizedNotice;

  const [overview, setOverview] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getStudentDashboardOverview();
      setOverview(res.data || null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load student dashboard overview.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const assessmentSummary = overview?.assessment_summary;
  const activeAttemptId = assessmentSummary?.active_attempt_id || null;
  const completedCount = assessmentSummary?.completed_attempts_count ?? 0;
  const latestCompleted = assessmentSummary?.latest_completed_attempt || null;
  const lifecycleStatus: string = assessmentSummary?.lifecycle_status || 'no_assessment';
  const latestComparable = overview?.pre_post_summary?.latest_comparison || null;
  const pairedTotalCount = overview?.pre_post_summary?.total_pairs_count ?? 0;
  const skillAnalysis = overview?.skill_analysis || null;
  const roadmapSummary = overview?.learning_roadmap_summary || null;
  const learningProgress = overview?.algorithm_learning_summary || null;
  const mlSummary = overview?.career_ml_summary || null;
  const recentActivity = overview?.recent_activity || [];
  const historyPreview = assessmentSummary?.history_preview || [];

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'Engineering Student';
  const branchName = profile?.branch || 'Computer Science and Engineering';
  const degree = profile?.degree || 'B.Tech';

  const lifecycleLabel =
    lifecycleStatus === 'in_progress'
      ? 'Attempt In Progress'
      : lifecycleStatus === 'submitted'
      ? 'Finalized (Submitted)'
      : lifecycleStatus === 'expired'
      ? 'Finalized (Auto-Expired)'
      : 'No Assessment Started';

  return (
    <div className="space-y-6">
      {unauthorizedNotice && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3">
          <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="text-xs text-amber-900 leading-relaxed">
            <span className="font-bold">Administrative Access Restricted:</span> Your account is registered as a student. Administrative console routes require verified faculty credentials.
          </div>
        </div>
      )}

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadDashboard} leftIcon={<RefreshCw className="w-3.5 h-3.5" />}>
            Retry
          </Button>
        </div>
      )}

      <PageHeader
        title={`Welcome back, ${displayName}`}
        description={`${degree} · ${branchName} | Monitor diagnostic performance, Pre/Post progress, skill gaps, and personalized roadmap across the 6 core skills.`}
        breadcrumbs={[
          { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
          { label: 'Overview Dashboard' },
        ]}
        action={
          <Link to={ROUTES.STUDENT_ASSESSMENTS}>
            <Button
              variant="primary"
              size="sm"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              leftIcon={activeAttemptId ? <PlayCircle className="w-4 h-4" /> : undefined}
            >
              {activeAttemptId ? 'Resume Active Assessment' : 'Start Skill Assessment'}
            </Button>
          </Link>
        }
      />

      <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <Database className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
          <div className="text-xs text-indigo-950 leading-relaxed">
            <span className="font-bold">Local Session Active:</span> Authenticated as{' '}
            <span className="font-semibold text-indigo-700">{profile?.email || user?.email}</span>.
            {activeAttemptId && (
              <span className="ml-2 font-semibold text-amber-800">
                You have an active assessment in progress.
              </span>
            )}
          </div>
        </div>
        <Link to={ROUTES.STUDENT_PROFILE} className="shrink-0">
          <Button variant="outline" size="sm" className="bg-white border-indigo-200 text-indigo-700 hover:bg-white/80">
            Profile Settings
          </Button>
        </Link>
      </div>

      {/* Top 4 Overview KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {/* Card 1: Diagnostic Assessments */}
        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Diagnostic Assessments
              </span>
              <FileCheck className="w-4 h-4 text-indigo-600" />
            </div>
            <CardTitle className="text-base mt-1 font-mono tabular-nums">
              {loading
                ? '...'
                : latestCompleted
                ? `${Number(latestCompleted.percentage).toFixed(2)}%`
                : 'No Score Yet'}
            </CardTitle>
            <CardDescription>{lifecycleLabel}</CardDescription>
          </CardHeader>
          <div className="py-1.5 text-xs text-slate-600 space-y-1">
            <div className="flex items-center justify-between">
              <span>Finalized Attempts</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {loading ? '...' : `${completedCount}`}
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              {latestCompleted
                ? `${latestCompleted.assessment_name} (${latestCompleted.is_passed ? 'Passed' : 'Below Benchmark'})`
                : 'Take an active 48–60 question diagnostic assessment to record your baseline.'}
            </p>
          </div>
          <div className="mt-3 pt-2.5 border-t border-slate-100">
            <Link to={ROUTES.STUDENT_ASSESSMENTS} className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1">
              <span>{activeAttemptId ? 'Resume Assessment' : 'Open Assessments'}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </Card>

        {/* Card 2: Pre / Post Progress */}
        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Pre / Post Progress
              </span>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
            <CardTitle className="text-base mt-1 font-mono tabular-nums">
              {loading
                ? '...'
                : latestComparable && latestComparable.comparability?.is_comparable
                ? `${latestComparable.improvement_pp > 0 ? '+' : ''}${Number(
                    latestComparable.improvement_pp
                  ).toFixed(2)} pp`
                : 'No Paired Cycle'}
            </CardTitle>
            <CardDescription>{pairedTotalCount} paired comparison(s) on file</CardDescription>
          </CardHeader>
          <p className="text-[11px] text-slate-500 leading-relaxed py-1.5">
            {latestComparable && latestComparable.comparability?.is_comparable
              ? `${latestComparable.pre_assessment_name} (${Number(latestComparable.pre_percentage).toFixed(1)}%) → ${latestComparable.post_assessment_name} (${Number(latestComparable.post_percentage).toFixed(1)}%).`
              : 'Complete both a Pre-assessment and its explicitly paired Post-assessment to measure improvement.'}
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-100">
            <Link to={ROUTES.STUDENT_PERFORMANCE} className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1">
              <span>Performance Comparison</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </Card>

        {/* Card 3: Learning Roadmap Progress */}
        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Learning Roadmap
              </span>
              <Map className="w-4 h-4 text-indigo-600" />
            </div>
            <CardTitle className="text-base mt-1 font-mono tabular-nums">
              {loading
                ? '...'
                : roadmapSummary
                ? `${Number(roadmapSummary.overall_progress_percentage || 0).toFixed(0)}% Ready`
                : 'Not Computed'}
            </CardTitle>
            <CardDescription>
              {roadmapSummary
                ? `${roadmapSummary.completed_milestones_count}/${roadmapSummary.total_milestones_count} milestones completed`
                : 'Personalized 6-skill milestone plan'}
            </CardDescription>
          </CardHeader>
          <p className="text-[11px] text-slate-500 leading-relaxed py-1.5">
            {roadmapSummary?.next_recommended_milestone
              ? `Next: ${roadmapSummary.next_recommended_milestone.title}`
              : 'Open your personalized roadmap to inspect skill priorities and milestones.'}
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-100">
            <Link to={ROUTES.STUDENT_LEARNING_ROADMAP} className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1">
              <span>Open Learning Roadmap</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </Card>

        {/* Card 4: ML Career Prediction & Readiness */}
        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                ML Career Insights
              </span>
              <Cpu className="w-4 h-4 text-amber-600" />
            </div>
            <CardTitle className="text-base mt-1 truncate">
              {loading
                ? '...'
                : mlSummary?.latest_prediction?.predicted_career_title ||
                  mlSummary?.latest_prediction?.predicted_career_code ||
                  (mlSummary?.model_readiness === 'MODEL_READY'
                    ? 'Model Ready'
                    : mlSummary?.service_available
                    ? 'Model Not Trained'
                    : 'ML Service Offline')}
            </CardTitle>
            <CardDescription>
              {mlSummary?.model_readiness === 'MODEL_READY'
                ? `Active model ${mlSummary.active_model_version}`
                : mlSummary?.service_available
                ? 'Python ML online · training pending'
                : 'Python ML service unavailable'}
            </CardDescription>
          </CardHeader>
          <p className="text-[11px] text-slate-500 leading-relaxed py-1.5">
            {mlSummary?.student_evidence_complete
              ? 'All 6 skill features evaluated for ML classification and rule-based gap tracking.'
              : `${mlSummary?.evaluated_skills_count ?? 0}/6 skills evaluated from finalized assessments.`}
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-100">
            <Link to={ROUTES.STUDENT_CAREER_RECOMMENDATIONS} className="text-xs font-semibold text-indigo-600 hover:underline flex items-center gap-1">
              <span>Career & XAI Workspace</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>
        </Card>
      </div>

      {/* Six-Skill Progress Overview */}
      <Card padding="lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Six Core Technical Skills Overview</CardTitle>
              <CardDescription>
                {skillAnalysis && skillAnalysis.completed_attempts_count > 0
                  ? `Weighted proficiency derived from ${skillAnalysis.completed_attempts_count} finalized assessment(s) (Post 1.2×, Pre 1.0×, Practice 0.5× with recency decay).`
                  : 'Derived proficiency across the 6 mandatory assessment domains requires at least one finalized assessment.'}
              </CardDescription>
            </div>
            <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded">
              {ASSESSMENT_RULES.totalSkills} Domains Calibrated
            </span>
          </div>
        </CardHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 pt-2">
          {APPROVED_SKILLS.map((skill) => {
            const profSkill = skillAnalysis?.skills?.find(
              (s: any) => s.skill_code === skill.code || s.skill_name === skill.name
            );
            const hasEvidence =
              profSkill &&
              profSkill.status === 'evaluated' &&
              profSkill.current_proficiency !== null;
            const pct = hasEvidence ? Number(profSkill.current_proficiency) : null;

            return (
              <div
                key={skill.id}
                className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-900">{skill.name}</h4>
                    <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                      {hasEvidence
                        ? `${profSkill.evidence_attempts_count} attempt(s)`
                        : `${skill.minQuestions}–${skill.maxQuestions} Qs`}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{skill.domain}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/70">
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="text-slate-500">Current Proficiency:</span>
                    <span className="text-slate-800 font-semibold font-mono tabular-nums">
                      {pct !== null ? `${pct.toFixed(1)} / 100` : 'Insufficient evidence'}
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-600 rounded-full transition-all"
                      style={{ width: `${pct !== null ? Math.min(100, Math.max(0, pct)) : 0}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      {/* Skill-Gap & Algorithm Learning Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Skill-Gap Analysis</CardTitle>
              <Target className="w-4 h-4 text-indigo-600" />
            </div>
            <CardDescription>
              Educational proficiency vs. configured project reference targets across the 6 skills.
            </CardDescription>
          </CardHeader>
          {skillAnalysis && skillAnalysis.completed_attempts_count > 0 ? (
            <div className="space-y-3 pt-1">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Strongest Areas (&ge;75):</span>
                  <span className="font-mono text-emerald-700 font-semibold">
                    {skillAnalysis.strengths?.length > 0 ? skillAnalysis.strengths.join(', ') : 'None ≥75 yet'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Focus Areas (&lt;60):</span>
                  <span className="font-mono text-amber-700 font-semibold">
                    {skillAnalysis.improvement_areas?.length > 0
                      ? skillAnalysis.improvement_areas.join(', ')
                      : 'None below 60'}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" onClick={() => navigate(ROUTES.STUDENT_SKILL_ANALYSIS)}>
                  View Detailed Skill Analysis
                </Button>
                <Button variant="outline" size="sm" onClick={() => navigate(ROUTES.STUDENT_LEARNING_ROADMAP)}>
                  Open Learning Roadmap
                </Button>
              </div>
            </div>
          ) : (
            <EmptyState
              icon={Target}
              title="Not Enough Assessment Data"
              description="Complete at least one 48–60 question diagnostic assessment to calculate your 6-skill proficiency and career skill gaps."
              actionLabel="Go to Assessments"
              onAction={() => navigate(ROUTES.STUDENT_ASSESSMENTS)}
            />
          )}
        </Card>

        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Algorithm Learning & Practice</CardTitle>
              <Code2 className="w-4 h-4 text-indigo-600" />
            </div>
            <CardDescription>
              Structured Data Structures & Algorithms lessons with Python 3 examples and practice checks.
            </CardDescription>
          </CardHeader>
          <div className="space-y-3 pt-1">
            {learningProgress?.totals ? (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Published Topics Completed:</span>
                  <span className="font-mono font-bold text-slate-900 tabular-nums">
                    {learningProgress.totals.topics_completed} /{' '}
                    {learningProgress.totals.total_published_topics} (
                    {learningProgress.totals.overall_completion_percentage}%)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-700">Last Accessed Topic:</span>
                  <span className="text-slate-800 font-medium truncate max-w-[200px]">
                    {learningProgress.last_accessed_topic?.title || 'None yet'}
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-xs text-slate-500 leading-relaxed">
                Explore curated lessons for Arrays, Linked Lists, Trees, Graphs, Sorting, Searching, and Dynamic Programming.
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  navigate(
                    learningProgress?.last_accessed_topic
                      ? `${ROUTES.STUDENT_ALGORITHM_LEARNING}?topicId=${learningProgress.last_accessed_topic.id}`
                      : ROUTES.STUDENT_ALGORITHM_LEARNING
                  )
                }
              >
                {learningProgress?.last_accessed_topic
                  ? 'Continue Learning'
                  : 'Open Algorithm Learning'}
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => navigate(ROUTES.STUDENT_CAREER_RECOMMENDATIONS)}
              >
                Career Recommendations
              </Button>
            </div>
          </div>
        </Card>
      </div>

      {/* Recent Genuine Activity Feed */}
      <Card padding="md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Recent Student Activity</CardTitle>
              <CardDescription>
                Chronological feed across standardized assessments, Algorithm Learning progress, and saved ML career predictions.
              </CardDescription>
            </div>
            <Link to={ROUTES.STUDENT_ASSESSMENT_HISTORY} className="text-xs font-semibold text-indigo-600 hover:underline">
              Full Assessment History
            </Link>
          </div>
        </CardHeader>
        {recentActivity.length === 0 && historyPreview.length === 0 ? (
          <EmptyState
            icon={History}
            title="No recorded activity yet"
            description="Your assessment sessions, Algorithm Learning progress, and saved career predictions will appear here as soon as recorded."
            actionLabel="Go to Assessments"
            onAction={() => navigate(ROUTES.STUDENT_ASSESSMENTS)}
          />
        ) : (
          <div className="divide-y divide-slate-100">
            {recentActivity.map((item: any) => (
              <div key={item.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-mono uppercase text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                      {item.category.replace('_', ' ')}
                    </span>
                    <p className="text-xs font-bold text-slate-900">{item.title}</p>
                  </div>
                  <p className="text-[11px] text-slate-500 font-mono mt-0.5">
                    {new Date(item.timestamp).toLocaleString()} · {item.detail}
                  </p>
                </div>
                <Button variant="outline" size="sm" onClick={() => navigate(item.route)}>
                  Open
                </Button>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

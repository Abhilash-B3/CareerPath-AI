import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROUTES } from '../../constants/routes';
import { ASSESSMENT_RULES } from '../../constants/skills';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  Users,
  Database,
  Bot,
  Sliders,
  BarChart3,
  ArrowRight,
  CheckCircle2,
  Code2,
  Cpu,
  AlertTriangle,
  RefreshCw,
  Server,
} from 'lucide-react';

export const AdminDashboardPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  const [overview, setOverview] = useState<any | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!isAuthenticated) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await api.getAdminDashboardOverview();
      setOverview(res.data || null);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load institutional dashboard metrics.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const users = overview?.users_summary;
  const qBank = overview?.question_bank_summary;
  const sixSkills = qBank?.six_skill_coverage?.skills || [];
  const assessments = overview?.assessments_summary;
  const learning = overview?.algorithm_learning_summary;
  const ml = overview?.ml_and_xai_status;
  const sysHealth = overview?.system_health;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Administration Console"
        description="Unified oversight across the 6-skill question bank, assessment lifecycles, cohort progress, Algorithm Learning CMS, Decision Tree ML readiness, and system health."
        breadcrumbs={[
          { label: 'Administration', href: ROUTES.ADMIN_DASHBOARD },
          { label: 'Overview' },
        ]}
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={loadOverview}
              disabled={loading}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
            <Link to={ROUTES.ADMIN_QUESTION_GENERATION}>
              <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Review AI Questions
              </Button>
            </Link>
          </div>
        }
      />

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <Button variant="outline" size="sm" onClick={loadOverview}>
            Retry
          </Button>
        </div>
      )}

      {/* Architectural Enforcement Banner */}
      <div className="p-4 rounded-xl bg-slate-900 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-400 uppercase tracking-wider mb-1">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>Core 6-Skill Assessment Policy Enforced</span>
          </div>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            Assessments enforce 8 to 10 approved active questions across each of the 6 domains ({ASSESSMENT_RULES.minTotalAssessmentQuestions}–{ASSESSMENT_RULES.maxTotalAssessmentQuestions} total). Unapproved subjects remain blocked.
          </p>
        </div>
        <Link to={ROUTES.ADMIN_SKILLS} className="shrink-0">
          <Button variant="outline" size="sm" className="bg-white/10 text-white border-white/20 hover:bg-white/20">
            Inspect 6-Skill Catalog
          </Button>
        </Link>
      </div>

      {/* Top 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Student Cohort
            </span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {loading ? '...' : users?.total_registered_students ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {users?.students_with_completed_assessments ?? 0} completed exams · {users?.total_registered_admins ?? 0} admin(s)
          </p>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <Link to={ROUTES.ADMIN_STUDENTS} className="text-xs text-indigo-600 hover:underline">
              Student Directory →
            </Link>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Question Bank
            </span>
            <Database className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {loading ? '...' : `${qBank?.approved_questions ?? 0} / ${qBank?.total_questions ?? 0}`}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Approved active vs total stored ({qBank?.pending_review_questions ?? 0} pending review)
          </p>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <Link to={ROUTES.ADMIN_QUESTION_BANK} className="text-xs text-indigo-600 hover:underline">
              Question Repository →
            </Link>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Assessments & Attempts
            </span>
            <Sliders className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {loading ? '...' : `${assessments?.templates_by_status?.active ?? 0} Active`}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {assessments?.templates_by_status?.total ?? 0} templates · {assessments?.completed_attempts ?? 0} finalized attempts
          </p>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <Link to={ROUTES.ADMIN_ASSESSMENT_MANAGEMENT} className="text-xs text-indigo-600 hover:underline">
              Assessment Templates →
            </Link>
          </div>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              Cohort Performance
            </span>
            <BarChart3 className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold font-mono text-slate-900 tabular-nums">
            {loading
              ? '...'
              : assessments?.average_overall_percentage !== null &&
                assessments?.average_overall_percentage !== undefined
              ? `${Number(assessments.average_overall_percentage).toFixed(1)}%`
              : '—'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {assessments?.valid_pre_post_pairs ?? 0} valid Pre/Post pairs · {assessments?.in_progress_attempts ?? 0} active attempts
          </p>
          <div className="mt-3 pt-2 border-t border-slate-100">
            <Link to={ROUTES.ADMIN_ANALYTICS} className="text-xs text-indigo-600 hover:underline">
              Cohort Analytics →
            </Link>
          </div>
        </Card>
      </div>

      {/* 6-Skill Approved Active Question Coverage Table */}
      <Card padding="lg">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Six-Skill Question Bank Readiness Matrix</CardTitle>
              <CardDescription>
                Every active assessment draws 8–10 approved active questions per approved skill (48–60 total).
              </CardDescription>
            </div>
            <span
              className={`text-xs font-mono px-2.5 py-1 rounded border self-start ${
                qBank?.overall_assessment_ready
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              {qBank?.overall_assessment_ready ? 'Exam Pool Ready (All 6 Satisfied)' : 'Incomplete Coverage'}
            </span>
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 pr-4">Skill Name</th>
                <th className="py-2.5 px-3 font-mono">Approved Active Count</th>
                <th className="py-2.5 px-3 font-mono">Min Required</th>
                <th className="py-2.5 px-3 font-mono">Max Configured</th>
                <th className="py-2.5 pl-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sixSkills.map((s: any) => (
                <tr key={s.skill_id} className="hover:bg-slate-50/60">
                  <td className="py-2.5 pr-4 font-bold text-slate-900">{s.skill_name}</td>
                  <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 tabular-nums">
                    {s.approved_active_count}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 tabular-nums">{s.minimum_required}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 tabular-nums">{s.maximum_configured}</td>
                  <td className="py-2.5 pl-3">
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                        s.min_satisfied
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      {s.min_satisfied ? 'Satisfied' : 'Needs Questions'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Operational Sections: Algorithm Learning CMS + ML/XAI Readiness */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Algorithm Learning Module & Engagement</CardTitle>
              <Code2 className="w-4 h-4 text-indigo-600" />
            </div>
            <CardDescription>
              Data Structures & Algorithms curriculum lifecycle and anonymized student practice activity.
            </CardDescription>
          </CardHeader>
          {learning?.schema_applied === false ? (
            <EmptyState
              icon={Code2}
              title="Algorithm Learning Schema Pending"
              description={learning.note || 'Run npm run db:init to initialize local SQLite Algorithm Learning CMS metrics.'}
            />
          ) : (
            <div className="space-y-3 pt-1 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-[10px] uppercase text-slate-500 block">Topics Lifecycle</span>
                  <span className="font-mono font-bold text-slate-900">
                    {learning?.topics_by_status?.published ?? 0} published / {learning?.topics_by_status?.total ?? 0} total
                  </span>
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    {learning?.topics_by_status?.draft ?? 0} draft · {learning?.topics_by_status?.pending_review ?? 0} review
                  </span>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <span className="text-[10px] uppercase text-slate-500 block">Student Practice Activity</span>
                  <span className="font-mono font-bold text-slate-900">
                    {learning?.exercise_submissions_count ?? 0} submission(s)
                  </span>
                  <span className="block text-[11px] text-slate-500 mt-0.5">
                    {learning?.students_engaged_count ?? 0} engaged student(s) · {learning?.topic_completions_count ?? 0} topic completions
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link to={ROUTES.ADMIN_ALGORITHM_LEARNING}>
                  <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                    Open Algorithm Learning CMS
                  </Button>
                </Link>
              </div>
            </div>
          )}
        </Card>

        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-base">Python ML Service & XAI Readiness</CardTitle>
              <Cpu className="w-4 h-4 text-indigo-600" />
            </div>
            <CardDescription>
              Service connectivity, labeled dataset state, Decision Tree active model, and SHAP/tree explainability.
            </CardDescription>
          </CardHeader>
          <div className="space-y-3 pt-1 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase text-slate-500 block">FastAPI ML Service</span>
                <span
                  className={`font-mono font-bold ${
                    ml?.service_available ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {ml?.service_available ? 'Operational' : 'Unavailable'}
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5">
                  Dataset: {ml?.training_data_status || 'NOT_CONFIGURED'}
                </span>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-[10px] uppercase text-slate-500 block">Decision Tree & XAI</span>
                <span className="font-mono font-bold text-slate-900">
                  {ml?.model_readiness || 'MODEL_NOT_READY'}
                </span>
                <span className="block text-[11px] text-slate-500 mt-0.5 truncate">
                  {ml?.active_model_version
                    ? `Active: ${ml.active_model_version} (${ml.xai_supported_methods?.length || 0} XAI methods)`
                    : `${ml?.total_training_runs ?? 0} runs · ${ml?.total_registered_models ?? 0} models`}
                </span>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={ROUTES.ADMIN_ML_MANAGEMENT}>
                <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-3.5 h-3.5" />}>
                  Manage ML Models & XAI
                </Button>
              </Link>
              {qBank?.pending_review_questions > 0 && (
                <Link to={ROUTES.ADMIN_QUESTION_GENERATION}>
                  <Button variant="outline" size="sm">
                    <Bot className="w-3.5 h-3.5 mr-1.5" />
                    {qBank.pending_review_questions} Pending Review
                  </Button>
                </Link>
              )}
            </div>
          </div>
        </Card>
      </div>

      {/* System Integration Health Strip */}
      <Card padding="md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">System Integration Health</CardTitle>
              <CardDescription>
                Live server-to-server integration diagnostics (no credentials or tokens exposed).
              </CardDescription>
            </div>
            <Server className="w-4 h-4 text-slate-500" />
          </div>
        </CardHeader>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="font-semibold text-slate-700">Local SQLite (WAL)</span>
            <span className="font-mono text-emerald-700 font-semibold tabular-nums">
              {sysHealth?.database?.connected
                ? `Connected (${sysHealth.database.latency_ms ?? 0}ms)`
                : 'Unavailable'}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="font-semibold text-slate-700">Python FastAPI ML</span>
            <span
              className={`font-mono font-semibold ${
                sysHealth?.python_ml_service?.available ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {sysHealth?.python_ml_service?.available ? 'Reachable' : 'Offline / Unreachable'}
            </span>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between">
            <span className="font-semibold text-slate-700">Server-Side Gemini AI</span>
            <span className="font-mono text-slate-800 font-semibold">
              {sysHealth?.gemini_ai?.configured ? 'Configured (Server-Only)' : 'Not Configured'}
            </span>
          </div>
        </div>
      </Card>
    </div>
  );
};

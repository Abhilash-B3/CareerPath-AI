import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ROUTES } from '../../constants/routes';
import { APPROVED_SKILLS } from '../../constants/skills';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  GitCompare,
  AlertTriangle,
  CheckCircle2,
  Loader2,
  AlertCircle,
  Minus,
} from 'lucide-react';

export const StudentPerformancePage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [comparisons, setComparisons] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadComparisons = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getStudentComparisons();
      if (res.success) {
        const list = res.data || [];
        setComparisons(list);
        if (list.length > 0) {
          setSelectedId((prev) => (list.some((c: any) => c.id === prev) ? prev : list[0].id));
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load pre/post assessment comparisons.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadComparisons();
  }, [loadComparisons]);

  const activeComparison = comparisons.find((c) => c.id === selectedId) || comparisons[0] || null;

  const formatPp = (val: number | null) => {
    if (val === null || val === undefined) return '—';
    const prefix = val > 0 ? '+' : '';
    return `${prefix}${Number(val).toFixed(2)} pp`;
  };

  const chartData = activeComparison
    ? activeComparison.skill_comparisons.map((sc: any) => ({
        skill: sc.skill_name,
        Pre: sc.pre_percentage ?? 0,
        Post: sc.post_percentage ?? 0,
      }))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Student Performance & Pre/Post Comparison"
        description="Compares explicitly paired completed Pre-Assessments and Post-Assessments across the 6 approved skills using normalized percentage-point deltas."
        breadcrumbs={[
          { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
          { label: 'Performance Analytics' },
        ]}
      />

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Card padding="lg">
          <div className="py-10 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            <span>Evaluating paired pre/post assessment records...</span>
          </div>
        </Card>
      ) : activeComparison ? (
        <>
          {/* Comparison Selector (if multiple cycles exist) */}
          {comparisons.length > 1 && (
            <Card padding="md">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  Select Learning Cycle Comparison ({comparisons.length} available)
                </span>
                <select
                  value={activeComparison.id}
                  onChange={(e) => setSelectedId(e.target.value)}
                  className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  {comparisons.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.pre_assessment_name} → {c.post_assessment_name}{' '}
                      ({new Date(c.post_started_at).toLocaleDateString()})
                    </option>
                  ))}
                </select>
              </div>
            </Card>
          )}

          {/* Comparability Status Banner */}
          {activeComparison.comparability.status === 'ineligible' ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 space-y-2 text-xs text-rose-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertCircle className="w-4 h-4 text-rose-600" />
                <span>Assessment Pair Marked Ineligible for Reliable Improvement Comparison</span>
              </div>
              <ul className="list-disc pl-5 space-y-1">
                {activeComparison.comparability.blocking_reasons.map((r: string, i: number) => (
                  <li key={i}>{r}</li>
                ))}
              </ul>
            </div>
          ) : activeComparison.comparability.status === 'warning' ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 space-y-1.5 text-xs text-amber-900">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                <span>Comparability Warning — Interpret Improvement With Caveats</span>
              </div>
              <ul className="list-disc pl-5 space-y-0.5">
                {activeComparison.comparability.warnings.map((w: string, i: number) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center gap-2.5 text-xs text-emerald-900">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>
                <strong>Comparability Verified:</strong> Pre and post assessments satisfy 6-skill coverage, mark normalization, duration, and difficulty equivalence checks.
              </span>
            </div>
          )}

          {/* Top 3 KPI Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card padding="md">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Baseline Diagnostic
                  </span>
                  <BarChart3 className="w-4 h-4 text-indigo-600" />
                </div>
                <CardTitle className="text-base mt-1">Pre-Assessment Score</CardTitle>
                <CardDescription>{activeComparison.pre_assessment_name}</CardDescription>
              </CardHeader>
              <div className="py-2">
                <span className="text-2xl font-bold font-mono text-slate-900">
                  {Number(activeComparison.pre_percentage).toFixed(2)}%
                </span>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] font-mono text-slate-500">
                {activeComparison.comparability.details.pre_total_questions} Qs ·{' '}
                {activeComparison.comparability.details.pre_duration_minutes} mins
              </div>
            </Card>

            <Card padding="md">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Verification Retest
                  </span>
                  <TrendingUp className="w-4 h-4 text-emerald-600" />
                </div>
                <CardTitle className="text-base mt-1">Post-Assessment Score</CardTitle>
                <CardDescription>{activeComparison.post_assessment_name}</CardDescription>
              </CardHeader>
              <div className="py-2">
                <span className="text-2xl font-bold font-mono text-slate-900">
                  {Number(activeComparison.post_percentage).toFixed(2)}%
                </span>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] font-mono text-slate-500">
                {activeComparison.comparability.details.post_total_questions} Qs ·{' '}
                {activeComparison.comparability.details.post_duration_minutes} mins
              </div>
            </Card>

            <Card padding="md">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Absolute Change (Post − Pre)
                  </span>
                  <GitCompare className="w-4 h-4 text-amber-600" />
                </div>
                <CardTitle className="text-base mt-1">Overall Improvement</CardTitle>
                <CardDescription>Measured in percentage points (pp)</CardDescription>
              </CardHeader>
              <div className="py-2">
                <span
                  className={`text-2xl font-bold font-mono ${
                    activeComparison.improvement_pp > 0
                      ? 'text-emerald-700'
                      : activeComparison.improvement_pp < 0
                      ? 'text-rose-700'
                      : 'text-slate-700'
                  }`}
                >
                  {formatPp(activeComparison.improvement_pp)}
                </span>
              </div>
              <div className="mt-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                Improved: {activeComparison.improved_skills.length} · Unchanged:{' '}
                {activeComparison.unchanged_skills.length} · Declined:{' '}
                {activeComparison.declined_skills.length}
              </div>
            </Card>
          </div>

          {/* Chart Visualization (Only rendered with real paired data) */}
          {activeComparison.comparability.is_comparable && (
            <Card padding="lg">
              <CardHeader>
                <CardTitle className="text-base">Pre vs. Post Six-Skill Comparison Chart</CardTitle>
                <CardDescription>
                  Normalized score percentages across all 6 approved technical skills.
                </CardDescription>
              </CardHeader>
              <div className="h-72 w-full mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="skill" tick={{ fontSize: 11 }} />
                    <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                    <Tooltip formatter={(v: any) => `${Number(v).toFixed(2)}%`} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar dataKey="Pre" name="Pre-Assessment (%)" fill="#64748b" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="Post" name="Post-Assessment (%)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>
          )}

          {/* Six-Skill Breakdown Table */}
          <Card padding="lg">
            <CardHeader>
              <CardTitle className="text-base">Six-Skill Improvement Breakdown</CardTitle>
              <CardDescription>
                Pre/Post percentages and change in percentage points (Post − Pre) per skill.
              </CardDescription>
            </CardHeader>
            <div className="divide-y divide-slate-100">
              {activeComparison.skill_comparisons.map((sc: any) => (
                <div
                  key={sc.skill_id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">{sc.skill_name}</span>
                    <span className="text-slate-400 font-mono ml-2">
                      ({sc.pre_questions} Qs → {sc.post_questions} Qs)
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-5 font-mono">
                    <span>
                      Pre:{' '}
                      <strong className="text-slate-800">
                        {sc.pre_percentage !== null ? `${sc.pre_percentage.toFixed(2)}%` : 'N/A'}
                      </strong>
                    </span>
                    <span>
                      Post:{' '}
                      <strong className="text-slate-800">
                        {sc.post_percentage !== null ? `${sc.post_percentage.toFixed(2)}%` : 'N/A'}
                      </strong>
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-bold px-2 py-0.5 rounded ${
                        sc.direction === 'improved'
                          ? 'bg-emerald-50 text-emerald-700'
                          : sc.direction === 'declined'
                          ? 'bg-rose-50 text-rose-700'
                          : 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {sc.direction === 'improved' && <TrendingUp className="w-3 h-3" />}
                      {sc.direction === 'declined' && <TrendingDown className="w-3 h-3" />}
                      {sc.direction === 'unchanged' && <Minus className="w-3 h-3" />}
                      {formatPp(sc.improvement_pp)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Comparison History List */}
          <Card padding="lg">
            <CardHeader>
              <CardTitle className="text-base">Comparison History</CardTitle>
              <CardDescription>All explicitly paired pre/post cycles recorded for your account.</CardDescription>
            </CardHeader>
            <div className="divide-y divide-slate-100">
              {comparisons.map((c) => (
                <div
                  key={c.id}
                  className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-slate-900">
                      {c.pre_assessment_name} → {c.post_assessment_name}
                    </span>
                    <span className="text-slate-500 font-mono block text-[11px]">
                      Cycle: {c.learning_cycle_key || 'Explicit Pre/Post Link'} · Comparability:{' '}
                      {c.comparability.status}
                    </span>
                  </div>
                  <div className="flex items-center gap-4 font-mono">
                    <span>{Number(c.pre_percentage).toFixed(2)}% → {Number(c.post_percentage).toFixed(2)}%</span>
                    <span
                      className={`font-bold ${
                        c.improvement_pp > 0
                          ? 'text-emerald-700'
                          : c.improvement_pp < 0
                          ? 'text-rose-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {formatPp(c.improvement_pp)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      ) : (
        <>
          <Card padding="lg">
            <CardHeader>
              <CardTitle className="text-base">Six Core Domains Performance Matrix</CardTitle>
              <CardDescription>
                Awaiting an explicitly paired completed Pre-Assessment and Post-Assessment cycle.
              </CardDescription>
            </CardHeader>
            <div className="divide-y divide-slate-100">
              {APPROVED_SKILLS.map((skill) => (
                <div
                  key={skill.id}
                  className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-slate-900">{skill.name}</span>
                    <span className="text-slate-400 ml-2">({skill.domain})</span>
                  </div>
                  <div className="flex items-center gap-6 text-slate-500 font-mono">
                    <span>Pre: —</span>
                    <span>Post: —</span>
                    <span>Change: —</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <EmptyState
            icon={BarChart3}
            title="No Paired Pre/Post Comparisons Available Yet"
            description="Complete both a Pre-Assessment and its paired Post-Assessment (linked by learning cycle) to unlock normalized percentage-point growth analytics across all 6 skills."
            actionLabel="Go to Assessments"
            onAction={() => navigate(ROUTES.STUDENT_ASSESSMENTS)}
          />
        </>
      )}
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { ROUTES } from '../../constants/routes';
import {
  BarChart3,
  TrendingUp,
  Users,
  Target,
  AlertTriangle,
  Plus,
  Save,
  CheckCircle2,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';

interface RequirementDraft {
  skill_id: string;
  skill_code: string;
  skill_name: string;
  target_proficiency: number;
  importance_weight: number;
  importance_tier: 'critical' | 'core' | 'supporting';
  evidence_rationale: string;
}

export const AdminAnalyticsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  const [overview, setOverview] = useState<any | null>(null);
  const [distribution, setDistribution] = useState<any | null>(null);
  const [careerProfiles, setCareerProfiles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  // Career Editor State
  const [selectedCareerId, setSelectedCareerId] = useState<string>('');
  const [editingReqs, setEditingReqs] = useState<RequirementDraft[]>([]);
  const [savingReqs, setSavingReqs] = useState(false);
  const [togglingActive, setTogglingActive] = useState(false);

  // Create Career Form State
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newSource, setNewSource] = useState('Institutional Admin Configuration (Curated Reference Values)');
  const [newNotes, setNewNotes] = useState('');
  const [creatingCareer, setCreatingCareer] = useState(false);

  const loadAll = async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setErrorMsg(null);
    try {
      const [ovRes, distRes, cpRes] = await Promise.all([
        api.getAdminAnalyticsPerformance(),
        api.getAdminAnalyticsSkillDistribution(),
        api.getAdminCareerProfiles(),
      ]);
      setOverview(ovRes.data || null);
      setDistribution(distRes.data || null);
      const profiles = cpRes.data || [];
      setCareerProfiles(profiles);

      if (profiles.length > 0) {
        const targetProfile =
          profiles.find((p: any) => p.id === selectedCareerId) || profiles[0];
        setSelectedCareerId(targetProfile.id);
        hydrateRequirementDrafts(targetProfile);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to load institutional analytics.');
    } finally {
      setLoading(false);
    }
  };

  const hydrateRequirementDrafts = (profile: any) => {
    const reqs = (profile?.requirements || []).map((r: any) => ({
      skill_id: r.skill_id,
      skill_code: r.skill_code,
      skill_name: r.skill_name,
      target_proficiency: Number(r.target_proficiency ?? 70),
      importance_weight: Number(r.importance_weight ?? 1),
      importance_tier: (r.importance_tier || 'core') as 'critical' | 'core' | 'supporting',
      evidence_rationale: r.evidence_rationale || '',
    }));
    setEditingReqs(reqs);
  };

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const selectedCareer = careerProfiles.find((c) => c.id === selectedCareerId) || null;

  const handleSelectCareer = (id: string) => {
    setSelectedCareerId(id);
    setActionMsg(null);
    setErrorMsg(null);
    const matched = careerProfiles.find((c) => c.id === id);
    if (matched) hydrateRequirementDrafts(matched);
  };

  const handleReqChange = (
    skillId: string,
    field: keyof RequirementDraft,
    value: string | number
  ) => {
    setEditingReqs((prev) =>
      prev.map((item) => (item.skill_id === skillId ? { ...item, [field]: value } : item))
    );
  };

  const handleSaveRequirements = async () => {
    if (!isAuthenticated || !selectedCareer) return;
    setSavingReqs(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await api.updateAdminCareerRequirements(
        selectedCareer.id,
        editingReqs.map((r) => ({
          skill_id: r.skill_id,
          target_proficiency: Number(r.target_proficiency),
          importance_weight: Number(r.importance_weight),
          importance_tier: r.importance_tier,
          evidence_rationale: r.evidence_rationale,
        }))
      );
      setActionMsg(`Saved 6-skill benchmark targets for "${selectedCareer.career_title}".`);
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save career requirements.');
    } finally {
      setSavingReqs(false);
    }
  };

  const handleToggleActive = async () => {
    if (!isAuthenticated || !selectedCareer) return;
    setTogglingActive(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      await api.updateAdminCareerProfile(selectedCareer.id, {
        is_active: !selectedCareer.is_active,
      });
      setActionMsg(
        `${selectedCareer.career_title} marked as ${
          !selectedCareer.is_active ? 'Active' : 'Inactive'
        }.`
      );
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to update career status.');
    } finally {
      setTogglingActive(false);
    }
  };

  const handleCreateCareer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    setCreatingCareer(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const res = await api.createAdminCareerProfile({
        career_title: newTitle.trim(),
        career_description: newDesc.trim(),
        data_source: newSource.trim(),
        provenance_notes: newNotes.trim(),
      });
      setShowCreateForm(false);
      setNewTitle('');
      setNewDesc('');
      setNewNotes('');
      const createdId = res?.data?.id;
      if (createdId) setSelectedCareerId(createdId);
      setActionMsg('Created new career profile seeded with baseline 6-skill targets.');
      await loadAll();
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to create career profile.');
    } finally {
      setCreatingCareer(false);
    }
  };

  const counts = overview?.counts;
  const cohortPerf = overview?.cohort_performance;
  const completedCount = counts?.completed_attempts ?? 0;
  const validPairsCount = counts?.valid_pre_post_pairs ?? 0;
  const hasSkillDistributionData = (distribution?.total_completed_attempts_analyzed ?? 0) > 0;

  const skillChartData = (distribution?.skills || []).map((s: any) => ({
    skill: s.skill_name,
    average: s.average_percentage !== null ? Number(s.average_percentage) : 0,
    attempts: s.evidence_attempts_count,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Institutional Analytics & Career Benchmarks"
        description="Aggregate cohort performance, valid Pre/Post improvement metrics, 6-skill score distributions, and career reference targets."
        breadcrumbs={[
          { label: 'Administration', href: ROUTES.ADMIN_DASHBOARD },
          { label: 'Cohort Analytics' },
        ]}
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={loadAll}
            disabled={loading}
            leftIcon={<RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />}
          >
            Refresh Metrics
          </Button>
        }
      />

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-xs text-rose-900">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {actionMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{actionMsg}</span>
        </div>
      )}

      {overview?.sample_notice && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex items-start gap-3 text-xs text-amber-900">
          <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Cohort Evidence Notice: </span>
            {overview.sample_notice} Individual student PII is never exposed in aggregate views.
          </div>
        </div>
      )}

      {/* Top Aggregate Count & Performance Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Student Cohort
            </span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 font-mono">
            {loading ? '...' : counts?.total_registered_students ?? 0}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {counts?.students_with_completed_attempts ?? 0} student(s) with finalized attempts
          </p>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Assessment Attempts
            </span>
            <BarChart3 className="w-4 h-4 text-indigo-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 font-mono">
            {loading ? '...' : completedCount}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Finalized ({counts?.in_progress_attempts ?? 0} in progress · {counts?.total_attempts ?? 0} total)
          </p>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Cohort Score / Pass Rate
            </span>
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 font-mono">
            {cohortPerf?.average_overall_percentage !== null &&
            cohortPerf?.average_overall_percentage !== undefined
              ? `${Number(cohortPerf.average_overall_percentage).toFixed(1)}%`
              : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Pass rate:{' '}
            {cohortPerf?.pass_rate_percentage !== null &&
            cohortPerf?.pass_rate_percentage !== undefined
              ? `${Number(cohortPerf.pass_rate_percentage).toFixed(1)}%`
              : 'No finalized attempts'}
          </p>
        </Card>

        <Card padding="md">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
              Aggregate Pre/Post Delta
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="text-2xl font-bold text-slate-900 mt-2 font-mono">
            {cohortPerf?.aggregate_pre_post_improvement_pp !== null &&
            cohortPerf?.aggregate_pre_post_improvement_pp !== undefined
              ? `${Number(cohortPerf.aggregate_pre_post_improvement_pp) > 0 ? '+' : ''}${Number(
                  cohortPerf.aggregate_pre_post_improvement_pp
                ).toFixed(2)} pp`
              : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Across {validPairsCount} valid paired cycle(s) ({counts?.warning_pre_post_pairs ?? 0} w/ warnings)
          </p>
        </Card>
      </div>

      {/* 6-Skill Distribution Chart & Matrix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Six-Skill Cohort Average (%)</CardTitle>
                <CardDescription>
                  Computed strictly from {distribution?.total_completed_attempts_analyzed ?? 0} finalized assessment attempt(s).
                </CardDescription>
              </div>
              <BarChart3 className="w-4 h-4 text-indigo-600" />
            </div>
          </CardHeader>
          {hasSkillDistributionData ? (
            <div className="h-72 w-full pt-2">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={skillChartData} margin={{ top: 10, right: 16, left: 0, bottom: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis
                    dataKey="skill"
                    tick={{ fontSize: 11, fill: '#475569' }}
                    interval={0}
                    angle={-12}
                    textAnchor="end"
                    height={52}
                  />
                  <YAxis domain={[0, 100]} tick={{ fontSize: 11, fill: '#475569' }} unit="%" />
                  <Tooltip
                    formatter={(val: any) => [`${Number(val).toFixed(2)}%`, 'Cohort Mean']}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar dataKey="average" name="Cohort Average (%)" fill="#4f46e5" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <EmptyState
              icon={BarChart3}
              title="No Finalized Cohort Score Distributions Yet"
              description="Charts render strictly from finalized submitted or expired student attempts stored in the local SQLite database. Zero placeholder bars are shown."
            />
          )}
        </Card>

        <Card padding="md">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-base">Pre vs. Post Skill Improvement (pp)</CardTitle>
                <CardDescription>
                  Percentage-point deltas computed only across valid explicitly paired Pre/Post attempts.
                </CardDescription>
              </div>
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            </div>
          </CardHeader>
          {validPairsCount > 0 ? (
            <div className="divide-y divide-slate-100 pt-1">
              {(cohortPerf?.skill_average_improvement_pp || []).map((row: any) => (
                <div
                  key={row.skill_id}
                  className="py-2.5 flex items-center justify-between text-xs"
                >
                  <span className="font-semibold text-slate-800">{row.skill_name}</span>
                  <div className="flex items-center gap-4 font-mono">
                    <span className="text-slate-500">{row.pair_count} pair(s)</span>
                    <span
                      className={`font-bold ${
                        row.average_improvement_pp === null
                          ? 'text-slate-400'
                          : row.average_improvement_pp > 0
                          ? 'text-emerald-700'
                          : row.average_improvement_pp < 0
                          ? 'text-rose-700'
                          : 'text-slate-700'
                      }`}
                    >
                      {row.average_improvement_pp !== null
                        ? `${row.average_improvement_pp > 0 ? '+' : ''}${Number(
                            row.average_improvement_pp
                          ).toFixed(2)} pp`
                        : '—'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              icon={TrendingUp}
              title="No Valid Pre/Post Pairs Recorded"
              description="Paired growth metrics appear once students complete both a Pre-assessment and its explicitly linked Post-assessment (via paired pre-assessment ID or learning cycle key)."
            />
          )}
        </Card>
      </div>

      {/* 6-Skill Band Distribution Table */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="text-base">Six-Skill Cohort Proficiency Band Breakdown</CardTitle>
          <CardDescription>
            Distribution of finalized attempt scores across standardized percentage bands (strictly bounded to the 6 approved skills).
          </CardDescription>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 pr-4">Skill</th>
                <th className="py-2.5 px-3 font-mono">Attempts / Students</th>
                <th className="py-2.5 px-3 font-mono">Mean</th>
                <th className="py-2.5 px-3 font-mono">Min – Max</th>
                <th className="py-2.5 px-3 font-mono text-rose-700">&lt;40%</th>
                <th className="py-2.5 px-3 font-mono text-amber-700">40–59%</th>
                <th className="py-2.5 px-3 font-mono text-indigo-700">60–79%</th>
                <th className="py-2.5 pl-3 font-mono text-emerald-700">&ge;80%</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(distribution?.skills || []).map((s: any) => (
                <tr key={s.skill_id} className="hover:bg-slate-50/60">
                  <td className="py-3 pr-4 font-bold text-slate-900">{s.skill_name}</td>
                  <td className="py-3 px-3 font-mono text-slate-600">
                    {s.evidence_attempts_count} / {s.distinct_students_count}
                  </td>
                  <td className="py-3 px-3 font-mono font-semibold text-slate-900">
                    {s.average_percentage !== null ? `${Number(s.average_percentage).toFixed(1)}%` : '—'}
                  </td>
                  <td className="py-3 px-3 font-mono text-slate-600">
                    {s.min_percentage !== null && s.max_percentage !== null
                      ? `${Number(s.min_percentage).toFixed(0)}% – ${Number(s.max_percentage).toFixed(0)}%`
                      : '—'}
                  </td>
                  <td className="py-3 px-3 font-mono">{s.proficiency_bands.below_40}</td>
                  <td className="py-3 px-3 font-mono">{s.proficiency_bands.band_40_to_59}</td>
                  <td className="py-3 px-3 font-mono">{s.proficiency_bands.band_60_to_79}</td>
                  <td className="py-3 pl-3 font-mono">{s.proficiency_bands.band_80_plus}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Cohort Career Skill-Gap Summary Table */}
      <Card padding="lg">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="text-base">Cohort Career Skill-Gap Summaries</CardTitle>
              <CardDescription>
                Average weighted gap (0–100 scale) across students with completed assessment evidence against configured reference profiles.
              </CardDescription>
            </div>
            <Target className="w-4 h-4 text-indigo-600" />
          </div>
        </CardHeader>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                <th className="py-2.5 pr-4">Career Reference Profile</th>
                <th className="py-2.5 px-3">Target Data Provenance</th>
                <th className="py-2.5 px-3 font-mono">Evaluated Students</th>
                <th className="py-2.5 pl-3 font-mono">Avg Weighted Gap (0–100)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(overview?.career_gap_summaries || []).map((cg: any) => (
                <tr key={cg.career_profile_id}>
                  <td className="py-3 pr-4 font-bold text-slate-900">{cg.career_title}</td>
                  <td className="py-3 px-3 text-slate-600">{cg.data_source}</td>
                  <td className="py-3 px-3 font-mono text-slate-700">
                    {cg.evaluated_students_count}
                  </td>
                  <td className="py-3 pl-3 font-mono font-semibold text-slate-900">
                    {cg.average_weighted_gap !== null
                      ? `${Number(cg.average_weighted_gap).toFixed(2)} pts`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Admin Career Profile & 6-Skill Target Requirements Manager */}
      <Card padding="lg">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <CardTitle className="text-base">Career Reference Profile & Target Requirements Editor</CardTitle>
              <CardDescription>
                Maintain 0–100 target proficiencies and weights strictly bounded to the 6 approved skills. Reference values are educational benchmarks—not external industry-validated standards unless explicitly sourced.
              </CardDescription>
            </div>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => setShowCreateForm((v) => !v)}
            >
              {showCreateForm ? 'Cancel New Profile' : 'New Career Profile'}
            </Button>
          </div>
        </CardHeader>

        {showCreateForm && (
          <form
            onSubmit={handleCreateCareer}
            className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3"
          >
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Create Curated Career Reference Profile
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Career Title *
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. Platform Engineer"
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Data Source / Provenance *
                </label>
                <input
                  type="text"
                  required
                  value={newSource}
                  onChange={(e) => setNewSource(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Role Description * (min 10 chars)
              </label>
              <textarea
                required
                minLength={10}
                rows={2}
                value={newDesc}
                onChange={(e) => setNewDesc(e.target.value)}
                placeholder="Describe technical focus across Python, OOPs, DSA, SQL, and Web Development..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Provenance / Methodology Notes
              </label>
              <input
                type="text"
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
                placeholder="Optional note explaining how reference targets were determined..."
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
            </div>
            <div className="flex justify-end">
              <Button type="submit" variant="primary" size="sm" disabled={creatingCareer}>
                {creatingCareer ? 'Creating...' : 'Create Career Profile'}
              </Button>
            </div>
          </form>
        )}

        {careerProfiles.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-700">
                  Selected Career Profile:
                </label>
                <select
                  value={selectedCareerId}
                  onChange={(e) => handleSelectCareer(e.target.value)}
                  className="px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-900"
                >
                  {careerProfiles.map((cp) => (
                    <option key={cp.id} value={cp.id}>
                      {cp.career_title} ({cp.is_active ? 'Active' : 'Inactive'})
                    </option>
                  ))}
                </select>
              </div>
              {selectedCareer && (
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={handleToggleActive}
                    disabled={togglingActive}
                  >
                    {selectedCareer.is_active ? 'Deactivate Profile' : 'Activate Profile'}
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleSaveRequirements}
                    disabled={savingReqs}
                    leftIcon={<Save className="w-3.5 h-3.5" />}
                  >
                    {savingReqs ? 'Saving...' : 'Save 6-Skill Targets'}
                  </Button>
                </div>
              )}
            </div>

            {selectedCareer && (
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1">
                <p>
                  <span className="font-bold">Description:</span> {selectedCareer.career_description}
                </p>
                <p>
                  <span className="font-bold">Data Source:</span> {selectedCareer.data_source}
                  {selectedCareer.provenance_notes ? ` — ${selectedCareer.provenance_notes}` : ''}
                </p>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                    <th className="py-2 pr-3">Approved Skill</th>
                    <th className="py-2 px-3">Target (0–100)</th>
                    <th className="py-2 px-3">Weight (0.1–5)</th>
                    <th className="py-2 px-3">Tier</th>
                    <th className="py-2 pl-3">Evidence Rationale</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {editingReqs.map((req) => (
                    <tr key={req.skill_id}>
                      <td className="py-2.5 pr-3 font-bold text-slate-900 whitespace-nowrap">
                        {req.skill_name}
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0}
                          max={100}
                          step={1}
                          value={req.target_proficiency}
                          onChange={(e) =>
                            handleReqChange(req.skill_id, 'target_proficiency', e.target.value)
                          }
                          className="w-20 px-2 py-1 text-xs font-mono rounded border border-slate-300 bg-white"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <input
                          type="number"
                          min={0.1}
                          max={5}
                          step={0.1}
                          value={req.importance_weight}
                          onChange={(e) =>
                            handleReqChange(req.skill_id, 'importance_weight', e.target.value)
                          }
                          className="w-20 px-2 py-1 text-xs font-mono rounded border border-slate-300 bg-white"
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <select
                          value={req.importance_tier}
                          onChange={(e) =>
                            handleReqChange(req.skill_id, 'importance_tier', e.target.value)
                          }
                          className="px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                        >
                          <option value="critical">critical</option>
                          <option value="core">core</option>
                          <option value="supporting">supporting</option>
                        </select>
                      </td>
                      <td className="py-2.5 pl-3">
                        <input
                          type="text"
                          value={req.evidence_rationale}
                          onChange={(e) =>
                            handleReqChange(req.skill_id, 'evidence_rationale', e.target.value)
                          }
                          placeholder="Curated rationale..."
                          className="w-full min-w-[220px] px-2 py-1 text-xs rounded border border-slate-300 bg-white"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

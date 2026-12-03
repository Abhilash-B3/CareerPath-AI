import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { AssessmentResultSummary, GradedAttemptResult } from '../../components/assessment/AssessmentResultSummary';
import { APPROVED_SKILLS } from '../../constants/skills';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  Sliders,
  Lock,
  CheckCircle2,
  RefreshCw,
  Plus,
  AlertCircle,
  Eye,
  Play,
  Pause,
  Archive,
  Users,
} from 'lucide-react';

export const AdminAssessmentManagementPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  // Live Bank Readiness & Assessments State
  const [stats, setStats] = useState<any | null>(null);
  const [assessments, setAssessments] = useState<any[]>([]);
  const [bankReadiness, setBankReadiness] = useState<any | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Create Assessment Form State
  const [assessmentName, setAssessmentName] = useState('');
  const [assessmentType, setAssessmentType] = useState<'pre' | 'post' | 'practice'>('pre');
  const [durationMinutes, setDurationMinutes] = useState('60');
  const [passingPercentage, setPassingPercentage] = useState('60');
  const [maxAttempts, setMaxAttempts] = useState('1');
  const [description, setDescription] = useState('');
  const [learningCycleKey, setLearningCycleKey] = useState('');
  const [pairedPreAssessmentId, setPairedPreAssessmentId] = useState('');
  const [publishImmediately, setPublishImmediately] = useState(true);
  const [skillQuotas, setSkillQuotas] = useState<Record<string, number>>({});
  const [creating, setCreating] = useState(false);

  // Attempts Inspection Modal State
  const [inspectingAssessment, setInspectingAssessment] = useState<any | null>(null);
  const [attemptsList, setAttemptsList] = useState<any[]>([]);
  const [loadingAttempts, setLoadingAttempts] = useState(false);
  const [attemptDetail, setAttemptDetail] = useState<GradedAttemptResult | null>(null);

  const loadData = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const [statsRes, assRes] = await Promise.all([
        api.getQuestionStats(),
        api.getAdminAssessments(),
      ]);

      if (statsRes.success && statsRes.data) {
        setStats(statsRes.data);
      }

      if (assRes.success) {
        setAssessments(assRes.data || []);
        setBankReadiness(assRes.bank_readiness || null);
        if (assRes.bank_readiness?.skills) {
          setSkillQuotas((prev) => {
            if (Object.keys(prev).length === 6) return prev;
            const defaults: Record<string, number> = {};
            for (const s of assRes.bank_readiness.skills) {
              defaults[s.skill_id] = 8;
            }
            return defaults;
          });
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load assessment management data.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const totalSelectedQuestions = Object.values(skillQuotas).reduce((sum, n) => sum + Number(n || 0), 0);

  const handleCreateAssessment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) return;
    setCreating(true);
    setError(null);
    setNotice(null);

    try {
      const quotasArray = Object.entries(skillQuotas).map(([skill_id, question_count]) => ({
        skill_id,
        question_count: Number(question_count),
      }));

      const res = await api.createAdminAssessment({
        assessment_name: assessmentName,
        assessment_type: assessmentType,
        duration_minutes: Number(durationMinutes),
        passing_percentage: Number(passingPercentage),
        max_attempts: maxAttempts.trim() === '' ? null : Number(maxAttempts),
        description,
        learning_cycle_key: learningCycleKey.trim() || null,
        paired_pre_assessment_id:
          assessmentType === 'post' && pairedPreAssessmentId ? pairedPreAssessmentId : null,
        status: publishImmediately ? 'active' : 'draft',
        skill_quotas: quotasArray,
      });

      if (res.success) {
        setNotice(`Assessment "${res.data.assessment_name}" created successfully.`);
        setAssessmentName('');
        setDescription('');
        setLearningCycleKey('');
        setPairedPreAssessmentId('');
        await loadData();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create assessment.');
    } finally {
      setCreating(false);
    }
  };

  const handleStatusChange = async (
    assessmentId: string,
    targetStatus: 'draft' | 'active' | 'inactive' | 'archived'
  ) => {
    if (!isAuthenticated) return;
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateAdminAssessmentStatus(assessmentId, targetStatus);
      if (res.success) {
        setNotice(`Assessment status updated to "${targetStatus}".`);
        await loadData();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update assessment status.');
    }
  };

  const handleViewAttempts = async (assessment: any) => {
    if (!isAuthenticated) return;
    setInspectingAssessment(assessment);
    setLoadingAttempts(true);
    setAttemptDetail(null);
    try {
      const res = await api.getAdminAssessmentAttempts(assessment.id);
      if (res.success) {
        setAttemptsList(res.data || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load student attempts.');
    } finally {
      setLoadingAttempts(false);
    }
  };

  const handleInspectAttemptDetail = async (assessmentId: string, attemptId: string) => {
    if (!isAuthenticated) return;
    try {
      const res = await api.getAdminAssessmentAttemptDetail(assessmentId, attemptId);
      if (res.success && res.data) {
        setAttemptDetail(res.data);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to inspect attempt details.');
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessment Configuration & Live Delivery Control"
        description="Create standardized 6-skill assessments (8–10 approved questions per skill, 48–60 total), verify question-bank readiness, publish exams, and monitor student attempts."
        breadcrumbs={[
          { label: 'Administration', href: ROUTES.ADMIN_DASHBOARD },
          { label: 'Assessment Management' },
        ]}
      />

      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Mandatory Invariant Card with LIVE Coverage Data */}
      <div className="p-5 rounded-xl bg-slate-900 text-white border border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider">
            <Lock className="w-4 h-4 text-emerald-400" />
            <span>Mandatory Business Rule: Domain Question Quotas & Readiness</span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={loadData}
            className="text-slate-300 hover:text-white text-xs h-7"
            leftIcon={<RefreshCw className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />}
          >
            Refresh Readiness
          </Button>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed max-w-3xl">
          Every complete assessment must allocate <strong>8 to 10 approved active questions per skill</strong> across all six approved domains (<strong>48 to 60 total</strong>). Assessment creation and publishing are blocked unless every skill meets its quota.
        </p>

        {stats && (
          <div className="p-3 rounded-lg bg-slate-800/80 border border-slate-700 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-4">
              <div>
                <span className="text-slate-400">Approved Questions: </span>
                <strong className="text-white font-mono">
                  {stats.totalApprovedQuestions} / 48 Min Required
                </strong>
              </div>
              <div>
                <span className="text-slate-400">Pending Review: </span>
                <strong className="text-amber-300 font-mono">{stats.pendingQuestions}</strong>
              </div>
            </div>
            <span
              className={`font-semibold uppercase text-[10px] px-2.5 py-1 rounded ${
                stats.overallAssessmentReady
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
              }`}
            >
              {stats.overallAssessmentReady
                ? 'Assessment Generation Ready'
                : 'Coverage Incomplete (Need >= 8 Approved/Skill)'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2">
          {APPROVED_SKILLS.map((skill) => {
            const skillStat = stats?.skillReadiness?.find(
              (s: any) => s.skillCode === skill.code || s.skillName === skill.name
            );
            const approvedCount = skillStat?.approvedQuestions || 0;
            const isReady = skillStat?.isAssessmentReady || false;

            return (
              <div
                key={skill.id}
                className={`p-2.5 rounded border text-center transition-colors ${
                  isReady ? 'bg-slate-800 border-emerald-700/50' : 'bg-slate-800/90 border-slate-700'
                }`}
              >
                <span className="text-[11px] font-bold text-white block">{skill.name}</span>
                <span className="font-mono text-[10px] text-indigo-400 block mt-0.5">Quota: 8–10 Qs</span>
                <div className="mt-1.5 pt-1 border-t border-slate-700/80 text-[10px] font-mono">
                  <span className={isReady ? 'text-emerald-400 font-bold' : 'text-amber-400'}>
                    {approvedCount} Approved
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Create Assessment Form */}
      <form onSubmit={handleCreateAssessment}>
        <Card padding="lg">
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
              <Sliders className="w-4 h-4" />
              <span>Create Standardized Assessment</span>
            </div>
            <CardTitle className="text-base mt-1">New Assessment Template</CardTitle>
            <CardDescription>
              Define assessment type, timing, passing score, and per-skill question quotas (8–10 each).
            </CardDescription>
          </CardHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
            <Input
              label="Assessment Title"
              placeholder="e.g. Diagnostic Pre-Assessment Cohort 2026"
              value={assessmentName}
              onChange={(e) => setAssessmentName(e.target.value)}
              required
            />

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Assessment Type
              </label>
              <select
                value={assessmentType}
                onChange={(e) => {
                  const val = e.target.value as 'pre' | 'post' | 'practice';
                  setAssessmentType(val);
                  setMaxAttempts(val === 'practice' ? '' : '1');
                }}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
              >
                <option value="pre">Pre-Assessment</option>
                <option value="post">Post-Assessment</option>
                <option value="practice">Practice Assessment</option>
              </select>
            </div>

            <Input
              label="Duration (Minutes)"
              type="number"
              min="30"
              max="180"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              helperText="Allowed range: 30–180 mins"
              required
            />

            <Input
              label="Passing Benchmark (%)"
              type="number"
              min="1"
              max="100"
              value={passingPercentage}
              onChange={(e) => setPassingPercentage(e.target.value)}
              helperText="Standard threshold: 60%"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
            <Input
              label="Description (Optional)"
              placeholder="Instructions or cohort notes shown to students"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
            <Input
              label="Max Attempts Per Student (blank = unlimited)"
              type="number"
              min="1"
              value={maxAttempts}
              onChange={(e) => setMaxAttempts(e.target.value)}
              helperText="Defaults to 1 for Pre/Post, unlimited for Practice."
            />
          </div>

          {assessmentType !== 'practice' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <Input
                label="Learning Cycle Key (For Pre/Post Pairing)"
                placeholder="e.g. COHORT-2026-CYCLE-1"
                value={learningCycleKey}
                onChange={(e) => setLearningCycleKey(e.target.value)}
                helperText="Pre & Post assessments sharing this key pair automatically for comparison."
              />
              {assessmentType === 'post' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Explicitly Paired Pre-Assessment (Optional)
                  </label>
                  <select
                    value={pairedPreAssessmentId}
                    onChange={(e) => setPairedPreAssessmentId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">None (match by Learning Cycle Key)</option>
                    {assessments
                      .filter((a) => a.assessment_type === 'pre')
                      .map((pre) => (
                        <option key={pre.id} value={pre.id}>
                          {pre.assessment_name}
                          {pre.learning_cycle_key ? ` [${pre.learning_cycle_key}]` : ''}
                        </option>
                      ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {/* 6-Skill Quota Matrix */}
          {bankReadiness?.skills && (
            <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Per-Skill Question Quota (8–10 Required Each)
                </h4>
                <span className="text-xs font-mono font-bold text-indigo-700">
                  Total: {totalSelectedQuestions} Questions (48–60 allowed)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {bankReadiness.skills.map((s: any) => {
                  const selected = skillQuotas[s.skill_id] ?? 8;
                  const sufficient = s.approved_available_count >= selected;
                  return (
                    <div
                      key={s.skill_id}
                      className="p-3 rounded-lg bg-white border border-slate-200 flex items-center justify-between gap-2"
                    >
                      <div>
                        <span className="text-xs font-bold text-slate-900 block">
                          {s.skill_name}
                        </span>
                        <span
                          className={`text-[11px] font-mono ${
                            sufficient ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {s.approved_available_count} approved available
                        </span>
                      </div>
                      <select
                        value={selected}
                        onChange={(e) =>
                          setSkillQuotas((prev) => ({
                            ...prev,
                            [s.skill_id]: Number(e.target.value),
                          }))
                        }
                        className="px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md bg-white"
                      >
                        <option value={8}>8 Qs</option>
                        <option value={9}>9 Qs</option>
                        <option value={10}>10 Qs</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={publishImmediately}
                onChange={(e) => setPublishImmediately(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span>Publish immediately as Active for students</span>
            </label>

            <Button
              type="submit"
              variant="primary"
              size="sm"
              isLoading={creating}
              leftIcon={<Plus className="w-4 h-4" />}
            >
              Create Assessment
            </Button>
          </div>
        </Card>
      </form>

      {/* Assessments Directory & Attempt Monitoring */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="text-base">Configured Assessments & Attempt Analytics</CardTitle>
          <CardDescription>
            Publish, pause, or archive assessments and inspect student completion metrics.
          </CardDescription>
        </CardHeader>

        {assessments.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No assessments configured yet. Approve at least 8 questions per skill and create an assessment above.
          </div>
        ) : (
          <div className="space-y-3 mt-2">
            {assessments.map((a) => (
              <div
                key={a.id}
                className="p-4 rounded-xl border border-slate-200 bg-white space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{a.assessment_name}</span>
                      <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-indigo-50 text-indigo-700">
                        {a.assessment_type}
                      </span>
                      <span
                        className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded border ${
                          a.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : a.status === 'draft'
                            ? 'bg-amber-50 text-amber-700 border-amber-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {a.status}
                      </span>
                    </div>
                    <p className="text-xs font-mono text-slate-500 mt-1">
                      {a.total_questions} Questions · {a.duration_minutes} mins · Pass {a.passing_percentage}%
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {a.status !== 'active' && a.status !== 'archived' && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleStatusChange(a.id, 'active')}
                        leftIcon={<Play className="w-3.5 h-3.5" />}
                      >
                        Publish
                      </Button>
                    )}
                    {a.status === 'active' && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleStatusChange(a.id, 'inactive')}
                        leftIcon={<Pause className="w-3.5 h-3.5" />}
                      >
                        Pause
                      </Button>
                    )}
                    {a.status !== 'archived' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleStatusChange(a.id, 'archived')}
                        leftIcon={<Archive className="w-3.5 h-3.5" />}
                      >
                        Archive
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleViewAttempts(a)}
                      leftIcon={<Users className="w-3.5 h-3.5" />}
                    >
                      Attempts ({a.stats?.total_attempts ?? 0})
                    </Button>
                  </div>
                </div>

                {/* Aggregate Stats Row */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-100 text-xs font-mono">
                  <div className="p-2 rounded bg-slate-50">
                    <span className="text-slate-500 block text-[10px]">TOTAL ATTEMPTS</span>
                    <span className="font-bold text-slate-900">{a.stats?.total_attempts ?? 0}</span>
                  </div>
                  <div className="p-2 rounded bg-slate-50">
                    <span className="text-slate-500 block text-[10px]">IN PROGRESS</span>
                    <span className="font-bold text-indigo-700">{a.stats?.in_progress_count ?? 0}</span>
                  </div>
                  <div className="p-2 rounded bg-slate-50">
                    <span className="text-slate-500 block text-[10px]">SUBMITTED / EXPIRED</span>
                    <span className="font-bold text-emerald-700">
                      {(a.stats?.submitted_count ?? 0) + (a.stats?.expired_count ?? 0)}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-slate-50">
                    <span className="text-slate-500 block text-[10px]">AVG SCORE</span>
                    <span className="font-bold text-slate-900">
                      {a.stats?.average_percentage !== null && a.stats?.average_percentage !== undefined
                        ? `${a.stats.average_percentage}%`
                        : '—'}
                    </span>
                  </div>
                  <div className="p-2 rounded bg-slate-50">
                    <span className="text-slate-500 block text-[10px]">PASS RATE</span>
                    <span className="font-bold text-slate-900">
                      {a.stats?.pass_rate_percentage !== null && a.stats?.pass_rate_percentage !== undefined
                        ? `${a.stats.pass_rate_percentage}%`
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Attempts Inspection Modal */}
      <Modal
        isOpen={Boolean(inspectingAssessment)}
        onClose={() => {
          setInspectingAssessment(null);
          setAttemptDetail(null);
        }}
        title={
          attemptDetail
            ? `Attempt Inspection — ${attemptDetail.assessment_name}`
            : `Student Attempts — ${inspectingAssessment?.assessment_name || ''}`
        }
        maxWidth="2xl"
      >
        {attemptDetail ? (
          <div className="space-y-4">
            <Button variant="outline" size="sm" onClick={() => setAttemptDetail(null)}>
              Back to Attempt Roster
            </Button>
            <AssessmentResultSummary result={attemptDetail} />
          </div>
        ) : loadingAttempts ? (
          <div className="py-8 text-center text-xs text-slate-500">Loading student attempts...</div>
        ) : attemptsList.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No student attempts recorded for this assessment yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {attemptsList.map((att) => (
              <div
                key={att.attempt_id}
                className="py-3 flex flex-wrap items-center justify-between gap-3 text-xs"
              >
                <div>
                  <p className="font-bold text-slate-900">
                    {att.student_name}{' '}
                    {att.student_number && (
                      <span className="font-mono text-slate-500 font-normal">
                        ({att.student_number})
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">
                    Started: {new Date(att.started_at).toLocaleString()} · Status: {att.status}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right font-mono">
                    <span className="font-bold text-slate-900 block">
                      {att.percentage !== null ? `${Number(att.percentage).toFixed(2)}%` : 'In Progress'}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {att.attempted_questions}/{att.total_questions} answered
                    </span>
                  </div>
                  {att.status !== 'in_progress' && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        handleInspectAttemptDetail(inspectingAssessment.id, att.attempt_id)
                      }
                      leftIcon={<Eye className="w-3.5 h-3.5" />}
                    >
                      Inspect
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
};

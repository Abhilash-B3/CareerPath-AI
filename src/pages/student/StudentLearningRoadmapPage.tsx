import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  Map,
  ArrowRight,
  Code2,
  RefreshCw,
  CheckCircle2,
  Clock,
  AlertTriangle,
  Sparkles,
  History,
  BookOpen,
  FileCheck,
  Info,
} from 'lucide-react';

const PRIORITY_STYLES: Record<string, { label: string; classes: string }> = {
  critical: {
    label: 'Critical Priority',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
  },
  high: {
    label: 'High Priority',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  moderate: {
    label: 'Moderate Focus',
    classes: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  },
  maintenance: {
    label: 'Target Met',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  diagnostic_needed: {
    label: 'Baseline Needed',
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
  },
};

const MILESTONE_STATUS_STYLES: Record<string, { label: string; classes: string }> = {
  completed: { label: 'Completed', classes: 'text-emerald-700 bg-emerald-50 border-emerald-200' },
  in_progress: { label: 'In Progress', classes: 'text-indigo-700 bg-indigo-50 border-indigo-200' },
  pending: { label: 'Pending', classes: 'text-slate-600 bg-slate-50 border-slate-200' },
};

export const StudentLearningRoadmapPage: React.FC = () => {
  const { isAuthenticated, profile } = useAuth();
  const navigate = useNavigate();

  const [roadmapPayload, setRoadmapPayload] = useState<any | null>(null);
  const [historySnapshots, setHistorySnapshots] = useState<any[]>([]);
  const [historyPersistence, setHistoryPersistence] = useState<string>('live_computed');
  const [selectedCareerId, setSelectedCareerId] = useState<string>('');
  const [includeAiSummary, setIncludeAiSummary] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [savingSnapshot, setSavingSnapshot] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadRoadmap = useCallback(
    async (careerIdOverride?: string, withAiSummary = false) => {
      if (!isAuthenticated || profile?.role === 'admin') {
        setLoading(false);
        return;
      }
      setLoading(true);
      setErrorMsg(null);
      try {
        const [rmRes, histRes] = await Promise.all([
          api.getStudentLearningRoadmap({
            careerProfileId: careerIdOverride || selectedCareerId || null,
            includeAiSummary: withAiSummary,
          }),
          api.getStudentLearningRoadmapHistory(10).catch(() => ({
            data: { snapshots: [], persistence_status: 'live_computed' },
          })),
        ]);

        const data = rmRes.data || null;
        setRoadmapPayload(data);
        if (data?.roadmap?.target_career?.career_profile_id && !careerIdOverride && !selectedCareerId) {
          setSelectedCareerId(data.roadmap.target_career.career_profile_id);
        }
        setHistorySnapshots(histRes?.data?.snapshots || []);
        setHistoryPersistence(histRes?.data?.persistence_status || data?.persistence_status || 'live_computed');
      } catch (err: any) {
        setErrorMsg(err?.message || 'Unable to load personalized learning roadmap.');
      } finally {
        setLoading(false);
      }
    },
    [isAuthenticated, profile?.role, selectedCareerId]
  );

  useEffect(() => {
    loadRoadmap();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated]);

  const handleCareerChange = async (careerId: string) => {
    setSelectedCareerId(careerId);
    setActionMsg(null);
    await loadRoadmap(careerId, false);
  };

  const handleGenerateSnapshot = async () => {
    if (!isAuthenticated) return;
    setSavingSnapshot(true);
    setErrorMsg(null);
    setActionMsg(null);
    try {
      const res = await api.generateStudentLearningRoadmap({
        career_profile_id: selectedCareerId || null,
        trigger_reason: selectedCareerId ? 'career_target_selected' : 'manual_refresh',
        include_ai_summary: includeAiSummary,
      });
      const data = res.data;
      setRoadmapPayload(data);
      const histRes = await api.getStudentLearningRoadmapHistory(10).catch(() => null);
      if (histRes?.data) {
        setHistorySnapshots(histRes.data.snapshots || []);
        setHistoryPersistence(histRes.data.persistence_status || data?.persistence_status);
      }
      setActionMsg(
        data?.persistence_status === 'persisted'
          ? 'Saved new roadmap snapshot to your learning history.'
          : 'Recomputed live personalized roadmap from your latest verified records.'
      );
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to generate roadmap snapshot.');
    } finally {
      setSavingSnapshot(false);
    }
  };

  const roadmap = roadmapPayload?.roadmap || null;
  const evidence = roadmap?.evidence_snapshot;
  const nextMilestone = roadmap?.next_recommended_milestone || null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Personalized Learning Roadmap"
        description="Deterministic 6-skill study priorities, prerequisite milestones, and live Algorithm Learning progress anchored strictly to verified local database records."
        breadcrumbs={[
          { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
          { label: 'Learning Roadmap' },
        ]}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => loadRoadmap(selectedCareerId || undefined, false)}
              disabled={loading || savingSnapshot}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
            >
              Refresh
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleGenerateSnapshot}
              disabled={loading || savingSnapshot || profile?.role === 'admin'}
              leftIcon={<Sparkles className="w-3.5 h-3.5" />}
            >
              {savingSnapshot ? 'Saving Snapshot...' : 'Save Roadmap Snapshot'}
            </Button>
          </div>
        }
      />

      {errorMsg && (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between gap-3 text-xs text-rose-900">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{errorMsg}</span>
          </div>
          <Button variant="outline" size="sm" onClick={() => loadRoadmap()}>
            Retry
          </Button>
        </div>
      )}

      {actionMsg && (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-900">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{actionMsg}</span>
        </div>
      )}

      {loading && !roadmap ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <Card key={i} padding="md">
              <div className="h-20 animate-pulse bg-slate-100 rounded-lg" />
            </Card>
          ))}
        </div>
      ) : roadmap ? (
        <>
          {/* Evidence Status Banner */}
          {roadmap.evidence_status === 'insufficient_evidence' ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Info className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <div className="text-xs text-amber-950 leading-relaxed">
                  <p className="font-bold">Insufficient Assessment & Learning Evidence</p>
                  <p className="mt-0.5 text-amber-900">{roadmap.readiness_message}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <Button variant="primary" size="sm" onClick={() => navigate(ROUTES.STUDENT_ASSESSMENTS)}>
                  Take Assessment
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => navigate(ROUTES.STUDENT_ALGORITHM_LEARNING)}
                >
                  DSA Lessons
                </Button>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <Map className="w-5 h-5 text-indigo-700 shrink-0 mt-0.5" />
                <div className="text-xs text-indigo-950 leading-relaxed">
                  <span className="font-bold">Live Roadmap Calibrated: </span>
                  {roadmap.readiness_message}
                </div>
              </div>
              <span className="text-[11px] font-mono text-indigo-700 bg-white border border-indigo-200 px-2.5 py-1 rounded shrink-0">
                {evidence?.completed_attempts_count ?? 0} attempt(s) ·{' '}
                {evidence?.completed_algorithm_topics_count ?? 0}/
                {evidence?.published_algorithm_topics_count ?? 0} DSA topics
              </span>
            </div>
          )}

          {/* Top Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <Card padding="md">
              <CardHeader>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Roadmap Completion
                </span>
                <CardTitle className="text-2xl font-mono tabular-nums mt-1">
                  {Number(roadmap.overall_progress_percentage || 0).toFixed(1)}%
                </CardTitle>
                <CardDescription>
                  {roadmap.completed_milestones_count} of {roadmap.total_milestones_count} milestones verified completed
                </CardDescription>
              </CardHeader>
              <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full bg-indigo-600 rounded-full transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, roadmap.overall_progress_percentage || 0))}%` }}
                />
              </div>
            </Card>

            <Card padding="md">
              <CardHeader>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Target Career Benchmark
                </span>
                <CardTitle className="text-base mt-1 truncate">
                  {roadmap.target_career?.career_title || 'General 6-Skill Readiness (75% Target)'}
                </CardTitle>
                <CardDescription>
                  Basis: {String(roadmap.target_career?.selection_basis || 'none').replace(/_/g, ' ')}
                </CardDescription>
              </CardHeader>
              {roadmap.available_career_targets?.length > 0 && (
                <div className="mt-2 space-y-2">
                  <select
                    aria-label="Target Career Profile"
                    value={selectedCareerId}
                    onChange={(e) => handleCareerChange(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-900"
                  >
                    {roadmap.available_career_targets.map((cp: any) => (
                      <option key={cp.id} value={cp.id}>
                        {cp.career_title}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-2 text-[11px] text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeAiSummary}
                      onChange={(e) => setIncludeAiSummary(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    <span>Include grounded AI study summary on save</span>
                  </label>
                </div>
              )}
            </Card>

            <Card padding="md">
              <CardHeader>
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                  Next Recommended Milestone
                </span>
                <CardTitle className="text-sm mt-1">
                  {nextMilestone ? nextMilestone.title : 'All Current Milestones Complete'}
                </CardTitle>
                <CardDescription>
                  {nextMilestone
                    ? `${nextMilestone.skill_name} · ${nextMilestone.description}`
                    : 'Retake a Post diagnostic assessment to verify sustained readiness.'}
                </CardDescription>
              </CardHeader>
              {nextMilestone && (
                <div className="mt-2 pt-2 border-t border-slate-100">
                  <Link
                    to={nextMilestone.target_route}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    <span>{nextMilestone.action_label}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </Card>
          </div>

          {/* Grounded AI Summary (Shown only when actually returned from backend) */}
          {roadmap.plain_language_summary && (
            <Card padding="md">
              <div className="flex items-start gap-3">
                <Sparkles className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                      Grounded Study Summary
                    </h3>
                    <span className="text-[10px] font-mono text-indigo-700 bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded">
                      {roadmap.plain_language_source}
                    </span>
                  </div>
                  <p className="text-xs text-slate-700 leading-relaxed">
                    {roadmap.plain_language_summary}
                  </p>
                </div>
              </div>
            </Card>
          )}

          {/* Ordered 6-Skill Roadmap Tracks & Milestones */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">Prioritized 6-Skill Learning Trajectory</CardTitle>
                  <CardDescription>
                    Ordered strictly across Python, OOPs, Data Structures, Algorithms, SQL, and Web Development based on proficiency gaps, prerequisites, and Algorithm Learning progress.
                  </CardDescription>
                </div>
                <span className="text-xs font-mono text-slate-500 bg-slate-100 px-2.5 py-1 rounded self-start">
                  6 Approved Domains
                </span>
              </div>
            </CardHeader>

            <div className="space-y-5 pt-2">
              {(roadmap.skill_tracks || []).map((track: any) => {
                const pStyle = PRIORITY_STYLES[track.priority_tier] || PRIORITY_STYLES.diagnostic_needed;
                const isDsaOrAlgo = track.skill_code === 'SKILL_03' || track.skill_code === 'SKILL_04';

                return (
                  <div
                    key={track.skill_id}
                    className="p-4 sm:p-5 rounded-xl border border-slate-200 bg-white space-y-4"
                  >
                    <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="w-6 h-6 rounded-full bg-slate-900 text-white text-[11px] font-mono font-bold flex items-center justify-center">
                            {track.priority_rank}
                          </span>
                          <h3 className="text-sm font-bold text-slate-900">{track.skill_name}</h3>
                          <span className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${pStyle.classes}`}>
                            {pStyle.label}
                          </span>
                          {track.prerequisites?.length > 0 && (
                            <span className="text-[11px] text-slate-500 font-mono">
                              Prereqs: {track.prerequisites.join(', ')}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-slate-600 leading-relaxed">{track.why_recommended}</p>
                      </div>

                      <div className="flex flex-wrap items-center gap-4 text-xs font-mono tabular-nums shrink-0 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2">
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Current</span>
                          <span className="font-bold text-slate-900">
                            {track.current_proficiency !== null
                              ? `${Number(track.current_proficiency).toFixed(1)}%`
                              : 'No data'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Target</span>
                          <span className="font-bold text-slate-900">
                            {track.target_proficiency !== null ? `${track.target_proficiency}%` : '75%'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Gap</span>
                          <span
                            className={`font-bold ${
                              track.skill_gap === null
                                ? 'text-slate-500'
                                : track.skill_gap > 0
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                            }`}
                          >
                            {track.skill_gap !== null ? `${Number(track.skill_gap).toFixed(1)} pts` : '—'}
                          </span>
                        </div>
                        <div>
                          <span className="text-[10px] uppercase text-slate-500 block">Track</span>
                          <span className="font-bold text-indigo-700">
                            {track.completed_milestones}/{track.total_milestones}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Recommended Focus Subtopics */}
                    {track.recommended_focus_topics?.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-semibold text-slate-500 mr-1">
                          {track.recommended_focus_source === 'assessment_weak_topics'
                            ? 'Missed Assessment Topics:'
                            : 'Core Syllabus Focus:'}
                        </span>
                        {track.recommended_focus_topics.map((topic: string) => (
                          <span
                            key={topic}
                            className="text-[11px] text-slate-700 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded"
                          >
                            {topic}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Actionable Milestones */}
                    <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg bg-slate-50/40">
                      {(track.milestones || []).map((ms: any) => {
                        const mStyle = MILESTONE_STATUS_STYLES[ms.status] || MILESTONE_STATUS_STYLES.pending;
                        return (
                          <div
                            key={ms.milestone_id}
                            className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                          >
                            <div className="flex items-start gap-2.5">
                              {ms.milestone_kind === 'algorithm_learning_topic' ? (
                                <Code2 className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                              ) : ms.milestone_kind === 'diagnostic_benchmark' ? (
                                <FileCheck className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                              ) : (
                                <BookOpen className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" />
                              )}
                              <div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="text-xs font-semibold text-slate-900">
                                    {ms.title}
                                  </span>
                                  <span
                                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${mStyle.classes}`}
                                  >
                                    {mStyle.label}
                                  </span>
                                  {ms.estimated_minutes && (
                                    <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-500">
                                      <Clock className="w-3 h-3" />
                                      {ms.estimated_minutes}m
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-600 mt-0.5">{ms.description}</p>
                              </div>
                            </div>
                            <Link
                              to={ms.target_route}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline shrink-0"
                            >
                              <span>{ms.action_label}</span>
                              <ArrowRight className="w-3 h-3" />
                            </Link>
                          </div>
                        );
                      })}
                    </div>

                    {isDsaOrAlgo && track.linked_learning_topics?.length === 0 && (
                      <p className="text-[11px] text-slate-500 italic">
                        Published Algorithm Learning lessons appear here once topics are active in local SQLite storage.
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Historical Roadmap Snapshots (No Fake Rows) */}
          <Card padding="lg">
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="text-base">Roadmap Snapshot History</CardTitle>
                  <CardDescription>
                    Saved roadmap snapshots are appended immutably so you can audit how skill priorities evolved across assessments.
                  </CardDescription>
                </div>
                <History className="w-4 h-4 text-slate-500" />
              </div>
            </CardHeader>
            {historySnapshots.length === 0 ? (
              <EmptyState
                icon={History}
                title="No Saved Roadmap Snapshots Yet"
                description={
                  historyPersistence !== 'persisted'
                    ? 'Click "Save Roadmap Snapshot" above to archive your current personalized trajectory in local SQLite storage.'
                    : 'Click "Save Roadmap Snapshot" above to archive your current personalized trajectory in SQLite.'
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500 uppercase tracking-wider text-[11px]">
                      <th className="py-2 pr-3">Saved At</th>
                      <th className="py-2 px-3">Target Career</th>
                      <th className="py-2 px-3">Evidence Status</th>
                      <th className="py-2 px-3 font-mono">Progress</th>
                      <th className="py-2 pl-3">Trigger</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {historySnapshots.map((snap) => (
                      <tr key={snap.id}>
                        <td className="py-2.5 pr-3 font-mono text-slate-700 whitespace-nowrap">
                          {new Date(snap.created_at).toLocaleString()}
                          {snap.is_current && (
                            <span className="ml-2 text-[10px] font-semibold text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded">
                              Current
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {snap.target_career_title || 'General 6-Skill Readiness'}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-600">
                          {snap.evidence_status}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-slate-900">
                          {Number(snap.overall_progress_percentage || 0).toFixed(1)}% ({snap.completed_milestones_count}/{snap.total_milestones_count})
                        </td>
                        <td className="py-2.5 pl-3 text-slate-600">{snap.trigger_reason}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <p className="text-[11px] text-slate-500 leading-relaxed">{roadmap.disclaimer}</p>
        </>
      ) : null}
    </div>
  );
};

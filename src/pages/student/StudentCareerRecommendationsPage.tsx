import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ROUTES } from '../../constants/routes';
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
  Cell,
} from 'recharts';
import {
  Sparkles,
  Loader2,
  AlertCircle,
  Info,
  Target,
  Cpu,
  CheckCircle2,
  GitBranch,
  BarChart3,
  BookOpen,
  ArrowRight,
  History,
  ShieldAlert,
} from 'lucide-react';

export const StudentCareerRecommendationsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [profiles, setProfiles] = useState<any[]>([]);
  const [selectedCareerId, setSelectedCareerId] = useState<string>('');
  const [gapReport, setGapReport] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadingGap, setLoadingGap] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [mlReadiness, setMlReadiness] = useState<any | null>(null);
  const [xaiResult, setXaiResult] = useState<any | null>(null);
  const [recentPredictions, setRecentPredictions] = useState<any[]>([]);
  const [activeGlobalImportance, setActiveGlobalImportance] = useState<any[]>([]);
  const [phase6SkillAnalysis, setPhase6SkillAnalysis] = useState<any | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [loadingHistoryItem, setLoadingHistoryItem] = useState(false);
  const [predictError, setPredictError] = useState<string | null>(null);

  const loadWorkspace = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const overviewRes = await api.getStudentCareerRecommendationsOverview().catch(() => null);
      if (overviewRes?.success && overviewRes.data) {
        const d = overviewRes.data;
        const list = d.career_profiles || [];
        setProfiles(list);
        if (list.length > 0) {
          setSelectedCareerId((prev) => (list.some((p: any) => p.id === prev) ? prev : list[0].id));
        }
        setMlReadiness(d.ml_readiness || null);
        setActiveGlobalImportance(d.active_global_feature_importance || []);
        setRecentPredictions(d.recent_predictions || []);
        setPhase6SkillAnalysis(d.phase6_skill_analysis || null);
        if (d.latest_explanation) {
          setXaiResult(d.latest_explanation);
        }
      } else {
        const [res, readinessRes] = await Promise.all([
          api.getStudentCareerProfiles(),
          api.getStudentMlReadiness().catch(() => null),
        ]);
        if (res.success) {
          const list = res.data || [];
          setProfiles(list);
          if (list.length > 0) {
            setSelectedCareerId((prev) => (list.some((p: any) => p.id === prev) ? prev : list[0].id));
          }
        }
        if (readinessRes?.success) {
          setMlReadiness(readinessRes.data);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load career recommendations workspace.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  const handleRunMlPredictionWithXai = async () => {
    if (!isAuthenticated) return;
    setPredicting(true);
    setPredictError(null);
    try {
      const res = await api.requestStudentMlPredictionWithExplanation({
        include_shap: true,
        include_ai_summary: true,
      });
      if (res.success) {
        setXaiResult(res.data);
        if (res.data?.career_profile_id) {
          setSelectedCareerId(res.data.career_profile_id);
        }
        if (res.data?.prediction_id && res.data?.status === 'EXPLANATION_OK') {
          setRecentPredictions((prev) => {
            const exists = prev.some((p) => p.external_prediction_id === res.data.prediction_id);
            if (exists) return prev;
            return [
              {
                external_prediction_id: res.data.prediction_id,
                model_version: res.data.model_version,
                predicted_career_code: res.data.predicted_career_code,
                predicted_career_title: res.data.predicted_career_title,
                career_mapping_status: res.data.career_mapping_status,
                predicted_at: res.data.explanation_timestamp,
              },
              ...prev,
            ].slice(0, 8);
          });
        }
      }
    } catch (err: any) {
      setPredictError(err.message || 'Failed to compute career prediction & explanation.');
    } finally {
      setPredicting(false);
    }
  };

  const handleLoadHistoricalExplanation = async (predictionId: string) => {
    if (!isAuthenticated || !predictionId) return;
    setLoadingHistoryItem(true);
    setPredictError(null);
    try {
      const res = await api.getStudentMlExplanationById(predictionId);
      if (res.success && res.data) {
        setXaiResult(res.data);
        if (res.data.career_profile_id) {
          setSelectedCareerId(res.data.career_profile_id);
        }
      }
    } catch (err: any) {
      setPredictError(err.message || 'Failed to load historical prediction explanation.');
    } finally {
      setLoadingHistoryItem(false);
    }
  };

  useEffect(() => {
    loadWorkspace();
  }, [loadWorkspace]);

  useEffect(() => {
    if (!isAuthenticated || !selectedCareerId) return;
    setLoadingGap(true);
    api
      .getStudentCareerGap(selectedCareerId)
      .then((res) => {
        if (res.success) setGapReport(res.data);
      })
      .catch((err: any) => setError(err.message || 'Failed to compute career gap.'))
      .finally(() => setLoadingGap(false));
  }, [isAuthenticated, selectedCareerId]);

  const gapChartData =
    gapReport?.skills?.map((s: any) => ({
      skill: s.skill_name,
      Current: s.current_proficiency ?? 0,
      Target: s.target_proficiency ?? 0,
    })) || [];

  const hasAnyEvidence =
    gapReport?.skills?.some((s: any) => s.current_proficiency !== null) ||
    phase6SkillAnalysis?.skills?.some((s: any) => s.current_proficiency !== null) ||
    false;

  const globalImportanceList =
    xaiResult?.global_feature_importance?.length > 0
      ? xaiResult.global_feature_importance
      : activeGlobalImportance;

  const globalImportanceChartData = globalImportanceList.map((item: any) => ({
    skill: item.skill_name,
    importancePct: item.importance_percentage ?? 0,
  }));

  const shapList =
    xaiResult?.shap_explanation?.status === 'COMPUTED'
      ? xaiResult.shap_explanation.contributions || []
      : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Explainable Career Recommendations & Skill-Gap Analysis"
        description="Inspect transparent Decision Tree career predictions alongside your rule-based 6-skill career gap analysis."
        breadcrumbs={[
          { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
          { label: 'Career Recommendations' },
        ]}
      />

      {/* Explicit Architectural Separation Notice */}
      <div className="p-4 rounded-xl bg-slate-900 text-white border border-slate-800 flex items-start gap-3">
        <Info className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed text-slate-300 space-y-1">
          <p>
            <strong className="text-white">Two Distinct Complementary Analyses:</strong>{' '}
            <span className="text-indigo-300 font-semibold">1. ML Career Prediction</span> uses the active validated Decision Tree classifier trained on authorized 6-skill datasets, with exact split paths and feature importances.{' '}
            <span className="text-emerald-300 font-semibold">2. Career Skill-Gap Analysis</span> compares your verified assessment scores against curated career requirements (<span className="font-mono">max(0, target − current)</span>).
          </p>
        </div>
      </div>

      {/* SECTION 1: ML CAREER PREDICTION & EXPLAINABLE AI (XAI) */}
      <Card padding="lg">
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-indigo-700">
                Section 1 — ML Career Prediction (Decision Tree + XAI)
              </span>
              <CardTitle className="flex items-center gap-2 text-base mt-0.5">
                <Cpu className="w-4 h-4 text-indigo-600" />
                <span>Intelligent Career Prediction & Explanation</span>
              </CardTitle>
              <CardDescription>
                Derived strictly from your finalized local assessments across the 6 approved skills.
              </CardDescription>
            </div>
            {mlReadiness?.model_readiness === 'MODEL_READY' &&
              mlReadiness?.student_evidence_complete && (
                <button
                  type="button"
                  onClick={handleRunMlPredictionWithXai}
                  disabled={predicting}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  {predicting ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>Generate Career Prediction & XAI</span>
                </button>
              )}
          </div>
        </CardHeader>

        {predictError && (
          <div className="mt-3 p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">
            {predictError}
          </div>
        )}

        {/* Recent Saved Predictions Switcher */}
        {recentPredictions.length > 0 && (
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 text-slate-600 font-semibold">
              <History className="w-3.5 h-3.5 text-slate-500" />
              Saved Explanations:
            </span>
            {recentPredictions.map((item) => {
              const activeId = xaiResult?.prediction_id === item.external_prediction_id;
              return (
                <button
                  key={item.external_prediction_id}
                  type="button"
                  disabled={loadingHistoryItem}
                  onClick={() => handleLoadHistoricalExplanation(item.external_prediction_id)}
                  className={`px-2.5 py-1 rounded-md border font-mono text-[11px] transition-colors ${
                    activeId
                      ? 'bg-indigo-50 border-indigo-300 text-indigo-800 font-semibold'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {item.predicted_career_title || item.predicted_career_code} ({item.model_version})
                </button>
              );
            })}
          </div>
        )}

        {mlReadiness ? (
          mlReadiness.model_readiness !== 'MODEL_READY' && !xaiResult ? (
            <div className="mt-4 p-4 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
              <p className="font-semibold text-slate-900">
                Career prediction is not available yet because the validated ML model has not been trained.
              </p>
              <p className="text-slate-600">
                Current model readiness: <span className="font-mono font-semibold">{mlReadiness.model_readiness}</span>. Decision Tree paths, class probabilities, and global feature importances will appear here once an administrator trains and activates a validated model. Your rule-based Career Skill-Gap Analysis below remains fully available.
              </p>
            </div>
          ) : !mlReadiness.student_evidence_complete && !xaiResult ? (
            <div className="mt-4 p-4 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <p className="font-semibold">
                Complete Assessment Evidence Required Across All 6 Approved Skills
              </p>
              <p>
                Evaluated <span className="font-mono tabular-nums">{mlReadiness.evaluated_skills_count}/6</span> skills. Missing evidence:{' '}
                <span className="font-semibold">{mlReadiness.missing_skills?.join(', ')}</span>.
              </p>
              <button
                type="button"
                onClick={() => navigate(ROUTES.STUDENT_ASSESSMENTS)}
                className="px-3 py-1.5 rounded-md bg-amber-900 text-white font-semibold hover:bg-amber-800"
              >
                Go to Skill Assessments
              </button>
            </div>
          ) : xaiResult?.status === 'EXPLANATION_OK' ? (
            <div className="mt-5 space-y-6 text-xs">
              {/* Top Prediction Summary + Model Evaluation Provenance */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 p-4 rounded-xl bg-indigo-50/60 border border-indigo-200 flex flex-col justify-between gap-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700 block">
                        Primary Predicted Career Category
                      </span>
                      <strong className="text-lg text-slate-900 flex items-center gap-2 mt-1">
                        <CheckCircle2 className="w-4 h-4 text-indigo-600 shrink-0" />
                        <span>
                          {xaiResult.predicted_career_title || xaiResult.predicted_career_code}
                        </span>
                      </strong>
                      <p className="text-[11px] font-mono text-slate-600 mt-1">
                        Model class code: {xaiResult.predicted_career_code} • Mapping status:{' '}
                        <span className="font-semibold">{xaiResult.career_mapping_status}</span>
                      </p>
                    </div>
                    <div className="font-mono text-right text-[11px] text-slate-600 tabular-nums space-y-0.5">
                      <div>Model Version: {xaiResult.model_version}</div>
                      <div>Schema: {xaiResult.feature_schema_version}</div>
                      <div>ID: {xaiResult.prediction_id}</div>
                    </div>
                  </div>

                  {xaiResult.career_mapping_status !== 'mapped' && (
                    <div className="p-2.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-[11px]">
                      One or more trained model target classes ({xaiResult.unmapped_career_codes?.join(', ') || xaiResult.predicted_career_code}) do not currently have an active matching career profile in the database and are marked transparently without guessing.
                    </div>
                  )}

                  {/* Evaluation Summary for Active Model Version */}
                  {xaiResult.evaluation_summary && (
                    <div className="pt-2.5 border-t border-indigo-200/70 grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums text-[11px]">
                      <div>
                        <span className="text-slate-500 block">Test Accuracy</span>
                        <strong className="text-slate-900">
                          {(Number(xaiResult.evaluation_summary.accuracy) * 100).toFixed(1)}%
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Macro F1</span>
                        <strong className="text-slate-900">
                          {Number(xaiResult.evaluation_summary.macro_f1).toFixed(3)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Baseline Acc</span>
                        <strong className="text-slate-700">
                          {(Number(xaiResult.evaluation_summary.baseline_accuracy) * 100).toFixed(1)}%
                        </strong>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Eval Split (Tr/Te)</span>
                        <strong className="text-slate-700">
                          {xaiResult.evaluation_summary.sample_count_train}/
                          {xaiResult.evaluation_summary.sample_count_test}
                        </strong>
                      </div>
                    </div>
                  )}
                </div>

                {/* Ranked Output Probabilities (Strictly Sorted Descending) */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-2.5">
                  <div>
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-700 block">
                      Model Output Scores (Ranked)
                    </span>
                    <span className="text-[11px] text-slate-500">
                      Relative Decision Tree leaf class proportions, not guaranteed employability.
                    </span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {(xaiResult.ranked_predictions || []).map((item: any) => (
                      <div
                        key={item.career_code}
                        className="py-1.5 flex items-center justify-between gap-2 font-mono tabular-nums"
                      >
                        <div className="min-w-0">
                          <span className="text-slate-400 mr-1.5">#{item.rank}</span>
                          <span className="text-slate-800 font-semibold truncate">
                            {item.career_title || item.career_code}
                          </span>
                          {item.mapping_status === 'unmapped' && (
                            <span className="ml-1.5 text-[10px] text-amber-700">(unmapped)</span>
                          )}
                        </div>
                        <strong className="text-slate-900 shrink-0">
                          {Number(item.probability_percentage ?? item.probability * 100).toFixed(1)}%
                        </strong>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Optional Grounded Plain-Language Translation */}
              {xaiResult.plain_language_summary && (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 block">
                    Grounded Plain-Language Summary
                  </span>
                  <p className="text-xs text-slate-800 leading-relaxed">
                    {xaiResult.plain_language_summary}
                  </p>
                </div>
              )}

              {/* Individual Decision Tree Path + Leaf Statistics */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <GitBranch className="w-4 h-4 text-indigo-600" />
                      <h3 className="text-sm font-bold text-slate-900">
                        Why This Career Was Predicted (Individual Decision Path)
                      </h3>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">
                      {(xaiResult.decision_path || []).length} split node(s)
                    </span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                          <th className="py-2 pr-3 font-semibold">Step</th>
                          <th className="py-2 pr-3 font-semibold">Approved Skill</th>
                          <th className="py-2 pr-3 font-semibold text-right">Your Score</th>
                          <th className="py-2 pr-3 font-semibold">Tree Condition</th>
                          <th className="py-2 pr-3 font-semibold">Branch</th>
                          <th className="py-2 font-semibold text-right">Samples</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {(xaiResult.decision_path || []).map((step: any) => (
                          <tr key={step.node_id} className="hover:bg-slate-50/70">
                            <td className="py-2 pr-3 font-mono text-slate-500 tabular-nums">
                              #{step.step_index} (node {step.node_id})
                            </td>
                            <td className="py-2 pr-3 font-semibold text-slate-900">
                              {step.skill_name}
                            </td>
                            <td className="py-2 pr-3 font-mono text-right text-slate-900 tabular-nums">
                              {Number(step.student_value).toFixed(2)}
                            </td>
                            <td className="py-2 pr-3 font-mono text-indigo-700 tabular-nums">
                              {step.operator} {Number(step.threshold).toFixed(2)}
                            </td>
                            <td className="py-2 pr-3 font-mono text-slate-700">
                              {step.branch_taken}
                            </td>
                            <td className="py-2 font-mono text-right text-slate-500 tabular-nums">
                              {step.node_samples}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Leaf Node Composition */}
                {xaiResult.leaf_explanation && (
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600 block">
                        Terminal Leaf Node Evidence
                      </span>
                      <p className="text-xs text-slate-700 mt-1 leading-relaxed">
                        {xaiResult.leaf_explanation.summary}
                      </p>
                    </div>
                    <div className="space-y-1.5 pt-2 border-t border-slate-200 font-mono text-[11px] tabular-nums">
                      <div className="flex justify-between text-slate-600">
                        <span>Leaf Node ID</span>
                        <strong className="text-slate-900">#{xaiResult.leaf_explanation.leaf_node_id}</strong>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Training Samples in Leaf</span>
                        <strong className="text-slate-900">{xaiResult.leaf_explanation.leaf_sample_count}</strong>
                      </div>
                      <div className="pt-1 text-slate-500 uppercase text-[10px]">
                        Leaf Class Sample Weights
                      </div>
                      {Object.entries(xaiResult.leaf_explanation.class_sample_weights || {}).map(
                        ([cls, wt]: any) => (
                          <div key={cls} className="flex justify-between text-slate-700">
                            <span>{cls}</span>
                            <strong>{Number(wt).toFixed(2)}</strong>
                          </div>
                        )
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Global Feature Importance + Optional SHAP Contributions */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-indigo-600" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Global Feature Importance Across All 6 Skills
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Measures overall Gini impurity reduction across the trained tree ({xaiResult.model_version}). Describes the whole model and is not causal proof for one student.
                  </p>
                  {globalImportanceChartData.length > 0 && (
                    <div className="h-56 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={globalImportanceChartData}
                          layout="vertical"
                          margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                        >
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis type="number" domain={[0, 100]} tick={{ fontSize: 11 }} unit="%" />
                          <YAxis type="category" dataKey="skill" width={115} tick={{ fontSize: 11 }} />
                          <Tooltip formatter={(val: any) => [`${Number(val).toFixed(2)}%`, 'Global Importance']} />
                          <Bar dataKey="importancePct" fill="#4f46e5" radius={[0, 4, 4, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </div>

                {/* Optional SHAP Attribution Panel */}
                <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    SHAP Local Feature Contributions ({xaiResult.predicted_career_code})
                  </h3>
                  {xaiResult.shap_explanation?.status === 'COMPUTED' ? (
                    <>
                      <p className="text-[11px] text-slate-500 font-mono tabular-nums">
                        Explainer: {xaiResult.shap_explanation.explainer_type} • Base value:{' '}
                        {Number(xaiResult.shap_explanation.base_value).toFixed(3)} • Additivity delta:{' '}
                        {Number(xaiResult.shap_explanation.additivity_delta).toExponential(1)} (verified)
                      </p>
                      <div className="h-44 w-full">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={shapList.map((c: any) => ({
                              skill: c.skill_name,
                              shap: c.shap_value,
                            }))}
                            layout="vertical"
                            margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                            <XAxis type="number" tick={{ fontSize: 11 }} />
                            <YAxis type="category" dataKey="skill" width={115} tick={{ fontSize: 11 }} />
                            <Tooltip formatter={(val: any) => [Number(val).toFixed(4), 'SHAP Contribution']} />
                            <Bar dataKey="shap" radius={[0, 4, 4, 0]}>
                              {shapList.map((entry: any, idx: number) => (
                                <Cell
                                  key={idx}
                                  fill={entry.shap_value >= 0 ? '#16a34a' : '#dc2626'}
                                />
                              ))}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  ) : (
                    <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-slate-700 space-y-1">
                      <p className="font-semibold text-slate-900">SHAP Layer Unavailable</p>
                      <p className="text-[11px] text-slate-600">
                        {xaiResult.shap_explanation?.reason ||
                          'Exact Decision Tree split path and global feature importance remain active above.'}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Personalized Action & Phase 7 Learning Guidance */}
              {Array.isArray(xaiResult.personalized_guidance) &&
                xaiResult.personalized_guidance.length > 0 && (
                  <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/70 space-y-3">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-indigo-600" />
                      <h3 className="text-sm font-bold text-slate-900">
                        Personalized Learning Guidance (Paired with Phase 6 Gaps & Phase 7 Modules)
                      </h3>
                    </div>
                    {xaiResult.guidance_note && (
                      <p className="text-[11px] text-slate-600">{xaiResult.guidance_note}</p>
                    )}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {xaiResult.personalized_guidance.map((rec: any) => (
                        <div
                          key={rec.skill_code}
                          className="p-3.5 rounded-lg border border-slate-200 bg-white space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-bold text-slate-900">{rec.skill_name}</span>
                            <span className="font-mono text-[11px] text-slate-600 tabular-nums">
                              Current: {rec.current_proficiency ?? '—'}
                              {rec.target_proficiency !== null ? ` / Target: ${rec.target_proficiency}` : ''}
                              {rec.gap !== null ? ` (Gap ${rec.gap})` : ''}
                            </span>
                          </div>
                          {rec.learning_topics?.length > 0 && (
                            <div className="space-y-1 pt-1">
                              <span className="text-[10px] font-semibold uppercase tracking-wider text-indigo-700 block">
                                Recommended Algorithm Learning Topics
                              </span>
                              {rec.learning_topics.map((t: any) => (
                                <button
                                  key={t.topic_id}
                                  type="button"
                                  onClick={() => navigate(t.route)}
                                  className="w-full text-left px-2.5 py-1.5 rounded border border-slate-200 hover:border-indigo-300 hover:bg-indigo-50/50 flex items-center justify-between text-[11px]"
                                >
                                  <span className="font-medium text-slate-800">{t.title}</span>
                                  <span className="font-mono text-indigo-700 shrink-0 ml-2">
                                    {t.difficulty} • Open
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => navigate(rec.recommended_route)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:text-indigo-800"
                          >
                            <span>{rec.recommended_action_label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

              {/* Limitations & Educational Scope Notice */}
              <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200 text-[11px] text-amber-950 space-y-1">
                <div className="flex items-center gap-1.5 font-semibold">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-700" />
                  <span>Model Scope & Limitations</span>
                </div>
                {(xaiResult.limitations || []).map((lim: string, idx: number) => (
                  <p key={idx}>• {lim}</p>
                ))}
                <p className="pt-1 font-medium">{xaiResult.disclaimer}</p>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <p className="text-xs text-slate-600">
                Active model <span className="font-mono font-semibold">{mlReadiness.active_model_version}</span> and all 6 skill proficiencies are ready. Click &ldquo;Generate Career Prediction & XAI&rdquo; to inspect your Decision Tree decision path, leaf evidence, and feature contributions.
              </p>
              {globalImportanceChartData.length > 0 && (
                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/60">
                  <p className="text-[11px] font-semibold text-slate-700 mb-2">
                    Active Model Global Feature Importance Preview
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono text-[11px]">
                    {globalImportanceList.map((g: any) => (
                      <div key={g.feature_key} className="flex justify-between p-2 bg-white rounded border border-slate-200 tabular-nums">
                        <span className="text-slate-700 truncate">{g.skill_name}</span>
                        <strong className="text-slate-900">{g.importance_percentage}%</strong>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )
        ) : (
          <p className="mt-3 text-xs text-slate-500">Checking ML classification readiness...</p>
        )}
      </Card>

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* SECTION 2: PHASE 6 RULE-BASED CAREER SKILL-GAP ANALYSIS */}
      {loading ? (
        <Card padding="lg">
          <div className="py-10 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            <span>Loading configured career profiles...</span>
          </div>
        </Card>
      ) : (
        <>
          <div className="space-y-2">
            <div>
              <span className="text-[11px] font-mono font-semibold uppercase tracking-wider text-emerald-700">
                Section 2 — Career Skill-Gap Analysis (Rule-Based Target Comparison)
              </span>
              <h2 className="text-base font-bold text-slate-900">
                Compare Your Proficiency Against Any Approved Career Reference Profile
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {profiles.map((cp) => {
                const isSelected = cp.id === selectedCareerId;
                return (
                  <button
                    key={cp.id}
                    type="button"
                    onClick={() => setSelectedCareerId(cp.id)}
                    className={`p-4 rounded-xl border text-left transition-all ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-600'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <span className="text-[10px] font-mono font-bold uppercase text-indigo-700 block">
                      {cp.career_code}
                    </span>
                    <h4 className="text-sm font-bold text-slate-900 mt-1">{cp.career_title}</h4>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{cp.career_description}</p>
                    <span className="text-[10px] text-slate-400 block mt-2">
                      Source: {cp.data_source}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {loadingGap ? (
            <Card padding="lg">
              <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                <span>Calculating career skill gaps...</span>
              </div>
            </Card>
          ) : gapReport ? (
            <>
              <Card padding="lg">
                <CardHeader>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <CardTitle className="text-lg">
                        {gapReport.career_profile.career_title} — Skill Gap Breakdown
                      </CardTitle>
                      <CardDescription>
                        {gapReport.career_profile.career_description}
                      </CardDescription>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <span className="text-[11px] uppercase text-slate-500 block">
                        Weighted Gap Indicator
                      </span>
                      <span className="text-xl font-bold text-indigo-700">
                        {gapReport.overall_weighted_gap !== null
                          ? `${gapReport.overall_weighted_gap.toFixed(2)} pts`
                          : 'Insufficient Evidence'}
                      </span>
                    </div>
                  </div>
                </CardHeader>

                {gapReport.priority_improvement_skills.length > 0 && (
                  <div className="mt-2 p-3 rounded-lg bg-amber-50 border border-amber-200 flex flex-wrap items-center gap-2 text-xs text-amber-900">
                    <Target className="w-4 h-4 text-amber-600 shrink-0" />
                    <span className="font-semibold">Skills Most Needing Improvement:</span>
                    {gapReport.priority_improvement_skills.map((name: string) => (
                      <span
                        key={name}
                        className="px-2 py-0.5 rounded bg-white border border-amber-300 font-semibold"
                      >
                        {name}
                      </span>
                    ))}
                  </div>
                )}

                {hasAnyEvidence && (
                  <div className="h-72 w-full mt-5">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={gapChartData} margin={{ top: 10, right: 16, left: 0, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="skill" tick={{ fontSize: 11 }} />
                        <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                        <Tooltip />
                        <Legend wrapperStyle={{ fontSize: 12 }} />
                        <Bar
                          dataKey="Current"
                          name="Your Current Proficiency"
                          fill="#4f46e5"
                          radius={[4, 4, 0, 0]}
                        />
                        <Bar
                          dataKey="Target"
                          name="Configured Reference Target"
                          fill="#94a3b8"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}

                <div className="divide-y divide-slate-100 mt-5">
                  {gapReport.skills.map((s: any) => (
                    <div
                      key={s.skill_id}
                      className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div>
                        <span className="font-bold text-slate-900">{s.skill_name}</span>
                        {s.importance_tier && (
                          <span className="ml-2 text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {s.importance_tier} (wt {s.importance_weight})
                          </span>
                        )}
                        {s.evidence_rationale && (
                          <p className="text-[11px] text-slate-500 mt-0.5">{s.evidence_rationale}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums shrink-0">
                        <span>
                          Current:{' '}
                          <strong className="text-slate-900">
                            {s.current_proficiency !== null
                              ? `${s.current_proficiency.toFixed(2)}`
                              : 'Not enough data'}
                          </strong>
                        </span>
                        <span>
                          Target:{' '}
                          <strong className="text-slate-800">
                            {s.target_proficiency !== null ? `${s.target_proficiency.toFixed(2)}` : '—'}
                          </strong>
                        </span>
                        <span className="font-bold text-indigo-700">
                          Gap: {s.gap !== null ? `${s.gap.toFixed(2)}` : '—'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
                  <p>
                    <strong>Provenance:</strong> {gapReport.career_profile.data_source} (Last reviewed:{' '}
                    {new Date(gapReport.career_profile.last_reviewed_at).toLocaleDateString()}).
                  </p>
                  <p>{gapReport.disclaimer}</p>
                </div>
              </Card>

              {!hasAnyEvidence && (
                <EmptyState
                  icon={Sparkles}
                  title="Assessment Evidence Required for Personal Skill Gaps"
                  description="Career skill targets are loaded above from local SQLite storage. Complete a 48–60 question assessment to compare your scores against these targets."
                  actionLabel="Start Skill Assessment"
                  onAction={() => navigate(ROUTES.STUDENT_ASSESSMENTS)}
                />
              )}
            </>
          ) : null}
        </>
      )}
    </div>
  );
};

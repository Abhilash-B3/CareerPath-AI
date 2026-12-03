import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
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
  ResponsiveContainer,
} from 'recharts';
import {
  Cpu,
  AlertCircle,
  CheckCircle2,
  Database,
  Play,
  ShieldCheck,
  Loader2,
  RefreshCw,
  FileCheck2,
  BarChart2,
  GitBranch,
} from 'lucide-react';

export const AdminMLManagementPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  const [status, setStatus] = useState<any | null>(null);
  const [models, setModels] = useState<any[]>([]);
  const [activeVersion, setActiveVersion] = useState<string | null>(null);
  const [runs, setRuns] = useState<any[]>([]);
  const [selectedEvaluation, setSelectedEvaluation] = useState<any | null>(null);
  const [xaiDiagnostics, setXaiDiagnostics] = useState<any | null>(null);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionBanner, setActionBanner] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);

  // Dataset validation / training form state
  const [datasetIdentifier, setDatasetIdentifier] = useState('');
  const [datasetVersion, setDatasetVersion] = useState('1.0.0');
  const [sourceName, setSourceName] = useState('');
  const [sourceType, setSourceType] = useState<
    'institutional_outcomes' | 'licensed_public_dataset' | 'curated_authorized_dataset'
  >('institutional_outcomes');
  const [licensePermission, setLicensePermission] = useState('');
  const [provenanceNotes, setProvenanceNotes] = useState('');
  const [isOccupationalProxy, setIsOccupationalProxy] = useState(false);
  const [inputMode, setInputMode] = useState<'json' | 'path'>('json');
  const [recordsJson, setRecordsJson] = useState('');
  const [datasetPath, setDatasetPath] = useState('');
  const [maxDepth, setMaxDepth] = useState(5);
  const [minSamplesLeaf, setMinSamplesLeaf] = useState(2);
  const [tuneHyperparameters, setTuneHyperparameters] = useState(false);

  const [validationResult, setValidationResult] = useState<any | null>(null);

  const loadMlOverview = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const statusRes = await api.getAdminMlStatus();
      const st = statusRes.data;
      setStatus(st);

      if (st?.service_available) {
        const [modelsRes, runsRes, xaiRes] = await Promise.all([
          api.getAdminMlModels().catch(() => ({ data: { models: [], active_version: null } })),
          api.getAdminMlTrainingRuns().catch(() => ({ data: { runs: [] } })),
          st.active_model_version
            ? api.getAdminMlModelExplainability().catch(() => null)
            : Promise.resolve(null),
        ]);
        setModels(modelsRes.data?.models || []);
        setActiveVersion(modelsRes.data?.active_version || null);
        setRuns(runsRes.data?.runs || []);
        setXaiDiagnostics(xaiRes?.data || null);
      } else {
        setModels([]);
        setActiveVersion(null);
        setRuns([]);
        setXaiDiagnostics(null);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to inspect ML service status.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadMlOverview();
  }, [loadMlOverview]);

  const buildDatasetRequestPayload = (includeConfig: boolean) => {
    if (!datasetIdentifier.trim() || !sourceName.trim() || !licensePermission.trim()) {
      throw new Error(
        'Dataset identifier, authoritative source name, and license/permission documentation are required.'
      );
    }

    let parsedRecords: any[] | undefined;
    if (inputMode === 'json') {
      if (!recordsJson.trim()) {
        throw new Error('Paste a JSON array of 6-skill labeled records or switch to server file path mode.');
      }
      let parsed: any;
      try {
        parsed = JSON.parse(recordsJson);
      } catch {
        throw new Error('Dataset JSON could not be parsed. Provide a valid JSON array of record objects.');
      }
      if (!Array.isArray(parsed)) {
        throw new Error('Dataset JSON must be an array of record objects.');
      }
      parsedRecords = parsed;
    } else if (!datasetPath.trim()) {
      throw new Error('Provide an authorized CSV or JSON dataset file path accessible to the Python ML service.');
    }

    const base: Record<string, any> = {
      provenance: {
        dataset_identifier: datasetIdentifier.trim(),
        dataset_version: datasetVersion.trim() || '1.0.0',
        source_name: sourceName.trim(),
        source_type: sourceType,
        license_or_permission: licensePermission.trim(),
        provenance_notes: provenanceNotes.trim() || undefined,
        is_occupational_proxy: isOccupationalProxy,
        label_mapping: {},
      },
      records: inputMode === 'json' ? parsedRecords : undefined,
      dataset_path: inputMode === 'path' ? datasetPath.trim() : undefined,
    };

    if (includeConfig) {
      base.config = {
        max_depth: Number(maxDepth) || 5,
        min_samples_split: 4,
        min_samples_leaf: Number(minSamplesLeaf) || 2,
        class_weight: 'balanced',
        test_size: 0.2,
        cv_folds: 5,
        imputation_strategy: 'median',
        tune_hyperparameters: tuneHyperparameters,
      };
    }
    return base;
  };

  const handleValidateDataset = async () => {
    setError(null);
    setActionBanner(null);
    try {
      const payload = buildDatasetRequestPayload(false);
      setActionLoading('validate');
      const res = await api.validateAdminMlDataset(payload);
      setValidationResult(res.data);
      setActionBanner({
        type: res.data?.status === 'READY' ? 'success' : 'warning',
        text: `Dataset validation finished with status: ${res.data?.status} (${res.data?.valid_records ?? 0} valid records).`,
      });
    } catch (err: any) {
      setError(err.message || 'Dataset validation failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleTrainModel = async () => {
    setError(null);
    setActionBanner(null);
    try {
      const payload = buildDatasetRequestPayload(true);
      setActionLoading('train');
      const res = await api.trainAdminMlModel(payload);
      const run = res.data;
      setValidationResult(run?.validation || null);
      if (run?.evaluation) {
        setSelectedEvaluation({
          model_version: run.model_version,
          readiness_status: run.readiness_status,
          is_active: run.is_active,
          evaluation: run.evaluation,
        });
      }
      setActionBanner({
        type: run?.status === 'completed' ? 'success' : 'warning',
        text: run?.message || `Training run ${run?.run_id} finished with status ${run?.status}.`,
      });
      await loadMlOverview();
    } catch (err: any) {
      setError(err.message || 'Training execution failed.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleInspectEvaluation = async (version: string) => {
    setError(null);
    setActionLoading(`eval_${version}`);
    try {
      const res = await api.getAdminMlModelEvaluation(version);
      setSelectedEvaluation(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load model evaluation details.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleInspectExplainability = async (version: string) => {
    setError(null);
    setActionLoading(`xai_${version}`);
    try {
      const res = await api.getAdminMlModelExplainability(version);
      setXaiDiagnostics(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load model explainability report.');
    } finally {
      setActionLoading(null);
    }
  };

  const handleActivateModel = async (version: string) => {
    setError(null);
    setActionBanner(null);
    setActionLoading(`activate_${version}`);
    try {
      await api.activateAdminMlModel(version, 'Activated via Institutional ML Console');
      setActionBanner({
        type: 'success',
        text: `Model version ${version} is now active for student career predictions.`,
      });
      await loadMlOverview();
    } catch (err: any) {
      setError(err.message || 'Failed to activate model version.');
    } finally {
      setActionLoading(null);
    }
  };

  const isServiceUp = Boolean(status?.service_available);
  const isModelReady = status?.model_readiness === 'MODEL_READY';

  return (
    <div className="space-y-6">
      <PageHeader
        title="ML Model Management & Decision Tree Registry"
        description="Operate the Python FastAPI Decision Tree service, validate authorized 6-skill training datasets, inspect evaluation metrics, and manage active model versions."
        breadcrumbs={[
          { label: 'Admin Console', href: ROUTES.ADMIN_DASHBOARD },
          { label: 'ML Model Management' },
        ]}
        action={
          <button
            type="button"
            onClick={loadMlOverview}
            disabled={loading}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Status</span>
          </button>
        }
      />

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {actionBanner && (
        <div
          className={`p-3.5 rounded-xl border flex items-start gap-2.5 text-xs ${
            actionBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {actionBanner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          )}
          <span>{actionBanner.text}</span>
        </div>
      )}

      {/* Service & Model Readiness KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="md">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Python ML Service
          </p>
          <p className="mt-1.5 text-lg font-bold text-slate-900 tabular-nums">
            {loading ? 'Checking...' : isServiceUp ? 'Operational' : 'Offline / Unconfigured'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {status?.configured
              ? 'Server-to-server bearer auth configured'
              : 'Configure backend ML service URL & token'}
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Prediction Readiness
          </p>
          <p
            className={`mt-1.5 text-lg font-bold font-mono tabular-nums ${
              isModelReady ? 'text-emerald-700' : 'text-amber-700'
            }`}
          >
            {loading ? '...' : status?.model_readiness || 'MODEL_NOT_READY'}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 truncate">
            {activeVersion ? `Active: ${activeVersion}` : 'No validated active model'}
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Registered Models
          </p>
          <p className="mt-1.5 text-lg font-bold text-slate-900 tabular-nums">
            {loading ? '...' : status?.total_registered_models ?? models.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Schema: {status?.feature_schema_version || 'v1.0.0'} (6 skills)
          </p>
        </Card>

        <Card padding="md">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Training Runs Logged
          </p>
          <p className="mt-1.5 text-lg font-bold text-slate-900 tabular-nums">
            {loading ? '...' : status?.total_training_runs ?? runs.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Dataset state: {status?.training_data_status || 'NOT_CONFIGURED'}
          </p>
        </Card>
      </div>

      {/* Honest Readiness Banner */}
      {!loading && !isModelReady && (
        <div className="p-4 rounded-xl bg-slate-900 text-slate-100 border border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
            <Cpu className="w-4 h-4" />
            <span>Model Readiness Notice — {status?.model_readiness || 'MODEL_NOT_READY'}</span>
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">{status?.message}</p>
          {Array.isArray(status?.required_for_training) && status.required_for_training.length > 0 && (
            <ul className="text-xs text-slate-400 list-disc pl-5 space-y-1">
              {status.required_for_training.map((req: string, idx: number) => (
                <li key={idx}>{req}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {/* Dataset Validation & Decision Tree Training Panel */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Database className="w-4 h-4 text-indigo-600" />
            <span>Authorized Dataset Validation & Decision Tree Training</span>
          </CardTitle>
          <CardDescription>
            Supply documented 6-skill records (0–100 scale) mapped to CareerPath AI career codes. Synthetic or fabricated records are never auto-generated.
          </CardDescription>
        </CardHeader>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Dataset Identifier *
            </label>
            <input
              type="text"
              value={datasetIdentifier}
              onChange={(e) => setDatasetIdentifier(e.target.value)}
              placeholder="e.g., cs-cohort-2025-outcomes"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Dataset Version *
            </label>
            <input
              type="text"
              value={datasetVersion}
              onChange={(e) => setDatasetVersion(e.target.value)}
              placeholder="1.0.0"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Source Classification *
            </label>
            <select
              value={sourceType}
              onChange={(e) => setSourceType(e.target.value as any)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="institutional_outcomes">Institutional Alumni/Student Outcomes</option>
              <option value="licensed_public_dataset">Licensed Public Dataset</option>
              <option value="curated_authorized_dataset">Curated Authorized Dataset</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Authoritative Source Name *
            </label>
            <input
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="e.g., University Placement Office Dataset"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              License / Permission *
            </label>
            <input
              type="text"
              value={licensePermission}
              onChange={(e) => setLicensePermission(e.target.value)}
              placeholder="e.g., Institutional Research IRB-2026 / CC-BY-4.0"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Provenance Notes
            </label>
            <input
              type="text"
              value={provenanceNotes}
              onChange={(e) => setProvenanceNotes(e.target.value)}
              placeholder="Cohort collection period, label mapping notes"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-6 text-xs text-slate-700">
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isOccupationalProxy}
              onChange={(e) => setIsOccupationalProxy(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Occupational benchmark proxy (document limitation in reports)</span>
          </label>
          <label className="inline-flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={tuneHyperparameters}
              onChange={(e) => setTuneHyperparameters(e.target.checked)}
              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Run training-split GridSearchCV hyperparameter tuning</span>
          </label>
          <div className="flex items-center gap-2">
            <span className="font-semibold">max_depth:</span>
            <input
              type="number"
              min={1}
              max={30}
              value={maxDepth}
              onChange={(e) => setMaxDepth(Number(e.target.value))}
              className="w-16 px-2 py-1 rounded border border-slate-300 font-mono text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold">min_samples_leaf:</span>
            <input
              type="number"
              min={1}
              max={100}
              value={minSamplesLeaf}
              onChange={(e) => setMinSamplesLeaf(Number(e.target.value))}
              className="w-16 px-2 py-1 rounded border border-slate-300 font-mono text-xs"
            />
          </div>
        </div>

        {/* Input Mode Selector */}
        <div className="mt-4 pt-4 border-t border-slate-100 space-y-3">
          <div className="flex items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setInputMode('json')}
              className={`px-3 py-1.5 rounded-lg font-semibold border ${
                inputMode === 'json'
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              Paste JSON Records
            </button>
            <button
              type="button"
              onClick={() => setInputMode('path')}
              className={`px-3 py-1.5 rounded-lg font-semibold border ${
                inputMode === 'path'
                  ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                  : 'bg-white border-slate-200 text-slate-600'
              }`}
            >
              Server CSV/JSON File Path
            </button>
          </div>

          {inputMode === 'json' ? (
            <textarea
              rows={5}
              value={recordsJson}
              onChange={(e) => setRecordsJson(e.target.value)}
              placeholder='[{"python_score": 84, "oops_score": 78, "data_structures_score": 75, "algorithms_score": 72, "sql_score": 88, "web_development_score": 60, "career_label": "CAREER_BACKEND"}, ...]'
              className="w-full p-3 rounded-lg border border-slate-300 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          ) : (
            <input
              type="text"
              value={datasetPath}
              onChange={(e) => setDatasetPath(e.target.value)}
              placeholder="/path/to/authorized_career_dataset.csv"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 font-mono text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          )}

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleValidateDataset}
              disabled={!isServiceUp || actionLoading !== null}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {actionLoading === 'validate' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FileCheck2 className="w-3.5 h-3.5" />
              )}
              <span>Validate Dataset Only</span>
            </button>
            <button
              type="button"
              onClick={handleTrainModel}
              disabled={!isServiceUp || actionLoading !== null}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
            >
              {actionLoading === 'train' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>Train & Evaluate Candidate Model</span>
            </button>
          </div>
        </div>

        {/* Validation Result Summary */}
        {validationResult && (
          <div className="mt-5 p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-slate-900">
                Validation Summary: <span className="font-mono">{validationResult.status}</span>
              </span>
              <span className="font-mono text-slate-600 tabular-nums">
                Valid: {validationResult.valid_records} / Total: {validationResult.total_records} |
                Duplicates Removed: {validationResult.duplicate_records}
              </span>
            </div>

            {validationResult.errors?.length > 0 && (
              <div className="text-rose-700 space-y-1">
                {validationResult.errors.map((e: string, idx: number) => (
                  <p key={idx}>• {e}</p>
                ))}
              </div>
            )}
            {validationResult.warnings?.length > 0 && (
              <div className="text-amber-800 space-y-1">
                {validationResult.warnings.map((w: string, idx: number) => (
                  <p key={idx}>• {w}</p>
                ))}
              </div>
            )}
            {validationResult.class_distribution &&
              Object.keys(validationResult.class_distribution).length > 0 && (
                <div className="flex flex-wrap gap-3 font-mono text-[11px] text-slate-700">
                  {Object.entries(validationResult.class_distribution).map(([lbl, cnt]: any) => (
                    <span key={lbl} className="px-2 py-1 rounded bg-white border border-slate-200">
                      {lbl}: {cnt}
                    </span>
                  ))}
                </div>
              )}
          </div>
        )}
      </Card>

      {/* Model Registry Table */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="w-4 h-4 text-indigo-600" />
            <span>Versioned Decision Tree Registry</span>
          </CardTitle>
          <CardDescription>
            Candidate models must pass baseline comparison and non-synthetic validation before an administrator can promote them to active status.
          </CardDescription>
        </CardHeader>

        {models.length === 0 ? (
          <p className="text-xs text-slate-500 mt-3">
            No Decision Tree model versions have been registered yet.
          </p>
        ) : (
          <div className="overflow-x-auto mt-3">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 uppercase text-[11px]">
                  <th className="py-2 pr-4 font-semibold">Version</th>
                  <th className="py-2 pr-4 font-semibold">Readiness</th>
                  <th className="py-2 pr-4 font-semibold">Dataset</th>
                  <th className="py-2 pr-4 font-semibold tabular-nums">Test Acc</th>
                  <th className="py-2 pr-4 font-semibold tabular-nums">Macro F1</th>
                  <th className="py-2 pr-4 font-semibold tabular-nums">Baseline Acc</th>
                  <th className="py-2 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {models.map((m) => (
                  <tr key={m.model_version} className="hover:bg-slate-50/70">
                    <td className="py-2.5 pr-4 font-mono font-semibold text-slate-900">
                      {m.model_version}
                      {m.is_active && (
                        <span className="ml-2 text-[10px] font-bold uppercase text-emerald-700 border border-emerald-300 bg-emerald-50 px-1.5 py-0.5 rounded">
                          Active
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-4 font-mono">{m.readiness_status}</td>
                    <td className="py-2.5 pr-4 text-slate-600">
                      {m.dataset_identifier}@{m.dataset_version}
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums">
                      {(Number(m.evaluation?.accuracy || 0) * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums">
                      {Number(m.evaluation?.macro_f1 || 0).toFixed(3)}
                    </td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-500">
                      {(Number(m.evaluation?.baseline_accuracy || 0) * 100).toFixed(1)}%
                    </td>
                    <td className="py-2.5 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => handleInspectEvaluation(m.model_version)}
                        className="px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 font-medium"
                      >
                        Inspect Evaluation
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInspectExplainability(m.model_version)}
                        className="px-2.5 py-1 rounded border border-slate-200 text-indigo-700 hover:bg-indigo-50 font-medium"
                      >
                        Inspect XAI
                      </button>
                      {!m.is_active &&
                        m.readiness_status === 'validated' &&
                        !m.is_synthetic_fixture && (
                          <button
                            type="button"
                            disabled={actionLoading === `activate_${m.model_version}`}
                            onClick={() => handleActivateModel(m.model_version)}
                            className="px-2.5 py-1 rounded bg-indigo-600 text-white hover:bg-indigo-700 font-medium disabled:opacity-50"
                          >
                            {actionLoading === `activate_${m.model_version}` ? 'Activating...' : 'Activate'}
                          </button>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Selected Model Evaluation Details & Confusion Matrix */}
      {selectedEvaluation?.evaluation && (
        <Card padding="lg">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <BarChart2 className="w-4 h-4 text-indigo-600" />
              <span>Evaluation Report: {selectedEvaluation.model_version}</span>
            </CardTitle>
            <CardDescription>
              Split Strategy: {selectedEvaluation.evaluation.split_strategy} (Train:{' '}
              {selectedEvaluation.evaluation.sample_count_train}, Test:{' '}
              {selectedEvaluation.evaluation.sample_count_test})
            </CardDescription>
          </CardHeader>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4 text-xs">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block">Accuracy</span>
              <strong className="text-sm font-mono tabular-nums text-slate-900">
                {(selectedEvaluation.evaluation.accuracy * 100).toFixed(2)}%
              </strong>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block">Macro F1</span>
              <strong className="text-sm font-mono tabular-nums text-slate-900">
                {selectedEvaluation.evaluation.macro_f1.toFixed(4)}
              </strong>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block">Balanced Accuracy</span>
              <strong className="text-sm font-mono tabular-nums text-slate-900">
                {(selectedEvaluation.evaluation.balanced_accuracy * 100).toFixed(2)}%
              </strong>
            </div>
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-slate-500 block">Dummy Baseline Acc</span>
              <strong className="text-sm font-mono tabular-nums text-slate-700">
                {(selectedEvaluation.evaluation.baseline_accuracy * 100).toFixed(2)}%
              </strong>
            </div>
          </div>

          {selectedEvaluation.evaluation.confusion_matrix?.labels?.length > 0 && (
            <div className="mt-5 overflow-x-auto">
              <p className="text-xs font-semibold text-slate-800 mb-2">
                Confusion Matrix (Rows = Actual, Columns = Predicted)
              </p>
              <table className="text-xs font-mono border border-slate-200">
                <thead>
                  <tr className="bg-slate-50">
                    <th className="p-2 border border-slate-200 text-left">Actual \ Pred</th>
                    {selectedEvaluation.evaluation.confusion_matrix.labels.map((lbl: string) => (
                      <th key={lbl} className="p-2 border border-slate-200">
                        {lbl}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {selectedEvaluation.evaluation.confusion_matrix.matrix.map(
                    (row: number[], rIdx: number) => (
                      <tr key={rIdx}>
                        <td className="p-2 border border-slate-200 font-semibold bg-slate-50">
                          {selectedEvaluation.evaluation.confusion_matrix.labels[rIdx]}
                        </td>
                        {row.map((cell, cIdx) => (
                          <td key={cIdx} className="p-2 border border-slate-200 text-center tabular-nums">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          )}

          {selectedEvaluation.evaluation.evaluation_limitations?.length > 0 && (
            <div className="mt-4 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-1">
              <p className="font-semibold">Documented Limitations:</p>
              {selectedEvaluation.evaluation.evaluation_limitations.map((lim: string, i: number) => (
                <p key={i}>• {lim}</p>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Phase 9: Explainable AI (XAI) Model Transparency & Feature Importance */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <GitBranch className="w-4 h-4 text-indigo-600" />
            <span>Explainable AI (XAI) Model Diagnostics</span>
          </CardTitle>
          <CardDescription>
            Inspect Decision Tree feature importance across all 6 approved skills, SHAP compatibility, career label mappings, and structural complexity without exposing student PII.
          </CardDescription>
        </CardHeader>

        {!xaiDiagnostics || xaiDiagnostics.status === 'MODEL_NOT_READY' ? (
          <p className="mt-3 text-xs text-slate-500">
            Explainable AI diagnostics will appear once a Decision Tree model version is trained or selected via &ldquo;Inspect XAI&rdquo; above.
          </p>
        ) : (
          <div className="mt-4 space-y-5 text-xs">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block font-sans">Model Version</span>
                <strong className="text-slate-900">{xaiDiagnostics.model_version}</strong>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block font-sans">Tree Structure</span>
                <strong className="text-slate-900">
                  Depth {xaiDiagnostics.tree_depth} / {xaiDiagnostics.tree_leaf_count} leaves
                </strong>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block font-sans">SHAP Compatibility</span>
                <strong className={xaiDiagnostics.shap_available ? 'text-emerald-700' : 'text-amber-700'}>
                  {xaiDiagnostics.shap_available ? 'Available' : 'Unavailable'}
                </strong>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <span className="text-slate-500 block font-sans">XAI Methods</span>
                <strong className="text-slate-900">
                  {xaiDiagnostics.supported_xai_methods?.length ?? 3} active
                </strong>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {/* Global Feature Importance BarChart */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                <p className="font-semibold text-slate-900">
                  Global Gini Feature Importance (All 6 Approved Skills)
                </p>
                {xaiDiagnostics.global_feature_importance?.length > 0 && (
                  <div className="h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart
                        data={xaiDiagnostics.global_feature_importance.map((g: any) => ({
                          skill: g.skill_name,
                          pct: g.importance_percentage,
                        }))}
                        layout="vertical"
                        margin={{ top: 5, right: 20, left: 20, bottom: 5 }}
                      >
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis type="number" domain={[0, 100]} unit="%" tick={{ fontSize: 11 }} />
                        <YAxis type="category" dataKey="skill" width={115} tick={{ fontSize: 11 }} />
                        <Tooltip formatter={(v: any) => [`${Number(v).toFixed(2)}%`, 'Importance']} />
                        <Bar dataKey="pct" fill="#4f46e5" radius={[0, 4, 4, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* Career Label Mapping Audit + SHAP Status */}
              <div className="p-4 rounded-xl border border-slate-200 bg-white space-y-3">
                <p className="font-semibold text-slate-900">
                  Target Career Label Mapping Audit (Model vs SQLite career_profiles)
                </p>
                <div className="divide-y divide-slate-100">
                  {(xaiDiagnostics.career_label_mapping_audit || []).map((row: any) => (
                    <div
                      key={row.career_code}
                      className="py-1.5 flex items-center justify-between gap-2 font-mono text-[11px]"
                    >
                      <span className="text-slate-800">{row.career_code}</span>
                      <span className={row.mapped ? 'text-emerald-700' : 'text-amber-700'}>
                        {row.mapped ? `Mapped -> ${row.career_title}` : 'Unmapped in career_profiles'}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-slate-100 text-[11px] text-slate-600 space-y-1">
                  <p>
                    <strong>SHAP Status:</strong> {xaiDiagnostics.shap_status_reason}
                  </p>
                  <p>
                    <strong>Methods:</strong> {(xaiDiagnostics.supported_xai_methods || []).join(', ')}
                  </p>
                </div>
              </div>
            </div>

            {xaiDiagnostics.limitations?.length > 0 && (
              <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 space-y-1">
                <p className="font-semibold">Model Explainability Limitations:</p>
                {xaiDiagnostics.limitations.map((lim: string, idx: number) => (
                  <p key={idx}>• {lim}</p>
                ))}
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Training Runs Audit History */}
      <Card padding="lg">
        <CardHeader>
          <CardTitle className="text-base">Recent ML Training Runs</CardTitle>
          <CardDescription>
            Includes rejected insufficient-data checks and completed candidate runs.
          </CardDescription>
        </CardHeader>
        {runs.length === 0 ? (
          <p className="text-xs text-slate-500 mt-3">No training runs recorded yet.</p>
        ) : (
          <div className="divide-y divide-slate-100 mt-3 text-xs">
            {runs.slice(0, 10).map((run) => (
              <div key={run.run_id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-semibold text-slate-900">{run.run_id}</span>
                  <span className="ml-2 font-mono text-[11px] text-indigo-700">{run.status}</span>
                  <p className="text-slate-600 mt-0.5">{run.message}</p>
                </div>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                  {new Date(run.started_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
};

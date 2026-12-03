import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { Select } from '../../components/ui/Select';
import { Button } from '../../components/ui/Button';
import { ROUTES } from '../../constants/routes';
import { api } from '../../services/api';
import {
  Database,
  Cpu,
  Bot,
  CheckCircle2,
  Save,
  HardDriveDownload,
  RotateCcw,
  ShieldCheck,
  AlertCircle,
  RefreshCw,
  FileArchive,
  Clock,
} from 'lucide-react';

interface BackupEntry {
  filename: string;
  filePath: string;
  sizeBytes: number;
  createdAt: string;
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const AdminSettingsPage: React.FC = () => {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [creatingBackup, setCreatingBackup] = useState(false);
  const [restoringFile, setRestoringFile] = useState<string | null>(null);
  const [confirmRestoreTarget, setConfirmRestoreTarget] = useState<string | null>(null);

  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [dbStatus, setDbStatus] = useState<any | null>(null);
  const [backups, setBackups] = useState<BackupEntry[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [envSummary, setEnvSummary] = useState<any | null>(null);

  const [formSettings, setFormSettings] = useState({
    default_assessment_duration_minutes: '60',
    default_passing_percentage: '60',
    question_cooldown_days: '14',
    recent_attempts_exclusion_count: '2',
    ml_service_url: 'http://127.0.0.1:8001',
    ml_explanation_default_mode: 'shap_with_tree_path',
    gemini_model: 'gemini-4-hydrogen',
  });

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [settingsRes, statusRes, backupsRes, auditRes] = await Promise.all([
        api.getAdminSystemSettings(),
        api.getAdminDatabaseStatus(),
        api.getAdminDatabaseBackups(),
        api.getAdminAuditLogs(20),
      ]);

      if (settingsRes?.success && settingsRes.data) {
        const s = settingsRes.data.settings || {};
        setEnvSummary(settingsRes.data.environmentSummary || null);
        setFormSettings({
          default_assessment_duration_minutes: s.default_assessment_duration_minutes || '60',
          default_passing_percentage: s.default_passing_percentage || '60',
          question_cooldown_days: s.question_cooldown_days || '14',
          recent_attempts_exclusion_count: s.recent_attempts_exclusion_count || '2',
          ml_service_url: s.ml_service_url || '',
          ml_explanation_default_mode: s.ml_explanation_default_mode || 'shap_with_tree_path',
          gemini_model: s.gemini_model || 'gemini-4-hydrogen',
        });
      }
      if (statusRes?.success) setDbStatus(statusRes.data);
      if (backupsRes?.success) setBackups(backupsRes.data || []);
      if (auditRes?.success) setAuditLogs(auditRes.data || []);
    } catch (err: any) {
      setError(err.message || 'Failed to load system settings and SQLite diagnostics.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await api.updateAdminSystemSettings({
        ...formSettings,
        platform_mode: 'local_sqlite',
      });
      if (res?.success) {
        setEnvSummary(res.data?.environmentSummary || envSummary);
        setSavedNotice('Platform settings saved to local SQLite system_settings table.');
        setTimeout(() => setSavedNotice(null), 4000);
        const auditRes = await api.getAdminAuditLogs(20).catch(() => null);
        if (auditRes?.success) setAuditLogs(auditRes.data || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to update platform settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateBackup = async () => {
    setCreatingBackup(true);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await api.createAdminDatabaseBackup('admin-ui-snapshot');
      if (res?.success) {
        setSavedNotice(`Backup snapshot created: ${res.data?.filename}`);
        await loadAll();
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create SQLite backup snapshot.');
    } finally {
      setCreatingBackup(false);
    }
  };

  const handleConfirmRestore = async () => {
    if (!confirmRestoreTarget) return;
    setRestoringFile(confirmRestoreTarget);
    setError(null);
    setSavedNotice(null);
    try {
      const res = await api.restoreAdminDatabaseBackup(confirmRestoreTarget);
      if (res?.success) {
        setSavedNotice(res.message || `Restored database from ${confirmRestoreTarget}.`);
        setConfirmRestoreTarget(null);
        await loadAll();
      }
    } catch (err: any) {
      setError(err.message || 'Database restore failed.');
    } finally {
      setRestoringFile(null);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl">
      <PageHeader
        title="System Settings & Local SQLite Management"
        description="Manage non-secret assessment defaults, Python ML service routing, local SQLite storage health, and WAL-safe backups."
        breadcrumbs={[
          { label: 'Administration', href: ROUTES.ADMIN_DASHBOARD },
          { label: 'System Settings' },
        ]}
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={loadAll}
            isLoading={loading}
            leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
          >
            Refresh Diagnostics
          </Button>
        }
      />

      {savedNotice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center gap-2.5 text-xs text-emerald-800">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{savedNotice}</span>
        </div>
      )}

      {error && (
        <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* Local SQLite Database Status & Backup Management */}
      <Card padding="lg">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
                <Database className="w-4 h-4" />
                <span>Local SQLite Database Engine</span>
              </div>
              <CardTitle className="text-base mt-1">Storage Health, WAL Status & Snapshots</CardTitle>
              <CardDescription>
                Self-contained relational SQLite file on disk with automatic WAL journaling and integrity verification.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              isLoading={creatingBackup}
              onClick={handleCreateBackup}
              leftIcon={<HardDriveDownload className="w-4 h-4" />}
            >
              Create Backup Snapshot
            </Button>
          </div>
        </CardHeader>

        {dbStatus ? (
          <div className="space-y-5 pt-2">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Status & Integrity</div>
                <div className="font-bold text-emerald-700 mt-0.5 uppercase">
                  {dbStatus.status} ({dbStatus.integrityCheck})
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Database File Size</div>
                <div className="font-bold text-slate-900 mt-0.5">{formatBytes(dbStatus.fileSizeBytes)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Journal & Foreign Keys</div>
                <div className="font-bold text-slate-900 mt-0.5 uppercase">
                  {dbStatus.journalMode} · FK {dbStatus.foreignKeysEnabled ? 'ON' : 'OFF'}
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-slate-500">Tables / Migrations</div>
                <div className="font-bold text-slate-900 mt-0.5">
                  {dbStatus.tablesCount} tables · {dbStatus.migrationCount} applied
                </div>
              </div>
            </div>

            <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600 space-y-1">
              <div>
                <span className="font-semibold text-slate-800">Active DB Path:</span>{' '}
                <code className="font-mono text-slate-900 break-all">{dbStatus.filePath}</code>
              </div>
              <div>
                <span className="font-semibold text-slate-800">Backup Directory:</span>{' '}
                <code className="font-mono text-slate-900 break-all">{dbStatus.backupDir}</code>
              </div>
            </div>

            {/* Backup History Table */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 mb-2 flex items-center gap-1.5">
                <FileArchive className="w-3.5 h-3.5 text-indigo-600" />
                <span>Available Backup Snapshots ({backups.length})</span>
              </h4>
              {backups.length === 0 ? (
                <p className="text-xs text-slate-500 p-3 rounded-lg border border-dashed border-slate-200">
                  No local backup snapshots saved yet. Click &ldquo;Create Backup Snapshot&rdquo; to generate an online WAL-safe snapshot.
                </p>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-lg">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                      <tr>
                        <th className="py-2 px-3 font-semibold">Snapshot Filename</th>
                        <th className="py-2 px-3 font-semibold">Size</th>
                        <th className="py-2 px-3 font-semibold">Created</th>
                        <th className="py-2 px-3 font-semibold text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {backups.slice(0, 10).map((b) => (
                        <tr key={b.filename} className="hover:bg-slate-50">
                          <td className="py-2 px-3 font-mono text-slate-800">{b.filename}</td>
                          <td className="py-2 px-3 text-slate-600">{formatBytes(b.sizeBytes)}</td>
                          <td className="py-2 px-3 text-slate-600">
                            {new Date(b.createdAt).toLocaleString()}
                          </td>
                          <td className="py-2 px-3 text-right">
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => setConfirmRestoreTarget(b.filename)}
                              leftIcon={<RotateCcw className="w-3 h-3" />}
                            >
                              Restore
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {confirmRestoreTarget && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-3">
                <div className="text-xs text-amber-900">
                  <p className="font-bold">Confirm Local Database Restore</p>
                  <p className="mt-1">
                    Restoring <code className="font-mono font-semibold">{confirmRestoreTarget}</code> will automatically create a pre-restore safety backup first, verify schema &amp; integrity, and replace the active database file.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    isLoading={restoringFile === confirmRestoreTarget}
                    onClick={handleConfirmRestore}
                  >
                    Yes, Validate &amp; Restore
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmRestoreTarget(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-500">Loading database status...</p>
        )}
      </Card>

      {/* Non-Secret Platform Settings Form */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        <Card padding="lg">
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
              <ShieldCheck className="w-4 h-4" />
              <span>Assessment Engine Defaults</span>
            </div>
            <CardTitle className="text-base mt-1">Exam Timing, Passing &amp; Anti-Repeat Rules</CardTitle>
            <CardDescription>
              Non-secret defaults persisted in SQLite and applied to new diagnostic assessments and delivery selection.
            </CardDescription>
          </CardHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <Input
              label="Default Duration (Minutes)"
              type="number"
              min={30}
              max={180}
              value={formSettings.default_assessment_duration_minutes}
              onChange={(e) =>
                setFormSettings({ ...formSettings, default_assessment_duration_minutes: e.target.value })
              }
              helperText="Allowed range: 30 to 180 minutes."
            />
            <Input
              label="Default Passing Percentage (%)"
              type="number"
              min={1}
              max={100}
              value={formSettings.default_passing_percentage}
              onChange={(e) =>
                setFormSettings({ ...formSettings, default_passing_percentage: e.target.value })
              }
              helperText="Allowed range: 1% to 100%."
            />
            <Input
              label="Question Repeat Cooldown (Days)"
              type="number"
              min={1}
              max={365}
              value={formSettings.question_cooldown_days}
              onChange={(e) =>
                setFormSettings({ ...formSettings, question_cooldown_days: e.target.value })
              }
              helperText="Prioritize unseen questions outside this cooldown window."
            />
            <Input
              label="Recent Attempts Exclusion Count"
              type="number"
              min={0}
              max={20}
              value={formSettings.recent_attempts_exclusion_count}
              onChange={(e) =>
                setFormSettings({ ...formSettings, recent_attempts_exclusion_count: e.target.value })
              }
              helperText="Exclude questions used in the student's last N attempts when possible."
            />
          </div>
        </Card>

        <Card padding="lg">
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
              <Cpu className="w-4 h-4" />
              <span>Python ML Microservice &amp; Explainable AI</span>
            </div>
            <CardTitle className="text-base mt-1">FastAPI Service Endpoint &amp; XAI Mode</CardTitle>
            <CardDescription>
              Server-to-server localhost URL and default explanation verbosity.
            </CardDescription>
          </CardHeader>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <Input
              label="Python ML Service URL Override"
              value={formSettings.ml_service_url}
              onChange={(e) => setFormSettings({ ...formSettings, ml_service_url: e.target.value })}
              placeholder="http://127.0.0.1:8001"
              helperText="Leave blank to use server ML_SERVICE_URL environment variable."
            />
            <Select
              label="Default XAI Explanation Mode"
              value={formSettings.ml_explanation_default_mode}
              onChange={(e) =>
                setFormSettings({ ...formSettings, ml_explanation_default_mode: e.target.value })
              }
              options={[
                { value: 'shap_with_tree_path', label: 'SHAP + Decision Tree Split Path' },
                { value: 'tree_path_only', label: 'Decision Tree Split Path Only' },
              ]}
            />
          </div>
        </Card>

        <Card padding="lg">
          <CardHeader>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
              <Bot className="w-4 h-4" />
              <span>Server-Side Gemini Model &amp; Secret Isolation</span>
            </div>
            <CardTitle className="text-base mt-1">AI Model Selection &amp; Environment Flags</CardTitle>
            <CardDescription>
              API keys, ML tokens, and session secrets remain strictly in server environment variables and cannot be stored in the UI or database.
            </CardDescription>
          </CardHeader>

          <div className="space-y-4 pt-2">
            <Input
              label="Gemini Model Alias (Optional AI Features)"
              value={formSettings.gemini_model}
              onChange={(e) => setFormSettings({ ...formSettings, gemini_model: e.target.value })}
              helperText="Used only when a server-side Gemini API key is configured in .env; core workflows run 100% offline without Gemini."
            />

            {envSummary && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">ML Service Token</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {envSummary.mlTokenConfigured ? 'Configured in Server Env' : 'Not Set'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Gemini API Key</div>
                  <div className="font-bold text-slate-900 mt-0.5">
                    {envSummary.geminiApiKeyConfigured ? 'Configured (Optional Enabled)' : 'Offline Mode (Not Set)'}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-slate-500">Session Cookie TTL</div>
                  <div className="font-bold text-slate-900 mt-0.5">{envSummary.sessionTtlHours} hours</div>
                </div>
              </div>
            )}
          </div>
        </Card>

        <div className="flex items-center justify-end pt-1">
          <Button type="submit" variant="primary" size="md" isLoading={saving} leftIcon={<Save className="w-4 h-4" />}>
            Save Platform Settings
          </Button>
        </div>
      </form>

      {/* Recent Audit Log Table */}
      <Card padding="lg">
        <CardHeader>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
            <Clock className="w-4 h-4" />
            <span>Security &amp; Administration Audit Log</span>
          </div>
          <CardTitle className="text-base mt-1">Recent Local Authentication &amp; System Events</CardTitle>
        </CardHeader>

        {auditLogs.length === 0 ? (
          <p className="text-xs text-slate-500">No audit events recorded yet.</p>
        ) : (
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-2 px-3 font-semibold">Timestamp</th>
                  <th className="py-2 px-3 font-semibold">Action</th>
                  <th className="py-2 px-3 font-semibold">Actor</th>
                  <th className="py-2 px-3 font-semibold">Target</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50">
                    <td className="py-2 px-3 text-slate-500 whitespace-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-2 px-3 font-mono text-indigo-700">{log.action}</td>
                    <td className="py-2 px-3 text-slate-700">
                      {log.actor_email || log.actor_user_id || 'anonymous'}
                    </td>
                    <td className="py-2 px-3 text-slate-600 font-mono">
                      {log.entity_type}
                      {log.entity_id ? `:${log.entity_id.slice(0, 12)}` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
};

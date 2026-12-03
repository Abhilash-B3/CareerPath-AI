import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable, Column } from '../../components/ui/DataTable';
import { Modal } from '../../components/ui/Modal';
import { AssessmentResultSummary, GradedAttemptResult } from '../../components/assessment/AssessmentResultSummary';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { History, Loader2, Eye, PlayCircle, AlertCircle } from 'lucide-react';

interface AttemptHistoryRow {
  attempt_id: string;
  assessment_id: string;
  assessment_name: string;
  attempt_type: string;
  status: string;
  duration_minutes: number;
  started_at: string;
  submitted_at: string | null;
  total_questions: number;
  attempted_questions: number;
  obtained_marks: number;
  total_marks: number;
  percentage: number | null;
  is_passed: boolean | null;
}

export const StudentAssessmentHistoryPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [records, setRecords] = useState<AttemptHistoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedReport, setSelectedReport] = useState<GradedAttemptResult | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  const loadHistory = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getStudentAssessmentHistory();
      if (res.success) {
        setRecords(res.data || []);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load assessment history.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  const handleOpenReport = async (row: AttemptHistoryRow) => {
    if (row.status === 'in_progress') {
      navigate(ROUTES.STUDENT_ASSESSMENTS);
      return;
    }
    setLoadingReport(true);
    setError(null);
    try {
      const res = await api.getAttemptResult(row.attempt_id, true);
      if (res.success && res.data) {
        setSelectedReport(res.data);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load detailed attempt report.');
    } finally {
      setLoadingReport(false);
    }
  };

  const columns: Column<AttemptHistoryRow>[] = [
    {
      header: 'Assessment',
      accessor: (row) => (
        <div>
          <span className="font-semibold text-slate-900 block">{row.assessment_name}</span>
          <span className="text-[11px] font-mono text-slate-500 uppercase">
            {row.attempt_type} assessment
          </span>
        </div>
      ),
    },
    {
      header: 'Started At',
      accessor: (row) => (
        <span className="text-xs text-slate-600 font-mono">
          {new Date(row.started_at).toLocaleString()}
        </span>
      ),
    },
    {
      header: 'Questions',
      accessor: (row) => (
        <span className="font-mono text-xs">
          {row.attempted_questions} / {row.total_questions}
        </span>
      ),
      isNumeric: true,
    },
    {
      header: 'Status',
      accessor: (row) => {
        const badges: Record<string, string> = {
          submitted: 'bg-emerald-50 text-emerald-700 border-emerald-200',
          expired: 'bg-amber-50 text-amber-700 border-amber-200',
          in_progress: 'bg-indigo-50 text-indigo-700 border-indigo-200',
          cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
        };
        return (
          <span
            className={`text-[11px] font-semibold uppercase px-2 py-0.5 rounded border ${
              badges[row.status] || 'bg-slate-100 text-slate-600'
            }`}
          >
            {row.status.replace('_', ' ')}
          </span>
        );
      },
    },
    {
      header: 'Score',
      accessor: (row) =>
        row.percentage !== null ? (
          <div className="font-mono text-xs">
            <span className="font-bold text-slate-900">{row.percentage.toFixed(2)}%</span>
            <span className="text-slate-500 ml-1.5">
              ({row.obtained_marks}/{row.total_marks})
            </span>
          </div>
        ) : (
          <span className="text-xs text-slate-400">Pending</span>
        ),
      isNumeric: true,
    },
    {
      header: 'Outcome',
      accessor: (row) =>
        row.status === 'in_progress' ? (
          <span className="text-xs text-indigo-600 font-medium">Active</span>
        ) : row.is_passed ? (
          <span className="text-xs font-bold text-emerald-700">PASSED</span>
        ) : (
          <span className="text-xs font-bold text-rose-700">NOT PASSED</span>
        ),
    },
    {
      header: 'Action',
      accessor: (row) =>
        row.status === 'in_progress' ? (
          <Button
            variant="primary"
            size="sm"
            onClick={() => navigate(ROUTES.STUDENT_ASSESSMENTS)}
            leftIcon={<PlayCircle className="w-3.5 h-3.5" />}
          >
            Resume
          </Button>
        ) : (
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleOpenReport(row)}
            isLoading={loadingReport}
            leftIcon={<Eye className="w-3.5 h-3.5" />}
          >
            Report
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessment History & Examination Archive"
        description="Chronological record of your pre-assessment baselines, practice tests, and post-learning evaluation attempts across the 6 approved domains."
        breadcrumbs={[
          { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
          { label: 'Assessment History' },
        ]}
      />

      {error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <Card padding="lg">
          <div className="py-10 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            <span>Loading assessment history from local SQLite database...</span>
          </div>
        </Card>
      ) : records.length > 0 ? (
        <Card padding="none">
          <DataTable
            columns={columns}
            data={records}
            keyExtractor={(row) => row.attempt_id}
            emptyMessage="No assessment attempts recorded yet."
          />
        </Card>
      ) : (
        <EmptyState
          icon={History}
          title="No assessment attempts yet"
          description="Complete your first 48 to 60 question standardized assessment to establish your baseline records and begin skill tracking."
          actionLabel="Go to Assessments"
          onAction={() => navigate(ROUTES.STUDENT_ASSESSMENTS)}
        />
      )}

      <Modal
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
        title="Assessment Score Report & Answer Review"
        maxWidth="2xl"
      >
        {selectedReport && (
          <AssessmentResultSummary
            result={selectedReport}
            onBackToDirectory={() => setSelectedReport(null)}
          />
        )}
      </Modal>
    </div>
  );
};

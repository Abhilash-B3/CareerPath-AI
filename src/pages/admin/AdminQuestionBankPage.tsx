import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Input } from '../../components/ui/Input';
import { Modal } from '../../components/ui/Modal';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DataTable, Column } from '../../components/ui/DataTable';
import { DifficultyIndicator } from '../../components/assessment/DifficultyIndicator';
import { QuestionApprovalStatus } from '../../components/assessment/QuestionApprovalStatus';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { ROUTES } from '../../constants/routes';
import {
  Plus,
  Search,
  Eye,
  Edit2,
  Trash2,
  AlertTriangle,
  RefreshCw,
  Sparkles,
  History,
  CheckCircle2,
  AlertCircle,
  Send,
  X,
  Upload,
  FileText,
} from 'lucide-react';

interface SkillTopic {
  id: string;
  topic_name: string;
  description?: string | null;
  display_order: number;
}

interface Skill {
  id: string;
  skill_code: string;
  name: string;
  topics: SkillTopic[];
}

export const AdminQuestionBankPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  // Data states
  const [skills, setSkills] = useState<Skill[]>([]);
  const [questions, setQuestions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Pagination, filter & sort states
  const [selectedSkillId, setSelectedSkillId] = useState<string>('all');
  const [selectedTopicId, setSelectedTopicId] = useState<string>('all');
  const [selectedDifficulty, setSelectedDifficulty] = useState<string>('all');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [sortOption, setSortOption] = useState<string>('created_at:desc');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCount, setTotalCount] = useState<number>(0);

  // Modals state
  const [activeQuestion, setActiveQuestion] = useState<any | null>(null);
  const [inspectModalOpen, setInspectModalOpen] = useState(false);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [archiveTarget, setArchiveTarget] = useState<any | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'approved' | 'rejected' | 'flagged'>('approved');
  const [reviewComment, setReviewComment] = useState('');
  const [modalError, setModalError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  // Bulk Import Modal state
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importMode, setImportMode] = useState<'csv' | 'json'>('csv');
  const [importPayloadText, setImportPayloadText] = useState('');
  const [importSourceName, setImportSourceName] = useState('Faculty Bulk Question Upload');
  const [importResult, setImportResult] = useState<{
    totalRows: number;
    importedCount: number;
    skippedDuplicatesCount: number;
    invalidCount: number;
    errors: Array<{ row: number; reason: string }>;
  } | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  // Question Form State (for Create & Edit)
  const [formSkillId, setFormSkillId] = useState('');
  const [formTopicId, setFormTopicId] = useState('');
  const [formDifficulty, setFormDifficulty] = useState<'easy' | 'medium' | 'hard'>('medium');
  const [formMarks, setFormMarks] = useState<number>(2);
  const [formText, setFormText] = useState('');
  const [formExplanation, setFormExplanation] = useState('');
  const [formSourceType, setFormSourceType] = useState<'admin_authored' | 'curated'>('admin_authored');
  const [formSourceName, setFormSourceName] = useState('Institutional Faculty Bank');
  const [formAttributionNotes, setFormAttributionNotes] = useState('');
  const [formOptions, setFormOptions] = useState([
    { label: 'A', text: '', isCorrect: true },
    { label: 'B', text: '', isCorrect: false },
    { label: 'C', text: '', isCorrect: false },
    { label: 'D', text: '', isCorrect: false },
  ]);
  const [duplicateWarning, setDuplicateWarning] = useState<any | null>(null);
  const [checkingDuplicate, setCheckingDuplicate] = useState(false);

  const showFeedback = (type: 'success' | 'error', message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  // 1. Load Skills and Topics
  useEffect(() => {
    async function loadSkills() {
      try {
        const res = await api.getSkills();
        if (res.data) {
          setSkills(res.data);
        }
      } catch (err: any) {
        console.error('Failed to load skills:', err);
      }
    }
    loadSkills();
  }, []);

  // 2. Fetch Questions with Active Filters & Sorting
  const fetchQuestions = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    const [sortBy, sortOrder] = sortOption.split(':');
    try {
      const res = await api.getQuestions({
        skill_id: selectedSkillId !== 'all' ? selectedSkillId : undefined,
        topic_id: selectedTopicId !== 'all' ? selectedTopicId : undefined,
        difficulty: selectedDifficulty !== 'all' ? selectedDifficulty : undefined,
        verification_status: selectedStatus !== 'all' ? selectedStatus : undefined,
        search: searchTerm.trim() || undefined,
        page: currentPage,
        limit: 15,
        sort_by: sortBy || 'created_at',
        sort_order: sortOrder || 'desc',
      });

      if (res.success) {
        setQuestions(res.questions || []);
        setTotalPages(res.totalPages || 1);
        setTotalCount(res.total || 0);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to load questions from repository.');
    } finally {
      setLoading(false);
    }
  }, [
    isAuthenticated,
    selectedSkillId,
    selectedTopicId,
    selectedDifficulty,
    selectedStatus,
    sortOption,
    searchTerm,
    currentPage,
  ]);

  useEffect(() => {
    fetchQuestions();
  }, [fetchQuestions]);

  // Available topics for currently selected skill
  const currentSkillTopics =
    selectedSkillId !== 'all'
      ? skills.find((s) => s.id === selectedSkillId)?.topics || []
      : [];

  const formSkillTopics =
    formSkillId
      ? skills.find((s) => s.id === formSkillId)?.topics || []
      : [];

  const handleSkillFilterChange = (newSkillId: string) => {
    setSelectedSkillId(newSkillId);
    setSelectedTopicId('all');
    setCurrentPage(1);
  };

  // Open Detailed Inspect Modal
  const handleOpenInspect = async (q: any) => {
    setModalError(null);
    try {
      const full = await api.getQuestion(q.id);
      setActiveQuestion(full.question);
      setInspectModalOpen(true);
    } catch (err: any) {
      showFeedback('error', `Could not load question details: ${err.message}`);
    }
  };

  // Open Edit Modal
  const handleOpenEdit = async (q: any) => {
    setModalError(null);
    try {
      const full = await api.getQuestion(q.id);
      const question = full.question;
      setActiveQuestion(question);
      setFormSkillId(question.skill_id);
      setFormTopicId(question.topic_id);
      setFormDifficulty(question.difficulty);
      setFormMarks(question.marks);
      setFormText(question.question_text);
      setFormExplanation(question.explanation || '');
      setFormSourceType(question.source_type === 'curated' ? 'curated' : 'admin_authored');
      setFormSourceName(question.source?.source_name || 'Institutional Faculty Bank');
      setFormAttributionNotes(question.source?.attribution_notes || '');

      if (question.options && question.options.length > 0) {
        setFormOptions(
          question.options.map((opt: any) => ({
            label: opt.option_label,
            text: opt.option_text,
            isCorrect: opt.is_correct,
          }))
        );
      } else {
        setFormOptions([
          { label: 'A', text: '', isCorrect: true },
          { label: 'B', text: '', isCorrect: false },
          { label: 'C', text: '', isCorrect: false },
          { label: 'D', text: '', isCorrect: false },
        ]);
      }
      setDuplicateWarning(null);
      setEditModalOpen(true);
    } catch (err: any) {
      showFeedback('error', `Could not load question for edit: ${err.message}`);
    }
  };

  // Open Create Modal
  const handleOpenCreate = () => {
    setModalError(null);
    const defaultSkill = skills[0]?.id || '';
    const defaultTopic = skills[0]?.topics?.[0]?.id || '';
    setFormSkillId(defaultSkill);
    setFormTopicId(defaultTopic);
    setFormDifficulty('medium');
    setFormMarks(2);
    setFormText('');
    setFormExplanation('');
    setFormSourceType('admin_authored');
    setFormSourceName('Institutional Faculty Bank');
    setFormAttributionNotes('');
    setFormOptions([
      { label: 'A', text: '', isCorrect: true },
      { label: 'B', text: '', isCorrect: false },
      { label: 'C', text: '', isCorrect: false },
      { label: 'D', text: '', isCorrect: false },
    ]);
    setDuplicateWarning(null);
    setCreateModalOpen(true);
  };

  // Check duplicate on text change
  const handleCheckDuplicate = async (text: string, skillId: string, excludeId?: string) => {
    if (!text || text.trim().length < 15) {
      setDuplicateWarning(null);
      return;
    }
    setCheckingDuplicate(true);
    try {
      const res = await api.checkDuplicateQuestion(text, skillId, excludeId);
      if (res.hasDuplicate && res.matches?.length > 0) {
        setDuplicateWarning(res.matches[0]);
      } else {
        setDuplicateWarning(null);
      }
    } catch {
      // Non-blocking duplicate indicator
    } finally {
      setCheckingDuplicate(false);
    }
  };

  // Handle Create Submit
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    if (!formSkillId || !formTopicId || formText.trim().length <= 5) {
      setModalError('Please select a skill, topic, and enter a question statement longer than 5 characters.');
      return;
    }

    if (formOptions.some((o) => !o.text.trim())) {
      setModalError('All four multiple-choice options must be non-empty.');
      return;
    }

    if (formOptions.filter((o) => o.isCorrect).length !== 1) {
      setModalError('Exactly one option must be marked as the correct answer.');
      return;
    }

    setActionLoading(true);
    try {
      await api.createQuestion({
        skill_id: formSkillId,
        topic_id: formTopicId,
        question_text: formText.trim(),
        difficulty: formDifficulty,
        marks: formMarks,
        explanation: formExplanation.trim() || undefined,
        source_type: formSourceType,
        sourceInfo: {
          sourceName: formSourceName.trim() || 'Institutional Faculty Bank',
          attributionNotes: formAttributionNotes.trim() || undefined,
        },
        options: formOptions.map((o) => ({
          label: o.label,
          text: o.text.trim(),
          isCorrect: o.isCorrect,
        })),
      });

      setCreateModalOpen(false);
      showFeedback('success', 'Question created successfully in draft state.');
      fetchQuestions();
    } catch (err: any) {
      setModalError(err.message || 'Failed to create question.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Edit Submit
  const handleEditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeQuestion) return;
    setModalError(null);

    if (formText.trim().length <= 5) {
      setModalError('Question statement must be longer than 5 characters.');
      return;
    }
    if (formOptions.some((o) => !o.text.trim())) {
      setModalError('All four options must contain text.');
      return;
    }
    if (formOptions.filter((o) => o.isCorrect).length !== 1) {
      setModalError('Exactly one option must be marked as correct.');
      return;
    }

    setActionLoading(true);
    try {
      const res = await api.updateQuestion(activeQuestion.id, {
        topic_id: formTopicId,
        question_text: formText.trim(),
        difficulty: formDifficulty,
        marks: formMarks,
        explanation: formExplanation.trim() || undefined,
        sourceInfo: {
          sourceName: formSourceName.trim() || 'Institutional Faculty Bank',
          attributionNotes: formAttributionNotes.trim() || undefined,
        },
        options: formOptions.map((o) => ({
          label: o.label,
          text: o.text.trim(),
          isCorrect: o.isCorrect,
        })),
      });

      setEditModalOpen(false);
      showFeedback('success', res.message || 'Question updated successfully.');
      fetchQuestions();
    } catch (err: any) {
      setModalError(err.message || 'Failed to update question.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Question Review (Approve / Reject / Submit for Review)
  const handleReviewSubmit = async () => {
    if (!activeQuestion) return;
    setModalError(null);

    if (reviewDecision === 'rejected' && (!reviewComment || reviewComment.trim().length < 5)) {
      setModalError('Please provide detailed feedback (at least 5 characters) explaining why this question is rejected.');
      return;
    }

    setActionLoading(true);
    try {
      const res = await api.reviewQuestion(activeQuestion.id, reviewDecision, reviewComment);
      setReviewModalOpen(false);
      setInspectModalOpen(false);
      showFeedback('success', res.message || 'Review decision recorded.');
      fetchQuestions();
    } catch (err: any) {
      setModalError(err.message || 'Review action failed.');
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Archive via ConfirmDialog
  const handleConfirmArchive = async () => {
    if (!archiveTarget) return;
    setActionLoading(true);
    try {
      await api.archiveQuestion(archiveTarget.id);
      setArchiveTarget(null);
      showFeedback('success', 'Question archived and deactivated from assessment rotation.');
      fetchQuestions();
    } catch (err: any) {
      showFeedback('error', `Failed to archive question: ${err.message}`);
    } finally {
      setActionLoading(false);
    }
  };

  // Bulk Import Handlers
  const handleOpenImport = () => {
    setImportError(null);
    setImportResult(null);
    setImportModalOpen(true);
  };

  const handleLoadImportSample = () => {
    setImportError(null);
    if (importMode === 'csv') {
      setImportPayloadText(
        [
          'skill_code,topic_name,question_text,option_a,option_b,option_c,option_d,correct_option,difficulty,marks,explanation,source_name',
          'SKILL_01,Data Types & Mutability,"In Python, what is the type of the expression 5 / 2?",int,float,decimal,complex,B,easy,1,"In Python 3, true division (/) always returns a float.",Faculty Bulk Sample',
        ].join('\n')
      );
    } else {
      setImportPayloadText(
        JSON.stringify(
          [
            {
              skill_code: 'SKILL_04',
              topic_name: 'Asymptotic Complexity (Big-O)',
              question_text: 'What is the worst-case time complexity of binary search on a sorted array of size n?',
              option_a: 'O(n)',
              option_b: 'O(log n)',
              option_c: 'O(n log n)',
              option_d: 'O(1)',
              correct_option: 'B',
              difficulty: 'easy',
              marks: 1,
              explanation: 'Binary search halves the remaining search space on every comparison.',
              source_name: 'Faculty Bulk Sample',
            },
          ],
          null,
          2
        )
      );
    }
  };

  const handleImportFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    if (file.name.toLowerCase().endsWith('.json')) {
      setImportMode('json');
    } else if (file.name.toLowerCase().endsWith('.csv')) {
      setImportMode('csv');
    }
    const text = await file.text();
    setImportPayloadText(text);
    e.target.value = '';
  };

  const handleBulkImportSubmit = async () => {
    setImportError(null);
    setImportResult(null);
    const trimmed = importPayloadText.trim();
    if (!trimmed) {
      setImportError('Paste CSV or JSON content, or choose a file to upload.');
      return;
    }

    setImporting(true);
    try {
      let res: any;
      if (importMode === 'csv') {
        res = await api.importQuestionsBulk({
          csv_text: trimmed,
          default_source_name: importSourceName.trim() || 'Faculty Bulk Import',
        });
      } else {
        let parsed: any;
        try {
          parsed = JSON.parse(trimmed);
        } catch {
          setImportError('Invalid JSON syntax. Provide a JSON array of question objects.');
          setImporting(false);
          return;
        }
        const items = Array.isArray(parsed) ? parsed : parsed?.items;
        if (!Array.isArray(items) || items.length === 0) {
          setImportError('JSON payload must be a non-empty array of question objects.');
          setImporting(false);
          return;
        }
        res = await api.importQuestionsBulk({
          items,
          default_source_name: importSourceName.trim() || 'Faculty Bulk Import',
        });
      }

      if (res?.summary) {
        setImportResult(res.summary);
        if (res.summary.importedCount > 0) {
          showFeedback(
            'success',
            `Staged ${res.summary.importedCount} imported question(s) into Pending Review.`
          );
          fetchQuestions();
        }
      }
    } catch (err: any) {
      setImportError(err.message || 'Bulk import failed.');
    } finally {
      setImporting(false);
    }
  };

  // Table Columns
  const columns: Column<any>[] = [
    {
      header: 'ID',
      accessor: (row) => (
        <span className="font-mono text-xs text-slate-700 font-medium">
          {row.id.slice(0, 8)}
        </span>
      ),
    },
    {
      header: 'Skill Domain',
      accessor: (row) => (
        <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-[11px]">
          {row.skill_name || 'Technical'}
        </span>
      ),
    },
    {
      header: 'Topic',
      accessor: (row) => (
        <span className="text-xs text-slate-600 font-medium">
          {row.topic_name || 'General'}
        </span>
      ),
    },
    {
      header: 'Question Statement',
      accessor: (row) => (
        <div className="max-w-xs md:max-w-sm truncate text-xs font-medium text-slate-900" title={row.question_text}>
          {row.question_text}
        </div>
      ),
    },
    {
      header: 'Difficulty',
      accessor: (row) => <DifficultyIndicator difficulty={row.difficulty} />,
    },
    {
      header: 'Status',
      accessor: (row) => <QuestionApprovalStatus status={row.verification_status} />,
    },
    {
      header: 'Source',
      accessor: (row) => (
        <span className="text-[11px] font-mono text-slate-500 uppercase">
          {row.source_type ? row.source_type.replace('_', ' ') : 'Manual'}
        </span>
      ),
    },
    {
      header: 'Actions',
      accessor: (row) => (
        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleOpenInspect(row)}
            title="Inspect & Review Question"
            leftIcon={<Eye className="w-3.5 h-3.5" />}
          >
            Inspect
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleOpenEdit(row)}
            title="Edit Question"
          >
            <Edit2 className="w-3.5 h-3.5 text-slate-600" />
          </Button>
          {row.verification_status !== 'archived' && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setArchiveTarget(row)}
              title="Archive / Deactivate"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Question Bank Repository"
        description="Local SQLite-backed technical question bank strictly partitioned across the 6 approved skills, enforcing peer review, provenance auditing, and duplicate safeguards."
        breadcrumbs={[
          { label: 'Administration', href: ROUTES.ADMIN_DASHBOARD },
          { label: 'Question Bank' },
        ]}
      />

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border flex items-center justify-between text-xs ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-rose-50 border-rose-200 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            )}
            <span className="font-medium">{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="text-slate-500 hover:text-slate-700">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Top Action Bar & Filters */}
      <Card padding="md">
        <div className="space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search questions by keyword or snippet..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-indigo-500"
              />
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={fetchQuestions}
                leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />}
              >
                Refresh
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleOpenImport}
                leftIcon={<Upload className="w-3.5 h-3.5" />}
              >
                Bulk Import
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleOpenCreate}
                leftIcon={<Plus className="w-3.5 h-3.5" />}
              >
                Add Question
              </Button>
            </div>
          </div>

          {/* Filter & Sort Dropdowns Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-2 border-t border-slate-100">
            <Select
              label="Skill Domain (Strict 6)"
              value={selectedSkillId}
              onChange={(e) => handleSkillFilterChange(e.target.value)}
              options={[
                { value: 'all', label: 'All 6 Approved Skills' },
                ...skills.map((s) => ({ value: s.id, label: s.name })),
              ]}
            />

            <Select
              label="Topic Subcategory"
              value={selectedTopicId}
              onChange={(e) => {
                setSelectedTopicId(e.target.value);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Domain Topics' },
                ...currentSkillTopics.map((t) => ({ value: t.id, label: t.topic_name })),
              ]}
              disabled={selectedSkillId === 'all'}
            />

            <Select
              label="Difficulty Level"
              value={selectedDifficulty}
              onChange={(e) => {
                setSelectedDifficulty(e.target.value);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Difficulties' },
                { value: 'easy', label: 'Easy (1 Mark)' },
                { value: 'medium', label: 'Medium (2 Marks)' },
                { value: 'hard', label: 'Hard (3 Marks)' },
              ]}
            />

            <Select
              label="Verification Status"
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setCurrentPage(1);
              }}
              options={[
                { value: 'all', label: 'All Lifecycle States' },
                { value: 'approved', label: 'Approved (Exam Ready)' },
                { value: 'pending_review', label: 'Pending Review' },
                { value: 'draft', label: 'Draft' },
                { value: 'rejected', label: 'Rejected' },
                { value: 'archived', label: 'Archived' },
              ]}
            />

            <Select
              label="Sort Order"
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value);
                setCurrentPage(1);
              }}
              options={[
                { value: 'created_at:desc', label: 'Newest Created' },
                { value: 'created_at:asc', label: 'Oldest Created' },
                { value: 'updated_at:desc', label: 'Recently Updated' },
                { value: 'difficulty:asc', label: 'Difficulty (Ascending)' },
                { value: 'difficulty:desc', label: 'Difficulty (Descending)' },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* Questions Data Table */}
      <Card padding="none">
        {error && (
          <div className="p-4 bg-rose-50 text-xs text-rose-700 border-b border-rose-200">
            {error}
          </div>
        )}

        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between text-xs text-slate-600 font-mono">
          <span>Found {totalCount} matching question(s) in repository</span>
          <span>
            Page {currentPage} of {totalPages}
          </span>
        </div>

        <DataTable
          columns={columns}
          data={questions}
          keyExtractor={(row) => row.id}
          isLoading={loading}
          emptyMessage="No questions found matching your filters. Add questions manually or use AI Question Generation."
          onRowClick={(row) => handleOpenInspect(row)}
        />

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="p-3 border-t border-slate-200 flex items-center justify-between bg-slate-50">
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage <= 1 || loading}
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 1))}
            >
              Previous Page
            </Button>
            <span className="text-xs text-slate-600 font-medium">
              Page {currentPage} of {totalPages}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={currentPage >= totalPages || loading}
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages))}
            >
              Next Page
            </Button>
          </div>
        )}
      </Card>

      {/* INSPECT & REVIEW MODAL */}
      <Modal
        isOpen={inspectModalOpen}
        onClose={() => setInspectModalOpen(false)}
        title="Question Specification & Audit Trail"
        description={`ID: ${activeQuestion?.id || ''}`}
        maxWidth="2xl"
        footer={
          <div className="flex flex-wrap items-center justify-between gap-2 w-full">
            <span className="text-xs text-slate-500 font-mono">
              Status:{' '}
              <strong className="uppercase text-slate-700">
                {activeQuestion?.verification_status}
              </strong>
            </span>
            <div className="flex items-center gap-2">
              {activeQuestion?.verification_status === 'draft' && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setModalError(null);
                    setReviewDecision('flagged');
                    setReviewComment('Submitted for peer review.');
                    setReviewModalOpen(true);
                  }}
                  leftIcon={<Send className="w-3.5 h-3.5" />}
                >
                  Submit for Review
                </Button>
              )}
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setModalError(null);
                  setReviewDecision('rejected');
                  setReviewComment('');
                  setReviewModalOpen(true);
                }}
                className="text-rose-700 border-rose-200 hover:bg-rose-50"
              >
                Reject
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  setModalError(null);
                  setReviewDecision('approved');
                  setReviewComment('');
                  setReviewModalOpen(true);
                }}
                className="bg-emerald-600 hover:bg-emerald-700"
              >
                Approve Question
              </Button>
            </div>
          </div>
        }
      >
        {activeQuestion && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-xs">
                  {activeQuestion.skill_name || 'Skill'}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-xs text-slate-600 font-medium">
                  {activeQuestion.topic_name || 'Topic'}
                </span>
                <DifficultyIndicator difficulty={activeQuestion.difficulty} />
                <span className="text-xs font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                  {activeQuestion.marks} Mark{activeQuestion.marks > 1 ? 's' : ''}
                </span>
              </div>
              <QuestionApprovalStatus status={activeQuestion.verification_status} />
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
                Question Statement
              </h4>
              <p className="text-sm font-medium text-slate-900 leading-relaxed bg-slate-50 p-3 rounded-lg border border-slate-200 whitespace-pre-wrap">
                {activeQuestion.question_text}
              </p>
            </div>

            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                Multiple-Choice Options
              </h4>
              <div className="space-y-2">
                {(activeQuestion.options || []).map((opt: any) => {
                  const isCorrect = Boolean(opt.is_correct);
                  return (
                    <div
                      key={opt.id || opt.option_label}
                      className={`flex items-start gap-3 p-2.5 rounded-lg border text-xs ${
                        isCorrect
                          ? 'border-emerald-300 bg-emerald-50/70 text-slate-900 font-medium'
                          : 'border-slate-200 bg-white text-slate-700'
                      }`}
                    >
                      <span
                        className={`font-mono font-bold px-2 py-0.5 rounded text-[11px] ${
                          isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {opt.option_label}
                      </span>
                      <span className="flex-1 pt-0.5">{opt.option_text}</span>
                      {isCorrect && (
                        <span className="text-[10px] font-bold text-emerald-700 uppercase tracking-wider bg-emerald-100 px-2 py-0.5 rounded">
                          Correct Answer Key
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {activeQuestion.explanation && (
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
                <h4 className="text-xs font-semibold text-slate-700 mb-1">
                  Pedagogical Explanation
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {activeQuestion.explanation}
                </p>
              </div>
            )}

            {/* Provenance & Source Attribution */}
            <div className="p-3 bg-indigo-50/50 rounded-lg border border-indigo-100 text-xs space-y-1">
              <div className="flex items-center gap-1.5 font-semibold text-indigo-900">
                <Sparkles className="w-3.5 h-3.5 text-indigo-600" />
                <span>Origin & Provenance Attribution</span>
              </div>
              <div className="text-slate-600">
                Source Type: <strong className="uppercase">{activeQuestion.source_type?.replace('_', ' ')}</strong>
                {activeQuestion.source?.source_name && (
                  <span> · Source: <strong>{activeQuestion.source.source_name}</strong></span>
                )}
              </div>
              {activeQuestion.source?.license_information && (
                <div className="text-[11px] text-slate-500">
                  License / Policy: {activeQuestion.source.license_information}
                </div>
              )}
              {activeQuestion.source?.attribution_notes && (
                <div className="text-[11px] text-slate-600 bg-white/70 p-2 rounded border border-indigo-100/80 mt-1">
                  {activeQuestion.source.attribution_notes}
                </div>
              )}
            </div>

            {/* Review History Audit Trail */}
            <div>
              <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                <History className="w-3.5 h-3.5" />
                <span>Peer Review Audit Trail ({activeQuestion.reviews?.length || 0})</span>
              </h4>
              {activeQuestion.reviews && activeQuestion.reviews.length > 0 ? (
                <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
                  {activeQuestion.reviews.map((rev: any) => (
                    <div
                      key={rev.id}
                      className="p-2 rounded bg-slate-50 border border-slate-200 text-xs flex flex-col gap-0.5"
                    >
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-slate-800">
                          {rev.reviewer_name || rev.reviewer_id}
                        </span>
                        <span
                          className={`font-bold uppercase text-[10px] px-1.5 py-0.5 rounded ${
                            rev.review_action === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : rev.review_action === 'rejected'
                              ? 'bg-rose-100 text-rose-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {rev.review_action} ({rev.previous_status} → {rev.new_status})
                        </span>
                      </div>
                      {rev.review_comments && (
                        <p className="text-slate-600 text-[11px] italic">"{rev.review_comments}"</p>
                      )}
                      <span className="text-[10px] text-slate-400 font-mono">
                        {new Date(rev.created_at).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 italic">No formal reviews recorded yet.</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* REVIEW ACTION MODAL */}
      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title={`Confirm Review Action: ${reviewDecision === 'flagged' ? 'SUBMIT FOR REVIEW' : reviewDecision.toUpperCase()}`}
        description="Every review transition is recorded in the immutable audit log."
        maxWidth="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setReviewModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={reviewDecision === 'rejected' ? 'danger' : 'primary'}
              size="sm"
              isLoading={actionLoading}
              onClick={handleReviewSubmit}
            >
              Submit Decision
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          {modalError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
              {modalError}
            </div>
          )}
          <p className="text-xs text-slate-600">
            {reviewDecision === 'approved'
              ? 'Approved questions become active and eligible for diagnostic assessments.'
              : reviewDecision === 'flagged'
              ? 'Moves this question into Pending Review for faculty verification.'
              : 'Rejected questions require constructive feedback and remain excluded from assessments.'}
          </p>
          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Reviewer Comments {reviewDecision === 'rejected' && <span className="text-rose-600">*</span>}
            </label>
            <textarea
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={
                reviewDecision === 'rejected'
                  ? 'Specify factual issues, unclear wording, or duplicate overlap...'
                  : 'Optional approval or review notes...'
              }
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>
      </Modal>

      {/* CREATE QUESTION MODAL */}
      <Modal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Add Question to Repository"
        description="Author a multiple-choice question within one of the 6 approved skills."
        maxWidth="2xl"
        footer={
          <div className="flex justify-between items-center w-full">
            <span className="text-xs text-slate-500">
              Created in <strong>Draft</strong> status for review.
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setCreateModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={actionLoading}
                onClick={handleCreateSubmit}
              >
                Save Question
              </Button>
            </div>
          </div>
        }
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {modalError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
              {modalError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Skill Domain (Strict 6)"
              value={formSkillId}
              onChange={(e) => {
                const sId = e.target.value;
                setFormSkillId(sId);
                const s = skills.find((x) => x.id === sId);
                setFormTopicId(s?.topics?.[0]?.id || '');
              }}
              options={skills.map((s) => ({ value: s.id, label: s.name }))}
              required
            />
            <Select
              label="Curriculum Topic"
              value={formTopicId}
              onChange={(e) => setFormTopicId(e.target.value)}
              options={formSkillTopics.map((t) => ({ value: t.id, label: t.topic_name }))}
              required
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <Select
              label="Difficulty"
              value={formDifficulty}
              onChange={(e) => {
                const d = e.target.value as any;
                setFormDifficulty(d);
                setFormMarks(d === 'easy' ? 1 : d === 'medium' ? 2 : 3);
              }}
              options={[
                { value: 'easy', label: 'Easy (1 Mark)' },
                { value: 'medium', label: 'Medium (2 Marks)' },
                { value: 'hard', label: 'Hard (3 Marks)' },
              ]}
            />
            <Input
              label="Marks"
              type="number"
              min="1"
              max="5"
              value={formMarks}
              onChange={(e) => setFormMarks(parseInt(e.target.value, 10) || 1)}
              required
            />
            <Select
              label="Origin Type"
              value={formSourceType}
              onChange={(e) => setFormSourceType(e.target.value as any)}
              options={[
                { value: 'admin_authored', label: 'Admin Authored' },
                { value: 'curated', label: 'Faculty Curated' },
              ]}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Question Problem Statement / Code Snippet *
            </label>
            <textarea
              rows={3}
              value={formText}
              onChange={(e) => {
                setFormText(e.target.value);
                handleCheckDuplicate(e.target.value, formSkillId);
              }}
              placeholder="Enter clear, rigorous technical question prompt..."
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-500 font-sans"
              required
            />
            {checkingDuplicate && (
              <span className="text-[11px] text-slate-400">Scanning repository for duplicates...</span>
            )}
            {duplicateWarning && (
              <div className="mt-1.5 p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Potential Duplicate Detected ({duplicateWarning.similarity_score || Math.round(duplicateWarning.similarityScore * 100)}% match):</strong>
                  <p className="text-[11px] text-amber-900 italic mt-0.5">
                    "{duplicateWarning.existing_question_text || duplicateWarning.question_text}"
                  </p>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-2">
              Multiple Choice Options (Select 1 Correct Key) *
            </label>
            <div className="space-y-2">
              {formOptions.map((opt, idx) => (
                <div key={opt.label} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="create_correct_opt"
                    checked={opt.isCorrect}
                    onChange={() => {
                      setFormOptions((prev) =>
                        prev.map((o, i) => ({ ...o, isCorrect: i === idx }))
                      );
                    }}
                    className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                    title="Mark as correct key"
                  />
                  <span className="font-mono font-bold text-xs bg-slate-200 px-2 py-1 rounded">
                    {opt.label}
                  </span>
                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormOptions((prev) =>
                        prev.map((o, i) => (i === idx ? { ...o, text: val } : o))
                      );
                    }}
                    placeholder={`Option ${opt.label} text`}
                    className="flex-1 text-xs p-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500"
                    required
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Source / Attribution Name"
              value={formSourceName}
              onChange={(e) => setFormSourceName(e.target.value)}
              placeholder="e.g., CSE Department Exam Bank"
            />
            <Input
              label="Attribution Notes (Optional)"
              value={formAttributionNotes}
              onChange={(e) => setFormAttributionNotes(e.target.value)}
              placeholder="Reference textbook, module, or author"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Answer Explanation & Pedagogical Rationale
            </label>
            <textarea
              rows={2}
              value={formExplanation}
              onChange={(e) => setFormExplanation(e.target.value)}
              placeholder="Explain why the marked key is correct..."
              className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </form>
      </Modal>

      {/* EDIT QUESTION MODAL */}
      <Modal
        isOpen={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        title="Edit Question Content"
        description={`Editing question ${activeQuestion?.id || ''}`}
        maxWidth="2xl"
        footer={
          <div className="flex justify-between items-center w-full">
            <span className="text-xs text-amber-700 font-medium">
              Editing an approved question returns it to <strong>Pending Review</strong>.
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setEditModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={actionLoading}
                onClick={handleEditSubmit}
              >
                Save Changes
              </Button>
            </div>
          </div>
        }
      >
        <form onSubmit={handleEditSubmit} className="space-y-4">
          {modalError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
              {modalError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Select
              label="Skill Domain (Locked)"
              value={formSkillId}
              onChange={() => {}}
              options={skills.map((s) => ({ value: s.id, label: s.name }))}
              disabled
            />
            <Select
              label="Curriculum Topic"
              value={formTopicId}
              onChange={(e) => setFormTopicId(e.target.value)}
              options={formSkillTopics.map((t) => ({ value: t.id, label: t.topic_name }))}
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Difficulty"
              value={formDifficulty}
              onChange={(e) => setFormDifficulty(e.target.value as any)}
              options={[
                { value: 'easy', label: 'Easy (1 Mark)' },
                { value: 'medium', label: 'Medium (2 Marks)' },
                { value: 'hard', label: 'Hard (3 Marks)' },
              ]}
            />
            <Input
              label="Marks Allocated"
              type="number"
              min="1"
              max="5"
              value={formMarks}
              onChange={(e) => setFormMarks(parseInt(e.target.value, 10) || 1)}
              required
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Question Statement *
            </label>
            <textarea
              rows={3}
              value={formText}
              onChange={(e) => {
                setFormText(e.target.value);
                handleCheckDuplicate(e.target.value, formSkillId, activeQuestion?.id);
              }}
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-500 font-sans"
              required
            />
            {duplicateWarning && (
              <div className="mt-1.5 p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Potential Duplicate Detected ({duplicateWarning.similarity_score || Math.round(duplicateWarning.similarityScore * 100)}% match):</strong>
                  <p className="text-[11px] text-amber-900 italic mt-0.5">
                    "{duplicateWarning.existing_question_text || duplicateWarning.question_text}"
                  </p>
                </div>
              </div>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-2">
              Multiple Choice Options (Select 1 Correct Key) *
            </label>
            <div className="space-y-2">
              {formOptions.map((opt, idx) => (
                <div key={opt.label} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="edit_correct_opt"
                    checked={opt.isCorrect}
                    onChange={() => {
                      setFormOptions((prev) =>
                        prev.map((o, i) => ({ ...o, isCorrect: i === idx }))
                      );
                    }}
                    className="w-4 h-4 text-emerald-600 focus:ring-emerald-500"
                  />
                  <span className="font-mono font-bold text-xs bg-slate-200 px-2 py-1 rounded">
                    {opt.label}
                  </span>
                  <input
                    type="text"
                    value={opt.text}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFormOptions((prev) =>
                        prev.map((o, i) => (i === idx ? { ...o, text: val } : o))
                      );
                    }}
                    className="flex-1 text-xs p-1.5 border border-slate-300 rounded focus:ring-1 focus:ring-indigo-500"
                    required
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Source / Attribution Name"
              value={formSourceName}
              onChange={(e) => setFormSourceName(e.target.value)}
            />
            <Input
              label="Attribution Notes"
              value={formAttributionNotes}
              onChange={(e) => setFormAttributionNotes(e.target.value)}
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              Answer Explanation & Pedagogical Rationale
            </label>
            <textarea
              rows={2}
              value={formExplanation}
              onChange={(e) => setFormExplanation(e.target.value)}
              className="w-full text-xs p-2 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </form>
      </Modal>

      {/* BULK IMPORT MODAL */}
      <Modal
        isOpen={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        title="Bulk Question Import (CSV / JSON)"
        description="Import validated questions across the 6 approved skills. All imported questions enter Pending Review before exam use."
        maxWidth="2xl"
        footer={
          <div className="flex justify-between items-center w-full gap-2">
            <span className="text-[11px] text-amber-700 font-medium">
              Staged automatically as <strong>pending_review</strong> · Max 250 rows/batch
            </span>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" onClick={() => setImportModalOpen(false)}>
                Close
              </Button>
              <Button
                variant="primary"
                size="sm"
                isLoading={importing}
                onClick={handleBulkImportSubmit}
                leftIcon={<Upload className="w-3.5 h-3.5" />}
              >
                Import into Review Queue
              </Button>
            </div>
          </div>
        }
      >
        <div className="space-y-4">
          {importError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
              {importError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => setImportMode('csv')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  importMode === 'csv'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                CSV Format
              </button>
              <button
                type="button"
                onClick={() => setImportMode('json')}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                  importMode === 'json'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                JSON Array
              </button>
            </div>

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleLoadImportSample}
                leftIcon={<FileText className="w-3.5 h-3.5" />}
              >
                Load Sample
              </Button>
              <label className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50">
                <Upload className="w-3.5 h-3.5" />
                <span>Upload File</span>
                <input
                  type="file"
                  accept=".csv,.json,.txt"
                  onChange={handleImportFileChange}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <Input
            label="Default Source Attribution"
            value={importSourceName}
            onChange={(e) => setImportSourceName(e.target.value)}
            placeholder="e.g., CSE Faculty Question Set"
          />

          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-[11px] text-slate-600 font-mono leading-relaxed">
            {importMode === 'csv' ? (
              <>
                Required columns: skill_code (or skill name), topic_name, question_text, option_a, option_b, option_c, option_d, correct_option (A-D), difficulty (easy|medium|hard), marks, explanation, source_name
              </>
            ) : (
              <>
                JSON array items: {'[{ skill_code, topic_name, question_text, option_a..d, correct_option, difficulty, marks, explanation }]'}
              </>
            )}
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-700 block mb-1">
              {importMode === 'csv' ? 'CSV Content' : 'JSON Array Content'}
            </label>
            <textarea
              rows={7}
              value={importPayloadText}
              onChange={(e) => setImportPayloadText(e.target.value)}
              placeholder={
                importMode === 'csv'
                  ? 'Paste CSV rows including header line...'
                  : 'Paste JSON array of question objects...'
              }
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg font-mono focus:ring-1 focus:ring-indigo-500"
            />
          </div>

          {importResult && (
            <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
              <div className="grid grid-cols-4 gap-2 text-center">
                <div className="p-2 rounded bg-white border border-slate-200">
                  <div className="text-[10px] text-slate-500 uppercase">Total Rows</div>
                  <div className="text-sm font-bold text-slate-900">{importResult.totalRows}</div>
                </div>
                <div className="p-2 rounded bg-emerald-50 border border-emerald-200">
                  <div className="text-[10px] text-emerald-700 uppercase">Imported</div>
                  <div className="text-sm font-bold text-emerald-800">{importResult.importedCount}</div>
                </div>
                <div className="p-2 rounded bg-amber-50 border border-amber-200">
                  <div className="text-[10px] text-amber-700 uppercase">Duplicates</div>
                  <div className="text-sm font-bold text-amber-800">{importResult.skippedDuplicatesCount}</div>
                </div>
                <div className="p-2 rounded bg-rose-50 border border-rose-200">
                  <div className="text-[10px] text-rose-700 uppercase">Invalid</div>
                  <div className="text-sm font-bold text-rose-800">{importResult.invalidCount}</div>
                </div>
              </div>

              {importResult.errors.length > 0 && (
                <div className="max-h-32 overflow-y-auto space-y-1 pt-1">
                  {importResult.errors.map((errItem, idx) => (
                    <div key={idx} className="text-[11px] text-rose-700 bg-rose-50 px-2.5 py-1 rounded border border-rose-100">
                      <span className="font-mono font-bold">Row {errItem.row}:</span> {errItem.reason}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* ARCHIVE CONFIRMATION DIALOG */}
      <ConfirmDialog
        isOpen={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={handleConfirmArchive}
        title="Archive Question"
        message={`Are you sure you want to archive this question (${archiveTarget?.id?.slice(0, 8)}...)? Archived questions are deactivated and excluded from future assessments while preserving historical attempt integrity.`}
        confirmLabel="Archive Question"
        isDestructive={true}
        isLoading={actionLoading}
      />
    </div>
  );
};

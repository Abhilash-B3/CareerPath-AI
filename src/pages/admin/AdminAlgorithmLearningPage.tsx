import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/EmptyState';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  Plus,
  Search,
  Sparkles,
  Eye,
  Save,
  CheckCircle2,
  Clock,
  Archive,
  FileEdit,
  AlertCircle,
  Loader2,
  BookOpen,
  Terminal,
  History,
  AlertTriangle,
} from 'lucide-react';

const STATUS_BADGE: Record<string, string> = {
  published: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  pending_review: 'bg-amber-50 text-amber-800 border-amber-200',
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  archived: 'bg-rose-50 text-rose-800 border-rose-200',
};

export const AdminAlgorithmLearningPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  const [categories, setCategories] = useState<any[]>([]);
  const [topics, setTopics] = useState<any[]>([]);
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);

  // Selected topic & full CMS payload
  const [selectedTopicId, setSelectedTopicId] = useState<string | null>(null);
  const [contentData, setContentData] = useState<any | null>(null);
  const [loadingContent, setLoadingContent] = useState(false);
  const [editorTab, setEditorTab] = useState<'metadata' | 'lesson' | 'exercises' | 'preview'>(
    'metadata'
  );
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  // Create Topic drawer/panel
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTopic, setNewTopic] = useState({
    category_code: 'DATA_STRUCTURES',
    title: '',
    short_description: '',
    difficulty: 'beginner',
    estimated_minutes: 25,
    required_exercises_count: 1,
    source_attribution: 'CareerPath AI Institutional Curriculum',
  });
  const [creatingTopic, setCreatingTopic] = useState(false);

  // Metadata edit form
  const [metaForm, setMetaForm] = useState<any>({});
  const [savingMeta, setSavingMeta] = useState(false);

  // Structured lesson editor form
  const [lessonForm, setLessonForm] = useState<any>({
    introduction: '',
    learning_objectives_text: '',
    concept_explanation: '',
    how_it_works: '',
    steps_json: '[]',
    pseudocode: '',
    python_implementation: '',
    worked_example_title: '',
    worked_example_input: '',
    worked_example_output: '',
    worked_example_walkthrough: '',
    time_best: '',
    time_average: '',
    time_worst: '',
    time_notes: '',
    space_aux: '',
    space_total: '',
    space_notes: '',
    common_mistakes_text: '',
    important_observations_text: '',
    source_provenance: '',
  });
  const [savingLesson, setSavingLesson] = useState(false);

  // Exercise creation form
  const [showNewExercise, setShowNewExercise] = useState(false);
  const [newEx, setNewEx] = useState<any>({
    exercise_type: 'multiple_choice',
    title: '',
    question_statement: '',
    code_snippet: '',
    input_format: '',
    difficulty: 'easy',
    status: 'draft',
    explanation: '',
    expected_answer_text: '',
    reference_solution_python: '',
    options: [
      { option_label: 'A', option_text: '', is_correct: true },
      { option_label: 'B', option_text: '', is_correct: false },
      { option_label: 'C', option_text: '', is_correct: false },
      { option_label: 'D', option_text: '', is_correct: false },
    ],
  });
  const [savingEx, setSavingEx] = useState(false);

  // AI draft assistant
  const [aiDraftType, setAiDraftType] = useState<'lesson' | 'exercise'>('lesson');
  const [aiExType, setAiExType] = useState<
    'multiple_choice' | 'output_prediction' | 'code_reading' | 'problem_solving'
  >('multiple_choice');
  const [aiNotes, setAiNotes] = useState('');
  const [generatingAi, setGeneratingAi] = useState(false);

  const loadTopics = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    setSchemaMissing(false);
    try {
      const [catRes, topRes] = await Promise.all([
        api.getAdminLearningCategories(),
        api.getAdminLearningTopics({}),
      ]);
      setCategories(catRes.data || []);
      const list = topRes.data || [];
      setTopics(list);
      if (list.length > 0 && !selectedTopicId) {
        setSelectedTopicId(list[0].id);
      }
    } catch (err: any) {
      if (err?.status === 503 || err?.code === 'DATABASE_UNAVAILABLE') {
        setSchemaMissing(true);
      }
      setError(err.message || 'Failed to load Algorithm Learning CMS.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, selectedTopicId]);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  const loadTopicContent = useCallback(
    async (topicId: string) => {
      if (!isAuthenticated || !topicId) return;
      setLoadingContent(true);
      setActionErr(null);
      try {
        const res = await api.getAdminLearningTopicContent(topicId);
        const data = res.data;
        setContentData(data);

        const t = data.topic;
        setMetaForm({
          title: t.title || '',
          short_description: t.short_description || '',
          category_id: t.category_id || '',
          difficulty: t.difficulty || 'beginner',
          estimated_minutes: t.estimated_minutes || 25,
          required_exercises_count: t.required_exercises_count ?? 1,
          source_attribution: t.source_attribution || '',
          prerequisite_topic_ids: t.prerequisite_topic_ids || [],
        });

        const l = data.lesson;
        setLessonForm({
          introduction: l?.introduction || '',
          learning_objectives_text: Array.isArray(l?.learning_objectives)
            ? l.learning_objectives.join('\n')
            : '',
          concept_explanation: l?.concept_explanation || '',
          how_it_works: l?.how_it_works || '',
          steps_json: JSON.stringify(l?.step_by_step_explanation || [], null, 2),
          pseudocode: l?.pseudocode || '',
          python_implementation: l?.python_implementation || '',
          worked_example_title: l?.worked_example?.title || '',
          worked_example_input: l?.worked_example?.input || '',
          worked_example_output: l?.worked_example?.expected_output || '',
          worked_example_walkthrough: l?.worked_example?.walkthrough || '',
          time_best: l?.time_complexity?.best || '',
          time_average: l?.time_complexity?.average || '',
          time_worst: l?.time_complexity?.worst || '',
          time_notes: l?.time_complexity?.notes || '',
          space_aux: l?.space_complexity?.auxiliary || '',
          space_total: l?.space_complexity?.total || '',
          space_notes: l?.space_complexity?.notes || '',
          common_mistakes_text: Array.isArray(l?.common_mistakes)
            ? l.common_mistakes.join('\n')
            : '',
          important_observations_text: Array.isArray(l?.important_observations)
            ? l.important_observations.join('\n')
            : '',
          source_provenance: l?.source_provenance || t.source_attribution || '',
        });
      } catch (err: any) {
        setActionErr(err.message || 'Failed to load topic content.');
      } finally {
        setLoadingContent(false);
      }
    },
    [isAuthenticated]
  );

  useEffect(() => {
    if (selectedTopicId) {
      loadTopicContent(selectedTopicId);
    }
  }, [selectedTopicId, loadTopicContent]);

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingTopic(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const res = await api.createAdminLearningTopic(newTopic);
      setShowCreateForm(false);
      setNewTopic({
        category_code: 'DATA_STRUCTURES',
        title: '',
        short_description: '',
        difficulty: 'beginner',
        estimated_minutes: 25,
        required_exercises_count: 1,
        source_attribution: 'CareerPath AI Institutional Curriculum',
      });
      await loadTopics();
      setSelectedTopicId(res.data.id);
      setActionMsg(`Created "${res.data.title}" in draft status.`);
    } catch (err: any) {
      setActionErr(err.message || 'Failed to create topic.');
    } finally {
      setCreatingTopic(false);
    }
  };

  const handleSaveMeta = async () => {
    if (!selectedTopicId) return;
    setSavingMeta(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      await api.updateAdminLearningTopic(selectedTopicId, metaForm);
      await Promise.all([loadTopics(), loadTopicContent(selectedTopicId)]);
      setActionMsg('Topic metadata and prerequisites updated.');
    } catch (err: any) {
      setActionErr(err.message || 'Failed to update topic metadata.');
    } finally {
      setSavingMeta(false);
    }
  };

  const handleSaveLesson = async () => {
    if (!selectedTopicId) return;
    setSavingLesson(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      let parsedSteps: any[] = [];
      try {
        parsedSteps = JSON.parse(lessonForm.steps_json || '[]');
        if (!Array.isArray(parsedSteps)) parsedSteps = [];
      } catch {
        throw new Error('Step-by-step explanation must be valid JSON array syntax.');
      }

      const payload = {
        introduction: lessonForm.introduction,
        learning_objectives: lessonForm.learning_objectives_text
          .split('\n')
          .map((s: string) => s.trim())
          .filter(Boolean),
        concept_explanation: lessonForm.concept_explanation,
        how_it_works: lessonForm.how_it_works,
        step_by_step_explanation: parsedSteps,
        pseudocode: lessonForm.pseudocode,
        python_implementation: lessonForm.python_implementation,
        worked_example: {
          title: lessonForm.worked_example_title,
          input: lessonForm.worked_example_input,
          expected_output: lessonForm.worked_example_output,
          walkthrough: lessonForm.worked_example_walkthrough,
        },
        time_complexity: {
          best: lessonForm.time_best,
          average: lessonForm.time_average,
          worst: lessonForm.time_worst,
          notes: lessonForm.time_notes,
        },
        space_complexity: {
          auxiliary: lessonForm.space_aux,
          total: lessonForm.space_total,
          notes: lessonForm.space_notes,
        },
        common_mistakes: lessonForm.common_mistakes_text
          .split('\n')
          .map((s: string) => s.trim())
          .filter(Boolean),
        important_observations: lessonForm.important_observations_text
          .split('\n')
          .map((s: string) => s.trim())
          .filter(Boolean),
        source_provenance: lessonForm.source_provenance,
      };

      const res = await api.saveAdminLearningLesson(selectedTopicId, payload);
      await Promise.all([loadTopics(), loadTopicContent(selectedTopicId)]);
      setActionMsg(
        res.data?.transitioned_to_review
          ? 'Lesson saved. Because this topic was published, it transitioned to pending_review for re-approval.'
          : 'Structured 13-part lesson saved.'
      );
    } catch (err: any) {
      setActionErr(err.message || 'Failed to save lesson content.');
    } finally {
      setSavingLesson(false);
    }
  };

  const handleTransition = async (
    action: 'submit-review' | 'publish' | 'unpublish' | 'archive'
  ) => {
    if (!selectedTopicId) return;
    setActionErr(null);
    setActionMsg(null);
    try {
      await api.transitionAdminLearningTopic(selectedTopicId, action);
      await Promise.all([loadTopics(), loadTopicContent(selectedTopicId)]);
      setActionMsg(`Topic transitioned via action "${action}".`);
    } catch (err: any) {
      setActionErr(err.message || `Failed to ${action} topic.`);
    }
  };

  const handleCreateExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTopicId) return;
    setSavingEx(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const payload = {
        ...newEx,
        options:
          newEx.exercise_type === 'problem_solving' ||
          (newEx.exercise_type === 'output_prediction' && newEx.expected_answer_text.trim())
            ? []
            : newEx.options,
      };
      await api.createAdminLearningExercise(selectedTopicId, payload);
      setShowNewExercise(false);
      setNewEx({
        exercise_type: 'multiple_choice',
        title: '',
        question_statement: '',
        code_snippet: '',
        input_format: '',
        difficulty: 'easy',
        status: 'draft',
        explanation: '',
        expected_answer_text: '',
        reference_solution_python: '',
        options: [
          { option_label: 'A', option_text: '', is_correct: true },
          { option_label: 'B', option_text: '', is_correct: false },
          { option_label: 'C', option_text: '', is_correct: false },
          { option_label: 'D', option_text: '', is_correct: false },
        ],
      });
      await Promise.all([loadTopics(), loadTopicContent(selectedTopicId)]);
      setActionMsg('Practice exercise created.');
    } catch (err: any) {
      setActionErr(err.message || 'Failed to create practice exercise.');
    } finally {
      setSavingEx(false);
    }
  };

  const handleToggleExercisePublish = async (ex: any) => {
    const nextStatus = ex.status === 'published' ? 'draft' : 'published';
    setActionErr(null);
    setActionMsg(null);
    try {
      await api.updateAdminLearningExercise(ex.id, { status: nextStatus });
      if (selectedTopicId) {
        await Promise.all([loadTopics(), loadTopicContent(selectedTopicId)]);
      }
      setActionMsg(`Exercise "${ex.title}" set to ${nextStatus}.`);
    } catch (err: any) {
      setActionErr(err.message || 'Failed to update exercise status.');
    }
  };

  const handleGenerateAiDraft = async () => {
    if (!selectedTopicId) return;
    setGeneratingAi(true);
    setActionErr(null);
    setActionMsg(null);
    try {
      const res = await api.generateAdminLearningDraft({
        topic_id: selectedTopicId,
        draft_type: aiDraftType,
        exercise_type: aiExType,
        difficulty: 'medium',
        notes: aiNotes,
      });
      await Promise.all([loadTopics(), loadTopicContent(selectedTopicId)]);
      setActionMsg(
        `Gemini AI drafted ${res.data?.draft_type} candidate and staged it into pending_review (never auto-published).`
      );
      setAiNotes('');
    } catch (err: any) {
      setActionErr(err.message || 'AI draft generation failed.');
    } finally {
      setGeneratingAi(false);
    }
  };

  const filteredTopics = topics.filter((t) => {
    if (categoryFilter !== 'all' && t.category_code !== categoryFilter) return false;
    if (statusFilter !== 'all' && t.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.short_description.toLowerCase().includes(q) ||
        t.slug.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const currentTopic = contentData?.topic;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Algorithm Learning Content CMS"
        description="Author, review, preview, and publish structured lessons and exercises strictly bounded to Data Structures (SKILL_03) and Algorithms (SKILL_04)."
        breadcrumbs={[
          { label: 'Administration', href: ROUTES.ADMIN_DASHBOARD },
          { label: 'Algorithm Learning CMS' },
        ]}
        action={
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Plus className="w-4 h-4" />}
            onClick={() => setShowCreateForm(!showCreateForm)}
          >
            {showCreateForm ? 'Close New Topic' : 'New Topic'}
          </Button>
        }
      />

      {schemaMissing ? (
        <Card padding="lg">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
              <h3 className="text-sm font-bold text-slate-900">
                Local SQLite Schema Initialization Required
              </h3>
              <p>{error}</p>
              <p className="text-slate-500">
                Run{' '}
                <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                  npm run db:init
                </code>{' '}
                to initialize all local SQLite tables and seed the initial 21 curated CS topics.
              </p>
            </div>
          </div>
        </Card>
      ) : error ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      ) : null}

      {/* Create New Topic Form */}
      {showCreateForm && (
        <Card padding="md">
          <CardHeader>
            <CardTitle className="text-base">Create New Learning Topic (Draft)</CardTitle>
            <CardDescription>
              Topics map strictly to Data Structures or Algorithms and start in draft status.
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleCreateTopic} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                Domain Category
              </label>
              <select
                value={newTopic.category_code}
                onChange={(e) => setNewTopic({ ...newTopic, category_code: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="DATA_STRUCTURES">Data Structures (SKILL_03)</option>
                <option value="ALGORITHMS">Algorithms (SKILL_04)</option>
              </select>
            </div>
            <Input
              label="Topic Title"
              required
              value={newTopic.title}
              onChange={(e) => setNewTopic({ ...newTopic, title: e.target.value })}
              placeholder="e.g., Segment Trees"
            />
            <div className="md:col-span-2">
              <Input
                label="Short Summary"
                required
                value={newTopic.short_description}
                onChange={(e) => setNewTopic({ ...newTopic, short_description: e.target.value })}
                placeholder="One-sentence summary of the data structure or algorithm..."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                Difficulty
              </label>
              <select
                value={newTopic.difficulty}
                onChange={(e) => setNewTopic({ ...newTopic, difficulty: e.target.value })}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Est. Minutes"
                type="number"
                min={5}
                max={240}
                value={newTopic.estimated_minutes}
                onChange={(e) =>
                  setNewTopic({ ...newTopic, estimated_minutes: Number(e.target.value) })
                }
              />
              <Input
                label="Req. Exercises"
                type="number"
                min={0}
                max={20}
                value={newTopic.required_exercises_count}
                onChange={(e) =>
                  setNewTopic({ ...newTopic, required_exercises_count: Number(e.target.value) })
                }
              />
            </div>
            <div className="md:col-span-2 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setShowCreateForm(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" size="sm" isLoading={creatingTopic}>
                Create Draft Topic
              </Button>
            </div>
          </form>
        </Card>
      )}

      {!schemaMissing && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Rail: Topic Selector */}
          <Card padding="sm" className="lg:col-span-4 space-y-3">
            <Input
              placeholder="Filter topics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="w-4 h-4 text-slate-400" />}
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.category_code}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
              >
                <option value="all">All Statuses</option>
                <option value="published">Published</option>
                <option value="pending_review">Pending Review</option>
                <option value="draft">Draft</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            {loading ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              </div>
            ) : (
              <div className="max-h-[640px] overflow-y-auto divide-y divide-slate-100">
                {filteredTopics.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setSelectedTopicId(t.id)}
                    className={`w-full text-left p-3 rounded-lg transition-colors ${
                      selectedTopicId === t.id ? 'bg-indigo-50/80' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500">
                        {t.category_name}
                      </span>
                      <span
                        className={`text-[10px] font-semibold px-1.5 py-0.5 rounded border ${
                          STATUS_BADGE[t.status] || STATUS_BADGE.draft
                        }`}
                      >
                        {t.status}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-slate-900 mt-1">{t.title}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 font-mono tabular-nums">
                      {t.has_lesson ? 'Lesson ready' : 'No lesson'} · {t.exercises_published}/
                      {t.exercises_total} Qs pub
                    </p>
                  </button>
                ))}
              </div>
            )}
          </Card>

          {/* Right Pane: Active Topic Workspace */}
          <div className="lg:col-span-8 space-y-4">
            {actionMsg && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{actionMsg}</span>
              </div>
            )}
            {actionErr && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{actionErr}</span>
              </div>
            )}

            {loadingContent ? (
              <Card padding="lg">
                <div className="py-12 flex items-center justify-center gap-2 text-sm text-slate-500">
                  <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
                  <span>Loading topic content & audit history...</span>
                </div>
              </Card>
            ) : currentTopic ? (
              <>
                {/* Topic Header & Lifecycle Controls */}
                <Card padding="md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-indigo-700">
                          {currentTopic.category_name} ({currentTopic.skill_code})
                        </span>
                        <span>·</span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded border ${
                            STATUS_BADGE[currentTopic.status] || STATUS_BADGE.draft
                          }`}
                        >
                          {currentTopic.status}
                        </span>
                      </div>
                      <h2 className="text-lg font-bold text-slate-900 mt-1">
                        {currentTopic.title}
                      </h2>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {currentTopic.status !== 'pending_review' && (
                        <Button
                          variant="outline"
                          size="sm"
                          leftIcon={<Clock className="w-3.5 h-3.5" />}
                          onClick={() => handleTransition('submit-review')}
                        >
                          Submit Review
                        </Button>
                      )}
                      {currentTopic.status !== 'published' ? (
                        <Button
                          variant="primary"
                          size="sm"
                          leftIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
                          onClick={() => handleTransition('publish')}
                        >
                          Publish Topic
                        </Button>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleTransition('unpublish')}
                        >
                          Unpublish to Draft
                        </Button>
                      )}
                      {currentTopic.status !== 'archived' && (
                        <Button
                          variant="ghost"
                          size="sm"
                          leftIcon={<Archive className="w-3.5 h-3.5" />}
                          onClick={() => handleTransition('archive')}
                        >
                          Archive
                        </Button>
                      )}
                    </div>
                  </div>

                  {/* Gemini AI Draft Assistant Bar */}
                  <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3 bg-slate-50 p-3 rounded-lg">
                    <div className="flex items-center gap-2 text-xs text-slate-700">
                      <Sparkles className="w-4 h-4 text-indigo-600 shrink-0" />
                      <span>
                        <strong className="text-slate-900">AI Draft Assistant:</strong> Stages candidate content into <code className="font-mono">pending_review</code> (never auto-published).
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={aiDraftType}
                        onChange={(e) => setAiDraftType(e.target.value as 'lesson' | 'exercise')}
                        className="h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                      >
                        <option value="lesson">Draft 13-Part Lesson</option>
                        <option value="exercise">Draft Exercise</option>
                      </select>
                      {aiDraftType === 'exercise' && (
                        <select
                          value={aiExType}
                          onChange={(e) => setAiExType(e.target.value as any)}
                          className="h-8 px-2 text-xs bg-white border border-slate-300 rounded-md"
                        >
                          <option value="multiple_choice">MCQ</option>
                          <option value="code_reading">Code Reading</option>
                          <option value="output_prediction">Output Prediction</option>
                          <option value="problem_solving">Manual Code-Practice</option>
                        </select>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        isLoading={generatingAi}
                        leftIcon={<Sparkles className="w-3.5 h-3.5" />}
                        onClick={handleGenerateAiDraft}
                      >
                        Generate Draft
                      </Button>
                    </div>
                  </div>
                </Card>

                {/* Editor Mode Tabs */}
                <div className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200 overflow-x-auto">
                  <button
                    type="button"
                    onClick={() => setEditorTab('metadata')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                      editorTab === 'metadata'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <FileEdit className="w-3.5 h-3.5" />
                    <span>Topic & Audit Log</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('lesson')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                      editorTab === 'lesson'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>13-Part Lesson</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('exercises')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                      editorTab === 'exercises'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Terminal className="w-3.5 h-3.5" />
                    <span>Exercises ({contentData.exercises?.length || 0})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorTab('preview')}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                      editorTab === 'preview'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview as Student</span>
                  </button>
                </div>

                {/* TAB 1: METADATA & AUDIT LOG */}
                {editorTab === 'metadata' && (
                  <div className="space-y-4">
                    <Card padding="md" className="space-y-4">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <Input
                          label="Topic Title"
                          value={metaForm.title || ''}
                          onChange={(e) => setMetaForm({ ...metaForm, title: e.target.value })}
                        />
                        <div>
                          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-700 mb-1.5">
                            Difficulty
                          </label>
                          <select
                            value={metaForm.difficulty || 'beginner'}
                            onChange={(e) =>
                              setMetaForm({ ...metaForm, difficulty: e.target.value })
                            }
                            className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="beginner">Beginner</option>
                            <option value="intermediate">Intermediate</option>
                            <option value="advanced">Advanced</option>
                          </select>
                        </div>
                        <div className="md:col-span-2">
                          <Input
                            label="Short Description"
                            value={metaForm.short_description || ''}
                            onChange={(e) =>
                              setMetaForm({ ...metaForm, short_description: e.target.value })
                            }
                          />
                        </div>
                        <Input
                          label="Estimated Minutes"
                          type="number"
                          value={metaForm.estimated_minutes || 25}
                          onChange={(e) =>
                            setMetaForm({
                              ...metaForm,
                              estimated_minutes: Number(e.target.value),
                            })
                          }
                        />
                        <Input
                          label="Required Exercises to Complete"
                          type="number"
                          value={metaForm.required_exercises_count ?? 1}
                          onChange={(e) =>
                            setMetaForm({
                              ...metaForm,
                              required_exercises_count: Number(e.target.value),
                            })
                          }
                        />
                        <div className="md:col-span-2">
                          <Input
                            label="Source Attribution"
                            value={metaForm.source_attribution || ''}
                            onChange={(e) =>
                              setMetaForm({ ...metaForm, source_attribution: e.target.value })
                            }
                          />
                        </div>
                      </div>
                      <div className="flex justify-end">
                        <Button
                          variant="primary"
                          size="sm"
                          isLoading={savingMeta}
                          leftIcon={<Save className="w-3.5 h-3.5" />}
                          onClick={handleSaveMeta}
                        >
                          Save Topic Settings
                        </Button>
                      </div>
                    </Card>

                    <Card padding="md">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">
                        <History className="w-4 h-4" />
                        <span>Content Review & Edit Audit Log</span>
                      </div>
                      {contentData.reviews?.length > 0 ? (
                        <div className="divide-y divide-slate-100 text-xs">
                          {contentData.reviews.map((rev: any) => (
                            <div key={rev.id} className="py-2 flex justify-between gap-3">
                              <div>
                                <span className="font-semibold text-slate-900 capitalize">
                                  {rev.action}
                                </span>
                                <span className="text-slate-600 ml-2">{rev.comments}</span>
                              </div>
                              <span className="font-mono text-[11px] text-slate-400 shrink-0">
                                {new Date(rev.created_at).toLocaleString()}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500">No review history recorded yet.</p>
                      )}
                    </Card>
                  </div>
                )}

                {/* TAB 2: 13-PART STRUCTURED LESSON EDITOR */}
                {editorTab === 'lesson' && (
                  <Card padding="md" className="space-y-4">
                    {currentTopic.status === 'published' && (
                      <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
                        <strong>Review Lifecycle Rule:</strong> Editing lesson content on a currently published topic automatically transitions it back to <code className="font-mono">pending_review</code> until approved again.
                      </div>
                    )}

                    <div className="space-y-3 text-xs">
                      <div>
                        <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                          1. Introduction
                        </label>
                        <textarea
                          rows={3}
                          value={lessonForm.introduction}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, introduction: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                        />
                      </div>

                      <div>
                        <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                          2. Learning Objectives (one per line)
                        </label>
                        <textarea
                          rows={3}
                          value={lessonForm.learning_objectives_text}
                          onChange={(e) =>
                            setLessonForm({
                              ...lessonForm,
                              learning_objectives_text: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                            3. Concept Explanation
                          </label>
                          <textarea
                            rows={4}
                            value={lessonForm.concept_explanation}
                            onChange={(e) =>
                              setLessonForm({ ...lessonForm, concept_explanation: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                            4. How It Works
                          </label>
                          <textarea
                            rows={4}
                            value={lessonForm.how_it_works}
                            onChange={(e) =>
                              setLessonForm({ ...lessonForm, how_it_works: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                          5. Step-by-Step Explanation (JSON array: [{'{step_number, title, detail}'}])
                        </label>
                        <textarea
                          rows={5}
                          value={lessonForm.steps_json}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, steps_json: e.target.value })
                          }
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-xs font-mono"
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                            6. Pseudocode
                          </label>
                          <textarea
                            rows={6}
                            value={lessonForm.pseudocode}
                            onChange={(e) =>
                              setLessonForm({ ...lessonForm, pseudocode: e.target.value })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-slate-950 text-slate-100 p-2.5 text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                            7. Python 3 Implementation
                          </label>
                          <textarea
                            rows={6}
                            value={lessonForm.python_implementation}
                            onChange={(e) =>
                              setLessonForm({
                                ...lessonForm,
                                python_implementation: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 bg-slate-950 text-emerald-100 p-2.5 text-xs font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        <Input
                          label="Worked Example Title"
                          value={lessonForm.worked_example_title}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, worked_example_title: e.target.value })
                          }
                        />
                        <Input
                          label="Example Input"
                          value={lessonForm.worked_example_input}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, worked_example_input: e.target.value })
                          }
                        />
                        <Input
                          label="Expected Output"
                          value={lessonForm.worked_example_output}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, worked_example_output: e.target.value })
                          }
                        />
                      </div>
                      <div>
                        <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                          Worked Example Walkthrough
                        </label>
                        <textarea
                          rows={2}
                          value={lessonForm.worked_example_walkthrough}
                          onChange={(e) =>
                            setLessonForm({
                              ...lessonForm,
                              worked_example_walkthrough: e.target.value,
                            })
                          }
                          className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                        />
                      </div>

                      <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
                        <Input
                          label="Time Best"
                          value={lessonForm.time_best}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, time_best: e.target.value })
                          }
                        />
                        <Input
                          label="Time Avg"
                          value={lessonForm.time_average}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, time_average: e.target.value })
                          }
                        />
                        <Input
                          label="Time Worst"
                          value={lessonForm.time_worst}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, time_worst: e.target.value })
                          }
                        />
                        <Input
                          label="Aux Space"
                          value={lessonForm.space_aux}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, space_aux: e.target.value })
                          }
                        />
                        <Input
                          label="Total Space"
                          value={lessonForm.space_total}
                          onChange={(e) =>
                            setLessonForm({ ...lessonForm, space_total: e.target.value })
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                            Common Mistakes (one per line)
                          </label>
                          <textarea
                            rows={3}
                            value={lessonForm.common_mistakes_text}
                            onChange={(e) =>
                              setLessonForm({
                                ...lessonForm,
                                common_mistakes_text: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                            Important Observations (one per line)
                          </label>
                          <textarea
                            rows={3}
                            value={lessonForm.important_observations_text}
                            onChange={(e) =>
                              setLessonForm({
                                ...lessonForm,
                                important_observations_text: e.target.value,
                              })
                            }
                            className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                          />
                        </div>
                      </div>

                      <Input
                        label="Source Provenance"
                        value={lessonForm.source_provenance}
                        onChange={(e) =>
                          setLessonForm({ ...lessonForm, source_provenance: e.target.value })
                        }
                      />
                    </div>

                    <div className="flex justify-end pt-2">
                      <Button
                        variant="primary"
                        size="sm"
                        isLoading={savingLesson}
                        leftIcon={<Save className="w-3.5 h-3.5" />}
                        onClick={handleSaveLesson}
                      >
                        Save 13-Part Lesson
                      </Button>
                    </div>
                  </Card>
                )}

                {/* TAB 3: PRACTICE EXERCISES MANAGER */}
                {editorTab === 'exercises' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-slate-600">
                        Historical student exercise attempts freeze an immutable snapshot on submission, so later edits never distort past records.
                      </p>
                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => setShowNewExercise(!showNewExercise)}
                      >
                        {showNewExercise ? 'Cancel' : 'Add Exercise'}
                      </Button>
                    </div>

                    {showNewExercise && (
                      <Card padding="md">
                        <form onSubmit={handleCreateExercise} className="space-y-3 text-xs">
                          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            <div>
                              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                                Exercise Type
                              </label>
                              <select
                                value={newEx.exercise_type}
                                onChange={(e) =>
                                  setNewEx({ ...newEx, exercise_type: e.target.value })
                                }
                                className="w-full h-10 px-2.5 bg-white border border-slate-300 rounded-lg"
                              >
                                <option value="multiple_choice">Multiple Choice</option>
                                <option value="output_prediction">Output Prediction</option>
                                <option value="code_reading">Code Reading</option>
                                <option value="problem_solving">Manual Code-Practice</option>
                              </select>
                            </div>
                            <div>
                              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                                Difficulty
                              </label>
                              <select
                                value={newEx.difficulty}
                                onChange={(e) => setNewEx({ ...newEx, difficulty: e.target.value })}
                                className="w-full h-10 px-2.5 bg-white border border-slate-300 rounded-lg"
                              >
                                <option value="easy">Easy</option>
                                <option value="medium">Medium</option>
                                <option value="hard">Hard</option>
                              </select>
                            </div>
                            <div>
                              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                                Initial Status
                              </label>
                              <select
                                value={newEx.status}
                                onChange={(e) => setNewEx({ ...newEx, status: e.target.value })}
                                className="w-full h-10 px-2.5 bg-white border border-slate-300 rounded-lg"
                              >
                                <option value="draft">Draft</option>
                                <option value="pending_review">Pending Review</option>
                                <option value="published">Published</option>
                              </select>
                            </div>
                          </div>

                          <Input
                            label="Exercise Title"
                            required
                            value={newEx.title}
                            onChange={(e) => setNewEx({ ...newEx, title: e.target.value })}
                          />
                          <div>
                            <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                              Question Statement
                            </label>
                            <textarea
                              rows={3}
                              required
                              value={newEx.question_statement}
                              onChange={(e) =>
                                setNewEx({ ...newEx, question_statement: e.target.value })
                              }
                              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                            />
                          </div>

                          <div>
                            <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                              Code Snippet (optional Python)
                            </label>
                            <textarea
                              rows={3}
                              value={newEx.code_snippet}
                              onChange={(e) => setNewEx({ ...newEx, code_snippet: e.target.value })}
                              className="w-full rounded-lg border border-slate-300 bg-slate-950 text-slate-100 p-2.5 text-xs font-mono"
                            />
                          </div>

                          {newEx.exercise_type !== 'problem_solving' && (
                            <div className="space-y-2">
                              <p className="font-bold uppercase tracking-wider text-slate-700">
                                4 Objective Options (select exact correct answer)
                              </p>
                              {newEx.options.map((opt: any, idx: number) => (
                                <div key={opt.option_label} className="flex items-center gap-2">
                                  <input
                                    type="radio"
                                    name="newExCorrect"
                                    checked={opt.is_correct}
                                    onChange={() =>
                                      setNewEx({
                                        ...newEx,
                                        options: newEx.options.map((o: any, oIdx: number) => ({
                                          ...o,
                                          is_correct: oIdx === idx,
                                        })),
                                      })
                                    }
                                  />
                                  <span className="font-mono font-bold w-5">
                                    {opt.option_label}.
                                  </span>
                                  <input
                                    type="text"
                                    value={opt.option_text}
                                    onChange={(e) => {
                                      const next = [...newEx.options];
                                      next[idx] = { ...next[idx], option_text: e.target.value };
                                      setNewEx({ ...newEx, options: next });
                                    }}
                                    placeholder={`Option ${opt.option_label}`}
                                    className="flex-1 h-9 px-2.5 rounded-lg border border-slate-300 text-xs"
                                  />
                                </div>
                              ))}
                            </div>
                          )}

                          {newEx.exercise_type === 'problem_solving' && (
                            <div>
                              <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                                Reference Python 3 Solution
                              </label>
                              <textarea
                                rows={4}
                                value={newEx.reference_solution_python}
                                onChange={(e) =>
                                  setNewEx({ ...newEx, reference_solution_python: e.target.value })
                                }
                                className="w-full rounded-lg border border-slate-300 bg-slate-950 text-emerald-100 p-2.5 text-xs font-mono"
                              />
                            </div>
                          )}

                          <div>
                            <label className="block font-bold uppercase tracking-wider text-slate-700 mb-1">
                              Answer Explanation
                            </label>
                            <textarea
                              rows={2}
                              required
                              value={newEx.explanation}
                              onChange={(e) => setNewEx({ ...newEx, explanation: e.target.value })}
                              className="w-full rounded-lg border border-slate-300 p-2.5 text-xs"
                            />
                          </div>

                          <div className="flex justify-end">
                            <Button type="submit" variant="primary" size="sm" isLoading={savingEx}>
                              Save Exercise
                            </Button>
                          </div>
                        </form>
                      </Card>
                    )}

                    {(contentData.exercises || []).map((ex: any) => (
                      <Card key={ex.id} padding="md">
                        <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                          <div>
                            <div className="flex items-center gap-2 text-[11px] text-slate-500">
                              <span className="font-semibold text-indigo-700">
                                {ex.exercise_type}
                              </span>
                              <span>·</span>
                              <span className="capitalize">{ex.difficulty}</span>
                              <span>·</span>
                              <span
                                className={`px-1.5 py-0.5 rounded border font-semibold ${
                                  STATUS_BADGE[ex.status] || STATUS_BADGE.draft
                                }`}
                              >
                                {ex.status}
                              </span>
                            </div>
                            <h4 className="text-sm font-bold text-slate-900 mt-1">{ex.title}</h4>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleToggleExercisePublish(ex)}
                          >
                            {ex.status === 'published' ? 'Move to Draft' : 'Publish Exercise'}
                          </Button>
                        </div>
                        <p className="text-xs text-slate-700 mb-2">{ex.question_statement}</p>
                        {ex.options?.length > 0 && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs mb-2">
                            {ex.options.map((o: any) => (
                              <div
                                key={o.id}
                                className={`p-2 rounded border ${
                                  o.is_correct
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900 font-semibold'
                                    : 'bg-slate-50 border-slate-200 text-slate-600'
                                }`}
                              >
                                {o.option_label}. {o.option_text}
                              </div>
                            ))}
                          </div>
                        )}
                        {ex.key?.explanation && (
                          <p className="text-[11px] text-slate-500 border-t border-slate-100 pt-2">
                            <strong>Key Explanation:</strong> {ex.key.explanation}
                          </p>
                        )}
                      </Card>
                    ))}
                  </div>
                )}

                {/* TAB 4: PREVIEW AS STUDENT */}
                {editorTab === 'preview' && (
                  <Card padding="lg" className="space-y-4">
                    <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-200 text-xs text-indigo-900">
                      <strong>Student Preview Mode:</strong> Viewing{' '}
                      <strong>{currentTopic.title}</strong> ({currentTopic.status}) as a student will see it once published. No student progress rows are modified.
                    </div>
                    {contentData.lesson ? (
                      <div className="space-y-4 text-sm text-slate-700">
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                            Introduction
                          </h3>
                          <p className="mt-1">{contentData.lesson.introduction}</p>
                        </div>
                        <div>
                          <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-600">
                            Concept & How It Works
                          </h3>
                          <p className="mt-1">{contentData.lesson.concept_explanation}</p>
                          <p className="mt-2 text-xs text-slate-600">
                            {contentData.lesson.how_it_works}
                          </p>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <pre className="p-3 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto">
                            {contentData.lesson.pseudocode}
                          </pre>
                          <pre className="p-3 rounded-lg bg-slate-950 text-emerald-100 text-xs font-mono overflow-x-auto">
                            {contentData.lesson.python_implementation}
                          </pre>
                        </div>
                      </div>
                    ) : (
                      <EmptyState
                        icon={BookOpen}
                        title="No Lesson Content Saved Yet"
                        description="Switch to the 13-Part Lesson tab or use AI Draft Assistant to author this lesson."
                      />
                    )}
                  </Card>
                )}
              </>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};

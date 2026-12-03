import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { EmptyState } from '../../components/ui/EmptyState';
import { ROUTES } from '../../constants/routes';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  Search,
  BookOpen,
  Code2,
  CheckCircle2,
  Circle,
  Clock,
  ArrowLeft,
  ArrowRight,
  Copy,
  Check,
  AlertCircle,
  Loader2,
  Terminal,
  Lightbulb,
  AlertTriangle,
  Play,
  ShieldAlert,
} from 'lucide-react';

interface TopicProgress {
  topic_id: string;
  status: 'not_started' | 'in_progress' | 'completed';
  lesson_read: boolean;
  lesson_read_at: string | null;
  started_at: string | null;
  last_accessed_at: string | null;
  completed_at: string | null;
  exercises_attempted_count: number;
  exercises_correct_count: number;
  exercises_completed_count: number;
  required_exercises_count: number;
}

interface CatalogTopic {
  id: string;
  slug: string;
  title: string;
  short_description: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  estimated_minutes: number;
  category_id: string;
  category_code: string;
  category_name: string;
  skill_code: string;
  skill_name: string;
  published_exercises_count: number;
  source_attribution: string;
  progress: TopicProgress;
}

const DIFFICULTY_LABEL: Record<string, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

const PROGRESS_LABEL: Record<string, { text: string; tone: string }> = {
  not_started: { text: 'Not Started', tone: 'text-slate-500' },
  in_progress: { text: 'In Progress', tone: 'text-amber-700' },
  completed: { text: 'Completed', tone: 'text-emerald-700' },
};

const EXERCISE_TYPE_LABELS: Record<string, string> = {
  multiple_choice: 'Multiple Choice',
  output_prediction: 'Output Prediction',
  code_reading: 'Code Reading',
  problem_solving: 'Manual Code-Practice',
};

export const StudentAlgorithmLearningPage: React.FC = () => {
  const { isAuthenticated, profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlTopicId = searchParams.get('topicId');
  const urlCategory = searchParams.get('category') || 'all';

  const [categories, setCategories] = useState<any[]>([]);
  const [topics, setTopics] = useState<CatalogTopic[]>([]);
  const [progressSummary, setProgressSummary] = useState<any | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<string>(urlCategory);
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [schemaMissing, setSchemaMissing] = useState(false);

  // Active topic detail workspace state
  const [activeDetail, setActiveDetail] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<string | null>(null);
  const [workspaceTab, setWorkspaceTab] = useState<'lesson' | 'practice'>('lesson');
  const [copiedBlock, setCopiedBlock] = useState<'pseudo' | 'python' | null>(null);
  const [markingRead, setMarkingRead] = useState(false);

  // Exercise interactive state
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [textAnswers, setTextAnswers] = useState<Record<string, string>>({});
  const [submittingExId, setSubmittingExId] = useState<string | null>(null);
  const [exerciseFeedback, setExerciseFeedback] = useState<Record<string, any>>({});
  const [exerciseError, setExerciseError] = useState<Record<string, string>>({});
  const [revealedSolution, setRevealedSolution] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (urlCategory) {
      setCategoryFilter(urlCategory);
    }
  }, [urlCategory]);

  const loadCatalog = useCallback(async () => {
    if (!isAuthenticated) return;
    if (profile?.role === 'admin') {
      setLoadingCatalog(false);
      return;
    }

    setLoadingCatalog(true);
    setCatalogError(null);
    setSchemaMissing(false);
    try {
      const [catRes, topRes, progRes] = await Promise.all([
        api.getLearningCategories(),
        api.getLearningTopics({}),
        api.getLearningProgressSummary(),
      ]);
      setCategories(catRes.data || []);
      setTopics(topRes.data || []);
      setProgressSummary(progRes.data || null);
    } catch (err: any) {
      if (err?.status === 503 || err?.code === 'DATABASE_UNAVAILABLE') {
        setSchemaMissing(true);
      }
      setCatalogError(err.message || 'Failed to load Algorithm Learning curriculum.');
    } finally {
      setLoadingCatalog(false);
    }
  }, [isAuthenticated, profile?.role]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const loadTopicDetail = useCallback(
    async (topicId: string) => {
      if (!isAuthenticated || profile?.role === 'admin') return;
      setLoadingDetail(true);
      setDetailError(null);
      setWorkspaceTab('lesson');
      try {
        const res = await api.getLearningTopicDetail(topicId);
        const detail = res.data;
        setActiveDetail(detail);

        // Hydrate prior latest attempts cleanly without fabricating
        const initOpts: Record<string, string> = {};
        const initText: Record<string, string> = {};
        const initFeedback: Record<string, any> = {};
        const initReveal: Record<string, boolean> = {};

        for (const ex of detail.exercises || []) {
          if (ex.latest_attempt) {
            if (ex.latest_attempt.submitted_option_id) {
              initOpts[ex.id] = ex.latest_attempt.submitted_option_id;
            }
            if (ex.latest_attempt.submitted_answer_text) {
              initText[ex.id] = ex.latest_attempt.submitted_answer_text;
            }
            initFeedback[ex.id] = {
              is_correct: ex.latest_attempt.is_correct,
              is_completed: ex.latest_attempt.is_completed,
              evaluation_mode: ex.evaluation_mode,
              explanation: ex.latest_attempt.feedback_explanation,
              reference_solution_python: ex.latest_attempt.reference_solution_python || null,
            };
            if (ex.latest_attempt.reference_solution_python) {
              initReveal[ex.id] = true;
            }
          }
        }
        setSelectedOptions(initOpts);
        setTextAnswers(initText);
        setExerciseFeedback(initFeedback);
        setRevealedSolution(initReveal);
        setExerciseError({});

        // Refresh catalog progress quietly so Continue Learning / counts remain accurate
        api
          .getLearningProgressSummary()
          .then((p) => setProgressSummary(p.data || null))
          .catch(() => {});
      } catch (err: any) {
        setDetailError(err.message || 'Failed to load structured lesson.');
      } finally {
        setLoadingDetail(false);
      }
    },
    [isAuthenticated, profile?.role]
  );

  useEffect(() => {
    if (urlTopicId) {
      loadTopicDetail(urlTopicId);
    } else {
      setActiveDetail(null);
    }
  }, [urlTopicId, loadTopicDetail]);

  const openTopic = (topicId: string) => {
    const next = new URLSearchParams(searchParams);
    next.set('topicId', topicId);
    setSearchParams(next);
  };

  const closeTopic = () => {
    const next = new URLSearchParams(searchParams);
    next.delete('topicId');
    setSearchParams(next);
    loadCatalog();
  };

  const handleCopy = (type: 'pseudo' | 'python', text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedBlock(type);
    setTimeout(() => setCopiedBlock(null), 1800);
  };

  const handleToggleLessonRead = async () => {
    if (!activeDetail?.topic?.id || !isAuthenticated) return;
    const nextRead = !activeDetail.progress?.lesson_read;
    setMarkingRead(true);
    try {
      const res = await api.updateLearningTopicProgress(activeDetail.topic.id, {
        mark_lesson_read: nextRead,
      });
      setActiveDetail((prev: any) => (prev ? { ...prev, progress: res.data } : prev));
    } catch (err: any) {
      setDetailError(err.message || 'Failed to update lesson read status.');
    } finally {
      setMarkingRead(false);
    }
  };

  const handleSubmitExercise = async (ex: any) => {
    if (!isAuthenticated) return;
    setSubmittingExId(ex.id);
    setExerciseError((prev) => ({ ...prev, [ex.id]: '' }));
    try {
      const hasOptions = Array.isArray(ex.options) && ex.options.length > 0;
      const payload = hasOptions
        ? { selected_option_id: selectedOptions[ex.id] || null }
        : { answer_text: textAnswers[ex.id] || '' };

      const res = await api.submitLearningExercise(ex.id, payload);
      const { attempt, progress } = res.data;

      setExerciseFeedback((prev) => ({
        ...prev,
        [ex.id]: attempt,
      }));
      if (attempt.reference_solution_python) {
        setRevealedSolution((prev) => ({ ...prev, [ex.id]: true }));
      }
      setActiveDetail((prev: any) => (prev ? { ...prev, progress } : prev));
    } catch (err: any) {
      setExerciseError((prev) => ({
        ...prev,
        [ex.id]: err.message || 'Failed to submit answer.',
      }));
    } finally {
      setSubmittingExId(null);
    }
  };

  // Admin switcher friendly message
  if (profile?.role === 'admin') {
    return (
      <div className="space-y-6">
        <PageHeader
          title="Algorithm Learning Module"
          description="Student learning environment strictly scoped to Data Structures and Algorithms."
          breadcrumbs={[
            { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
            { label: 'Algorithm Learning' },
          ]}
        />
        <Card padding="lg">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <ShieldAlert className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-sm font-bold text-slate-900">
                  Signed in as Administrator
                </h3>
                <p className="text-xs text-slate-600 mt-1 max-w-2xl leading-relaxed">
                  Student learning progress endpoints track individual student study records and are restricted to student accounts. Use the Algorithm Learning CMS to manage topics, lessons, exercises, and preview any lesson in Student Preview mode.
                </p>
              </div>
            </div>
            <Link to={ROUTES.ADMIN_ALGORITHM_LEARNING} className="shrink-0">
              <Button variant="primary" size="sm" rightIcon={<ArrowRight className="w-4 h-4" />}>
                Open Algorithm Learning CMS
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  // Filter topics in catalog mode
  const filteredTopics = topics.filter((t) => {
    if (categoryFilter !== 'all') {
      const cf = categoryFilter.toLowerCase();
      const match =
        t.category_code.toLowerCase() === cf ||
        t.category_name.toLowerCase() === cf ||
        t.category_id === categoryFilter;
      if (!match) return false;
    }
    if (difficultyFilter !== 'all' && t.difficulty !== difficultyFilter) return false;
    if (statusFilter !== 'all' && t.progress.status !== statusFilter) return false;
    if (search.trim()) {
      const q = search.trim().toLowerCase();
      return (
        t.title.toLowerCase().includes(q) ||
        t.short_description.toLowerCase().includes(q) ||
        t.category_name.toLowerCase().includes(q)
      );
    }
    return true;
  });

  // ============================================================================
  // TOPIC LESSON + PRACTICE WORKSPACE VIEW
  // ============================================================================
  if (urlTopicId) {
    const topic = activeDetail?.topic;
    const lesson = activeDetail?.lesson;
    const exercises: any[] = activeDetail?.exercises || [];
    const progress: TopicProgress | undefined = activeDetail?.progress;
    const relatedTopics: any[] = activeDetail?.related_topics || [];

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={closeTopic}
            >
              All Topics
            </Button>
            {topic && (
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-semibold text-indigo-700">{topic.category_name}</span>
                  <span>·</span>
                  <span>Skill: {topic.skill_name}</span>
                  <span>·</span>
                  <span>{DIFFICULTY_LABEL[topic.difficulty] || topic.difficulty}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">{topic.estimated_minutes} min</span>
                </div>
                <h1 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mt-0.5">
                  {topic.title}
                </h1>
              </div>
            )}
          </div>

          {progress && (
            <div className="flex items-center gap-3">
              <div className="text-right">
                <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                  Topic Status
                </p>
                <p
                  className={`text-xs font-bold flex items-center justify-end gap-1.5 ${
                    PROGRESS_LABEL[progress.status]?.tone || 'text-slate-700'
                  }`}
                >
                  {progress.status === 'completed' ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-amber-600" />
                  )}
                  <span>{PROGRESS_LABEL[progress.status]?.text || progress.status}</span>
                </p>
              </div>
              <Button
                variant={progress.lesson_read ? 'outline' : 'primary'}
                size="sm"
                isLoading={markingRead}
                leftIcon={
                  progress.lesson_read ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Check className="w-4 h-4" />
                  )
                }
                onClick={handleToggleLessonRead}
              >
                {progress.lesson_read ? 'Lesson Read' : 'Mark Lesson Read'}
              </Button>
            </div>
          )}
        </div>

        {detailError && (
          <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{detailError}</span>
          </div>
        )}

        {loadingDetail ? (
          <Card padding="lg">
            <div className="py-16 flex items-center justify-center gap-3 text-sm text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
              <span>Loading structured Computer Science lesson and practice exercises...</span>
            </div>
          </Card>
        ) : activeDetail ? (
          <>
            {/* Completion Rule Checklist Bar */}
            {progress && (
              <div className="p-4 rounded-xl bg-slate-100/80 border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                <div className="flex flex-wrap items-center gap-4 text-slate-700">
                  <span className="font-semibold text-slate-900">Completion Checklist:</span>
                  <span className="flex items-center gap-1.5">
                    {progress.lesson_read ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400" />
                    )}
                    <span>1. Mark lesson as read</span>
                  </span>
                  <span className="flex items-center gap-1.5 font-mono tabular-nums">
                    {progress.exercises_completed_count >= progress.required_exercises_count ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Circle className="w-4 h-4 text-slate-400" />
                    )}
                    <span>
                      2. Practice completed: {progress.exercises_completed_count} /{' '}
                      {progress.required_exercises_count}
                    </span>
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  Opening a topic sets it In Progress; both steps above are required to complete it.
                </p>
              </div>
            )}

            {/* Segmented Mode Switcher */}
            <div className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setWorkspaceTab('lesson')}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap ${
                  workspaceTab === 'lesson'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Structured Lesson</span>
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceTab('practice')}
                className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors flex items-center gap-2 whitespace-nowrap ${
                  workspaceTab === 'practice'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Practice Exercises ({exercises.length})</span>
              </button>
            </div>

            {workspaceTab === 'lesson' ? (
              lesson ? (
                <div className="space-y-6">
                  {/* 1. Introduction & 2. Learning Objectives */}
                  <Card padding="lg">
                    <div className="space-y-4">
                      <div>
                        <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-1.5">
                          1. Introduction & Motivation
                        </h2>
                        <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                          {lesson.introduction}
                        </p>
                      </div>

                      {Array.isArray(lesson.learning_objectives) &&
                        lesson.learning_objectives.length > 0 && (
                          <div className="pt-4 border-t border-slate-100">
                            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
                              2. Learning Objectives
                            </h3>
                            <ul className="grid grid-cols-1 md:grid-cols-2 gap-2">
                              {lesson.learning_objectives.map((obj: string, i: number) => (
                                <li
                                  key={i}
                                  className="flex items-start gap-2 text-xs text-slate-700 leading-relaxed"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                                  <span>{obj}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                    </div>
                  </Card>

                  {/* 3. Concept Explanation & 4. How It Works */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card padding="md">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2">
                        3. Core Concept Explanation
                      </h2>
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {lesson.concept_explanation}
                      </p>
                    </Card>
                    <Card padding="md">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-2">
                        4. How It Works Internally
                      </h2>
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {lesson.how_it_works}
                      </p>
                    </Card>
                  </div>

                  {/* 5. Step-by-Step Explanation */}
                  {Array.isArray(lesson.step_by_step_explanation) &&
                    lesson.step_by_step_explanation.length > 0 && (
                      <Card padding="lg">
                        <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-4">
                          5. Step-by-Step Execution Breakdown
                        </h2>
                        <div className="space-y-3">
                          {lesson.step_by_step_explanation.map((step: any, idx: number) => (
                            <div
                              key={idx}
                              className="flex items-start gap-3.5 p-3.5 rounded-lg bg-slate-50 border border-slate-200/80"
                            >
                              <div className="w-6 h-6 rounded-md bg-indigo-600 text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                                {step.step_number || idx + 1}
                              </div>
                              <div>
                                <h4 className="text-xs font-bold text-slate-900">{step.title}</h4>
                                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                                  {step.detail}
                                </p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}

                  {/* 6. Pseudocode & 7. Python 3 Implementation */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card padding="none" className="overflow-hidden">
                      <div className="px-4 py-3 bg-slate-900 text-slate-100 flex items-center justify-between border-b border-slate-800">
                        <span className="text-xs font-semibold tracking-wide">
                          6. Standard Pseudocode
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('pseudo', lesson.pseudocode || '')}
                          className="text-[11px] text-slate-300 hover:text-white flex items-center gap-1"
                        >
                          {copiedBlock === 'pseudo' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-4 bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                        {lesson.pseudocode}
                      </pre>
                    </Card>

                    <Card padding="none" className="overflow-hidden">
                      <div className="px-4 py-3 bg-slate-900 text-slate-100 flex items-center justify-between border-b border-slate-800">
                        <span className="text-xs font-semibold tracking-wide">
                          7. Python 3 Implementation
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy('python', lesson.python_implementation || '')}
                          className="text-[11px] text-slate-300 hover:text-white flex items-center gap-1"
                        >
                          {copiedBlock === 'python' ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-400" />
                              <span>Copied</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy</span>
                            </>
                          )}
                        </button>
                      </div>
                      <pre className="p-4 bg-slate-950 text-emerald-100 text-xs font-mono overflow-x-auto leading-relaxed">
                        {lesson.python_implementation}
                      </pre>
                    </Card>
                  </div>

                  {/* 8. Worked Example */}
                  {lesson.worked_example && lesson.worked_example.input && (
                    <Card padding="lg">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-1">
                        8. Worked Example
                      </h2>
                      <h3 className="text-sm font-bold text-slate-900 mb-3">
                        {lesson.worked_example.title || 'Trace Example'}
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                            Input
                          </span>
                          <code className="text-xs font-mono text-slate-900 break-all">
                            {lesson.worked_example.input}
                          </code>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                            Expected Output
                          </span>
                          <code className="text-xs font-mono text-emerald-800 font-semibold break-all">
                            {lesson.worked_example.expected_output}
                          </code>
                        </div>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {lesson.worked_example.walkthrough}
                      </p>
                    </Card>
                  )}

                  {/* 9. Time Complexity & 10. Space Complexity */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                    <Card padding="md" className="lg:col-span-2">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-3">
                        9. Time Complexity Analysis
                      </h2>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 block">
                            Best Case
                          </span>
                          <span className="text-sm font-mono font-bold text-slate-900 tabular-nums mt-1 block">
                            {lesson.time_complexity?.best || '—'}
                          </span>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 block">
                            Average Case
                          </span>
                          <span className="text-sm font-mono font-bold text-slate-900 tabular-nums mt-1 block">
                            {lesson.time_complexity?.average || '—'}
                          </span>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 block">
                            Worst Case
                          </span>
                          <span className="text-sm font-mono font-bold text-slate-900 tabular-nums mt-1 block">
                            {lesson.time_complexity?.worst || '—'}
                          </span>
                        </div>
                      </div>
                      {lesson.time_complexity?.notes && (
                        <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                          {lesson.time_complexity.notes}
                        </p>
                      )}
                    </Card>

                    <Card padding="md">
                      <h2 className="text-xs font-bold uppercase tracking-wider text-indigo-600 mb-3">
                        10. Space Complexity
                      </h2>
                      <div className="space-y-3">
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 block">
                            Auxiliary Space
                          </span>
                          <span className="text-sm font-mono font-bold text-slate-900 tabular-nums mt-1 block">
                            {lesson.space_complexity?.auxiliary || '—'}
                          </span>
                        </div>
                        <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                          <span className="text-[10px] uppercase tracking-wider font-semibold text-slate-500 block">
                            Total Space
                          </span>
                          <span className="text-sm font-mono font-bold text-slate-900 tabular-nums mt-1 block">
                            {lesson.space_complexity?.total || '—'}
                          </span>
                        </div>
                      </div>
                      {lesson.space_complexity?.notes && (
                        <p className="text-xs text-slate-600 mt-3 leading-relaxed">
                          {lesson.space_complexity.notes}
                        </p>
                      )}
                    </Card>
                  </div>

                  {/* 11. Common Mistakes & Important Observations */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                    <Card padding="md">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-rose-700 mb-3">
                        <AlertTriangle className="w-4 h-4" />
                        <span>11. Common Mistakes & Pitfalls</span>
                      </div>
                      <ul className="space-y-2">
                        {(lesson.common_mistakes || []).map((m: string, idx: number) => (
                          <li key={idx} className="text-xs text-slate-700 leading-relaxed flex gap-2">
                            <span className="font-mono text-rose-600 font-bold">•</span>
                            <span>{m}</span>
                          </li>
                        ))}
                      </ul>
                    </Card>

                    <Card padding="md">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-700 mb-3">
                        <Lightbulb className="w-4 h-4" />
                        <span>12. Important Observations</span>
                      </div>
                      <ul className="space-y-2">
                        {(lesson.important_observations || []).map((obs: string, idx: number) => (
                          <li key={idx} className="text-xs text-slate-700 leading-relaxed flex gap-2">
                            <span className="font-mono text-amber-600 font-bold">•</span>
                            <span>{obs}</span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  </div>

                  {/* 13. Prerequisites / Related Topics & Footer CTA */}
                  <Card padding="md">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-1.5">
                          13. Prerequisites & Related Published Topics
                        </h3>
                        {relatedTopics.length > 0 ? (
                          <div className="flex flex-wrap gap-2">
                            {relatedTopics.map((rel: any) => (
                              <button
                                key={rel.id}
                                type="button"
                                onClick={() => openTopic(rel.id)}
                                className="text-xs font-semibold text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 px-3 py-1 rounded-md transition-colors"
                              >
                                {rel.title} ({rel.relationship_type})
                              </button>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-500">
                            Foundational standalone topic — no prior prerequisites required.
                          </p>
                        )}
                        <p className="text-[11px] text-slate-400 mt-2">
                          Source: {lesson.source_provenance || topic?.source_attribution}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!progress?.lesson_read && (
                          <Button
                            variant="outline"
                            size="sm"
                            isLoading={markingRead}
                            onClick={handleToggleLessonRead}
                          >
                            Mark Lesson Read
                          </Button>
                        )}
                        <Button
                          variant="primary"
                          size="sm"
                          rightIcon={<ArrowRight className="w-4 h-4" />}
                          onClick={() => setWorkspaceTab('practice')}
                        >
                          Practice Exercises ({exercises.length})
                        </Button>
                      </div>
                    </div>
                  </Card>
                </div>
              ) : (
                <EmptyState
                  icon={BookOpen}
                  title="Structured Lesson Not Yet Authored"
                  description="An administrator has not finalized the structured lesson content for this topic yet."
                />
              )
            ) : (
              /* PRACTICE EXERCISES WORKSPACE */
              <div className="space-y-5">
                {exercises.length === 0 ? (
                  <EmptyState
                    icon={Terminal}
                    title="No Published Exercises Available"
                    description="No practice exercises have been published for this topic yet."
                  />
                ) : (
                  exercises.map((ex: any, index: number) => {
                    const feedback = exerciseFeedback[ex.id];
                    const errMsg = exerciseError[ex.id];
                    const hasOptions = Array.isArray(ex.options) && ex.options.length > 0;
                    const isManual = ex.evaluation_mode === 'manual_practice';

                    return (
                      <Card key={ex.id} padding="lg">
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 mb-4 border-b border-slate-100">
                          <div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                              <span className="font-mono font-bold text-slate-700">
                                Exercise {index + 1}
                              </span>
                              <span>·</span>
                              <span className="font-semibold text-indigo-700">
                                {EXERCISE_TYPE_LABELS[ex.exercise_type] || ex.exercise_type}
                              </span>
                              <span>·</span>
                              <span className="capitalize">{ex.difficulty}</span>
                              <span>·</span>
                              <span>
                                {isManual ? 'Manual Practice' : 'Deterministic Key Check'}
                              </span>
                            </div>
                            <h3 className="text-base font-bold text-slate-900">{ex.title}</h3>
                          </div>

                          {feedback && (
                            <span
                              className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
                                feedback.evaluation_mode === 'manual_practice'
                                  ? 'bg-sky-50 text-sky-800 border-sky-200'
                                  : feedback.is_correct
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-rose-50 text-rose-800 border-rose-200'
                              }`}
                            >
                              {feedback.evaluation_mode === 'manual_practice'
                                ? 'Practice Recorded'
                                : feedback.is_correct
                                ? 'Correct'
                                : 'Incorrect — Review Explanation'}
                            </span>
                          )}
                        </div>

                        <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line mb-4">
                          {ex.question_statement}
                        </p>

                        {ex.code_snippet && (
                          <pre className="p-4 mb-4 rounded-lg bg-slate-950 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed">
                            {ex.code_snippet}
                          </pre>
                        )}

                        {ex.input_format && (
                          <div className="mb-4 p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                            <span className="font-bold text-slate-900">Input / Expected Signature: </span>
                            <span className="font-mono">{ex.input_format}</span>
                          </div>
                        )}

                        {Array.isArray(ex.sample_cases) && ex.sample_cases.length > 0 && (
                          <div className="mb-4 space-y-2">
                            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                              Sample Cases
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {ex.sample_cases.map((sc: any, scIdx: number) => (
                                <div
                                  key={scIdx}
                                  className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs font-mono space-y-1"
                                >
                                  <div>
                                    <span className="text-slate-500">Input: </span>
                                    <span className="text-slate-900">{sc.input}</span>
                                  </div>
                                  <div>
                                    <span className="text-slate-500">Output: </span>
                                    <span className="text-emerald-800 font-semibold">
                                      {sc.expected_output}
                                    </span>
                                  </div>
                                  {sc.explanation && (
                                    <p className="font-sans text-[11px] text-slate-600 pt-1">
                                      {sc.explanation}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Interactive Answer Area */}
                        {hasOptions ? (
                          <div className="space-y-2.5 mb-4">
                            {ex.options.map((opt: any) => {
                              const checked = selectedOptions[ex.id] === opt.id;
                              return (
                                <label
                                  key={opt.id}
                                  className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors text-xs ${
                                    checked
                                      ? 'border-indigo-500 bg-indigo-50/70 text-slate-900'
                                      : 'border-slate-200 bg-white hover:bg-slate-50 text-slate-700'
                                  }`}
                                >
                                  <input
                                    type="radio"
                                    name={`ex-${ex.id}`}
                                    checked={checked}
                                    onChange={() =>
                                      setSelectedOptions((prev) => ({ ...prev, [ex.id]: opt.id }))
                                    }
                                    className="mt-0.5 text-indigo-600 focus:ring-indigo-500"
                                  />
                                  <span className="font-mono font-bold text-slate-900 shrink-0">
                                    {opt.option_label}.
                                  </span>
                                  <span className="leading-relaxed">{opt.option_text}</span>
                                </label>
                              );
                            })}
                          </div>
                        ) : isManual ? (
                          <div className="mb-4 space-y-2">
                            <div className="p-3 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-950">
                              <span className="font-bold">Manual Code-Practice Mode:</span> Write your Python implementation or algorithm outline below to record self-practice and unlock the verified reference Python solution. CareerPath AI does not execute arbitrary submitted code in a compiler sandbox.
                            </div>
                            <textarea
                              rows={6}
                              value={textAnswers[ex.id] || ''}
                              onChange={(e) =>
                                setTextAnswers((prev) => ({ ...prev, [ex.id]: e.target.value }))
                              }
                              placeholder="def solve(...):&#10;    # Draft your Python 3 solution or approach here"
                              className="w-full rounded-lg border border-slate-300 bg-slate-950 text-slate-100 p-3 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>
                        ) : (
                          <div className="mb-4">
                            <Input
                              label="Predicted Output"
                              value={textAnswers[ex.id] || ''}
                              onChange={(e) =>
                                setTextAnswers((prev) => ({ ...prev, [ex.id]: e.target.value }))
                              }
                              placeholder="Enter exact predicted output..."
                            />
                          </div>
                        )}

                        {errMsg && (
                          <p className="text-xs text-rose-600 font-medium mb-3">{errMsg}</p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <Button
                            variant="primary"
                            size="sm"
                            isLoading={submittingExId === ex.id}
                            leftIcon={<Play className="w-3.5 h-3.5" />}
                            onClick={() => handleSubmitExercise(ex)}
                          >
                            {isManual
                              ? feedback
                                ? 'Update Recorded Practice'
                                : 'Record Practice & Reveal Reference Solution'
                              : feedback
                              ? 'Re-Check Answer'
                              : 'Submit & Check Answer'}
                          </Button>
                          <span className="text-[11px] text-slate-400">
                            {ex.source_provenance}
                          </span>
                        </div>

                        {feedback && (
                          <div
                            className={`mt-4 p-4 rounded-xl border text-xs space-y-2 ${
                              feedback.evaluation_mode === 'manual_practice'
                                ? 'bg-sky-50/70 border-sky-200 text-sky-950'
                                : feedback.is_correct
                                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-950'
                                : 'bg-rose-50/80 border-rose-200 text-rose-950'
                            }`}
                          >
                            <div className="font-bold">
                              {feedback.evaluation_mode === 'manual_practice'
                                ? 'Self-Practice Recorded (Manual Code-Practice — Not Auto-Executed)'
                                : feedback.is_correct
                                ? 'Correct! Verified against stored answer key.'
                                : `Not quite right.${
                                    feedback.correct_option_label
                                      ? ` Correct option: ${feedback.correct_option_label}.`
                                      : ''
                                  }`}
                            </div>
                            <p className="leading-relaxed">{feedback.explanation}</p>

                            {feedback.reference_solution_python && (
                              <div className="pt-2">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setRevealedSolution((prev) => ({
                                      ...prev,
                                      [ex.id]: !prev[ex.id],
                                    }))
                                  }
                                  className="text-xs font-semibold text-indigo-700 hover:underline mb-2"
                                >
                                  {revealedSolution[ex.id]
                                    ? 'Hide Reference Python 3 Solution'
                                    : 'Show Reference Python 3 Solution'}
                                </button>
                                {revealedSolution[ex.id] && (
                                  <pre className="p-3 rounded-lg bg-slate-950 text-emerald-100 text-xs font-mono overflow-x-auto leading-relaxed">
                                    {feedback.reference_solution_python}
                                  </pre>
                                )}
                              </div>
                            )}
                          </div>
                        )}
                      </Card>
                    );
                  })
                )}
              </div>
            )}
          </>
        ) : null}
      </div>
    );
  }

  // ============================================================================
  // TOPIC CATALOG & PROGRESS DASHBOARD VIEW
  // ============================================================================
  const totals = progressSummary?.totals;
  const lastAccessed = progressSummary?.last_accessed_topic;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Algorithm Learning Module"
        description="Structured Computer Science lessons, pseudocode, Python 3 implementations, complexity breakdowns, and practice exercises under Data Structures and Algorithms."
        breadcrumbs={[
          { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
          { label: 'Algorithm Learning' },
        ]}
      />

      {schemaMissing ? (
        <Card padding="lg">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-2 text-xs text-slate-700 leading-relaxed">
              <h3 className="text-sm font-bold text-slate-900">
                Local SQLite Schema Initialization Required
              </h3>
              <p>{catalogError}</p>
              <p className="text-slate-500">
                Run{' '}
                <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">
                  npm run db:init
                </code>{' '}
                in your terminal to initialize the local SQLite database and seed the 21 curated CS topics.
              </p>
            </div>
          </div>
        </Card>
      ) : catalogError ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-800">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{catalogError}</span>
        </div>
      ) : null}

      {/* Real DB-backed Learning Progress KPI Row */}
      {!loadingCatalog && !schemaMissing && totals && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Card padding="sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Topics Completed
            </span>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {totals.topics_completed} / {totals.total_published_topics}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {totals.overall_completion_percentage}% curriculum completed
            </p>
          </Card>

          <Card padding="sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Topics In Progress
            </span>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {Math.max(0, totals.topics_started - totals.topics_completed)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {totals.topics_started} total topic(s) opened
            </p>
          </Card>

          <Card padding="sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Exercise Submissions
            </span>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {totals.total_exercise_submissions}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Saved across published topics
            </p>
          </Card>

          <Card padding="sm">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Objective Accuracy
            </span>
            <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1">
              {totals.objective_correct_submissions + totals.objective_incorrect_submissions > 0
                ? `${Math.round(
                    (totals.objective_correct_submissions /
                      (totals.objective_correct_submissions +
                        totals.objective_incorrect_submissions)) *
                      100
                  )}%`
                : '—'}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {totals.objective_correct_submissions} correct /{' '}
              {totals.objective_incorrect_submissions} incorrect
            </p>
          </Card>
        </div>
      )}

      {/* Continue Learning Shortcut (shown only when real last_accessed_topic exists) */}
      {lastAccessed && (
        <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-700">
              Continue Learning
            </p>
            <p className="text-sm font-bold text-slate-900 mt-0.5">
              {lastAccessed.title}
            </p>
            <p className="text-xs text-slate-600">
              {lastAccessed.category_name} · Last accessed{' '}
              {new Date(lastAccessed.last_accessed_at).toLocaleString()}
            </p>
          </div>
          <Button
            variant="primary"
            size="sm"
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={() => openTopic(lastAccessed.id)}
          >
            Resume Topic
          </Button>
        </div>
      )}

      {/* Filter Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        {/* Category Segmented Tabs */}
        <div className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200 overflow-x-auto">
          <button
            type="button"
            onClick={() => setCategoryFilter('all')}
            className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
              categoryFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All Domains ({topics.length})
          </button>
          {categories.map((cat) => {
            const isSelected =
              categoryFilter.toLowerCase() === cat.category_code.toLowerCase() ||
              categoryFilter.toLowerCase() === cat.name.toLowerCase();
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.category_code)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat.name} ({cat.topic_count ?? 0})
              </button>
            );
          })}
        </div>

        {/* Search & Secondary Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="w-56">
            <Input
              placeholder="Search topics..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              leftIcon={<Search className="w-4 h-4 text-slate-400" />}
            />
          </div>

          <select
            value={difficultyFilter}
            onChange={(e) => setDifficultyFilter(e.target.value)}
            aria-label="Filter by difficulty"
            className="h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Levels</option>
            <option value="beginner">Beginner</option>
            <option value="intermediate">Intermediate</option>
            <option value="advanced">Advanced</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter by completion status"
            className="h-10 px-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">All Progress</option>
            <option value="not_started">Not Started</option>
            <option value="in_progress">In Progress</option>
            <option value="completed">Completed</option>
          </select>
        </div>
      </div>

      {/* Topic Grid */}
      {loadingCatalog ? (
        <Card padding="lg">
          <div className="py-12 flex items-center justify-center gap-2.5 text-sm text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin text-indigo-600" />
            <span>Loading Data Structures & Algorithms curriculum...</span>
          </div>
        </Card>
      ) : filteredTopics.length === 0 ? (
        <EmptyState
          icon={Code2}
          title="No Matching Topics Found"
          description="Try clearing your search or filter selections to browse all published Data Structures and Algorithms lessons."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTopics.map((topic) => {
            const statusInfo = PROGRESS_LABEL[topic.progress.status] || PROGRESS_LABEL.not_started;
            return (
              <Card
                key={topic.id}
                padding="md"
                interactive
                onClick={() => openTopic(topic.id)}
                className="flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px] mb-2">
                    <span className="font-semibold text-indigo-700">{topic.category_name}</span>
                    <span className={`font-semibold flex items-center gap-1 ${statusInfo.tone}`}>
                      {topic.progress.status === 'completed' && (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      )}
                      <span>{statusInfo.text}</span>
                    </span>
                  </div>

                  <h3 className="text-base font-bold text-slate-900 tracking-tight">
                    {topic.title}
                  </h3>
                  <p className="text-xs text-slate-600 leading-relaxed mt-1.5 line-clamp-2">
                    {topic.short_description}
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-slate-100 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                    <span>
                      {DIFFICULTY_LABEL[topic.difficulty]} · {topic.estimated_minutes}m
                    </span>
                    <span>
                      {topic.progress.exercises_completed_count}/
                      {topic.progress.required_exercises_count} req ({topic.published_exercises_count}{' '}
                      total Qs)
                    </span>
                  </div>

                  <div className="flex items-center justify-between text-xs font-semibold text-indigo-600">
                    <span>Open Lesson & Practice</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};

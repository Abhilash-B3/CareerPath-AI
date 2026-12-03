import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { ROUTES } from '../../constants/routes';
import { APPROVED_SKILLS } from '../../constants/skills';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import {
  AssessmentInstructionsScreen,
  AvailableAssessmentItem,
} from '../../components/assessment/AssessmentInstructionsScreen';
import { AssessmentQuestionCard } from '../../components/assessment/AssessmentQuestionCard';
import { MultipleChoiceAnswerSelection } from '../../components/assessment/MultipleChoiceAnswerSelection';
import { AssessmentProgressIndicator } from '../../components/assessment/AssessmentProgressIndicator';
import { QuestionNavigationPanel } from '../../components/assessment/QuestionNavigationPanel';
import { TimerDisplay } from '../../components/assessment/TimerDisplay';
import { SubmissionConfirmationDialog } from '../../components/assessment/SubmissionConfirmationDialog';
import {
  AssessmentResultSummary,
  GradedAttemptResult,
} from '../../components/assessment/AssessmentResultSummary';
import { ApprovedSkillId } from '../../types';
import {
  ArrowLeft,
  ArrowRight,
  Flag,
  Send,
  CheckCircle2,
  AlertCircle,
  Loader2,
  RotateCcw,
} from 'lucide-react';

interface ActiveAttemptQuestion {
  assessment_question_id: string;
  display_order: number;
  skill_id: string;
  skill_code: string;
  skill_name: string;
  topic_name: string | null;
  difficulty: 'easy' | 'medium' | 'hard';
  question_text: string;
  marks: number;
  selected_option_id: string | null;
  selected_option_label: string | null;
  answered_at: string | null;
  options: Array<{
    id: string;
    option_label: string;
    option_text: string;
    display_order: number;
  }>;
}

interface ActiveAttemptData {
  attempt_id: string;
  assessment_id: string;
  assessment_name: string;
  attempt_type: string;
  status: string;
  duration_minutes: number;
  passing_percentage: number;
  started_at: string;
  deadline_at: string;
  server_time: string;
  remaining_seconds: number;
  total_questions: number;
  attempted_questions: number;
  total_marks: number;
  questions: ActiveAttemptQuestion[];
}

function mapSkillCodeToApprovedId(skillCode: string, skillName: string): ApprovedSkillId {
  const byCode = APPROVED_SKILLS.find((s) => s.code === skillCode);
  if (byCode) return byCode.id;
  const byName = APPROVED_SKILLS.find(
    (s) => s.name.toLowerCase() === (skillName || '').toLowerCase()
  );
  return byName ? byName.id : 'python';
}

export const StudentAssessmentsPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [mode, setMode] = useState<'instructions' | 'active_test' | 'results'>('instructions');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Directory State
  const [assessments, setAssessments] = useState<AvailableAssessmentItem[]>([]);
  const [bankReady, setBankReady] = useState(true);
  const [bankShortageSummary, setBankShortageSummary] = useState<string | null>(null);
  const [startingId, setStartingId] = useState<string | null>(null);

  // Active Attempt State
  const [activeAttempt, setActiveAttempt] = useState<ActiveAttemptData | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string | null>>({});
  const [flaggedIndices, setFlaggedIndices] = useState<number[]>([]);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [saveErrorMsg, setSaveErrorMsg] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  // Clock Synchronization Refs
  const deadlineMsRef = useRef<number>(0);
  const serverOffsetMsRef = useRef<number>(0);
  const autoFinalizingRef = useRef<boolean>(false);

  // Submission & Result State
  const [showSubmitModal, setShowSubmitModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [gradedResult, setGradedResult] = useState<GradedAttemptResult | null>(null);

  const hydrateActiveAttempt = useCallback((attempt: ActiveAttemptData) => {
    setActiveAttempt(attempt);
    const initialAnswers: Record<string, string | null> = {};
    for (const q of attempt.questions) {
      if (q.selected_option_id) {
        initialAnswers[q.assessment_question_id] = q.selected_option_id;
      }
    }
    setAnswers(initialAnswers);
    setCurrentIdx(0);
    setFlaggedIndices([]);
    setSaveState('idle');
    setSaveErrorMsg(null);
    autoFinalizingRef.current = false;

    const serverNowMs = Date.parse(attempt.server_time);
    const deadlineMs = Date.parse(attempt.deadline_at);
    serverOffsetMsRef.current = Number.isFinite(serverNowMs) ? serverNowMs - Date.now() : 0;
    deadlineMsRef.current = Number.isFinite(deadlineMs)
      ? deadlineMs
      : Date.now() + attempt.remaining_seconds * 1000;
    setRemainingSeconds(
      Math.max(0, Math.floor((deadlineMsRef.current - (Date.now() + serverOffsetMsRef.current)) / 1000))
    );
    setMode('active_test');
  }, []);

  const loadDirectoryAndActive = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);

    try {
      const resultIdParam = searchParams.get('resultAttemptId');
      if (resultIdParam) {
        const res = await api.getAttemptResult(resultIdParam, true);
        if (res.success && res.data) {
          setGradedResult(res.data);
          setMode('results');
          setLoading(false);
          return;
        }
      }

      const [activeRes, listRes] = await Promise.all([
        api.getActiveAttempt(),
        api.getStudentAssessments(),
      ]);

      if (listRes.success) {
        setAssessments(listRes.data || []);
        setBankReady(listRes.bank_readiness?.is_ready ?? true);
        setBankShortageSummary(listRes.bank_readiness?.shortage_summary ?? null);
      }

      if (activeRes.success && activeRes.data && activeRes.data.status === 'in_progress') {
        hydrateActiveAttempt(activeRes.data);
      } else {
        setActiveAttempt(null);
        setMode('instructions');
      }
    } catch (err: any) {
      setError(err.message || 'Unable to load assessment state.');
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated, searchParams, hydrateActiveAttempt]);

  useEffect(() => {
    loadDirectoryAndActive();
  }, [loadDirectoryAndActive]);

  const handleFinalizeAttempt = useCallback(
    async (attemptId: string) => {
      if (!isAuthenticated) return;
      setIsSubmitting(true);
      setError(null);
      try {
        const res = await api.submitAttempt(attemptId);
        if (res.success && res.data) {
          setGradedResult(res.data);
          setActiveAttempt(null);
          setShowSubmitModal(false);
          setMode('results');
        }
      } catch (err: any) {
        setError(err.message || 'Failed to finalize assessment attempt.');
      } finally {
        setIsSubmitting(false);
      }
    },
    [isAuthenticated]
  );

  // Authoritative Countdown Ticker synced to server deadline
  useEffect(() => {
    if (mode !== 'active_test' || !activeAttempt) return;

    const timer = window.setInterval(() => {
      const adjustedNow = Date.now() + serverOffsetMsRef.current;
      const secs = Math.max(0, Math.floor((deadlineMsRef.current - adjustedNow) / 1000));
      setRemainingSeconds(secs);

      if (secs <= 0 && !autoFinalizingRef.current) {
        autoFinalizingRef.current = true;
        handleFinalizeAttempt(activeAttempt.attempt_id);
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [mode, activeAttempt, handleFinalizeAttempt]);

  const handleStartAssessment = async (assessmentId: string) => {
    if (!isAuthenticated) return;
    setStartingId(assessmentId);
    setError(null);
    try {
      const res = await api.startAssessment(assessmentId);
      if (res.success && res.data) {
        hydrateActiveAttempt(res.data);
      }
    } catch (err: any) {
      setError(err.message || 'Failed to start assessment.');
    } finally {
      setStartingId(null);
    }
  };

  const handleResumeAttempt = async (attemptId: string) => {
    if (!isAuthenticated) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAttemptState(attemptId);
      if (res.success && res.data) {
        if (res.data.status === 'in_progress') {
          hydrateActiveAttempt(res.data);
        } else {
          const resultRes = await api.getAttemptResult(attemptId, true);
          setGradedResult(resultRes.data);
          setMode('results');
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to resume attempt.');
    } finally {
      setLoading(false);
    }
  };

  const persistAnswer = async (questionId: string, optionId: string | null) => {
    if (!isAuthenticated || !activeAttempt) return;
    setAnswers((prev) => {
      const next = { ...prev };
      if (optionId === null) {
        delete next[questionId];
      } else {
        next[questionId] = optionId;
      }
      return next;
    });
    setSaveState('saving');
    setSaveErrorMsg(null);

    try {
      await api.saveAttemptAnswer(activeAttempt.attempt_id, questionId, optionId);
      setSaveState('saved');
    } catch (err: any) {
      if (err.code === 'ATTEMPT_EXPIRED' || err.code === 'ATTEMPT_FINALIZED') {
        setSaveState('idle');
        await handleFinalizeAttempt(activeAttempt.attempt_id);
        return;
      }
      setSaveState('error');
      setSaveErrorMsg(err.message || 'Answer save failed. Please retry.');
    }
  };

  const handleToggleFlag = () => {
    setFlaggedIndices((prev) =>
      prev.includes(currentIdx) ? prev.filter((i) => i !== currentIdx) : [...prev, currentIdx]
    );
  };

  const questions = activeAttempt?.questions || [];
  const totalQuestions = questions.length;
  const currentQuestion = questions[currentIdx];

  const answeredIndices = questions
    .map((q, idx) => (answers[q.assessment_question_id] ? idx : -1))
    .filter((idx) => idx >= 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Skill Assessment Diagnostic"
        description="Standardized technical examination rigorously enforcing 8 to 10 approved questions across all 6 core domains (48 to 60 questions total)."
        breadcrumbs={[
          { label: 'Student Portal', href: ROUTES.STUDENT_DASHBOARD },
          { label: 'Assessments' },
        ]}
      />

      {loading && (
        <Card padding="lg">
          <div className="py-10 flex flex-col items-center justify-center gap-3 text-slate-600 text-sm">
            <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
            <span>Synchronizing assessment session with local SQLite server...</span>
          </div>
        </Card>
      )}

      {/* Screen 1: Assessment Directory & Instructions */}
      {!loading && mode === 'instructions' && (
        <AssessmentInstructionsScreen
          assessments={assessments}
          loading={loading}
          error={error}
          startingId={startingId}
          bankReady={bankReady}
          bankShortageSummary={bankShortageSummary}
          onStartAssessment={handleStartAssessment}
          onResumeAttempt={handleResumeAttempt}
        />
      )}

      {/* Screen 2: Live Timed Assessment Session */}
      {!loading && mode === 'active_test' && activeAttempt && currentQuestion && (
        <div className="space-y-4">
          {error && (
            <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 flex items-center gap-2.5 text-xs text-rose-800">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Question Column */}
            <div className="lg:col-span-2 space-y-4">
              {/* Top Toolbar */}
              <div className="p-4 bg-white rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-xs font-bold text-slate-900 block">
                    {activeAttempt.assessment_name}
                  </span>
                  <div className="flex items-center gap-2 text-[11px]">
                    {saveState === 'saving' && (
                      <span className="inline-flex items-center gap-1 text-indigo-600 font-medium">
                        <Loader2 className="w-3 h-3 animate-spin" /> Saving answer...
                      </span>
                    )}
                    {saveState === 'saved' && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <CheckCircle2 className="w-3 h-3" /> Saved to server
                      </span>
                    )}
                    {saveState === 'error' && (
                      <span className="inline-flex items-center gap-1.5 text-rose-700 font-medium">
                        <AlertCircle className="w-3 h-3" /> {saveErrorMsg}
                        <button
                          type="button"
                          onClick={() =>
                            persistAnswer(
                              currentQuestion.assessment_question_id,
                              answers[currentQuestion.assessment_question_id] ?? null
                            )
                          }
                          className="underline font-semibold inline-flex items-center gap-0.5"
                        >
                          <RotateCcw className="w-3 h-3" /> Retry
                        </button>
                      </span>
                    )}
                    {saveState === 'idle' && (
                      <span className="text-slate-500">Autosave active</span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <TimerDisplay
                    remainingSeconds={remainingSeconds}
                    totalSeconds={activeAttempt.duration_minutes * 60}
                  />
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleToggleFlag}
                    leftIcon={
                      <Flag
                        className={`w-3.5 h-3.5 ${
                          flaggedIndices.includes(currentIdx) ? 'text-amber-600 fill-amber-500' : ''
                        }`}
                      />
                    }
                  >
                    {flaggedIndices.includes(currentIdx) ? 'Flagged' : 'Flag'}
                  </Button>
                </div>
              </div>

              {/* Question Card */}
              <Card padding="lg">
                <AssessmentQuestionCard
                  question={currentQuestion}
                  questionNumber={currentIdx + 1}
                  totalQuestions={totalQuestions}
                />

                <MultipleChoiceAnswerSelection
                  options={currentQuestion.options}
                  selectedOptionId={answers[currentQuestion.assessment_question_id] || null}
                  onSelectOption={(optId) =>
                    persistAnswer(currentQuestion.assessment_question_id, optId)
                  }
                  disabled={remainingSeconds <= 0 || isSubmitting}
                />

                {answers[currentQuestion.assessment_question_id] && (
                  <div className="mt-3 flex justify-end">
                    <button
                      type="button"
                      onClick={() => persistAnswer(currentQuestion.assessment_question_id, null)}
                      className="text-xs text-slate-500 hover:text-slate-800 underline"
                    >
                      Clear selection
                    </button>
                  </div>
                )}

                {/* Navigation Controls */}
                <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between gap-3">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={currentIdx === 0}
                    onClick={() => setCurrentIdx((prev) => Math.max(0, prev - 1))}
                    leftIcon={<ArrowLeft className="w-4 h-4" />}
                  >
                    Previous
                  </Button>

                  <div className="flex items-center gap-2">
                    {answeredIndices.length < totalQuestions && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          const answeredSet = new Set(answeredIndices);
                          let nextUnanswered = questions.findIndex(
                            (_, idx) => idx > currentIdx && !answeredSet.has(idx)
                          );
                          if (nextUnanswered === -1) {
                            nextUnanswered = questions.findIndex((_, idx) => !answeredSet.has(idx));
                          }
                          if (nextUnanswered >= 0) {
                            setCurrentIdx(nextUnanswered);
                          }
                        }}
                      >
                        Next Unanswered
                      </Button>
                    )}

                    {currentIdx < totalQuestions - 1 ? (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() =>
                          setCurrentIdx((prev) => Math.min(totalQuestions - 1, prev + 1))
                        }
                        rightIcon={<ArrowRight className="w-4 h-4" />}
                      >
                        Next Question
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setShowSubmitModal(true)}
                        leftIcon={<Send className="w-4 h-4" />}
                        className="bg-emerald-600 hover:bg-emerald-700"
                      >
                        Finish &amp; Submit
                      </Button>
                    )}
                  </div>
                </div>
              </Card>
            </div>

            {/* Right Sidebar: Progress & Question Palette */}
            <div className="space-y-4">
              <Card padding="md">
                <AssessmentProgressIndicator
                  currentQuestionIndex={currentIdx}
                  totalQuestions={totalQuestions}
                  answeredCount={answeredIndices.length}
                  currentSkillId={mapSkillCodeToApprovedId(
                    currentQuestion.skill_code,
                    currentQuestion.skill_name
                  )}
                />
              </Card>

              <QuestionNavigationPanel
                totalQuestions={totalQuestions}
                currentIndex={currentIdx}
                answeredIndices={answeredIndices}
                flaggedIndices={flaggedIndices}
                onSelectIndex={(idx) => setCurrentIdx(idx)}
              />

              <div className="pt-2">
                <Button
                  variant="secondary"
                  size="md"
                  onClick={() => setShowSubmitModal(true)}
                  disabled={isSubmitting}
                  className="w-full"
                  leftIcon={<Send className="w-4 h-4" />}
                >
                  Submit Assessment
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Screen 3: Authoritative Backend Results */}
      {!loading && mode === 'results' && gradedResult && (
        <AssessmentResultSummary
          result={gradedResult}
          onProceedToProgress={() => navigate(ROUTES.STUDENT_PROGRESS)}
          onProceedToLearn={() => navigate(ROUTES.STUDENT_ALGORITHM_LEARNING)}
          onProceedToRecommendations={() => navigate(ROUTES.STUDENT_CAREER_HUB)}
          onBackToDirectory={() => {
            setSearchParams({});
            setGradedResult(null);
            loadDirectoryAndActive();
          }}
        />
      )}

      {/* Submission Confirmation Dialog */}
      <SubmissionConfirmationDialog
        isOpen={showSubmitModal}
        onClose={() => setShowSubmitModal(false)}
        onConfirmSubmit={() => {
          if (activeAttempt) {
            handleFinalizeAttempt(activeAttempt.attempt_id);
          }
        }}
        totalQuestions={totalQuestions}
        answeredCount={answeredIndices.length}
        isSubmitting={isSubmitting}
      />
    </div>
  );
};

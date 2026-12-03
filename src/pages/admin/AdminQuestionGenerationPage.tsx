import React, { useState, useEffect, useCallback } from 'react';
import { PageHeader } from '../../components/ui/PageHeader';
import { Card, CardHeader, CardTitle, CardDescription } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { Modal } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { DifficultyIndicator } from '../../components/assessment/DifficultyIndicator';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../services/api';
import { ROUTES } from '../../constants/routes';
import {
  Bot,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertCircle,
  AlertTriangle,
  Clock,
  Check,
  X,
  RefreshCw,
} from 'lucide-react';

export const AdminQuestionGenerationPage: React.FC = () => {
  const { isAuthenticated } = useAuth();

  // Skill & Topic selection
  const [skills, setSkills] = useState<any[]>([]);
  const [targetSkillId, setTargetSkillId] = useState('');
  const [targetTopicId, setTargetTopicId] = useState('');
  const [difficulty, setDifficulty] = useState('medium');
  const [count, setCount] = useState('3');
  const [promptNotes, setPromptNotes] = useState('');

  // Generation status
  const [generating, setGenerating] = useState(false);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [generationSuccess, setGenerationSuccess] = useState<string | null>(null);
  const [lastBatchDuplicates, setLastBatchDuplicates] = useState<Record<string, any[]>>({});

  // Staged pending questions queue & history
  const [pendingQueue, setPendingQueue] = useState<any[]>([]);
  const [jobs, setJobs] = useState<any[]>([]);
  const [loadingQueue, setLoadingQueue] = useState(false);

  // Review modal
  const [selectedQuestion, setSelectedQuestion] = useState<any | null>(null);
  const [reviewModalOpen, setReviewModalOpen] = useState(false);
  const [reviewDecision, setReviewDecision] = useState<'approved' | 'rejected'>('approved');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [submittingReview, setSubmittingReview] = useState(false);

  // Load skills on mount
  useEffect(() => {
    async function initSkills() {
      try {
        const res = await api.getSkills();
        const skillList = res.data || [];
        if (skillList.length > 0) {
          setSkills(skillList);
          setTargetSkillId(skillList[0].id);
          if (skillList[0].topics?.length > 0) {
            setTargetTopicId(skillList[0].topics[0].id);
          }
        }
      } catch (err: any) {
        console.error('Failed to load skills:', err);
      }
    }
    initSkills();
  }, []);

  // Fetch pending review queue and past jobs
  const fetchReviewQueue = useCallback(async () => {
    if (!isAuthenticated) return;
    setLoadingQueue(true);
    try {
      const [qRes, jobsRes] = await Promise.all([
        api.getQuestions({
          verification_status: 'pending_review',
          limit: 50,
          sort_by: 'created_at',
          sort_order: 'desc',
        }),
        api.getGenerationJobs(10),
      ]);

      if (qRes.success) {
        setPendingQueue(qRes.questions || []);
      }
      if (jobsRes.success) {
        setJobs(jobsRes.jobs || []);
      }
    } catch (err: any) {
      console.error('Failed to refresh queue:', err);
    } finally {
      setLoadingQueue(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    fetchReviewQueue();
  }, [fetchReviewQueue]);

  const availableTopics = skills.find((s) => s.id === targetSkillId)?.topics || [];

  const handleSkillChange = (newSkillId: string) => {
    setTargetSkillId(newSkillId);
    const matched = skills.find((s) => s.id === newSkillId);
    setTargetTopicId(matched?.topics?.[0]?.id || '');
  };

  // Trigger Gemini AI generation
  const handleTriggerGeneration = async () => {
    if (!targetSkillId || !targetTopicId) {
      setGenerationError('Please select both a valid skill domain and a topic before generating.');
      return;
    }

    setGenerating(true);
    setGenerationError(null);
    setGenerationSuccess(null);

    try {
      const res = await api.generateQuestions({
        skill_id: targetSkillId,
        topic_id: targetTopicId,
        difficulty,
        count: parseInt(count, 10),
        prompt_notes: promptNotes.trim() || undefined,
      });

      const dupMap: Record<string, any[]> = {};
      (res.questions || []).forEach((q: any) => {
        if (q.duplicate_flag && q.duplicate_matches?.length > 0) {
          dupMap[q.id] = q.duplicate_matches;
        }
      });
      setLastBatchDuplicates((prev) => ({ ...prev, ...dupMap }));

      const skippedInfo =
        res.skippedDuplicates > 0 || res.skippedInvalid > 0
          ? ` (${res.skippedDuplicates} duplicate/near-duplicate warning(s), ${res.skippedInvalid} invalid filtered)`
          : '';
      setGenerationSuccess(`${res.message}${skippedInfo}`);
      await fetchReviewQueue();
    } catch (err: any) {
      setGenerationError(err.message || 'AI question generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  // Open review modal
  const handleOpenReview = (q: any, decision: 'approved' | 'rejected') => {
    setSelectedQuestion(q);
    setReviewDecision(decision);
    setReviewComment('');
    setReviewError(null);
    setReviewModalOpen(true);
  };

  // Submit review
  const handleSubmitReview = async () => {
    if (!selectedQuestion) return;
    setReviewError(null);

    if (reviewDecision === 'rejected' && (!reviewComment || reviewComment.trim().length < 5)) {
      setReviewError('Please provide detailed feedback (at least 5 characters) explaining why this question is rejected.');
      return;
    }

    setSubmittingReview(true);
    try {
      await api.reviewQuestion(selectedQuestion.id, reviewDecision, reviewComment);
      setReviewModalOpen(false);
      setSelectedQuestion(null);
      await fetchReviewQueue();
    } catch (err: any) {
      setReviewError(err.message || 'Review submission failed.');
    } finally {
      setSubmittingReview(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Question-Generation & Faculty Review"
        description="Assisted technical question-bank synthesis executed on the server backend. All generated questions stage in pending_review for mandatory faculty audit before entering active assessments."
        breadcrumbs={[
          { label: 'Administration', href: ROUTES.ADMIN_DASHBOARD },
          { label: 'AI Question Generation' },
        ]}
      />

      {/* Generation Control Panel */}
      <Card padding="lg">
        <CardHeader>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-700">
            <Bot className="w-4 h-4" />
            <span>Server-Side Google Gemini Synthesis Pipeline</span>
          </div>
          <CardTitle className="text-base mt-1">Generate Candidate Questions with Quality Guardrails</CardTitle>
          <CardDescription>
            Specify parameters strictly within the 6 approved skills. Output is validated against a strict JSON schema and checked for repository duplicates.
          </CardDescription>
        </CardHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <Select
            label="Target Domain (Strict 6)"
            value={targetSkillId}
            onChange={(e) => handleSkillChange(e.target.value)}
            options={skills.map((s) => ({ value: s.id, label: s.name }))}
          />

          <Select
            label="Curriculum Topic"
            value={targetTopicId}
            onChange={(e) => setTargetTopicId(e.target.value)}
            options={availableTopics.map((t: any) => ({ value: t.id, label: t.topic_name }))}
            disabled={availableTopics.length === 0}
          />

          <Select
            label="Difficulty"
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            options={[
              { value: 'easy', label: 'Easy (1 Mark · Core Syntax)' },
              { value: 'medium', label: 'Medium (2 Marks · Practical)' },
              { value: 'hard', label: 'Hard (3 Marks · Edge Cases)' },
            ]}
          />

          <Select
            label="Batch Size"
            value={count}
            onChange={(e) => setCount(e.target.value)}
            options={[
              { value: '1', label: '1 Question' },
              { value: '3', label: '3 Questions' },
              { value: '5', label: '5 Questions' },
              { value: '10', label: '10 Questions (Max Batch)' },
            ]}
          />
        </div>

        <div className="mt-4">
          <label className="text-xs font-semibold text-slate-700 block mb-1">
            Additional Generation Instructions or Focus Areas (Optional)
          </label>
          <input
            type="text"
            value={promptNotes}
            onChange={(e) => setPromptNotes(e.target.value)}
            placeholder="e.g., Focus on time complexity edge cases, list slicing, or SQL window functions..."
            className="w-full text-xs p-2 border border-slate-200 rounded-lg focus:ring-1 focus:ring-indigo-500"
          />
        </div>

        {generationError && (
          <div className="mt-4 p-3.5 bg-rose-50 border border-rose-200 rounded-xl flex items-start gap-3 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong className="font-semibold block mb-0.5">Generation Notice:</strong>
              {generationError}
            </div>
          </div>
        )}

        {generationSuccess && (
          <div className="mt-4 p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl flex items-start gap-3 text-xs text-emerald-800">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            <div className="leading-relaxed">
              <strong className="font-semibold block mb-0.5">Generation Complete:</strong>
              {generationSuccess}
            </div>
          </div>
        )}

        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>Enforces 4 options (A–D), 1 correct key, explanation & duplicate check</span>
          </div>
          <Button
            variant="primary"
            size="sm"
            onClick={handleTriggerGeneration}
            isLoading={generating}
            leftIcon={<Sparkles className="w-4 h-4" />}
          >
            Synthesize Candidate Questions
          </Button>
        </div>
      </Card>

      {/* Verification Queue */}
      <Card padding="md">
        <CardHeader>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CardTitle className="text-base">Pending Faculty Review Queue</CardTitle>
              <span className="text-xs font-mono font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                {pendingQueue.length} Pending Audit
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchReviewQueue}
              leftIcon={<RefreshCw className={`w-3.5 h-3.5 ${loadingQueue ? 'animate-spin' : ''}`} />}
            >
              Refresh Queue
            </Button>
          </div>
          <CardDescription>
            Candidate questions awaiting peer review, answer key validation, and difficulty sign-off.
          </CardDescription>
        </CardHeader>

        {pendingQueue.length === 0 ? (
          <EmptyState
            icon={Bot}
            title="Verification queue is currently clear"
            description="Generated AI questions will stage here for faculty approval before being eligible for diagnostic tests."
            notice="No unverified AI content will ever enter the active examination rotation."
          />
        ) : (
          <div className="space-y-4 pt-2">
            {pendingQueue.map((q) => {
              const dupMatches = lastBatchDuplicates[q.id];
              return (
                <div
                  key={q.id}
                  className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded text-xs">
                        {q.skill_name}
                      </span>
                      <span className="text-slate-400">·</span>
                      <span className="text-xs text-slate-600 font-medium">
                        {q.topic_name}
                      </span>
                      <DifficultyIndicator difficulty={q.difficulty} />
                      <span className="text-[11px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                        {q.marks} Mark{q.marks > 1 ? 's' : ''}
                      </span>
                      <span className="text-[10px] font-mono uppercase text-slate-500 bg-white border border-slate-200 px-1.5 py-0.5 rounded">
                        {q.source_type?.replace('_', ' ')}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenReview(q, 'rejected')}
                        className="text-rose-700 border-rose-200 hover:bg-rose-50 text-xs py-1"
                        leftIcon={<X className="w-3.5 h-3.5" />}
                      >
                        Reject
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleOpenReview(q, 'approved')}
                        className="bg-emerald-600 hover:bg-emerald-700 text-xs py-1"
                        leftIcon={<Check className="w-3.5 h-3.5" />}
                      >
                        Approve Question
                      </Button>
                    </div>
                  </div>

                  {dupMatches && dupMatches.length > 0 && (
                    <div className="p-2 bg-amber-50 border border-amber-200 rounded text-xs text-amber-800 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Similarity Warning:</strong> {Math.round(dupMatches[0].similarityScore * 100)}% overlap with existing question "{dupMatches[0].question_text.slice(0, 80)}..."
                      </span>
                    </div>
                  )}

                  {/* Question Statement */}
                  <p className="text-xs font-medium text-slate-900 leading-relaxed bg-white p-3 rounded-lg border border-slate-200 whitespace-pre-wrap">
                    {q.question_text}
                  </p>

                  {/* Options Preview */}
                  {q.options && q.options.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt: any) => (
                        <div
                          key={opt.id || opt.option_label}
                          className={`p-2 rounded border text-xs flex items-start gap-2 ${
                            opt.is_correct
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 font-medium'
                              : 'bg-white border-slate-200 text-slate-700'
                          }`}
                        >
                          <span
                            className={`font-mono font-bold px-1.5 py-0.5 rounded text-[10px] ${
                              opt.is_correct
                                ? 'bg-emerald-600 text-white'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {opt.option_label}
                          </span>
                          <span className="flex-1">{opt.option_text}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Explanation */}
                  {q.explanation && (
                    <p className="text-[11px] text-slate-600 italic bg-amber-50/50 p-2 rounded border border-amber-100">
                      <strong>Rationale:</strong> {q.explanation}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Generation Jobs Audit Log */}
      {jobs.length > 0 && (
        <Card padding="md">
          <CardHeader>
            <CardTitle className="text-base flex items-center gap-2">
              <Clock className="w-4 h-4 text-slate-500" />
              <span>Recent Generation Jobs ({jobs.length})</span>
            </CardTitle>
            <CardDescription>
              Backend audit records of AI generation batches requested by administrators.
            </CardDescription>
          </CardHeader>
          <div className="overflow-x-auto pt-2">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 bg-slate-50">
                  <th className="p-2">Skill & Topic</th>
                  <th className="p-2">Difficulty</th>
                  <th className="p-2">Yield</th>
                  <th className="p-2">Status</th>
                  <th className="p-2">Created At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {jobs.map((job) => (
                  <tr key={job.id} className="hover:bg-slate-50">
                    <td className="p-2 font-medium text-slate-800">
                      {job.skill_name} · <span className="text-slate-500">{job.topic_name}</span>
                    </td>
                    <td className="p-2">
                      <DifficultyIndicator difficulty={job.difficulty} />
                    </td>
                    <td className="p-2 font-mono">
                      {job.generated_count || 0} / {job.requested_count}
                    </td>
                    <td className="p-2">
                      <span
                        className={`font-semibold uppercase text-[10px] px-2 py-0.5 rounded ${
                          job.status === 'completed'
                            ? 'bg-emerald-100 text-emerald-800'
                            : job.status === 'failed'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {job.status}
                      </span>
                    </td>
                    <td className="p-2 text-slate-400 font-mono">
                      {new Date(job.created_at).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Review Confirmation Modal */}
      <Modal
        isOpen={reviewModalOpen}
        onClose={() => setReviewModalOpen(false)}
        title={`Faculty Review Decision: ${reviewDecision.toUpperCase()}`}
        description="Records your verified reviewer identity and timestamp to the question audit log."
        maxWidth="md"
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setReviewModalOpen(false)}>
              Cancel
            </Button>
            <Button
              variant={reviewDecision === 'approved' ? 'primary' : 'danger'}
              size="sm"
              isLoading={submittingReview}
              onClick={handleSubmitReview}
            >
              Confirm {reviewDecision === 'approved' ? 'Approval' : 'Rejection'}
            </Button>
          </div>
        }
      >
        <div className="space-y-3">
          {reviewError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
              {reviewError}
            </div>
          )}
          <p className="text-xs text-slate-600">
            {reviewDecision === 'approved'
              ? 'This question will be committed to the approved pool and become eligible for future diagnostic assessments.'
              : 'This question will be marked rejected and excluded from all assessments.'}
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
                  ? 'Explain why this question was rejected (e.g., incorrect answer key, ambiguous phrasing)...'
                  : 'Optional approval comments...'
              }
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg focus:ring-1 focus:ring-indigo-500"
            />
          </div>
        </div>
      </Modal>
    </div>
  );
};

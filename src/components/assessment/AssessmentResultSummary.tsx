import React, { useMemo, useState } from 'react';
import { Card, CardHeader, CardTitle, CardDescription } from '../ui/Card';
import { Button } from '../ui/Button';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  BookOpen,
  Sparkles,
  ChevronDown,
  ChevronUp,
  MinusCircle,
  AlertTriangle,
  BarChart3,
} from 'lucide-react';

export interface SkillResultItem {
  skill_id: string;
  skill_code: string;
  skill_name: string;
  total_questions: number;
  attempted_questions: number;
  correct_count: number;
  incorrect_count: number;
  unanswered_count: number;
  total_marks: number;
  obtained_marks: number;
  percentage: number;
}

export interface AnswerReviewData {
  assessment_question_id: string;
  display_order: number;
  skill_name: string;
  topic_name: string | null;
  difficulty: string;
  question_text: string;
  explanation: string | null;
  marks: number;
  marks_awarded: number;
  selected_option_label: string | null;
  correct_option_label: string;
  is_correct: boolean;
  is_answered: boolean;
  options: Array<{
    id: string;
    option_label: string;
    option_text: string;
  }>;
}

export interface GradedAttemptResult {
  attempt_id: string;
  assessment_name: string;
  attempt_type: string;
  status: string;
  started_at: string;
  submitted_at: string | null;
  passing_percentage: number;
  is_passed: boolean;
  total_questions: number;
  attempted_questions: number;
  correct_count: number;
  incorrect_count: number;
  unanswered_count: number;
  total_marks: number;
  obtained_marks: number;
  percentage: number;
  skill_results: SkillResultItem[];
  answer_review?: AnswerReviewData[];
}

export interface AssessmentResultSummaryProps {
  result: GradedAttemptResult;
  onProceedToProgress?: () => void;
  onProceedToLearn?: () => void;
  onProceedToRoadmap?: () => void;
  onProceedToRecommendations?: () => void;
  onBackToDirectory?: () => void;
}

export const AssessmentResultSummary: React.FC<AssessmentResultSummaryProps> = ({
  result,
  onProceedToProgress,
  onProceedToLearn,
  onProceedToRoadmap,
  onProceedToRecommendations,
  onBackToDirectory,
}) => {
  const [showReview, setShowReview] = useState(false);

  const weakSubtopics = useMemo(() => {
    if (!result.answer_review || result.answer_review.length === 0) return [];
    const grouped = new Map<
      string,
      { skill_name: string; topic_name: string; total: number; missed: number }
    >();
    for (const q of result.answer_review) {
      const topic = q.topic_name || 'Core Concepts';
      const key = `${q.skill_name}::${topic}`;
      const existing = grouped.get(key) || {
        skill_name: q.skill_name,
        topic_name: topic,
        total: 0,
        missed: 0,
      };
      existing.total += 1;
      if (!q.is_correct) {
        existing.missed += 1;
      }
      grouped.set(key, existing);
    }
    return Array.from(grouped.values())
      .filter((item) => item.missed > 0)
      .sort((a, b) => b.missed / b.total - a.missed / a.total || b.missed - a.missed)
      .slice(0, 6);
  }, [result.answer_review]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card padding="lg">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-700">
              {result.status === 'expired' ? (
                <Clock className="w-4 h-4 text-amber-600" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              )}
              <span>
                {result.status === 'expired'
                  ? 'Time Expired — Auto-Finalized & Graded'
                  : 'Assessment Submitted & Graded'}
              </span>
            </div>
            <span
              className={`text-xs font-bold px-2.5 py-1 rounded-md border ${
                result.is_passed
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {result.is_passed
                ? `PASSED (>= ${result.passing_percentage}%)`
                : `BELOW BENCHMARK (< ${result.passing_percentage}%)`}
            </span>
          </div>
          <CardTitle className="text-xl sm:text-2xl mt-1">
            {result.assessment_name} — Score Report
          </CardTitle>
          <CardDescription className="text-sm">
            Authoritative evaluation across all 6 core technical domains.
          </CardDescription>
        </CardHeader>

        {/* Top KPI Summary */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-4">
          <div className="p-3.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-center">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-700">
              Overall Score
            </span>
            <p className="text-2xl font-bold font-mono text-indigo-900 mt-0.5 tabular-nums">
              {result.percentage.toFixed(2)}%
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Marks
            </span>
            <p className="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
              {result.obtained_marks} / {result.total_marks}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 text-center">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
              Correct
            </span>
            <p className="text-xl font-bold font-mono text-emerald-700 mt-1 tabular-nums">
              {result.correct_count}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-rose-50/60 border border-rose-200 text-center">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-700">
              Incorrect
            </span>
            <p className="text-xl font-bold font-mono text-rose-700 mt-1 tabular-nums">
              {result.incorrect_count}
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 text-center">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Unanswered
            </span>
            <p className="text-xl font-bold font-mono text-slate-700 mt-1 tabular-nums">
              {result.unanswered_count}
            </p>
          </div>
        </div>

        {/* 6-Domain Skill Score Breakdown */}
        <div className="mt-6">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
            Six-Skill Performance Breakdown
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {result.skill_results.map((skill) => {
              const meetsPass = skill.percentage >= result.passing_percentage;
              return (
                <div
                  key={skill.skill_id}
                  className="p-4 bg-white rounded-lg border border-slate-200 flex flex-col justify-between space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-900">{skill.skill_name}</span>
                    <span
                      className={`text-xs font-mono font-bold px-2 py-0.5 rounded tabular-nums ${
                        meetsPass
                          ? 'bg-emerald-50 text-emerald-700'
                          : 'bg-amber-50 text-amber-700'
                      }`}
                    >
                      {skill.percentage.toFixed(1)}%
                    </span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        meetsPass ? 'bg-emerald-600' : 'bg-amber-500'
                      }`}
                      style={{ width: `${Math.min(100, Math.max(0, skill.percentage))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-slate-500 font-mono pt-1 border-t border-slate-100 tabular-nums">
                    <span>
                      {skill.correct_count}/{skill.total_questions} correct
                    </span>
                    <span>
                      {skill.obtained_marks}/{skill.total_marks} pts
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Weak Subtopics Breakdown */}
        {weakSubtopics.length > 0 && (
          <div className="mt-6 p-4 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Subtopics Needing Focused Review</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {weakSubtopics.map((item) => (
                <div
                  key={`${item.skill_name}-${item.topic_name}`}
                  className="p-2.5 rounded-lg bg-white border border-amber-200/80 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 truncate">{item.topic_name}</p>
                    <p className="text-[11px] text-slate-500 truncate">{item.skill_name}</p>
                  </div>
                  <span className="font-mono text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded shrink-0 tabular-nums">
                    {item.missed}/{item.total} missed
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Optional Post-Submission Answer Review Toggle */}
        {result.answer_review && result.answer_review.length > 0 && (
          <div className="mt-6 pt-5 border-t border-slate-100">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowReview((prev) => !prev)}
              rightIcon={showReview ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            >
              {showReview ? 'Hide Question Review' : `Review All ${result.answer_review.length} Questions & Explanations`}
            </Button>

            {showReview && (
              <div className="mt-4 space-y-3">
                {result.answer_review.map((q) => (
                  <div
                    key={q.assessment_question_id}
                    className="p-4 rounded-xl border border-slate-200 bg-slate-50/50 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-slate-900">Q{q.display_order}</span>
                        <span className="px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 font-medium">
                          {q.skill_name}
                        </span>
                        {q.topic_name && (
                          <span className="text-slate-500">{q.topic_name}</span>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs font-semibold">
                        {!q.is_answered ? (
                          <span className="inline-flex items-center gap-1 text-slate-500">
                            <MinusCircle className="w-3.5 h-3.5" /> Unanswered (0/{q.marks})
                          </span>
                        ) : q.is_correct ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Correct ({q.marks_awarded}/{q.marks})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700">
                            <XCircle className="w-3.5 h-3.5" /> Incorrect (0/{q.marks})
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-sm font-medium text-slate-900 whitespace-pre-wrap">
                      {q.question_text}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                      {q.options.map((opt) => {
                        const isCorrectOpt = opt.option_label === q.correct_option_label;
                        const isSelectedOpt = opt.option_label === q.selected_option_label;
                        let style = 'bg-white border-slate-200 text-slate-700';
                        if (isCorrectOpt) {
                          style = 'bg-emerald-50 border-emerald-300 text-emerald-900 font-medium';
                        } else if (isSelectedOpt && !isCorrectOpt) {
                          style = 'bg-rose-50 border-rose-300 text-rose-900';
                        }

                        return (
                          <div key={opt.id} className={`p-2.5 rounded-lg border ${style}`}>
                            <span className="font-mono font-bold mr-1.5">{opt.option_label}.</span>
                            <span>{opt.option_text}</span>
                            {isSelectedOpt && (
                              <span className="ml-2 text-[10px] uppercase font-bold tracking-wider">
                                (Your Answer)
                              </span>
                            )}
                            {isCorrectOpt && (
                              <span className="ml-2 text-[10px] uppercase font-bold tracking-wider text-emerald-700">
                                (Correct)
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {q.explanation && (
                      <div className="p-2.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-600">
                        <strong className="text-slate-800">Explanation:</strong> {q.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Next Steps Footer */}
        <div className="mt-6 pt-5 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
          {onBackToDirectory && (
            <Button variant="outline" size="sm" onClick={onBackToDirectory}>
              Back to Assessments
            </Button>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {onProceedToProgress && (
              <Button
                variant="outline"
                size="sm"
                onClick={onProceedToProgress}
                leftIcon={<BarChart3 className="w-4 h-4" />}
              >
                My Progress
              </Button>
            )}
            {(onProceedToLearn || onProceedToRoadmap) && (
              <Button
                variant="outline"
                size="sm"
                onClick={onProceedToLearn || onProceedToRoadmap}
                leftIcon={<BookOpen className="w-4 h-4" />}
              >
                {onProceedToLearn ? 'Study Weak DSA Topics' : 'Learning Roadmap'}
              </Button>
            )}
            {onProceedToRecommendations && (
              <Button
                variant="primary"
                size="sm"
                onClick={onProceedToRecommendations}
                leftIcon={<Sparkles className="w-4 h-4" />}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Career &amp; Roadmap
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
};

import React from 'react';
import { Link } from 'react-router-dom';
import { APPROVED_SKILLS, ASSESSMENT_RULES } from '../../constants/skills';
import { ROUTES } from '../../constants/routes';
import { Card, CardHeader, CardTitle, CardDescription } from '../ui/Card';
import { Button } from '../ui/Button';
import {
  Clock,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  PlayCircle,
  Lock,
  Layers,
  History,
} from 'lucide-react';

export interface AvailableAssessmentItem {
  id: string;
  assessment_name: string;
  assessment_type: 'pre' | 'post' | 'practice';
  description?: string | null;
  duration_minutes: number;
  passing_percentage: number;
  max_attempts: number | null;
  total_questions: number;
  attempts_completed: number;
  active_attempt_id: string | null;
  can_start: boolean;
  has_other_active_attempt: boolean;
  skill_allocations: Array<{
    skill_id: string;
    skill_code: string;
    skill_name: string;
    question_count: number;
  }>;
  latest_attempt?: {
    id: string;
    status: string;
    percentage: number | null;
    is_passed: boolean | null;
  } | null;
}

export interface AssessmentInstructionsScreenProps {
  assessments?: AvailableAssessmentItem[];
  loading?: boolean;
  error?: string | null;
  startingId?: string | null;
  bankReady?: boolean;
  bankShortageSummary?: string | null;
  onStartAssessment?: (assessmentId: string) => void;
  onResumeAttempt?: (attemptId: string) => void;
}

const TYPE_LABELS: Record<string, string> = {
  pre: 'Pre-Assessment',
  post: 'Post-Assessment',
  practice: 'Practice',
};

export const AssessmentInstructionsScreen: React.FC<AssessmentInstructionsScreenProps> = ({
  assessments = [],
  loading = false,
  error = null,
  startingId = null,
  bankReady = true,
  onStartAssessment,
  onResumeAttempt,
}) => {
  const anyCompleted = assessments.some((a) => a.attempts_completed > 0);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <Card padding="lg">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-indigo-700">
                Six-Domain Skill Diagnostic
              </span>
              <CardTitle className="text-xl sm:text-2xl mt-1">
                Start or Continue Your Assessment
              </CardTitle>
              <CardDescription className="text-sm mt-1">
                Every assessment covers all 6 core technical skills evenly. Answers save automatically as you work.
              </CardDescription>
            </div>
            {anyCompleted && (
              <Link to={`${ROUTES.STUDENT_PROGRESS}?tab=history`}>
                <Button variant="outline" size="sm" leftIcon={<History className="w-3.5 h-3.5" />}>
                  Past Attempts
                </Button>
              </Link>
            )}
          </div>
        </CardHeader>

        {/* Concise Rules + 6 Skills Overview */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-4">
          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-xs mb-1">
              <Layers className="w-4 h-4 text-indigo-600" />
              <span>6 Core Skills Covered</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {APPROVED_SKILLS.map((s) => s.name).join(' · ')}
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-xs mb-1">
              <Clock className="w-4 h-4 text-indigo-600" />
              <span>Timed &amp; Autosaved</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Every answer saves immediately. Refreshing or signing back in resumes your timer and progress.
            </p>
          </div>

          <div className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70">
            <div className="flex items-center gap-2 text-slate-900 font-semibold text-xs mb-1">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Instant Skill Breakdown</span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Passing threshold is {ASSESSMENT_RULES.passingScorePercentage}%. Submit anytime to inspect skill scores and weak subtopics.
            </p>
          </div>
        </div>

        {error && (
          <div className="mt-5 p-3.5 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2.5 text-xs text-rose-900">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Active Assessments List */}
        <div className="mt-6 pt-5 border-t border-slate-100 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
              Available Assessments
            </h4>
            <span className="text-xs text-slate-500 font-mono">
              {loading ? 'Loading...' : `${assessments.length} available`}
            </span>
          </div>

          {!loading && assessments.length === 0 && (
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 text-center space-y-1.5">
              <p className="text-sm font-semibold text-slate-800">
                No active assessments are published right now
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Please check back once your faculty administrator publishes an assessment.
              </p>
            </div>
          )}

          <div className="space-y-3">
            {assessments.map((item) => {
              const isStartingThis = startingId === item.id;
              return (
                <div
                  key={item.id}
                  className="p-4 rounded-xl border border-slate-200 bg-white hover:border-indigo-200 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">
                        {item.assessment_name}
                      </span>
                      <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-100">
                        {TYPE_LABELS[item.assessment_type] || item.assessment_type}
                      </span>
                      {item.active_attempt_id && (
                        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">
                          In Progress
                        </span>
                      )}
                      {!item.active_attempt_id && item.latest_attempt?.percentage !== null && item.latest_attempt?.percentage !== undefined && (
                        <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                          Last: {Number(item.latest_attempt.percentage).toFixed(1)}%
                        </span>
                      )}
                    </div>
                    {item.description && (
                      <p className="text-xs text-slate-600">{item.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500 font-mono">
                      <span>{item.total_questions} Questions</span>
                      <span>·</span>
                      <span>{item.duration_minutes} Mins</span>
                      <span>·</span>
                      <span>Pass {item.passing_percentage}%</span>
                      <span>·</span>
                      <span>
                        Attempts: {item.attempts_completed}
                        {item.max_attempts !== null ? ` / ${item.max_attempts}` : ' (Unlimited)'}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 flex items-center gap-2">
                    {item.active_attempt_id ? (
                      <Button
                        variant="primary"
                        size="md"
                        onClick={() => onResumeAttempt?.(item.active_attempt_id!)}
                        leftIcon={<PlayCircle className="w-4 h-4" />}
                      >
                        CONTINUE ASSESSMENT
                      </Button>
                    ) : item.can_start ? (
                      <Button
                        variant="primary"
                        size="md"
                        disabled={!bankReady || (startingId !== null && !isStartingThis)}
                        isLoading={isStartingThis}
                        onClick={() => onStartAssessment?.(item.id)}
                        rightIcon={<ArrowRight className="w-4 h-4" />}
                      >
                        START ASSESSMENT
                      </Button>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-100 text-slate-600 text-xs font-medium">
                        <Lock className="w-3.5 h-3.5" />
                        {item.has_other_active_attempt ? 'Finish Active Test First' : 'Completed'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </Card>
    </div>
  );
};

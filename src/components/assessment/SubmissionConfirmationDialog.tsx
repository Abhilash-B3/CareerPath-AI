import React from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { AlertCircle, CheckCircle2 } from 'lucide-react';

export interface SubmissionConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmSubmit: () => void;
  totalQuestions: number;
  answeredCount: number;
  isSubmitting?: boolean;
}

export const SubmissionConfirmationDialog: React.FC<SubmissionConfirmationDialogProps> = ({
  isOpen,
  onClose,
  onConfirmSubmit,
  totalQuestions,
  answeredCount,
  isSubmitting = false,
}) => {
  const unansweredCount = totalQuestions - answeredCount;
  const isComplete = unansweredCount === 0;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Confirm Assessment Submission"
      description="Review your progress before final scoring submission."
      maxWidth="md"
      footer={
        <>
          <Button variant="outline" size="sm" onClick={onClose} disabled={isSubmitting}>
            Return to Questions
          </Button>
          <Button
            variant="primary"
            size="sm"
            onClick={onConfirmSubmit}
            isLoading={isSubmitting}
            className="bg-indigo-600 hover:bg-indigo-700"
          >
            Submit for Evaluation
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <div
          className={`p-4 rounded-xl border flex items-start gap-3 ${
            isComplete
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : 'bg-amber-50/70 border-amber-200 text-amber-900'
          }`}
        >
          {isComplete ? (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          )}
          <div className="text-xs leading-relaxed">
            {isComplete ? (
              <p>
                All <strong>{totalQuestions} questions</strong> across the 6 approved domains have been answered. You are ready to generate your benchmark report.
              </p>
            ) : (
              <p>
                You have <strong>{unansweredCount} unanswered question{unansweredCount > 1 ? 's' : ''}</strong> out of {totalQuestions}. Unanswered questions will receive zero credit.
              </p>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 text-center">
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Answered
            </span>
            <p className="text-lg font-bold font-mono text-emerald-600 tabular-nums">
              {answeredCount}
            </p>
          </div>
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Unanswered
            </span>
            <p className="text-lg font-bold font-mono text-slate-700 tabular-nums">
              {unansweredCount}
            </p>
          </div>
        </div>

        <p className="text-xs text-slate-500 leading-normal">
          Once submitted, responses cannot be modified. Results will be stored in your student history and used for skill-gap and career recommendation synthesis.
        </p>
      </div>
    </Modal>
  );
};

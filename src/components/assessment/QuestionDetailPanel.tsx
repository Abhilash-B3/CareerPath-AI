import React from 'react';
import { AssessmentQuestion } from '../../types';
import { getSkillById } from '../../constants/skills';
import { Modal } from '../ui/Modal';
import { DifficultyIndicator } from './DifficultyIndicator';
import { QuestionApprovalStatus } from './QuestionApprovalStatus';
import { SourceProvenanceDisplay } from './SourceProvenanceDisplay';
import { QuestionReviewActions } from './QuestionReviewActions';

export interface QuestionDetailPanelProps {
  question: AssessmentQuestion | null;
  isOpen: boolean;
  onClose: () => void;
  onApprove?: (questionId: string) => void;
  onReject?: (questionId: string) => void;
}

export const QuestionDetailPanel: React.FC<QuestionDetailPanelProps> = ({
  question,
  isOpen,
  onClose,
  onApprove,
  onReject,
}) => {
  if (!question) return null;

  const skill = getSkillById(question.skillId);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Question Specification"
      description={`Domain: ${skill?.name || question.skillId} · ID: ${question.id}`}
      maxWidth="xl"
      footer={
        <div className="flex items-center justify-between w-full">
          <SourceProvenanceDisplay
            source={question.source}
            reviewedBy={question.reviewedBy}
          />
          <QuestionReviewActions
            onApprove={onApprove ? () => onApprove(question.id) : undefined}
            onReject={onReject ? () => onReject(question.id) : undefined}
          />
        </div>
      }
    >
      <div className="space-y-4">
        {/* Meta Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
              {skill?.name}
            </span>
            <DifficultyIndicator difficulty={question.difficulty} />
          </div>
          <QuestionApprovalStatus status={question.approvalStatus} />
        </div>

        {/* Question Text */}
        <div>
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
            Question Prompt
          </h4>
          <p className="text-sm font-medium text-slate-900 leading-relaxed">
            {question.text}
          </p>
        </div>

        {/* Code Snippet if applicable */}
        {question.codeSnippet && (
          <div>
            <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-1.5">
              Code Excerpt
            </h4>
            <pre className="p-3 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto leading-normal">
              <code>{question.codeSnippet}</code>
            </pre>
          </div>
        )}

        {/* Options */}
        <div>
          <h4 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
            Multiple-Choice Options (4 Required)
          </h4>
          <div className="space-y-2">
            {question.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isCorrect = opt.id === question.correctOptionId;
              return (
                <div
                  key={opt.id}
                  className={`flex items-start gap-3 p-3 rounded-lg border text-xs transition-colors ${
                    isCorrect
                      ? 'border-emerald-300 bg-emerald-50/60 text-slate-900 font-medium'
                      : 'border-slate-200 bg-slate-50/40 text-slate-700'
                  }`}
                >
                  <span
                    className={`font-mono font-semibold px-1.5 py-0.5 rounded text-[11px] ${
                      isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {letter}
                  </span>
                  <span className="flex-1 pt-0.5">{opt.text}</span>
                  {isCorrect && (
                    <span className="text-[11px] font-semibold text-emerald-700 uppercase tracking-wider">
                      Correct Key
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Explanation */}
        {question.explanation && (
          <div className="p-3 bg-slate-50 rounded-lg border border-slate-200">
            <h4 className="text-xs font-semibold text-slate-700 mb-1">
              Answer Explanation & Pedagogical Rationale
            </h4>
            <p className="text-xs text-slate-600 leading-relaxed">
              {question.explanation}
            </p>
          </div>
        )}
      </div>
    </Modal>
  );
};

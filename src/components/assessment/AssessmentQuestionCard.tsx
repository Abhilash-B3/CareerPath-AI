import React from 'react';
import { DifficultyIndicator } from './DifficultyIndicator';
import { QuestionDifficulty } from '../../types';

export interface LiveAttemptQuestionView {
  assessment_question_id: string;
  display_order: number;
  skill_id: string;
  skill_code: string;
  skill_name: string;
  topic_name: string | null;
  difficulty: QuestionDifficulty;
  question_text: string;
  marks: number;
}

export interface AssessmentQuestionCardProps {
  question: LiveAttemptQuestionView;
  questionNumber: number;
  totalQuestions: number;
  className?: string;
}

export const AssessmentQuestionCard: React.FC<AssessmentQuestionCardProps> = ({
  question,
  questionNumber,
  totalQuestions,
  className = '',
}) => {
  return (
    <div className={`space-y-4 ${className}`}>
      {/* Domain Badge, Topic & Question Counter */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-slate-900 text-white">
            Q{questionNumber} / {totalQuestions}
          </span>
          <span className="text-xs font-medium text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-100">
            {question.skill_name}
          </span>
          {question.topic_name && (
            <span className="text-xs text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
              {question.topic_name}
            </span>
          )}
          <span className="text-xs font-mono text-slate-500">
            {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
          </span>
        </div>
        <DifficultyIndicator difficulty={question.difficulty} />
      </div>

      {/* Question Text */}
      <div className="text-base font-medium text-slate-900 leading-relaxed whitespace-pre-wrap">
        {question.question_text}
      </div>
    </div>
  );
};

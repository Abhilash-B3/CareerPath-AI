import React from 'react';
import { QuestionDifficulty } from '../../types';

export interface DifficultyIndicatorProps {
  difficulty: QuestionDifficulty;
  className?: string;
}

export const DifficultyIndicator: React.FC<DifficultyIndicatorProps> = ({
  difficulty,
  className = '',
}) => {
  const styles: Record<QuestionDifficulty, { label: string; textClass: string; barCount: number }> = {
    easy: { label: 'Easy', textClass: 'text-emerald-700', barCount: 1 },
    medium: { label: 'Medium', textClass: 'text-amber-700', barCount: 2 },
    hard: { label: 'Hard', textClass: 'text-rose-700', barCount: 3 },
  };

  const current = styles[difficulty] || styles.medium;

  return (
    <div className={`inline-flex items-center gap-1.5 text-xs font-medium ${className}`}>
      <div className="flex items-end gap-0.5 h-3" aria-hidden="true">
        <span
          className={`w-1 rounded-xs transition-colors ${
            current.barCount >= 1 ? 'bg-current h-1.5' : 'bg-slate-200 h-1.5'
          } ${current.textClass}`}
        />
        <span
          className={`w-1 rounded-xs transition-colors ${
            current.barCount >= 2 ? 'bg-current h-2.5' : 'bg-slate-200 h-2.5'
          } ${current.textClass}`}
        />
        <span
          className={`w-1 rounded-xs transition-colors ${
            current.barCount >= 3 ? 'bg-current h-3.5' : 'bg-slate-200 h-3.5'
          } ${current.textClass}`}
        />
      </div>
      <span className={current.textClass}>{current.label}</span>
    </div>
  );
};

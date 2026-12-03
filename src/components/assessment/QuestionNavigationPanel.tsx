import React from 'react';

export interface QuestionNavigationPanelProps {
  totalQuestions: number;
  currentIndex: number;
  answeredIndices: number[];
  flaggedIndices?: number[];
  onSelectIndex: (index: number) => void;
  className?: string;
}

export const QuestionNavigationPanel: React.FC<QuestionNavigationPanelProps> = ({
  totalQuestions,
  currentIndex,
  answeredIndices,
  flaggedIndices = [],
  onSelectIndex,
  className = '',
}) => {
  const answeredSet = new Set(answeredIndices);
  const flaggedSet = new Set(flaggedIndices);

  return (
    <div className={`p-4 bg-white rounded-xl border border-slate-200 ${className}`}>
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100">
        <h4 className="text-xs font-semibold text-slate-800 uppercase tracking-wider">
          Question Palette
        </h4>
        <span className="text-xs font-mono text-slate-500">
          {answeredSet.size}/{totalQuestions}
        </span>
      </div>

      {/* Grid of Question Numbers */}
      <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-6 gap-1.5 max-h-60 overflow-y-auto p-0.5">
        {Array.from({ length: totalQuestions }).map((_, idx) => {
          const isCurrent = idx === currentIndex;
          const isAnswered = answeredSet.has(idx);
          const isFlagged = flaggedSet.has(idx);

          let buttonStyle = 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100';
          if (isCurrent) {
            buttonStyle = 'bg-indigo-600 text-white font-bold ring-2 ring-indigo-300 border-transparent';
          } else if (isFlagged) {
            buttonStyle = 'bg-amber-50 text-amber-800 border-amber-300 font-semibold';
          } else if (isAnswered) {
            buttonStyle = 'bg-emerald-50 text-emerald-800 border-emerald-300 font-medium';
          }

          return (
            <button
              key={idx}
              type="button"
              onClick={() => onSelectIndex(idx)}
              className={`h-8 rounded-md border text-xs font-mono transition-all flex items-center justify-center ${buttonStyle}`}
              aria-label={`Jump to question ${idx + 1}`}
            >
              {idx + 1}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-2 gap-2 text-[11px] text-slate-500">
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-emerald-100 border border-emerald-400" />
          <span>Answered</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600" />
          <span>Current</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-amber-100 border border-amber-400" />
          <span>Flagged</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-xs bg-slate-50 border border-slate-300" />
          <span>Unvisited</span>
        </div>
      </div>
    </div>
  );
};

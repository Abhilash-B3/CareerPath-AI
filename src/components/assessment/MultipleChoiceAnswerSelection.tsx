import React from 'react';

export interface SafeMultipleChoiceOption {
  id: string;
  option_label: string;
  option_text: string;
  display_order?: number;
}

export interface MultipleChoiceAnswerSelectionProps {
  options: SafeMultipleChoiceOption[];
  selectedOptionId?: string | null;
  onSelectOption: (optionId: string) => void;
  disabled?: boolean;
}

export const MultipleChoiceAnswerSelection: React.FC<MultipleChoiceAnswerSelectionProps> = ({
  options,
  selectedOptionId,
  onSelectOption,
  disabled = false,
}) => {
  return (
    <div className="space-y-2.5 mt-5" role="radiogroup" aria-label="Assessment options">
      {options.map((opt, idx) => {
        const optionKey = opt.option_label || String.fromCharCode(65 + idx);
        const isSelected = selectedOptionId === opt.id;

        return (
          <button
            key={opt.id}
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={disabled}
            onClick={() => onSelectOption(opt.id)}
            className={`w-full flex items-start gap-3.5 p-3.5 rounded-xl border text-left transition-all ${
              isSelected
                ? 'border-indigo-600 bg-indigo-50/50 shadow-xs ring-1 ring-indigo-600'
                : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
            } disabled:cursor-not-allowed disabled:opacity-60`}
          >
            <span
              className={`flex items-center justify-center w-6 h-6 rounded-md text-xs font-semibold shrink-0 transition-colors ${
                isSelected
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-100 text-slate-600 border border-slate-200'
              }`}
            >
              {optionKey}
            </span>
            <span className="text-xs sm:text-sm text-slate-800 pt-0.5 leading-relaxed font-normal whitespace-pre-wrap">
              {opt.option_text}
            </span>
          </button>
        );
      })}
    </div>
  );
};

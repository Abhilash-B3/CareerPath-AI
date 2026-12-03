import React from 'react';
import { APPROVED_SKILLS } from '../../constants/skills';
import { ApprovedSkillId } from '../../types';
import { Check } from 'lucide-react';

export interface SkillSelectorProps {
  selectedSkillId: ApprovedSkillId | 'all';
  onSelectSkill: (skillId: ApprovedSkillId | 'all') => void;
  allowAll?: boolean;
  className?: string;
}

export const SkillSelector: React.FC<SkillSelectorProps> = ({
  selectedSkillId,
  onSelectSkill,
  allowAll = true,
  className = '',
}) => {
  return (
    <div className={`flex flex-wrap items-center gap-1.5 p-1 bg-slate-100/90 rounded-lg border border-slate-200/80 ${className}`}>
      {allowAll && (
        <button
          type="button"
          onClick={() => onSelectSkill('all')}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
            selectedSkillId === 'all'
              ? 'bg-white text-slate-900 shadow-xs font-semibold'
              : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
          }`}
        >
          All 6 Skills
        </button>
      )}
      {APPROVED_SKILLS.map((skill) => {
        const isSelected = selectedSkillId === skill.id;
        return (
          <button
            key={skill.id}
            type="button"
            onClick={() => onSelectSkill(skill.id)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 ${
              isSelected
                ? 'bg-white text-indigo-700 shadow-xs font-semibold ring-1 ring-indigo-200'
                : 'text-slate-600 hover:text-slate-900 hover:bg-white/50'
            }`}
          >
            {isSelected && <Check className="w-3 h-3 text-indigo-600" />}
            <span>{skill.name}</span>
          </button>
        );
      })}
    </div>
  );
};

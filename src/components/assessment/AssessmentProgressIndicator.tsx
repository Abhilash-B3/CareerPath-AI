import React from 'react';
import { APPROVED_SKILLS } from '../../constants/skills';
import { ApprovedSkillId } from '../../types';

export interface AssessmentProgressIndicatorProps {
  currentQuestionIndex: number;
  totalQuestions: number;
  answeredCount: number;
  currentSkillId: ApprovedSkillId;
}

export const AssessmentProgressIndicator: React.FC<AssessmentProgressIndicatorProps> = ({
  currentQuestionIndex,
  totalQuestions,
  answeredCount,
  currentSkillId,
}) => {
  const progressPercent = totalQuestions > 0 ? Math.round((answeredCount / totalQuestions) * 100) : 0;

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between text-xs text-slate-600">
        <span className="font-medium">
          Question <span className="text-slate-900 font-semibold">{currentQuestionIndex + 1}</span> of{' '}
          <span className="text-slate-900 font-semibold">{totalQuestions}</span>
        </span>
        <span className="font-mono text-slate-500">
          {answeredCount} / {totalQuestions} answered ({progressPercent}%)
        </span>
      </div>

      {/* Primary Progress Bar */}
      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
        <div
          className="h-full bg-indigo-600 transition-all duration-300 rounded-full"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* 6-Skill Progress Segments */}
      <div className="grid grid-cols-6 gap-1 pt-1">
        {APPROVED_SKILLS.map((skill) => {
          const isCurrent = skill.id === currentSkillId;
          return (
            <div key={skill.id} className="flex flex-col items-center">
              <span
                className={`text-[10px] truncate max-w-full font-medium ${
                  isCurrent ? 'text-indigo-600 font-semibold' : 'text-slate-400'
                }`}
                title={skill.name}
              >
                {skill.name}
              </span>
              <div
                className={`w-full h-1 rounded-full mt-0.5 ${
                  isCurrent ? 'bg-indigo-600' : 'bg-slate-200'
                }`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
};

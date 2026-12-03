import React from 'react';
import { QuestionSource } from '../../types';
import { Bot, UserCheck, ShieldCheck } from 'lucide-react';

export interface SourceProvenanceDisplayProps {
  source: QuestionSource;
  reviewedBy?: string;
  className?: string;
}

export const SourceProvenanceDisplay: React.FC<SourceProvenanceDisplayProps> = ({
  source,
  reviewedBy,
  className = '',
}) => {
  const configs: Record<
    QuestionSource,
    { label: string; icon: React.ReactNode; textClass: string }
  > = {
    manual_admin: {
      label: 'Admin Authored',
      icon: <ShieldCheck className="w-3.5 h-3.5" />,
      textClass: 'text-slate-700',
    },
    ai_generated: {
      label: 'AI-Generated (Gemini Engine)',
      icon: <Bot className="w-3.5 h-3.5" />,
      textClass: 'text-indigo-700',
    },
    faculty_curated: {
      label: 'Faculty Curated',
      icon: <UserCheck className="w-3.5 h-3.5" />,
      textClass: 'text-teal-700',
    },
  };

  const current = configs[source] || configs.manual_admin;

  return (
    <div className={`inline-flex items-center gap-1.5 text-xs text-slate-500 ${className}`}>
      <span className={`inline-flex items-center gap-1 font-medium ${current.textClass}`}>
        {current.icon}
        <span>{current.label}</span>
      </span>
      {reviewedBy && (
        <>
          <span aria-hidden="true">·</span>
          <span>Verified by {reviewedBy}</span>
        </>
      )}
    </div>
  );
};

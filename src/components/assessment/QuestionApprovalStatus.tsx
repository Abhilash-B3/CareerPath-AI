import React from 'react';
import { QuestionApprovalState } from '../../types';
import { CheckCircle2, Clock, XCircle, FileEdit } from 'lucide-react';

export interface QuestionApprovalStatusProps {
  status: QuestionApprovalState;
  className?: string;
}

export const QuestionApprovalStatus: React.FC<QuestionApprovalStatusProps> = ({
  status,
  className = '',
}) => {
  const configs: Record<
    QuestionApprovalState,
    { label: string; icon: React.ReactNode; textClass: string }
  > = {
    draft: {
      label: 'Draft',
      icon: <FileEdit className="w-3.5 h-3.5" />,
      textClass: 'text-slate-600',
    },
    pending_review: {
      label: 'Pending Review',
      icon: <Clock className="w-3.5 h-3.5" />,
      textClass: 'text-amber-700',
    },
    approved: {
      label: 'Approved',
      icon: <CheckCircle2 className="w-3.5 h-3.5" />,
      textClass: 'text-emerald-700',
    },
    rejected: {
      label: 'Rejected',
      icon: <XCircle className="w-3.5 h-3.5" />,
      textClass: 'text-rose-700',
    },
  };

  const current = configs[status] || configs.pending_review;

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${current.textClass} ${className}`}>
      {current.icon}
      <span>{current.label}</span>
    </span>
  );
};

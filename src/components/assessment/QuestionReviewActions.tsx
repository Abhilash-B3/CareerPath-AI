import React from 'react';
import { Button } from '../ui/Button';
import { Check, X, Edit3, Flag } from 'lucide-react';

export interface QuestionReviewActionsProps {
  onApprove?: () => void;
  onReject?: () => void;
  onEdit?: () => void;
  onFlag?: () => void;
  disabled?: boolean;
  className?: string;
}

export const QuestionReviewActions: React.FC<QuestionReviewActionsProps> = ({
  onApprove,
  onReject,
  onEdit,
  onFlag,
  disabled = false,
  className = '',
}) => {
  return (
    <div className={`flex items-center gap-1.5 ${className}`}>
      {onApprove && (
        <Button
          variant="primary"
          size="sm"
          onClick={onApprove}
          disabled={disabled}
          leftIcon={<Check className="w-3.5 h-3.5" />}
          className="bg-emerald-600 hover:bg-emerald-700"
        >
          Approve
        </Button>
      )}
      {onReject && (
        <Button
          variant="danger"
          size="sm"
          onClick={onReject}
          disabled={disabled}
          leftIcon={<X className="w-3.5 h-3.5" />}
        >
          Reject
        </Button>
      )}
      {onEdit && (
        <Button
          variant="outline"
          size="sm"
          onClick={onEdit}
          disabled={disabled}
          leftIcon={<Edit3 className="w-3.5 h-3.5" />}
        >
          Edit
        </Button>
      )}
      {onFlag && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onFlag}
          disabled={disabled}
          leftIcon={<Flag className="w-3.5 h-3.5 text-amber-600" />}
          title="Flag for second review"
        >
          Flag
        </Button>
      )}
    </div>
  );
};

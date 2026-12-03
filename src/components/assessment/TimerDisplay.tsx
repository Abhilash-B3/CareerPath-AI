import React from 'react';
import { Clock } from 'lucide-react';

export interface TimerDisplayProps {
  remainingSeconds: number;
  totalSeconds: number;
  warningThresholdSeconds?: number;
  className?: string;
}

export const TimerDisplay: React.FC<TimerDisplayProps> = ({
  remainingSeconds,
  warningThresholdSeconds = 300, // 5 minutes
  className = '',
}) => {
  const minutes = Math.floor(remainingSeconds / 60);
  const seconds = remainingSeconds % 60;
  const isUrgent = remainingSeconds <= warningThresholdSeconds;

  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <div
      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-xs transition-colors ${
        isUrgent
          ? 'bg-rose-50 text-rose-700 border-rose-300 font-bold'
          : 'bg-slate-50 text-slate-700 border-slate-200'
      } ${className}`}
      aria-label={`Time remaining: ${formattedTime}`}
    >
      <Clock className={`w-3.5 h-3.5 ${isUrgent ? 'text-rose-600 animate-pulse' : 'text-slate-500'}`} />
      <span className="tabular-nums font-semibold">{formattedTime}</span>
    </div>
  );
};

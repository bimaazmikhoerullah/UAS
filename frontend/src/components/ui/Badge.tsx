import React from 'react';
import { AlertCircle, CheckCircle2, Clock, PauseCircle, Info } from 'lucide-react';

export interface StatusIndicatorProps {
  tone: 'success' | 'warning' | 'danger' | 'neutral' | 'primary';
  label: string;
}

export const StatusBadge: React.FC<StatusIndicatorProps> = ({ tone, label }) => {
  const map: Record<
    StatusIndicatorProps['tone'],
    { text: string; Icon: React.ElementType }
  > = {
    success: { text: 'text-[#16A34A]', Icon: CheckCircle2 },
    warning: { text: 'text-[#D97706]', Icon: Clock },
    danger: { text: 'text-[#DC2626]', Icon: AlertCircle },
    neutral: { text: 'text-[#64748B]', Icon: PauseCircle },
    primary: { text: 'text-[#2563EB]', Icon: Info },
  };

  const { text, Icon } = map[tone];

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${text}`}>
      <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
};

import React from 'react';
import { AlertCircle, AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export interface AlertProps {
  variant?: 'info' | 'success' | 'warning' | 'danger';
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export const Alert: React.FC<AlertProps> = ({
  variant = 'info',
  title,
  children,
  className = '',
}) => {
  const styles: Record<
    NonNullable<AlertProps['variant']>,
    { container: string; iconColor: string; titleColor: string; Icon: React.ElementType }
  > = {
    info: {
      container: 'bg-[#EFF6FF] border-[#DBEAFE] text-[#1E3A8A]',
      iconColor: 'text-[#2563EB]',
      titleColor: 'text-[#1E3A8A]',
      Icon: Info,
    },
    success: {
      container: 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534]',
      iconColor: 'text-[#16A34A]',
      titleColor: 'text-[#14532D]',
      Icon: CheckCircle2,
    },
    warning: {
      container: 'bg-[#FFFBEB] border-[#FDE68A] text-[#92400E]',
      iconColor: 'text-[#D97706]',
      titleColor: 'text-[#78350F]',
      Icon: AlertTriangle,
    },
    danger: {
      container: 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B]',
      iconColor: 'text-[#DC2626]',
      titleColor: 'text-[#7F1D1D]',
      Icon: AlertCircle,
    },
  };

  const { container, iconColor, titleColor, Icon } = styles[variant];

  return (
    <div
      role={variant === 'danger' || variant === 'warning' ? 'alert' : 'status'}
      className={`rounded-xl border p-3.5 flex items-start gap-3 text-sm ${container} ${className}`}
    >
      <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${iconColor}`} aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-0.5">
        {title && <p className={`font-semibold ${titleColor}`}>{title}</p>}
        <div className="leading-relaxed">{children}</div>
      </div>
    </div>
  );
};

import React, { useId } from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
  leftIcon?: React.ReactNode;
  rightAdornment?: React.ReactNode;
  optionalLabel?: string;
  labelRight?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  hint,
  leftIcon,
  rightAdornment,
  optionalLabel,
  labelRight,
  id,
  className = '',
  required,
  ...props
}) => {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;

  return (
    <div className="w-full space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-[#0F172A]"
        >
          {label}
          {required && (
            <span className="text-[#DC2626] ml-0.5" aria-hidden="true">
              *
            </span>
          )}
        </label>
        {labelRight ?? (optionalLabel && (
          <span className="text-xs text-[#64748B]">{optionalLabel}</span>
        ))}
      </div>

      <div className="relative flex items-center">
        {leftIcon && (
          <span
            className="absolute left-3.5 text-[#64748B] pointer-events-none flex items-center"
            aria-hidden="true"
          >
            {leftIcon}
          </span>
        )}

        <input
          id={inputId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={
            error ? errorId : hint ? hintId : undefined
          }
          className={`w-full min-h-[44px] rounded-xl bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/25 ${
            leftIcon ? 'pl-10' : 'pl-3.5'
          } ${rightAdornment ? 'pr-11' : 'pr-3.5'} py-2.5 ${
            error
              ? 'border-[#DC2626] focus-visible:border-[#DC2626] focus-visible:ring-[#DC2626]/20'
              : 'border-[#E2E8F0] hover:border-[#CBD5E1] focus-visible:border-[#2563EB]'
          } disabled:bg-[#F8FAFC] disabled:text-[#64748B] ${className}`}
          {...props}
        />

        {rightAdornment && (
          <div className="absolute right-2 flex items-center">
            {rightAdornment}
          </div>
        )}
      </div>

      {error ? (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#DC2626]">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="text-xs text-[#64748B]">
          {hint}
        </p>
      ) : null}
    </div>
  );
};

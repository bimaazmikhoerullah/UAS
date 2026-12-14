import React, { useId } from 'react';
import { ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  placeholder?: string;
  error?: string;
  hint?: string;
}

export const Select: React.FC<SelectProps> = ({
  label,
  options,
  placeholder,
  error,
  hint,
  id,
  required,
  className = '',
  ...props
}) => {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;
  const hintId = `${selectId}-hint`;

  return (
    <div className="w-full space-y-1.5">
      <label htmlFor={selectId} className="block text-sm font-medium text-[#0F172A]">
        {label}
        {required && (
          <span className="text-[#DC2626] ml-0.5" aria-hidden="true">
            *
          </span>
        )}
      </label>

      <div className="relative">
        <select
          id={selectId}
          required={required}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? errorId : hint ? hintId : undefined}
          className={`w-full min-h-[44px] appearance-none rounded-xl bg-white text-sm text-[#0F172A] border pl-3.5 pr-10 py-2.5 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/25 ${
            error
              ? 'border-[#DC2626] focus-visible:border-[#DC2626]'
              : 'border-[#E2E8F0] hover:border-[#CBD5E1] focus-visible:border-[#2563EB]'
          } ${className}`}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>

        <ChevronDown
          className="w-4 h-4 text-[#64748B] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
          aria-hidden="true"
        />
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

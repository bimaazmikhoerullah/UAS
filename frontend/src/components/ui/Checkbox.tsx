import React, { useId } from 'react';
import { Check } from 'lucide-react';

export interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: React.ReactNode;
  error?: string;
}

export const Checkbox: React.FC<CheckboxProps> = ({
  label,
  error,
  checked,
  onChange,
  id,
  className = '',
  ...props
}) => {
  const generatedId = useId();
  const checkboxId = id ?? generatedId;
  const errorId = `${checkboxId}-error`;

  return (
    <div className={`space-y-1 ${className}`}>
      <label
        htmlFor={checkboxId}
        className="inline-flex items-start gap-2.5 cursor-pointer select-none group min-h-[24px]"
      >
        <span className="relative flex items-center justify-center mt-0.5 shrink-0">
          <input
            id={checkboxId}
            type="checkbox"
            checked={checked}
            onChange={onChange}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? errorId : undefined}
            className="peer sr-only"
            {...props}
          />
          <span
            className={`w-5 h-5 rounded-md border flex items-center justify-center transition-colors duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-[#2563EB] peer-focus-visible:ring-offset-2 ${
              checked
                ? 'bg-[#2563EB] border-[#2563EB] text-white'
                : error
                ? 'bg-white border-[#DC2626]'
                : 'bg-white border-[#CBD5E1] group-hover:border-[#2563EB]'
            }`}
          >
            {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />}
          </span>
        </span>
        <span className="text-sm text-[#0F172A] leading-relaxed">{label}</span>
      </label>

      {error && (
        <p id={errorId} role="alert" className="text-xs font-medium text-[#DC2626] pl-7">
          {error}
        </p>
      )}
    </div>
  );
};

import React, { useEffect } from 'react';
import { Delete, RotateCcw } from 'lucide-react';

export interface PinDotsProps {
  length: number;
  maxLength?: number;
  hasError?: boolean;
  label?: string;
}

export const PinDots: React.FC<PinDotsProps> = ({
  length,
  maxLength = 6,
  hasError = false,
  label = 'Indikator digit PIN',
}) => {
  return (
    <div
      className="flex items-center justify-center gap-3 sm:gap-4 py-2"
      role="status"
      aria-label={`${label}: ${length} dari ${maxLength} digit terisi`}
    >
      {Array.from({ length: maxLength }).map((_, idx) => {
        const filled = idx < length;
        const active = idx === length;

        return (
          <div
            key={idx}
            className={`w-11 h-12 sm:w-12 sm:h-14 rounded-xl border flex items-center justify-center transition-all duration-150 ${
              hasError
                ? 'border-[#DC2626] bg-[#FEF2F2]'
                : filled
                ? 'border-[#2563EB] bg-[#EFF6FF]'
                : active
                ? 'border-[#2563EB] bg-white ring-2 ring-[#2563EB]/20'
                : 'border-[#E2E8F0] bg-[#F8FAFC]'
            }`}
          >
            <span
              className={`w-3.5 h-3.5 rounded-full transition-transform duration-150 ${
                filled
                  ? hasError
                    ? 'bg-[#DC2626] scale-100'
                    : 'bg-[#1E3A8A] scale-100'
                  : 'bg-transparent scale-75'
              }`}
            />
          </div>
        );
      })}
    </div>
  );
};

export interface PinKeypadProps {
  onDigit: (digit: string) => void;
  onBackspace: () => void;
  onClear: () => void;
  disabled?: boolean;
}

export const PinKeypad: React.FC<PinKeypadProps> = ({
  onDigit,
  onBackspace,
  onClear,
  disabled = false,
}) => {
  useEffect(() => {
    if (disabled) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault();
        onDigit(e.key);
      } else if (e.key === 'Backspace') {
        e.preventDefault();
        onBackspace();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClear();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, onDigit, onBackspace, onClear]);

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];

  return (
    <div
      className="grid grid-cols-3 gap-2.5 sm:gap-3 max-w-[300px] mx-auto w-full select-none"
      role="group"
      aria-label="Keypad numerik PIN"
    >
      {keys.map((digit) => (
        <button
          key={digit}
          type="button"
          disabled={disabled}
          onClick={() => onDigit(digit)}
          className="h-14 sm:h-15 rounded-xl bg-white border border-[#E2E8F0] text-xl font-bold font-mono-tabular text-[#0F172A] hover:bg-[#EFF6FF] hover:border-[#93C5FD] hover:text-[#1E3A8A] active:scale-[0.97] active:bg-[#DBEAFE] transition-all duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer disabled:opacity-50"
        >
          {digit}
        </button>
      ))}

      <button
        type="button"
        disabled={disabled}
        onClick={onClear}
        aria-label="Hapus semua digit PIN"
        className="h-14 sm:h-15 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#1E3A8A] hover:border-[#DBEAFE] active:scale-[0.97] transition-all duration-100 flex items-center justify-center gap-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer disabled:opacity-50"
      >
        <RotateCcw className="w-4 h-4" aria-hidden="true" />
        <span>Clear</span>
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={() => onDigit('0')}
        className="h-14 sm:h-15 rounded-xl bg-white border border-[#E2E8F0] text-xl font-bold font-mono-tabular text-[#0F172A] hover:bg-[#EFF6FF] hover:border-[#93C5FD] hover:text-[#1E3A8A] active:scale-[0.97] active:bg-[#DBEAFE] transition-all duration-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer disabled:opacity-50"
      >
        0
      </button>

      <button
        type="button"
        disabled={disabled}
        onClick={onBackspace}
        aria-label="Hapus satu digit terakhir"
        className="h-14 sm:h-15 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] hover:bg-[#EFF6FF] hover:text-[#1E3A8A] hover:border-[#DBEAFE] active:scale-[0.97] transition-all duration-100 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] cursor-pointer disabled:opacity-50"
      >
        <Delete className="w-5 h-5" aria-hidden="true" />
      </button>
    </div>
  );
};

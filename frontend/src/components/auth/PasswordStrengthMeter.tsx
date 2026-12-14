import React from 'react';
import { Check, Circle } from 'lucide-react';
import { evaluatePasswordStrength } from '@/src/utils/validation';

export interface PasswordStrengthMeterProps {
  password: string;
}

export const PasswordStrengthMeter: React.FC<PasswordStrengthMeterProps> = ({
  password,
}) => {
  const { score, label, checks } = evaluatePasswordStrength(password);

  const barColors: Record<number, string> = {
    0: 'bg-[#E2E8F0]',
    1: 'bg-[#DC2626]',
    2: 'bg-[#D97706]',
    3: 'bg-[#2563EB]',
    4: 'bg-[#16A34A]',
  };

  const labelColor: Record<number, string> = {
    0: 'text-[#64748B]',
    1: 'text-[#DC2626]',
    2: 'text-[#D97706]',
    3: 'text-[#2563EB]',
    4: 'text-[#16A34A]',
  };

  return (
    <div className="space-y-2.5 pt-1" aria-live="polite">
      <div className="flex items-center justify-between text-xs">
        <span className="text-[#64748B]">Kekuatan kata sandi</span>
        <span className={`font-semibold ${labelColor[score]}`}>{label}</span>
      </div>

      <div className="grid grid-cols-4 gap-1.5" aria-hidden="true">
        {[1, 2, 3, 4].map((step) => (
          <div
            key={step}
            className={`h-1.5 rounded-full transition-colors duration-150 ${
              score >= step ? barColors[score] : 'bg-[#E2E8F0]'
            }`}
          />
        ))}
      </div>

      <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-xs text-[#64748B]">
        {[
          { ok: checks.minLength, text: 'Minimal 8 karakter' },
          { ok: checks.hasUpperAndLower, text: 'Huruf besar & kecil' },
          { ok: checks.hasNumber, text: 'Mengandung angka' },
          { ok: checks.hasSymbol, text: 'Karakter simbol' },
        ].map((item) => (
          <li
            key={item.text}
            className={`flex items-center gap-1.5 ${
              item.ok ? 'text-[#16A34A] font-medium' : 'text-[#64748B]'
            }`}
          >
            {item.ok ? (
              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            ) : (
              <Circle className="w-3 h-3 shrink-0 text-[#CBD5E1]" aria-hidden="true" />
            )}
            <span>{item.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
};

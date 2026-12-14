import React from 'react';
import { HelpCircle, LogOut } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { BrandLogo } from '@/src/components/auth/BrandLogo';

export type OnboardingStepNumber = 1 | 2 | 3 | 4;

export interface OnboardingLayoutProps {
  currentStep: OnboardingStepNumber;
  stepSubtitle?: string;
  title: string;
  description: string;
  maxWidth?: 'md' | 'lg' | 'xl';
  hideStepper?: boolean;
  children: React.ReactNode;
}

export const OnboardingLayout: React.FC<OnboardingLayoutProps> = ({
  title,
  description,
  maxWidth = 'lg',
  children,
}) => {
  const { authSession, resetAllDemoState } = usePosFlow();

  const widthClass =
    maxWidth === 'md'
      ? 'max-w-xl'
      : maxWidth === 'xl'
      ? 'max-w-4xl'
      : 'max-w-2xl';

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Bar */}
      <header className="bg-white border-b border-[#E2E8F0] sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <BrandLogo size="sm" tone="dark" />

          <div className="flex items-center gap-4 min-w-0">
            <div className="hidden sm:flex items-center gap-2 text-xs text-[#64748B] truncate max-w-[240px]">
              <span className="truncate font-medium text-[#0F172A]">
                {authSession.email}
              </span>
            </div>
            <button
              type="button"
              onClick={resetAllDemoState}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#1E3A8A] px-2.5 py-1.5 rounded-lg hover:bg-[#EFF6FF] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Keluar ke Login</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 px-4 py-6 sm:px-6 sm:py-10">
        <div className={`${widthClass} mx-auto space-y-6`}>
          {/* Step Heading */}
          <div className="space-y-1.5 px-1">
            <h1 className="font-display text-2xl sm:text-[28px] font-bold text-[#1E3A8A] tracking-tight [text-wrap:balance]">
              {title}
            </h1>
            <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
              {description}
            </p>
          </div>

          {/* Primary Card Surface */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-5 sm:p-8">
            {children}
          </section>

          {/* Help Footer */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2 px-1 text-xs text-[#64748B]">
            <div className="inline-flex items-center gap-1.5">
              <HelpCircle className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
              <span>Butuh bantuan pengaturan outlet? Data pada tahap ini berjalan dalam mode simulasi UI.</span>
            </div>
            <span className="whitespace-nowrap">WARUNG POS Onboarding</span>
          </div>
        </div>
      </main>
    </div>
  );
};

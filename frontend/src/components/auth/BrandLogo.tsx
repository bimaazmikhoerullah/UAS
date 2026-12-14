import React from 'react';

export interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  tone?: 'dark' | 'light';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  tone = 'dark',
}) => {
  const iconSize = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-11 h-11' : 'w-9 h-9';
  const textSize = size === 'sm' ? 'text-base' : size === 'lg' ? 'text-xl' : 'text-lg';
  const textColor = tone === 'light' ? 'text-white' : 'text-[#1E3A8A]';
  const accentColor = tone === 'light' ? 'text-[#DBEAFE]' : 'text-[#2563EB]';

  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <div
        className={`${iconSize} rounded-xl bg-[#2563EB] flex items-center justify-center shadow-xs shrink-0 border border-[#1D4ED8]`}
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className="w-5 h-5 text-white"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <rect x="3" y="4" width="18" height="12" rx="2.5" />
          <path d="M7 20h10" />
          <path d="M12 16v4" />
          <path d="M7 9h4" />
          <path d="M15 9h2" />
          <path d="M7 12h10" />
        </svg>
      </div>
      <span className={`font-display font-extrabold tracking-tight ${textSize} ${textColor}`}>
        WARUNG <span className={accentColor}>POS</span>
      </span>
    </div>
  );
};

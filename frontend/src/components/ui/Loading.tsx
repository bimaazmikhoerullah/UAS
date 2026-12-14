import React from 'react';
import { Loader2 } from 'lucide-react';

export const LoadingOverlay: React.FC<{ label?: string }> = ({
  label = 'Memproses permintaan...',
}) => (
  <div className="flex items-center justify-center gap-2.5 py-6 text-sm font-medium text-[#1E3A8A]">
    <Loader2 className="w-5 h-5 animate-spin text-[#2563EB]" aria-hidden="true" />
    <span>{label}</span>
  </div>
);

export const OutletSkeletonList: React.FC = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 gap-4" aria-busy="true" aria-label="Memuat daftar outlet">
    {[1, 2, 3, 4].map((item) => (
      <div
        key={item}
        className="rounded-xl border border-[#E2E8F0] bg-white p-5 space-y-3 animate-pulse"
      >
        <div className="flex items-center justify-between gap-3">
          <div className="h-4 w-24 rounded bg-[#EFF6FF]" />
          <div className="h-4 w-16 rounded bg-[#F1F5F9]" />
        </div>
        <div className="h-5 w-3/4 rounded bg-[#E2E8F0]" />
        <div className="h-4 w-full rounded bg-[#F1F5F9]" />
        <div className="h-4 w-2/3 rounded bg-[#F1F5F9]" />
      </div>
    ))}
  </div>
);

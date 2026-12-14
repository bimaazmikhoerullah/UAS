import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  CheckCircle2,
  Clock,
  MapPin,
  Store,
} from 'lucide-react';
import { ASSET_IMAGES } from '@/src/data/mockData';
import { OutletItem } from '@/src/types/pos';
import { StatusBadge } from '@/src/components/ui/Badge';

export interface OutletCardProps {
  outlet: OutletItem;
  selected: boolean;
  onSelect: (outletId: string) => void;
  onEnterOutlet: (outletId: string) => void;
  onQuickView: (outlet: OutletItem) => void;
}

export const OutletCard: React.FC<OutletCardProps> = ({
  outlet,
  selected,
  onSelect,
  onEnterOutlet,
  onQuickView,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  const statusMap = {
    active: { tone: 'success' as const, label: 'Buka · Aktif' },
    pending: { tone: 'warning' as const, label: 'Perlu Setup' },
    inactive: { tone: 'neutral' as const, label: 'Tutup · Nonaktif' },
  };

  const statusMeta = statusMap[outlet.status];

  return (
    <article
      onClick={() => onSelect(outlet.id)}
      className={`rounded-2xl border p-5 sm:p-6 transition-all duration-150 flex flex-col justify-between gap-4 cursor-pointer ${
        selected
          ? 'bg-[#EFF6FF]/60 border-[#2563EB] ring-1 ring-[#2563EB] shadow-sm'
          : 'bg-white border-[#E2E8F0] hover:border-[#93C5FD] hover:shadow-sm'
      }`}
    >
      <div className="space-y-4">
        {/* Top Row: Status + Main Branch Tag + ID */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <StatusBadge tone={statusMeta.tone} label={statusMeta.label} />
            {outlet.isMainBranch && (
              <>
                <span className="text-[#CBD5E1]" aria-hidden="true">
                  ·
                </span>
                <span className="text-xs font-bold text-[#1E3A8A]">
                  Cabang Pusat
                </span>
              </>
            )}
            {selected && (
              <CheckCircle2
                className="w-4 h-4 text-[#2563EB] shrink-0"
                aria-label="Outlet terpilih"
              />
            )}
          </div>

          <span className="text-xs font-mono-tabular font-medium text-[#64748B]">
            ID: {outlet.code}
          </span>
        </div>

        {/* Outlet Info Header with Visual */}
        <div className="flex items-start gap-4">
          <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] shrink-0 overflow-hidden flex items-center justify-center">
            {outlet.isMainBranch && !imgFailed ? (
              <img
                src={ASSET_IMAGES.authShowcase}
                alt={`Tampilan ${outlet.name}`}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Store className="w-7 h-7 text-[#2563EB]" aria-hidden="true" />
            )}
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <h3 className="font-display text-base sm:text-lg font-bold text-[#0F172A] leading-snug truncate">
              {outlet.name}
            </h3>
            <p className="text-xs sm:text-sm text-[#64748B] flex items-start gap-1.5">
              <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
              <span className="line-clamp-2">
                {outlet.address}, {outlet.city}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#2563EB] font-medium pt-0.5">
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{outlet.operatingHours ?? '07:00 - 21:00 WIB'}</span>
              </span>
              <span className="text-[#CBD5E1]" aria-hidden="true">
                ·
              </span>
              <span className="text-[#64748B]">{outlet.category}</span>
            </div>
          </div>
        </div>

        {/* Operating Snapshot Metrics */}
        <div className="grid grid-cols-3 gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
          <div className="min-w-0">
            <p className="text-[11px] text-[#64748B]">Kasir</p>
            <p className="text-xs sm:text-sm font-bold text-[#1E3A8A] font-mono-tabular truncate">
              {outlet.activeCashiers ?? 1} Aktif
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#64748B]">Shift Berjalan</p>
            <p className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
              {outlet.status === 'inactive' ? 'Nonaktif' : 'Siang (07-15)'}
            </p>
          </div>
          <div className="min-w-0">
            <p className="text-[11px] text-[#64748B]">Penjualan Hari Ini</p>
            <p className="text-xs sm:text-sm font-bold text-[#2563EB] font-mono-tabular truncate">
              {outlet.todayReceipts ?? 0} Struk
            </p>
          </div>
        </div>
      </div>

      {/* Action Section */}
      <div className="pt-1 flex items-center gap-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onEnterOutlet(outlet.id);
          }}
          className={`flex-1 min-h-[42px] px-4 py-2 rounded-xl font-semibold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
            selected
              ? 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
              : 'bg-[#1E3A8A] hover:bg-[#2563EB] text-white'
          }`}
        >
          <span>Masuk ke Toko Ini</span>
          <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onQuickView(outlet);
          }}
          title="Lihat Rekap Cepat"
          aria-label={`Lihat rekap cepat ${outlet.name}`}
          className="w-11 h-[42px] rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
        >
          <BarChart3 className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};

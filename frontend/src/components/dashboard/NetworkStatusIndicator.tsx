import React, { useEffect, useRef, useState } from 'react';
import { RefreshCw, Wifi, WifiOff } from 'lucide-react';
import { UseNetworkStatusResult } from '@/src/hooks/useNetworkStatus';
import { Button } from '@/src/components/ui/Button';

export interface NetworkStatusIndicatorProps {
  network: UseNetworkStatusResult;
}

export const NetworkStatusIndicator: React.FC<NetworkStatusIndicatorProps> = ({
  network,
}) => {
  const [popoverOpen, setPopoverOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!popoverOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setPopoverOpen(false);
      }
    };

    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPopoverOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [popoverOpen]);

  const {
    state,
    isOnline,
    isBrowserOnline,
    isSimulatedOffline,
    lastCheckedAt,
    checkConnection,
    toggleSimulatedOffline,
  } = network;

  const formattedTime = lastCheckedAt
    ? lastCheckedAt.toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
    : '—';

  const triggerStyles =
    state === 'checking'
      ? 'bg-[#EFF6FF] border-[#DBEAFE] text-[#1E3A8A]'
      : isOnline
      ? 'bg-[#F0FDF4] border-[#BBF7D0] text-[#166534] hover:bg-[#DCFCE7]'
      : 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] hover:bg-[#FEE2E2]';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setPopoverOpen((prev) => !prev)}
        aria-expanded={popoverOpen}
        aria-haspopup="dialog"
        aria-label={`Status koneksi backend: ${
          state === 'checking'
            ? 'Sedang memeriksa'
            : isOnline
            ? 'Terhubung'
            : 'Koneksi Terputus'
        }`}
        className={`inline-flex items-center gap-2 min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${triggerStyles}`}
      >
        {state === 'checking' ? (
          <RefreshCw className="w-3.5 h-3.5 animate-spin text-[#2563EB] shrink-0" aria-hidden="true" />
        ) : isOnline ? (
          <Wifi className="w-3.5 h-3.5 text-[#16A34A] shrink-0" aria-hidden="true" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-[#DC2626] shrink-0" aria-hidden="true" />
        )}
        <span>
          {state === 'checking'
            ? 'Memeriksa...'
            : isOnline
            ? 'Server Terhubung'
            : 'Koneksi Terputus'}
        </span>
      </button>

      {popoverOpen && (
        <div
          role="dialog"
          aria-label="Detail status koneksi backend"
          className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl bg-white border border-[#E2E8F0] shadow-lg p-4 z-40 space-y-3.5"
        >
          <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
            <div>
              <p className="font-display text-sm font-bold text-[#1E3A8A]">
                Status Layanan Backend
              </p>
              <p className="text-xs text-[#64748B]">
                Pemantauan koneksi kasir ke layanan server
              </p>
            </div>
            {isOnline ? (
              <Wifi className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <WifiOff className="w-4 h-4 text-[#DC2626] shrink-0 mt-0.5" aria-hidden="true" />
            )}
          </div>

          <dl className="space-y-2 text-xs">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#64748B]">Jaringan Perangkat</dt>
              <dd className="font-semibold text-[#0F172A]">
                {isBrowserOnline ? 'Online' : 'Offline'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#64748B]">Koneksi Backend</dt>
              <dd
                className={`font-semibold ${
                  isOnline ? 'text-[#16A34A]' : 'text-[#DC2626]'
                }`}
              >
                {isOnline ? 'Terhubung' : 'Terputus'}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#64748B]">Terakhir Dicek</dt>
              <dd className="font-mono-tabular text-[#0F172A]">{formattedTime}</dd>
            </div>
          </dl>

          <div className="pt-2 border-t border-[#E2E8F0] flex flex-col gap-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              fullWidth
              loading={state === 'checking'}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
              onClick={() => void checkConnection()}
            >
              Cek Ulang Koneksi
            </Button>
            <Button
              type="button"
              variant={isSimulatedOffline ? 'secondary' : 'outline'}
              size="sm"
              fullWidth
              onClick={toggleSimulatedOffline}
            >
              {isSimulatedOffline
                ? 'Matikan Simulasi Putus Koneksi'
                : 'Simulasi Koneksi Terputus'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
};

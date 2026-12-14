import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Hourglass,
  Info,
  RefreshCw,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  ShiftSwapRequest,
  ShiftSwapStatus,
  StaffShiftEntry,
} from '@/src/types/pos';
import { Modal } from '@/src/components/ui/Modal';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';

export interface ShiftSwapModalProps {
  open: boolean;
  onClose: () => void;
  requesterName: string;
  requesterShiftLabel: string;
  outletName: string;
  staffShifts: StaffShiftEntry[];
  swapRequests: ShiftSwapRequest[];
  canApproveRequests: boolean;
  onSubmitSwap: (payload: {
    requesterName: string;
    requesterShiftLabel: string;
    targetPeerName: string;
    targetPeerRole: string;
    targetPeerShiftLabel: string;
    targetDate: string;
    reason: string;
  }) => void;
  onResolveSwap: (
    requestId: string,
    status: ShiftSwapStatus,
    reviewNote?: string
  ) => void;
}

interface PeerCandidate {
  id: string;
  name: string;
  initials: string;
  role: string;
  shiftLabel: string;
  timeWindow: string;
}

function getSwapStatusMeta(status: ShiftSwapStatus): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case 'approved':
      return {
        label: 'Disetujui',
        badgeClass: 'bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A]',
      };
    case 'rejected':
      return {
        label: 'Ditolak',
        badgeClass: 'bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626]',
      };
    case 'delayed':
      return {
        label: 'Ditunda',
        badgeClass: 'bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706]',
      };
    case 'pending':
    default:
      return {
        label: 'Menunggu Admin',
        badgeClass: 'bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB]',
      };
  }
}

export const ShiftSwapModal: React.FC<ShiftSwapModalProps> = ({
  open,
  onClose,
  requesterName,
  requesterShiftLabel,
  outletName,
  staffShifts,
  swapRequests,
  canApproveRequests,
  onSubmitSwap,
  onResolveSwap,
}) => {
  const peerCandidates = useMemo<PeerCandidate[]>(() => {
    const filtered = staffShifts.filter(
      (s) =>
        s.staffName.toLowerCase() !== requesterName.toLowerCase() &&
        s.shiftPeriod !== 'off'
    );
    if (filtered.length > 0) {
      return filtered.slice(0, 4).map((s) => ({
        id: s.id,
        name: s.staffName,
        initials: s.initials,
        role: s.roleTitle,
        shiftLabel:
          s.shiftPeriod === 'pagi'
            ? 'Shift Pagi'
            : s.shiftPeriod === 'siang'
            ? 'Shift Siang'
            : 'Shift Malam',
        timeWindow: `${s.scheduleTime} WIB`,
      }));
    }
    return [
      {
        id: 'peer-siti',
        name: 'Siti Rahmawati',
        initials: 'SR',
        role: 'Kasir Pagi',
        shiftLabel: 'Shift Pagi',
        timeWindow: '06:00 - 14:00 WIB',
      },
      {
        id: 'peer-dimas',
        name: 'Dimas Wicaksono',
        initials: 'DW',
        role: 'Pramuniaga & Kasir',
        shiftLabel: 'Shift Siang',
        timeWindow: '14:00 - 22:00 WIB',
      },
      {
        id: 'peer-hendra',
        name: 'Hendra Wijaya',
        initials: 'HW',
        role: 'Keamanan & Kasir Malam',
        shiftLabel: 'Shift Malam',
        timeWindow: '22:00 - 06:00 WIB',
      },
    ];
  }, [staffShifts, requesterName]);

  const [targetDate, setTargetDate] = useState<string>('2026-11-18');
  const [selectedPeerId, setSelectedPeerId] = useState<string>(
    () => peerCandidates[0]?.id ?? ''
  );
  const [reason, setReason] = useState<string>('');
  const [consentChecked, setConsentChecked] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    if (!peerCandidates.some((p) => p.id === selectedPeerId)) {
      setSelectedPeerId(peerCandidates[0]?.id ?? '');
    }
  }, [open, peerCandidates, selectedPeerId]);

  const activePeer =
    peerCandidates.find((p) => p.id === selectedPeerId) ?? peerCandidates[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    if (!targetDate) {
      setErrorMsg('Pilih tanggal pengganti/penukaran shift terlebih dahulu.');
      return;
    }
    if (!activePeer) {
      setErrorMsg('Pilih rekan kerja yang bersedia bertukar shift.');
      return;
    }
    if (reason.trim().length < 5) {
      setErrorMsg(
        'Tuliskan alasan penukaran shift minimal 5 karakter agar supervisor mudah mengevaluasi.'
      );
      return;
    }
    if (!consentChecked) {
      setErrorMsg(
        `Harap centang konfirmasi kesepakatan awal dengan ${activePeer.name}.`
      );
      return;
    }

    onSubmitSwap({
      requesterName,
      requesterShiftLabel,
      targetPeerName: activePeer.name,
      targetPeerRole: activePeer.role,
      targetPeerShiftLabel: `${activePeer.shiftLabel} (${activePeer.timeWindow})`,
      targetDate,
      reason: reason.trim(),
    });

    setReason('');
    setSuccessMsg(
      `Pengajuan tukar shift dengan ${activePeer.name} berhasil dikirim! Status: Menunggu Tanggapan Admin.`
    );
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Ajukan Tukar Shift"
      description={`Pemohon: ${requesterName} • ${requesterShiftLabel} • ${outletName}`}
      size="xl"
    >
      <div className="space-y-4">
        {errorMsg && <Alert variant="danger">{errorMsg}</Alert>}
        {successMsg && <Alert variant="success">{successMsg}</Alert>}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* LEFT COLUMN: FORM PENGAJUAN (7 Cols) */}
          <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-4">
            {/* Ketentuan H-1 Banner */}
            <div className="p-3.5 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-[#D97706] text-white flex items-center justify-center shrink-0 mt-0.5">
                <AlertTriangle className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h4 className="text-xs font-bold text-[#92400E]">
                  Ketentuan Pengajuan Tukar Shift (H-1)
                </h4>
                <p className="text-xs text-[#78350F] mt-0.5 leading-relaxed">
                  Pengajuan tukar shift wajib dilakukan minimal 1 hari (24 jam) sebelum
                  jadwal shift dimulai. Pengajuan mendadak memerlukan persetujuan
                  langsung Pemilik/Supervisor Toko.
                </p>
              </div>
            </div>

            {/* Date Selection */}
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <label
                  htmlFor="targetSwapDate"
                  className="text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5"
                >
                  <Calendar className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                  <span>Pilih Tanggal Pengganti / Ditukar</span>
                </label>
                <button
                  type="button"
                  onClick={() => setTargetDate('2026-11-18')}
                  className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-semibold hover:bg-[#DBEAFE] cursor-pointer"
                >
                  Besok (18 Nov 2026)
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                <input
                  id="targetSwapDate"
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#2563EB] text-xs font-semibold text-[#0F172A] font-mono-tabular focus:outline-none"
                />
                <div className="px-3 py-2 rounded-xl bg-white border border-[#E2E8F0] flex items-center gap-2">
                  <Info className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <p className="text-[10px] text-[#64748B] leading-tight">
                      Shift Anda Ditukar:
                    </p>
                    <p className="text-xs font-bold text-[#1E3A8A] truncate">
                      {requesterShiftLabel}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 1: Peer Selector */}
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white text-[11px] font-bold flex items-center justify-center">
                    1
                  </span>
                  Mengajukan ke Siapa? (Pilih Rekan Kerja)
                </span>
                <span className="text-[11px] font-semibold text-[#2563EB]">
                  {peerCandidates.length} Staf Tersedia
                </span>
              </div>

              <div className="grid grid-cols-1 gap-2">
                {peerCandidates.map((peer) => {
                  const selected = activePeer?.id === peer.id;
                  return (
                    <button
                      key={peer.id}
                      type="button"
                      onClick={() => setSelectedPeerId(peer.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all flex items-center gap-3 cursor-pointer ${
                        selected
                          ? 'bg-[#EFF6FF] border-[#2563EB] ring-1 ring-[#2563EB]'
                          : 'bg-white border-[#E2E8F0] hover:border-[#93C5FD]'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          selected
                            ? 'bg-[#2563EB] border-[#2563EB] text-white'
                            : 'bg-white border-[#CBD5E1] text-transparent'
                        }`}
                      >
                        <Check className="w-3 h-3" />
                      </span>

                      <div className="w-10 h-10 rounded-full bg-[#DBEAFE] text-[#1E3A8A] font-display font-bold text-xs flex items-center justify-center shrink-0">
                        {peer.initials}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                            {peer.name}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#F8FAFC] border border-[#E2E8F0] text-[10px] font-semibold text-[#475569] shrink-0">
                            {peer.role}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B] flex items-center gap-1 mt-0.5 font-mono-tabular">
                          <Clock className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                          <span>
                            {peer.shiftLabel} ({peer.timeWindow})
                          </span>
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Section 2: Alasan Penukaran */}
            <div className="space-y-1.5">
              <label
                htmlFor="swapReasonInput"
                className="text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5"
              >
                <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white text-[11px] font-bold flex items-center justify-center">
                  2
                </span>
                Alasan Penukaran / Keterangan Keperluan
              </label>
              <textarea
                id="swapReasonInput"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Contoh: Menghadiri acara keluarga / jadwal kuliah / keperluan mendadak..."
                className="w-full p-3 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#2563EB] text-xs text-[#0F172A] focus:outline-none resize-none"
              />
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#64748B]">
                <span>Pilihan cepat:</span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setReason(
                        'Keperluan mendesak keluarga di pagi hari, sudah dikoordinasikan.'
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] font-semibold hover:bg-[#DBEAFE] cursor-pointer"
                  >
                    + Keperluan Keluarga
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setReason('Jadwal kuliah / ujian kampus di jam shift terkait.')
                    }
                    className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] font-semibold hover:bg-[#DBEAFE] cursor-pointer"
                  >
                    + Jadwal Kuliah
                  </button>
                </div>
              </div>
            </div>

            {/* Section 3: Consent */}
            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
              <input
                type="checkbox"
                checked={consentChecked}
                onChange={(e) => setConsentChecked(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
              />
              <span className="text-xs text-[#0F172A] leading-relaxed">
                <strong className="text-[#1E3A8A]">Konfirmasi Rekan:</strong> Saya
                telah berkomunikasi langsung dan mendapatkan persetujuan awal dari{' '}
                <strong>{activePeer?.name ?? 'rekan staf terkait'}</strong>.
              </span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="md" onClick={onClose}>
                Batal
              </Button>
              <Button
                type="submit"
                variant="primary"
                size="md"
                leftIcon={<Send className="w-4 h-4" />}
              >
                Kirim Pengajuan Tukar Shift
              </Button>
            </div>
          </form>

          {/* RIGHT COLUMN: ALUR VERIFIKASI ADMIN & RIWAYAT (5 Cols) */}
          <div className="lg:col-span-5 bg-[#F8FAFC] rounded-2xl border border-[#E2E8F0] p-4 space-y-4">
            <div>
              <h3 className="text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <span>Alur Verifikasi Pemilik / Admin</span>
              </h3>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                Status evaluasi dan sinkronisasi otomatis ke mesin kasir POS:
              </p>
            </div>

            <div className="space-y-2">
              <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-start gap-2.5">
                <div className="w-6 h-6 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0 mt-0.5">
                  <Hourglass className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#0F172A]">
                      Menunggu Tanggapan
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#FFFBEB] text-[#D97706] text-[10px] font-bold">
                      Review 1x24 Jam
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Notifikasi dikirim ke supervisor &amp; rekan pengganti.
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-start gap-2.5">
                <div className="w-6 h-6 rounded-full bg-[#F0FDF4] text-[#16A34A] flex items-center justify-center shrink-0 mt-0.5">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#16A34A]">
                      Disetujui (Approved)
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#F0FDF4] text-[#16A34A] text-[10px] font-bold">
                      Otomatis Update
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Jadwal di kasir POS langsung tersinkronisasi tanpa penalti.
                  </p>
                </div>
              </div>

              <div className="p-2.5 rounded-xl bg-white border border-[#E2E8F0] flex items-start gap-2.5">
                <div className="w-6 h-6 rounded-full bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0 mt-0.5">
                  <XCircle className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[#DC2626]">
                      Ditolak / Penyesuaian
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-[#FEF2F2] text-[#DC2626] text-[10px] font-bold">
                      Ada Catatan
                    </span>
                  </div>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Alasan supervisor tercatat langsung di riwayat pengajuan.
                  </p>
                </div>
              </div>
            </div>

            {/* Live Riwayat Pengajuan */}
            <div className="pt-2 border-t border-[#E2E8F0] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#0F172A]">
                  Riwayat Pengajuan Terakhir
                </span>
                <span className="text-[11px] font-mono-tabular text-[#64748B]">
                  {swapRequests.length} pengajuan
                </span>
              </div>

              <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
                {swapRequests.map((req) => {
                  const meta = getSwapStatusMeta(req.status);
                  return (
                    <div
                      key={req.id}
                      className="p-3 rounded-xl bg-white border border-[#E2E8F0] space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#0F172A] truncate">
                          {req.requesterName} ↔ {req.targetPeerName}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${meta.badgeClass}`}
                        >
                          {meta.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#64748B]">
                        {req.targetDate} · {req.reason}
                      </p>
                      {req.reviewNote && (
                        <p className="text-[11px] text-[#2563EB] font-medium">
                          {req.reviewerName ? `${req.reviewerName}: ` : ''}
                          {req.reviewNote}
                        </p>
                      )}
                      {canApproveRequests && req.status === 'pending' && (
                        <div className="flex items-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() => onResolveSwap(req.id, 'approved')}
                            className="px-2.5 py-1 rounded-lg bg-[#16A34A] hover:bg-[#15803D] text-white text-[11px] font-semibold cursor-pointer"
                          >
                            Setujui
                          </button>
                          <button
                            type="button"
                            onClick={() => onResolveSwap(req.id, 'delayed')}
                            className="px-2.5 py-1 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] text-[11px] font-semibold cursor-pointer"
                          >
                            Tunda
                          </button>
                          <button
                            type="button"
                            onClick={() => onResolveSwap(req.id, 'rejected')}
                            className="px-2.5 py-1 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[11px] font-semibold cursor-pointer"
                          >
                            Tolak
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <RefreshCw className="w-3 h-3 text-[#2563EB]" />
                <span>Sinkron dengan Roster Kasir POS</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </Modal>
  );
};

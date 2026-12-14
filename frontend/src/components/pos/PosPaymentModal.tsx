import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Camera,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Info,
  LockKeyhole,
  Printer,
  QrCode,
  RefreshCw,
  ReceiptText,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
  Zap,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { MemberCustomer, PosPaymentMethod } from '@/src/types/pos';
import { Button } from '@/src/components/ui/Button';
import { StatusBadge } from '@/src/components/ui/Badge';
import { formatRupiah } from '@/src/utils/validation';

export interface PosPaymentSuccessPayload {
  method: PosPaymentMethod;
  amountPaid: number;
  cashReceived: number;
  changeAmount: number;
  note?: string;
}

export interface PosPaymentModalProps {
  open: boolean;
  onClose: () => void;
  orderNumber: string;
  cashierName: string;
  outletName: string;
  itemCount: number;
  totalAmount: number;
  selectedMember: MemberCustomer;
  onChangeMember: (member: MemberCustomer) => void;
  onCompletePayment: (payload: PosPaymentSuccessPayload) => void;
}

const EDC_BANKS = [
  { id: 'bca', label: 'BCA EDC', tid: 'TID-88201922', mid: 'MID-0019283711' },
  { id: 'mandiri', label: 'Mandiri', tid: 'TID-44109231', mid: 'MID-0019283712' },
  { id: 'bri', label: 'BRI Link', tid: 'TID-77210495', mid: 'MID-0019283713' },
  { id: 'bni', label: 'BNI EDC', tid: 'TID-66102938', mid: 'MID-0019283714' },
] as const;

const KASBON_TERMS = ['3 Hari', '7 Hari', '14 Hari', '30 Hari'] as const;

export const PosPaymentModal: React.FC<PosPaymentModalProps> = ({
  open,
  onClose,
  orderNumber,
  cashierName,
  outletName,
  itemCount,
  totalAmount,
  selectedMember,
  onChangeMember,
  onCompletePayment,
}) => {
  const { customers } = usePosFlow();
  const [activeTab, setActiveTab] = useState<PosPaymentMethod>('cash');

  // Cash state
  const [cashReceivedInput, setCashReceivedInput] = useState<string>('');
  const cashInputRef = useRef<HTMLInputElement>(null);

  // QRIS state
  const [qrisSecondsLeft, setQrisSecondsLeft] = useState<number>(899);
  const [qrisPhotoAttached, setQrisPhotoAttached] = useState<boolean>(false);
  const [qrisRefreshing, setQrisRefreshing] = useState<boolean>(false);

  // EDC state
  const [selectedBankId, setSelectedBankId] = useState<(typeof EDC_BANKS)[number]['id']>('bca');
  const [edcSlipName, setEdcSlipName] = useState<string | null>(null);
  const [edcSlipPreview, setEdcSlipPreview] = useState<string | null>(null);
  // QRIS proof state
  const [qrisSlipName, setQrisSlipName] = useState<string | null>(null);
  const [qrisSlipPreview, setQrisSlipPreview] = useState<string | null>(null);
  const qrisFileInputRef = useRef<HTMLInputElement>(null);
  const [supervisorOverride, setSupervisorOverride] = useState<boolean>(false);
  const edcFileInputRef = useRef<HTMLInputElement>(null);

  // Kasbon state
  const [kasbonTerm, setKasbonTerm] = useState<(typeof KASBON_TERMS)[number]>('7 Hari');
  const [kasbonNote, setKasbonNote] = useState<string>('');
  const [validationMessage, setValidationMessage] = useState<string | null>(null);

  // Sync cash default whenever modal opens or total changes
  useEffect(() => {
    if (!open) return;
    setValidationMessage(null);
    const defaultCash = Math.max(totalAmount, Math.ceil(totalAmount / 50000) * 50000);
    setCashReceivedInput(String(defaultCash));
    setQrisSecondsLeft(899);
    setQrisPhotoAttached(false);
    setEdcSlipName(null);
    setEdcSlipPreview(null);
    setSupervisorOverride(false);
  }, [open, totalAmount]);

  // Countdown timer when QRIS tab is open
  useEffect(() => {
    if (!open || activeTab !== 'qris') return;
    const interval = window.setInterval(() => {
      setQrisSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [open, activeTab]);

  // Keyboard shortcuts inside payment modal
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'F2' && activeTab === 'cash') {
        e.preventDefault();
        cashInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, activeTab, onClose]);

  const parsedCash = useMemo(() => {
    const numeric = Number(cashReceivedInput.replace(/[^0-9]/g, ''));
    return Number.isNaN(numeric) ? 0 : numeric;
  }, [cashReceivedInput]);

  const changeAmount = parsedCash - totalAmount;

  const quickCashOptions = useMemo(() => {
    const roundedTen = Math.ceil(totalAmount / 10000) * 10000;
    const nextFifty = Math.ceil(totalAmount / 50000) * 50000;
    const set = new Set<number>([
      roundedTen === totalAmount ? totalAmount + 10000 : roundedTen,
      nextFifty === totalAmount ? totalAmount + 50000 : nextFifty,
      50000,
      100000,
      200000,
    ]);
    return Array.from(set).sort((a, b) => a - b).slice(0, 5);
  }, [totalAmount]);

  if (!open) return null;

  const selectedBank = EDC_BANKS.find((b) => b.id === selectedBankId) ?? EDC_BANKS[0];

  const qrisMin = String(Math.floor(qrisSecondsLeft / 60)).padStart(2, '0');
  const qrisSec = String(qrisSecondsLeft % 60).padStart(2, '0');

  const handleRefreshQr = () => {
    setQrisRefreshing(true);
    setQrisSecondsLeft(900);
    window.setTimeout(() => setQrisRefreshing(false), 300);
  };

  const handleEdcFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setValidationMessage(null);
    setEdcSlipName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEdcSlipPreview(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleConfirm = () => {
    setValidationMessage(null);

    if (activeTab === 'cash') {
      if (parsedCash < totalAmount) {
        setValidationMessage(
          `Uang diterima kurang ${formatRupiah(totalAmount - parsedCash)} dari total tagihan.`
        );
        return;
      }
      onCompletePayment({
        method: 'cash',
        amountPaid: totalAmount,
        cashReceived: parsedCash,
        changeAmount,
      });
      return;
    }

    if (activeTab === 'qris') {
      onCompletePayment({
        method: 'qris',
        amountPaid: totalAmount,
        cashReceived: totalAmount,
        changeAmount: 0,
        note: qrisPhotoAttached
          ? 'Terverifikasi dengan foto bukti transfer QRIS'
          : 'Verifikasi manual kasir tanpa lampiran foto',
      });
      return;
    }

    if (activeTab === 'edc') {
      if (!edcSlipName && !supervisorOverride) {
        setValidationMessage(
          'Lampirkan foto bukti struk EDC atau aktifkan Otorisasi Supervisor untuk melanjutkan.'
        );
        return;
      }
      onCompletePayment({
        method: 'edc',
        amountPaid: totalAmount,
        cashReceived: totalAmount,
        changeAmount: 0,
        note: `${selectedBank.label} (${selectedBank.tid})`,
      });
      return;
    }

    // Kasbon
    if (selectedMember.tier === 'Walk-in') {
      setValidationMessage(
        'Pilih pelanggan member terdaftar terlebih dahulu untuk mencatat transaksi Kasbon.'
      );
      return;
    }
    onCompletePayment({
      method: 'kasbon',
      amountPaid: totalAmount,
      cashReceived: 0,
      changeAmount: 0,
      note: `Kasbon ${selectedMember.name} · Tempo ${kasbonTerm}${
        kasbonNote.trim() ? ` (${kasbonNote.trim()})` : ''
      }`,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#0F172A]/50 backdrop-blur-[3px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-payment-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[94vh] flex flex-col rounded-2xl bg-white border border-[#E2E8F0] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* 1. Modal Header */}
        <div className="px-5 sm:px-6 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Kembali ke keranjang kasir"
              className="w-10 h-10 rounded-xl bg-white border border-[#E2E8F0] text-[#0F172A] hover:text-[#2563EB] hover:border-[#93C5FD] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2
                  id="pos-payment-modal-title"
                  className="font-display text-lg font-bold text-[#1E3A8A] leading-tight"
                >
                  Pilih Metode Pembayaran
                </h2>
                <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-xs font-mono-tabular font-bold">
                  {orderNumber}
                </span>
              </div>
              <p className="text-xs text-[#64748B] truncate mt-0.5">
                Kasir: <strong className="text-[#0F172A]">{cashierName}</strong> ·{' '}
                {itemCount} Item Belanja · {selectedMember.name}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog pembayaran"
            className="w-9 h-9 rounded-xl bg-white border border-[#E2E8F0] text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
          {/* 2. Banner Total Tagihan */}
          <div className="p-4 rounded-xl bg-gradient-to-r from-[#EFF6FF] via-[#F8FAFC] to-[#DBEAFE]/60 border border-[#DBEAFE] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shadow-xs shrink-0">
                <ReceiptText className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
                  Total Tagihan Belanja
                </p>
                <p className="text-xs text-[#64748B]">
                  {itemCount} Item · {outletName}
                </p>
              </div>
            </div>

            <div className="sm:text-right">
              <p className="text-xs text-[#64748B]">Jumlah Harus Dibayar</p>
              <p className="font-display text-2xl sm:text-3xl font-extrabold text-[#1E3A8A] font-mono-tabular leading-tight">
                {formatRupiah(totalAmount)}
              </p>
            </div>
          </div>

          {/* 3. Tab Pilihan Metode Pembayaran */}
          <div
            role="tablist"
            aria-label="Metode pembayaran"
            className="grid grid-cols-2 sm:grid-cols-4 gap-2 bg-[#F8FAFC] border border-[#E2E8F0] p-1.5 rounded-xl"
          >
            {(
              [
                {
                  id: 'cash' as const,
                  label: 'Tunai (Cash)',
                  icon: <Wallet className="w-4 h-4" aria-hidden="true" />,
                },
                {
                  id: 'qris' as const,
                  label: 'QRIS',
                  icon: <QrCode className="w-4 h-4" aria-hidden="true" />,
                  tag: 'Instan',
                },
                {
                  id: 'edc' as const,
                  label: 'EDC / Debit',
                  icon: <CreditCard className="w-4 h-4" aria-hidden="true" />,
                },
                {
                  id: 'kasbon' as const,
                  label: 'Kasbon',
                  icon: <BookOpen className="w-4 h-4" aria-hidden="true" />,
                },
              ] as const
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setActiveTab(tab.id);
                    setValidationMessage(null);
                  }}
                  className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[#2563EB] text-white shadow-sm'
                      : 'text-[#64748B] hover:text-[#1E3A8A] hover:bg-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {'tag' in tab && tab.tag && (
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${
                        active
                          ? 'bg-white/20 text-white'
                          : 'bg-[#DBEAFE] text-[#1E3A8A]'
                      }`}
                    >
                      {tab.tag}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {validationMessage && (
            <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs font-medium text-[#DC2626] flex items-center gap-2">
              <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>{validationMessage}</span>
            </div>
          )}

          {/* 4A. TAB TUNAI (CASH) */}
          {activeTab === 'cash' && (
            <div className="space-y-5">
              {/* Quick Cash Nominal Grid */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-bold text-[#0F172A]">
                    Pilih Uang Diterima Cepat
                  </span>
                  <span className="text-[#64748B]">
                    Klik tombol untuk auto-input
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setCashReceivedInput(String(totalAmount));
                      setValidationMessage(null);
                    }}
                    className={`col-span-2 h-11 px-3.5 rounded-xl font-semibold text-xs sm:text-sm flex items-center justify-between transition-all cursor-pointer border ${
                      parsedCash === totalAmount
                        ? 'bg-[#1E3A8A] text-white border-[#1E3A8A] shadow-sm'
                        : 'bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A] border-[#BFDBFE]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Zap className="w-4 h-4" aria-hidden="true" />
                      <span>Uang Pas (Exact)</span>
                    </span>
                    <span className="font-mono-tabular font-bold">
                      {formatRupiah(totalAmount)}
                    </span>
                  </button>

                  {quickCashOptions.map((amount) => {
                    const isSelected = parsedCash === amount;
                    return (
                      <button
                        key={amount}
                        type="button"
                        onClick={() => {
                          setCashReceivedInput(String(amount));
                          setValidationMessage(null);
                        }}
                        className={`h-11 px-3 rounded-xl font-mono-tabular font-semibold text-xs sm:text-sm border transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                            : 'bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#0F172A] border-[#E2E8F0] hover:border-[#93C5FD]'
                        }`}
                      >
                        {formatRupiah(amount)}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setCashReceivedInput('');
                      setValidationMessage(null);
                      cashInputRef.current?.focus();
                    }}
                    className="h-11 px-3 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] font-semibold text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Reset</span>
                  </button>
                </div>
              </div>

              {/* Input Uang Diterima & Kembalian */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
                    <label htmlFor="cash-received-input">Uang Diterima</label>
                    <span className="px-2 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] font-mono-tabular text-[11px]">
                      Shortcut [F2]
                    </span>
                  </div>
                  <div className="relative flex items-center">
                    <span className="absolute left-3.5 text-sm font-bold text-[#64748B] pointer-events-none">
                      Rp
                    </span>
                    <input
                      ref={cashInputRef}
                      id="cash-received-input"
                      type="text"
                      inputMode="numeric"
                      value={
                        parsedCash > 0 ? parsedCash.toLocaleString('id-ID') : ''
                      }
                      onChange={(e) => {
                        const raw = e.target.value.replace(/[^0-9]/g, '');
                        setCashReceivedInput(raw);
                        setValidationMessage(null);
                      }}
                      placeholder="0"
                      className="w-full h-12 rounded-xl bg-white border-2 border-[#93C5FD] focus:border-[#2563EB] pl-10 pr-4 text-[#0F172A] font-display font-bold text-lg font-mono-tabular focus:outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold text-[#0F172A]">
                    <span>Uang Kembalian</span>
                    <span className="px-2 py-0.5 rounded bg-[#F0FDF4] text-[#16A34A] text-[11px]">
                      Otomatis
                    </span>
                  </div>
                  <div
                    className={`h-12 rounded-xl border px-4 flex items-center justify-between ${
                      changeAmount >= 0
                        ? 'bg-[#EFF6FF] border-[#DBEAFE]'
                        : 'bg-[#FEF2F2] border-[#FECACA]'
                    }`}
                  >
                    <span className="text-xs font-semibold text-[#64748B]">
                      {changeAmount >= 0 ? 'Kembali:' : 'Kurang:'}
                    </span>
                    <span
                      className={`font-display text-lg font-extrabold font-mono-tabular ${
                        changeAmount >= 0 ? 'text-[#1E3A8A]' : 'text-[#DC2626]'
                      }`}
                    >
                      {changeAmount >= 0
                        ? formatRupiah(changeAmount)
                        : `- ${formatRupiah(Math.abs(changeAmount))}`}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* 4B. TAB QRIS */}
          {activeTab === 'qris' && (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              {/* Left: QRIS Plaque */}
              <div className="md:col-span-7 flex flex-col items-center">
                <div className="w-full max-w-[330px] rounded-2xl border border-[#E2E8F0] bg-white shadow-md overflow-hidden flex flex-col items-center">
                  <div className="w-full px-4 pt-4 pb-2 text-center border-b border-[#F1F5F9]">
                    <div className="font-display text-2xl font-black tracking-tighter">
                      <span className="text-[#DC2626]">QR</span>
                      <span className="text-[#0F172A]">IS</span>
                    </div>
                    <p className="text-[10px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Quick Response Code Indonesian Standard
                    </p>
                    <p className="text-xs font-bold text-[#1E3A8A] uppercase mt-1.5">
                      WARUNG POS · {outletName}
                    </p>
                    <p className="text-[11px] font-mono-tabular text-[#64748B] inline-flex items-center gap-1">
                      <span>NMID: ID1020038192831</span>
                      <BadgeCheck className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                    </p>
                  </div>

                  {/* Crisp Vector QR Matrix */}
                  <div className="p-4 bg-white">
                    <svg
                      className={`w-52 h-52 transition-opacity ${
                        qrisRefreshing ? 'opacity-40' : 'opacity-100'
                      }`}
                      viewBox="0 0 200 200"
                      fill="none"
                      aria-label="Kode QRIS Dinamis"
                    >
                      <rect width="200" height="200" rx="8" fill="#FFFFFF" />
                      {/* Finder patterns */}
                      <rect x="16" y="16" width="44" height="44" rx="4" fill="#1E3A8A" />
                      <rect x="22" y="22" width="32" height="32" rx="2" fill="#FFFFFF" />
                      <rect x="28" y="28" width="20" height="20" rx="2" fill="#1E3A8A" />

                      <rect x="140" y="16" width="44" height="44" rx="4" fill="#1E3A8A" />
                      <rect x="146" y="22" width="32" height="32" rx="2" fill="#FFFFFF" />
                      <rect x="152" y="28" width="20" height="20" rx="2" fill="#1E3A8A" />

                      <rect x="16" y="140" width="44" height="44" rx="4" fill="#1E3A8A" />
                      <rect x="22" y="146" width="32" height="32" rx="2" fill="#FFFFFF" />
                      <rect x="28" y="152" width="20" height="20" rx="2" fill="#1E3A8A" />

                      <rect x="148" y="148" width="24" height="24" rx="2" fill="#1E3A8A" />
                      <rect x="154" y="154" width="12" height="12" rx="1" fill="#FFFFFF" />
                      <rect x="158" y="158" width="4" height="4" fill="#1E3A8A" />

                      <g fill="#0F172A">
                        <rect x="68" y="18" width="8" height="8" />
                        <rect x="80" y="18" width="8" height="8" />
                        <rect x="100" y="18" width="8" height="8" />
                        <rect x="116" y="18" width="12" height="8" />
                        <rect x="72" y="30" width="12" height="8" />
                        <rect x="92" y="30" width="8" height="8" />
                        <rect x="112" y="30" width="16" height="8" />
                        <rect x="84" y="42" width="12" height="8" />
                        <rect x="104" y="42" width="8" height="8" />
                        <rect x="124" y="42" width="8" height="8" />
                        <rect x="18" y="68" width="8" height="12" />
                        <rect x="34" y="72" width="12" height="8" />
                        <rect x="50" y="68" width="10" height="12" />
                        <rect x="140" y="68" width="16" height="8" />
                        <rect x="164" y="72" width="8" height="12" />
                        <rect x="176" y="68" width="8" height="8" />
                        <rect x="68" y="64" width="8" height="16" />
                        <rect x="84" y="64" width="16" height="8" />
                        <rect x="108" y="68" width="8" height="8" />
                        <rect x="124" y="64" width="8" height="16" />
                        <rect x="72" y="84" width="8" height="8" />
                        <rect x="120" y="84" width="8" height="8" />
                        <rect x="68" y="108" width="12" height="8" />
                        <rect x="120" y="108" width="12" height="8" />
                        <rect x="88" y="112" width="24" height="8" />
                        <rect x="18" y="118" width="12" height="12" />
                        <rect x="38" y="122" width="8" height="8" />
                        <rect x="50" y="118" width="10" height="12" />
                        <rect x="68" y="128" width="8" height="12" />
                        <rect x="84" y="128" width="16" height="8" />
                        <rect x="108" y="124" width="16" height="12" />
                        <rect x="140" y="104" width="12" height="12" />
                        <rect x="160" y="112" width="16" height="8" />
                        <rect x="144" y="124" width="8" height="16" />
                        <rect x="68" y="148" width="16" height="8" />
                        <rect x="92" y="144" width="8" height="16" />
                        <rect x="108" y="148" width="12" height="8" />
                        <rect x="128" y="144" width="8" height="16" />
                        <rect x="140" y="176" width="16" height="8" />
                        <rect x="164" y="176" width="16" height="8" />
                        <rect x="68" y="168" width="12" height="14" />
                        <rect x="88" y="172" width="16" height="8" />
                        <rect x="112" y="168" width="8" height="14" />
                        <rect x="128" y="172" width="8" height="8" />
                      </g>

                      <circle cx="100" cy="100" r="18" fill="#FFFFFF" />
                      <circle cx="100" cy="100" r="15" fill="#2563EB" />
                      <path
                        d="M94 96V105H106V96M92 95L100 90L108 95V97H92V95Z"
                        stroke="#FFFFFF"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </div>

                  <div className="w-full bg-[#EFF6FF] px-4 py-2.5 text-center border-t border-[#DBEAFE]">
                    <p className="text-xs font-bold text-[#1E3A8A] font-mono-tabular">
                      Nominal Dinamis: {formatRupiah(totalAmount)}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      BCA · GoPay · OVO · ShopeePay · DANA
                    </p>
                  </div>
               {/* QRIS Proof Capture inside plaque */}
               <div className="w-full px-4 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] space-y-2.5">
                 <div className="flex items-center justify-between gap-2">
                   <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                     <Camera className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                     <span>Bukti Transfer QRIS</span>
                   </span>
                   <span className="text-[10px] text-[#64748B]">Opsional Audit</span>
                 </div>
                 {qrisSlipName ? (
                   <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] p-3 text-center space-y-1.5">
                     <CheckCircle2 className="w-6 h-6 text-[#16A34A] mx-auto" aria-hidden="true" />
                     <p className="text-xs font-bold text-[#166534]">
                       Bukti Terlampir ({qrisSlipName})
                     </p>
                     <button
                       type="button"
                       onClick={() => {
                         setQrisSlipName(null);
                         setQrisSlipPreview(null);
                         setValidationMessage(null);
                       }}
                       className="text-[11px] font-semibold text-[#DC2626] hover:underline cursor-pointer"
                     >
                       Hapus &amp; Upload Ulang
                     </button>
                   </div>
                 ) : (
                   <div className="rounded-xl bg-white border border-dashed border-[#CBD5E1] p-3 text-center space-y-1">
                     <Camera className="w-5 h-5 text-[#2563EB] mx-auto" aria-hidden="true" />
                     <p className="text-[11px] font-semibold text-[#0F172A]">
                       Belum ada bukti transfer
                     </p>
                     <p className="text-[10px] text-[#64748B]">
                       Upload foto bukti transfer QRIS untuk audit
                     </p>
                   </div>
                 )}

                 <input
                   ref={qrisFileInputRef}
                   type="file"
                   accept="image/*"
                   capture="environment"
                   onChange={(e) => {
                     const file = e.target.files?.[0];
                     if (!file) return;
                     setValidationMessage(null);
                     setQrisSlipName(file.name);
                     const reader = new FileReader();
                     reader.onload = () => {
                       if (typeof reader.result === 'string') {
                         setQrisSlipPreview(reader.result);
                       }
                     };
                     reader.readAsDataURL(file);
                   }}
                   className="hidden"
                 />

                 <div className="flex flex-wrap items-center justify-center gap-1.5">
                   <Button
                     type="button"
                     variant="secondary"
                     size="sm"
                     leftIcon={<Camera className="w-3.5 h-3.5" />}
                     onClick={() => qrisFileInputRef.current?.click()}
                   >
                     Upload / Foto Bukti
                   </Button>
                   <Button
                     type="button"
                     variant="secondary"
                     size="sm"
                     onClick={() => {
                       setQrisSlipName(`Bukti_QRIS_${totalAmount}.jpg`);
                       setQrisSlipPreview(null);
                       setValidationMessage(null);
                     }}
                   >
                     Simulasi Bukti
                   </Button>
                 </div>
               </div>
                </div>

                {/* Countdown Timer Bar */}
                <div className="mt-3 inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs">
                  <Clock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  <span className="text-[#64748B]">
                    Kode berlaku:{' '}
                    <strong className="font-mono-tabular text-[#1E3A8A]">
                      {qrisMin}:{qrisSec}
                    </strong>
                  </span>
                  <button
                    type="button"
                    onClick={handleRefreshQr}
                    title="Muat ulang QR"
                    className="p-1 rounded-full text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Right: Status & Proof Capture */}
              <div className="md:col-span-5 space-y-4">
                <div className="rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold uppercase tracking-wider text-[#1E3A8A]">
                      Status QRIS
                    </span>
                    <StatusBadge tone="warning" label="Menunggu Scan" />
                  </div>
                  <p className="text-xs text-[#64748B] leading-relaxed">
                    Minta pelanggan memindai kode QRIS di layar dengan aplikasi
                    e-Wallet atau Mobile Banking.
                  </p>
                </div>

                <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F172A]">
                      <Camera className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                      <span>Bukti Transfer</span>
                    </span>
                    <span className="text-[11px] text-[#64748B]">Opsional Audit</span>
                  </div>

                  {qrisPhotoAttached ? (
                    <div className="rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] p-3.5 text-center space-y-2">
                      <CheckCircle2
                        className="w-7 h-7 text-[#16A34A] mx-auto"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-bold text-[#166534]">
                        Bukti QRIS Terlampir ({formatRupiah(totalAmount)})
                      </p>
                      <button
                        type="button"
                        onClick={() => setQrisPhotoAttached(false)}
                        className="text-xs font-semibold text-[#DC2626] hover:underline cursor-pointer"
                      >
                        Hapus &amp; Foto Ulang
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl bg-[#F8FAFC] border border-dashed border-[#CBD5E1] p-4 text-center space-y-1.5">
                      <Camera
                        className="w-6 h-6 text-[#2563EB] mx-auto"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-semibold text-[#0F172A]">
                        Kamera Siap Diaktifkan
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Belum ada foto bukti struk yang tersimpan
                      </p>
                    </div>
                  )}

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    fullWidth
                    leftIcon={<Camera className="w-4 h-4" />}
                    onClick={() => setQrisPhotoAttached((prev) => !prev)}
                  >
                    {qrisPhotoAttached
                      ? 'Bukti Tersimpan (Ganti)'
                      : 'Simulasi Ambil Foto Bukti'}
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* 4C. TAB EDC / DEBIT */}
          {activeTab === 'edc' && (
            <div className="space-y-4">
              {/* Bank Terminal Selector */}
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0F172A]">
                  Pilih Terminal Mesin EDC
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {EDC_BANKS.map((bank) => {
                    const active = selectedBankId === bank.id;
                    return (
                      <button
                        key={bank.id}
                        type="button"
                        onClick={() => setSelectedBankId(bank.id)}
                        className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex flex-col items-center gap-1 transition-all cursor-pointer ${
                          active
                            ? 'bg-[#2563EB] text-white border-[#2563EB] shadow-sm'
                            : 'bg-[#F8FAFC] hover:bg-[#EFF6FF] text-[#0F172A] border-[#E2E8F0]'
                        }`}
                      >
                        <CreditCard className="w-4 h-4" aria-hidden="true" />
                        <span>{bank.label}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#64748B] font-mono-tabular">
                  <span>Terminal: {selectedBank.tid}</span>
                  <span>Merchant ID: {selectedBank.mid}</span>
                </div>
              </div>

              {/* Photo Proof Upload / Camera Box */}
              <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#0F172A]">
                    <Camera className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>Foto Bukti Struk Transaksi EDC</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[10px] font-bold uppercase">
                    Wajib / Audit
                  </span>
                </div>

               {/* Informasi Rekening Tujuan Dana */}
               <div className="rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] p-3.5 space-y-1.5">
                 <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
                   Dana Masuk Ke Rekening Merchant
                 </p>
                 <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                   <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-1.5 border border-[#DBEAFE]">
                     <span className="text-[#64748B]">Bank Penyedia</span>
                     <span className="font-bold text-[#0F172A]">{selectedBank.label}</span>
                   </div>
                   <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-1.5 border border-[#DBEAFE]">
                     <span className="text-[#64748B]">Terminal ID (TID)</span>
                     <span className="font-mono-tabular font-bold text-[#0F172A]">{selectedBank.tid}</span>
                   </div>
                   <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-1.5 border border-[#DBEAFE]">
                     <span className="text-[#64748B]">Merchant ID (MID)</span>
                     <span className="font-mono-tabular font-bold text-[#0F172A]">{selectedBank.mid}</span>
                   </div>
                   <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-2.5 py-1.5 border border-[#DBEAFE]">
                     <span className="text-[#64748B]">Settlement</span>
                     <span className="font-bold text-[#16A34A]">Rekening Merchant Terdaftar</span>
                   </div>
                 </div>
                 <p className="text-[10px] text-[#64748B] leading-relaxed">
                   Dana transaksi EDC akan masuk ke rekening merchant yang terdaftar pada bank penyedia EDC (BCA/Mandiri/BRI/BNI) secara otomatis. Pastikan nomor rekening settlement di Pengaturan Warung sudah benar.
                 </p>
               </div>

                <div className="rounded-xl bg-white border border-[#E2E8F0] p-4 flex flex-col items-center justify-center text-center space-y-3">
                  {edcSlipName ? (
                    <>
                      {edcSlipPreview ? (
                        <img
                          src={edcSlipPreview}
                          alt="Pratinjau struk EDC"
                          className="w-24 h-24 rounded-lg object-cover border border-[#DBEAFE]"
                        />
                      ) : (
                        <div className="w-20 h-20 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#2563EB]">
                          <Check className="w-8 h-8" aria-hidden="true" />
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-bold text-[#0F172A]">
                          {edcSlipName}
                        </p>
                        <p className="text-[11px] text-[#16A34A] font-medium">
                          Struk EDC terverifikasi siap disimpan
                        </p>
                      </div>
                    </>
                  ) : (
                    <div className="space-y-1 py-2">
                      <ReceiptText
                        className="w-8 h-8 text-[#94A3B8] mx-auto"
                        aria-hidden="true"
                      />
                      <p className="text-xs font-semibold text-[#0F172A]">
                        Belum ada foto struk EDC
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Ambil foto struk dari mesin EDC atau gunakan foto simulasi.
                      </p>
                    </div>
                  )}

                  <input
                    ref={edcFileInputRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleEdcFileChange}
                    className="hidden"
                  />

                  <div className="flex flex-wrap items-center justify-center gap-2">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      leftIcon={<Camera className="w-4 h-4" />}
                      onClick={() => edcFileInputRef.current?.click()}
                    >
                      Buka Kamera / Pilih Foto
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => {
                        setEdcSlipName(`Struk_EDC_${totalAmount}.jpg`);
                        setEdcSlipPreview(null);
                        setValidationMessage(null);
                      }}
                    >
                      Simulasi Foto Struk
                    </Button>
                    {edcSlipName && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setEdcSlipName(null);
                          setEdcSlipPreview(null);
                        }}
                      >
                        Hapus
                      </Button>
                    )}
                  </div>
                </div>

                {/* Supervisor Bypass */}
                <div className="flex items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-[#64748B]">
                    Kamera bermasalah atau kertas struk EDC habis?
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setSupervisorOverride((prev) => !prev);
                      setValidationMessage(null);
                    }}
                    className={`inline-flex items-center gap-1 font-semibold cursor-pointer ${
                      supervisorOverride
                        ? 'text-[#16A34A]'
                        : 'text-[#2563EB] hover:underline'
                    }`}
                  >
                    <LockKeyhole className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {supervisorOverride
                        ? 'Otorisasi Supervisor Aktif'
                        : 'Otorisasi Supervisor'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* 4D. TAB KASBON */}
          {activeTab === 'kasbon' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0F172A]">
                  Pilih Pelanggan Terdaftar (Penanggung Kasbon)
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {customers.filter((m) => m.tier !== 'Walk-in').map((member) => {
                    const active = selectedMember.id === member.id;
                    return (
                      <button
                        key={member.id}
                        type="button"
                        onClick={() => {
                          onChangeMember(member);
                          setValidationMessage(null);
                        }}
                        className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                          active
                            ? 'bg-[#EFF6FF] border-[#2563EB] ring-1 ring-[#2563EB]'
                            : 'bg-white border-[#E2E8F0] hover:border-[#93C5FD]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#0F172A]">
                            {member.name}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#DBEAFE] text-[#1E3A8A] text-[10px] font-bold">
                            {member.tier}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#64748B] mt-1">
                          {member.phone} · Plafon{' '}
                          {formatRupiah(member.creditLimit ?? 250000)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2">
                <p className="text-xs font-bold text-[#0F172A]">
                  Jatuh Tempo Pembayaran
                </p>
                <div className="grid grid-cols-4 gap-2">
                  {KASBON_TERMS.map((term) => {
                    const active = kasbonTerm === term;
                    return (
                      <button
                        key={term}
                        type="button"
                        onClick={() => setKasbonTerm(term)}
                        className={`py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                          active
                            ? 'bg-[#2563EB] text-white border-[#2563EB]'
                            : 'bg-[#F8FAFC] text-[#0F172A] border-[#E2E8F0] hover:bg-[#EFF6FF]'
                        }`}
                      >
                        {term}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="kasbon-note-input"
                  className="block text-xs font-bold text-[#0F172A]"
                >
                  Catatan Kasbon (Opsional)
                </label>
                <input
                  id="kasbon-note-input"
                  type="text"
                  value={kasbonNote}
                  onChange={(e) => setKasbonNote(e.target.value)}
                  placeholder="contoh: Titip ambil anak, bayar gajian tanggal 1"
                  className="w-full h-10 rounded-xl border border-[#E2E8F0] px-3 text-xs text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>
          )}
        </div>

        {/* 5. Footer Action Bar */}
        <div className="px-5 sm:px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row items-center justify-between gap-3 shrink-0">
          <Button
            type="button"
            variant="outline"
            size="md"
            onClick={onClose}
            className="w-full sm:w-auto"
          >
            Batal [Esc]
          </Button>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto justify-end">
            {activeTab === 'qris' && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                leftIcon={<ShieldCheck className="w-4 h-4" />}
                onClick={handleConfirm}
              >
                Verifikasi Manual Tanpa Foto
              </Button>
            )}

            <Button
              type="button"
              variant="primary"
              size="lg"
              leftIcon={
                activeTab === 'kasbon' ? (
                  <BookOpen className="w-4 h-4" />
                ) : (
                  <Printer className="w-4 h-4" />
                )
              }
              onClick={handleConfirm}
              className="w-full sm:w-auto"
            >
              {activeTab === 'cash'
                ? 'Konfirmasi & Cetak Struk'
                : activeTab === 'qris'
                ? 'Konfirmasi QRIS Selesai'
                : activeTab === 'edc'
                ? 'Konfirmasi & Cetak Struk EDC'
                : 'Catat Kasbon & Bayar Nanti'}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Award,
  BadgeCheck,
  Cake,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Download,
  FileSpreadsheet,
  Gift,
  History,
  Info,
  Lightbulb,
  LogOut,
  Mail,
  MessageSquare,
  Percent,
  Phone,
  RefreshCw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Store,
  Trash2,
  TrendingUp,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { ApiError } from '@/src/lib/api';
import { MemberCustomer } from '@/src/types/pos';
import { BrandLogo } from '@/src/components/auth/BrandLogo';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { Modal } from '@/src/components/ui/Modal';
import { formatRupiah } from '@/src/utils/validation';
import { useNetworkStatus } from '@/src/hooks/useNetworkStatus';
import { NetworkStatusIndicator } from '@/src/components/dashboard/NetworkStatusIndicator';
import { CustomerFormModal } from '@/src/components/customers/CustomerFormModal';

type SegmentFilter = 'all' | 'Gold' | 'Silver' | 'Walk-in';
type GenderFilter = 'all' | 'Wanita' | 'Pria';

const WA_BROADCAST_TEMPLATES = [
  {
    id: 'promo-member',
    label: 'Template: Promo Khusus Member WARUNG POS',
    body: 'Halo {Nama_Pelanggan}! Terima kasih selalu belanja di warung kami. Khusus minggu ini, nikmati tambahan diskon spesial member dan dobel poin reward untuk setiap pembelian sembako pilihan Anda. Tunjukkan pesan ini ke kasir ya!',
  },
  {
    id: 'poin-reminder',
    label: 'Template: Pengingat Poin Loyalitas Aktif',
    body: 'Halo {Nama_Pelanggan}, poin loyalitas Anda terus bertambah! Segera tukarkan poin reward belanja Anda di kasir untuk potongan harga beras, minyak, dan kebutuhan harian lainnya.',
  },
  {
    id: 'birthday-voucher',
    label: 'Template: Ucapan Ulang Tahun + Voucher Belanja',
    body: 'Selamat Ulang Tahun, {Nama_Pelanggan}! Nikmati kado voucher diskon khusus pelanggan setia warung kami minggu ini. Sampai jumpa di toko!',
  },
];

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'CU'
  );
}

function downloadCsvFile(filename: string, rows: string[][]) {
  const csvContent = rows
    .map((cols) =>
      cols
        .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
        .join(',')
    )
    .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const CustomersPage: React.FC = () => {
  const {
    profile,
    selectedOutlet,
    customers,
    addCustomer,
    updateCustomer,
    deleteCustomers,
    bulkUpdateCustomerDiscount,
    bulkAddCustomerPoints,
    clearAllCustomers,
    loadSampleCustomers,
    navigate,
    resetAllDemoState,
    uiState,
    updateUiState,
    appDataReady,
  } = usePosFlow();

  const network = useNetworkStatus();

  // Exclude default POS walk-in placeholder from CRM table
  const crmCustomers = useMemo(
    () => customers.filter((c) => c.id !== 'mem-walkin'),
    [customers]
  );

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [segmentFilter, setSegmentFilter] = useState<SegmentFilter>('all');
  const [genderFilter, setGenderFilter] = useState<GenderFilter>('all');
  const [pageSize, setPageSize] = useState<number>(5);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Selection & Active Focus Row
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [focusedCustomerId, setFocusedCustomerId] = useState<string>(
    () => crmCustomers[0]?.id ?? ''
  );

  // Right Panel Edit Form state (synced with focusedCustomer)
  const [editName, setEditName] = useState('');
  const [editIsMember, setEditIsMember] = useState(true);
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editGender, setEditGender] = useState<'Pria' | 'Wanita'>('Wanita');
  const [editBirthDate, setEditBirthDate] = useState('');
  const [editDiscountPct, setEditDiscountPct] = useState<number>(10);
  const [editNote, setEditNote] = useState('');

  // Right Panel Bulk Action controls
  const [waTemplateId, setWaTemplateId] = useState(WA_BROADCAST_TEMPLATES[0].id);
  const [bulkDiscountPct, setBulkDiscountPct] = useState<number>(10);
  const [bulkPointsInput, setBulkPointsInput] = useState<string>('250');

  // Action Audit History & Feedback
  const [actionLog, setActionLog] = useState<string[]>([
    'Sinkronisasi data pelanggan dengan terminal Kasir POS aktif.',
    'Bu Rina Sulistyo mencapai 1.420 Poin Reward (VIP Member).',
  ]);

  const storedCustomerUi = uiState.customers as { actionLog?: string[] } | undefined;
  const customerUiHydratedRef = useRef(false);

  useEffect(() => {
    if (!appDataReady || customerUiHydratedRef.current || !storedCustomerUi) return;
    customerUiHydratedRef.current = true;
    if (Array.isArray(storedCustomerUi.actionLog)) {
      setActionLog(storedCustomerUi.actionLog);
    }
  }, [appDataReady, storedCustomerUi]);

  useEffect(() => {
    if (!appDataReady) return;
    updateUiState({ customers: { actionLog } });
  }, [appDataReady, actionLog, updateUiState]);

  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'info' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  // Modals
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [clearAllOpen, setClearAllOpen] = useState(false);
  const [csvImportOpen, setCsvImportOpen] = useState(false);
  const [birthdayModalOpen, setBirthdayModalOpen] = useState(false);
  const [historyModalOpen, setHistoryModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const outletName = selectedOutlet?.name ?? 'Warung Kopi Nusantara — Sudirman';
  const outletCode = selectedOutlet?.code ?? 'WRG-JKT-001';

  // Esc clears bulk selection
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedIds.length > 0) {
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [selectedIds.length]);

  // Keep selectedIds & focusedCustomerId valid when customers change
  useEffect(() => {
    const idSet = new Set(crmCustomers.map((c) => c.id));
    setSelectedIds((prev) => prev.filter((id) => idSet.has(id)));
    if (!idSet.has(focusedCustomerId)) {
      setFocusedCustomerId(crmCustomers[0]?.id ?? '');
    }
  }, [crmCustomers, focusedCustomerId]);

  const focusedCustomer = useMemo(
    () =>
      crmCustomers.find((c) => c.id === focusedCustomerId) ??
      crmCustomers[0] ??
      null,
    [crmCustomers, focusedCustomerId]
  );

  // Populate right edit form when focusedCustomer changes
  useEffect(() => {
    if (!focusedCustomer) return;
    setEditName(focusedCustomer.name);
    setEditIsMember(focusedCustomer.tier !== 'Walk-in');
    setEditPhone(focusedCustomer.phone ?? '');
    setEditEmail(focusedCustomer.email ?? '');
    setEditGender(focusedCustomer.gender ?? 'Wanita');
    setEditBirthDate(focusedCustomer.birthDate ?? '');
    setEditDiscountPct(Math.round((focusedCustomer.discountRate ?? 0) * 100));
    setEditNote(focusedCustomer.note ?? '');
  }, [focusedCustomer]);

  // KPIs
  const kpiStats = useMemo(() => {
    const total = crmCustomers.length;
    const vipCount = crmCustomers.filter((c) => c.tier === 'Gold').length;
    const silverCount = crmCustomers.filter((c) => c.tier === 'Silver').length;
    const regularCount = crmCustomers.filter((c) => c.tier === 'Walk-in').length;
    const activeMemberCount = vipCount + silverCount;
    const totalPoints = crmCustomers.reduce((s, c) => s + (c.points ?? 0), 0);
    const ratioPct =
      total > 0 ? Math.round((activeMemberCount / total) * 100) : 0;

    return {
      total,
      vipCount,
      silverCount,
      regularCount,
      activeMemberCount,
      totalPoints,
      ratioPct,
    };
  }, [crmCustomers]);

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return crmCustomers.filter((c) => {
      const segOk = segmentFilter === 'all' || c.tier === segmentFilter;
      const genOk = genderFilter === 'all' || c.gender === genderFilter;
      const qOk =
        !q ||
        c.name.toLowerCase().includes(q) ||
        (c.phone && c.phone.toLowerCase().includes(q)) ||
        (c.code && c.code.toLowerCase().includes(q)) ||
        (c.email && c.email.toLowerCase().includes(q));
      return segOk && genOk && qOk;
    });
  }, [crmCustomers, searchQuery, segmentFilter, genderFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCustomers.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedCustomers = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredCustomers.slice(start, start + pageSize);
  }, [filteredCustomers, safePage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, segmentFilter, genderFilter, pageSize]);

  const allPageSelected =
    paginatedCustomers.length > 0 &&
    paginatedCustomers.every((c) => selectedIds.includes(c.id));

  const toggleSelectAllOnPage = () => {
    if (allPageSelected) {
      const pageSet = new Set(paginatedCustomers.map((c) => c.id));
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      paginatedCustomers.forEach((c) => next.add(c.id));
      setSelectedIds(Array.from(next));
    }
  };

  const toggleSelectOne = (customerId: string) => {
    setSelectedIds((prev) =>
      prev.includes(customerId)
        ? prev.filter((id) => id !== customerId)
        : [...prev, customerId]
    );
  };

  const selectedCustomers = useMemo(
    () => crmCustomers.filter((c) => selectedIds.includes(c.id)),
    [crmCustomers, selectedIds]
  );

  const selectedBreakdown = useMemo(() => {
    const vip = selectedCustomers.filter((c) => c.tier === 'Gold').length;
    const silver = selectedCustomers.filter((c) => c.tier === 'Silver').length;
    const nonMember = selectedCustomers.filter((c) => c.tier === 'Walk-in').length;
    const points = selectedCustomers.reduce((s, c) => s + (c.points ?? 0), 0);
    return { vip, silver, nonMember, points };
  }, [selectedCustomers]);

  const birthdayCelebrants = useMemo(
    () =>
      crmCustomers.filter(
        (c) => c.birthDate && c.birthDate.includes('-05-')
      ),
    [crmCustomers]
  );

  const appendLog = (entry: string) => {
    setActionLog((prev) => [entry, ...prev.slice(0, 14)]);
  };

  const handleExportCsv = (subset?: MemberCustomer[]) => {
    const targetList = subset && subset.length > 0 ? subset : filteredCustomers;
    const header = [
      'ID Pelanggan',
      'Nama Lengkap',
      'Membership',
      'No WhatsApp',
      'Email',
      'Gender',
      'Diskon (%)',
      'Poin',
      'Total Belanja (Rp)',
    ];
    const body = targetList.map((c) => [
      c.code ?? c.id,
      c.name,
      c.tier === 'Gold'
        ? 'VIP Member'
        : c.tier === 'Silver'
        ? 'Silver Member'
        : 'Bukan Member',
      c.phone ?? '-',
      c.email ?? '-',
      c.gender ?? '-',
      String(Math.round((c.discountRate ?? 0) * 100)),
      String(c.points ?? 0),
      String(c.totalSpent ?? 0),
    ]);
    downloadCsvFile(`pelanggan-warung-${outletCode.toLowerCase()}.csv`, [
      header,
      ...body,
    ]);
    setFeedback({
      tone: 'success',
      text: `${targetList.length} data pelanggan berhasil diekspor ke file CSV.`,
    });
    appendLog(`Ekspor CSV ${targetList.length} pelanggan.`);
  };

  const handleSaveDetailForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!focusedCustomer) return;
    if (!editName.trim() || !editPhone.trim()) {
      setFeedback({
        tone: 'danger',
        text: 'Nama Lengkap dan Nomor HP (WhatsApp) wajib diisi.',
      });
      return;
    }

    const rate = editIsMember
      ? Math.max(0, Math.min(0.3, editDiscountPct / 100))
      : 0;
    const nextTier: MemberCustomer['tier'] = !editIsMember
      ? 'Walk-in'
      : editDiscountPct >= 10
      ? 'Gold'
      : 'Silver';

    const customerId = focusedCustomer.id;
    const customerName = editName.trim();
    void (async () => {
      try {
        await updateCustomer(customerId, {
          name: customerName,
          phone: editPhone.trim(),
          email: editEmail.trim() || undefined,
          gender: editGender,
          birthDate: editBirthDate || undefined,
          tier: nextTier,
          discountRate: rate,
          note: editNote.trim(),
          creditLimit: editIsMember
            ? focusedCustomer.creditLimit || (nextTier === 'Gold' ? 500000 : 250000)
            : 0,
        });
        setFeedback({
          tone: 'success',
          text: `Profil "${customerName}" disimpan dan langsung aktif di Mesin Kasir POS.`,
        });
        appendLog(
          `Pembaruan profil ${customerName} (${nextTier}, Diskon ${Math.round(rate * 100)}%).`
        );
      } catch (error) {
        setFeedback({
          tone: 'danger',
          text:
            error instanceof ApiError
              ? error.message
              : 'Perubahan pelanggan gagal disimpan ke server. Silakan coba lagi.',
        });
      }
    })();
  };

  const handleSendBulkWhatsApp = () => {
    const count = selectedCustomers.length;
    if (count === 0) return;
    const tpl =
      WA_BROADCAST_TEMPLATES.find((t) => t.id === waTemplateId) ??
      WA_BROADCAST_TEMPLATES[0];
    setFeedback({
      tone: 'success',
      text: `Pesan WhatsApp (${tpl.label.replace(
        'Template: ',
        ''
      )}) dikirim ke ${count} pelanggan terpilih.`,
    });
    appendLog(`Broadcast WhatsApp massal dikirim ke ${count} pelanggan.`);
  };

  const handleApplyBulkDiscount = () => {
    if (selectedIds.length === 0) return;
    bulkUpdateCustomerDiscount(selectedIds, bulkDiscountPct / 100);
    setFeedback({
      tone: 'success',
      text: `Diskon ${bulkDiscountPct}% diterapkan ke ${selectedIds.length} pelanggan terpilih.`,
    });
    appendLog(
      `Ubah diskon massal menjadi ${bulkDiscountPct}% untuk ${selectedIds.length} pelanggan.`
    );
    setSelectedIds([]);
  };

  const handleApplyBulkPoints = () => {
    const pts = Math.max(1, Number(bulkPointsInput) || 0);
    if (selectedIds.length === 0 || pts <= 0) return;
    const ids = selectedIds;
    void (async () => {
      const result = await bulkAddCustomerPoints(ids, pts);
      if (result.failed > 0) {
        setFeedback({
          tone: 'danger',
          text:
            result.message ??
            `${result.failed} dari ${ids.length} pelanggan gagal menerima poin di server.`,
        });
        return;
      }
      setFeedback({
        tone: 'success',
        text: `+${pts} Poin loyalitas ditambahkan ke masing-masing ${ids.length} pelanggan terpilih.`,
      });
      appendLog(`Pemberian +${pts} bonus poin ke ${ids.length} pelanggan.`);
    })();
  };

  const handleConfirmBulkDelete = () => {
    const count = selectedIds.length;
    const ids = selectedIds;
    void (async () => {
      const result = await deleteCustomers(ids);
      setSelectedIds([]);
      setBulkDeleteOpen(false);
      if (result.failed > 0) {
        setFeedback({
          tone: 'danger',
          text:
            result.message ??
            `${result.failed} dari ${count} pelanggan gagal dihapus di server dan dikembalikan ke daftar.`,
        });
        return;
      }
      setFeedback({
        tone: 'warning',
        text: `${count} data pelanggan dihapus dari daftar cabang.`,
      });
      appendLog(`Menghapus ${count} profil pelanggan dari daftar.`);
    })();
  };

  const activeWaTemplate =
    WA_BROADCAST_TEMPLATES.find((t) => t.id === waTemplateId) ??
    WA_BROADCAST_TEMPLATES[0];

  const waPreviewText = activeWaTemplate.body.replace(
    '{Nama_Pelanggan}',
    selectedCustomers[0]?.name ?? 'Pelanggan Setia'
  );

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      {/* Top Fixed Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigate('dashboard')}
            >
              Menu Utama
            </Button>
            <div className="hidden sm:flex items-center gap-3 pl-2 border-l border-[#E2E8F0]">
              <BrandLogo size="sm" tone="dark" />
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Preserved Network Status Indicator */}
            <NetworkStatusIndicator network={network} />

            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
              onClick={() => navigate('onboarding/select-outlet')}
              className="hidden md:inline-flex"
            >
              Ganti Cabang
            </Button>

            <div className="hidden lg:flex items-center gap-2.5 pl-2 border-l border-[#E2E8F0]">
              <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-[#0F172A] truncate max-w-[140px]">
                  {profile.fullName}
                </p>
                <p className="text-[11px] text-[#64748B]">{profile.role}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          {/* Preserved Network Disconnection / Recovery Alerts */}
          {!network.isOnline && (
            <Alert variant="danger" title="Koneksi ke Layanan Backend Terputus">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
                <p className="text-xs sm:text-sm">
                  {network.isSimulatedOffline
                    ? 'Simulasi offline aktif: perubahan profil member & poin disimpan secara lokal sampai koneksi pulih.'
                    : 'Tidak dapat menghubungi layanan backend WARUNG POS. Periksa koneksi internet Anda; sinkronisasi CRM akan tertunda.'}
                </p>
                <Button
                  type="button"
                  variant="danger"
                  size="sm"
                  loading={network.state === 'checking'}
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() =>
                    network.isSimulatedOffline
                      ? network.toggleSimulatedOffline()
                      : void network.checkConnection()
                  }
                >
                  {network.isSimulatedOffline
                    ? 'Pulihkan Koneksi'
                    : 'Coba Hubungkan Ulang'}
                </Button>
              </div>
            </Alert>
          )}

          {network.isOnline && network.recoveredNotice && (
            <Alert variant="success" title="Koneksi Backend Kembali Terhubung">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs sm:text-sm">
                  Layanan backend WARUNG POS kembali terhubung dan database
                  pelanggan tersinkronisasi.
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={network.dismissRecoveredNotice}
                >
                  Tutup
                </Button>
              </div>
            </Alert>
          )}

          {feedback && (
            <Alert variant={feedback.tone}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium">
                  {feedback.text}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFeedback(null)}
                >
                  Tutup
                </Button>
              </div>
            </Alert>
          )}

          {/* Header Context & Action Buttons */}
          <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-1.5 text-xs text-[#2563EB] font-semibold uppercase tracking-wider">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Manajemen Pelanggan • CRM WARUNG POS</span>
                <span className="text-[#94A3B8]">•</span>
                <span className="normal-case text-[#64748B] font-medium inline-flex items-center gap-1">
                  <Store className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  {outletName}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] tracking-tight">
                Data Pelanggan (Customer)
              </h1>
              <p className="text-xs sm:text-sm text-[#64748B] max-w-2xl">
                Kelola profil pelanggan, level membership loyalitas, poin reward,
                serta diskon khusus langganan warung secara terpusat.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <Button
                type="button"
                variant="secondary"
                size="md"
                disabled={crmCustomers.length === 0}
                leftIcon={<Download className="w-4 h-4" />}
                onClick={() => handleExportCsv()}
              >
                Export Data
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                leftIcon={<UserPlus className="w-4 h-4" />}
                onClick={() => setAddModalOpen(true)}
              >
                + Tambah Pelanggan
              </Button>
            </div>
          </section>

          {/* 4 Metric KPI Cards */}
          <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Total Pelanggan
                </p>
                <p className="font-display text-2xl font-bold font-mono-tabular text-[#0F172A] mt-1">
                  {kpiStats.total}{' '}
                  <span className="text-xs font-medium text-[#64748B]">
                    Orang
                  </span>
                </p>
                <p className="text-[11px] text-[#2563EB] font-medium mt-1 inline-flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" aria-hidden="true" />
                  {kpiStats.total > 0
                    ? 'Aktif di cabang ini'
                    : 'Belum ada pembeli tercatat'}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                <Users className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Member Aktif
                </p>
                <p className="font-display text-2xl font-bold font-mono-tabular text-[#1E3A8A] mt-1">
                  {kpiStats.activeMemberCount}{' '}
                  <span className="text-xs font-medium text-[#64748B]">
                    VIP / Silver
                  </span>
                </p>
                <span className="inline-flex mt-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[10px] font-bold">
                  {kpiStats.ratioPct}% Rasio Member
                </span>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                <BadgeCheck className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Pelanggan Reguler
                </p>
                <p className="font-display text-2xl font-bold font-mono-tabular text-[#0F172A] mt-1">
                  {kpiStats.regularCount}{' '}
                  <span className="text-xs font-medium text-[#64748B]">
                    Non-Member
                  </span>
                </p>
                <p className="text-[11px] text-[#64748B] mt-1 inline-flex items-center gap-1">
                  <UserCheck className="w-3 h-3 text-[#64748B]" aria-hidden="true" />
                  Potensi upgrade loyalty
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] flex items-center justify-center shrink-0">
                <User className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-center justify-between gap-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                  Total Poin Beredar
                </p>
                <p className="font-display text-2xl font-bold font-mono-tabular text-[#1E3A8A] mt-1">
                  {kpiStats.totalPoints.toLocaleString('id-ID')}{' '}
                  <span className="text-xs font-medium text-[#64748B]">
                    Pts
                  </span>
                </p>
                <p className="text-[11px] text-[#16A34A] font-semibold mt-1">
                  Setara {formatRupiah(kpiStats.totalPoints * 10)}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                <Star className="w-5 h-5" aria-hidden="true" />
              </div>
            </div>
          </section>

          {/* EMPTY STATE PRESENTATION */}
          {crmCustomers.length === 0 ? (
            <section className="space-y-5">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-8 sm:p-12 text-center">
                <div className="max-w-2xl mx-auto space-y-5">
                  <div className="w-24 h-24 rounded-3xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center mx-auto relative">
                    <Award className="w-11 h-11" aria-hidden="true" />
                    <span className="w-7 h-7 rounded-full bg-[#2563EB] text-white flex items-center justify-center absolute -top-2 -right-2 shadow-sm">
                      <PlusIcon />
                    </span>
                  </div>

                  <div className="space-y-2">
                    <h2 className="font-display text-2xl font-bold text-[#1E3A8A]">
                      Belum Ada Data Pelanggan
                    </h2>
                    <p className="text-sm text-[#64748B] leading-relaxed">
                      Daftar pelanggan warung Anda masih kosong. Catat data
                      pembeli langganan untuk memberikan poin reward, potongan
                      diskon member, dan kirim ucapan promo WhatsApp otomatis.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    <Button
                      type="button"
                      variant="primary"
                      size="lg"
                      leftIcon={<UserPlus className="w-4 h-4" />}
                      onClick={() => setAddModalOpen(true)}
                    >
                      + Tambah Pelanggan Pertama
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="lg"
                      leftIcon={<FileSpreadsheet className="w-4 h-4" />}
                      onClick={() => setCsvImportOpen(true)}
                    >
                      Impor Kontak (Excel/CSV)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="lg"
                      leftIcon={<Sparkles className="w-4 h-4 text-[#2563EB]" />}
                      onClick={() => {
                        loadSampleCustomers();
                        setFeedback({
                          tone: 'success',
                          text: 'Data contoh pelanggan warung berhasil dimuat ke CRM.',
                        });
                      }}
                    >
                      Muat Contoh Data
                    </Button>
                  </div>

                  {/* 3-Step Loyalty Guide */}
                  <div className="pt-6 border-t border-[#E2E8F0] grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
                    {[
                      {
                        step: '1',
                        title: 'Daftarkan Nomor WhatsApp',
                        desc: 'Catat nama dan nomor HP pelanggan langsung saat belanja di kasir tanpa formulir rumit.',
                        meta: 'Integrasi WA Siap Pakai',
                      },
                      {
                        step: '2',
                        title: 'Tentukan Level Diskon',
                        desc: 'Berikan potongan 5% – 10% atau harga spesial untuk member setia warung Anda.',
                        meta: 'Otomatis potong di Kasir POS',
                      },
                      {
                        step: '3',
                        title: 'Otomatisasi Promo & Poin',
                        desc: 'Sistem menghitung akumulasi poin reward dan mengingatkan hari ulang tahun pembeli.',
                        meta: 'Notifikasi Kupon Otomatis',
                      },
                    ].map((stepItem) => (
                      <div
                        key={stepItem.step}
                        className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2"
                      >
                        <div className="w-7 h-7 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] font-display font-bold text-xs flex items-center justify-center">
                          {stepItem.step}
                        </div>
                        <p className="font-display text-sm font-bold text-[#0F172A]">
                          {stepItem.title}
                        </p>
                        <p className="text-xs text-[#64748B] leading-relaxed">
                          {stepItem.desc}
                        </p>
                        <p className="text-[11px] font-semibold text-[#2563EB] pt-1">
                          {stepItem.meta}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <>
              {/* Search, Segment Chips & Bulk Action Bar Layer */}
              <section className="space-y-3">
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="relative flex-1 max-w-md">
                    <Search
                      className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Cari nama pelanggan, no. WhatsApp, atau ID Member..."
                      className="w-full pl-10 pr-9 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        aria-label="Hapus pencarian"
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto">
                      {[
                        {
                          key: 'all' as const,
                          label: `Semua (${kpiStats.total})`,
                        },
                        {
                          key: 'Gold' as const,
                          label: `VIP (${kpiStats.vipCount})`,
                        },
                        {
                          key: 'Silver' as const,
                          label: `Silver (${kpiStats.silverCount})`,
                        },
                        {
                          key: 'Walk-in' as const,
                          label: `Non-Member (${kpiStats.regularCount})`,
                        },
                      ].map((chip) => {
                        const active = segmentFilter === chip.key;
                        return (
                          <button
                            key={chip.key}
                            type="button"
                            onClick={() => setSegmentFilter(chip.key)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#2563EB] text-white'
                                : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                            }`}
                          >
                            {chip.label}
                          </button>
                        );
                      })}
                    </div>

                    <select
                      aria-label="Filter jenis kelamin"
                      value={genderFilter}
                      onChange={(e) =>
                        setGenderFilter(e.target.value as GenderFilter)
                      }
                      className="h-9 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] cursor-pointer"
                    >
                      <option value="all">Gender: Semua</option>
                      <option value="Wanita">Perempuan</option>
                      <option value="Pria">Laki-laki</option>
                    </select>

                    <button
                      type="button"
                      onClick={() => setClearAllOpen(true)}
                      className="text-xs font-medium text-[#64748B] hover:text-[#DC2626] px-2 cursor-pointer"
                    >
                      Kosongkan Data
                    </button>
                  </div>
                </div>

                {/* STICKY BULK ACTION BAR */}
                {selectedIds.length > 0 && (
                  <div
                    role="region"
                    aria-label="Aksi massal pelanggan terpilih"
                    className="sticky top-[72px] z-20 bg-[#1E3A8A] text-white rounded-2xl px-4 py-3.5 shadow-lg border border-[#2563EB] flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#2563EB] text-white font-display font-bold text-sm font-mono-tabular flex items-center justify-center shrink-0">
                        {selectedIds.length}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold leading-tight">
                          {selectedIds.length} Pelanggan Terpilih
                        </p>
                        <p className="text-[11px] text-[#BFDBFE] truncate max-w-md">
                          {selectedCustomers.map((c) => c.name).join(', ')}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={handleSendBulkWhatsApp}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-[#1E3A8A] hover:bg-[#EFF6FF] text-xs font-bold shadow-sm cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5 text-[#2563EB]" />
                        <span>Kirim Pesan WhatsApp Massal</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleExportCsv(selectedCustomers)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span className="hidden sm:inline">Ekspor Terpilih</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setBulkDeleteOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedIds([])}
                        className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-xs font-medium text-[#DBEAFE] cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                        <span>Batal Pilih (Esc)</span>
                      </button>
                    </div>
                  </div>
                )}
              </section>

              {/* Main Split Workspace: Table (8 Cols) + Detail/Bulk Context Panel (4 Cols) */}
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* LEFT COLUMN: Directory Table & Birthday Banner (8 Cols) */}
                <div className="lg:col-span-8 space-y-4">
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2">
                        <span className="text-[#64748B] font-medium">
                          Menampilkan {paginatedCustomers.length} dari{' '}
                          {filteredCustomers.length} pelanggan
                        </span>
                        {selectedIds.length > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] font-bold">
                            {selectedIds.length} Terpilih
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setSegmentFilter('all');
                          setGenderFilter('all');
                        }}
                        className="inline-flex items-center gap-1 text-[#2563EB] hover:underline font-semibold cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Reset Filter</span>
                      </button>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] font-bold uppercase tracking-wider border-b border-[#E2E8F0]">
                            <th className="py-3 px-4 w-11 text-center">
                              <input
                                type="checkbox"
                                checked={allPageSelected}
                                onChange={toggleSelectAllOnPage}
                                aria-label="Pilih semua pelanggan di halaman ini"
                                className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                              />
                            </th>
                            <th className="py-3 px-4">Pelanggan</th>
                            <th className="py-3 px-4">Membership</th>
                            <th className="py-3 px-4">Kontak / WhatsApp</th>
                            <th className="py-3 px-4">Diskon</th>
                            <th className="py-3 px-4 text-right">
                              Total Belanja
                            </th>
                            <th className="py-3 px-4 text-center">Detail</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {paginatedCustomers.map((customer) => {
                            const isChecked = selectedIds.includes(customer.id);
                            const isFocused =
                              selectedIds.length === 0 &&
                              focusedCustomer?.id === customer.id;
                            const discountPct = Math.round(
                              (customer.discountRate ?? 0) * 100
                            );

                            return (
                              <tr
                                key={customer.id}
                                onClick={() => setFocusedCustomerId(customer.id)}
                                className={`transition-colors cursor-pointer ${
                                  isChecked || isFocused
                                    ? 'bg-[#EFF6FF]/70'
                                    : 'hover:bg-[#F8FAFC]'
                                }`}
                              >
                                <td
                                  className="py-3.5 px-4 text-center"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleSelectOne(customer.id)}
                                    aria-label={`Pilih ${customer.name}`}
                                    className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                                  />
                                </td>

                                <td className="py-3.5 px-4 min-w-[200px]">
                                  <div className="flex items-center gap-3">
                                    <div
                                      className={`w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-xs shrink-0 ${
                                        customer.tier === 'Gold'
                                          ? 'bg-[#2563EB] text-white'
                                          : customer.tier === 'Silver'
                                          ? 'bg-[#DBEAFE] text-[#1E3A8A]'
                                          : 'bg-[#F1F5F9] text-[#475569]'
                                      }`}
                                    >
                                      {getInitials(customer.name)}
                                    </div>
                                    <div className="min-w-0">
                                      <p className="font-bold text-[#0F172A] truncate">
                                        {customer.name}
                                      </p>
                                      <p className="text-[11px] font-mono-tabular text-[#64748B]">
                                        {customer.code ?? customer.id} •{' '}
                                        {customer.gender ?? 'Pelanggan'}
                                      </p>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {customer.tier === 'Gold' && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] text-[11px] font-bold">
                                      <Crown
                                        className="w-3 h-3 text-[#2563EB]"
                                        aria-hidden="true"
                                      />
                                      VIP Member
                                    </span>
                                  )}
                                  {customer.tier === 'Silver' && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-bold">
                                      <Award className="w-3 h-3" aria-hidden="true" />
                                      Silver Member
                                    </span>
                                  )}
                                  {customer.tier === 'Walk-in' && (
                                    <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B] text-[11px] font-semibold">
                                      Bukan Member
                                    </span>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 min-w-[160px]">
                                  <p className="font-mono-tabular font-semibold text-[#0F172A] inline-flex items-center gap-1.5">
                                    <MessageSquare
                                      className="w-3.5 h-3.5 text-[#2563EB]"
                                      aria-hidden="true"
                                    />
                                    <span>{customer.phone || '-'}</span>
                                  </p>
                                  <p className="text-[11px] text-[#64748B] truncate max-w-[180px]">
                                    {customer.email ||
                                      customer.sinceLabel ||
                                      'Pelanggan warung'}
                                  </p>
                                </td>

                                <td className="py-3.5 px-4 whitespace-nowrap">
                                  {discountPct > 0 ? (
                                    <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A] font-mono-tabular font-bold text-[11px]">
                                      Diskon {discountPct}%
                                    </span>
                                  ) : (
                                    <span className="text-xs text-[#94A3B8]">
                                      -
                                    </span>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <p className="font-display font-bold font-mono-tabular text-[#0F172A]">
                                    {formatRupiah(customer.totalSpent ?? 0)}
                                  </p>
                                  <p className="text-[11px] font-mono-tabular text-[#2563EB] font-semibold">
                                    {(customer.points ?? 0).toLocaleString('id-ID')}{' '}
                                    Poin
                                  </p>
                                </td>

                                <td className="py-3.5 px-4 text-center">
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedIds([]);
                                      setFocusedCustomerId(customer.id);
                                    }}
                                    aria-label={`Lihat detail ${customer.name}`}
                                    className={`w-8 h-8 rounded-lg border flex items-center justify-center mx-auto cursor-pointer ${
                                      isFocused
                                        ? 'bg-[#2563EB] border-[#2563EB] text-white'
                                        : 'bg-white border-[#E2E8F0] text-[#64748B] hover:text-[#2563EB] hover:border-[#93C5FD]'
                                    }`}
                                  >
                                    <ChevronRight className="w-4 h-4" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}

                          {paginatedCustomers.length === 0 && (
                            <tr>
                              <td
                                colSpan={7}
                                className="py-10 text-center text-sm text-[#64748B]"
                              >
                                Tidak ada pelanggan yang cocok dengan filter
                                pencarian ini.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination Footer */}
                    <div className="px-4 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#64748B]">
                      <div className="flex items-center gap-3">
                        <span>
                          Baris per halaman:
                        </span>
                        <select
                          aria-label="Baris per halaman"
                          value={pageSize}
                          onChange={(e) => setPageSize(Number(e.target.value))}
                          className="h-8 px-2 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A]"
                        >
                          <option value={5}>5</option>
                          <option value={10}>10</option>
                          <option value={25}>25</option>
                        </select>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={safePage <= 1}
                          onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                          aria-label="Halaman sebelumnya"
                          className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] hover:bg-[#EFF6FF] disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(
                          (num) => (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setCurrentPage(num)}
                              className={`w-8 h-8 rounded-lg text-xs font-bold font-mono-tabular cursor-pointer ${
                                num === safePage
                                  ? 'bg-[#2563EB] text-white'
                                  : 'bg-white border border-[#E2E8F0] text-[#475569] hover:bg-[#EFF6FF]'
                              }`}
                            >
                              {num}
                            </button>
                          )
                        )}
                        <button
                          type="button"
                          disabled={safePage >= totalPages}
                          onClick={() =>
                            setCurrentPage((p) => Math.min(totalPages, p + 1))
                          }
                          aria-label="Halaman berikutnya"
                          className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] hover:bg-[#EFF6FF] disabled:opacity-40 cursor-pointer"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Loyalty Birthday Banner */}
                  <div className="bg-white rounded-2xl border border-[#DBEAFE] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3.5">
                      <div className="w-11 h-11 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                        <Gift className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="font-display text-sm sm:text-base font-bold text-[#1E3A8A]">
                          Pengingat Ulang Tahun Pelanggan Bulan Ini
                        </p>
                        <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
                          {birthdayCelebrants.length > 0
                            ? `${birthdayCelebrants[0].name}${
                                birthdayCelebrants.length > 1
                                  ? ` & ${birthdayCelebrants.length - 1} pelanggan lain`
                                  : ''
                              } berulang tahun bulan ini. Kirim voucher diskon spesial via WhatsApp!`
                            : 'Aktifkan tanggal lahir pelanggan untuk pengingat voucher ulang tahun otomatis.'}
                        </p>
                      </div>
                    </div>

                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Send className="w-3.5 h-3.5" />}
                      onClick={() => setBirthdayModalOpen(true)}
                      className="shrink-0 self-start sm:self-auto"
                    >
                      Kirim Promo Otomatis
                    </Button>
                  </div>
                </div>

                {/* RIGHT COLUMN: Dynamic Context Panel (Bulk Processor OR Detail Edit Form) (4 Cols) */}
                <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
                  {selectedIds.length > 0 ? (
                    /* MODE A: BULK ACTION PROCESSOR PANEL */
                    <div className="bg-white rounded-2xl border border-[#2563EB] shadow-md p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                        <div className="flex items-center gap-2">
                          <CheckCircle2
                            className="w-5 h-5 text-[#2563EB]"
                            aria-hidden="true"
                          />
                          <h2 className="font-display text-base font-bold text-[#1E3A8A]">
                            Aksi Massal Terpilih
                          </h2>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-xs font-bold font-mono-tabular">
                          {selectedIds.length} Aktif
                        </span>
                      </div>

                      {/* Selection Breakdown */}
                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
                        <span className="text-[11px] font-semibold text-[#64748B] block">
                          Ringkasan Profil Terpilih:
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedBreakdown.vip > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A] text-[11px] font-bold">
                              <Crown className="w-3 h-3 text-[#2563EB]" />
                              {selectedBreakdown.vip} VIP
                            </span>
                          )}
                          {selectedBreakdown.silver > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DBEAFE] text-[#1E3A8A] text-[11px] font-bold">
                              <Award className="w-3 h-3" />
                              {selectedBreakdown.silver} Silver
                            </span>
                          )}
                          {selectedBreakdown.nonMember > 0 && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[#475569] text-[11px] font-bold">
                              {selectedBreakdown.nonMember} Non-Member
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#0F172A]">
                          Total Akumulasi Poin:{' '}
                          <span className="text-[#2563EB] font-mono-tabular">
                            {selectedBreakdown.points.toLocaleString('id-ID')} Pts
                          </span>
                        </p>
                      </div>

                      {/* WhatsApp Broadcast Section */}
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#0F172A]">
                            Siapkan Promo WhatsApp Massal
                          </span>
                          <span className="font-semibold text-[#2563EB]">
                            {selectedIds.length} Nomor Valid
                          </span>
                        </div>
                        <select
                          aria-label="Pilih template WhatsApp"
                          value={waTemplateId}
                          onChange={(e) => setWaTemplateId(e.target.value)}
                          className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
                        >
                          {WA_BROADCAST_TEMPLATES.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.label}
                            </option>
                          ))}
                        </select>
                        <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#475569] italic leading-relaxed">
                          “{waPreviewText}”
                        </div>
                        <Button
                          type="button"
                          variant="primary"
                          size="md"
                          fullWidth
                          leftIcon={<Send className="w-4 h-4" />}
                          onClick={handleSendBulkWhatsApp}
                        >
                          Kirim ke {selectedIds.length} Pelanggan
                        </Button>
                      </div>

                      {/* Bulk Discount Adjuster */}
                      <div className="space-y-2 pt-3 border-t border-[#E2E8F0]">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#0F172A]">
                            Ubah Diskon Massal
                          </span>
                          <span className="font-mono-tabular font-bold text-[#2563EB]">
                            Target: {bulkDiscountPct}%
                          </span>
                        </div>
                        <div className="grid grid-cols-5 gap-1.5">
                          {[0, 5, 10, 15, 20].map((pct) => (
                            <button
                              key={pct}
                              type="button"
                              onClick={() => setBulkDiscountPct(pct)}
                              className={`py-2 rounded-lg text-xs font-bold font-mono-tabular cursor-pointer border ${
                                bulkDiscountPct === pct
                                  ? 'bg-[#2563EB] border-[#2563EB] text-white'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A] hover:bg-[#EFF6FF]'
                              }`}
                            >
                              {pct}%
                            </button>
                          ))}
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          fullWidth
                          leftIcon={<Percent className="w-3.5 h-3.5" />}
                          onClick={handleApplyBulkDiscount}
                        >
                          Terapkan Diskon {bulkDiscountPct}% ke Terpilih
                        </Button>
                      </div>

                      {/* Bonus Points Adder */}
                      <div className="space-y-2 pt-3 border-t border-[#E2E8F0]">
                        <span className="text-xs font-bold text-[#0F172A] block">
                          Beri Poin Loyalitas Tambahan
                        </span>
                        <div className="flex items-center gap-2">
                          <div className="relative flex-1">
                            <input
                              type="number"
                              min={1}
                              value={bulkPointsInput}
                              onChange={(e) => setBulkPointsInput(e.target.value)}
                              aria-label="Jumlah poin tambahan"
                              className="w-full h-10 px-3 pr-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-bold font-mono-tabular text-[#0F172A]"
                            />
                            <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-[#64748B]">
                              Pts
                            </span>
                          </div>
                          <Button
                            type="button"
                            variant="secondary"
                            size="md"
                            onClick={handleApplyBulkPoints}
                          >
                            Tambah
                          </Button>
                        </div>
                      </div>
                    </div>
                  ) : focusedCustomer ? (
                    /* MODE B: DETAIL & EDIT CUSTOMER PANEL */
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-5 space-y-4">
                      <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#E2E8F0]">
                        <div className="flex items-center gap-2">
                          <Award
                            className="w-5 h-5 text-[#2563EB]"
                            aria-hidden="true"
                          />
                          <h2 className="font-display text-base font-bold text-[#1E3A8A]">
                            Detail Pelanggan
                          </h2>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-bold">
                          Mode Edit
                        </span>
                      </div>

                      {/* Identity Preview Bar */}
                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-3">
                        <div className="w-11 h-11 rounded-full bg-[#2563EB] text-white flex items-center justify-center font-display font-bold text-sm shrink-0">
                          {getInitials(editName || focusedCustomer.name)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-sm text-[#0F172A] truncate">
                            {editName || focusedCustomer.name}
                          </p>
                          <p className="text-[11px] font-mono-tabular text-[#2563EB] font-semibold">
                            ID: {focusedCustomer.code ?? focusedCustomer.id} •{' '}
                            {editIsMember
                              ? editDiscountPct >= 10
                                ? 'VIP Member'
                                : 'Silver Member'
                              : 'Non-Member'}
                          </p>
                        </div>
                      </div>

                      <form onSubmit={handleSaveDetailForm} className="space-y-3">
                        <div className="space-y-1">
                          <label
                            htmlFor="detail-name"
                            className="text-xs font-semibold text-[#0F172A] block"
                          >
                            Nama Lengkap Customer{' '}
                            <span className="text-[#DC2626]">*</span>
                          </label>
                          <div className="relative">
                            <User
                              className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                              aria-hidden="true"
                            />
                            <input
                              id="detail-name"
                              type="text"
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                              required
                            />
                          </div>
                        </div>

                        {/* Membership Status */}
                        <div className="space-y-1">
                          <span className="text-xs font-semibold text-[#0F172A] block">
                            Status Membership
                          </span>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditIsMember(true);
                                if (editDiscountPct === 0) setEditDiscountPct(5);
                              }}
                              className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                                editIsMember
                                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A]'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                              }`}
                            >
                              <Star className="w-3.5 h-3.5 text-[#2563EB]" />
                              <span>Member</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditIsMember(false);
                                setEditDiscountPct(0);
                              }}
                              className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                                !editIsMember
                                  ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A]'
                                  : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569]'
                              }`}
                            >
                              <User className="w-3.5 h-3.5" />
                              <span>Bukan Member</span>
                            </button>
                          </div>
                        </div>

                        {/* Phone & Email */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <label
                              htmlFor="detail-phone"
                              className="text-xs font-semibold text-[#0F172A] block"
                            >
                              No. HP (WA) <span className="text-[#DC2626]">*</span>
                            </label>
                            <div className="relative">
                              <Phone
                                className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <input
                                id="detail-phone"
                                type="tel"
                                value={editPhone}
                                onChange={(e) => setEditPhone(e.target.value)}
                                className="w-full h-10 pl-8 pr-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-mono-tabular text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                                required
                              />
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor="detail-email"
                              className="text-xs font-semibold text-[#0F172A] block"
                            >
                              Email
                            </label>
                            <div className="relative">
                              <Mail
                                className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <input
                                id="detail-email"
                                type="email"
                                value={editEmail}
                                onChange={(e) => setEditEmail(e.target.value)}
                                placeholder="nama@email.com"
                                className="w-full h-10 pl-8 pr-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Gender & BirthDate */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="space-y-1">
                            <span className="text-xs font-semibold text-[#0F172A] block">
                              Jenis Kelamin
                            </span>
                            <div className="grid grid-cols-2 gap-1 bg-[#F8FAFC] border border-[#E2E8F0] p-1 rounded-xl">
                              {(['Wanita', 'Pria'] as const).map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  onClick={() => setEditGender(g)}
                                  className={`py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer ${
                                    editGender === g
                                      ? 'bg-white text-[#1E3A8A] shadow-xs font-bold'
                                      : 'text-[#64748B]'
                                  }`}
                                >
                                  {g === 'Wanita' ? 'Perempuan' : 'Laki-laki'}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="space-y-1">
                            <label
                              htmlFor="detail-dob"
                              className="text-xs font-semibold text-[#0F172A] block"
                            >
                              Tgl Ulang Tahun
                            </label>
                            <div className="relative">
                              <Cake
                                className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                                aria-hidden="true"
                              />
                              <input
                                id="detail-dob"
                                type="date"
                                value={editBirthDate}
                                onChange={(e) => setEditBirthDate(e.target.value)}
                                className="w-full h-10 pl-8 pr-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>

                        {/* Member Discount Slider + Preset Buttons */}
                        <div
                          className={`p-3.5 rounded-xl bg-[#EFF6FF]/60 border border-[#DBEAFE] space-y-2.5 transition-opacity ${
                            editIsMember
                              ? 'opacity-100'
                              : 'opacity-45 pointer-events-none'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1">
                              <Percent className="w-3.5 h-3.5 text-[#2563EB]" />
                              Potongan Diskon Member
                            </span>
                            <span className="font-display text-lg font-extrabold font-mono-tabular text-[#2563EB]">
                              {editIsMember ? editDiscountPct : 0}%
                            </span>
                          </div>

                          <input
                            type="range"
                            min={0}
                            max={30}
                            step={1}
                            value={editIsMember ? editDiscountPct : 0}
                            onChange={(e) =>
                              setEditDiscountPct(Number(e.target.value))
                            }
                            aria-label="Persentase diskon member"
                            className="w-full accent-[#2563EB] cursor-pointer"
                          />

                          <div className="grid grid-cols-5 gap-1">
                            {[0, 5, 10, 15, 20].map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() => setEditDiscountPct(pct)}
                                className={`py-1 rounded-lg text-[11px] font-bold font-mono-tabular cursor-pointer border ${
                                  editDiscountPct === pct
                                    ? 'bg-[#2563EB] border-[#2563EB] text-white'
                                    : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#EFF6FF]'
                                }`}
                              >
                                {pct}%
                              </button>
                            ))}
                          </div>

                          <p className="text-[11px] text-[#64748B]">
                            Otomatis diterapkan setiap transaksi di Mesin Kasir
                            POS.
                          </p>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="detail-note"
                            className="text-xs font-semibold text-[#0F172A] block"
                          >
                            Catatan / Alamat
                          </label>
                          <textarea
                            id="detail-note"
                            rows={2}
                            value={editNote}
                            onChange={(e) => setEditNote(e.target.value)}
                            className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none resize-none"
                          />
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <Button
                            type="submit"
                            variant="primary"
                            size="md"
                            fullWidth
                            leftIcon={<Save className="w-4 h-4" />}
                          >
                            Simpan Perubahan
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="md"
                            onClick={() => {
                              setEditName(focusedCustomer.name);
                              setEditIsMember(focusedCustomer.tier !== 'Walk-in');
                              setEditPhone(focusedCustomer.phone ?? '');
                              setEditEmail(focusedCustomer.email ?? '');
                              setEditGender(focusedCustomer.gender ?? 'Wanita');
                              setEditBirthDate(focusedCustomer.birthDate ?? '');
                              setEditDiscountPct(
                                Math.round(
                                  (focusedCustomer.discountRate ?? 0) * 100
                                )
                              );
                              setEditNote(focusedCustomer.note ?? '');
                            }}
                          >
                            Reset
                          </Button>
                        </div>
                      </form>
                    </div>
                  ) : null}

                  {/* Loyalty Tips Card */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-start gap-3">
                    <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                      <Lightbulb className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div>
                      <p className="font-display text-xs sm:text-sm font-bold text-[#1E3A8A]">
                        Tips Loyalitas WARUNG POS
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                        Berikan diskon 5%–10% pada member aktif dan kirim promo
                        pagi pukul 08:00–10:00 WIB untuk meningkatkan belanja
                        rutin warga.
                      </p>
                    </div>
                  </div>
                </aside>
              </section>

              {/* Bottom Sync & Audit Strip */}
              <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                    <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-bold text-[#0F172A]">
                      Sinkronisasi Database Pelanggan Aktif • Realtime POS Sync
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Poin dan diskon member otomatis tersedia di Mesin Kasir
                      POS cabang {outletCode}.
                    </p>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<History className="w-3.5 h-3.5" />}
                  onClick={() => setHistoryModalOpen(true)}
                  className="shrink-0 self-start sm:self-auto"
                >
                  Lihat Riwayat Aksi
                </Button>
              </section>
            </>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-white border-t border-[#E2E8F0] py-4 mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>
            WARUNG POS • CRM &amp; Manajemen Loyalitas Cabang {outletCode}
          </span>
          <span>© 2026 WARUNG POS. Simulasi Frontend.</span>
        </div>
      </footer>

      {/* Add Customer Modal */}
      <CustomerFormModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onSave={(payload) => {
          const created = addCustomer(payload);
          setFocusedCustomerId(created.id);
          setSelectedIds([]);
          setFeedback({
            tone: 'success',
            text: `Pelanggan "${created.name}" berhasil didaftarkan dan langsung aktif di Kasir POS.`,
          });
          appendLog(`Menambahkan pelanggan baru: ${created.name}.`);
        }}
      />

      {/* Bulk Delete Modal */}
      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title={`Hapus ${selectedIds.length} Pelanggan Terpilih?`}
        description="Data profil member terpilih akan dihapus dari daftar CRM cabang."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBulkDeleteOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={handleConfirmBulkDelete}
            >
              Ya, Hapus Data
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#64748B]">
          Anda akan menghapus{' '}
          <strong className="text-[#0F172A]">
            {selectedIds.length} profil pelanggan
          </strong>
          .
        </p>
      </Modal>

      {/* Clear All Demo Modal */}
      <Modal
        open={clearAllOpen}
        onClose={() => setClearAllOpen(false)}
        title="Kosongkan Daftar Pelanggan?"
        description="Berguna untuk melihat tampilan Empty State CRM. Anda dapat memuat ulang contoh data pelanggan kapan saja."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setClearAllOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                clearAllCustomers();
                setSelectedIds([]);
                setClearAllOpen(false);
              }}
            >
              Ya, Kosongkan Daftar
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#64748B]">
          Seluruh {crmCustomers.length} profil pelanggan akan dikosongkan
          sementara.
        </p>
      </Modal>

      {/* CSV Import Simulation Modal */}
      <Modal
        open={csvImportOpen}
        onClose={() => setCsvImportOpen(false)}
        title="Impor Kontak Pelanggan (Excel / CSV)"
        description="Muat daftar contoh pelanggan setia warung untuk langsung memulai manajemen CRM & loyalitas."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCsvImportOpen(false)}
            >
              Tutup
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<FileSpreadsheet className="w-4 h-4" />}
              onClick={() => {
                loadSampleCustomers();
                setCsvImportOpen(false);
                setFeedback({
                  tone: 'success',
                  text: 'Impor kontak simulasi selesai: 7 data pelanggan warung dimuat.',
                });
              }}
            >
              Impor Contoh Pelanggan
            </Button>
          </>
        }
      >
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs text-[#64748B]">
          <p className="font-bold text-[#0F172A]">Kolom Template CSV:</p>
          <p className="font-mono-tabular text-[11px] text-[#1E3A8A]">
            Nama Lengkap, No WhatsApp, Membership, Diskon %, Poin, Email
          </p>
          <p>
            Klik tombol Impor Contoh Pelanggan untuk mengisi daftar pelanggan
            dengan cepat.
          </p>
        </div>
      </Modal>

      {/* Birthday Promo Modal */}
      <Modal
        open={birthdayModalOpen}
        onClose={() => setBirthdayModalOpen(false)}
        title="Kirim Voucher Ulang Tahun WhatsApp"
        description="Pelanggan yang berulang tahun bulan ini siap menerima ucapan & bonus poin."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBirthdayModalOpen(false)}
            >
              Tutup
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Send className="w-4 h-4" />}
              onClick={() => {
                const targetIds = birthdayCelebrants.map((c) => c.id);
                const celebrantCount = birthdayCelebrants.length;
                void (async () => {
                  let failed = 0;
                  let message: string | undefined;
                  if (targetIds.length > 0) {
                    const result = await bulkAddCustomerPoints(targetIds, 100);
                    failed = result.failed;
                    message = result.message;
                  }
                  setBirthdayModalOpen(false);
                  if (failed > 0) {
                    setFeedback({
                      tone: 'danger',
                      text:
                        message ??
                        `${failed} dari ${celebrantCount} pelanggan gagal menerima bonus poin di server.`,
                    });
                    return;
                  }
                  setFeedback({
                    tone: 'success',
                    text: `Ucapan ulang tahun & +100 bonus poin dikirim ke ${celebrantCount} pelanggan.`,
                  });
                  appendLog(
                    `Promo ulang tahun +100 poin dikirim ke ${celebrantCount} pelanggan.`
                  );
                })();
              }}
            >
              Kirim Ucapan &amp; +100 Poin
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          {birthdayCelebrants.length === 0 ? (
            <p className="text-[#64748B]">
              Tidak ada pelanggan yang berulang tahun bulan ini.
            </p>
          ) : (
            birthdayCelebrants.map((c) => (
              <div
                key={c.id}
                className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between"
              >
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center font-bold">
                    {getInitials(c.name)}
                  </div>
                  <div>
                    <p className="font-bold text-[#0F172A]">{c.name}</p>
                    <p className="text-[#64748B]">
                      {c.phone} • Tgl Lahir: {c.birthDate}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB] font-bold">
                  +100 Pts
                </span>
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Action History Modal */}
      <Modal
        open={historyModalOpen}
        onClose={() => setHistoryModalOpen(false)}
        title="Riwayat Aksi CRM Pelanggan"
        description={`Log aktivitas manajemen pelanggan cabang ${outletCode}`}
        footer={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setHistoryModalOpen(false)}
          >
            Tutup
          </Button>
        }
      >
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {actionLog.map((entry, idx) => (
            <div
              key={`${idx}-${entry.slice(0, 12)}`}
              className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A] flex items-start gap-2"
            >
              <Check
                className="w-4 h-4 text-[#16A34A] shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <span>{entry}</span>
            </div>
          ))}
        </div>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Keluar dari Sesi Pelanggan?"
        description="Anda akan kembali ke halaman Login dan data simulasi sementara akan direset."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLogoutModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setLogoutModalOpen(false);
                resetAllDemoState();
              }}
            >
              Ya, Keluar ke Login
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#64748B]">
          Sesi aktif atas nama{' '}
          <span className="font-semibold text-[#0F172A]">{profile.fullName}</span>{' '}
          akan diakhiri dengan aman.
        </p>
      </Modal>
    </div>
  );
};

const PlusIcon: React.FC = () => (
  <Info className="w-3.5 h-3.5" aria-hidden="true" />
);

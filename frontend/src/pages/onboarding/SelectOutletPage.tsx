import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CloudCheck,
  LogOut,
  MapPin,
  Phone,
  Plus,
  Printer,
  ReceiptText,
  RefreshCw,
  Search,
  ShieldCheck,
  Store,
  User,
  X,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { OutletItem, OutletStatus } from '@/src/types/pos';
import { BrandLogo } from '@/src/components/auth/BrandLogo';
import { OutletCard } from '@/src/components/onboarding/OutletCard';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { EmptyState } from '@/src/components/ui/EmptyState';
import { OutletSkeletonList } from '@/src/components/ui/Loading';
import { Alert } from '@/src/components/ui/Alert';
import { StatusBadge } from '@/src/components/ui/Badge';

type FilterStatus = 'all' | OutletStatus;

export const SelectOutletPage: React.FC = () => {
  const {
    outlets,
    selectedOutletId,
    selectedOutlet,
    selectOutlet,
    profile,
    authSession,
    navigate,
    resetAllDemoState,
  } = usePosFlow();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<FilterStatus>('all');
  const [isLoadingList, setIsLoadingList] = useState(false);
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [quickViewOutlet, setQuickViewOutlet] = useState<OutletItem | null>(null);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [selectionError, setSelectionError] = useState<string | null>(null);

  const counts = useMemo(() => {
    const active = outlets.filter((o) => o.status === 'active').length;
    const pending = outlets.filter((o) => o.status === 'pending').length;
    const inactive = outlets.filter((o) => o.status === 'inactive').length;
    const totalReceipts = outlets.reduce((sum, o) => sum + (o.todayReceipts ?? 0), 0);
    const totalCashiers = outlets.reduce((sum, o) => sum + (o.activeCashiers ?? 0), 0);
    return { active, pending, inactive, totalReceipts, totalCashiers };
  }, [outlets]);

  const filteredOutlets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return outlets.filter((outlet) => {
      const matchesStatus =
        statusFilter === 'all' || outlet.status === statusFilter;
      const matchesQuery =
        !q ||
        outlet.name.toLowerCase().includes(q) ||
        outlet.code.toLowerCase().includes(q) ||
        outlet.city.toLowerCase().includes(q) ||
        outlet.address.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [outlets, searchQuery, statusFilter]);

  const filterTabs: { key: FilterStatus; label: string; count: number }[] = [
    { key: 'all', label: 'Semua', count: outlets.length },
    { key: 'active', label: 'Buka / Aktif', count: counts.active },
    { key: 'pending', label: 'Perlu Setup', count: counts.pending },
    { key: 'inactive', label: 'Tutup', count: counts.inactive },
  ];

  const userInitials = profile.fullName
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleRefresh = () => {
    setIsLoadingList(true);
    window.setTimeout(() => {
      setIsLoadingList(false);
    }, 350);
  };

  const handleEnterOutlet = (outletId: string) => {
    selectOutlet(outletId);
    setSelectionError(null);
    setConfirmModalOpen(true);
  };

  const handleProceedClick = () => {
    if (!selectedOutlet) {
      setSelectionError('Silakan pilih salah satu outlet terlebih dahulu sebelum melanjutkan.');
      return;
    }
    setSelectionError(null);
    setConfirmModalOpen(true);
  };

  const handleConfirmContinue = () => {
    setConfirmModalOpen(false);
    navigate('onboarding/profile-setup');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      {/* Top Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" tone="dark" />
            <span className="hidden md:inline text-xs text-[#64748B] border-l border-[#E2E8F0] pl-3">
              Sistem Manajemen Kasir &amp; Outlet
            </span>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <div className="hidden sm:flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-[#0F172A] truncate max-w-[160px]">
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
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {/* Top Greeting & Context Hero Card */}
          <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#0F2A7A] via-[#1E3A8A] to-[#1D4ED8] p-6 sm:p-8 text-white shadow-lg">
            <div
              className="absolute -right-12 -top-12 w-64 h-64 rounded-full bg-[#60A5FA]/20 blur-3xl pointer-events-none"
              aria-hidden="true"
            />
            <div
              className="absolute right-32 bottom-0 w-48 h-48 rounded-full bg-white/10 blur-2xl pointer-events-none"
              aria-hidden="true"
            />

            <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-2.5 max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#BAE6FD]">
                  Sistem POS Multi-Cabang Aktif
                </p>
                <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  Pilih Outlet / Cabang
                </h1>
                <p className="text-sm sm:text-base text-[#DBEAFE] leading-relaxed">
                  Pilih salah satu toko untuk melanjutkan pengaturan profil &amp;
                  PIN kasir sebelum mulai mengelola transaksi penjualan serta stok
                  harian.
                </p>
              </div>

              {/* Account Profile & Quick Logout Box */}
              <div className="w-full lg:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5 bg-white/10 backdrop-blur-md p-4 rounded-xl border border-white/15">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-white text-[#1E3A8A] font-display font-bold flex items-center justify-center shadow-sm shrink-0">
                    {userInitials || 'WP'}
                  </div>
                  <div className="min-w-0 pr-1">
                    <p className="text-sm font-bold text-white truncate">
                      {profile.fullName}
                    </p>
                    <p className="text-xs text-[#DBEAFE] truncate">
                      {authSession.email}
                    </p>
                    <p className="text-[11px] text-[#BAE6FD]">
                      Peran: {profile.role}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setLogoutModalOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/95 hover:bg-[#FEF2F2] text-[#DC2626] text-xs font-bold transition-colors shadow-xs cursor-pointer shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Keluar Sesi</span>
                </button>
              </div>
            </div>
          </section>

          {/* 4-Column Quick Metrics Strip */}
          <section
            aria-label="Ringkasan Jaringan Outlet"
            className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4"
          >
            <div className="p-4 sm:p-5 rounded-xl bg-white border border-[#E2E8F0] flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#2563EB] shrink-0">
                <Store className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#64748B]">Total Gerai</p>
                <p className="font-display text-lg sm:text-xl font-bold text-[#0F172A] font-mono-tabular">
                  {outlets.length} Toko
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-white border border-[#E2E8F0] flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#1E3A8A] shrink-0">
                <Printer className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#64748B]">Kasir Aktif</p>
                <p className="font-display text-lg sm:text-xl font-bold text-[#0F172A] font-mono-tabular">
                  {counts.totalCashiers} Jalur
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-white border border-[#E2E8F0] flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#2563EB] shrink-0">
                <ReceiptText className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#64748B]">Transaksi Hari Ini</p>
                <p className="font-display text-lg sm:text-xl font-bold text-[#0F172A] font-mono-tabular">
                  {counts.totalReceipts} Struk
                </p>
              </div>
            </div>

            <div className="p-4 sm:p-5 rounded-xl bg-white border border-[#E2E8F0] flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] flex items-center justify-center text-[#16A34A] shrink-0">
                <CloudCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#64748B]">Mode Penyimpanan</p>
                <p className="font-display text-base sm:text-lg font-bold text-[#0F172A] truncate">
                  Simulasi Lokal
                </p>
              </div>
            </div>
          </section>

          {selectionError && (
            <Alert variant="danger" title="Outlet Belum Dipilih">
              {selectionError}
            </Alert>
          )}

          {/* Search, Filters & Actions Bar */}
          <section className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3.5 bg-white p-4 rounded-2xl border border-[#E2E8F0]">
            {/* Search Input */}
            <div className="relative flex-1">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama outlet, alamat cabang, atau ID toko..."
                aria-label="Cari outlet"
                className="w-full min-h-[44px] rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] focus:border-[#2563EB] pl-10 pr-10 py-2 text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/25 transition-colors"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {/* Filter Tabs & Actions */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div
                className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                role="tablist"
                aria-label="Filter status outlet"
              >
                {filterTabs.map((tab) => {
                  const active = statusFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setStatusFilter(tab.key)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer font-mono-tabular ${
                        active
                          ? 'bg-[#2563EB] text-white shadow-xs'
                          : 'text-[#64748B] hover:text-[#0F172A]'
                      }`}
                    >
                      {tab.label} ({tab.count})
                    </button>
                  );
                })}
              </div>

              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={handleRefresh}
                disabled={isLoadingList}
              >
                Muat Ulang
              </Button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Plus className="w-4 h-4" />}
                onClick={() => navigate('onboarding/create-outlet')}
              >
                Tambah Cabang
              </Button>
            </div>
          </section>

          {/* Outlet Cards Grid / Skeleton / Empty */}
          {isLoadingList ? (
            <OutletSkeletonList />
          ) : filteredOutlets.length === 0 ? (
            <EmptyState
              title="Outlet Tidak Ditemukan"
              description="Tidak ada cabang yang cocok dengan kata kunci atau filter yang Anda pilih. Coba periksa ejaan atau gunakan pencarian lain."
              actionLabel="Reset Pencarian"
              onAction={() => {
                setSearchQuery('');
                setStatusFilter('all');
              }}
              secondaryLabel="Tambah Cabang Baru"
              onSecondaryAction={() => navigate('onboarding/create-outlet')}
            />
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {filteredOutlets.map((outlet) => (
                <OutletCard
                  key={outlet.id}
                  outlet={outlet}
                  selected={selectedOutletId === outlet.id}
                  onSelect={(id) => {
                    selectOutlet(id);
                    setSelectionError(null);
                  }}
                  onEnterOutlet={handleEnterOutlet}
                  onQuickView={(item) => setQuickViewOutlet(item)}
                />
              ))}
            </div>
          )}

          {/* Action Navigation Strip */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              size="md"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() =>
                navigate(authSession.mode === 'login' ? 'auth/login' : 'auth/verify')
              }
            >
              {authSession.mode === 'login'
                ? 'Kembali ke Login'
                : 'Kembali ke Verifikasi'}
            </Button>

            <Button
              type="button"
              variant="primary"
              size="lg"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={handleProceedClick}
              disabled={!selectedOutletId || isLoadingList}
            >
              Lanjutkan dengan Outlet Terpilih
            </Button>
          </div>

          {/* Bottom Security Assurance Strip */}
          <section className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-[#E2E8F0]">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#2563EB] shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="font-display text-sm font-bold text-[#0F172A]">
                  Keamanan Akses Terjamin (PIN Kasir 6 Digit)
                </p>
                <p className="text-xs text-[#64748B]">
                  Setiap pergantian outlet memvalidasi identitas operator dan PIN
                  kasir untuk menjaga akurasi sesi transaksi.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold transition-colors shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Log Out Akun</span>
            </button>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-white border-t border-[#E2E8F0] py-5 mt-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>WARUNG POS · Platform Kasir &amp; Manajemen Outlet Modern</span>
          </div>
          <span>© 2026 WARUNG POS. Simulasi Frontend.</span>
        </div>
      </footer>

      {/* Confirmation Modal Before Proceeding */}
      <Modal
        open={confirmModalOpen}
        onClose={() => setConfirmModalOpen(false)}
        title={selectedOutlet ? selectedOutlet.name : 'Konfirmasi Pemilihan Outlet'}
        description="Memuat konfigurasi POS cabang sebelum melanjutkan ke tahap pengaturan profil."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setConfirmModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              rightIcon={<ArrowRight className="w-4 h-4" />}
              onClick={handleConfirmContinue}
            >
              Lanjut ke Profile Setup
            </Button>
          </>
        }
      >
        {selectedOutlet && (
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB]">
                  Outlet Terpilih
                </p>
                <p className="font-mono-tabular text-xs text-[#64748B]">
                  ID: {selectedOutlet.code}
                </p>
              </div>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-2 text-xs">
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Status Cabang:</span>
                <StatusBadge
                  tone={
                    selectedOutlet.status === 'active'
                      ? 'success'
                      : selectedOutlet.status === 'pending'
                      ? 'warning'
                      : 'neutral'
                  }
                  label={
                    selectedOutlet.status === 'active'
                      ? 'Buka · Aktif'
                      : selectedOutlet.status === 'pending'
                      ? 'Perlu Setup'
                      : 'Tutup · Nonaktif'
                  }
                />
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Kesiapan Perangkat:</span>
                <span className="font-semibold text-[#1E3A8A]">
                  Kasir &amp; Printer Termal Siap
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#64748B]">Lokasi:</span>
                <span className="font-medium text-[#0F172A] text-right">
                  {selectedOutlet.city}, {selectedOutlet.province}
                </span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Quick Analytics / Audit Modal */}
      <Modal
        open={quickViewOutlet !== null}
        onClose={() => setQuickViewOutlet(null)}
        title={quickViewOutlet ? `Rekap Cepat · ${quickViewOutlet.name}` : 'Rekap Cabang'}
        description={quickViewOutlet ? `Kode Outlet: ${quickViewOutlet.code}` : undefined}
        footer={
          quickViewOutlet && (
            <>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setQuickViewOutlet(null)}
              >
                Tutup
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => {
                  const id = quickViewOutlet.id;
                  setQuickViewOutlet(null);
                  handleEnterOutlet(id);
                }}
              >
                Pilih Cabang Ini
              </Button>
            </>
          )
        }
      >
        {quickViewOutlet && (
          <div className="space-y-3 text-sm">
            <div className="flex items-start gap-2 text-[#0F172A]">
              <MapPin className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {quickViewOutlet.address}, {quickViewOutlet.district},{' '}
                {quickViewOutlet.city}, {quickViewOutlet.province}{' '}
                {quickViewOutlet.postalCode}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[#64748B]">
              <Phone className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
              <span className="font-mono-tabular">{quickViewOutlet.phone}</span>
              <span aria-hidden="true">·</span>
              <span>{quickViewOutlet.email}</span>
            </div>
            {quickViewOutlet.description && (
              <p className="text-xs text-[#64748B] bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3">
                {quickViewOutlet.description}
              </p>
            )}
          </div>
        )}
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Keluar dari Sesi Onboarding?"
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

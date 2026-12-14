import React, { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  BadgeCheck,
  BarChart3,
  Calendar,
  Calculator,
  Clock,
  ClipboardCheck,
  Crown,
  Factory,
  FileSpreadsheet,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Megaphone,
  Package,
  PiggyBank,
  Printer,
  ReceiptText,
  RefreshCw,
  ScanBarcode,
  ShieldCheck,
  SlidersHorizontal,
  Store,
  TrendingUp,
  User,
  Users,
  Wallet,
  Webhook,
} from "lucide-react";
import { usePosFlow } from "@/src/context/PosFlowContext";
import { BrandLogo } from "@/src/components/auth/BrandLogo";
import { Button } from "@/src/components/ui/Button";
import { Alert } from "@/src/components/ui/Alert";
import { StatusBadge } from "@/src/components/ui/Badge";
import { Modal } from "@/src/components/ui/Modal";
import { Input } from "@/src/components/ui/Input";
import { formatRupiah } from "@/src/utils/validation";
import { useNetworkStatus } from "@/src/hooks/useNetworkStatus";
import { NetworkStatusIndicator } from "@/src/components/dashboard/NetworkStatusIndicator";

type DashboardModuleId =
  | "pos"
  | "orders"
  | "inventory"
  | "customers"
  | "shift"
  | "reports"
  | "settings"
  | "admin"
  | "employees"
  | "attendance"
  | "assets"
  | "finance/coa"
  | "finance/journals"
  | "finance/profit-loss"
  | "finance/balance-sheet"
  | "developer/keys"
  | "developer/webhooks"
  | "manufacturing"
  | "subscription";

interface OperationalMenuItem {
  id: DashboardModuleId;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  hero?: boolean;
  adminOnly?: boolean;
}

function formatIndonesianDateTime(date: Date): {
  dateText: string;
  timeText: string;
} {
  const days = ["Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const months = [
    "Januari",
    "Februari",
    "Maret",
    "April",
    "Mei",
    "Juni",
    "Juli",
    "Agustus",
    "September",
    "Oktober",
    "November",
    "Desember",
  ];

  const dayName = days[date.getDay()];
  const dayNum = date.getDate();
  const monthName = months[date.getMonth()];
  const year = date.getFullYear();

  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  const seconds = String(date.getSeconds()).padStart(2, "0");

  return {
    dateText: `${dayName}, ${dayNum} ${monthName} ${year}`,
    timeText: `${hours}:${minutes}:${seconds} WIB`,
  };
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "WP"
  );
}

export const PosDashboardPreview: React.FC = () => {
  const {
    profile,
    outlets,
    staffProfiles,
    selectedOutlet,
    shiftSummary,
    onlineOrders,
    products,
    customers,
    staffShifts,
    updateOpeningCash,
    updateProfile,
    navigate,
    resetAllDemoState,
    canManageAdminFeatures,
  } = usePosFlow();

  const isAdmin = canManageAdminFeatures && profile.role === "Admin (Owner)";

  const newOrdersCount = useMemo(
    () => onlineOrders.filter((o) => o.status === "new").length,
    [onlineOrders],
  );

  const stockAlertCount = useMemo(
    () =>
      products.filter((p) => p.stock === 0 || p.stock <= (p.minStock ?? 5))
        .length,
    [products],
  );

  const activeMemberCount = useMemo(
    () => customers.filter((c) => c.tier !== "Walk-in").length,
    [customers],
  );

  const shiftPresentSummary = useMemo(() => {
    const active = staffShifts.filter((s) => s.shiftPeriod !== "off");
    const present = active.filter(
      (s) =>
        s.attendanceStatus === "working" ||
        s.attendanceStatus === "tolerance" ||
        s.attendanceStatus === "completed",
    );
    return { presentCount: present.length, totalCount: active.length };
  }, [staffShifts]);

  const network = useNetworkStatus();
  const [now, setNow] = useState<Date>(() => new Date());
  const [cashInput, setCashInput] = useState<string>(() =>
    String(shiftSummary.openingCash),
  );

  // Interactive modals (replacing browser alert/confirm)
  const [activeModule, setActiveModule] = useState<OperationalMenuItem | null>(
    null,
  );
  const [cashModalOpen, setCashModalOpen] = useState(false);
  const [lockModalOpen, setLockModalOpen] = useState(false);
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [closeShiftModalOpen, setCloseShiftModalOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  // Live clock every second
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const menuItems: OperationalMenuItem[] = useMemo(
    () => [
      {
        id: "pos",
        title: "Mesin Kasir POS",
        subtitle:
          "Buka terminal transaksi penjualan cepat, keranjang, dan cetak struk",
        icon: <Calculator className="w-6 h-6" aria-hidden="true" />,
        hero: true,
      },
      {
        id: "orders",
        title: "Pesanan (Order)",
        subtitle: "Pantau antrean order masuk dan status pembayaran.",
        icon: <ReceiptText className="w-6 h-6" aria-hidden="true" />,
      },
      {
        id: "inventory",
        title: "Produk & Stok",
        subtitle: "Kelola daftar menu, harga jual, dan stok barang.",
        icon: <Package className="w-6 h-6" aria-hidden="true" />,
      },
      {
        id: "customers",
        title: "Pelanggan",
        subtitle: "Data member warung dan riwayat poin pelanggan.",
        icon: <Users className="w-6 h-6" aria-hidden="true" />,
      },
      {
        id: "shift",
        title: "Kelola Shift",
        subtitle: "Atur jadwal petugas dan serah terima laci kasir.",
        icon: <ArrowLeftRight className="w-6 h-6" aria-hidden="true" />,
      },
      {
        id: "employees",
        title: "Karyawan",
        subtitle: "Data karyawan resmi dan gaji dari server.",
        icon: <User className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "attendance",
        title: "Absensi",
        subtitle: "Catatan kehadiran karyawan dari server.",
        icon: <Calendar className="w-6 h-6" aria-hidden="true" />,
      },
      {
        id: "reports",
        title: "Laporan (Report)",
        subtitle: "Ringkasan omzet harian, metode bayar, dan margin.",
        icon: <BarChart3 className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "settings",
        title: "Pengaturan",
        subtitle: "Konfigurasi printer struk, pajak, dan profil cabang.",
        icon: <SlidersHorizontal className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "admin",
        title: "Panel Kontrol Admin",
        subtitle: "Edit semua cabang, akun karyawan, harga produk & log audit.",
        icon: <Crown className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "assets",
        title: "Aset",
        subtitle: "Daftar aset tetap warung dari server.",
        icon: <Package className="w-6 h-6" aria-hidden="true" />,
      },
      {
        id: "manufacturing",
        title: "Produksi",
        subtitle: "Perintah produksi dari server.",
        icon: <Factory className="w-6 h-6" aria-hidden="true" />,
      },
      {
        id: "finance/coa",
        title: "Akun COA",
        subtitle: "Bagan akun keuangan dari server.",
        icon: <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "finance/journals",
        title: "Jurnal Akuntansi",
        subtitle: "Daftar jurnal double-entry dari server.",
        icon: <ReceiptText className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "finance/profit-loss",
        title: "Laba Rugi",
        subtitle: "Laporan laba rugi per periode dari server.",
        icon: <TrendingUp className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "finance/balance-sheet",
        title: "Neraca",
        subtitle: "Laporan posisi keuangan dari server.",
        icon: <PiggyBank className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "developer/keys",
        title: "API Keys",
        subtitle: "Kunci akses mesin untuk integrasi eksternal.",
        icon: <KeyRound className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "developer/webhooks",
        title: "Webhooks",
        subtitle: "Langganan webhook keluar dari server.",
        icon: <Webhook className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
      {
        id: "subscription",
        title: "Subscription",
        subtitle: "Paket aktif workspace ini.",
        icon: <BadgeCheck className="w-6 h-6" aria-hidden="true" />,
        adminOnly: true,
      },
    ],
    [],
  );

  const visibleMenuItems = useMemo(
    () => (isAdmin ? menuItems : menuItems.filter((item) => !item.adminOnly)),
    [isAdmin, menuItems],
  );

  // Keyboard shortcut F1 for Mesin Kasir POS
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "F1") {
        e.preventDefault();
        navigate("pos");
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigate]);

  const { dateText, timeText } = formatIndonesianDateTime(now);
  const userInitials = getInitials(profile.fullName);
  const outletName = selectedOutlet?.name ?? "Warung Kopi Nusantara — Sudirman";
  const outletCode = selectedOutlet?.code ?? "WRG-JKT-001";
  const currentDrawerCash = shiftSummary.openingCash + shiftSummary.cashSales;
  const currentCashQrisOmzet =
    shiftSummary.cashSales + shiftSummary.nonCashSales;
  const totalShiftOmzet = currentCashQrisOmzet + shiftSummary.kasbonSales;

  const handleSaveCashDrawer = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Number(cashInput.replace(/[^0-9]/g, ""));
    if (!Number.isNaN(parsed) && parsed >= 0) {
      updateOpeningCash(parsed);
    }
    setCashModalOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      {/* Top Fixed Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" tone="dark" />
            <span className="hidden lg:inline text-xs text-[#64748B] border-l border-[#E2E8F0] pl-3">
              Sistem Manajemen Kasir &amp; Outlet
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            {/* Preserved Network Status Indicator */}
            <NetworkStatusIndicator network={network} />

            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
              onClick={() => navigate("onboarding/select-outlet")}
              className="hidden sm:inline-flex"
            >
              Ganti Cabang
            </Button>

            <div className="hidden md:flex items-center gap-2.5 pl-2 border-l border-[#E2E8F0]">
              <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-[#0F172A] truncate max-w-[150px]">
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
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 space-y-6">
          {/* Preserved Network Disconnection / Recovery Alerts */}
          {!network.isOnline && (
            <Alert variant="danger" title="Koneksi ke Layanan Backend Terputus">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
                <p className="text-xs sm:text-sm">
                  {network.isSimulatedOffline
                    ? "Simulasi offline aktif: koneksi ke layanan backend terputus sementara. Transaksi tidak dapat disinkronkan sampai koneksi pulih."
                    : "Tidak dapat menghubungi layanan backend WARUNG POS. Periksa koneksi internet Anda; sinkronisasi data akan tertunda hingga terhubung kembali."}
                </p>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    loading={network.state === "checking"}
                    leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                    onClick={() =>
                      network.isSimulatedOffline
                        ? network.toggleSimulatedOffline()
                        : void network.checkConnection()
                    }
                  >
                    {network.isSimulatedOffline
                      ? "Pulihkan Koneksi"
                      : "Coba Hubungkan Ulang"}
                  </Button>
                </div>
              </div>
            </Alert>
          )}

          {network.isOnline && network.recoveredNotice && (
            <Alert variant="success" title="Koneksi Backend Kembali Terhubung">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs sm:text-sm">
                  Layanan backend WARUNG POS kembali terjangkau dan siap
                  melanjutkan sinkronisasi transaksi.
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

          {/* Outlet Header & Shift Ribbon Bar */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Outlet Info & Live Status */}
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                <Store className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <span className="font-display text-base sm:text-lg font-bold text-[#0F172A] truncate">
                    {outletName}
                  </span>
                  <StatusBadge
                    tone={network.isOnline ? "success" : "danger"}
                    label={
                      network.isOnline ? "Kasir Online" : "Offline · Terputus"
                    }
                  />
                </div>
                <div className="flex items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-[#64748B] flex-wrap">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar
                      className="w-3.5 h-3.5 text-[#2563EB]"
                      aria-hidden="true"
                    />
                    <span>{dateText}</span>
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#1E3A8A] font-mono-tabular">
                    <Clock
                      className="w-3.5 h-3.5 text-[#2563EB]"
                      aria-hidden="true"
                    />
                    <span>{timeText}</span>
                  </span>
                  <span aria-hidden="true">•</span>
                </div>
              </div>
            </div>

            {/* Cashier In Charge & Quick Shift Switchers */}
            <div className="flex items-center gap-2.5 flex-wrap self-start lg:self-auto">
              <div className="bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2 rounded-xl flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-full bg-[#1E3A8A] text-white flex items-center justify-center font-display font-bold text-xs shrink-0">
                  {userInitials}
                </div>
                <div className="text-left leading-tight">
                  <p className="text-xs sm:text-sm font-bold text-[#0F172A]">
                    {profile.fullName}
                  </p>
                  <p className="text-[11px] font-medium text-[#2563EB]">
                    {profile.role} • Shift Pagi
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={() => setShiftModalOpen(true)}
              >
                Ganti Shift
              </Button>

              <button
                type="button"
                onClick={() => setLockModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
              >
                <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kunci Layar</span>
              </button>
            </div>
          </section>

          {/* Welcome Banner & Opening Cash Snapshot */}
          <section className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2.5 flex-wrap">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-bold tracking-wide uppercase ${
                    isAdmin
                      ? "bg-[#1E3A8A] text-white"
                      : "bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A]"
                  }`}
                >
                  {isAdmin && <Crown className="w-3.5 h-3.5 text-[#FDE047]" />}
                  {isAdmin
                    ? "Mode Admin (Owner) • Akses Penuh"
                    : "Mode Karyawan • Operasional"}
                </span>
                <span className="text-xs font-mono-tabular text-[#64748B]">
                  Kode Toko: {outletCode}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateProfile({
                      ...profile,
                      role: isAdmin ? "Karyawan" : "Admin (Owner)",
                    })
                  }
                  className="text-[11px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                >
                  (Uji coba ganti ke {isAdmin ? "Karyawan" : "Admin (Owner)"})
                </button>
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-[#1E3A8A] tracking-tight">
                Selamat Datang, {profile.fullName}!
              </h1>
              <p className="text-sm sm:text-base text-[#64748B]">
                {isAdmin
                  ? "Anda memiliki akses penuh untuk memantau dan mengedit seluruh cabang, laporan, stok, karyawan, dan pengaturan."
                  : "Pilih menu operasional harian untuk melayani pelanggan dan mencatat transaksi kasir."}
              </p>
            </div>

            {/* Quick Snapshot Card: Modal Awal Laci */}
            <div className="flex items-center gap-3 bg-white border border-[#E2E8F0] px-4 py-3 rounded-xl shadow-xs self-start md:self-auto">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#2563EB] shrink-0">
                <Wallet className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-[11px] text-[#64748B]">Modal Awal Laci</p>
                <p className="font-display text-base sm:text-lg font-bold text-[#0F172A] font-mono-tabular">
                  {formatRupiah(shiftSummary.openingCash)}
                </p>
              </div>
              <span className="ml-1 px-2.5 py-0.5 rounded-md bg-[#EFF6FF] border border-[#DBEAFE] text-[11px] font-semibold text-[#2563EB]">
                Tersimpan
              </span>
            </div>
          </section>

          {/* Exclusive Admin Executive Strip */}
          {isAdmin && (
            <section className="bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] rounded-2xl p-4 sm:p-5 text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center">
                    <Crown className="w-5 h-5 text-[#FDE047]" />
                  </div>
                  <div>
                    <p className="text-[11px] text-blue-100 uppercase font-semibold tracking-wider">
                      Ringkasan Pemilik (Owner)
                    </p>
                    <p className="font-display text-sm sm:text-base font-bold">
                      {outlets.length} Cabang • {staffProfiles.length} Akun Staf
                      • {products.length} Produk
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<BarChart3 className="w-4 h-4" />}
                  onClick={() => navigate("reports")}
                >
                  Laporan Keuangan
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<Crown className="w-4 h-4 text-[#1E3A8A]" />}
                  onClick={() => navigate("admin")}
                >
                  Buka Panel Kontrol Admin
                </Button>
              </div>
            </section>
          )}

          {/* Main Operational Menu Grid */}
          <section
            aria-label="Menu Operasional Kasir"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"
          >
            {visibleMenuItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "pos") navigate("pos");
                  else if (item.id === "orders") navigate("orders");
                  else if (item.id === "inventory") navigate("inventory");
                  else if (item.id === "customers") navigate("customers");
                  else if (item.id === "shift") navigate("shift");
                  else if (item.id === "employees") navigate("employees");
                  else if (item.id === "attendance") navigate("attendance");
                  else if (item.id === "assets") navigate("assets");
                  else if (item.id === "manufacturing") navigate("manufacturing");
                  else if (item.id === "finance/coa") navigate("finance/coa");
                  else if (item.id === "finance/journals") navigate("finance/journals");
                  else if (item.id === "finance/profit-loss") navigate("finance/profit-loss");
                  else if (item.id === "finance/balance-sheet") navigate("finance/balance-sheet");
                  else if (item.id === "developer/keys") navigate("developer/keys");
                  else if (item.id === "developer/webhooks") navigate("developer/webhooks");
                  else if (item.id === "subscription") navigate("subscription");
                  else if (item.id === "reports") navigate("reports");
                  else if (item.id === "settings") navigate("settings");
                  else if (item.id === "admin") navigate("admin");
                  else setActiveModule(item);
                }}
                className={`group text-left bg-white rounded-xl border p-4 shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all flex items-center gap-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
                  item.id === "admin"
                    ? "border-[#93C5FD] bg-[#F8FAFF] hover:border-[#1E3A8A]"
                    : "border-[#E2E8F0] hover:border-[#2563EB]"
                } ${item.hero ? "sm:col-span-2 lg:col-span-3" : ""}`}
              >
                <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0 group-hover:bg-[#2563EB] group-hover:text-white group-hover:border-[#2563EB] transition-colors">
                  {item.icon}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-base sm:text-lg font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors truncate">
                      {item.title}
                    </h3>
                    {item.id === "orders" && newOrdersCount > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[11px] font-mono-tabular font-bold text-[#DC2626] shrink-0">
                        {newOrdersCount} Baru
                      </span>
                    )}
                    {item.id === "inventory" && stockAlertCount > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[11px] font-mono-tabular font-bold text-[#D97706] shrink-0">
                        {stockAlertCount} Menipis
                      </span>
                    )}
                    {item.id === "customers" && activeMemberCount > 0 && (
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[11px] font-mono-tabular font-bold text-[#2563EB] shrink-0">
                        {activeMemberCount} Member
                      </span>
                    )}
                    {item.id === "shift" &&
                      shiftPresentSummary.totalCount > 0 && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[11px] font-mono-tabular font-bold text-[#16A34A] shrink-0">
                          {shiftPresentSummary.presentCount}/
                          {shiftPresentSummary.totalCount} Hadir
                        </span>
                      )}
                  </div>
                  <p className="text-xs text-[#64748B] truncate mt-0.5">
                    {item.subtitle}
                  </p>
                </div>
              </button>
            ))}
          </section>

          {/* Bottom Dashboard Deck: Operational Summary & Live Device Health */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Live Shift Status Widget (7 Cols) */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs flex flex-col justify-between space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                    <TrendingUp className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h4 className="font-display text-base sm:text-lg font-bold text-[#0F172A] leading-tight">
                      Ringkasan Shift Berjalan
                    </h4>
                    <p className="text-xs text-[#64748B]">
                      Dimulai pukul 08:00 WIB • Shift 1 Pagi
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB]">
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Real-time</span>
                </span>
              </div>

              {/* 3 Stats Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 flex flex-col">
                  <span className="text-xs text-[#64748B]">
                    Kas di Laci (Drawer)
                  </span>
                  <span className="font-display text-lg sm:text-xl font-bold text-[#1E3A8A] font-mono-tabular mt-1">
                    {formatRupiah(currentDrawerCash)}
                  </span>
                  <span className="text-xs text-[#2563EB] mt-1.5 inline-flex items-center gap-1 font-medium">
                    <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {shiftSummary.cashSales > 0
                        ? `+${formatRupiah(shiftSummary.cashSales)} tunai masuk`
                        : "Modal Awal Siap"}
                    </span>
                  </span>
                </div>

                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 flex flex-col">
                  <span className="text-xs text-[#64748B]">
                    Total Transaksi
                  </span>
                  <span className="font-display text-lg sm:text-xl font-bold text-[#0F172A] font-mono-tabular mt-1">
                    {shiftSummary.completedOrders} Struk
                  </span>
                  <span className="text-xs text-[#64748B] mt-1.5">
                    {shiftSummary.completedOrders > 0
                      ? "Shift kasir aktif berjalan"
                      : "Menunggu pembeli pertama"}
                  </span>
                </div>

                <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 flex flex-col">
                  <span className="text-xs text-[#64748B]">
                    Omzet Tunai &amp; Non-Tunai
                  </span>
                  <span className="font-display text-lg sm:text-xl font-bold text-[#0F172A] font-mono-tabular mt-1">
                    {formatRupiah(currentCashQrisOmzet)}
                  </span>
                  <span className="text-xs text-[#64748B] mt-1.5">
                    {shiftSummary.kasbonSales > 0
                      ? `Kasbon tercatat: ${formatRupiah(shiftSummary.kasbonSales)}`
                      : "Target hari ini: Rp 3,5jt"}
                  </span>
                </div>
              </div>

              {/* Micro Quick Tips / Note Bar */}
              <div className="p-3.5 rounded-xl bg-[#EFF6FF]/60 border border-[#DBEAFE] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#0F172A]">
                <span className="flex items-start sm:items-center gap-2">
                  <Info
                    className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5 sm:mt-0"
                    aria-hidden="true"
                  />
                  <span>
                    Pastikan uang kembalian pecahan Rp 2.000 &amp; Rp 5.000
                    mencukupi di laci kasir.
                  </span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setCashInput(String(shiftSummary.openingCash));
                    setCashModalOpen(true);
                  }}
                  className="text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] hover:underline shrink-0 self-end sm:self-auto cursor-pointer"
                >
                  Hitung Uang
                </button>
              </div>
            </div>

            {/* Hardware Peripheral Status & Fast Jump CTA (5 Cols) */}
            <div className="lg:col-span-5 flex flex-col justify-between gap-4">
              {/* Hardware Status Card */}
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs space-y-3.5">
                <p className="text-xs font-bold text-[#64748B] uppercase tracking-wider">
                  Status Perangkat Kasir (Hardware)
                </p>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="flex items-center gap-3 min-w-0">
                      <Printer
                        className="w-5 h-5 text-[#2563EB] shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          Printer Epson TM-T82
                        </p>
                        <p className="text-xs text-[#64748B]">
                          Kertas Struk 80mm
                        </p>
                      </div>
                    </div>
                    <StatusBadge tone="success" label="Terhubung" />
                  </div>

                  <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                    <div className="flex items-center gap-3 min-w-0">
                      <ScanBarcode
                        className="w-5 h-5 text-[#2563EB] shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#0F172A] truncate">
                          Barcode Scanner 2D
                        </p>
                        <p className="text-xs text-[#64748B]">
                          USB HID Auto-detect
                        </p>
                      </div>
                    </div>
                    <StatusBadge tone="success" label="Siap" />
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Store Announcement & Supplier Promo Banner */}
          <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="font-display text-sm font-bold text-[#0F172A]">
                  Pengumuman Toko &amp; Promo Supplier
                </p>
                <p className="text-xs sm:text-sm text-[#64748B]">
                  Program Minyak Goreng Kita 2L bonus Poin Dobel bagi member
                  terdaftar sampai akhir pekan.
                </p>
              </div>
            </div>
            <span className="text-xs text-[#64748B] whitespace-nowrap shrink-0">
              Diperbarui 10 menit lalu
            </span>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-white border-t border-[#E2E8F0] py-5 mt-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <div className="flex items-center gap-1.5">
            <ShieldCheck
              className="w-4 h-4 text-[#2563EB]"
              aria-hidden="true"
            />
            <span>
              WARUNG POS · Platform Kasir &amp; Manajemen Outlet Modern
            </span>
          </div>
          <span>© 2026 WARUNG POS. Simulasi Frontend.</span>
        </div>
      </footer>

      {/* Module Action Preview Modal */}
      <Modal
        open={activeModule !== null}
        onClose={() => setActiveModule(null)}
        title={activeModule ? activeModule.title : "Modul Operasional"}
        description={`Cabang: ${outletName} (${outletCode})`}
        footer={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setActiveModule(null)}
          >
            Tutup Pratinjau
          </Button>
        }
      >
        {activeModule && (
          <div className="space-y-3 text-sm text-[#64748B]">
            <div className="flex items-center gap-3 p-3.5 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A]">
              <div className="w-10 h-10 rounded-lg bg-white flex items-center justify-center text-[#2563EB] shrink-0">
                {activeModule.icon}
              </div>
              <div>
                <p className="font-semibold text-sm">{activeModule.title}</p>
                <p className="text-xs text-[#64748B]">
                  {activeModule.subtitle}
                </p>
              </div>
            </div>
            <p className="text-xs leading-relaxed">
              Modul ini siap dihubungkan pada implementasi operasional penuh.
              Status koneksi saat ini:{" "}
              <span className="font-semibold text-[#0F172A]">
                {network.isOnline ? "Server Terhubung" : "Offline (Tertunda)"}
              </span>
              .
            </p>
          </div>
        )}
      </Modal>

      {/* Opening Cash Drawer Modal (Hitung Uang) */}
      <Modal
        open={cashModalOpen}
        onClose={() => setCashModalOpen(false)}
        title="Hitung Uang Modal Awal Laci"
        description="Perbarui nominal modal awal laci kasir untuk shift berjalan."
      >
        <form onSubmit={handleSaveCashDrawer} className="space-y-4">
          <Input
            label="Nominal Kas Awal (Rp)"
            type="number"
            min={0}
            step={1000}
            value={cashInput}
            onChange={(e) => setCashInput(e.target.value)}
            leftIcon={<Wallet className="w-4 h-4" />}
            required
          />
          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCashModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Simpan Modal Laci
            </Button>
          </div>
        </form>
      </Modal>

      {/* Switch Shift Modal */}
      <Modal
        open={shiftModalOpen}
        onClose={() => setShiftModalOpen(false)}
        title="Ganti Shift / Operator"
        description="Serah terima shift aktif akan membawa Anda ke halaman pilih profil untuk verifikasi PIN petugas berikutnya."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShiftModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                setShiftModalOpen(false);
                navigate("onboarding/profile-setup");
              }}
            >
              Pilih Operator Shift
            </Button>
          </>
        }
      >
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-3.5 space-y-1.5 text-xs">
          <p className="text-[#64748B]">Petugas Saat Ini:</p>
          <p className="font-semibold text-[#0F172A] text-sm">
            {profile.fullName} ({profile.role})
          </p>
          <p className="text-[#64748B]">
            Saldo Kas Laci:{" "}
            <span className="font-mono-tabular font-semibold text-[#1E3A8A]">
              {formatRupiah(currentDrawerCash)}
            </span>
          </p>
        </div>
      </Modal>

      {/* Lock Screen Modal */}
      <Modal
        open={lockModalOpen}
        onClose={() => setLockModalOpen(false)}
        title="Kunci Layar Terminal Kasir?"
        description="Anda akan kembali ke layar Pilih Profil dan PIN akan diminta kembali saat masuk."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLockModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setLockModalOpen(false);
                navigate("onboarding/profile-setup");
              }}
            >
              Ya, Kunci Layar
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#64748B]">
          Mengunci layar mencegah akses tidak sah ke kas laci dan transaksi
          cabang{" "}
          <span className="font-semibold text-[#0F172A]">{outletName}</span>.
        </p>
      </Modal>

      {/* Close Shift / Z-Report Modal */}
      <Modal
        open={closeShiftModalOpen}
        onClose={() => setCloseShiftModalOpen(false)}
        title="Rekonsiliasi & Tutup Shift"
        description="Ringkasan kas laci sebelum menutup shift operasional."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCloseShiftModalOpen(false)}
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<BadgeCheck className="w-4 h-4" />}
              onClick={() => {
                setCloseShiftModalOpen(false);
                navigate("onboarding/profile-setup");
              }}
            >
              Selesaikan Shift
            </Button>
          </>
        }
      >
        <div className="space-y-2.5 text-xs bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4">
          <div className="flex justify-between">
            <span className="text-[#64748B]">Operator Shift</span>
            <span className="font-semibold text-[#0F172A]">
              {profile.fullName}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Kas Awal Laci</span>
            <span className="font-mono-tabular font-semibold text-[#1E3A8A]">
              {formatRupiah(shiftSummary.openingCash)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Kas Masuk Tunai</span>
            <span className="font-mono-tabular font-semibold text-[#0F172A]">
              {formatRupiah(shiftSummary.cashSales)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Total Kas di Laci</span>
            <span className="font-mono-tabular font-semibold text-[#1E3A8A]">
              {formatRupiah(currentDrawerCash)}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[#64748B]">Total Transaksi</span>
            <span className="font-mono-tabular font-semibold text-[#0F172A]">
              {shiftSummary.completedOrders} Struk
            </span>
          </div>
          <div className="flex justify-between pt-2 border-t border-[#E2E8F0]">
            <span className="text-[#64748B]">Omzet Tercatat</span>
            <span className="font-mono-tabular font-bold text-[#2563EB]">
              {formatRupiah(totalShiftOmzet)}
            </span>
          </div>
        </div>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Keluar dari Sesi Dashboard?"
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
          Sesi kasir aktif atas nama{" "}
          <span className="font-semibold text-[#0F172A]">
            {profile.fullName}
          </span>{" "}
          akan diakhiri dengan aman.
        </p>
      </Modal>
    </div>
  );
};

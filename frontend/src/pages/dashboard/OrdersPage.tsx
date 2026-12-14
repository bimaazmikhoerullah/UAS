import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Bell,
  BellOff,
  Bike,
  Calendar,
  Check,
  CheckCircle2,
  Cigarette,
  Clock,
  Copy,
  Droplets,
  Flame,
  Landmark,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Printer,
  QrCode,
  ReceiptText,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  User,
  Utensils,
  Wallet,
  XCircle,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { ApiError } from '@/src/lib/api';
import {
  OnlineOrder,
  OnlineOrderStatus,
  PosProductCategory,
} from '@/src/types/pos';
import { BrandLogo } from '@/src/components/auth/BrandLogo';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { StatusBadge } from '@/src/components/ui/Badge';
import { Modal } from '@/src/components/ui/Modal';
import { formatRupiah } from '@/src/utils/validation';
import { useNetworkStatus } from '@/src/hooks/useNetworkStatus';
import { NetworkStatusIndicator } from '@/src/components/dashboard/NetworkStatusIndicator';

type OrderTabFilter = 'all' | OnlineOrderStatus;
type PeriodFilter = 'all' | 'today' | 'yesterday';
type DeliveryFilter = 'all' | 'courier' | 'pickup';

function getOrderSubtotal(order: OnlineOrder): number {
  return order.items.reduce(
    (sum, item) => sum + item.quantity * item.unitPrice,
    0
  );
}

function getOrderTotal(order: OnlineOrder): number {
  return Math.max(
    0,
    getOrderSubtotal(order) + order.shippingFee - order.discountAmount
  );
}

function getCategoryVisual(category: PosProductCategory): {
  bg: string;
  text: string;
  Icon: React.ElementType;
} {
  switch (category) {
    case 'Minuman':
      return { bg: 'bg-[#EFF6FF]', text: 'text-[#2563EB]', Icon: Droplets };
    case 'Makanan':
      return { bg: 'bg-[#DBEAFE]', text: 'text-[#1E3A8A]', Icon: Utensils };
    case 'Sembako':
      return { bg: 'bg-[#EFF6FF]', text: 'text-[#1E3A8A]', Icon: ShoppingBag };
    case 'Bumbu':
      return { bg: 'bg-[#FEF3C7]', text: 'text-[#D97706]', Icon: Flame };
    case 'Rumah Tangga':
      return { bg: 'bg-[#F0FDF4]', text: 'text-[#16A34A]', Icon: Sparkles };
    case 'Rokok':
    default:
      return { bg: 'bg-[#F1F5F9]', text: 'text-[#475569]', Icon: Cigarette };
  }
}

function getStatusBadgeMeta(
  status: OnlineOrderStatus,
  deliveryMethod: OnlineOrder['deliveryMethod']
): {
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass?: string;
} {
  switch (status) {
    case 'new':
      return {
        label: 'Pesanan Baru Masuk',
        shortLabel: 'Baru Masuk',
        badgeClass: 'bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA]',
        dotClass: 'bg-[#DC2626]',
      };
    case 'preparing':
      return {
        label: 'Sedang Disiapkan',
        shortLabel: 'Disiapkan',
        badgeClass: 'bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]',
        dotClass: 'bg-[#D97706]',
      };
    case 'ready':
      return {
        label:
          deliveryMethod === 'courier'
            ? 'Siap Diantar Kurir'
            : 'Siap Diambil Pelanggan',
        shortLabel: deliveryMethod === 'courier' ? 'Siap Diantar' : 'Siap Diambil',
        badgeClass: 'bg-[#EFF6FF] text-[#2563EB] border border-[#DBEAFE]',
        dotClass: 'bg-[#2563EB]',
      };
    case 'completed':
      return {
        label: 'Pesanan Selesai',
        shortLabel: 'Selesai',
        badgeClass: 'bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]',
        dotClass: 'bg-[#16A34A]',
      };
    case 'cancelled':
      return {
        label: 'Pesanan Dibatalkan',
        shortLabel: 'Dibatalkan',
        badgeClass: 'bg-[#F8FAFC] text-[#64748B] border border-[#E2E8F0]',
        dotClass: 'bg-[#94A3B8]',
      };
  }
}

const CANCEL_PRESETS = [
  'Stok barang yang dipesan sedang kosong',
  'Lokasi pengiriman di luar radius layanan warung',
  'Pembeli membatalkan pesanan via WhatsApp',
  'Warung sedang tutup / di luar jam operasional',
];

export const OrdersPage: React.FC = () => {
  const {
    profile,
    selectedOutlet,
    onlineOrders,
    toggleOnlineOrderItemCheck,
    checkAllOnlineOrderItems,
    updateOnlineOrderStatus,
    navigate,
    resetAllDemoState,
    uiState,
    updateUiState,
    appDataReady,
  } = usePosFlow();

  const network = useNetworkStatus();

  const [activeTab, setActiveTab] = useState<OrderTabFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [periodFilter, setPeriodFilter] = useState<PeriodFilter>('all');
  const [deliveryFilter, setDeliveryFilter] = useState<DeliveryFilter>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string>(
    () => onlineOrders[0]?.id ?? ''
  );

  const [soundEnabled, setSoundEnabled] = useState(true);

  const storedOrdersUi = uiState.orders as { soundEnabled?: boolean } | undefined;
  const ordersUiHydratedRef = useRef(false);

  useEffect(() => {
    if (!appDataReady || ordersUiHydratedRef.current || !storedOrdersUi) return;
    ordersUiHydratedRef.current = true;
    if (typeof storedOrdersUi.soundEnabled === 'boolean') {
      setSoundEnabled(storedOrdersUi.soundEnabled);
    }
  }, [appDataReady, storedOrdersUi]);

  useEffect(() => {
    if (!appDataReady) return;
    updateUiState({ orders: { soundEnabled } });
  }, [appDataReady, soundEnabled, updateUiState]);

  const [feedbackBanner, setFeedbackBanner] = useState<{
    tone: 'success' | 'info' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  // Modals (no browser alert/confirm/open)
  const [printModalType, setPrintModalType] = useState<'kitchen' | 'delivery' | null>(
    null
  );
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [copiedPhone, setCopiedPhone] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState(CANCEL_PRESETS[0]);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  const outletName = selectedOutlet?.name ?? 'Warung Kopi Nusantara — Sudirman';
  const outletCode = selectedOutlet?.code ?? 'WRG-JKT-001';

  const statusCounts = useMemo(() => {
    const counts: Record<OrderTabFilter, number> = {
      all: onlineOrders.length,
      new: 0,
      preparing: 0,
      ready: 0,
      completed: 0,
      cancelled: 0,
    };
    onlineOrders.forEach((order) => {
      counts[order.status] += 1;
    });
    return counts;
  }, [onlineOrders]);

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return onlineOrders.filter((order) => {
      const tabOk = activeTab === 'all' || order.status === activeTab;
      const periodOk =
        periodFilter === 'all' || order.periodGroup === periodFilter;
      const deliveryOk =
        deliveryFilter === 'all' || order.deliveryMethod === deliveryFilter;
      const queryOk =
        !q ||
        order.orderNumber.toLowerCase().includes(q) ||
        order.customerName.toLowerCase().includes(q) ||
        order.customerPhone.toLowerCase().includes(q) ||
        order.addressShort.toLowerCase().includes(q);
      return tabOk && periodOk && deliveryOk && queryOk;
    });
  }, [onlineOrders, activeTab, periodFilter, deliveryFilter, searchQuery]);

  const selectedOrder = useMemo(() => {
    const foundInFiltered = filteredOrders.find((o) => o.id === selectedOrderId);
    if (foundInFiltered) return foundInFiltered;
    return (
      filteredOrders[0] ??
      onlineOrders.find((o) => o.id === selectedOrderId) ??
      onlineOrders[0] ??
      null
    );
  }, [filteredOrders, onlineOrders, selectedOrderId]);

  const activeQueuePendingCount = statusCounts.new + statusCounts.preparing;
  const activeCourierDeliveries = statusCounts.ready;

  const handleRefreshQueue = () => {
    setFeedbackBanner({
      tone: 'info',
      text: `Daftar pesanan cabang ${outletCode} diperbarui. ${statusCounts.new} pesanan baru menunggu konfirmasi.`,
    });
  };

  const handleStatusChange = (
    order: OnlineOrder,
    nextStatus: OnlineOrderStatus,
    reason?: string
  ) => {
    void (async () => {
      try {
        await updateOnlineOrderStatus(order.id, nextStatus, reason);
      } catch (error) {
        setFeedbackBanner({
          tone: 'danger',
          text:
            error instanceof ApiError
              ? error.message
              : 'Status pesanan gagal disimpan ke server. Silakan coba lagi.',
        });
        return;
      }

    if (nextStatus === 'preparing') {
      setFeedbackBanner({
        tone: 'info',
        text: `${order.orderNumber} (${order.customerName}) masuk tahap Sedang Disiapkan & dikemas.`,
      });
    } else if (nextStatus === 'ready') {
      setFeedbackBanner({
        tone: 'success',
        text:
          order.deliveryMethod === 'courier'
            ? `Kurir warung diberangkatkan untuk mengantar ${order.orderNumber}.`
            : `${order.orderNumber} siap diambil di meja kasir oleh ${order.customerName}.`,
      });
    } else if (nextStatus === 'completed') {
      setFeedbackBanner({
        tone: 'success',
        text: `${order.orderNumber} ditandai Selesai dan tercatat pada ringkasan shift kasir.`,
      });
    } else if (nextStatus === 'cancelled') {
      setFeedbackBanner({
        tone: 'warning',
        text: `${order.orderNumber} telah dibatalkan.`,
      });
    }
    })();
  };

  const handleToggleItemCheck = (order: OnlineOrder, itemId: string) => {
    void (async () => {
      try {
        await toggleOnlineOrderItemCheck(order.id, itemId);
      } catch (error) {
        setFeedbackBanner({
          tone: 'danger',
          text:
            error instanceof ApiError
              ? error.message
              : 'Checklist pesanan gagal disimpan ke server. Silakan coba lagi.',
        });
      }
    })();
  };

  const handleCheckAllItems = (order: OnlineOrder) => {
    void (async () => {
      try {
        await checkAllOnlineOrderItems(order.id);
      } catch (error) {
        setFeedbackBanner({
          tone: 'danger',
          text:
            error instanceof ApiError
              ? error.message
              : 'Checklist pesanan gagal disimpan ke server. Silakan coba lagi.',
        });
      }
    })();
  };

  const handleCopyPhone = (phone: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(phone);
    }
    setCopiedPhone(true);
    window.setTimeout(() => setCopiedPhone(false), 1800);
  };

  const tabItems: { key: OrderTabFilter; label: string; badgeTone?: string }[] = [
    { key: 'all', label: 'Semua Pesanan' },
    { key: 'new', label: 'Pesanan Baru', badgeTone: 'danger' },
    { key: 'preparing', label: 'Sedang Disiapkan' },
    { key: 'ready', label: 'Siap Diambil / Dikirim' },
    { key: 'completed', label: 'Selesai' },
    { key: 'cancelled', label: 'Dibatalkan' },
  ];

  const selectedSubtotal = selectedOrder ? getOrderSubtotal(selectedOrder) : 0;
  const selectedTotal = selectedOrder ? getOrderTotal(selectedOrder) : 0;
  const selectedCheckedCount = selectedOrder
    ? selectedOrder.items.filter((it) => it.checked).length
    : 0;
  const allItemsChecked = selectedOrder
    ? selectedOrder.items.length > 0 &&
      selectedCheckedCount === selectedOrder.items.length
    : false;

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
                    ? 'Simulasi offline aktif: sinkronisasi pesanan masuk tertunda sampai koneksi ke backend dipulihkan.'
                    : 'Tidak dapat menghubungi layanan backend WARUNG POS. Periksa koneksi internet Anda; pembaruan status order akan tertunda.'}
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
                  Layanan backend WARUNG POS kembali terhubung dan antrean pesanan
                  tersinkronisasi.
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

          {feedbackBanner && (
            <Alert variant={feedbackBanner.tone}>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs sm:text-sm font-medium">
                  {feedbackBanner.text}
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setFeedbackBanner(null)}
                >
                  Tutup
                </Button>
              </div>
            </Alert>
          )}

          {/* Top Bar: Page Title & Meta Controls */}
          <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB]">
                  <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                </span>
                <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1E3A8A] tracking-tight">
                  Manajemen Pesanan Online
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-[#64748B] mt-1">
                Kelola pesanan masuk dari aplikasi pelanggan, WhatsApp warung, dan
                web toko WARUNG POS secara real-time.
              </p>
            </div>

            {/* Operational Meta Controls */}
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="flex items-center gap-2.5 bg-white border border-[#E2E8F0] px-3.5 py-2 rounded-xl shadow-xs">
                <Store className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <div className="leading-tight">
                  <span className="text-[10px] font-medium text-[#64748B] block">
                    Cabang Aktif
                  </span>
                  <span className="text-xs font-bold text-[#1E3A8A]">
                    {outletName}
                  </span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSoundEnabled((prev) => !prev)}
                className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                  soundEnabled
                    ? 'bg-[#EFF6FF] border-[#DBEAFE] text-[#1E3A8A] hover:bg-[#DBEAFE]/70'
                    : 'bg-white border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC]'
                }`}
              >
                <span
                  className={`w-2 h-2 rounded-full ${
                    soundEnabled ? 'bg-[#16A34A]' : 'bg-[#94A3B8]'
                  }`}
                />
                {soundEnabled ? (
                  <Bell className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                ) : (
                  <BellOff className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                )}
                <span>Bunyi Notifikasi: {soundEnabled ? 'Aktif' : 'Mati'}</span>
              </button>

              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<RefreshCw className="w-4 h-4" />}
                onClick={handleRefreshQueue}
              >
                Muat Ulang
              </Button>
            </div>
          </section>

          {/* Status Tabs Rail */}
          <section
            aria-label="Filter Status Pesanan"
            className="w-full bg-white rounded-2xl border border-[#E2E8F0] p-1.5 shadow-xs overflow-x-auto"
          >
            <div className="flex items-center gap-1.5 min-w-max">
              {tabItems.map((tab) => {
                const isActive = activeTab === tab.key;
                const count = statusCounts[tab.key];
                return (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setActiveTab(tab.key)}
                    className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all flex items-center gap-2 cursor-pointer ${
                      isActive
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : 'text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A]'
                    }`}
                  >
                    {tab.key === 'new' && count > 0 && (
                      <span
                        className={`w-2 h-2 rounded-full ${
                          isActive ? 'bg-white' : 'bg-[#DC2626]'
                        }`}
                      />
                    )}
                    <span>{tab.label}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold font-mono-tabular ${
                        isActive
                          ? 'bg-white/20 text-white'
                          : tab.badgeTone === 'danger' && count > 0
                          ? 'bg-[#DC2626] text-white'
                          : 'bg-[#F1F5F9] text-[#475569]'
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Filter & Search Tooling Bar */}
          <section className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nomor order, nama warga, atau no HP..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-[#2563EB]"
              />
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <label className="inline-flex items-center gap-1.5 bg-white border border-[#E2E8F0] px-3 py-2 rounded-xl text-xs font-semibold text-[#0F172A]">
                <Calendar className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <select
                  aria-label="Filter Periode Pesanan"
                  value={periodFilter}
                  onChange={(e) => setPeriodFilter(e.target.value as PeriodFilter)}
                  className="bg-transparent font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
                >
                  <option value="all">Semua Hari</option>
                  <option value="today">Hari ini</option>
                  <option value="yesterday">Kemarin</option>
                </select>
              </label>

              <label className="inline-flex items-center gap-1.5 bg-white border border-[#E2E8F0] px-3 py-2 rounded-xl text-xs font-semibold text-[#0F172A]">
                <Truck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                <select
                  aria-label="Filter Metode Pengiriman"
                  value={deliveryFilter}
                  onChange={(e) =>
                    setDeliveryFilter(e.target.value as DeliveryFilter)
                  }
                  className="bg-transparent font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
                >
                  <option value="all">Semua Pengiriman</option>
                  <option value="courier">Kurir Warung (Antar)</option>
                  <option value="pickup">Ambil Sendiri</option>
                </select>
              </label>
            </div>
          </section>

          {/* Main Split-Screen Workspace */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT COLUMN: Live Order Queue (5 Cols) */}
            <div className="lg:col-span-5 flex flex-col gap-3">
              <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2">
                  <span className="font-display text-sm sm:text-base font-bold text-[#1E3A8A]">
                    Daftar Antrean
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-bold">
                    {activeQueuePendingCount} Menunggu Proses
                  </span>
                </div>
                <span className="text-xs text-[#64748B]">Diurutkan terbaru</span>
              </div>

              {filteredOrders.length === 0 ? (
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center space-y-2">
                  <ShoppingBag
                    className="w-9 h-9 text-[#94A3B8] mx-auto"
                    aria-hidden="true"
                  />
                  <p className="font-display text-sm font-bold text-[#0F172A]">
                    Tidak ada pesanan pada filter ini
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Ubah kata kunci pencarian atau pilih tab status lainnya.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredOrders.map((order) => {
                    const isSelected = selectedOrder?.id === order.id;
                    const meta = getStatusBadgeMeta(
                      order.status,
                      order.deliveryMethod
                    );
                    const total = getOrderTotal(order);

                    return (
                      <button
                        key={order.id}
                        type="button"
                        onClick={() => setSelectedOrderId(order.id)}
                        className={`w-full text-left bg-white rounded-2xl p-4 transition-all cursor-pointer relative overflow-hidden border ${
                          isSelected
                            ? 'border-[#2563EB] ring-2 ring-[#2563EB]/20 shadow-md'
                            : 'border-[#E2E8F0] hover:border-[#93C5FD] shadow-xs hover:shadow-sm'
                        }`}
                      >
                        {isSelected && (
                          <span className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#2563EB]" />
                        )}

                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div>
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="font-display text-xs sm:text-sm font-bold font-mono-tabular text-[#1E3A8A]">
                                {order.orderNumber}
                              </span>
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${meta.badgeClass}`}
                              >
                                {meta.dotClass && (
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`}
                                  />
                                )}
                                {meta.shortLabel}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#64748B] flex items-center gap-1 mt-1">
                              <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {order.relativeTimeLabel} • via {order.channel}
                              </span>
                            </p>
                          </div>

                          {isSelected && (
                            <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#DBEAFE] text-[11px] font-bold text-[#2563EB] shrink-0">
                              Terpilih
                            </span>
                          )}
                        </div>

                        <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3 my-2 flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#1E3A8A] font-bold text-xs shrink-0">
                              {order.customerInitials}
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs sm:text-sm font-bold text-[#0F172A] truncate">
                                {order.customerName}
                              </p>
                              <p className="text-xs text-[#64748B] truncate">
                                {order.addressShort}
                              </p>
                            </div>
                          </div>
                          {order.deliveryMethod === 'courier' ? (
                            <Bike
                              className="w-4 h-4 text-[#2563EB] shrink-0"
                              aria-hidden="true"
                            />
                          ) : (
                            <Store
                              className="w-4 h-4 text-[#64748B] shrink-0"
                              aria-hidden="true"
                            />
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                            <Package className="w-4 h-4" aria-hidden="true" />
                            <span>{order.items.length} Macam Barang</span>
                          </div>
                          <div className="text-right">
                            <span className="text-[11px] text-[#64748B] block leading-none">
                              Total Tagihan
                            </span>
                            <span className="font-display text-sm sm:text-base font-bold text-[#1E3A8A] font-mono-tabular">
                              {formatRupiah(total)}
                            </span>
                          </div>
                        </div>

                        <div className="mt-2.5 pt-2.5 border-t border-[#F1F5F9] flex items-center justify-between gap-2 text-[11px] font-semibold">
                          <span
                            className={`inline-flex items-center gap-1 ${
                              order.deliveryMethod === 'courier'
                                ? 'text-[#2563EB]'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {order.deliveryMethod === 'courier' ? (
                              <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Store className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {order.deliveryMethod === 'courier'
                                ? 'Kurir Warung (Antar)'
                                : 'Ambil di Toko'}
                            </span>
                          </span>

                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md ${
                              order.paymentPaid
                                ? 'bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]'
                                : 'bg-[#F8FAFC] text-[#475569] border border-[#E2E8F0]'
                            }`}
                          >
                            {order.paymentType === 'qris' ? (
                              <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : order.paymentType === 'transfer' ? (
                              <Landmark className="w-3.5 h-3.5" aria-hidden="true" />
                            ) : (
                              <Wallet className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            <span>
                              {order.paymentType === 'qris'
                                ? 'QRIS (Lunas)'
                                : order.paymentType === 'transfer'
                                ? 'Transfer (Lunas)'
                                : order.paymentPaid
                                ? 'Tunai (Lunas)'
                                : 'Tunai saat ambil (COD)'}
                            </span>
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT COLUMN: Order Detail Panel (7 Cols) */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {selectedOrder ? (
                <>
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs">
                    {/* Detail Header */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-display text-lg sm:text-xl font-bold font-mono-tabular text-[#1E3A8A]">
                            {selectedOrder.orderNumber}
                          </span>
                          {(() => {
                            const meta = getStatusBadgeMeta(
                              selectedOrder.status,
                              selectedOrder.deliveryMethod
                            );
                            return (
                              <span
                                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold ${meta.badgeClass}`}
                              >
                                {meta.dotClass && (
                                  <span
                                    className={`w-2 h-2 rounded-full ${meta.dotClass}`}
                                  />
                                )}
                                {meta.label}
                              </span>
                            );
                          })()}
                        </div>
                        <p className="text-xs sm:text-sm text-[#64748B] mt-1 flex items-center gap-1.5">
                          <Clock className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                          <span>
                            {selectedOrder.createdAtLabel} ({selectedOrder.relativeTimeLabel})
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          leftIcon={<ReceiptText className="w-4 h-4" />}
                          onClick={() => setPrintModalType('kitchen')}
                        >
                          Cetak Struk Dapur
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          leftIcon={<Truck className="w-4 h-4" />}
                          onClick={() => setPrintModalType('delivery')}
                        >
                          Nota Antar
                        </Button>
                      </div>
                    </div>

                    {/* Customer & Delivery Specs Grid */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4">
                      {/* Customer Info Card */}
                      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 flex flex-col justify-between">
                        <div>
                          <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider block mb-2.5">
                            Informasi Pemesan
                          </span>
                          <div className="flex items-center gap-3 mb-2.5">
                            <div className="w-10 h-10 rounded-full bg-[#2563EB] text-white flex items-center justify-center font-bold text-sm shrink-0">
                              {selectedOrder.customerInitials}
                            </div>
                            <div className="min-w-0">
                              <h2 className="text-sm sm:text-base font-bold text-[#0F172A] truncate">
                                {selectedOrder.customerName}
                              </h2>
                              <span className="text-xs font-semibold text-[#2563EB]">
                                {selectedOrder.customerLabel}
                              </span>
                            </div>
                          </div>
                          <p className="text-xs sm:text-sm text-[#0F172A] font-mono-tabular flex items-center gap-1.5">
                            <Phone className="w-4 h-4 text-[#64748B]" aria-hidden="true" />
                            <span>{selectedOrder.customerPhone}</span>
                          </p>
                        </div>

                        <div className="mt-3 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCopiedPhone(false);
                              setWaModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#DBEAFE] text-[#1E3A8A] text-xs font-semibold transition-colors cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                            <span>Pesan WhatsApp Pelanggan</span>
                          </button>
                        </div>
                      </div>

                      {/* Delivery & Address Card */}
                      <div className="bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-4 flex flex-col justify-between">
                        <div>
                          <div className="flex items-center justify-between gap-2 mb-2.5">
                            <span className="text-[11px] font-bold text-[#64748B] uppercase tracking-wider">
                              Tujuan Pengiriman
                            </span>
                            <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-bold">
                              {selectedOrder.deliveryMethod === 'courier'
                                ? 'Kurir Warung'
                                : 'Ambil di Toko'}
                            </span>
                          </div>
                          <p className="text-xs sm:text-sm font-bold text-[#0F172A] leading-snug flex items-start gap-1.5">
                            <MapPin
                              className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <span>{selectedOrder.addressShort}</span>
                          </p>
                          <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
                            {selectedOrder.addressDetail}
                          </p>
                        </div>

                        {selectedOrder.customerNote && (
                          <div className="mt-3 p-2.5 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A]">
                            <p className="text-xs italic">
                              “{selectedOrder.customerNote}”
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Cancelled Banner if applicable */}
                    {selectedOrder.status === 'cancelled' && (
                      <div className="mt-4">
                        <Alert variant="danger" title="Pesanan Telah Dibatalkan">
                          Alasan:{' '}
                          {selectedOrder.cancelReason ||
                            'Dibatalkan oleh operator kasir.'}
                        </Alert>
                      </div>
                    )}

                    {/* Items Checklist Section for Packing Clerk */}
                    <div className="mt-5">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-2.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-display text-sm sm:text-base font-bold text-[#0F172A]">
                            Daftar Barang Belanjaan ({selectedOrder.items.length}{' '}
                            Item)
                          </h3>
                          <span className="text-xs text-[#64748B]">
                            • Terkemas {selectedCheckedCount}/
                            {selectedOrder.items.length}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCheckAllItems(selectedOrder)}
                          className="text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] hover:underline self-start sm:self-auto cursor-pointer"
                        >
                          {allItemsChecked ? 'Batal Centang Semua' : 'Centang Semua'}
                        </button>
                      </div>

                      <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                        <table className="w-full text-left text-xs sm:text-sm">
                          <thead className="bg-[#F8FAFC] text-[#64748B] text-[11px] font-bold uppercase border-b border-[#E2E8F0]">
                            <tr>
                              <th className="p-3 w-10 text-center">Cek</th>
                              <th className="p-3">Nama Produk &amp; Lokasi Rak</th>
                              <th className="p-3 text-center">Jumlah</th>
                              <th className="p-3 text-right">Harga Satuan</th>
                              <th className="p-3 text-right">Subtotal</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F5F9] text-[#0F172A]">
                            {selectedOrder.items.map((item) => {
                              const visual = getCategoryVisual(item.category);
                              const CategoryIcon = visual.Icon;
                              return (
                                <tr
                                  key={item.id}
                                  onClick={() => handleToggleItemCheck(selectedOrder, item.id)}
                                  className={`transition-colors cursor-pointer ${
                                    item.checked
                                      ? 'bg-[#EFF6FF]/40'
                                      : 'hover:bg-[#F8FAFC]'
                                  }`}
                                >
                                  <td
                                    className="p-3 text-center"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    <input
                                      type="checkbox"
                                      aria-label={`Centang ${item.name}`}
                                      checked={item.checked}
                                      onChange={() => handleToggleItemCheck(selectedOrder, item.id)}
                                      className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                                    />
                                  </td>
                                  <td className="p-3">
                                    <div className="flex items-center gap-3">
                                      <div
                                        className={`w-9 h-9 rounded-lg ${visual.bg} ${visual.text} flex items-center justify-center shrink-0`}
                                      >
                                        <CategoryIcon
                                          className="w-4 h-4"
                                          aria-hidden="true"
                                        />
                                      </div>
                                      <div>
                                        <p
                                          className={`font-semibold leading-tight ${
                                            item.checked
                                              ? 'line-through text-[#64748B]'
                                              : 'text-[#0F172A]'
                                          }`}
                                        >
                                          {item.name}
                                        </p>
                                        <span className="text-[11px] text-[#64748B]">
                                          {item.spec} • {item.rackLocation}
                                        </span>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="p-3 text-center font-bold font-mono-tabular">
                                    {item.quantity}x
                                  </td>
                                  <td className="p-3 text-right text-[#64748B] font-mono-tabular">
                                    {formatRupiah(item.unitPrice)}
                                  </td>
                                  <td className="p-3 text-right font-bold font-mono-tabular">
                                    {formatRupiah(item.quantity * item.unitPrice)}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Financial Breakdown & Payment Status */}
                    <div className="mt-4 p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#2563EB] shrink-0">
                          {selectedOrder.paymentType === 'qris' ? (
                            <QrCode className="w-5 h-5" aria-hidden="true" />
                          ) : selectedOrder.paymentType === 'transfer' ? (
                            <Landmark className="w-5 h-5" aria-hidden="true" />
                          ) : (
                            <Wallet className="w-5 h-5" aria-hidden="true" />
                          )}
                        </div>
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs sm:text-sm font-bold text-[#0F172A]">
                              {selectedOrder.paymentLabel}
                            </span>
                            <span
                              className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                selectedOrder.paymentPaid
                                  ? 'bg-[#F0FDF4] text-[#16A34A] border border-[#BBF7D0]'
                                  : 'bg-[#FFFBEB] text-[#D97706] border border-[#FDE68A]'
                              }`}
                            >
                              {selectedOrder.paymentPaid ? 'LUNAS' : 'BAYAR COD'}
                            </span>
                            {selectedOrder.ingestionStatus && (
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1E3A8A] border border-[#DBEAFE]">
                                Antrian: {selectedOrder.ingestionStatus}
                              </span>
                            )}
                          </div>
                          <p className="text-xs text-[#64748B] font-mono-tabular mt-0.5">
                            Ref: {selectedOrder.paymentRef}
                          </p>
                        </div>
                      </div>

                      <div className="w-full md:w-64 space-y-1.5 text-xs sm:text-sm">
                        <div className="flex justify-between text-[#64748B]">
                          <span>Subtotal Barang:</span>
                          <span className="font-semibold text-[#0F172A] font-mono-tabular">
                            {formatRupiah(selectedSubtotal)}
                          </span>
                        </div>
                        <div className="flex justify-between text-[#64748B]">
                          <span>Ongkir Warung:</span>
                          <span className="font-semibold text-[#0F172A] font-mono-tabular">
                            {formatRupiah(selectedOrder.shippingFee)}
                          </span>
                        </div>
                        {selectedOrder.discountAmount > 0 && (
                          <div className="flex justify-between text-[#16A34A]">
                            <span>Diskon Tetangga:</span>
                            <span className="font-semibold font-mono-tabular">
                              -{formatRupiah(selectedOrder.discountAmount)}
                            </span>
                          </div>
                        )}
                        <div className="flex justify-between items-baseline pt-2 border-t border-[#E2E8F0] font-bold">
                          <span className="text-[#0F172A]">Total Akhir:</span>
                          <span className="font-display text-base sm:text-lg text-[#1E3A8A] font-mono-tabular">
                            {formatRupiah(selectedTotal)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Bottom Action Triggers */}
                    <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                      {selectedOrder.status !== 'completed' &&
                      selectedOrder.status !== 'cancelled' ? (
                        <button
                          type="button"
                          onClick={() => {
                            setCancelReason(CANCEL_PRESETS[0]);
                            setCancelModalOpen(true);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs sm:text-sm font-semibold transition-colors cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" aria-hidden="true" />
                          <span>Tolak / Batalkan Pesanan</span>
                        </button>
                      ) : (
                        <div className="text-xs text-[#64748B]">
                          Status akhir pesanan telah tercatat.
                        </div>
                      )}

                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:justify-end">
                        {selectedOrder.status === 'new' && (
                          <>
                            <Button
                              type="button"
                              variant="primary"
                              size="md"
                              leftIcon={<Package className="w-4 h-4" />}
                              onClick={() =>
                                handleStatusChange(selectedOrder, 'preparing')
                              }
                            >
                              Siapkan &amp; Kemas Barang
                            </Button>
                            <Button
                              type="button"
                              variant="secondary"
                              size="md"
                              leftIcon={
                                selectedOrder.deliveryMethod === 'courier' ? (
                                  <Bike className="w-4 h-4" />
                                ) : (
                                  <Store className="w-4 h-4" />
                                )
                              }
                              onClick={() =>
                                handleStatusChange(selectedOrder, 'ready')
                              }
                            >
                              {selectedOrder.deliveryMethod === 'courier'
                                ? 'Kirim Kurir Warung'
                                : 'Siap Diambil'}
                            </Button>
                          </>
                        )}

                        {selectedOrder.status === 'preparing' && (
                          <Button
                            type="button"
                            variant="primary"
                            size="md"
                            leftIcon={
                              selectedOrder.deliveryMethod === 'courier' ? (
                                <Bike className="w-4 h-4" />
                              ) : (
                                <CheckCircle2 className="w-4 h-4" />
                              )
                            }
                            onClick={() =>
                              handleStatusChange(selectedOrder, 'ready')
                            }
                          >
                            {selectedOrder.deliveryMethod === 'courier'
                              ? 'Berangkatkan Kurir Warung'
                              : 'Tandai Siap Diambil'}
                          </Button>
                        )}

                        {selectedOrder.status === 'ready' && (
                          <Button
                            type="button"
                            variant="primary"
                            size="md"
                            leftIcon={<BadgeCheck className="w-4 h-4" />}
                            onClick={() =>
                              handleStatusChange(selectedOrder, 'completed')
                            }
                          >
                            Selesaikan Pesanan
                          </Button>
                        )}

                        {(selectedOrder.status === 'completed' ||
                          selectedOrder.status === 'cancelled') && (
                          <Button
                            type="button"
                            variant="outline"
                            size="md"
                            leftIcon={<Printer className="w-4 h-4" />}
                            onClick={() => setPrintModalType('kitchen')}
                          >
                            Cetak Salinan Struk
                          </Button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Secondary Informative Helper: Delivery Driver Status Widget */}
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#2563EB] shrink-0">
                        <Bike className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-[#0F172A]">
                          Kurir Warung Tersedia: Kang Asep
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {activeCourierDeliveries > 0
                            ? `${activeCourierDeliveries} pesanan sedang dalam proses pengantaran / siap serah terima.`
                            : 'Standby di warung • Siap mengantar pesanan area RT 01 – RT 05.'}
                        </p>
                      </div>
                    </div>
                    <StatusBadge
                      tone={activeCourierDeliveries > 0 ? 'primary' : 'success'}
                      label={
                        activeCourierDeliveries > 0
                          ? 'Dalam Pengantaran'
                          : 'Siap Antar'
                      }
                    />
                  </div>
                </>
              ) : null}
            </div>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-white border-t border-[#E2E8F0] py-4 mt-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <BadgeCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>WARUNG POS · Manajemen Pesanan Online &amp; Pengantaran</span>
          </span>
          <span>© 2026 WARUNG POS. Simulasi Frontend.</span>
        </div>
      </footer>

      {/* Modal: Cetak Struk Dapur / Nota Antar */}
      <Modal
        open={printModalType !== null && selectedOrder !== null}
        onClose={() => setPrintModalType(null)}
        title={
          printModalType === 'delivery'
            ? 'Pratinjau Nota Antar Kurir'
            : 'Pratinjau Struk Packing / Dapur'
        }
        description={
          selectedOrder
            ? `${selectedOrder.orderNumber} · Cabang ${outletCode}`
            : undefined
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPrintModalType(null)}
            >
              Tutup
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Printer className="w-4 h-4" />}
              onClick={() => {
                setFeedbackBanner({
                  tone: 'success',
                  text: `${
                    printModalType === 'delivery' ? 'Nota Antar' : 'Struk Dapur'
                  } ${selectedOrder?.orderNumber ?? ''} dikirim ke antrean printer Epson TM-T82.`,
                });
                setPrintModalType(null);
              }}
            >
              Cetak ke Printer
            </Button>
          </>
        }
      >
        {selectedOrder && (
          <div className="bg-[#F8FAFC] border border-dashed border-[#CBD5E1] rounded-xl p-4 font-mono-tabular text-xs space-y-3 text-[#0F172A]">
            <div className="text-center border-b border-dashed border-[#CBD5E1] pb-2.5">
              <p className="font-bold text-sm">{outletName}</p>
              <p className="text-[#64748B]">
                {printModalType === 'delivery'
                  ? 'NOTA PENGANTARAN KURIR'
                  : 'STRUK PACKING PESANAN ONLINE'}
              </p>
              <p className="font-bold text-[#1E3A8A] mt-1">
                {selectedOrder.orderNumber}
              </p>
            </div>

            <div className="space-y-1">
              <p>
                <span className="text-[#64748B]">Pemesan:</span>{' '}
                <span className="font-semibold">{selectedOrder.customerName}</span>
              </p>
              <p>
                <span className="text-[#64748B]">Telp:</span>{' '}
                {selectedOrder.customerPhone}
              </p>
              <p>
                <span className="text-[#64748B]">Tujuan:</span>{' '}
                {selectedOrder.addressDetail}
              </p>
            </div>

            <div className="border-t border-b border-dashed border-[#CBD5E1] py-2 space-y-1.5">
              {selectedOrder.items.map((it) => (
                <div key={it.id} className="flex justify-between gap-2">
                  <span>
                    {it.quantity}x {it.name}
                  </span>
                  <span className="font-semibold">
                    {formatRupiah(it.quantity * it.unitPrice)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex justify-between text-sm font-bold text-[#1E3A8A]">
              <span>TOTAL ({selectedOrder.paymentPaid ? 'LUNAS' : 'COD'})</span>
              <span>{formatRupiah(selectedTotal)}</span>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: WhatsApp Pelanggan (Safe in-app contact preview without window.open) */}
      <Modal
        open={waModalOpen && selectedOrder !== null}
        onClose={() => setWaModalOpen(false)}
        title="Hubungi Pelanggan via WhatsApp"
        description="Salin nomor atau gunakan template konfirmasi pesanan siap antar."
        footer={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => setWaModalOpen(false)}
          >
            Selesai
          </Button>
        }
      >
        {selectedOrder && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div>
                <p className="text-xs text-[#64748B]">Nomor WhatsApp Pelanggan</p>
                <p className="text-sm font-bold text-[#0F172A] font-mono-tabular">
                  {selectedOrder.customerPhone} ({selectedOrder.customerName})
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={
                  copiedPhone ? (
                    <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )
                }
                onClick={() => handleCopyPhone(selectedOrder.customerPhone)}
              >
                {copiedPhone ? 'Tersalin' : 'Salin No'}
              </Button>
            </div>

            <div className="p-3.5 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-xs text-[#1E3A8A] space-y-1.5">
              <p className="font-bold">Template Pesan Cepat:</p>
              <p className="leading-relaxed">
                Halo {selectedOrder.customerName}, pesanan {selectedOrder.orderNumber}{' '}
                di {outletName} senilai {formatRupiah(selectedTotal)} sedang kami
                proses. Terima kasih sudah berbelanja di warung kami!
              </p>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Tolak / Batalkan Pesanan */}
      <Modal
        open={cancelModalOpen && selectedOrder !== null}
        onClose={() => setCancelModalOpen(false)}
        title="Batalkan Pesanan Online?"
        description={
          selectedOrder
            ? `Pilih alasan pembatalan untuk ${selectedOrder.orderNumber} (${selectedOrder.customerName}).`
            : undefined
        }
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCancelModalOpen(false)}
            >
              Kembali
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                if (selectedOrder) {
                  handleStatusChange(selectedOrder, 'cancelled', cancelReason);
                }
                setCancelModalOpen(false);
              }}
            >
              Ya, Batalkan Pesanan
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="space-y-2">
            {CANCEL_PRESETS.map((preset) => (
              <label
                key={preset}
                className={`flex items-center gap-2.5 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                  cancelReason === preset
                    ? 'bg-[#FEF2F2] border-[#FECACA] text-[#991B1B] font-semibold'
                    : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#F8FAFC]'
                }`}
              >
                <input
                  type="radio"
                  name="cancel-reason"
                  checked={cancelReason === preset}
                  onChange={() => setCancelReason(preset)}
                  className="text-[#DC2626] focus:ring-[#DC2626]"
                />
                <span>{preset}</span>
              </label>
            ))}
          </div>
        </div>
      </Modal>

      {/* Modal: Konfirmasi Keluar */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Keluar dari Sesi Kasir?"
        description="Anda akan kembali ke halaman Login dan seluruh simulasi kembali ke awal."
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
          akan diakhiri.
        </p>
      </Modal>
    </div>
  );
};

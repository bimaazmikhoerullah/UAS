import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Ban,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Download,
  FileSpreadsheet,
  FileText,
  Info,
  Lock,
  LogOut,
  Package,
  PiggyBank,
  Plus,
  Printer,
  QrCode,
  Receipt,
  ReceiptText,
  RefreshCw,
  RotateCcw,
  Search,
  Share2,
  ShoppingBag,
  ShoppingBasket,
  TrendingUp,
  User,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { apiFetch, ApiError, hasSession } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { BrandLogo } from '@/src/components/auth/BrandLogo';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Input } from '@/src/components/ui/Input';
import { formatRupiah } from '@/src/utils/validation';
import { useNetworkStatus } from '@/src/hooks/useNetworkStatus';
import { NetworkStatusIndicator } from '@/src/components/dashboard/NetworkStatusIndicator';

type ReportTab = 'daily' | 'shift' | 'transactions' | 'stock' | 'analytics';
type PeriodFilter = 'today' | 'yesterday' | '7days' | 'month';

interface DailyChartBar {
  dayLabel: string;
  fullDate: string;
  revenue: number;
  transactions: number;
  isWeekend?: boolean;
}

/** Respons GET /reports/stock (ReportController@stock). */
interface StockReportData {
  total_products?: number;
  total_units?: number;
  stock_value?: number;
  inventory_value?: number;
  low_stock_count?: number;
  out_of_stock_count?: number;
  restock_list?: {
    sku: string;
    name: string;
    stock: number;
    minimum_stock: number;
    status: string;
    suggested_restock: number;
  }[];
  top_stock_products?: { sku: string; name: string; stock: number }[];
}

interface ProductAnalyticsItem {
  sku: string;
  name: string;
  quantity_sold: number;
  revenue: number;
  profit: number | null;
  margin_pct: number | null;
}

/** Respons GET /reports/product-analytics (ReportController@productAnalytics). */
interface ProductAnalyticsData {
  has_cost_data?: boolean;
  total_products_sold?: number;
  top_by_revenue?: ProductAnalyticsItem[];
  top_by_quantity?: ProductAnalyticsItem[];
  lowest_selling?: ProductAnalyticsItem[];
  no_sales?: ProductAnalyticsItem[];
}

/** Respons GET /reports/inventory-analytics (ReportController@inventoryAnalytics). */
interface InventoryAnalyticsData {
  total_products?: number;
  total_units?: number;
  stock_value?: number;
  inventory_value?: number;
  low_stock_count?: number;
  out_of_stock_count?: number;
  healthy_stock_count?: number;
  stock_value_by_price_range?: Record<string, number>;
  restock_list?: {
    sku: string;
    name: string;
    stock: number;
    minimum_stock: number;
    status: string;
    suggested_restock: number;
    estimated_cost: number;
  }[];
  stock_trend?: { label: string; date: string; products_updated: number; total_stock: number }[];
}

function localDateISO(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

interface ReportTransaction {
  id: string;
  time: string;
  cashier: string;
  cashierInitials: string;
  shiftLabel: string;
  customerName: string;
  customerInitials?: string;
  customerMeta: string;
  itemCount: number;
  itemsSummary: string;
  itemsDetail: { name: string; qty: number; price: number }[];
  method: 'qris' | 'cash' | 'edc' | 'kasbon' | 'void';
  methodLabel: string;
  total: number;
  status: 'paid' | 'kasbon' | 'void';
  statusLabel: string;
  voidReason?: string;
}

interface PettyCashItem {
  id: string;
  title: string;
  time: string;
  cashier: string;
  amount: number;
}

interface ShiftHistoryLog {
  id: string;
  date: string;
  cashier: string;
  cashierInitials: string;
  workHours: string;
  openingCash: number;
  totalOmzet: number;
  drawerCash: number;
  variance: number;
  status: 'active' | 'approved' | 'variance';
  statusLabel: string;
}

const DAILY_BARS_MONTH: DailyChartBar[] = [];

const TOP_PRODUCTS: {
  rank: number;
  name: string;
  category: string;
  revenue: number;
  soldLabel: string;
}[] = [];

const INITIAL_TRANSACTIONS: ReportTransaction[] = [];

const INITIAL_PETTY_CASH: PettyCashItem[] = [];

const INITIAL_SHIFT_LOGS: ShiftHistoryLog[] = [];

const PERIOD_MULTIPLIERS: Record<
  PeriodFilter,
  { label: string; dateRange: string; factor: number; trxCount: number }
> = {
  today: { label: 'Hari Ini', dateRange: 'Hari Ini', factor: 1, trxCount: 0 },
  yesterday: { label: 'Kemarin', dateRange: 'Kemarin', factor: 1, trxCount: 0 },
  '7days': { label: '7 Hari', dateRange: '7 Hari Terakhir', factor: 1, trxCount: 0 },
  month: { label: 'Bulan Ini', dateRange: 'Bulan Ini', factor: 1, trxCount: 0 },
};

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'WP'
  );
}

export const ReportsPage: React.FC = () => {
  const {
    profile,
    selectedOutlet,
    shiftSummary,
    onlineOrders,
    navigate,
    resetAllDemoState,
    uiState,
    updateUiState,
    appDataReady,
  } = usePosFlow();
  const network = useNetworkStatus();

  const [activeTab, setActiveTab] = useState<ReportTab>('daily');
  const [period, setPeriod] = useState<PeriodFilter>('month');
  const [selectedBarIndex, setSelectedBarIndex] = useState<number>(0);
  const [dailyCashierFilter, setDailyCashierFilter] = useState<string>('all');
  const [apiSalesReport, setApiSalesReport] = useState<{
    total_revenue?: number;
    total_transactions?: number;
    gross_profit?: number;
    gross_margin?: number;
    chart?: { label: string; revenue: number; transactions: number; date: string }[];
    top_products?: { sku: string; name: string; quantity_sold: number; revenue: number }[];
    payment_methods?: { method: string; count: number; revenue: number }[];
  } | null>(null);

  // Shift tab state
  const [selectedShiftOption, setSelectedShiftOption] = useState<string>('shift1');
  const [shiftLogStatusFilter, setShiftLogStatusFilter] = useState<string>('all');
  const [pettyCashList, setPettyCashList] = useState<PettyCashItem[]>(INITIAL_PETTY_CASH);
  const [pettyModalOpen, setPettyModalOpen] = useState(false);
  const [pettyTitle, setPettyTitle] = useState('');
  const [pettyAmount, setPettyAmount] = useState('');
  const [closeShiftModalOpen, setCloseShiftModalOpen] = useState(false);
  const [shiftClosed, setShiftClosed] = useState(false);
  const [selectedShiftLog, setSelectedShiftLog] = useState<ShiftHistoryLog | null>(null);

  const storedReports = uiState.reports as
    | { pettyCashList?: PettyCashItem[]; shiftClosed?: boolean }
    | undefined;
  const reportsHydratedRef = useRef(false);

  useEffect(() => {
    if (!appDataReady || reportsHydratedRef.current || !storedReports) return;
    reportsHydratedRef.current = true;
    if (Array.isArray(storedReports.pettyCashList)) {
      setPettyCashList(storedReports.pettyCashList);
    }
    if (typeof storedReports.shiftClosed === 'boolean') {
      setShiftClosed(storedReports.shiftClosed);
    }
  }, [appDataReady, storedReports]);

  useEffect(() => {
    if (!appDataReady) return;
    updateUiState({ reports: { pettyCashList, shiftClosed } });
  }, [appDataReady, pettyCashList, shiftClosed, updateUiState]);

  // Load sales report data from backend API
  useEffect(() => {
    if (!hasSession()) return;
    const periodParam = period === 'today' ? 'day' : period === '7days' ? 'week' : 'month';
    void apiFetch<any>(`/reports/sales?period=${periodParam}`)
      .then((res) => {
        if (res && typeof res === 'object') {
          setApiSalesReport(res);
        }
      })
      .catch(() => {});
  }, [period, selectedOutlet?.id, shiftSummary.completedOrders]);

  // Tab Stok & Analitik: data dari /reports/stock, /reports/product-analytics,
  // dan /reports/inventory-analytics mengikuti filter periode yang sama.
  const [stockReport, setStockReport] = useState<StockReportData | null>(null);
  const [productAnalytics, setProductAnalytics] = useState<ProductAnalyticsData | null>(null);
  const [inventoryAnalytics, setInventoryAnalytics] = useState<InventoryAnalyticsData | null>(null);
  const [extraReportsLoading, setExtraReportsLoading] = useState(false);
  const [extraReportsError, setExtraReportsError] = useState<string | null>(null);

  const reportRange = useMemo(() => {
    const today = new Date();
    const start = new Date(today);
    if (period === 'yesterday') {
      start.setDate(today.getDate() - 1);
    } else if (period === '7days') {
      start.setDate(today.getDate() - 6);
    } else if (period === 'month') {
      start.setDate(today.getDate() - 29);
    }
    const end = period === 'yesterday' ? start : today;
    return { start: localDateISO(start), end: localDateISO(end) };
  }, [period]);

  useEffect(() => {
    if (!hasSession()) return;
    if (activeTab !== 'stock' && activeTab !== 'analytics') return;

    let cancelled = false;
    setExtraReportsLoading(true);
    setExtraReportsError(null);
    void (async () => {
      try {
        const rangeQuery = `?start_date=${reportRange.start}&end_date=${reportRange.end}`;
        if (activeTab === 'stock') {
          const res = await apiFetch<StockReportData>(`/reports/stock${rangeQuery}`);
          if (!cancelled) setStockReport(res);
        } else {
          const [productsRes, inventoryRes] = await Promise.all([
            apiFetch<ProductAnalyticsData>(`/reports/product-analytics${rangeQuery}&limit=10`),
            apiFetch<InventoryAnalyticsData>('/reports/inventory-analytics'),
          ]);
          if (!cancelled) {
            setProductAnalytics(productsRes);
            setInventoryAnalytics(inventoryRes);
          }
        }
      } catch (error) {
        if (!cancelled) {
          setExtraReportsError(
            error instanceof ApiError ? error.message : 'Gagal memuat laporan dari server.'
          );
        }
      } finally {
        if (!cancelled) setExtraReportsLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [activeTab, period, selectedOutlet?.id, reportRange]);

  // Transactions tab state
  const [trxSearch, setTrxSearch] = useState('');
  const [trxMethodFilter, setTrxMethodFilter] = useState<string>('all');
  const [trxCashierFilter, setTrxCashierFilter] = useState<string>('all');
  const [trxStatusFilter, setTrxStatusFilter] = useState<string>('all');
  const [selectedReceipt, setSelectedReceipt] = useState<ReportTransaction | null>(null);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [reconcileModalOpen, setReconcileModalOpen] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const outletName = selectedOutlet?.name ?? 'Belum ada cabang dipilih';
  const userInitials = getInitials(profile.fullName);

  // Live POS totals and backend synced report
  const livePosTotal =
    shiftSummary.cashSales + shiftSummary.nonCashSales + shiftSummary.kasbonSales;

  const totalRevenue = Math.max(livePosTotal, apiSalesReport?.total_revenue ?? 0);
  const totalTransactions = Math.max(
    shiftSummary.completedOrders,
    apiSalesReport?.total_transactions ?? 0,
    onlineOrders.length
  );
  const avgBasket = totalTransactions > 0 ? Math.round(totalRevenue / totalTransactions) : 0;
  const estNetProfit = apiSalesReport?.gross_profit ?? Math.round(totalRevenue * 0.25);

  const periodMeta = PERIOD_MULTIPLIERS[period];

  const paymentBreakdown = useMemo(() => {
    if (apiSalesReport?.payment_methods && apiSalesReport.payment_methods.length > 0) {
      let qris = 0;
      let cash = 0;
      let edc = 0;
      let kasbon = 0;
      for (const pm of apiSalesReport.payment_methods) {
        if (pm.method === 'cash') cash += pm.revenue;
        else if (pm.method === 'qris') qris += pm.revenue;
        else if (pm.method === 'edc') edc += pm.revenue;
        else kasbon += pm.revenue;
      }
      return { qris, cash, edc, kasbon };
    }
    const qris = Math.round(totalRevenue * 0.42);
    const cash = Math.round(totalRevenue * 0.34);
    const edc = Math.round(totalRevenue * 0.16);
    const kasbon = Math.max(0, totalRevenue - qris - cash - edc);
    return { qris, cash, edc, kasbon };
  }, [totalRevenue, apiSalesReport]);

  // Transform onlineOrders & API transactions into ReportTransaction[]
  const allReportTransactions = useMemo<ReportTransaction[]>(() => {
    if (onlineOrders.length > 0) {
      return onlineOrders.map((ord) => {
        const subtotal = ord.items.reduce(
          (acc, item) => acc + item.quantity * item.unitPrice,
          0
        );
        const total = Math.max(0, subtotal + ord.shippingFee - ord.discountAmount);
        const itemsSummary =
          ord.items.map((it) => `${it.name} x${it.quantity}`).join(', ') || 'Item Transaksi';
        const method =
          ord.paymentType === 'qris'
            ? 'qris'
            : ord.paymentType === 'cod'
              ? 'cash'
              : 'edc';

        return {
          id: ord.orderNumber || ord.id,
          time: ord.relativeTimeLabel || 'Hari Ini',
          cashier: profile.fullName || 'Kasir',
          cashierInitials: userInitials,
          shiftLabel: 'Shift Utama',
          customerName: ord.customerName || 'Pelanggan',
          customerInitials: ord.customerInitials || 'PL',
          customerMeta: ord.channel || 'POS',
          itemCount: ord.items.length,
          itemsSummary,
          itemsDetail: ord.items.map((it) => ({
            name: it.name,
            qty: it.quantity,
            price: it.unitPrice,
          })),
          method,
          methodLabel: ord.paymentLabel || 'Tunai',
          total,
          status: 'paid',
          statusLabel: 'Lunas',
        };
      });
    }
    return INITIAL_TRANSACTIONS;
  }, [onlineOrders, profile.fullName, userInitials]);

  const dailyRecentTransactions = useMemo(() => {
    if (dailyCashierFilter === 'all') return allReportTransactions.slice(0, 5);
    return allReportTransactions
      .filter((t) => t.cashier === dailyCashierFilter)
      .slice(0, 5);
  }, [dailyCashierFilter, allReportTransactions]);

  const filteredTransactions = useMemo(() => {
    const q = trxSearch.trim().toLowerCase();
    return allReportTransactions.filter((trx) => {
      const matchesSearch =
        !q ||
        trx.id.toLowerCase().includes(q) ||
        trx.customerName.toLowerCase().includes(q) ||
        trx.itemsSummary.toLowerCase().includes(q);
      const matchesMethod = trxMethodFilter === 'all' || trx.method === trxMethodFilter;
      const matchesCashier = trxCashierFilter === 'all' || trx.cashier === trxCashierFilter;
      const matchesStatus = trxStatusFilter === 'all' || trx.status === trxStatusFilter;
      return matchesSearch && matchesMethod && matchesCashier && matchesStatus;
    });
  }, [allReportTransactions, trxSearch, trxMethodFilter, trxCashierFilter, trxStatusFilter]);

  // Dynamic Daily Chart Bars derived from API or completed orders
  const dailyChartBars = useMemo<DailyChartBar[]>(() => {
    if (apiSalesReport?.chart && apiSalesReport.chart.length > 0) {
      return apiSalesReport.chart.map((c) => ({
        dayLabel: c.label.split(' ')[0] || c.label,
        fullDate: `${c.label} · ${c.transactions} Transaksi`,
        revenue: c.revenue,
        transactions: c.transactions,
      }));
    }

    if (totalRevenue > 0) {
      const now = new Date();
      const dayLabel = String(now.getDate());
      const fullDate = new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(now);

      return [
        {
          dayLabel,
          fullDate: `${fullDate} (Hari Ini)`,
          revenue: totalRevenue,
          transactions: totalTransactions,
        },
      ];
    }

    return DAILY_BARS_MONTH;
  }, [apiSalesReport, totalRevenue, totalTransactions]);

  const activeBar = dailyChartBars[selectedBarIndex] ?? dailyChartBars[0] ?? {
    dayLabel: '-',
    fullDate: 'Belum ada data penjualan',
    revenue: 0,
    transactions: 0,
  };

  const maxRevenue = useMemo(() => {
    const maxBar = Math.max(0, ...dailyChartBars.map((b) => b.revenue));
    return Math.max(100000, maxBar * 1.25);
  }, [dailyChartBars]);

  const topProductsList = useMemo(() => {
    if (apiSalesReport?.top_products && apiSalesReport.top_products.length > 0) {
      return apiSalesReport.top_products.slice(0, 5).map((tp, idx) => ({
        rank: idx + 1,
        name: tp.name || tp.sku,
        category: 'Produk Terlaris',
        revenue: tp.revenue,
        soldLabel: `${tp.quantity_sold} terjual`,
      }));
    }

    if (onlineOrders.length > 0) {
      const soldMap = new Map<string, { name: string; qty: number; rev: number }>();
      for (const ord of onlineOrders) {
        for (const it of ord.items) {
          const prev = soldMap.get(it.name) ?? { name: it.name, qty: 0, rev: 0 };
          prev.qty += it.quantity;
          prev.rev += it.quantity * it.unitPrice;
          soldMap.set(it.name, prev);
        }
      }
      return Array.from(soldMap.values())
        .sort((a, b) => b.rev - a.rev)
        .slice(0, 5)
        .map((p, idx) => ({
          rank: idx + 1,
          name: p.name,
          category: 'Produk Terlaris',
          revenue: p.rev,
          soldLabel: `${p.qty} terjual`,
        }));
    }

    return TOP_PRODUCTS;
  }, [apiSalesReport, onlineOrders]);

  const totalPettyCash = useMemo(
    () => pettyCashList.reduce((acc, item) => acc + item.amount, 0),
    [pettyCashList]
  );

  const shiftOpeningCash = shiftSummary.openingCash;
  const shiftCashSales = shiftSummary.cashSales;
  const shiftNonCashSales = shiftSummary.nonCashSales;
  const shiftDrawerEstimate = Math.max(0, shiftOpeningCash + shiftCashSales - totalPettyCash);

  const filteredShiftLogs = useMemo(() => {
    if (shiftLogStatusFilter === 'all') return INITIAL_SHIFT_LOGS;
    return INITIAL_SHIFT_LOGS.filter((log) => log.status === shiftLogStatusFilter);
  }, [shiftLogStatusFilter]);

  const handleExportCsv = () => {
    const headers = ['No Struk', 'Waktu', 'Kasir', 'Pelanggan', 'Metode', 'Total', 'Status'];
    const rows = filteredTransactions.map((t) => [
      t.id,
      t.time,
      t.cashier,
      t.customerName,
      t.methodLabel,
      String(t.total),
      t.statusLabel,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.map((v) => `"${v}"`).join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `laporan-warungpos-${activeTab}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('File CSV laporan berhasil diunduh.');
  };

  const handleAddPettyCash = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(pettyAmount.replace(/[^0-9]/g, ''));
    if (!pettyTitle.trim() || Number.isNaN(numericAmount) || numericAmount <= 0) return;

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')}`;

    const newItem: PettyCashItem = {
      id: `pc-${Date.now()}`,
      title: pettyTitle.trim(),
      time: timeStr,
      cashier: profile.fullName.split(' ')[0] || 'Kasir',
      amount: numericAmount,
    };
    setPettyCashList((prev) => [newItem, ...prev]);
    setPettyTitle('');
    setPettyAmount('');
    setPettyModalOpen(false);
    showToast(`Beban laci "${newItem.title}" (${formatRupiah(numericAmount)}) tercatat.`);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Sticky Top Header matching Dashboard */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </button>
            <div className="h-5 w-px bg-[#E2E8F0] hidden sm:block" />
            <BrandLogo size="sm" tone="dark" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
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

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#E2E8F0]">
              <div className="w-8 h-8 rounded-full bg-[#1E3A8A] text-white text-xs font-bold flex items-center justify-center">
                {userInitials}
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-[#0F172A]">{profile.fullName}</p>
                <p className="text-[11px] text-[#64748B]">{profile.role}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={resetAllDemoState}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium border border-white/10">
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Dynamic Header Section per Tab */}
        {activeTab === 'daily' && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-[#DBEAFE] text-[#1E3A8A] text-[11px] font-bold uppercase tracking-wide">
                  Konsolidasi Finansial
                </span>
                <span className="text-[#CBD5E1] text-xs">•</span>
                <span className="text-xs font-semibold text-[#0284C7] inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#0284C7] animate-pulse" />
                  Sinkronisasi Realtime
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Laporan Penjualan &amp; Keuangan
              </h1>
              <p className="text-sm text-[#64748B] mt-0.5">
                Pantau performa penjualan, rincian pembayaran, dan tren produk terlaris {outletName}.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center bg-white border border-[#E2E8F0] rounded-xl p-1 gap-1 shadow-xs">
                {(['today', 'yesterday', '7days', 'month'] as PeriodFilter[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setPeriod(p)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      period === p
                        ? 'bg-[#1E40AF] text-white shadow-xs'
                        : 'text-[#64748B] hover:text-[#1E3A8A] hover:bg-[#F1F5F9]'
                    }`}
                  >
                    {PERIOD_MULTIPLIERS[p].label}
                  </button>
                ))}
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#0F172A] shadow-xs">
                <Calendar className="w-4 h-4 text-[#0284C7]" />
                <span>{periodMeta.dateRange}</span>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<FileSpreadsheet className="w-4 h-4 text-[#0284C7]" />}
                onClick={handleExportCsv}
              >
                Excel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<FileText className="w-4 h-4" />}
                onClick={() => showToast('Menyiapkan dokumen PDF Laporan Keuangan...')}
              >
                Unduh PDF
              </Button>
            </div>
          </div>
        )}

        {activeTab === 'shift' && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-[#DBEAFE] text-[#1E3A8A] text-[11px] font-bold uppercase tracking-wide">
                  Operasional Kasir
                </span>
                <span className="text-[#CBD5E1] text-xs">•</span>
                <span className="text-xs font-semibold text-[#0284C7] inline-flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#0284C7] animate-pulse" />
                  {shiftClosed ? 'Shift Ditutup' : 'Shift Berlangsung'}
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Laporan Shift Kasir
              </h1>
              <p className="text-sm text-[#64748B] mt-0.5">
                Kelola arus kas laci, rekonsiliasi transaksi kasir per periode tugas, dan riwayat serah terima fisik.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#0F172A] shadow-xs">
                <UserCheck className="w-4 h-4 text-[#0284C7]" />
                <select
                  value={selectedShiftOption}
                  onChange={(e) => setSelectedShiftOption(e.target.value)}
                  className="bg-transparent focus:outline-none cursor-pointer font-semibold text-[#0F172A]"
                >
                  <option value="shift1">Shift 1 - Pagi (07:00 - 15:00)</option>
                  <option value="shift2">Shift 2 - Sore (15:00 - 22:00)</option>
                  <option value="all">Semua Shift Hari Ini</option>
                </select>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#0F172A] shadow-xs">
                <Calendar className="w-4 h-4 text-[#0284C7]" />
                <span>17 Okt 2025</span>
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<Printer className="w-4 h-4 text-[#0284C7]" />}
                onClick={() => showToast('Mencetak rekap shift kasir ke printer thermal...')}
              >
                Cetak Rekap
              </Button>
              <Button
                type="button"
                variant="danger"
                size="sm"
                leftIcon={<Lock className="w-4 h-4" />}
                onClick={() => setCloseShiftModalOpen(true)}
                disabled={shiftClosed}
              >
                {shiftClosed ? 'Shift Ditutup' : 'Tutup Shift Kasir'}
              </Button>
            </div>
          </div>
        )}

        {activeTab === 'transactions' && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-full bg-[#DBEAFE] text-[#1E3A8A] text-[11px] font-bold uppercase tracking-wide">
                  Operasional Kasir
                </span>
                <span className="text-[#CBD5E1] text-xs">•</span>
                <span className="text-xs font-semibold text-[#0284C7]">
                  Seluruh Riwayat Transaksi
                </span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
                Laporan Transaksi Kasir
              </h1>
              <p className="text-sm text-[#64748B] mt-0.5">
                Pantau seluruh riwayat struk penjualan, status pembayaran, rincian kasir, dan audit transaksi toko secara real-time.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-semibold text-[#0F172A] shadow-xs">
                <Calendar className="w-4 h-4 text-[#0284C7]" />
                <span>17 Okt 2025</span>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<FileSpreadsheet className="w-4 h-4 text-[#0284C7]" />}
                onClick={handleExportCsv}
              >
                Ekspor Excel / CSV
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => showToast('Menyiapkan cetakan Laporan Transaksi Kasir...')}
              >
                Cetak Laporan
              </Button>
            </div>
          </div>
        )}

        {activeTab === 'stock' && (
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Laporan Stok &amp; Restock
            </h1>
            <p className="text-sm text-[#64748B] mt-0.5">
              Nilai persediaan dan daftar produk yang perlu di-restock untuk {outletName}, mengikuti
              filter periode di tab Laporan Harian.
            </p>
          </div>
        )}

        {activeTab === 'analytics' && (
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Analitik Produk &amp; Inventori
            </h1>
            <p className="text-sm text-[#64748B] mt-0.5">
              Produk terlaris, margin, dan sebaran nilai stok {outletName} berdasarkan data server.
            </p>
          </div>
        )}

        {/* Sub-Navigation Tab Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-1.5 bg-[#EFF6FF] rounded-xl border border-[#DBEAFE]">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('daily')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'daily'
                  ? 'bg-white text-[#1E3A8A] shadow-xs border border-[#DBEAFE]'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white/60'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Laporan Harian</span>
              {activeTab === 'daily' && (
                <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('shift')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'shift'
                  ? 'bg-white text-[#1E3A8A] shadow-xs border border-[#DBEAFE]'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white/60'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Laporan Shift</span>
              <span className="px-2 py-0.5 rounded-full bg-[#DBEAFE] text-[#1E3A8A] text-[11px] font-bold">
                {shiftClosed ? 'Selesai' : 'Shift Pagi Aktif'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('transactions')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'transactions'
                  ? 'bg-white text-[#1E3A8A] shadow-xs border border-[#DBEAFE]'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white/60'
              }`}
            >
              <ReceiptText className="w-4 h-4" />
              <span>Laporan Transaksi</span>
              <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-[11px] font-bold">
                {42 + shiftSummary.completedOrders} Transaksi
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('stock')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'stock'
                  ? 'bg-white text-[#1E3A8A] shadow-xs border border-[#DBEAFE]'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white/60'
              }`}
            >
              <Package className="w-4 h-4" />
              <span>Stok &amp; Restock</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('analytics')}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'analytics'
                  ? 'bg-white text-[#1E3A8A] shadow-xs border border-[#DBEAFE]'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white/60'
              }`}
            >
              <TrendingUp className="w-4 h-4" />
              <span>Analitik Produk</span>
            </button>
          </div>

          <div className="hidden xl:flex items-center gap-2 px-3 text-xs text-[#64748B]">
            <Info className="w-4 h-4 text-[#0284C7] shrink-0" />
            <span>
              {activeTab === 'daily'
                ? 'Ringkasan performa omzet harian & tren produk'
                : activeTab === 'shift'
                ? 'Sinkronisasi otomatis saldo kas fisik dan serah terima kasir'
                : activeTab === 'stock'
                ? 'Nilai persediaan dan daftar restock dari backend'
                : activeTab === 'analytics'
                ? 'Produk terlaris, margin, dan sebaran nilai stok dari backend'
                : 'Data tersinkronisasi otomatis setiap ada pembayaran POS'}
            </span>
          </div>
        </div>

        {/* ================================================================= */}
        {/* TAB 1: LAPORAN HARIAN (PENJUALAN & KEUANGAN)                       */}
        {/* ================================================================= */}
        {activeTab === 'daily' && (
          <div className="space-y-6">
            {/* 4 KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Total Pendapatan
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#1E3A8A] font-mono-tabular mt-1">
                      {formatRupiah(totalRevenue)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-xs font-bold">
                    <TrendingUp className="w-3.5 h-3.5" /> +12.5%
                  </span>
                  <span className="text-xs text-[#64748B]">vs periode lalu</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Total Transaksi Kasir
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                      {totalTransactions}{' '}
                      <span className="text-sm font-semibold text-[#64748B]">Trx</span>
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center shrink-0">
                    <ReceiptText className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-xs font-bold">
                    <TrendingUp className="w-3.5 h-3.5" /> +8.2%
                  </span>
                  <span className="text-xs text-[#64748B]">rata-rata 25 trx/hari</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Rata-rata Belanja
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                      {formatRupiah(avgBasket)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                    <ShoppingBasket className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-xs font-bold">
                    <ArrowUpRight className="w-3.5 h-3.5" /> +4.1%
                  </span>
                  <span className="text-xs text-[#64748B]">3.8 item/pembeli</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Estimasi Laba Bersih
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#1E3A8A] font-mono-tabular mt-1">
                      {formatRupiah(estNetProfit)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center shrink-0">
                    <PiggyBank className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <span className="px-2 py-0.5 rounded-full bg-[#1E3A8A] text-white text-xs font-bold">
                    Margin 28.3%
                  </span>
                  <span className="text-xs text-[#64748B]">sesuai target warung</span>
                </div>
              </div>
            </div>

            {/* Middle Grid: Daily Sales Trend + Payment Methods */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Daily Sales Trend Chart */}
              <div className="lg:col-span-7 xl:col-span-8 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Tren Penjualan Harian
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Periode {periodMeta.dateRange} • Klik batang untuk detail harian
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-4 bg-[#F8FAFC] border border-[#E2E8F0] px-3 py-1.5 rounded-xl text-xs">
                      <span className="inline-flex items-center gap-1.5 text-[#0F172A] font-medium">
                        <span className="w-3 h-3 rounded-xs bg-[#1E40AF]" />
                        Omzet Harian
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-[#64748B]">
                        <span className="w-3 h-1 rounded-full bg-[#38BDF8]" />
                        Rata-rata Target
                      </span>
                    </div>
                  </div>

                  {/* Interactive Tooltip Banner */}
                  <div className="flex items-center justify-between bg-[#0F172A] text-white px-4 py-2.5 rounded-xl mb-4">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#38BDF8]" />
                      <span className="text-xs font-bold text-[#38BDF8]">
                        {activeBar.fullDate}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="font-mono-tabular font-bold text-sm">
                        {formatRupiah(activeBar.revenue)}
                      </span>
                      <span className="text-[#94A3B8]">
                        {activeBar.transactions} Transaksi Sukses
                      </span>
                    </div>
                  </div>

                  {/* Interactive Bar Chart */}
                  <div className="w-full h-56 flex items-end gap-1.5 sm:gap-2 pt-4 pb-2 px-1 border-b border-[#E2E8F0] relative">
                    {/* Target Line */}
                    <div
                      className="absolute left-0 right-0 border-t-2 border-dashed border-[#38BDF8]/70 pointer-events-none"
                      style={{ bottom: '58%' }}
                    />
                    {dailyChartBars.map((bar, idx) => {
                      const heightPct = Math.max(
                        12,
                        Math.min(100, Math.round((bar.revenue / maxRevenue) * 100))
                      );
                      const isSelected = idx === selectedBarIndex;
                      return (
                        <button
                          key={bar.dayLabel}
                          type="button"
                          onClick={() => setSelectedBarIndex(idx)}
                          onMouseEnter={() => setSelectedBarIndex(idx)}
                          className="flex-1 h-full flex flex-col justify-end items-center group cursor-pointer focus:outline-none"
                          title={`${bar.fullDate}: ${formatRupiah(bar.revenue)}`}
                        >
                          <div
                            className={`w-full max-w-[26px] rounded-t-md transition-all ${
                              isSelected
                                ? 'bg-gradient-to-b from-[#1E3A8A] to-[#38BDF8] ring-2 ring-[#2563EB]/40'
                                : bar.isWeekend
                                ? 'bg-gradient-to-b from-[#1E40AF] to-[#60A5FA]'
                                : 'bg-gradient-to-b from-[#2563EB]/80 to-[#93C5FD]/80 group-hover:from-[#1E40AF] group-hover:to-[#60A5FA]'
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#64748B] mt-2 px-1 font-mono-tabular">
                    <span>01</span>
                    <span>05</span>
                    <span>09</span>
                    <span>13</span>
                    <span className="font-bold text-[#1E3A8A]">15 Okt</span>
                    <span>17 (Kini)</span>
                  </div>
                </div>

                {/* Peak Hours Insight */}
                <div className="mt-5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4" />
                    </div>
                    <p className="text-xs text-[#64748B]">
                      <strong className="text-[#0F172A]">Jam Ramai Belanja:</strong> 11:00 - 13:00
                      (Makan Siang) &amp; 18:30 - 20:30 (Pulang Kerja)
                    </p>
                  </div>
                  <span className="text-xs font-semibold text-[#0284C7] shrink-0">
                    Trafik Tertinggi: Sabtu &amp; Minggu
                  </span>
                </div>
              </div>

              {/* Right: Payment Methods Donut */}
              <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h2 className="font-display text-lg font-bold text-[#0F172A]">
                      Metode Pembayaran
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F1F5F9] text-[#64748B] text-[11px] font-semibold">
                      {periodMeta.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] mb-4">
                    Perbandingan distribusi kanal pembayaran POS
                  </p>

                  {/* SVG Donut */}
                  <div className="flex items-center justify-center py-2 relative">
                    <svg className="w-40 h-40 -rotate-90" viewBox="0 0 140 140">
                      <circle cx="70" cy="70" fill="none" r="54" stroke="#EFF6FF" strokeWidth="16" />
                      <circle
                        cx="70"
                        cy="70"
                        fill="none"
                        r="54"
                        stroke="#1E3A8A"
                        strokeDasharray="142.5 339.3"
                        strokeDashoffset="0"
                        strokeLinecap="round"
                        strokeWidth="16"
                      />
                      <circle
                        cx="70"
                        cy="70"
                        fill="none"
                        r="54"
                        stroke="#0284C7"
                        strokeDasharray="115.35 339.3"
                        strokeDashoffset="-146"
                        strokeLinecap="round"
                        strokeWidth="16"
                      />
                      <circle
                        cx="70"
                        cy="70"
                        fill="none"
                        r="54"
                        stroke="#38BDF8"
                        strokeDasharray="54.28 339.3"
                        strokeDashoffset="-264"
                        strokeLinecap="round"
                        strokeWidth="16"
                      />
                      <circle
                        cx="70"
                        cy="70"
                        fill="none"
                        r="54"
                        stroke="#94A3B8"
                        strokeDasharray="27.14 339.3"
                        strokeDashoffset="-320"
                        strokeLinecap="round"
                        strokeWidth="16"
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                      <span className="text-[11px] text-[#64748B]">Total Masuk</span>
                      <span className="font-display text-base font-extrabold text-[#0F172A] font-mono-tabular">
                        Rp {(totalRevenue / 1000000).toFixed(2)}M
                      </span>
                      <span className="text-[11px] font-semibold text-[#0284C7]">100% Tercatat</span>
                    </div>
                  </div>

                  {/* Breakdown List */}
                  <div className="space-y-2 mt-4">
                    {[
                      {
                        label: 'QRIS Dinamis',
                        sub: 'Otomatis Terverifikasi',
                        amount: paymentBreakdown.qris,
                        pct: '42%',
                        dot: 'bg-[#1E3A8A]',
                        pctColor: 'text-[#1E3A8A]',
                      },
                      {
                        label: 'Tunai (Cash)',
                        sub: 'Laci Kasir Fisik',
                        amount: paymentBreakdown.cash,
                        pct: '34%',
                        dot: 'bg-[#0284C7]',
                        pctColor: 'text-[#0284C7]',
                      },
                      {
                        label: 'Kartu Debit / EDC',
                        sub: 'Settlement H+1',
                        amount: paymentBreakdown.edc,
                        pct: '16%',
                        dot: 'bg-[#38BDF8]',
                        pctColor: 'text-[#64748B]',
                      },
                      {
                        label: 'Kasbon (Buku Hutang)',
                        sub: 'Jatuh Tempo 7 Hari',
                        amount: paymentBreakdown.kasbon,
                        pct: '8%',
                        dot: 'bg-[#94A3B8]',
                        pctColor: 'text-[#DC2626]',
                      },
                    ].map((row) => (
                      <div
                        key={row.label}
                        className="flex items-center justify-between p-2 rounded-lg hover:bg-[#F8FAFC] transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={`w-3 h-3 rounded-full shrink-0 ${row.dot}`} />
                          <div>
                            <p className="text-xs font-bold text-[#0F172A]">{row.label}</p>
                            <p className="text-[11px] text-[#64748B]">{row.sub}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-[#0F172A] font-mono-tabular">
                            {formatRupiah(row.amount)}
                          </p>
                          <p className={`text-[11px] font-semibold ${row.pctColor}`}>{row.pct}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setReconcileModalOpen(true)}
                  className="mt-4 w-full py-2.5 px-3 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                >
                  <span>Lihat Riwayat Rekonsiliasi EDC &amp; QRIS</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Bottom Row: Top 5 Products + Recent Cashier Activity */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Top 5 Products */}
              <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h2 className="font-display text-lg font-bold text-[#0F172A]">
                      Top 5 Produk Terlaris
                    </h2>
                    <button
                      type="button"
                      onClick={() => navigate('inventory')}
                      className="text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
                    >
                      Semua Produk
                    </button>
                  </div>
                  <p className="text-xs text-[#64748B] mb-4">
                    Daftar item dengan perputaran stok tertinggi
                  </p>

                  <div className="space-y-2.5">
                    {topProductsList.length > 0 ? (
                      topProductsList.map((item) => (
                        <div
                          key={item.rank}
                          className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]/70 hover:border-[#DBEAFE] transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center shrink-0 ${
                                item.rank === 1
                                  ? 'bg-[#1E3A8A] text-white'
                                  : 'bg-[#E2E8F0] text-[#0F172A]'
                              }`}
                            >
                              {item.rank}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#0F172A] truncate">{item.name}</p>
                              <p className="text-[11px] text-[#64748B]">{item.category}</p>
                            </div>
                          </div>
                          <div className="text-right shrink-0 pl-2">
                            <p className="text-xs font-bold text-[#0F172A] font-mono-tabular">
                              {formatRupiah(item.revenue)}
                            </p>
                            <p className="text-[11px] font-semibold text-[#0284C7]">
                              {item.soldLabel}
                            </p>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-xs text-[#64748B] text-center py-4">
                        Belum ada data produk terjual
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 p-3 rounded-xl bg-[#E0F2FE]/60 border border-[#BAE6FD] flex items-center gap-2 text-xs text-[#0369A1]">
                  <Package className="w-4 h-4 shrink-0" />
                  <span>Stok Beras &amp; Minyak Bimoli tersisa aman untuk 5 hari ke depan.</span>
                </div>
              </div>

              {/* Recent Cashier Activity */}
              <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Aktivitas Transaksi Kasir
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Arus transaksi langsung pada shift aktif
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#64748B]">Filter Kasir:</span>
                      <select
                        value={dailyCashierFilter}
                        onChange={(e) => setDailyCashierFilter(e.target.value)}
                        className="bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] px-2.5 py-1.5 rounded-lg focus:outline-none cursor-pointer"
                      >
                        <option value="all">Semua Kasir</option>
                        <option value="Budi Santoso">Budi Santoso</option>
                        <option value="Siti Aminah">Siti Aminah</option>
                        <option value="Ahmad Fauzi">Ahmad Fauzi</option>
                      </select>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider">
                          <th className="py-2.5 px-3 rounded-l-lg">ID Transaksi</th>
                          <th className="py-2.5 px-3">Waktu</th>
                          <th className="py-2.5 px-3">Kasir</th>
                          <th className="py-2.5 px-3">Metode</th>
                          <th className="py-2.5 px-3 text-right">Total</th>
                          <th className="py-2.5 px-3 rounded-r-lg text-center">Status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9] text-xs">
                        {dailyRecentTransactions.map((trx) => (
                          <tr
                            key={trx.id}
                            onClick={() => setSelectedReceipt(trx)}
                            className="hover:bg-[#F8FAFC] transition-colors cursor-pointer"
                          >
                            <td className="py-3 px-3 font-bold text-[#1E3A8A] font-mono-tabular">
                              {trx.id}
                            </td>
                            <td className="py-3 px-3 text-[#64748B]">{trx.time}</td>
                            <td className="py-3 px-3">
                              <div className="flex items-center gap-1.5">
                                <span className="w-5 h-5 rounded-full bg-[#DBEAFE] text-[#1E3A8A] text-[10px] font-bold flex items-center justify-center">
                                  {trx.cashierInitials}
                                </span>
                                <span className="font-semibold text-[#0F172A]">{trx.cashier}</span>
                              </div>
                            </td>
                            <td className="py-3 px-3">
                              <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] text-[11px] font-semibold">
                                {trx.methodLabel}
                              </span>
                            </td>
                            <td className="py-3 px-3 font-bold text-[#0F172A] text-right font-mono-tabular">
                              {formatRupiah(trx.total)}
                            </td>
                            <td className="py-3 px-3 text-center">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  trx.status === 'paid'
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : trx.status === 'kasbon'
                                    ? 'bg-[#FEF3C7] text-[#B45309]'
                                    : 'bg-[#FEE2E2] text-[#B91C1C]'
                                }`}
                              >
                                {trx.statusLabel}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 mt-2 border-t border-[#F1F5F9]">
                  <span className="text-xs text-[#64748B]">
                    Menampilkan {dailyRecentTransactions.length} dari {totalTransactions} transaksi
                  </span>
                  <button
                    type="button"
                    onClick={() => setActiveTab('transactions')}
                    className="text-xs font-bold text-[#2563EB] hover:underline inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Lihat Semua Transaksi</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 2: LAPORAN SHIFT KASIR                                         */}
        {/* ================================================================= */}
        {activeTab === 'shift' && (
          <div className="space-y-6">
            {/* Active Shift Banner */}
            <div className="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#1E3A8A] text-white flex items-center justify-center shrink-0">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-bold text-[#0F172A]">
                      {shiftClosed ? 'Shift Pagi Telah Ditutup' : 'Shift Pagi Sedang Berjalan'}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#DBEAFE] text-[#1E3A8A] text-[11px] font-bold font-mono-tabular">
                      #SFT-20251017-01
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Kasir Bertugas: <strong className="text-[#0F172A]">{profile.fullName}</strong> •
                    Masuk Pukul <strong>06:58 WIB</strong> (Durasi: 7 jam 32 mnt)
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-xs font-semibold">
                  <span className="w-2 h-2 rounded-full bg-[#0284C7] animate-pulse" />
                  Sinkron Realtime
                </span>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
                  onClick={() => showToast('Saldo laci kasir berhasil disinkronkan.')}
                >
                  Refresh Laci
                </Button>
              </div>
            </div>

            {/* 4 Shift KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Kas Awal Modal Laci
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                      {formatRupiah(shiftOpeningCash)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <Package className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-xs font-bold">
                    Terkunci
                  </span>
                  <span className="text-xs text-[#64748B]">Modal koin &amp; kembalian</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Penjualan Tunai
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#1E3A8A] font-mono-tabular mt-1">
                      {formatRupiah(shiftCashSales)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center">
                    <Wallet className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-xs font-bold">
                    18 Struk
                  </span>
                  <span className="text-xs text-[#64748B]">Masuk langsung ke laci</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Total Non-Tunai (Digital)
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#0284C7] font-mono-tabular mt-1">
                      {formatRupiah(shiftNonCashSales)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
                    <QrCode className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-xs font-bold">
                    24 Transaksi
                  </span>
                  <span className="text-xs text-[#64748B]">QRIS &amp; EDC Settlement</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Estimasi Fisik Kas Laci
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#1E3A8A] font-mono-tabular mt-1">
                      {formatRupiah(shiftDrawerEstimate)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center">
                    <Receipt className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center gap-2 mt-4">
                  <span className="px-2 py-0.5 rounded-full bg-[#1E3A8A] text-white text-xs font-bold">
                    Siap Serah Terima
                  </span>
                  <span className="text-xs text-[#64748B]">Modal + Tunai - Beban</span>
                </div>
              </div>
            </div>

            {/* Two-Column Shift Detail: Payment Breakdown + Petty Cash */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left: Payment Breakdown */}
              <div className="lg:col-span-7 xl:col-span-8 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Rincian Metode Pembayaran Shift
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Perolehan omzet shift berjalan:{' '}
                        <strong className="text-[#1E3A8A]">
                          {formatRupiah(shiftCashSales + shiftNonCashSales + 150000)}
                        </strong>{' '}
                        ({42 + shiftSummary.completedOrders} transaksi)
                      </p>
                    </div>
                    <span className="px-3 py-1 rounded-xl bg-[#E0F2FE] text-[#0369A1] text-xs font-semibold">
                      Tingkat Rekonsiliasi: 100% Cocok
                    </span>
                  </div>

                  {/* Segmented Bar */}
                  <div className="w-full h-3 rounded-full bg-[#EFF6FF] overflow-hidden flex mb-5">
                    <div className="h-full bg-[#1E3A8A]" style={{ width: '39.25%' }} />
                    <div className="h-full bg-[#0284C7]" style={{ width: '38.16%' }} />
                    <div className="h-full bg-[#38BDF8]" style={{ width: '20.25%' }} />
                    <div className="h-full bg-[#94A3B8]" style={{ width: '2.34%' }} />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {[
                      {
                        label: 'QRIS Dinamis',
                        sub: '17 Transaksi Langsung',
                        amount: 2520000,
                        pct: '39.2%',
                        dot: 'bg-[#1E3A8A]',
                      },
                      {
                        label: 'Uang Tunai (Cash)',
                        sub: '18 Struk Pembayaran',
                        amount: shiftCashSales,
                        pct: '38.2%',
                        dot: 'bg-[#0284C7]',
                      },
                      {
                        label: 'Debit EDC BCA/Mandiri',
                        sub: '7 Transaksi Gesek',
                        amount: 1300000,
                        pct: '20.2%',
                        dot: 'bg-[#38BDF8]',
                      },
                      {
                        label: 'Pelunasan Kasbon',
                        sub: '2 Pelanggan Lunas',
                        amount: 150000,
                        pct: '2.4%',
                        dot: 'bg-[#94A3B8]',
                      },
                    ].map((m) => (
                      <div
                        key={m.label}
                        className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className={`w-3.5 h-3.5 rounded-full shrink-0 ${m.dot}`} />
                          <div>
                            <p className="text-xs font-bold text-[#0F172A]">{m.label}</p>
                            <p className="text-[11px] text-[#64748B]">{m.sub}</p>
                          </div>
                        </div>
                        <div className="text-right">
                          <p className="text-xs font-bold text-[#0F172A] font-mono-tabular">
                            {formatRupiah(m.amount)}
                          </p>
                          <p className="text-[11px] font-semibold text-[#0284C7]">{m.pct}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-5 p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs text-[#0F172A]">
                    <BadgeCheck className="w-4 h-4 text-[#0284C7] shrink-0" />
                    <span>
                      Semua pembayaran EDC telah dicocokkan dengan lembar audit batch slip
                      settlement mesin kasir.
                    </span>
                  </div>
                  <span className="text-xs font-bold text-[#0284C7] shrink-0">Audit Valid</span>
                </div>
              </div>

              {/* Right: Petty Cash */}
              <div className="lg:col-span-5 xl:col-span-4 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Kas Keluar Laci (Petty Cash)
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Pengeluaran operasional kecil kasir shift ini
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => setPettyModalOpen(true)}
                    >
                      Catat Beban
                    </Button>
                  </div>

                  <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[#DC2626] text-white flex items-center justify-center shrink-0">
                        <ReceiptText className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-xs font-bold text-[#0F172A]">Total Pengeluaran Laci</p>
                        <p className="text-[11px] text-[#64748B]">
                          {pettyCashList.length} Pengeluaran Tercatat
                        </p>
                      </div>
                    </div>
                    <span className="font-display text-base font-extrabold text-[#DC2626] font-mono-tabular">
                      -{formatRupiah(totalPettyCash)}
                    </span>
                  </div>

                  <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                    {pettyCashList.map((item) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]/70"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#0F172A] shrink-0">
                            <ShoppingBag className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#0F172A] truncate">
                              {item.title}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              Pukul {item.time} • Kasir: {item.cashier}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-[#DC2626] font-mono-tabular shrink-0 pl-2">
                          -{formatRupiah(item.amount)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-4 p-3 rounded-xl bg-[#E0F2FE]/60 border border-[#BAE6FD] flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#0369A1]">Modal + Tunai - Beban</span>
                  <span className="font-bold text-[#0369A1] font-mono-tabular">
                    = {formatRupiah(shiftDrawerEstimate)}
                  </span>
                </div>
              </div>
            </div>

            {/* Shift History Table */}
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Riwayat Log Shift &amp; Serah Terima Kasir
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Catatan riwayat pergantian shift, selisih perhitungan, dan persetujuan supervisor
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#64748B]">Status Filter:</span>
                  <select
                    value={shiftLogStatusFilter}
                    onChange={(e) => setShiftLogStatusFilter(e.target.value)}
                    className="bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] px-2.5 py-1.5 rounded-lg focus:outline-none cursor-pointer"
                  >
                    <option value="all">Semua Status</option>
                    <option value="active">Berlangsung</option>
                    <option value="approved">Selesai &amp; Disetujui</option>
                  </select>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[820px]">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider">
                      <th className="py-2.5 px-3 rounded-l-lg">ID Shift &amp; Tanggal</th>
                      <th className="py-2.5 px-3">Kasir Bertugas</th>
                      <th className="py-2.5 px-3">Waktu Kerja</th>
                      <th className="py-2.5 px-3 text-right">Kas Awal</th>
                      <th className="py-2.5 px-3 text-right">Total Omzet</th>
                      <th className="py-2.5 px-3 text-right">Kas Fisik Laci</th>
                      <th className="py-2.5 px-3 text-center">Selisih</th>
                      <th className="py-2.5 px-3 text-center">Status</th>
                      <th className="py-2.5 px-3 rounded-r-lg text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] text-xs">
                    {filteredShiftLogs.map((log) => (
                      <tr
                        key={log.id}
                        className={`hover:bg-[#F8FAFC] transition-colors ${
                          log.status === 'active' ? 'bg-[#EFF6FF]/40' : ''
                        }`}
                      >
                        <td className="py-3 px-3">
                          <p className="font-bold text-[#1E3A8A] font-mono-tabular">{log.id}</p>
                          <p className="text-[11px] text-[#64748B]">{log.date}</p>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5">
                            <span className="w-5 h-5 rounded-full bg-[#DBEAFE] text-[#1E3A8A] text-[10px] font-bold flex items-center justify-center">
                              {log.cashierInitials}
                            </span>
                            <span className="font-semibold text-[#0F172A]">{log.cashier}</span>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-[#64748B]">{log.workHours}</td>
                        <td className="py-3 px-3 text-right font-mono-tabular">
                          {formatRupiah(log.openingCash)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-[#1E3A8A] font-mono-tabular">
                          {formatRupiah(log.totalOmzet)}
                        </td>
                        <td className="py-3 px-3 text-right font-bold text-[#0F172A] font-mono-tabular">
                          {formatRupiah(log.drawerCash)}
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span className="px-2 py-0.5 rounded-full bg-[#E0F2FE] text-[#0369A1] text-[11px] font-semibold font-mono-tabular">
                            {formatRupiah(log.variance)}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                              log.status === 'active'
                                ? 'bg-[#0284C7] text-white'
                                : 'bg-[#DCFCE7] text-[#15803D]'
                            }`}
                          >
                            {log.statusLabel}
                          </span>
                        </td>
                        <td className="py-3 px-3 text-center">
                          <button
                            type="button"
                            onClick={() => setSelectedShiftLog(log)}
                            className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#1E3A8A] font-semibold text-[11px] transition-colors cursor-pointer"
                          >
                            {log.status === 'active' ? 'Detail Shift' : 'Lihat Struk'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-4 mt-4 border-t border-[#F1F5F9] text-xs text-[#64748B]">
                <div className="flex items-center gap-2">
                  <BadgeCheck className="w-4 h-4 text-[#0284C7] shrink-0" />
                  <span>
                    SOP Kasir: Hitung nominal fisik uang di laci bersama kasir pengganti sebelum
                    konfirmasi Tutup Shift.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ================================================================= */}
        {/* TAB 3: LAPORAN TRANSAKSI KASIR                                     */}
        {/* ================================================================= */}
        {activeTab === 'transactions' && (
          <div className="space-y-6">
            {/* 4 Summary KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Total Transaksi Selesai
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                      {42 + shiftSummary.completedOrders} Transaksi
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <CheckCircle2 className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs text-[#0284C7] font-semibold mt-4">
                  100% Berhasil diproses di sistem
                </p>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Total Omzet Kotor
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#1E3A8A] font-mono-tabular mt-1">
                      {formatRupiah(6420000 + livePosTotal)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                </div>
                <p className="text-xs text-[#64748B] mt-4">
                  Rata-rata: <strong className="text-[#0F172A]">Rp 152.850 / struk</strong>
                </p>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Non-Tunai (QRIS &amp; EDC)
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                      {formatRupiah(shiftNonCashSales)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
                    <QrCode className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs mt-4">
                  <span className="font-semibold text-[#0284C7]">24 Transaksi</span>
                  <span className="text-[#64748B]">59.5% dari volume</span>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col justify-between">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">
                      Pembayaran Tunai (Cash)
                    </p>
                    <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                      {formatRupiah(shiftCashSales)}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center">
                    <Wallet className="w-5 h-5" />
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs mt-4">
                  <span className="font-semibold text-[#1E3A8A]">18 Transaksi</span>
                  <span className="text-[#64748B]">Saldo laci fisik</span>
                </div>
              </div>
            </div>

            {/* Filter & Search Toolbar */}
            <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col lg:flex-row gap-3 items-stretch lg:items-center justify-between">
              <div className="relative flex-1 min-w-[240px]">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={trxSearch}
                  onChange={(e) => setTrxSearch(e.target.value)}
                  placeholder="Cari No. Struk, Pelanggan, atau Produk..."
                  className="w-full h-10 pl-10 pr-4 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 focus:border-[#2563EB]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={trxMethodFilter}
                  onChange={(e) => setTrxMethodFilter(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
                >
                  <option value="all">Semua Metode</option>
                  <option value="cash">Tunai (Cash)</option>
                  <option value="qris">QRIS Dinamis</option>
                  <option value="edc">Debit BCA / EDC</option>
                  <option value="kasbon">Kasbon Warung</option>
                </select>

                <select
                  value={trxCashierFilter}
                  onChange={(e) => setTrxCashierFilter(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
                >
                  <option value="all">Semua Kasir</option>
                  <option value="Budi Santoso">Budi Santoso</option>
                  <option value="Siti Aminah">Siti Aminah</option>
                  <option value="Ahmad Fauzi">Ahmad Fauzi</option>
                </select>

                <select
                  value={trxStatusFilter}
                  onChange={(e) => setTrxStatusFilter(e.target.value)}
                  className="h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
                >
                  <option value="all">Semua Status</option>
                  <option value="paid">Berhasil / Lunas</option>
                  <option value="kasbon">Kasbon (Tempo)</option>
                  <option value="void">Dibatalkan / Void</option>
                </select>

                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setTrxSearch('');
                    setTrxMethodFilter('all');
                    setTrxCashierFilter('all');
                    setTrxStatusFilter('all');
                  }}
                >
                  Reset
                </Button>
              </div>
            </div>

            {/* Full Transaction Table */}
            <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[980px]">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider border-b border-[#E2E8F0]">
                      <th className="py-3.5 px-4 font-semibold">No. Struk / Waktu</th>
                      <th className="py-3.5 px-4 font-semibold">Kasir &amp; Shift</th>
                      <th className="py-3.5 px-4 font-semibold">Pelanggan</th>
                      <th className="py-3.5 px-4 font-semibold">Item Dibeli</th>
                      <th className="py-3.5 px-4 font-semibold">Metode Bayar</th>
                      <th className="py-3.5 px-4 font-semibold text-right">Total Belanja</th>
                      <th className="py-3.5 px-4 font-semibold text-center">Status</th>
                      <th className="py-3.5 px-4 font-semibold text-center">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] text-xs">
                    {filteredTransactions.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-10 text-center text-[#64748B]">
                          Tidak ada transaksi yang sesuai dengan filter pencarian.
                        </td>
                      </tr>
                    ) : (
                      filteredTransactions.map((trx) => {
                        const isVoid = trx.status === 'void';
                        return (
                          <tr
                            key={trx.id}
                            className={`hover:bg-[#F8FAFC] transition-colors ${
                              isVoid
                                ? 'bg-[#FEF2F2]/40'
                                : trx.status === 'kasbon'
                                ? 'bg-[#FFFBEB]/40'
                                : ''
                            }`}
                          >
                            <td className="py-3.5 px-4">
                              <p
                                className={`font-bold font-mono-tabular ${
                                  isVoid ? 'text-[#94A3B8] line-through' : 'text-[#1E3A8A]'
                                }`}
                              >
                                {trx.id}
                              </p>
                              <p className="text-[11px] text-[#64748B] inline-flex items-center gap-1 mt-0.5">
                                <Clock className="w-3 h-3" /> {trx.time}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <p className="font-semibold text-[#0F172A]">{trx.cashier}</p>
                              <p className="text-[11px] text-[#0284C7]">{trx.shiftLabel}</p>
                            </td>
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <div className="w-7 h-7 rounded-full bg-[#EFF6FF] text-[#1E3A8A] flex items-center justify-center font-bold text-[11px] shrink-0">
                                  {trx.customerInitials ? (
                                    trx.customerInitials
                                  ) : (
                                    <User className="w-3.5 h-3.5" />
                                  )}
                                </div>
                                <div>
                                  <p className="font-semibold text-[#0F172A]">{trx.customerName}</p>
                                  <p
                                    className={`text-[11px] ${
                                      isVoid ? 'text-[#DC2626]' : 'text-[#64748B]'
                                    }`}
                                  >
                                    {trx.customerMeta}
                                  </p>
                                </div>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 max-w-[220px]">
                              <p
                                className={`font-semibold ${
                                  isVoid ? 'text-[#94A3B8] line-through' : 'text-[#0F172A]'
                                }`}
                              >
                                {trx.itemCount} Item Produk
                              </p>
                              <p className="text-[11px] text-[#64748B] truncate mt-0.5">
                                {trx.itemsSummary}
                              </p>
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                                  trx.method === 'qris'
                                    ? 'bg-[#E0F2FE] text-[#0369A1]'
                                    : trx.method === 'edc'
                                    ? 'bg-[#DBEAFE] text-[#1E3A8A]'
                                    : trx.method === 'kasbon'
                                    ? 'bg-[#FEF3C7] text-[#B45309]'
                                    : trx.method === 'void'
                                    ? 'bg-[#F1F5F9] text-[#64748B]'
                                    : 'bg-[#F1F5F9] text-[#0F172A]'
                                }`}
                              >
                                {trx.method === 'qris' && <QrCode className="w-3.5 h-3.5" />}
                                {trx.method === 'edc' && <CreditCard className="w-3.5 h-3.5" />}
                                {trx.method === 'cash' && <Wallet className="w-3.5 h-3.5" />}
                                {trx.method === 'void' && <Ban className="w-3.5 h-3.5" />}
                                {trx.methodLabel}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-right font-mono-tabular">
                              <span
                                className={`font-bold ${
                                  isVoid ? 'text-[#94A3B8] line-through' : 'text-[#0F172A]'
                                }`}
                              >
                                {formatRupiah(trx.total)}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                  trx.status === 'paid'
                                    ? 'bg-[#DCFCE7] text-[#15803D]'
                                    : trx.status === 'kasbon'
                                    ? 'bg-[#FEF3C7] text-[#B45309]'
                                    : 'bg-[#FEE2E2] text-[#B91C1C]'
                                }`}
                              >
                                {trx.statusLabel}
                              </span>
                            </td>
                            <td className="py-3.5 px-4 text-center">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setSelectedReceipt(trx)}
                                  className="p-1.5 rounded-lg text-[#0284C7] hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                                  title="Lihat Struk"
                                >
                                  <ReceiptText className="w-4 h-4" />
                                </button>
                                {!isVoid && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      showToast(
                                        trx.status === 'kasbon'
                                          ? `Link struk kasbon ${trx.id} disalin untuk WhatsApp.`
                                          : `Mencetak ulang struk ${trx.id}...`
                                      )
                                    }
                                    className="p-1.5 rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] transition-colors cursor-pointer"
                                    title={trx.status === 'kasbon' ? 'Bagikan WhatsApp' : 'Cetak Ulang'}
                                  >
                                    {trx.status === 'kasbon' ? (
                                      <Share2 className="w-4 h-4" />
                                    ) : (
                                      <Printer className="w-4 h-4" />
                                    )}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>

              {/* Pagination Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 border-t border-[#E2E8F0] bg-white">
                <span className="text-xs text-[#64748B]">
                  Menampilkan <strong className="text-[#0F172A]">1 - {filteredTransactions.length}</strong>{' '}
                  dari <strong className="text-[#0F172A]">{42 + shiftSummary.completedOrders}</strong>{' '}
                  Transaksi Hari Ini
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#94A3B8] border border-[#E2E8F0]"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    className="w-8 h-8 rounded-lg bg-[#1E3A8A] text-white text-xs font-bold"
                  >
                    1
                  </button>
                  <button
                    type="button"
                    onClick={() => showToast('Halaman 2 transaksi dimuat.')}
                    className="w-8 h-8 rounded-lg text-[#0F172A] hover:bg-[#F1F5F9] text-xs font-semibold cursor-pointer"
                  >
                    2
                  </button>
                  <button
                    type="button"
                    onClick={() => showToast('Halaman berikutnya dimuat.')}
                    className="w-8 h-8 rounded-lg flex items-center justify-center text-[#0F172A] hover:bg-[#F1F5F9] border border-[#E2E8F0] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* Bottom Callout Note */}
            <div className="bg-[#EFF6FF] border border-[#DBEAFE] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center shrink-0">
                  <Info className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#0F172A]">
                    Perlu cetak rekap shift tertentu?
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Kunjungi tab Laporan Shift untuk rekonsiliasi kas laci kasir dan serah terima tugas.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setActiveTab('shift')}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                Buka Laporan Shift
              </Button>
            </div>
          </div>
        )}

        {/* TAB 4: STOK & RESTOCK (GET /reports/stock) */}
        {activeTab === 'stock' && (
          <div className="space-y-6">
            {extraReportsError && (
              <Alert variant="danger" title="Laporan stok gagal dimuat">
                {extraReportsError}
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Total Produk</p>
                <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                  {stockReport?.total_products ?? '-'}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Total Unit</p>
                <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                  {stockReport?.total_units ?? '-'}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Nilai Stok (Harga Jual)</p>
                <p className="font-display text-xl font-extrabold text-[#1E3A8A] font-mono-tabular mt-1">
                  {stockReport ? formatRupiah(stockReport.stock_value ?? 0) : '-'}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Nilai Inventori (Modal)</p>
                <p className="font-display text-xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                  {stockReport ? formatRupiah(stockReport.inventory_value ?? 0) : '-'}
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  {stockReport?.low_stock_count ?? 0} menipis • {stockReport?.out_of_stock_count ?? 0} habis
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">Daftar Restock</h2>
                <p className="text-xs text-[#64748B] mb-4">
                  Produk dengan stok di bawah minimum pada periode terpilih.
                </p>
                {extraReportsLoading ? (
                  <p className="text-sm text-[#64748B]">Memuat laporan stok…</p>
                ) : !stockReport?.restock_list?.length ? (
                  <p className="text-sm text-[#64748B]">Tidak ada produk yang perlu di-restock.</p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase border-b border-[#E2E8F0]">
                          <th className="py-2.5 px-3">Produk</th>
                          <th className="py-2.5 px-3 text-center">Stok</th>
                          <th className="py-2.5 px-3 text-center">Minimum</th>
                          <th className="py-2.5 px-3 text-center">Status</th>
                          <th className="py-2.5 px-3 text-right">Saran Restock</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {stockReport.restock_list.map((row) => (
                          <tr key={row.sku}>
                            <td className="py-2.5 px-3">
                              <span className="font-bold text-[#0F172A]">{row.name}</span>{' '}
                              <span className="font-mono-tabular text-[#64748B]">{row.sku}</span>
                            </td>
                            <td className="py-2.5 px-3 text-center font-mono-tabular">{row.stock}</td>
                            <td className="py-2.5 px-3 text-center font-mono-tabular">{row.minimum_stock}</td>
                            <td className="py-2.5 px-3 text-center">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                  row.status === 'out_of_stock'
                                    ? 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]'
                                    : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                                }`}
                              >
                                {row.status === 'out_of_stock' ? 'Habis' : 'Menipis'}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-right font-mono-tabular font-bold">
                              {row.suggested_restock}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
                <h2 className="font-display text-lg font-bold text-[#0F172A]">Stok Terbanyak</h2>
                <p className="text-xs text-[#64748B] mb-4">Lima produk dengan sisa stok tertinggi.</p>
                {extraReportsLoading ? (
                  <p className="text-sm text-[#64748B]">Memuat…</p>
                ) : !stockReport?.top_stock_products?.length ? (
                  <p className="text-sm text-[#64748B]">Belum ada data stok.</p>
                ) : (
                  <div className="space-y-2.5">
                    {stockReport.top_stock_products.map((row) => (
                      <div
                        key={row.sku}
                        className="flex items-center justify-between rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 text-xs"
                      >
                        <span>
                          <span className="font-bold text-[#0F172A]">{row.name}</span>{' '}
                          <span className="font-mono-tabular text-[#64748B]">{row.sku}</span>
                        </span>
                        <span className="font-mono-tabular font-bold">{row.stock} unit</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: ANALITIK PRODUK & INVENTORI */}
        {activeTab === 'analytics' && (
          <div className="space-y-6">
            {extraReportsError && (
              <Alert variant="danger" title="Analitik gagal dimuat">
                {extraReportsError}
              </Alert>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Produk Terjual</p>
                <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                  {productAnalytics?.total_products_sold ?? '-'}
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  {productAnalytics?.has_cost_data
                    ? 'Margin dihitung dari harga modal produk'
                    : 'Margin belum tersedia (data modal kosong)'}
                </p>
              </div>
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Total Produk Katalog</p>
                <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
                  {inventoryAnalytics?.total_products ?? '-'}
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  {inventoryAnalytics?.healthy_stock_count ?? '-'} sehat •{' '}
                  {inventoryAnalytics?.low_stock_count ?? '-'} menipis •{' '}
                  {inventoryAnalytics?.out_of_stock_count ?? '-'} habis
                </p>
              </div>
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Nilai Inventori (Modal)</p>
                <p className="font-display text-xl font-extrabold text-[#1E3A8A] font-mono-tabular mt-1">
                  {inventoryAnalytics ? formatRupiah(inventoryAnalytics.inventory_value ?? 0) : '-'}
                </p>
                <p className="text-xs text-[#64748B] mt-1">
                  Harga jual:{' '}
                  {inventoryAnalytics ? formatRupiah(inventoryAnalytics.stock_value ?? 0) : '-'}
                </p>
              </div>
            </div>

            {extraReportsLoading ? (
              <p className="text-sm text-[#64748B]">Memuat analitik…</p>
            ) : (
              <>
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {(
                    [
                      ['Terlaris berdasarkan Pendapatan', productAnalytics?.top_by_revenue],
                      ['Terlaris berdasarkan Kuantitas', productAnalytics?.top_by_quantity],
                    ] as const
                  ).map(([title, rows]) => (
                    <div
                      key={title}
                      className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs"
                    >
                      <h2 className="font-display text-base font-bold text-[#0F172A] mb-4">{title}</h2>
                      {!rows?.length ? (
                        <p className="text-sm text-[#64748B]">Belum ada penjualan pada periode ini.</p>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase border-b border-[#E2E8F0]">
                                <th className="py-2.5 px-3">Produk</th>
                                <th className="py-2.5 px-3 text-center">Terjual</th>
                                <th className="py-2.5 px-3 text-right">Pendapatan</th>
                                <th className="py-2.5 px-3 text-right">Margin</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#F1F5F9]">
                              {rows.map((row) => (
                                <tr key={row.sku}>
                                  <td className="py-2.5 px-3">
                                    <span className="font-bold text-[#0F172A]">{row.name}</span>{' '}
                                    <span className="font-mono-tabular text-[#64748B]">{row.sku}</span>
                                  </td>
                                  <td className="py-2.5 px-3 text-center font-mono-tabular">
                                    {row.quantity_sold}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono-tabular font-bold">
                                    {formatRupiah(row.revenue)}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono-tabular">
                                    {row.margin_pct != null ? `${row.margin_pct}%` : '-'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  ))}
                </div>

                {!!productAnalytics?.no_sales?.length && (
                  <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
                    <h2 className="font-display text-base font-bold text-[#0F172A]">Belum Pernah Terjual</h2>
                    <p className="text-xs text-[#64748B] mt-0.5 mb-3">
                      {productAnalytics.no_sales.length} produk katalog tanpa penjualan.
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {productAnalytics.no_sales.map((row) => (
                        <span
                          key={row.sku}
                          className="inline-flex px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#334155]"
                        >
                          {row.name} <span className="font-mono-tabular text-[#64748B]">({row.sku})</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {inventoryAnalytics && (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                    <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
                      <h2 className="font-display text-base font-bold text-[#0F172A] mb-4">
                        Nilai Stok per Rentang Harga
                      </h2>
                      <div className="space-y-3">
                        {Object.entries(inventoryAnalytics.stock_value_by_price_range ?? {}).map(
                          ([range, value]) => {
                            const maxValue = Math.max(
                              1,
                              ...Object.values(inventoryAnalytics.stock_value_by_price_range ?? {})
                            );
                            return (
                              <div key={range}>
                                <div className="flex justify-between text-xs mb-1">
                                  <span className="font-semibold text-[#334155]">Rp{range}</span>
                                  <span className="font-mono-tabular font-bold">
                                    {formatRupiah(value)}
                                  </span>
                                </div>
                                <div className="h-2 rounded-full bg-[#EFF6FF]">
                                  <div
                                    className="h-2 rounded-full bg-[#2563EB]"
                                    style={{ width: `${Math.round((value / maxValue) * 100)}%` }}
                                  />
                                </div>
                              </div>
                            );
                          }
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
                      <h2 className="font-display text-base font-bold text-[#0F172A] mb-1">
                        Tren Pembaruan Stok (7 Hari)
                      </h2>
                      <p className="text-xs text-[#64748B] mb-4">
                        Produk terbarui per hari dari data server.
                      </p>
                      <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase border-b border-[#E2E8F0]">
                              <th className="py-2.5 px-3">Tanggal</th>
                              <th className="py-2.5 px-3 text-center">Produk Terbarui</th>
                              <th className="py-2.5 px-3 text-right">Total Stok Produk Tersebut</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F1F5F9]">
                            {(inventoryAnalytics.stock_trend ?? []).map((row) => (
                              <tr key={row.date}>
                                <td className="py-2.5 px-3 font-mono-tabular">{row.label}</td>
                                <td className="py-2.5 px-3 text-center font-mono-tabular">
                                  {row.products_updated}
                                </td>
                                <td className="py-2.5 px-3 text-right font-mono-tabular">
                                  {row.total_stock}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </main>

      {/* =================================================================== */}
      {/* MODALS                                                              */}
      {/* =================================================================== */}

      {/* Receipt Detail Modal */}
      <Modal
        open={Boolean(selectedReceipt)}
        onClose={() => setSelectedReceipt(null)}
        title={`Detail Struk ${selectedReceipt?.id ?? ''}`}
        description={`${selectedReceipt?.time ?? ''} • Kasir: ${selectedReceipt?.cashier ?? ''}`}
      >
        {selectedReceipt && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Pelanggan</span>
                <span className="font-bold text-[#0F172A]">{selectedReceipt.customerName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Metode Pembayaran</span>
                <span className="font-bold text-[#1E3A8A]">{selectedReceipt.methodLabel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Status</span>
                <span className="font-bold text-[#0F172A]">{selectedReceipt.statusLabel}</span>
              </div>
            </div>

            {selectedReceipt.voidReason && (
              <div className="p-3 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C]">
                <strong>Alasan Void:</strong> {selectedReceipt.voidReason}
              </div>
            )}

            <div className="border-t border-b border-dashed border-[#CBD5E1] py-3 space-y-2">
              {selectedReceipt.itemsDetail.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs">
                  <div>
                    <p className="font-semibold text-[#0F172A]">{item.name}</p>
                    <p className="text-[11px] text-[#64748B]">
                      {item.qty} x {formatRupiah(item.price)}
                    </p>
                  </div>
                  <span className="font-bold font-mono-tabular text-[#0F172A]">
                    {formatRupiah(item.qty * item.price)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-sm font-extrabold text-[#0F172A]">
              <span>Total Belanja</span>
              <span className="font-mono-tabular text-[#1E3A8A]">
                {formatRupiah(selectedReceipt.total)}
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSelectedReceipt(null)}
              >
                Tutup
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => {
                  showToast(`Struk ${selectedReceipt.id} dikirim ke printer thermal.`);
                  setSelectedReceipt(null);
                }}
              >
                Cetak Ulang Struk
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add Petty Cash Modal */}
      <Modal
        open={pettyModalOpen}
        onClose={() => setPettyModalOpen(false)}
        title="Catat Kas Keluar Laci (Petty Cash)"
        description="Pengeluaran operasional kecil akan otomatis mengurangi estimasi fisik kas laci."
      >
        <form onSubmit={handleAddPettyCash} className="space-y-4">
          <Input
            label="Keterangan Pengeluaran"
            placeholder="Contoh: Beli es batu / plastik kresek"
            value={pettyTitle}
            onChange={(e) => setPettyTitle(e.target.value)}
            required
          />
          <Input
            label="Nominal (Rp)"
            type="number"
            placeholder="25000"
            value={pettyAmount}
            onChange={(e) => setPettyAmount(e.target.value)}
            required
          />
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setPettyModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Simpan Pengeluaran
            </Button>
          </div>
        </form>
      </Modal>

      {/* Close Shift Modal */}
      <Modal
        open={closeShiftModalOpen}
        onClose={() => setCloseShiftModalOpen(false)}
        title="Konfirmasi Tutup Shift Kasir"
        description="Pastikan nominal fisik uang di laci sudah dihitung bersama kasir pengganti."
      >
        <div className="space-y-4">
          <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-[#64748B]">Kas Awal Modal Laci</span>
              <span className="font-mono-tabular font-semibold">{formatRupiah(shiftOpeningCash)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Penjualan Tunai</span>
              <span className="font-mono-tabular font-semibold text-[#15803D]">
                +{formatRupiah(shiftCashSales)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#64748B]">Total Pengeluaran Laci</span>
              <span className="font-mono-tabular font-semibold text-[#DC2626]">
                -{formatRupiah(totalPettyCash)}
              </span>
            </div>
            <div className="pt-2 border-t border-[#E2E8F0] flex justify-between text-sm font-extrabold text-[#1E3A8A]">
              <span>Estimasi Fisik Kas Laci</span>
              <span className="font-mono-tabular">{formatRupiah(shiftDrawerEstimate)}</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setCloseShiftModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setShiftClosed(true);
                setCloseShiftModalOpen(false);
                showToast('Shift Pagi berhasil ditutup dan rekap serah terima disimpan.');
              }}
            >
              Konfirmasi Tutup Shift
            </Button>
          </div>
        </div>
      </Modal>

      {/* Shift Log Detail Modal */}
      <Modal
        open={Boolean(selectedShiftLog)}
        onClose={() => setSelectedShiftLog(null)}
        title={`Rekap Shift ${selectedShiftLog?.id ?? ''}`}
        description={`${selectedShiftLog?.date ?? ''} • ${selectedShiftLog?.workHours ?? ''}`}
      >
        {selectedShiftLog && (
          <div className="space-y-3 text-xs">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Kasir Bertugas</span>
                <span className="font-bold text-[#0F172A]">{selectedShiftLog.cashier}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Kas Awal</span>
                <span className="font-mono-tabular font-semibold">
                  {formatRupiah(selectedShiftLog.openingCash)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Total Omzet Shift</span>
                <span className="font-mono-tabular font-bold text-[#1E3A8A]">
                  {formatRupiah(selectedShiftLog.totalOmzet)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Kas Fisik Laci</span>
                <span className="font-mono-tabular font-bold text-[#0F172A]">
                  {formatRupiah(selectedShiftLog.drawerCash)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#64748B]">Selisih</span>
                <span className="font-mono-tabular font-bold text-[#15803D]">
                  {formatRupiah(selectedShiftLog.variance)}
                </span>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSelectedShiftLog(null)}
              >
                Tutup
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => {
                  showToast(`Rekap ${selectedShiftLog.id} dicetak.`);
                  setSelectedShiftLog(null);
                }}
              >
                Cetak Rekap
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* EDC & QRIS Reconciliation Modal */}
      <Modal
        open={reconcileModalOpen}
        onClose={() => setReconcileModalOpen(false)}
        title="Riwayat Rekonsiliasi EDC & QRIS"
        description="Status settlement otomatis kanal pembayaran non-tunai."
      >
        <div className="space-y-3 text-xs">
          {[
            {
              batch: 'BATCH-QRIS-20251017',
              channel: 'QRIS Dinamis',
              count: '17 Trx',
              amount: paymentBreakdown.qris,
              status: 'Terkonfirmasi Realtime',
            },
            {
              batch: 'BATCH-EDC-20251017',
              channel: 'Debit BCA / Mandiri',
              count: '7 Trx',
              amount: paymentBreakdown.edc,
              status: 'Settlement H+1',
            },
          ].map((b) => (
            <div
              key={b.batch}
              className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between"
            >
              <div>
                <p className="font-bold text-[#1E3A8A] font-mono-tabular">{b.batch}</p>
                <p className="text-[#64748B]">
                  {b.channel} • {b.count}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold text-[#0F172A] font-mono-tabular">
                  {formatRupiah(b.amount)}
                </p>
                <p className="text-[#0284C7] font-semibold">{b.status}</p>
              </div>
            </div>
          ))}
          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Download className="w-4 h-4" />}
              onClick={() => {
                setReconcileModalOpen(false);
                handleExportCsv();
              }}
            >
              Unduh CSV Rekonsiliasi
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
};

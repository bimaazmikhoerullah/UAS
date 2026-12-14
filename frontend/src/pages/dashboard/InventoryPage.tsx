import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Barcode,
  Boxes,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Cigarette,
  Download,
  Droplets,
  Edit3,
  FileSpreadsheet,
  Flame,
  History,
  Layers,
  LogOut,
  Minus,
  Package,
  PackagePlus,
  Plus,
  RefreshCw,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
  Tag,
  Trash2,
  TrendingUp,
  Upload,
  User,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { ApiError } from '@/src/lib/api';
import { PosProduct, PosProductCategory } from '@/src/types/pos';
import { BrandLogo } from '@/src/components/auth/BrandLogo';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { Modal } from '@/src/components/ui/Modal';
import { formatRupiah } from '@/src/utils/validation';
import { useNetworkStatus } from '@/src/hooks/useNetworkStatus';
import { NetworkStatusIndicator } from '@/src/components/dashboard/NetworkStatusIndicator';
import { InventoryProductForm } from '@/src/components/inventory/InventoryProductForm';
import { InventoryMutationsView } from '@/src/components/inventory/InventoryMutationsView';
import { InventoryReorderView } from '@/src/components/inventory/InventoryReorderView';
import { InventoryBarcodePrintView } from '@/src/components/inventory/InventoryBarcodePrintView';

type InventorySubView = 'list' | 'form' | 'mutations' | 'barcode' | 'persediaan';
type StockStatusFilter = 'all' | 'safe' | 'low' | 'empty';
type SortMode = 'name-asc' | 'stock-asc' | 'stock-desc' | 'price-desc';

const CATEGORY_TABS: { key: 'Semua' | PosProductCategory; label: string }[] = [
  { key: 'Semua', label: 'Semua Kategori' },
  { key: 'Sembako', label: 'Sembako' },
  { key: 'Makanan', label: 'Makanan & Mie' },
  { key: 'Minuman', label: 'Minuman' },
  { key: 'Bumbu', label: 'Bumbu Dapur' },
  { key: 'Rumah Tangga', label: 'Rumah Tangga' },
  { key: 'Rokok', label: 'Rokok' },
];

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

export const InventoryPage: React.FC = () => {
  const {
    profile,
    selectedOutlet,
    products,
    stockMutations,
    adjustProductStock,
    addProduct,
    updateProduct,
    deleteProducts,
    bulkUpdateCategory,
    bulkApplyMarginPercent,
    clearAllProducts,
    loadSampleProducts,
    navigate,
    resetAllDemoState,
  } = usePosFlow();

  const network = useNetworkStatus();

  const [subView, setSubView] = useState<InventorySubView>('list');
  const [editingProduct, setEditingProduct] = useState<PosProduct | null>(null);
  const [barcodeInitialIds, setBarcodeInitialIds] = useState<string[] | undefined>(
    undefined
  );

  // Filters & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Semua' | PosProductCategory>(
    'Semua'
  );
  const [stockFilter, setStockFilter] = useState<StockStatusFilter>('all');
  const [sortMode, setSortMode] = useState<SortMode>('name-asc');
  const [pageSize, setPageSize] = useState<number>(8);
  const [currentPage, setCurrentPage] = useState<number>(1);

  // Bulk Selection
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  // Feedback Banner
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'info' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  // Modals
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [restockModalProduct, setRestockModalProduct] = useState<PosProduct | null>(
    null
  );
  const [restockQtyInput, setRestockQtyInput] = useState<string>('12');
  const [restockNoteInput, setRestockNoteInput] = useState<string>(
    'Kulakan rutin dari agen'
  );

  const [bulkCategoryOpen, setBulkCategoryOpen] = useState(false);
  const [bulkTargetCategory, setBulkTargetCategory] =
    useState<PosProductCategory>('Sembako');

  const [bulkMarginOpen, setBulkMarginOpen] = useState(false);
  const [bulkMarginPercent, setBulkMarginPercent] = useState<string>('15');

  const [bulkRestockOpen, setBulkRestockOpen] = useState(false);
  const [bulkRestockQty, setBulkRestockQty] = useState<string>('10');

  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [clearCatalogOpen, setClearCatalogOpen] = useState(false);
  const [csvImportModalOpen, setCsvImportModalOpen] = useState(false);

  const outletName = selectedOutlet?.name ?? 'Warung Kopi Nusantara — Sudirman';
  const outletCode = selectedOutlet?.code ?? 'WRG-JKT-001';

  // Esc key clears bulk selection
  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedIds.length > 0 && subView === 'list') {
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [selectedIds.length, subView]);

  // Keep selectedIds valid when products change
  useEffect(() => {
    const existingSet = new Set(products.map((p) => p.id));
    setSelectedIds((prev) => prev.filter((id) => existingSet.has(id)));
  }, [products]);

  // KPIs
  const kpiStats = useMemo(() => {
    let totalAssetValue = 0;
    let lowStockCount = 0;
    let emptyStockCount = 0;

    products.forEach((p) => {
      const cost = p.costPrice ?? Math.round(p.price * 0.88);
      totalAssetValue += cost * p.stock;
      const minThreshold = p.minStock ?? 5;
      if (p.stock === 0) emptyStockCount += 1;
      else if (p.stock <= minThreshold) lowStockCount += 1;
    });

    return {
      totalSku: products.length,
      totalAssetValue,
      lowStockCount,
      emptyStockCount,
    };
  }, [products]);

  // Filtered + Sorted list
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const catOk = categoryFilter === 'Semua' || p.category === categoryFilter;
      const minThreshold = p.minStock ?? 5;
      const stockOk =
        stockFilter === 'all' ||
        (stockFilter === 'empty' && p.stock === 0) ||
        (stockFilter === 'low' && p.stock > 0 && p.stock <= minThreshold) ||
        (stockFilter === 'safe' && p.stock > minThreshold);
      const qOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q) ||
        (p.brand && p.brand.toLowerCase().includes(q));
      return catOk && stockOk && qOk;
    });

    return [...list].sort((a, b) => {
      if (sortMode === 'stock-asc') return a.stock - b.stock;
      if (sortMode === 'stock-desc') return b.stock - a.stock;
      if (sortMode === 'price-desc') return b.price - a.price;
      return a.name.localeCompare(b.name, 'id');
    });
  }, [products, searchQuery, categoryFilter, stockFilter, sortMode]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedProducts = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return filteredProducts.slice(start, start + pageSize);
  }, [filteredProducts, safePage, pageSize]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, categoryFilter, stockFilter, sortMode, pageSize]);

  const allPageSelected =
    paginatedProducts.length > 0 &&
    paginatedProducts.every((p) => selectedIds.includes(p.id));

  const toggleSelectAllOnPage = () => {
    if (allPageSelected) {
      const pageIdSet = new Set(paginatedProducts.map((p) => p.id));
      setSelectedIds((prev) => prev.filter((id) => !pageIdSet.has(id)));
    } else {
      const next = new Set(selectedIds);
      paginatedProducts.forEach((p) => next.add(p.id));
      setSelectedIds(Array.from(next));
    }
  };

  const toggleSelectOne = (productId: string) => {
    setSelectedIds((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : [...prev, productId]
    );
  };

  const handleExportProductsCsv = () => {
    const header = [
      'SKU',
      'Nama Produk',
      'Kategori',
      'Satuan',
      'Harga Modal (Rp)',
      'Harga Jual (Rp)',
      'Stok',
      'Batas Min',
      'Lokasi Rak',
    ];
    const body = filteredProducts.map((p) => [
      p.sku,
      p.name,
      p.categoryLabel,
      p.unit,
      String(p.costPrice ?? Math.round(p.price * 0.88)),
      String(p.price),
      String(p.stock),
      String(p.minStock ?? 5),
      p.shelfLocation ?? '-',
    ]);
    downloadCsvFile(`katalog-produk-${outletCode.toLowerCase()}.csv`, [
      header,
      ...body,
    ]);
    setFeedback({
      tone: 'success',
      text: `${filteredProducts.length} produk diekspor ke file CSV.`,
    });
  };

  const handleExportMutationsCsv = () => {
    const header = [
      'Tanggal',
      'Waktu',
      'No Referensi',
      'Produk',
      'Jenis Mutasi',
      'Perubahan',
      'Sisa Stok',
      'Petugas',
      'Keterangan',
    ];
    const body = stockMutations.map((m) => [
      m.dateLabel,
      m.timeLabel,
      m.referenceNo,
      m.productName,
      m.type,
      String(m.delta),
      `${m.remainingStock} ${m.unit}`,
      m.operatorName,
      m.note,
    ]);
    downloadCsvFile(`riwayat-mutasi-stok-${outletCode.toLowerCase()}.csv`, [
      header,
      ...body,
    ]);
    setFeedback({
      tone: 'success',
      text: `${stockMutations.length} catatan mutasi stok diekspor ke file CSV.`,
    });
  };

  const handleSaveProduct = (
    payload: Omit<PosProduct, 'id'>,
    options?: { addAnother?: boolean; editingId?: string }
  ) => {
    if (options?.editingId) {
      const editingId = options.editingId;
      void (async () => {
        try {
          await updateProduct(editingId, payload);
          setEditingProduct(null);
          setSubView('list');
          setFeedback({
            tone: 'success',
            text: `Perubahan produk "${payload.name}" berhasil disimpan.`,
          });
        } catch (error) {
          setFeedback({
            tone: 'danger',
            text:
              error instanceof ApiError
                ? error.message
                : 'Perubahan produk gagal disimpan ke server. Silakan coba lagi.',
          });
        }
      })();
    } else {
      addProduct(payload);
      if (!options?.addAnother) {
        setSubView('list');
        setFeedback({
          tone: 'success',
          text: `Produk baru "${payload.name}" ditambahkan ke katalog warung.`,
        });
      } else {
        setFeedback({
          tone: 'success',
          text: `Produk "${payload.name}" disimpan. Silakan lanjut tambah barang lainnya.`,
        });
      }
    }
  };

  const handleConfirmSingleRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!restockModalProduct) return;
    const qty = Math.max(1, Number(restockQtyInput) || 0);
    if (qty <= 0) return;

    adjustProductStock(
      restockModalProduct.id,
      qty,
      'restock',
      restockNoteInput.trim() || 'Restock barang masuk',
      'KULAK'
    );
    setFeedback({
      tone: 'success',
      text: `Stok "${restockModalProduct.name}" bertambah +${qty} ${restockModalProduct.unit}.`,
    });
    setRestockModalProduct(null);
  };

  const handleBulkRestockSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Math.max(1, Number(bulkRestockQty) || 0);
    if (qty <= 0 || selectedIds.length === 0) return;
    selectedIds.forEach((id) => {
      adjustProductStock(id, qty, 'restock', 'Kulakan massal dari daftar produk', 'KULAK');
    });
    setFeedback({
      tone: 'success',
      text: `Stok ${selectedIds.length} produk terpilih ditambah +${qty} per item.`,
    });
    setBulkRestockOpen(false);
    setSelectedIds([]);
  };

  const handleBulkMarginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const pct = parseFloat(bulkMarginPercent);
    if (Number.isNaN(pct) || selectedIds.length === 0) return;
    bulkApplyMarginPercent(selectedIds, pct);
    setFeedback({
      tone: 'success',
      text: `Margin ${pct}% diterapkan pada ${selectedIds.length} produk terpilih.`,
    });
    setBulkMarginOpen(false);
    setSelectedIds([]);
  };

  const handleBulkCategorySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    bulkUpdateCategory(selectedIds, bulkTargetCategory, bulkTargetCategory);
    setFeedback({
      tone: 'success',
      text: `${selectedIds.length} produk dipindahkan ke kategori ${bulkTargetCategory}.`,
    });
    setBulkCategoryOpen(false);
    setSelectedIds([]);
  };

  const handleBulkDeleteConfirm = () => {
    const count = selectedIds.length;
    const ids = selectedIds;
    void (async () => {
      const result = await deleteProducts(ids);
      setSelectedIds([]);
      setBulkDeleteOpen(false);
      if (result.failed > 0) {
        setFeedback({
          tone: 'danger',
          text:
            result.message ??
            `${result.failed} dari ${count} produk gagal dihapus di server dan dikembalikan ke daftar.`,
        });
      } else {
        setFeedback({
          tone: 'warning',
          text: `${count} produk dihapus dari katalog warung.`,
        });
      }
    })();
  };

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
                    ? 'Simulasi offline aktif: perubahan katalog stok disimpan sementara secara lokal hingga koneksi pulih.'
                    : 'Tidak dapat menghubungi layanan backend WARUNG POS. Periksa koneksi internet Anda; sinkronisasi stok akan tertunda.'}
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
                  Layanan backend WARUNG POS kembali terhubung dan stok katalog
                  cabang tersinkronisasi.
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

          {/* SUB-VIEW SWITCHER */}
          {subView === 'form' && (
            <InventoryProductForm
              initialProduct={editingProduct}
              onSave={handleSaveProduct}
              onCancel={() => {
                setEditingProduct(null);
                setSubView('list');
              }}
            />
          )}

          {subView === 'mutations' && (
            <InventoryMutationsView
              products={products}
              mutations={stockMutations}
              outletName={outletName}
              onRecordOpname={(productId, delta, type, note) => {
                adjustProductStock(productId, delta, type, note);
                setFeedback({
                  tone: 'success',
                  text: 'Mutasi stok berhasil dicatat ke riwayat dan katalog.',
                });
              }}
              onBack={() => setSubView('list')}
              onExportCsv={handleExportMutationsCsv}
            />
          )}

          {subView === 'persediaan' && (
            <InventoryReorderView
              outletName={outletName}
              onBack={() => setSubView('list')}
            />
          )}

          {subView === 'barcode' && (
            <InventoryBarcodePrintView
              products={products}
              initialSelectedIds={barcodeInitialIds}
              outletName={outletName}
              onBack={() => {
                setBarcodeInitialIds(undefined);
                setSubView('list');
              }}
            />
          )}

          {subView === 'list' && (
            <div className="space-y-5">
              {/* Page Title & Action Buttons */}
              <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-1.5 text-xs text-[#64748B]">
                    <button
                      type="button"
                      onClick={() => navigate('dashboard')}
                      className="hover:text-[#2563EB] font-medium cursor-pointer"
                    >
                      Dashboard
                    </button>
                    <span>/</span>
                    <span className="font-semibold text-[#2563EB]">
                      Produk &amp; Stok
                    </span>
                    <span>•</span>
                    <span className="inline-flex items-center gap-1 font-medium text-[#1E3A8A]">
                      <Store className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                      {outletName}
                    </span>
                  </div>
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] tracking-tight">
                    Produk &amp; Stok Warung
                  </h1>
                  <p className="text-xs sm:text-sm text-[#64748B] max-w-2xl">
                    Pantau ketersediaan etalase, atur harga modal &amp; margin
                    jual, cetak label rak, serta kelola mutasi kulakan barang.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    leftIcon={<PackagePlus className="w-4 h-4" />}
                    onClick={() => setSubView('persediaan')}
                  >
                    Stok Menipis &amp; Pesan Ulang
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    leftIcon={<History className="w-4 h-4" />}
                    onClick={() => setSubView('mutations')}
                  >
                    Riwayat Mutasi
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    disabled={products.length === 0}
                    leftIcon={<Barcode className="w-4 h-4" />}
                    onClick={() => {
                      setBarcodeInitialIds(
                        selectedIds.length > 0 ? selectedIds : undefined
                      );
                      setSubView('barcode');
                    }}
                  >
                    Cetak Barcode
                  </Button>
                  <Button
                    type="button"
                    variant="primary"
                    size="md"
                    leftIcon={<Plus className="w-4 h-4" />}
                    onClick={() => {
                      setEditingProduct(null);
                      setSubView('form');
                    }}
                  >
                    Tambah Produk
                  </Button>
                </div>
              </section>

              {/* 4 KPI Summary Cards */}
              <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#64748B]">
                      Total Katalog SKU
                    </p>
                    <p className="font-display text-2xl font-bold font-mono-tabular text-[#0F172A] mt-1">
                      {kpiStats.totalSku}{' '}
                      <span className="text-xs font-medium text-[#64748B]">
                        Item
                      </span>
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                    <Boxes className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>

                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#64748B]">
                      Total Nilai Aset Stok
                    </p>
                    <p className="font-display text-xl sm:text-2xl font-bold font-mono-tabular text-[#1E3A8A] mt-1">
                      {formatRupiah(kpiStats.totalAssetValue)}
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" aria-hidden="true" />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setStockFilter((prev) => (prev === 'low' ? 'all' : 'low'))
                  }
                  className={`text-left bg-white rounded-2xl border p-4 shadow-xs flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    stockFilter === 'low'
                      ? 'border-[#D97706] ring-2 ring-[#D97706]/20'
                      : 'border-[#E2E8F0] hover:border-[#FCD34D]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-[#64748B]">
                      Stok Menipis
                    </p>
                    <p className="font-display text-2xl font-bold font-mono-tabular text-[#D97706] mt-1">
                      {kpiStats.lowStockCount}{' '}
                      <span className="text-xs font-medium text-[#64748B]">
                        Perlu Kulakan
                      </span>
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-5 h-5" aria-hidden="true" />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setStockFilter((prev) => (prev === 'empty' ? 'all' : 'empty'))
                  }
                  className={`text-left bg-white rounded-2xl border p-4 shadow-xs flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    stockFilter === 'empty'
                      ? 'border-[#DC2626] ring-2 ring-[#DC2626]/20'
                      : 'border-[#E2E8F0] hover:border-[#FECACA]'
                  }`}
                >
                  <div>
                    <p className="text-xs font-semibold text-[#64748B]">
                      Stok Kosong
                    </p>
                    <p className="font-display text-2xl font-bold font-mono-tabular text-[#DC2626] mt-1">
                      {kpiStats.emptyStockCount}{' '}
                      <span className="text-xs font-medium text-[#64748B]">
                        Habis
                      </span>
                    </p>
                  </div>
                  <div className="w-11 h-11 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center shrink-0">
                    <Package className="w-5 h-5" aria-hidden="true" />
                  </div>
                </button>
              </section>

              {/* EMPTY STATE WHEN CATALOG IS EMPTY */}
              {products.length === 0 ? (
                <section className="space-y-6">
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs p-8 sm:p-12 text-center relative overflow-hidden">
                    <div className="max-w-xl mx-auto space-y-5">
                      <div className="w-24 h-24 rounded-3xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center mx-auto relative">
                        <PackagePlus className="w-11 h-11" aria-hidden="true" />
                        <span className="w-7 h-7 rounded-full bg-[#2563EB] text-white flex items-center justify-center absolute -top-2 -right-2 shadow-sm">
                          <Plus className="w-4 h-4" />
                        </span>
                      </div>

                      <div className="space-y-2">
                        <h2 className="font-display text-2xl font-bold text-[#0F172A]">
                          Belum Ada Produk di Katalog
                        </h2>
                        <p className="text-sm text-[#64748B] leading-relaxed">
                          Mulai tambahkan produk dagangan pertama Anda, impor
                          daftar barang dari file Excel/CSV, atau muat contoh
                          katalog sembako warung untuk langsung mencoba kasir POS.
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                        <Button
                          type="button"
                          variant="primary"
                          size="lg"
                          leftIcon={<Plus className="w-4 h-4" />}
                          onClick={() => {
                            setEditingProduct(null);
                            setSubView('form');
                          }}
                        >
                          Tambah Produk Pertama
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="lg"
                          leftIcon={<Upload className="w-4 h-4" />}
                          onClick={() => setCsvImportModalOpen(true)}
                        >
                          Impor CSV / Excel
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="lg"
                          leftIcon={<Sparkles className="w-4 h-4 text-[#2563EB]" />}
                          onClick={() => {
                            loadSampleProducts();
                            setFeedback({
                              tone: 'success',
                              text: '12 produk contoh sembako warung berhasil dimuat ke katalog.',
                            });
                          }}
                        >
                          Muat Contoh Produk Warung
                        </Button>
                      </div>

                      {/* 3 Easy Steps Onboarding Row */}
                      <div className="pt-6 border-t border-[#E2E8F0] grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
                        {[
                          {
                            step: '1',
                            title: 'Input Barang & Harga',
                            desc: 'Masukkan modal kulak dan margin jual otomatis.',
                          },
                          {
                            step: '2',
                            title: 'Cetak Label Rak',
                            desc: 'Buat stiker barcode Code-128 untuk etalase warung.',
                          },
                          {
                            step: '3',
                            title: 'Siap Jual di POS',
                            desc: 'Stok otomatis berkurang saat transaksi di kasir.',
                          },
                        ].map((item) => (
                          <div
                            key={item.step}
                            className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-3"
                          >
                            <span className="w-7 h-7 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] font-display font-bold text-xs flex items-center justify-center shrink-0">
                              {item.step}
                            </span>
                            <div>
                              <p className="text-xs font-bold text-[#0F172A]">
                                {item.title}
                              </p>
                              <p className="text-[11px] text-[#64748B] mt-0.5 leading-relaxed">
                                {item.desc}
                              </p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </section>
              ) : (
                <>
                  {/* Filter & Category Toolbar */}
                  <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs space-y-3.5">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="relative flex-1 max-w-md">
                        <Search
                          className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="text"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          placeholder="Cari nama barang, kode SKU, merek, atau barcode..."
                          className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                        />
                        {searchQuery && (
                          <button
                            type="button"
                            onClick={() => setSearchQuery('')}
                            aria-label="Hapus kata kunci"
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          aria-label="Filter status stok"
                          value={stockFilter}
                          onChange={(e) =>
                            setStockFilter(e.target.value as StockStatusFilter)
                          }
                          className="h-10 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                        >
                          <option value="all">Semua Status Stok</option>
                          <option value="safe">Stok Aman</option>
                          <option value="low">Stok Menipis</option>
                          <option value="empty">Stok Kosong</option>
                        </select>

                        <select
                          aria-label="Urutkan produk"
                          value={sortMode}
                          onChange={(e) =>
                            setSortMode(e.target.value as SortMode)
                          }
                          className="h-10 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB] cursor-pointer"
                        >
                          <option value="name-asc">Urutkan: Nama A–Z</option>
                          <option value="stock-asc">Stok Paling Sedikit</option>
                          <option value="stock-desc">Stok Terbanyak</option>
                          <option value="price-desc">Harga Tertinggi</option>
                        </select>

                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          leftIcon={<Download className="w-3.5 h-3.5" />}
                          onClick={handleExportProductsCsv}
                        >
                          Ekspor CSV
                        </Button>
                      </div>
                    </div>

                    {/* Category Filter Pills */}
                    <div className="flex items-center justify-between gap-3 flex-wrap pt-1 border-t border-[#F1F5F9]">
                      <div className="flex items-center gap-1.5 overflow-x-auto py-0.5">
                        {CATEGORY_TABS.map((tab) => {
                          const active = categoryFilter === tab.key;
                          return (
                            <button
                              key={tab.key}
                              type="button"
                              onClick={() => setCategoryFilter(tab.key)}
                              className={`px-3 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#2563EB] text-white'
                                  : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] hover:bg-[#EFF6FF] hover:text-[#1E3A8A]'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>

                      <button
                        type="button"
                        onClick={() => setClearCatalogOpen(true)}
                        className="text-xs font-medium text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                      >
                        Kosongkan Katalog
                      </button>
                    </div>
                  </section>

                  {/* STICKY BULK ACTION BAR */}
                  {selectedIds.length > 0 && (
                    <section
                      aria-label="Aksi massal produk terpilih"
                      className="sticky top-[72px] z-20 bg-[#1E3A8A] text-white rounded-2xl p-3.5 sm:px-5 shadow-lg border border-[#2563EB] flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-xl bg-[#2563EB] text-white font-display font-bold text-sm font-mono-tabular">
                          {selectedIds.length}
                        </span>
                        <div>
                          <p className="text-sm font-bold leading-tight">
                            {selectedIds.length} Produk Dipilih
                          </p>
                          <p className="text-[11px] text-[#BFDBFE]">
                            Pilih aksi massal di kanan atau tekan Esc untuk batal
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setBulkRestockQty('10');
                            setBulkRestockOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#2563EB] hover:bg-[#3B82F6] text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <PackagePlus className="w-3.5 h-3.5" />
                          <span>Pesan Kulakan Massal</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setBulkMarginPercent('15');
                            setBulkMarginOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <TrendingUp className="w-3.5 h-3.5" />
                          <span>Ubah Margin &amp; Harga</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setBulkCategoryOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>Pindahkan Kategori</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setBarcodeInitialIds(selectedIds);
                            setSubView('barcode');
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                          <Barcode className="w-3.5 h-3.5" />
                          <span>Cetak Barcode</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setBulkDeleteOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white text-xs font-semibold transition-colors cursor-pointer"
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
                          <span>Batal</span>
                        </button>
                      </div>
                    </section>
                  )}

                  {/* Inventory Product Table */}
                  <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs sm:text-sm">
                        <thead>
                          <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] font-bold uppercase tracking-wider border-b border-[#E2E8F0]">
                            <th className="py-3.5 px-4 w-11 text-center">
                              <input
                                type="checkbox"
                                checked={allPageSelected}
                                onChange={toggleSelectAllOnPage}
                                aria-label="Pilih semua produk di halaman ini"
                                className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                              />
                            </th>
                            <th className="py-3.5 px-4">Produk &amp; SKU</th>
                            <th className="py-3.5 px-4">Kategori &amp; Rak</th>
                            <th className="py-3.5 px-4 text-right">Harga Modal</th>
                            <th className="py-3.5 px-4 text-right">
                              Harga Jual &amp; Margin
                            </th>
                            <th className="py-3.5 px-4 text-center">Stok Etalase</th>
                            <th className="py-3.5 px-4 text-center">Status</th>
                            <th className="py-3.5 px-4 text-right">Aksi Cepat</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F1F5F9]">
                          {paginatedProducts.map((product) => {
                            const isChecked = selectedIds.includes(product.id);
                            const visual = getCategoryVisual(product.category);
                            const CategoryIcon = visual.Icon;
                            const cost =
                              product.costPrice ?? Math.round(product.price * 0.88);
                            const marginRp = product.price - cost;
                            const marginPct =
                              cost > 0 ? Math.round((marginRp / cost) * 100) : 0;
                            const minThreshold = product.minStock ?? 5;
                            const stockState =
                              product.stock === 0
                                ? 'empty'
                                : product.stock <= minThreshold
                                ? 'low'
                                : 'safe';

                            return (
                              <tr
                                key={product.id}
                                className={`transition-colors ${
                                  isChecked
                                    ? 'bg-[#EFF6FF]/60'
                                    : 'hover:bg-[#F8FAFC]'
                                }`}
                              >
                                <td className="py-3.5 px-4 text-center">
                                  <input
                                    type="checkbox"
                                    checked={isChecked}
                                    onChange={() => toggleSelectOne(product.id)}
                                    aria-label={`Pilih ${product.name}`}
                                    className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                                  />
                                </td>

                                <td className="py-3.5 px-4 min-w-[230px]">
                                  <div className="flex items-center gap-3">
                                    {product.imagePreviewUrl ? (
                                      <img
                                        src={product.imagePreviewUrl}
                                        alt={product.name}
                                        className="w-10 h-10 rounded-xl object-cover border border-[#E2E8F0] shrink-0"
                                      />
                                    ) : (
                                      <div
                                        className={`w-10 h-10 rounded-xl ${visual.bg} ${visual.text} border border-[#E2E8F0]/70 flex items-center justify-center shrink-0`}
                                      >
                                        <CategoryIcon
                                          className="w-5 h-5"
                                          aria-hidden="true"
                                        />
                                      </div>
                                    )}
                                    <div className="min-w-0">
                                      <p className="font-bold text-[#0F172A] leading-snug truncate">
                                        {product.name}
                                      </p>
                                      <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[#64748B] font-mono-tabular">
                                        <span>{product.sku}</span>
                                        <span>•</span>
                                        <span>{product.unit}</span>
                                        {product.sellInPos === false && (
                                          <span className="px-1.5 py-0.2 rounded bg-[#FEF2F2] text-[#DC2626] font-sans font-semibold">
                                            Non-POS
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 min-w-[150px]">
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A] text-[11px] font-bold">
                                    {product.categoryLabel}
                                  </span>
                                  <p className="text-[11px] text-[#64748B] mt-1 truncate max-w-[170px]">
                                    {product.shelfLocation ?? 'Etalase Utama'}
                                  </p>
                                </td>

                                <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono-tabular text-[#64748B] font-medium">
                                  {formatRupiah(cost)}
                                </td>

                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <p className="font-display font-bold font-mono-tabular text-[#1E3A8A]">
                                    {formatRupiah(product.price)}
                                  </p>
                                  <p className="text-[11px] font-mono-tabular text-[#16A34A] font-semibold">
                                    +{formatRupiah(marginRp)} (+{marginPct}%)
                                  </p>
                                </td>

                                <td className="py-3.5 px-4">
                                  <div className="flex items-center justify-center">
                                    <div className="inline-flex items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-0.5">
                                      <button
                                        type="button"
                                        disabled={product.stock <= 0}
                                        onClick={() =>
                                          adjustProductStock(
                                            product.id,
                                            -1,
                                            'opname',
                                            'Penyesuaian cepat dari daftar produk',
                                            'OPN'
                                          )
                                        }
                                        aria-label={`Kurangi stok ${product.name}`}
                                        className="w-7 h-7 rounded-lg hover:bg-white text-[#64748B] hover:text-[#2563EB] flex items-center justify-center disabled:opacity-35 cursor-pointer"
                                      >
                                        <Minus className="w-3.5 h-3.5" />
                                      </button>
                                      <span className="min-w-[44px] text-center font-display font-bold font-mono-tabular text-xs sm:text-sm text-[#0F172A] px-1">
                                        {product.stock}
                                      </span>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          adjustProductStock(
                                            product.id,
                                            1,
                                            'restock',
                                            'Tambah stok cepat dari daftar produk',
                                            'KULAK'
                                          )
                                        }
                                        aria-label={`Tambah stok ${product.name}`}
                                        className="w-7 h-7 rounded-lg hover:bg-white text-[#64748B] hover:text-[#2563EB] flex items-center justify-center cursor-pointer"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                </td>

                                <td className="py-3.5 px-4 text-center whitespace-nowrap">
                                  {stockState === 'safe' && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] text-[11px] font-bold">
                                      <Check className="w-3 h-3" />
                                      Aman
                                    </span>
                                  )}
                                  {stockState === 'low' && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] text-[11px] font-bold">
                                      Menipis
                                    </span>
                                  )}
                                  {stockState === 'empty' && (
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[11px] font-bold">
                                      Stok Habis
                                    </span>
                                  )}
                                </td>

                                <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setRestockModalProduct(product);
                                        setRestockQtyInput('12');
                                        setRestockNoteInput(
                                          `Restock ${product.name}`
                                        );
                                      }}
                                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#DBEAFE] text-[#1E3A8A] text-xs font-semibold cursor-pointer"
                                    >
                                      <PackagePlus className="w-3.5 h-3.5 text-[#2563EB]" />
                                      <span>Kulak</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingProduct(product);
                                        setSubView('form');
                                      }}
                                      title="Edit Produk"
                                      aria-label={`Edit ${product.name}`}
                                      className="p-2 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#475569] hover:text-[#2563EB] cursor-pointer"
                                    >
                                      <Edit3 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setBarcodeInitialIds([product.id]);
                                        setSubView('barcode');
                                      }}
                                      title="Cetak Label Barcode"
                                      aria-label={`Cetak barcode ${product.name}`}
                                      className="p-2 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#475569] hover:text-[#2563EB] cursor-pointer"
                                    >
                                      <Tag className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}

                          {paginatedProducts.length === 0 && (
                            <tr>
                              <td
                                colSpan={8}
                                className="py-10 text-center text-sm text-[#64748B]"
                              >
                                Tidak ada produk yang cocok dengan filter atau
                                kata kunci saat ini.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>

                    {/* Pagination Footer */}
                    <div className="px-4 py-3 bg-[#F8FAFC] border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#64748B]">
                      <div className="flex items-center gap-3 flex-wrap">
                        <span>
                          Menampilkan{' '}
                          <strong className="text-[#0F172A] font-mono-tabular">
                            {filteredProducts.length === 0
                              ? 0
                              : (safePage - 1) * pageSize + 1}
                            –
                            {Math.min(
                              safePage * pageSize,
                              filteredProducts.length
                            )}
                          </strong>{' '}
                          dari{' '}
                          <strong className="text-[#0F172A] font-mono-tabular">
                            {filteredProducts.length}
                          </strong>{' '}
                          produk
                        </span>
                        <label className="inline-flex items-center gap-1.5">
                          <span>Tampilkan:</span>
                          <select
                            aria-label="Jumlah baris per halaman"
                            value={pageSize}
                            onChange={(e) => setPageSize(Number(e.target.value))}
                            className="h-8 px-2 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A]"
                          >
                            <option value={8}>8</option>
                            <option value={20}>20</option>
                            <option value={50}>50</option>
                          </select>
                        </label>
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
                          (pageNum) => (
                            <button
                              key={pageNum}
                              type="button"
                              onClick={() => setCurrentPage(pageNum)}
                              className={`w-8 h-8 rounded-lg text-xs font-bold font-mono-tabular cursor-pointer ${
                                pageNum === safePage
                                  ? 'bg-[#2563EB] text-white'
                                  : 'bg-white border border-[#E2E8F0] text-[#475569] hover:bg-[#EFF6FF]'
                              }`}
                            >
                              {pageNum}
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
                  </section>
                </>
              )}

              {/* Bottom 3 Quick-Guide Cards */}
              <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <button
                  type="button"
                  onClick={() => setSubView('mutations')}
                  className="text-left bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#2563EB] p-4 shadow-xs flex items-start gap-3 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                    <History className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-[#0F172A]">
                      Audit Mutasi &amp; Opname Stok
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                      Setiap penjualan POS dan kulakan tercatat otomatis pada log
                      riwayat mutasi cabang.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setBarcodeInitialIds(undefined);
                    setSubView('barcode');
                  }}
                  className="text-left bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#2563EB] p-4 shadow-xs flex items-start gap-3 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                    <Barcode className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-[#0F172A]">
                      Cetak Label Harga Rak Thermal
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                      Dukung ukuran gulungan thermal 50x30mm hingga stiker A4 T&amp;J
                      108 siap tempel.
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('pos')}
                  className="text-left bg-white rounded-2xl border border-[#E2E8F0] hover:border-[#2563EB] p-4 shadow-xs flex items-start gap-3 transition-colors cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-display text-sm font-bold text-[#0F172A]">
                      Sinkron Langsung ke Kasir POS
                    </p>
                    <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed">
                      Harga jual baru dan stok kulakan langsung tampil di terminal
                      Mesin Kasir POS.
                    </p>
                  </div>
                </button>
              </section>
            </div>
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-white border-t border-[#E2E8F0] py-4 mt-6">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>
            WARUNG POS • Manajemen Katalog &amp; Stok Cabang {outletCode}
          </span>
          <span>© 2026 WARUNG POS. Simulasi Frontend.</span>
        </div>
      </footer>

      {/* Quick Single Restock Modal */}
      <Modal
        open={restockModalProduct !== null}
        onClose={() => setRestockModalProduct(null)}
        title={
          restockModalProduct
            ? `Kulakan / Tambah Stok: ${restockModalProduct.name}`
            : 'Restock Produk'
        }
        description="Stok masuk akan langsung menambah jumlah etalase dan tercatat di Riwayat Mutasi."
      >
        {restockModalProduct && (
          <form onSubmit={handleConfirmSingleRestock} className="space-y-4">
            <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between text-xs">
              <span className="text-[#64748B]">Stok Etalase Saat Ini</span>
              <span className="font-display font-bold text-[#1E3A8A] font-mono-tabular">
                {restockModalProduct.stock} {restockModalProduct.unit}
              </span>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#0F172A] block">
                Jumlah Barang Masuk ({restockModalProduct.unit})
              </label>
              <input
                type="number"
                min={1}
                value={restockQtyInput}
                onChange={(e) => setRestockQtyInput(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-display font-bold font-mono-tabular text-base text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                required
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#0F172A] block">
                Catatan Kulakan / Nama Agen
              </label>
              <input
                type="text"
                value={restockNoteInput}
                onChange={(e) => setRestockNoteInput(e.target.value)}
                className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRestockModalProduct(null)}
              >
                Batal
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Simpan Stok Masuk
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Bulk Restock Modal */}
      <Modal
        open={bulkRestockOpen}
        onClose={() => setBulkRestockOpen(false)}
        title={`Pesan Kulakan Massal (${selectedIds.length} Produk)`}
        description="Tambahkan stok masuk secara serentak untuk seluruh produk yang dicentang."
      >
        <form onSubmit={handleBulkRestockSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#0F172A] block">
              Tambahan Stok per Produk
            </label>
            <input
              type="number"
              min={1}
              value={bulkRestockQty}
              onChange={(e) => setBulkRestockQty(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-display font-bold font-mono-tabular text-base text-[#0F172A]"
              required
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBulkRestockOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Terapkan Kulakan Massal
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Margin Modal */}
      <Modal
        open={bulkMarginOpen}
        onClose={() => setBulkMarginOpen(false)}
        title={`Ubah Margin & Harga Jual (${selectedIds.length} Produk)`}
        description="Harga jual dihitung ulang dari harga modal dikalikan target margin (%) dan dibulatkan ke Rp 100 terdekat."
      >
        <form onSubmit={handleBulkMarginSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#0F172A] block">
              Target Persentase Margin (%)
            </label>
            <div className="flex items-center gap-2">
              <input
                type="number"
                step="0.5"
                min={1}
                max={200}
                value={bulkMarginPercent}
                onChange={(e) => setBulkMarginPercent(e.target.value)}
                className="flex-1 h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-display font-bold font-mono-tabular text-base text-[#0F172A]"
                required
              />
              {[10, 15, 20].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => setBulkMarginPercent(String(pct))}
                  className="h-11 px-3 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A] text-xs font-bold cursor-pointer"
                >
                  {pct}%
                </button>
              ))}
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBulkMarginOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Terapkan Margin
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Category Modal */}
      <Modal
        open={bulkCategoryOpen}
        onClose={() => setBulkCategoryOpen(false)}
        title={`Pindahkan Kategori (${selectedIds.length} Produk)`}
        description="Pilih kategori tujuan untuk produk yang dipilih."
      >
        <form onSubmit={handleBulkCategorySubmit} className="space-y-4">
          <select
            value={bulkTargetCategory}
            onChange={(e) =>
              setBulkTargetCategory(e.target.value as PosProductCategory)
            }
            className="w-full h-11 px-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-semibold text-[#0F172A]"
          >
            <option value="Sembako">Sembako</option>
            <option value="Makanan">Makanan</option>
            <option value="Minuman">Minuman</option>
            <option value="Bumbu">Bumbu</option>
            <option value="Rumah Tangga">Rumah Tangga</option>
            <option value="Rokok">Rokok</option>
          </select>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setBulkCategoryOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Pindahkan Sekarang
            </Button>
          </div>
        </form>
      </Modal>

      {/* Bulk Delete Modal */}
      <Modal
        open={bulkDeleteOpen}
        onClose={() => setBulkDeleteOpen(false)}
        title={`Hapus ${selectedIds.length} Produk Terpilih?`}
        description="Produk yang dihapus akan hilang dari daftar stok maupun katalog Mesin Kasir POS."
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
              onClick={handleBulkDeleteConfirm}
            >
              Ya, Hapus Produk
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#64748B]">
          Tindakan ini akan menghapus{' '}
          <strong className="text-[#0F172A]">{selectedIds.length} item</strong>{' '}
          dari katalog cabang aktif.
        </p>
      </Modal>

      {/* Clear Catalog Confirm Modal */}
      <Modal
        open={clearCatalogOpen}
        onClose={() => setClearCatalogOpen(false)}
        title="Kosongkan Semua Produk Katalog?"
        description="Berguna untuk memulai katalog baru dari awal atau melihat tampilan Empty State. Anda dapat memuat ulang contoh produk kapan saja."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setClearCatalogOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                clearAllProducts();
                setSelectedIds([]);
                setClearCatalogOpen(false);
              }}
            >
              Ya, Kosongkan Katalog
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#64748B]">
          Seluruh {products.length} produk di daftar akan dikosongkan sementara.
        </p>
      </Modal>

      {/* Simulated CSV Import Modal */}
      <Modal
        open={csvImportModalOpen}
        onClose={() => setCsvImportModalOpen(false)}
        title="Impor Katalog Produk (CSV / Excel)"
        description="Gunakan templat contoh produk warung untuk langsung mengisi katalog SKU Anda."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCsvImportModalOpen(false)}
            >
              Tutup
            </Button>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<FileSpreadsheet className="w-4 h-4" />}
              onClick={() => {
                loadSampleProducts();
                setCsvImportModalOpen(false);
                setFeedback({
                  tone: 'success',
                  text: 'Impor simulasi selesai: 12 produk sembako warung berhasil ditambahkan.',
                });
              }}
            >
              Impor 12 Contoh Produk
            </Button>
          </>
        }
      >
        <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2 text-xs text-[#64748B]">
          <p className="font-bold text-[#0F172A]">
            Format Kolom Didukung:
          </p>
          <p className="font-mono-tabular text-[11px] text-[#1E3A8A]">
            SKU, Nama Produk, Kategori, Satuan, Harga Modal, Harga Jual, Stok
          </p>
          <p>
            Klik tombol di bawah untuk menjalankan simulasi impor 12 produk
            harian warung.
          </p>
        </div>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Keluar dari Sesi Produk & Stok?"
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

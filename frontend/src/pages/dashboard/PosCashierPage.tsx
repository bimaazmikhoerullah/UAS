import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Barcode,
  Camera,
  CheckCircle2,
  ChevronRight,
  Cigarette,
  Coffee,
  Droplets,
  Flame,
  LogOut,
  Minus,
  Package,
  PauseCircle,
  Plus,
  Printer,
  ReceiptText,
  RefreshCw,
  Search,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Tag,
  Trash2,
  User,
  UserPlus,
  Users,
  Utensils,
  Wallet,
  X,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { ApiError } from '@/src/lib/api';
import {
  CartItem,
  MemberCustomer,
  PosPaymentMethod,
  PosProduct,
  PosProductCategory,
} from '@/src/types/pos';
import { BrandLogo } from '@/src/components/auth/BrandLogo';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { Modal } from '@/src/components/ui/Modal';
import { formatRupiah } from '@/src/utils/validation';
import { useNetworkStatus } from '@/src/hooks/useNetworkStatus';
import { NetworkStatusIndicator } from '@/src/components/dashboard/NetworkStatusIndicator';
import {
  PosPaymentModal,
  PosPaymentSuccessPayload,
} from '@/src/components/pos/PosPaymentModal';

type CategoryFilter = 'Semua' | PosProductCategory;

const CATEGORY_TABS: { key: CategoryFilter; label: string }[] = [
  { key: 'Semua', label: 'Semua Produk' },
  { key: 'Makanan', label: 'Makanan & Snack' },
  { key: 'Minuman', label: 'Minuman Dingin' },
  { key: 'Sembako', label: 'Sembako & Beras' },
  { key: 'Bumbu', label: 'Bumbu Dapur' },
  { key: 'Rumah Tangga', label: 'Rumah Tangga' },
  { key: 'Rokok', label: 'Rokok & Korek' },
];

function getProductVisual(category: PosProductCategory): {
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

function getMethodLabel(method: PosPaymentMethod): string {
  switch (method) {
    case 'cash':
      return 'Tunai (Cash)';
    case 'qris':
      return 'QRIS';
    case 'edc':
      return 'EDC / Debit';
    case 'kasbon':
      return 'Kasbon Member';
  }
}

export const PosCashierPage: React.FC = () => {
  const {
    profile,
    selectedOutlet,
    products,
    customers,
    adjustProductStock,
    recordPosSale,
    submitPosSale,
    awardCustomerPurchase,
    navigate,
    resetAllDemoState,
    uiState,
    updateUiState,
    appDataReady,
  } = usePosFlow();

  const network = useNetworkStatus();
  const searchInputRef = useRef<HTMLInputElement>(null);

  const [orderSeq, setOrderSeq] = useState<number>(42);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] = useState<CategoryFilter>('Semua');

  const [cart, setCart] = useState<CartItem[]>(() => {
    const inStock = products.filter((p) => p.sellInPos !== false && p.stock > 0);
    if (inStock.length === 0) return [];
    const preferred = ['prd-1', 'prd-2', 'prd-4']
      .map((id) => inStock.find((p) => p.id === id))
      .filter((p): p is PosProduct => Boolean(p));
    const seed = preferred.length > 0 ? preferred : inStock.slice(0, 3);
    return seed.map((product) => ({
      product,
      quantity: product.id === 'prd-2' ? Math.min(5, product.stock) : 1,
    }));
  });

  const walkinMember = useMemo(
    () => customers.find((c) => c.id === 'mem-walkin') ?? customers[0],
    [customers]
  );

  const [selectedMemberId, setSelectedMemberId] = useState<string>(
    () => walkinMember.id
  );
  const selectedMember = useMemo(
    () => customers.find((c) => c.id === selectedMemberId) ?? walkinMember,
    [customers, selectedMemberId, walkinMember]
  );
  const [voucherCode, setVoucherCode] = useState<string>('MEMBER-WARUNG-5%');
  const [voucherApplied, setVoucherApplied] = useState<boolean>(true);
  const [taxEnabled, setTaxEnabled] = useState<boolean>(false);
  const [heldCart, setHeldCart] = useState<{
    orderNumber: string;
    items: CartItem[];
    member: MemberCustomer;
  } | null>(null);

  const storedPos = uiState.pos as
    | { orderSeq?: number; heldCart?: typeof heldCart; cart?: CartItem[] }
    | undefined;
  const posHydratedRef = useRef(false);
  // Kunci idempotency satu percobaan bayar: dibuat sekali per isi keranjang,
  // dipakai ulang saat retry setelah kegagalan jaringan agar server tidak
  // mencatat transaksi ganda, dan direset begitu keranjang/member/pajak berubah.
  const paymentIdempotencyKeyRef = useRef<string | null>(null);
  const paymentInFlightRef = useRef(false);

  useEffect(() => {
    if (!appDataReady || posHydratedRef.current || !storedPos) return;
    posHydratedRef.current = true;
    if (typeof storedPos.orderSeq === 'number') setOrderSeq(storedPos.orderSeq);
    if (storedPos.heldCart) setHeldCart(storedPos.heldCart);
    if (Array.isArray(storedPos.cart)) setCart(storedPos.cart);
  }, [appDataReady, storedPos]);

  useEffect(() => {
    if (!appDataReady) return;
    updateUiState({ pos: { orderSeq, heldCart, cart } });
  }, [appDataReady, orderSeq, heldCart, cart, updateUiState]);

  const [statusFeedback, setStatusFeedback] = useState<{
    tone: 'info' | 'success' | 'warning' | 'danger';
    text: string;
  } | null>(null);

  // Modals
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [receiptResult, setReceiptResult] = useState<{
    orderNumber: string;
    payload: PosPaymentSuccessPayload;
  } | null>(null);

  const orderNumber = `#ORD-20261113-${String(orderSeq).padStart(4, '0')}`;
  const outletName = selectedOutlet?.name ?? 'Warung Kopi Nusantara — Sudirman';

  const posCatalogProducts = useMemo(
    () => products.filter((p) => p.sellInPos !== false),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posCatalogProducts.filter((p) => {
      const catOk = selectedCategory === 'Semua' || p.category === selectedCategory;
      const queryOk =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q);
      return catOk && queryOk;
    });
  }, [posCatalogProducts, searchQuery, selectedCategory]);

  const filteredMembers = useMemo(() => {
    const q = memberSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        (m.phone && m.phone.toLowerCase().includes(q)) ||
        (m.code && m.code.toLowerCase().includes(q))
    );
  }, [customers, memberSearch]);

  const addToCart = useCallback((product: PosProduct) => {
    if (product.stock <= 0) {
      setStatusFeedback({
        tone: 'warning',
        text: `Stok "${product.name}" sedang habis. Tambah stok di menu Produk & Stok terlebih dahulu.`,
      });
      return;
    }
    setStatusFeedback(null);
    setCart((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  }, []);

  const updateQty = useCallback((productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.product.id === productId
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((productId: string) => {
    setCart((prev) => prev.filter((item) => item.product.id !== productId));
  }, []);

  const subtotal = useMemo(
    () => cart.reduce((sum, item) => sum + item.product.price * item.quantity, 0),
    [cart]
  );

  const effectiveDiscountRate = useMemo(() => {
    if (selectedMember.discountRate > 0) return selectedMember.discountRate;
    if (voucherApplied && voucherCode.trim().toUpperCase().includes('5%')) return 0.05;
    return 0;
  }, [selectedMember.discountRate, voucherApplied, voucherCode]);

  const discountAmount = Math.round(subtotal * effectiveDiscountRate);
  // PPN 11% dihitung sama dengan backend: floor((subtotal - diskon) * 11%).
  const taxAmount = taxEnabled
    ? Math.floor(Math.max(0, subtotal - discountAmount) * (11 / 100))
    : 0;
  const grandTotal = Math.max(0, subtotal - discountAmount + taxAmount);
  const cartFingerprint = useMemo(
    () =>
      JSON.stringify({
        items: cart.map((item) => [item.product.id, item.quantity]),
        member: selectedMemberId,
        discountAmount,
        taxEnabled,
      }),
    [cart, selectedMemberId, discountAmount, taxEnabled]
  );
  const paymentKeyFingerprintRef = useRef<string>('');

  useEffect(() => {
    if (paymentKeyFingerprintRef.current !== cartFingerprint) {
      paymentKeyFingerprintRef.current = cartFingerprint;
      paymentIdempotencyKeyRef.current = null;
    }
  }, [cartFingerprint]);

  const totalPcs = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const handleHoldOrder = useCallback(() => {
    if (cart.length === 0) {
      setStatusFeedback({
        tone: 'warning',
        text: 'Keranjang masih kosong. Tambahkan produk terlebih dahulu sebelum menahan pesanan.',
      });
      return;
    }
    setHeldCart({
      orderNumber,
      items: cart,
      member: selectedMember,
    });
    setCart([]);
    setSelectedMemberId(walkinMember.id);
    setOrderSeq((n) => n + 1);
    setStatusFeedback({
      tone: 'info',
      text: `Pesanan ${orderNumber} berhasil disimpan ke antrean Tahan.`,
    });
  }, [cart, orderNumber, selectedMember, walkinMember.id]);

  const handleResumeHeldOrder = () => {
    if (!heldCart) return;
    setCart(heldCart.items);
    setSelectedMemberId(heldCart.member.id);
    setHeldCart(null);
    setStatusFeedback({
      tone: 'success',
      text: `Pesanan ${heldCart.orderNumber} dipulihkan kembali ke keranjang aktif.`,
    });
  };

  const handleOpenPayment = useCallback(() => {
    if (cart.length === 0) {
      setStatusFeedback({
        tone: 'warning',
        text: 'Keranjang belanja masih kosong. Pilih produk dari katalog terlebih dahulu.',
      });
      return;
    }
    setStatusFeedback(null);
    setPaymentModalOpen(true);
  }, [cart.length]);

  const handleCompletePayment = async (payload: PosPaymentSuccessPayload) => {
    if (paymentInFlightRef.current) return;
    paymentInFlightRef.current = true;
    try {
      const saleResult = await submitPosSale(cart, payload.amountPaid, payload.method, {
        cashReceived: payload.cashReceived,
        discountAmount,
        applyTax: taxEnabled,
        idempotencyKey:
          paymentIdempotencyKeyRef.current ??
          (paymentIdempotencyKeyRef.current =
            typeof crypto !== 'undefined' && 'randomUUID' in crypto
              ? crypto.randomUUID()
              : `pos-${Date.now()}-${Math.floor(Math.random() * 1e9)}`),
      });

      // Angka resmi dari backend menang atas hitungan pratinjau di sini.
      const chargedTotal = saleResult?.totalPrice ?? payload.amountPaid;
      recordPosSale(chargedTotal, payload.method);
      awardCustomerPurchase(selectedMember.id, chargedTotal);
      cart.forEach((item) => {
        adjustProductStock(
          item.product.id,
          -item.quantity,
          'sale',
          `Penjualan Kasir POS ${orderNumber}`,
          'TRX'
        );
      });
      paymentIdempotencyKeyRef.current = null;
      setPaymentModalOpen(false);
      setReceiptResult({
        orderNumber,
        payload,
      });
    } catch (error) {
      // Backend menolak: transaksi tidak ditampilkan sebagai berhasil,
      // modal pembayaran tetap terbuka untuk diperbaiki/dicoba lagi
      // (retry memakai idempotency key yang sama).
      setStatusFeedback({
        tone: 'danger',
        text:
          error instanceof ApiError
            ? error.message
            : 'Transaksi gagal disimpan ke server. Silakan coba lagi.',
      });
    } finally {
      paymentInFlightRef.current = false;
    }
  };

  const handleStartNewOrder = () => {
    setReceiptResult(null);
    setCart([]);
    setSelectedMemberId(walkinMember.id);
    setOrderSeq((n) => n + 1);
    setStatusFeedback({
      tone: 'success',
      text: 'Transaksi selesai dicatat. Terminal kasir siap untuk pesanan berikutnya.',
    });
  };

  // Keyboard shortcuts: F2 search, F7 hold, F8 pay
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (paymentModalOpen || memberModalOpen || receiptResult || clearConfirmOpen) {
        return;
      }
      if (e.key === 'F2') {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (e.key === 'F7') {
        e.preventDefault();
        handleHoldOrder();
      } else if (e.key === 'F8') {
        e.preventDefault();
        handleOpenPayment();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    paymentModalOpen,
    memberModalOpen,
    receiptResult,
    clearConfirmOpen,
    handleHoldOrder,
    handleOpenPayment,
  ]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Fixed Header (Preserving NetworkStatusIndicator) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-[1600px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" tone="dark" />
            <span className="hidden lg:inline text-xs text-[#64748B] border-l border-[#E2E8F0] pl-3 truncate">
              {outletName}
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
              onClick={() => navigate('onboarding/select-outlet')}
              className="hidden sm:inline-flex"
            >
              Ganti Cabang
            </Button>

            <div className="hidden md:flex items-center gap-2.5 pl-2 border-l border-[#E2E8F0]">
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
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main POS Workspace */}
      <main className="flex-1 max-w-[1600px] w-full mx-auto px-3 sm:px-6 py-3 sm:py-4 flex flex-col gap-3">
        {/* Preserved Network Disconnection / Recovery Alerts */}
        {!network.isOnline && (
          <Alert variant="danger" title="Koneksi ke Layanan Backend Terputus">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-0.5">
              <p className="text-xs sm:text-sm">
                {network.isSimulatedOffline
                  ? 'Simulasi offline aktif: koneksi ke layanan backend terputus sementara. Transaksi tetap dapat dicatat secara lokal.'
                  : 'Tidak dapat menghubungi layanan backend WARUNG POS. Periksa koneksi internet Anda.'}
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
                Layanan backend WARUNG POS kembali terjangkau dan siap melanjutkan
                sinkronisasi transaksi.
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

        {statusFeedback && (
          <Alert variant={statusFeedback.tone}>{statusFeedback.text}</Alert>
        )}

        {/* Top Utility & Meta POS Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#E2E8F0] p-3 rounded-2xl shadow-xs">
          {/* Left: Back to Dashboard & Active Bill Info */}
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

            <div className="h-6 w-px bg-[#E2E8F0] hidden sm:block" />

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono-tabular text-xs sm:text-sm font-bold text-[#0F172A]">
                  {orderNumber}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-semibold">
                  Kasir Aktif
                </span>
              </div>
              <p className="text-xs text-[#64748B] truncate">
                {profile.fullName} (Shift Pagi)
              </p>
            </div>
          </div>

          {/* Center: Fast Barcode & Search Input */}
          <div className="flex-1 min-w-[240px] max-w-xl">
            <div className="relative flex items-center">
              <Barcode
                className="w-4 h-4 text-[#64748B] absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama barang, SKU, atau scan barcode..."
                aria-label="Cari produk atau scan barcode"
                className="w-full min-h-[42px] pl-10 pr-24 py-2 rounded-xl bg-[#F8FAFC] focus:bg-white border border-[#E2E8F0] focus:border-[#2563EB] text-sm text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none transition-colors"
              />
              <div className="absolute right-2 flex items-center gap-1.5">
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    aria-label="Hapus pencarian"
                    className="p-1 rounded-md text-[#64748B] hover:text-[#0F172A] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
                <kbd className="hidden md:inline-flex px-1.5 py-0.5 text-[11px] font-mono-tabular font-semibold bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] rounded">
                  F2
                </kbd>
                <button
                  type="button"
                  onClick={() => {
                    const firstInStock = posCatalogProducts.find((p) => p.stock > 0);
                    if (!firstInStock) {
                      setStatusFeedback({
                        tone: 'warning',
                        text: 'Belum ada produk berstok siap pindai di katalog POS.',
                      });
                      return;
                    }
                    addToCart(firstInStock);
                    setStatusFeedback({
                      tone: 'info',
                      text: `Barcode terbaca: ${firstInStock.name} ditambahkan ke keranjang.`,
                    });
                  }}
                  title="Simulasi Scan Barcode"
                  className="p-1.5 rounded-lg hover:bg-[#EFF6FF] text-[#2563EB] cursor-pointer"
                >
                  <Camera className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>

          {/* Right: Customer / Member Indicator */}
          <div className="flex items-center gap-2 shrink-0">
            {heldCart && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<PauseCircle className="w-3.5 h-3.5 text-[#D97706]" />}
                onClick={handleResumeHeldOrder}
              >
                Lanjut {heldCart.orderNumber}
              </Button>
            )}

            <div className="hidden xl:flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="leading-tight">
                <p className="text-xs font-bold text-[#0F172A] truncate max-w-[140px]">
                  {selectedMember.name}
                </p>
                <p className="text-[11px] font-medium text-[#2563EB]">
                  {selectedMember.tier === 'Walk-in'
                    ? 'Walk-in Customer'
                    : `${selectedMember.tier} Member · Diskon ${Math.round(
                        selectedMember.discountRate * 100
                      )}%`}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<UserPlus className="w-3.5 h-3.5" />}
              onClick={() => setMemberModalOpen(true)}
            >
              Pilih Member
            </Button>
          </div>
        </section>

        {/* Main POS Split Workspace */}
        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Workspace: Catalog & Fast Filter (~65%) */}
          <section className="lg:col-span-7 xl:col-span-8 bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col gap-3.5 lg:min-h-[600px]">
            {/* Category Filter Tabs */}
            <div
              role="tablist"
              aria-label="Kategori produk warung"
              className="flex items-center gap-2 overflow-x-auto pb-1"
            >
              {CATEGORY_TABS.map((tab) => {
                const active = selectedCategory === tab.key;
                return (
                  <button
                    key={tab.key}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedCategory(tab.key)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#2563EB] text-white shadow-xs'
                        : 'bg-[#F8FAFC] text-[#64748B] hover:text-[#1E3A8A] hover:bg-[#EFF6FF] border border-[#E2E8F0]'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>

            {/* Product Grid Canvas */}
            {filteredProducts.length === 0 ? (
              <div className="flex-1 flex flex-col items-center justify-center py-14 text-center space-y-2">
                <Search className="w-8 h-8 text-[#94A3B8]" aria-hidden="true" />
                <p className="text-sm font-bold text-[#0F172A]">
                  Produk tidak ditemukan
                </p>
                <p className="text-xs text-[#64748B] max-w-sm">
                  Tidak ada barang yang cocok dengan kata kunci atau kategori
                  tersebut.
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('Semua');
                  }}
                >
                  Tampilkan Semua Produk
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3">
                {filteredProducts.map((product) => {
                  const visual = getProductVisual(product.category);
                  const ProductIcon = visual.Icon;

                  return (
                    <button
                      key={product.id}
                      type="button"
                      onClick={() => addToCart(product)}
                      className="group text-left bg-white hover:bg-[#EFF6FF]/50 rounded-xl border border-[#E2E8F0] hover:border-[#2563EB] p-3 transition-all shadow-xs hover:shadow-sm flex flex-col justify-between gap-2.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
                    >
                      <div>
                        <div
                          className={`relative w-full h-24 rounded-lg ${visual.bg} border border-[#E2E8F0]/60 flex items-center justify-center mb-2.5 overflow-hidden`}
                        >
                          {product.imagePreviewUrl ? (
                            <img
                              src={product.imagePreviewUrl}
                              alt={product.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-200"
                            />
                          ) : (
                            <ProductIcon
                              className={`w-9 h-9 ${visual.text} group-hover:scale-110 transition-transform duration-200`}
                              aria-hidden="true"
                            />
                          )}
                          {product.stock <= 0 ? (
                            <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[10px] font-bold">
                              Habis
                            </span>
                          ) : product.badge ? (
                            <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-md bg-white/95 border border-[#DBEAFE] text-[#1E3A8A] text-[10px] font-bold">
                              {product.badge}
                            </span>
                          ) : null}
                          <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-white/90 text-[10px] font-mono-tabular text-[#64748B]">
                            {product.sku.slice(-4)}
                          </span>
                        </div>

                        <p className="text-[11px] font-medium text-[#64748B]">
                          {product.categoryLabel}
                        </p>
                        <h3 className="font-display text-sm font-bold text-[#0F172A] group-hover:text-[#1E3A8A] line-clamp-2 leading-snug mt-0.5">
                          {product.name}
                        </h3>
                      </div>

                      <div className="pt-2 border-t border-[#F1F5F9] flex items-end justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-display text-sm sm:text-base font-extrabold text-[#2563EB] font-mono-tabular">
                            {formatRupiah(product.price)}
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            Stok: {product.stock} {product.unit}
                          </p>
                        </div>

                        <span
                          className="w-8 h-8 rounded-lg bg-[#EFF6FF] group-hover:bg-[#2563EB] text-[#2563EB] group-hover:text-white flex items-center justify-center transition-colors shrink-0"
                          aria-hidden="true"
                        >
                          <Plus className="w-4 h-4" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Quick Helper Bar */}
            <div className="mt-auto pt-3 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                  <kbd className="font-mono-tabular font-bold text-[#0F172A]">
                    F2
                  </kbd>
                  <span>Cari / Barcode</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                  <kbd className="font-mono-tabular font-bold text-[#0F172A]">
                    F7
                  </kbd>
                  <span>Tahan Order</span>
                </span>
                <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#F8FAFC] border border-[#E2E8F0]">
                  <kbd className="font-mono-tabular font-bold text-[#0F172A]">
                    F8
                  </kbd>
                  <span>Bayar</span>
                </span>
              </div>
              <span className="inline-flex items-center gap-1 text-[#2563EB] font-medium">
                <Coffee className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Katalog Warung Aktif ({posCatalogProducts.length} SKU)</span>
              </span>
            </div>
          </section>

          {/* Right Workspace: Cart, Breakdown & Instant Checkout (~35%) */}
          <aside className="lg:col-span-5 xl:col-span-4 bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex flex-col gap-3.5 lg:sticky lg:top-20">
            {/* Cart Header */}
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#E2E8F0]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                  <ShoppingCart className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-base font-bold text-[#1E3A8A] leading-tight">
                    Keranjang Belanja
                  </h2>
                  <p className="text-xs text-[#64748B] font-mono-tabular">
                    {cart.length} macam item ({totalPcs} pcs)
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={cart.length === 0}
                onClick={() => setClearConfirmOpen(true)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-[#FEF2F2] border border-[#E2E8F0] hover:border-[#FECACA] text-[#64748B] hover:text-[#DC2626] text-xs font-semibold transition-colors disabled:opacity-40 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kosongkan</span>
              </button>
            </div>

            {/* Cart Item List */}
            {cart.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Package className="w-8 h-8 text-[#94A3B8] mx-auto" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#0F172A]">
                  Keranjang belanja kosong
                </p>
                <p className="text-xs text-[#64748B] max-w-xs mx-auto">
                  Klik produk di katalog sebelah kiri untuk menambah barang ke
                  keranjang.
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {cart.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs sm:text-sm font-semibold text-[#0F172A] truncate">
                        {product.name}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs mt-0.5 font-mono-tabular">
                        <span className="text-[#64748B]">
                          @ {formatRupiah(product.price)}
                        </span>
                        <span className="text-[#CBD5E1]">·</span>
                        <span className="font-bold text-[#2563EB]">
                          {formatRupiah(product.price * quantity)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center bg-white border border-[#E2E8F0] rounded-lg p-0.5">
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, -1)}
                          aria-label={`Kurangi ${product.name}`}
                          className="w-7 h-7 rounded-md hover:bg-[#EFF6FF] text-[#0F172A] flex items-center justify-center cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold font-mono-tabular text-[#0F172A]">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQty(product.id, 1)}
                          aria-label={`Tambah ${product.name}`}
                          className="w-7 h-7 rounded-md hover:bg-[#EFF6FF] text-[#0F172A] flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => removeItem(product.id)}
                        aria-label={`Hapus ${product.name}`}
                        className="p-1.5 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Voucher / Note Quick Bar */}
            <div className="flex items-center gap-1.5 p-1.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <div className="flex-1 flex items-center gap-2 px-2">
                <Tag className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
                <input
                  type="text"
                  value={voucherCode}
                  onChange={(e) => {
                    setVoucherCode(e.target.value);
                    setVoucherApplied(false);
                  }}
                  placeholder="Kode Voucher / Catatan"
                  aria-label="Kode voucher atau catatan"
                  className="w-full bg-transparent text-xs font-semibold text-[#0F172A] uppercase placeholder:normal-case placeholder:font-normal focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setVoucherApplied((prev) => !prev)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  voucherApplied
                    ? 'bg-[#16A34A] text-white'
                    : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                }`}
              >
                {voucherApplied ? 'Aktif' : 'Terapkan'}
              </button>
            </div>

            {/* Totals Breakdown */}
            <div className="pt-3 border-t border-[#E2E8F0] space-y-2 text-xs sm:text-sm">
              <div className="flex justify-between text-[#64748B]">
                <span>Subtotal Produk</span>
                <span className="font-mono-tabular font-semibold text-[#0F172A]">
                  {formatRupiah(subtotal)}
                </span>
              </div>

              {discountAmount > 0 && (
                <div className="flex justify-between text-[#2563EB] font-medium">
                  <span>
                    Diskon{' '}
                    {selectedMember.discountRate > 0
                      ? `Member (${selectedMember.tier})`
                      : 'Voucher (5%)'}
                  </span>
                  <span className="font-mono-tabular">
                    -{formatRupiah(discountAmount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-center text-[#64748B]">
                <span>PPN (11%)</span>
                <button
                  type="button"
                  onClick={() => setTaxEnabled((prev) => !prev)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    taxEnabled
                      ? 'bg-[#16A34A] text-white'
                      : 'bg-[#2563EB] hover:bg-[#1D4ED8] text-white'
                  }`}
                >
                  {taxEnabled ? 'Aktif' : 'Terapkan'}
                </button>
              </div>

              {taxEnabled && taxAmount > 0 && (
                <div className="flex justify-between text-[#64748B] font-medium">
                  <span>Pajak (PPN 11%)</span>
                  <span className="font-mono-tabular">
                    +{formatRupiah(taxAmount)}
                  </span>
                </div>
              )}

              <div className="flex justify-between items-baseline pt-2 border-t border-[#E2E8F0]">
                <span className="font-bold text-[#0F172A]">Total Belanja</span>
                <span className="font-display text-2xl font-extrabold text-[#1E3A8A] font-mono-tabular leading-none">
                  {formatRupiah(grandTotal)}
                </span>
              </div>
            </div>

            {/* Action Buttons (Hold & Pay) */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                size="lg"
                leftIcon={<PauseCircle className="w-4 h-4" />}
                onClick={handleHoldOrder}
                disabled={cart.length === 0}
              >
                Tahan [F7]
              </Button>

              <Button
                type="button"
                variant="primary"
                size="lg"
                leftIcon={<Wallet className="w-4 h-4" />}
                onClick={handleOpenPayment}
                disabled={cart.length === 0}
              >
                BAYAR [F8]
              </Button>
            </div>
          </aside>
        </div>
      </main>

      {/* Unified Payment Checkout Modal (Tunai, QRIS, EDC/Debit, Kasbon) */}
      <PosPaymentModal
        open={paymentModalOpen}
        onClose={() => setPaymentModalOpen(false)}
        orderNumber={orderNumber}
        cashierName={profile.fullName}
        outletName={outletName}
        itemCount={totalPcs}
        totalAmount={grandTotal}
        selectedMember={selectedMember}
        onChangeMember={(member) => setSelectedMemberId(member.id)}
        onCompletePayment={handleCompletePayment}
      />

      {/* Checkout Success / Struk Modal */}
      <Modal
        open={receiptResult !== null}
        onClose={handleStartNewOrder}
        title={receiptResult ? `Struk ${receiptResult.orderNumber}` : 'Transaksi Berhasil'}
        description="Pembayaran telah diverifikasi dan dicatat pada ringkasan shift."
      >
        {receiptResult && (
          <div className="space-y-4 text-center">
            <div className="w-16 h-16 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
            </div>

            <div className="space-y-1">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#EFF6FF] text-[#2563EB] text-xs font-bold">
                <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Transaksi Berhasil</span>
              </span>
              <p className="text-sm text-[#64748B]">
                Pembayaran sebesar{' '}
                <strong className="text-[#1E3A8A] font-mono-tabular">
                  {formatRupiah(receiptResult.payload.amountPaid)}
                </strong>{' '}
                telah diverifikasi via{' '}
                <strong className="text-[#0F172A]">
                  {getMethodLabel(receiptResult.payload.method)}
                </strong>
                .
              </p>
            </div>

            <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2 text-xs text-left">
              <div className="flex justify-between">
                <span className="text-[#64748B]">Total Tagihan</span>
                <span className="font-mono-tabular font-semibold text-[#0F172A]">
                  {formatRupiah(receiptResult.payload.amountPaid)}
                </span>
              </div>
              {receiptResult.payload.method === 'cash' && (
                <>
                  <div className="flex justify-between">
                    <span className="text-[#64748B]">Uang Diterima</span>
                    <span className="font-mono-tabular font-semibold text-[#0F172A]">
                      {formatRupiah(receiptResult.payload.cashReceived)}
                    </span>
                  </div>
                  <div className="flex justify-between pt-1.5 border-t border-[#E2E8F0] font-bold text-[#2563EB]">
                    <span>Kembalian</span>
                    <span className="font-mono-tabular">
                      {formatRupiah(receiptResult.payload.changeAmount)}
                    </span>
                  </div>
                </>
              )}
              {receiptResult.payload.note && (
                <div className="flex justify-between gap-3 pt-1.5 border-t border-[#E2E8F0]">
                  <span className="text-[#64748B]">Catatan</span>
                  <span className="font-medium text-[#0F172A] text-right">
                    {receiptResult.payload.note}
                  </span>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <Button
                type="button"
                variant="outline"
                size="md"
                leftIcon={<Printer className="w-4 h-4" />}
                onClick={() => {
                  setStatusFeedback({
                    tone: 'info',
                    text: `Struk ${receiptResult.orderNumber} dikirim ke Printer Epson TM-T82.`,
                  });
                }}
              >
                Cetak Nota
              </Button>
              <Button
                type="button"
                variant="primary"
                size="md"
                leftIcon={<ReceiptText className="w-4 h-4" />}
                onClick={handleStartNewOrder}
              >
                Pesanan Baru
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Member Selector Modal */}
      <Modal
        open={memberModalOpen}
        onClose={() => setMemberModalOpen(false)}
        title="Pilih Pelanggan / Member Warung"
        description="Terapkan diskon member atau siapkan data pelanggan untuk Kasbon."
        size="lg"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={memberSearch}
              onChange={(e) => setMemberSearch(e.target.value)}
              placeholder="Ketik nomor HP atau nama pelanggan..."
              className="w-full h-11 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] pl-10 pr-4 text-sm text-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-2 max-h-64 overflow-y-auto">
            {filteredMembers.map((member) => {
              const active = selectedMember.id === member.id;
              return (
                <button
                  key={member.id}
                  type="button"
                  onClick={() => {
                    setSelectedMemberId(member.id);
                    setMemberModalOpen(false);
                  }}
                  className={`w-full text-left p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#EFF6FF] border-[#2563EB]'
                      : 'bg-white border-[#E2E8F0] hover:bg-[#F8FAFC]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-[#0F172A]">
                        {member.name}
                      </span>
                      {member.tier !== 'Walk-in' && (
                        <span className="px-2 py-0.5 rounded-md bg-[#DBEAFE] text-[#1E3A8A] text-[10px] font-bold">
                          {member.tier} Member
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#64748B] mt-0.5">
                      {member.phone ? `${member.phone} · ` : ''}
                      {member.note}
                    </p>
                  </div>

                  {active ? (
                    <CheckCircle2
                      className="w-5 h-5 text-[#2563EB] shrink-0"
                      aria-hidden="true"
                    />
                  ) : (
                    <ChevronRight
                      className="w-5 h-5 text-[#94A3B8] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex justify-end pt-2 border-t border-[#E2E8F0]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<Users className="w-4 h-4" />}
              onClick={() => setMemberModalOpen(false)}
            >
              Tutup
            </Button>
          </div>
        </div>
      </Modal>

      {/* Clear Cart Confirmation Modal */}
      <Modal
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title="Kosongkan Keranjang Belanja?"
        description="Semua barang yang sudah dipilih di pesanan ini akan dihapus dari daftar."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setClearConfirmOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setCart([]);
                setClearConfirmOpen(false);
              }}
            >
              Ya, Kosongkan Keranjang
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#64748B]">
          Terdapat{' '}
          <strong className="text-[#0F172A]">
            {cart.length} item ({totalPcs} pcs)
          </strong>{' '}
          di keranjang saat ini.
        </p>
      </Modal>

      {/* Logout Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Keluar dari Mesin Kasir?"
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
          Sesi kasir atas nama{' '}
          <span className="font-semibold text-[#0F172A]">{profile.fullName}</span>{' '}
          akan diakhiri dengan aman.
        </p>
      </Modal>
    </div>
  );
};

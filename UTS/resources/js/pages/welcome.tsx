import React, { useEffect, useState } from 'react';
import { Head } from '@inertiajs/react';
import {
    ShoppingCart,
    Plus,
    Minus,
    Trash2,
    CheckCircle2,
    AlertTriangle,
    Package,
    Receipt,
    RefreshCw,
    FileText,
    Layers,
    Store,
    ArrowUpRight,
    Terminal,
    X,
    TrendingUp,
    BarChart3,
    Search,
    History,
    AlertCircle,
    Box,
    DollarSign,
} from 'lucide-react';

type Page = 'pos' | 'dashboard' | 'riwayat' | 'persediaan' | 'produk';

interface Product {
    id: number;
    sku: string;
    name: string;
    harga: number;
    stock: number;
    minimum_stock: number;
}

interface CartItem {
    product: Product;
    quantity: number;
}

interface TransactionResult {
    success: boolean;
    data?: any;
    error?: {
        type?: string;
        title?: string;
        status?: number;
        detail?: string;
        instance?: string;
        invalid_params?: Array<{ name: string; reason: string }>;
    };
}

interface SaleTransaction {
    transaction_id: string;
    total_price: number;
    payment_method?: string;
    payment_amount?: number;
    change_amount?: number;
    discount?: number;
    tax_amount?: number;
    items: Array<{
        sku: string;
        name: string;
        quantity: number;
        price: number;
        subtotal: number;
    }>;
    created_at: string;
}

type PaymentMethod = 'cash' | 'qris';

const MEMBER_DISCOUNT_PERCENT = 10;
const TAX_PERCENT = 11;

interface StockStatus {
    sku: string;
    name: string;
    stock: number;
    minimum_stock: number;
    status: 'out_of_stock' | 'low_stock' | 'healthy';
    inventory_value: number;
}

export default function Welcome({
    products: initialProducts = [],
}: {
    products?: Product[];
}) {
    const [currentPage, setCurrentPage] = useState<Page>('pos');

    // POS State
    const [products, setProducts] = useState<Product[]>(initialProducts);
    const [cart, setCart] = useState<CartItem[]>([]);
    const [search, setSearch] = useState('');
    const [loading, setLoading] = useState(false);
    const [result, setResult] = useState<TransactionResult | null>(null);
    const [showCurlModal, setShowCurlModal] = useState(false);

    // Payment State
    const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
    const [cashReceived, setCashReceived] = useState<string>('');
    const [memberDiscount, setMemberDiscount] = useState(false);
    const [applyTax, setApplyTax] = useState(false);
    const [showQrisModal, setShowQrisModal] = useState(false);
    const [qrisImage, setQrisImage] = useState<string>('');
    const [showUploadModal, setShowUploadModal] = useState(false);
    const [uploadProgress, setUploadProgress] = useState(0);

    // Dashboard State
    const [salesReport, setSalesReport] = useState<any>(null);
    const [stockReport, setStockReport] = useState<any>(null);
    const [reportLoading, setReportLoading] = useState(false);

    // Riwayat State
    const [transactions, setTransactions] = useState<SaleTransaction[]>([]);
    const [riwayatLoading, setRiwayatLoading] = useState(false);
    const [selectedTransaction, setSelectedTransaction] =
        useState<SaleTransaction | null>(null);

    // Persediaan State
    const [stockStatus, setStockStatus] = useState<StockStatus[]>([]);
    const [persediaanLoading, setPersediaanLoading] = useState(false);

    // Produk State
    const [produkLoading, setProdukLoading] = useState(false);
    const [showTambahProduk, setShowTambahProduk] = useState(false);
    const [newProduct, setNewProduct] = useState({
        sku: '',
        name: '',
        harga: '',
        stock: '',
        minimum_stock: '',
    });
    const [tambahError, setTambahError] = useState('');

    useEffect(() => {
        if (currentPage === 'dashboard') void loadReports();
        if (currentPage === 'riwayat') void loadRiwayat();
        if (currentPage === 'persediaan') void loadPersediaan();
        if (currentPage === 'produk') void loadProduk();
    }, [currentPage]);

    // Filter produk
    const filteredProducts = products.filter(
        (p) =>
            p.name.toLowerCase().includes(search.toLowerCase()) ||
            p.sku.toLowerCase().includes(search.toLowerCase()),
    );

    // Keranjang aksi
    const addToCart = (product: Product) => {
        if (product.stock <= 0) return;
        setCart((prev) => {
            const existing = prev.find(
                (item) => item.product.sku === product.sku,
            );
            if (existing) {
                if (existing.quantity >= product.stock) return prev;
                return prev.map((item) =>
                    item.product.sku === product.sku
                        ? { ...item, quantity: item.quantity + 1 }
                        : item,
                );
            }
            return [...prev, { product, quantity: 1 }];
        });
    };

    const updateQuantity = (sku: string, delta: number) => {
        setCart(
            (prev) =>
                prev
                    .map((item) => {
                        if (item.product.sku === sku) {
                            const newQty = item.quantity + delta;
                            if (newQty <= 0) return null;
                            if (newQty > item.product.stock) return item;
                            return { ...item, quantity: newQty };
                        }
                        return item;
                    })
                    .filter(Boolean) as CartItem[],
        );
    };

    const removeFromCart = (sku: string) => {
        setCart((prev) => prev.filter((item) => item.product.sku !== sku));
    };

    const totalBayar = cart.reduce(
        (acc, item) => acc + item.product.harga * item.quantity,
        0,
    );

    // Perhitungan diskon, pajak, dan total akhir (harus sama dengan backend)
    const discountAmount = memberDiscount
        ? Math.floor((totalBayar * MEMBER_DISCOUNT_PERCENT) / 100)
        : 0;
    const taxBase = Math.max(0, totalBayar - discountAmount);
    const taxAmount = applyTax ? Math.floor((taxBase * TAX_PERCENT) / 100) : 0;
    const grandTotal = taxBase + taxAmount;
    const cashValue = parseInt(cashReceived) || 0;
    const changeAmount =
        paymentMethod === 'cash' ? Math.max(0, cashValue - grandTotal) : 0;
    const cashSufficient = paymentMethod !== 'cash' || cashValue >= grandTotal;

    // Reload produk dari backend REST API
    const reloadProducts = async () => {
        setLoading(true);
        try {
            const res = await fetch('/api/v1/produk');
            const data = await res.json();
            if (Array.isArray(data)) {
                setProducts(data);
            }
        } catch (e) {
            console.error('Gagal memuat produk', e);
        } finally {
            setLoading(false);
        }
    };

    // Upload QRIS image via API
    const uploadQrisImage = async () => {
        if (!qrisImage || !qrisImage.startsWith('data:')) return;
        setUploadProgress(50);
        try {
            const response = await fetch('/api/v1/app-data', {
                method: 'PUT',
                headers: {
                    'Content-Type': 'application/json',
                    'Accept': 'application/json',
                },
                body: JSON.stringify({
                    data: [
                        {
                            key: 'qris_image',
                            value: qrisImage,
                        },
                    ],
                }),
            });
            if (!response.ok) throw new Error('Gagal upload');
            const json = await response.json();
            if (json.status === 'sukses') {
                setUploadProgress(100);
                setTimeout(() => setUploadProgress(0), 1500);
            }
        } catch (error) {
            console.error('Upload error:', error);
            alert('Gagal mengupload gambar QRIS');
            setUploadProgress(0);
        }
    };

    // Eksekusi Transaksi POS ke REST API
    const handleCheckout = async () => {

        if (cart.length === 0 || loading) return;

        // Validasi uang tunai sebelum mengirim request
        if (paymentMethod === 'cash' && cashValue < grandTotal) {
            setResult({
                success: false,
                error: {
                    type: 'about:blank',
                    title: 'Uang Tidak Cukup',
                    status: 422,
                    detail: `Uang diterima Rp ${cashValue.toLocaleString('id-ID')}, total tagihan Rp ${grandTotal.toLocaleString('id-ID')}.`,
                },
            });
            return;
        }

        setLoading(true);

        const payload = {
            items: cart.map((item) => ({
                sku: item.product.sku,
                quantity: item.quantity,
            })),
            payment_method: paymentMethod,
            member_discount: memberDiscount,
            apply_tax: applyTax,
            ...(paymentMethod === 'cash' ? { cash_received: cashValue } : {}),
        };

        try {
            const res = await fetch('/api/v1/transaksi', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json, application/problem+json',
                },
                body: JSON.stringify(payload),
            });

            const json = await res.json();

            if (res.status === 201) {
                setResult({
                    success: true,
                    data: json,
                });
                setCart([]);
                setCashReceived('');
                setMemberDiscount(false);
                setApplyTax(false);
                setPaymentMethod('cash');
                await reloadProducts();
                setCurrentPage('riwayat');
            } else {
                setResult({
                    success: false,
                    error: json,
                });
            }
        } catch (err: any) {
            setResult({
                success: false,
                error: {
                    title: 'Network Error',
                    status: 500,
                    detail: err.message || 'Gagal terhubung ke backend server.',
                },
            });
        } finally {
            setLoading(false);
        }
    };

    // Load laporan
    const loadReports = async () => {
        setReportLoading(true);
        try {
            const [salesRes, stockRes] = await Promise.all([
                fetch('/api/v1/reports/sales'),
                fetch('/api/v1/reports/stock'),
            ]);
            const salesData = await salesRes.json();
            const stockData = await stockRes.json();
            setSalesReport(salesData);
            setStockReport(stockData);
        } catch (e) {
            console.error('Gagal memuat laporan', e);
        } finally {
            setReportLoading(false);
        }
    };

    // Load riwayat transaksi
    const loadRiwayat = async () => {
        setRiwayatLoading(true);
        try {
            const res = await fetch('/api/v1/transaksi');
            const data = await res.json();
            if (Array.isArray(data.data)) {
                setTransactions(data.data);
            }
        } catch (e) {
            console.error('Gagal memuat riwayat', e);
        } finally {
            setRiwayatLoading(false);
        }
    };

    // Load persediaan
    const loadPersediaan = async () => {
        setPersediaanLoading(true);
        try {
            const res = await fetch('/api/v1/persediaan/monitor');
            const data = await res.json();
            if (Array.isArray(data.data)) {
                setStockStatus(data.data);
            }
        } catch (e) {
            console.error('Gagal memuat persediaan', e);
        } finally {
            setPersediaanLoading(false);
        }
    };

    // Load produk
    const loadProduk = async () => {
        setProdukLoading(true);
        try {
            const res = await fetch('/api/v1/produk');
            const data = await res.json();
            if (Array.isArray(data)) {
                setProducts(data);
            }
        } catch (e) {
            console.error('Gagal memuat produk', e);
        } finally {
            setProdukLoading(false);
        }
    };

    // Tambah produk baru
    const handleTambahProduk = async (e: React.FormEvent) => {
        e.preventDefault();
        setTambahError('');

        const payload = {
            sku: newProduct.sku,
            name: newProduct.name,
            harga: parseInt(newProduct.harga),
            stock: parseInt(newProduct.stock),
            minimum_stock: parseInt(newProduct.minimum_stock) || 5,
        };

        try {
            const res = await fetch('/api/v1/produk', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Accept: 'application/json',
                },
                body: JSON.stringify(payload),
            });

            if (res.ok) {
                setShowTambahProduk(false);
                setNewProduct({
                    sku: '',
                    name: '',
                    harga: '',
                    stock: '',
                    minimum_stock: '',
                });
                await reloadProducts();
            } else {
                const err = await res.json();
                setTambahError(err.detail || 'Gagal menambahkan produk');
            }
        } catch {
            setTambahError('Network error');
        }
    };

    // Navigasi menu
    const navItems = [
        { id: 'pos', label: 'Kasir', icon: ShoppingCart },
        { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
        { id: 'riwayat', label: 'Riwayat', icon: History },
        { id: 'persediaan', label: 'Persediaan', icon: Box },
        { id: 'produk', label: 'Produk', icon: Package },
    ];

    return (
        <div className="min-h-screen bg-slate-50 font-sans text-slate-800">
            <Head title="Kasir Digital & Inventori — Warung Pak Hendy" />

            {/* Top Navbar */}
            <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                    <div className="flex items-center gap-3">
                        <div className="rounded-lg bg-emerald-600 p-2 text-white shadow-sm">
                            <Store className="h-5 w-5" />
                        </div>
                        <div>
                            <h1 className="text-lg leading-tight font-bold text-slate-900">
                                Warung Kelontong Pak Hendy
                            </h1>
                            <p className="hidden text-xs text-slate-500 sm:block">
                                Sistem Terdistribusi Kasir Digital & Supply
                                Chain (Kelompok 67)
                            </p>
                        </div>
                    </div>

                    {/* Desktop Nav */}
                    <nav className="hidden items-center gap-1 md:flex">
                        {navItems.map((item) => (
                            <button
                                key={item.id}
                                onClick={() => setCurrentPage(item.id as Page)}
                                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
                                    currentPage === item.id
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'text-slate-600 hover:bg-slate-100'
                                }`}
                            >
                                <item.icon className="h-4 w-4" />
                                <span>{item.label}</span>
                            </button>
                        ))}
                    </nav>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={() => setShowCurlModal(true)}
                            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                        >
                            <Terminal className="h-3.5 w-3.5" />
                            <span>cURL Demo</span>
                        </button>
                        <a
                            href="/laporan-integrasi-warung-pak-hendy.pdf"
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                        >
                            <FileText className="h-3.5 w-3.5" />
                            <span>Dokumen PDF</span>
                            <ArrowUpRight className="h-3 w-3" />
                        </a>
                    </div>
                </div>
            </header>

            {/* Mobile Nav Toggle */}
            <div className="border-b border-slate-200 bg-white px-4 py-2 md:hidden">
                <div className="flex gap-2 overflow-x-auto">
                    {navItems.map((item) => (
                        <button
                            key={item.id}
                            onClick={() => setCurrentPage(item.id as Page)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition ${
                                currentPage === item.id
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'text-slate-600 hover:bg-slate-100'
                            }`}
                        >
                            <item.icon className="h-3.5 w-3.5" />
                            <span>{item.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            {/* Architecture Banner */}
            <div className="bg-slate-900 px-4 py-2.5 text-xs text-slate-200">
                <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-4">
                        <span className="flex items-center gap-1.5 font-medium text-emerald-400">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                            REST API: Sinkron (201 / 409 / 422)
                        </span>
                        <span className="hidden text-slate-500 sm:inline-block">
                            •
                        </span>
                        <span className="flex items-center gap-1.5 font-medium text-amber-300">
                            <Layers className="h-3.5 w-3.5" />
                            RabbitMQ: Asinkron
                        </span>
                    </div>
                    <div className="text-slate-400">
                        Pessimistic Locking &bull; RFC 9457 Problem Details
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
                {/* POS PAGE */}
                {currentPage === 'pos' && (
                    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                        {/* Catalog Section (8 cols) */}
                        <div className="flex flex-col gap-4 lg:col-span-8">
                            {/* Search & Actions Bar */}
                            <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
                                <div className="relative w-full sm:w-80">
                                    <Search className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
                                    <input
                                        type="text"
                                        placeholder="Cari SKU atau nama barang..."
                                        value={search}
                                        onChange={(e) =>
                                            setSearch(e.target.value)
                                        }
                                        className="w-full rounded-lg border border-slate-300 bg-slate-50 py-2 pr-3.5 pl-10 text-sm focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                    />
                                </div>
                                <div className="flex w-full items-center justify-end gap-2 sm:w-auto">
                                    <button
                                        onClick={reloadProducts}
                                        disabled={loading}
                                        className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-2 text-xs font-medium text-slate-600 transition hover:bg-slate-200"
                                    >
                                        <RefreshCw
                                            className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`}
                                        />
                                        <span>Sync Stok</span>
                                    </button>
                                    <span className="text-xs font-medium text-slate-500">
                                        {filteredProducts.length} Produk
                                    </span>
                                </div>
                            </div>

                            {/* Product Cards Grid */}
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
                                {filteredProducts.map((p) => {
                                    const isLow =
                                        p.stock > 0 &&
                                        p.stock <= p.minimum_stock;
                                    const isOut = p.stock <= 0;
                                    const inCart = cart.find(
                                        (i) => i.product.sku === p.sku,
                                    );

                                    return (
                                        <div
                                            key={p.sku}
                                            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md"
                                        >
                                            <div>
                                                <div className="mb-2 flex items-start justify-between gap-2">
                                                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                                                        {p.sku}
                                                    </span>
                                                    {isOut ? (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                                            Habis
                                                        </span>
                                                    ) : isLow ? (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                                                            Ambang Stok (
                                                            {p.stock})
                                                        </span>
                                                    ) : (
                                                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                                            Stok: {p.stock}
                                                        </span>
                                                    )}
                                                </div>

                                                <h3 className="mb-1 text-sm leading-snug font-semibold text-slate-900">
                                                    {p.name}
                                                </h3>
                                                <p className="mb-3 text-base font-bold text-emerald-700">
                                                    Rp{' '}
                                                    {p.harga.toLocaleString(
                                                        'id-ID',
                                                    )}
                                                </p>
                                            </div>

                                            <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                                                <span className="text-[11px] text-slate-400">
                                                    Min. Reorder:{' '}
                                                    {p.minimum_stock}
                                                </span>
                                                <button
                                                    onClick={() => addToCart(p)}
                                                    disabled={isOut}
                                                    className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium transition ${
                                                        isOut
                                                            ? 'cursor-not-allowed bg-slate-100 text-slate-400'
                                                            : inCart
                                                              ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                                              : 'border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                                    }`}
                                                >
                                                    <Plus className="h-3.5 w-3.5" />
                                                    <span>
                                                        {inCart
                                                            ? `Tambah (${inCart.quantity})`
                                                            : 'Pilih'}
                                                    </span>
                                                </button>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Cart & Checkout Panel (4 cols) */}
                        <div className="lg:col-span-4">
                            <div className="sticky top-24 flex h-[calc(100vh-8rem)] flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                                <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-3">
                                    <div className="flex items-center gap-2">
                                        <ShoppingCart className="h-4 w-4 text-emerald-600" />
                                        <h2 className="text-sm font-bold text-slate-900">
                                            Keranjang Kasir
                                        </h2>
                                    </div>
                                    {cart.length > 0 && (
                                        <button
                                            onClick={() => setCart([])}
                                            className="text-xs font-medium text-rose-600 hover:text-rose-700"
                                        >
                                            Kosongkan
                                        </button>
                                    )}
                                </div>

                                {/* Cart Items List */}
                                <div className="flex-1 space-y-2.5 overflow-y-auto pr-1">
                                    {cart.length === 0 ? (
                                        <div className="flex h-full flex-col items-center justify-center p-6 text-center text-slate-400">
                                            <Package className="mb-2 h-10 w-10 stroke-1" />
                                            <p className="text-sm font-medium">
                                                Keranjang masih kosong
                                            </p>
                                            <p className="mt-1 text-xs text-slate-400">
                                                Pilih barang dari katalog untuk
                                                memulai transaksi kasir.
                                            </p>
                                        </div>
                                    ) : (
                                        cart.map((item) => (
                                            <div
                                                key={item.product.sku}
                                                className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3"
                                            >
                                                <div className="flex items-start justify-between">
                                                    <div>
                                                        <span className="font-mono text-[10px] font-medium text-slate-500">
                                                            {item.product.sku}
                                                        </span>
                                                        <p className="text-xs leading-tight font-medium text-slate-800">
                                                            {item.product.name}
                                                        </p>
                                                        <p className="mt-0.5 text-xs font-semibold text-emerald-700">
                                                            Rp{' '}
                                                            {(
                                                                item.product
                                                                    .harga *
                                                                item.quantity
                                                            ).toLocaleString(
                                                                'id-ID',
                                                            )}
                                                        </p>
                                                    </div>
                                                    <button
                                                        onClick={() =>
                                                            removeFromCart(
                                                                item.product
                                                                    .sku,
                                                            )
                                                        }
                                                        className="p-1 text-slate-400 hover:text-rose-500"
                                                    >
                                                        <Trash2 className="h-3.5 w-3.5" />
                                                    </button>
                                                </div>

                                                <div className="flex items-center justify-between border-t border-slate-200/60 pt-1 text-xs">
                                                    <span className="text-[11px] text-slate-500">
                                                        @ Rp{' '}
                                                        {item.product.harga.toLocaleString(
                                                            'id-ID',
                                                        )}
                                                    </span>
                                                    <div className="flex items-center gap-1.5">
                                                        <button
                                                            onClick={() =>
                                                                updateQuantity(
                                                                    item.product
                                                                        .sku,
                                                                    -1,
                                                                )
                                                            }
                                                            className="flex h-6 w-6 items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                                                        >
                                                            <Minus className="h-3 w-3" />
                                                        </button>
                                                        <span className="w-6 text-center font-bold text-slate-800">
                                                            {item.quantity}
                                                        </span>
                                                        <button
                                                            onClick={() =>
                                                                updateQuantity(
                                                                    item.product
                                                                        .sku,
                                                                    1,
                                                                )
                                                            }
                                                            disabled={
                                                                item.quantity >=
                                                                item.product
                                                                    .stock
                                                            }
                                                            className={`flex h-6 w-6 items-center justify-center rounded border ${
                                                                item.quantity >=
                                                                item.product
                                                                    .stock
                                                                    ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-300'
                                                                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                                                            }`}
                                                        >
                                                            <Plus className="h-3 w-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>

                                {/* Summary, Discounts, Taxes & Payment Method */}
                                <div className="mt-2 space-y-2.5 border-t border-slate-200 pt-3">
                                    {/* Breakdown Rincian */}
                                    <div className="space-y-1 text-xs">
                                        <div className="flex justify-between text-slate-600">
                                            <span>Subtotal</span>
                                            <span>
                                                Rp{' '}
                                                {totalBayar.toLocaleString(
                                                    'id-ID',
                                                )}
                                            </span>
                                        </div>

                                        {/* Toggle Diskon Member */}
                                        <label className="flex cursor-pointer items-center justify-between rounded px-1 py-0.5 hover:bg-slate-50">
                                            <span className="flex items-center gap-1.5 text-slate-700">
                                                <input
                                                    type="checkbox"
                                                    checked={memberDiscount}
                                                    onChange={(e) =>
                                                        setMemberDiscount(
                                                            e.target.checked,
                                                        )
                                                    }
                                                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                                />
                                                Diskon Member (10%)
                                            </span>
                                            {memberDiscount && (
                                                <span className="font-medium text-emerald-700">
                                                    - Rp{' '}
                                                    {discountAmount.toLocaleString(
                                                        'id-ID',
                                                    )}
                                                </span>
                                            )}
                                        </label>

                                        {/* Toggle Pajak PPN */}
                                        <label className="flex cursor-pointer items-center justify-between rounded px-1 py-0.5 hover:bg-slate-50">
                                            <span className="flex items-center gap-1.5 text-slate-700">
                                                <input
                                                    type="checkbox"
                                                    checked={applyTax}
                                                    onChange={(e) =>
                                                        setApplyTax(
                                                            e.target.checked,
                                                        )
                                                    }
                                                    className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                                                />
                                                PPN 11%
                                            </span>
                                            {applyTax && (
                                                <span className="font-medium text-slate-800">
                                                    + Rp{' '}
                                                    {taxAmount.toLocaleString(
                                                        'id-ID',
                                                    )}
                                                </span>
                                            )}
                                        </label>
                                        {/* QRIS Image upload */}
                                        {!qrisImage && (
                                            <button
                                                onClick={() => setShowUploadModal(true)}
                                                className="mt-2 rounded-lg bg-emerald-50 px-4 py-2 text-xs font-medium text-emerald-700 hover:bg-emerald-100 transition"
                                            >
                                                Upload Gambar QRIS
                                            </button>
                                        )}
                                        {qrisImage && (
                                            <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                                                <img
                                                    src={qrisImage}
                                                    alt="QRIS Image"
                                                    className="h-8 w-auto rounded border border-emerald-200"
                                                />
                                                <button
                                                    onClick={() => setQrisImage('')}
                                                    className="underline underline-offset-2 hover text-emerald-600"
                                                >
                                                    Hapus gambar
                                                </button>
                                            </div>
                                        )}

                                    </div>

                                    {/* Grand Total */}
                                    <div className="flex items-center justify-between border-t border-slate-100 pt-1 text-sm">
                                        <span className="font-bold text-slate-800">
                                            Total Tagihan
                                        </span>
                                        <span className="text-lg font-extrabold text-emerald-700">
                                            Rp{' '}
                                            {grandTotal.toLocaleString('id-ID')}
                                        </span>
                                    </div>

                                    {/* Pilihan Metode Pembayaran */}
                                    <div className="pt-1">
                                        <label className="mb-1 block text-[11px] font-semibold text-slate-600 uppercase">
                                            Metode Pembayaran
                                        </label>
                                        <div className="grid grid-cols-2 gap-1.5">
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setPaymentMethod('cash')
                                                }
                                                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                                    paymentMethod === 'cash'
                                                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                                <DollarSign className="h-3.5 w-3.5" />
                                                <span>Tunai</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setPaymentMethod('qris');
                                                    setShowQrisModal(true);
                                                }}
                                                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                                                    paymentMethod === 'qris'
                                                        ? 'border-emerald-600 bg-emerald-600 text-white shadow-xs'
                                                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                                                }`}
                                            >
                                                <Terminal className="h-3.5 w-3.5" />
                                                <span>QRIS</span>
                                            </button>
                                        </div>
                                    </div>

                                    {/* Input Tunai & Hitung Kembalian */}
                                    {paymentMethod === 'cash' ? (
                                        <div className="space-y-1 rounded-lg border border-slate-200 bg-slate-50 p-2 pt-1">
                                            <label className="block text-[11px] font-medium text-slate-600">
                                                Uang Diterima (Rp)
                                            </label>
                                            <input
                                                type="number"
                                                placeholder={`Min. ${grandTotal.toLocaleString('id-ID')}`}
                                                value={cashReceived}
                                                onChange={(e) =>
                                                    setCashReceived(
                                                        e.target.value,
                                                    )
                                                }
                                                className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                            />
                                            {/* Quick buttons */}
                                            <div className="flex gap-1 pt-0.5">
                                                {[
                                                    grandTotal,
                                                    Math.ceil(
                                                        grandTotal / 10000,
                                                    ) * 10000,
                                                    Math.ceil(
                                                        grandTotal / 50000,
                                                    ) * 50000,
                                                    100000,
                                                ]
                                                    .filter(
                                                        (v, i, a) =>
                                                            v >= grandTotal &&
                                                            a.indexOf(v) === i,
                                                    )
                                                    .slice(0, 3)
                                                    .map((v) => (
                                                        <button
                                                            key={v}
                                                            type="button"
                                                            onClick={() =>
                                                                setCashReceived(
                                                                    v.toString(),
                                                                )
                                                            }
                                                            className="rounded border border-slate-200 bg-white px-2 py-0.5 text-[10px] text-slate-700 hover:bg-slate-100"
                                                        >
                                                            Rp{' '}
                                                            {v.toLocaleString(
                                                                'id-ID',
                                                            )}
                                                        </button>
                                                    ))}
                                            </div>
                                            <div className="flex items-center justify-between border-t border-slate-200 pt-1 text-xs">
                                                <span className="text-slate-600">
                                                    Kembalian:
                                                </span>
                                                <span
                                                    className={`font-bold ${changeAmount > 0 ? 'text-emerald-700' : 'text-slate-500'}`}
                                                >
                                                    Rp{' '}
                                                    {changeAmount.toLocaleString(
                                                        'id-ID',
                                                    )}
                                                </span>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex items-center justify-between rounded-lg border border-emerald-200 bg-emerald-50 p-2 text-xs text-emerald-800">
                                            <span>Metode QRIS dipilih</span>
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    setShowQrisModal(true)
                                                }
                                                className="font-semibold text-emerald-700 underline"
                                            >
                                                Lihat QR
                                            </button>
                                        </div>
                                    )}

                                    <button
                                        onClick={handleCheckout}
                                        disabled={
                                            cart.length === 0 ||
                                            loading ||
                                            (paymentMethod === 'cash' &&
                                                !cashSufficient)
                                        }
                                        className={`flex w-full items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium shadow-sm transition ${
                                            cart.length === 0 ||
                                            loading ||
                                            (paymentMethod === 'cash' &&
                                                !cashSufficient)
                                                ? 'cursor-not-allowed bg-slate-200 text-slate-400'
                                                : 'bg-emerald-600 text-white hover:bg-emerald-700'
                                        }`}
                                    >
                                        {loading ? (
                                            <>
                                                <RefreshCw className="h-4 w-4 animate-spin" />
                                                <span>
                                                    Memproses Transaksi...
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                <Receipt className="h-4 w-4" />
                                                <span>
                                                    Bayar (
                                                    {paymentMethod.toUpperCase()}
                                                    ) &bull; Rp{' '}
                                                    {grandTotal.toLocaleString(
                                                        'id-ID',
                                                    )}
                                                </span>
                                            </>
                                        )}
                                    </button>
                                    <p className="text-center text-[10px] text-slate-400">
                                        POST /api/v1/transaksi (Pessimistic Lock
                                        & Outbox)
                                    </p>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* DASHBOARD PAGE */}
                {currentPage === 'dashboard' && (
                    <div className="space-y-6">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold text-slate-900">
                                Dashboard Penjualan
                            </h2>
                            <button
                                onClick={loadReports}
                                disabled={reportLoading}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                            >
                                <RefreshCw
                                    className={`h-3.5 w-3.5 ${reportLoading ? 'animate-spin' : ''}`}
                                />
                                <span>Refresh</span>
                            </button>
                        </div>

                        {reportLoading ? (
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                                {[...Array(4)].map((_, i) => (
                                    <div
                                        key={i}
                                        className="h-24 animate-pulse rounded-xl border border-slate-200 bg-white p-4"
                                    />
                                ))}
                            </div>
                        ) : (
                            <>
                                {/* Stats Cards */}
                                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                                    <div className="rounded-xl bg-gradient-to-br from-emerald-500 to-emerald-600 p-4 text-white shadow-lg">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-xs font-medium text-emerald-100">
                                                    Total Pendapatan
                                                </p>
                                                <p className="mt-1 text-2xl font-bold">
                                                    Rp{' '}
                                                    {(
                                                        salesReport?.total_revenue ||
                                                        0
                                                    ).toLocaleString('id-ID')}
                                                </p>
                                            </div>
                                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/20">
                                                <DollarSign className="h-5 w-5" />
                                            </div>
                                        </div>
                                        <div className="mt-3 text-xs text-emerald-100">
                                            {salesReport?.total_transactions ||
                                                0}{' '}
                                            transaksi
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-xs font-medium text-slate-500">
                                                    Total Produk
                                                </p>
                                                <p className="mt-1 text-2xl font-bold text-slate-900">
                                                    {stockReport?.total_products ||
                                                        0}
                                                </p>
                                            </div>
                                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50">
                                                <Package className="h-5 w-5 text-blue-600" />
                                            </div>
                                        </div>
                                        <div className="mt-3 text-xs text-slate-500">
                                            {stockReport?.total_units || 0} unit
                                            stok
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-xs font-medium text-slate-500">
                                                    Nilai Inventori
                                                </p>
                                                <p className="mt-1 text-2xl font-bold text-slate-900">
                                                    Rp{' '}
                                                    {(
                                                        stockReport?.stock_value ||
                                                        0
                                                    ).toLocaleString('id-ID')}
                                                </p>
                                            </div>
                                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-purple-50">
                                                <TrendingUp className="h-5 w-5 text-purple-600" />
                                            </div>
                                        </div>
                                        <div className="mt-3 text-xs text-slate-500">
                                            {stockReport?.low_stock_count || 0}{' '}
                                            produk ambang batas
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <p className="text-xs font-medium text-slate-500">
                                                    Stok Habis
                                                </p>
                                                <p className="mt-1 text-2xl font-bold text-rose-600">
                                                    {stockReport?.out_of_stock_count ||
                                                        0}
                                                </p>
                                            </div>
                                            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-50">
                                                <AlertCircle className="h-5 w-5 text-rose-600" />
                                            </div>
                                        </div>
                                        <div className="mt-3 text-xs text-slate-500">
                                            Butuh restok segera
                                        </div>
                                    </div>
                                </div>

                                {/* Top Products Chart */}
                                <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
                                    <h3 className="mb-4 font-bold text-slate-900">
                                        Produk Terlaris
                                    </h3>
                                    <div className="space-y-3">
                                        {(salesReport?.top_products || [])
                                            .slice(0, 5)
                                            .map(
                                                (product: any, idx: number) => (
                                                    <div
                                                        key={product.sku}
                                                        className="flex items-center gap-4"
                                                    >
                                                        <span className="w-6 text-xs font-bold text-slate-400">
                                                            #{idx + 1}
                                                        </span>
                                                        <div className="flex-1">
                                                            <div className="mb-1 flex items-center justify-between">
                                                                <span className="text-sm font-medium text-slate-700">
                                                                    {product.name ||
                                                                        product.sku}
                                                                </span>
                                                                <span className="text-sm font-bold text-slate-900">
                                                                    {
                                                                        product.quantity_sold
                                                                    }{' '}
                                                                    unit
                                                                </span>
                                                            </div>
                                                            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                                                                <div
                                                                    className="h-full rounded-full bg-emerald-500"
                                                                    style={{
                                                                        width: `${Math.min(100, (product.quantity_sold / (salesReport?.top_products?.[0]?.quantity_sold || 1)) * 100)}%`,
                                                                    }}
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                ),
                                            )}
                                    </div>
                                </div>
                            </>
                        )}
                    </div>
                )}

                {/* RIWAYAT PAGE */}
                {currentPage === 'riwayat' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold text-slate-900">
                                Riwayat Transaksi
                            </h2>
                            <button
                                onClick={loadRiwayat}
                                disabled={riwayatLoading}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                            >
                                <RefreshCw
                                    className={`h-3.5 w-3.5 ${riwayatLoading ? 'animate-spin' : ''}`}
                                />
                                <span>Refresh</span>
                            </button>
                        </div>

                        {riwayatLoading ? (
                            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                                <RefreshCw className="mx-auto mb-2 h-8 w-8 animate-spin text-slate-400" />
                                <p className="text-sm text-slate-500">
                                    Memuat riwayat transaksi...
                                </p>
                            </div>
                        ) : transactions.length === 0 ? (
                            <div className="rounded-xl border border-slate-200 bg-white p-12 text-center">
                                <History className="mx-auto mb-3 h-12 w-12 text-slate-300" />
                                <p className="text-sm font-medium text-slate-600">
                                    Belum ada transaksi
                                </p>
                                <p className="mt-1 text-xs text-slate-400">
                                    Transaksi akan muncul setelah Anda melakukan
                                    pembelian.
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="border-b border-slate-200 bg-slate-50">
                                            <tr>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                                                    Waktu
                                                </th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                                                    ID Transaksi
                                                </th>
                                                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                                                    Total
                                                </th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                                                    Item
                                                </th>
                                                <th className="px-4 py-3 text-center text-xs font-semibold text-slate-600">
                                                    Aksi
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {transactions.map((txn) => (
                                                <tr
                                                    key={txn.transaction_id}
                                                    className="transition hover:bg-slate-50"
                                                >
                                                    <td className="px-4 py-3 text-slate-600">
                                                        {new Date(
                                                            txn.created_at,
                                                        ).toLocaleString(
                                                            'id-ID',
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 font-mono text-xs text-slate-500">
                                                        {txn.transaction_id.slice(
                                                            0,
                                                            12,
                                                        )}
                                                        ...
                                                    </td>
                                                    <td className="px-4 py-3 text-right font-bold text-emerald-700">
                                                        Rp{' '}
                                                        {txn.total_price.toLocaleString(
                                                            'id-ID',
                                                        )}
                                                    </td>
                                                    <td className="px-4 py-3 text-slate-600">
                                                        {txn.items.length}{' '}
                                                        barang
                                                    </td>
                                                    <td className="px-4 py-3 text-center">
                                                        <button
                                                            onClick={() =>
                                                                setSelectedTransaction(
                                                                    txn,
                                                                )
                                                            }
                                                            className="text-xs font-medium text-emerald-600 hover:text-emerald-700"
                                                        >
                                                            Detail
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}

                        {/* Transaction Detail Modal */}
                        {selectedTransaction && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
                                <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                                    <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                                        <h3 className="text-sm font-bold text-slate-900">
                                            Detail Transaksi
                                        </h3>
                                        <button
                                            onClick={() =>
                                                setSelectedTransaction(null)
                                            }
                                            className="text-slate-400 hover:text-slate-600"
                                        >
                                            <X className="h-4 w-4" />
                                        </button>
                                    </div>
                                    <div className="mt-4 space-y-2 text-xs">
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">
                                                Transaction ID:
                                            </span>
                                            <span className="font-mono text-slate-800">
                                                {
                                                    selectedTransaction.transaction_id
                                                }
                                            </span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className="text-slate-500">
                                                Waktu:
                                            </span>
                                            <span className="text-slate-800">
                                                {new Date(
                                                    selectedTransaction.created_at,
                                                ).toLocaleString('id-ID')}
                                            </span>
                                        </div>
                                        <div className="mt-2 border-t border-slate-100 pt-2">
                                            <p className="mb-2 font-semibold text-slate-700">
                                                Item:
                                            </p>
                                            {selectedTransaction.items.map(
                                                (item) => (
                                                    <div
                                                        key={item.sku}
                                                        className="flex justify-between py-1"
                                                    >
                                                        <span className="text-slate-600">
                                                            {item.name} x
                                                            {item.quantity}
                                                        </span>
                                                        <span className="font-medium text-slate-800">
                                                            Rp{' '}
                                                            {item.subtotal.toLocaleString(
                                                                'id-ID',
                                                            )}
                                                        </span>
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                        <div className="flex justify-between border-t border-slate-100 pt-2 font-bold">
                                            <span className="text-slate-700">
                                                Total
                                            </span>
                                            <span className="text-emerald-700">
                                                Rp{' '}
                                                {selectedTransaction.total_price.toLocaleString(
                                                    'id-ID',
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                    <button
                                        onClick={() =>
                                            setSelectedTransaction(null)
                                        }
                                        className="mt-5 w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                                    >
                                        Tutup
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {/* PERSEDIAAN PAGE */}
                {currentPage === 'persediaan' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold text-slate-900">
                                Monitor Persediaan
                            </h2>
                            <button
                                onClick={loadPersediaan}
                                disabled={persediaanLoading}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                            >
                                <RefreshCw
                                    className={`h-3.5 w-3.5 ${persediaanLoading ? 'animate-spin' : ''}`}
                                />
                                <span>Refresh</span>
                            </button>
                        </div>

                        {persediaanLoading ? (
                            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                                <RefreshCw className="mx-auto mb-2 h-8 w-8 animate-spin text-slate-400" />
                                <p className="text-sm text-slate-500">
                                    Memuat data persediaan...
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                                {/* Summary Cards */}
                                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100">
                                            <Box className="h-5 w-5 text-emerald-600" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-medium text-emerald-600">
                                                Total Produk
                                            </p>
                                            <p className="text-2xl font-bold text-emerald-700">
                                                {stockStatus.length}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100">
                                            <AlertTriangle className="h-5 w-5 text-amber-600" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-medium text-amber-600">
                                                Stok Rendah
                                            </p>
                                            <p className="text-2xl font-bold text-amber-700">
                                                {
                                                    stockStatus.filter(
                                                        (s) =>
                                                            s.status ===
                                                            'low_stock',
                                                    ).length
                                                }
                                            </p>
                                        </div>
                                    </div>
                                </div>
                                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4">
                                    <div className="flex items-center gap-3">
                                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-rose-100">
                                            <AlertCircle className="h-5 w-5 text-rose-600" />
                                        </div>
                                        <div>
                                            <p className="text-xs font-medium text-rose-600">
                                                Stok Habis
                                            </p>
                                            <p className="text-2xl font-bold text-rose-700">
                                                {
                                                    stockStatus.filter(
                                                        (s) =>
                                                            s.status ===
                                                            'out_of_stock',
                                                    ).length
                                                }
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Product Stock Table */}
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                            <div className="overflow-x-auto">
                                <table className="w-full text-sm">
                                    <thead className="border-b border-slate-200 bg-slate-50">
                                        <tr>
                                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                                                SKU
                                            </th>
                                            <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                                                Nama Produk
                                            </th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                                                Stok
                                            </th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                                                Min. Reorder
                                            </th>
                                            <th className="px-4 py-3 text-center text-xs font-semibold text-slate-600">
                                                Status
                                            </th>
                                            <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                                                Nilai Inventori
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {stockStatus.map((item) => (
                                            <tr
                                                key={item.sku}
                                                className="transition hover:bg-slate-50"
                                            >
                                                <td className="px-4 py-3 font-mono text-xs text-slate-500">
                                                    {item.sku}
                                                </td>
                                                <td className="px-4 py-3 font-medium text-slate-800">
                                                    {item.name}
                                                </td>
                                                <td className="px-4 py-3 text-right font-bold text-slate-700">
                                                    {item.stock}
                                                </td>
                                                <td className="px-4 py-3 text-right text-slate-500">
                                                    {item.minimum_stock}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <span
                                                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                                                            item.status ===
                                                            'healthy'
                                                                ? 'bg-emerald-100 text-emerald-700'
                                                                : item.status ===
                                                                    'low_stock'
                                                                  ? 'bg-amber-100 text-amber-800'
                                                                  : 'bg-rose-100 text-rose-700'
                                                        }`}
                                                    >
                                                        {item.status ===
                                                        'healthy'
                                                            ? 'Sehat'
                                                            : item.status ===
                                                                'low_stock'
                                                              ? 'Rendah'
                                                              : 'Habis'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right text-slate-600">
                                                    Rp{' '}
                                                    {item.inventory_value.toLocaleString(
                                                        'id-ID',
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    </div>
                )}

                {/* PRODUK PAGE */}
                {currentPage === 'produk' && (
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-bold text-slate-900">
                                Manajemen Produk
                            </h2>
                            <button
                                onClick={() => setShowTambahProduk(true)}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-medium text-white transition hover:bg-emerald-700"
                            >
                                <Plus className="h-3.5 w-3.5" />
                                <span>Tambah Produk</span>
                            </button>
                        </div>

                        {produkLoading ? (
                            <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
                                <RefreshCw className="mx-auto mb-2 h-8 w-8 animate-spin text-slate-400" />
                                <p className="text-sm text-slate-500">
                                    Memuat data produk...
                                </p>
                            </div>
                        ) : (
                            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                                <div className="overflow-x-auto">
                                    <table className="w-full text-sm">
                                        <thead className="border-b border-slate-200 bg-slate-50">
                                            <tr>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                                                    SKU
                                                </th>
                                                <th className="px-4 py-3 text-left text-xs font-semibold text-slate-600">
                                                    Nama Produk
                                                </th>
                                                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                                                    Harga
                                                </th>
                                                <th className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                                                    Stok
                                                </th>
                                                <th className="px-4 py-3 text-center text-xs font-semibold text-slate-600">
                                                    Status
                                                </th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100">
                                            {products.map((p) => {
                                                const isLow =
                                                    p.stock > 0 &&
                                                    p.stock <= p.minimum_stock;
                                                const isOut = p.stock <= 0;
                                                return (
                                                    <tr
                                                        key={p.sku}
                                                        className="transition hover:bg-slate-50"
                                                    >
                                                        <td className="px-4 py-3 font-mono text-xs text-slate-500">
                                                            {p.sku}
                                                        </td>
                                                        <td className="px-4 py-3 font-medium text-slate-800">
                                                            {p.name}
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-bold text-slate-700">
                                                            Rp{' '}
                                                            {p.harga.toLocaleString(
                                                                'id-ID',
                                                            )}
                                                        </td>
                                                        <td className="px-4 py-3 text-right font-bold text-slate-700">
                                                            {p.stock}
                                                        </td>
                                                        <td className="px-4 py-3 text-center">
                                                            <span
                                                                className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold ${
                                                                    isOut
                                                                        ? 'bg-rose-100 text-rose-700'
                                                                        : isLow
                                                                          ? 'bg-amber-100 text-amber-800'
                                                                          : 'bg-emerald-100 text-emerald-700'
                                                                }`}
                                                            >
                                                                {isOut
                                                                    ? 'Habis'
                                                                    : isLow
                                                                      ? 'Rendah'
                                                                      : 'Tersedia'}
                                                            </span>
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </main>

            {/* Modal Hasil Transaksi */}
            {result && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
                    <div className="w-full max-w-md animate-in rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl duration-150 zoom-in-95 fade-in">
                        {result.success ? (
                            <div>
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600">
                                    <CheckCircle2 className="h-6 w-6" />
                                </div>
                                <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-xs font-semibold text-emerald-700">
                                    HTTP 201 Created
                                </span>
                                <h3 className="mt-2 text-lg font-bold text-slate-900">
                                    Transaksi Penjualan Berhasil
                                </h3>
                                <p className="mt-1 text-xs text-slate-500">
                                    Stok fisik telah dipotong dengan transaksi
                                    ACID. Jika stok berada di bawah ambang
                                    batas, outbox event otomatis diterbitkan ke
                                    RabbitMQ.
                                </p>

                                <div className="mt-4 space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs">
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">
                                            Transaction ID:
                                        </span>
                                        <span className="font-semibold text-slate-800">
                                            {result.data?.transaction?.transaction_id?.slice(
                                                0,
                                                18,
                                            )}
                                            ...
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">
                                            Total Harga:
                                        </span>
                                        <span className="font-bold text-emerald-700">
                                            Rp{' '}
                                            {result.data?.transaction?.total_price?.toLocaleString(
                                                'id-ID',
                                            )}
                                        </span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-500">
                                            Jumlah Item:
                                        </span>
                                        <span>
                                            {result.data?.transaction?.items
                                                ?.length || 0}{' '}
                                            barang
                                        </span>
                                    </div>
                                </div>

                                <button
                                    onClick={() => setResult(null)}
                                    className="mt-5 w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                                >
                                    Tutup Struk
                                </button>
                            </div>
                        ) : (
                            <div>
                                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-rose-100 text-rose-600">
                                    <AlertTriangle className="h-6 w-6" />
                                </div>
                                <span className="rounded border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-xs font-semibold text-rose-700">
                                    RFC 9457 Problem Details (Status{' '}
                                    {result.error?.status || 409})
                                </span>
                                <h3 className="mt-2 text-lg font-bold text-slate-900">
                                    {result.error?.title || 'Transaksi Ditolak'}
                                </h3>
                                <p className="mt-1 text-xs text-slate-600">
                                    {result.error?.detail ||
                                        'Terjadi konflik ketersediaan stok fisik.'}
                                </p>

                                <div className="mt-4 space-y-1 rounded-lg border border-rose-200 bg-rose-50/60 p-3 font-mono text-xs text-rose-900">
                                    <p>
                                        <strong>Type:</strong>{' '}
                                        {result.error?.type || 'about:blank'}
                                    </p>
                                    <p>
                                        <strong>Status:</strong>{' '}
                                        {result.error?.status || 409}
                                    </p>
                                    {result.error?.instance && (
                                        <p className="truncate">
                                            <strong>Instance:</strong>{' '}
                                            {result.error.instance}
                                        </p>
                                    )}
                                </div>

                                <button
                                    onClick={() => setResult(null)}
                                    className="mt-5 w-full rounded-lg bg-slate-900 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                                >
                                    Kembali ke Kasir
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Modal Tambah Produk */}
            {showTambahProduk && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
                    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <h3 className="text-sm font-bold text-slate-900">
                                Tambah Produk Baru
                            </h3>
                            <button
                                onClick={() => setShowTambahProduk(false)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <form
                            onSubmit={handleTambahProduk}
                            className="mt-4 space-y-3"
                        >
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    SKU
                                </label>
                                <input
                                    type="text"
                                    value={newProduct.sku}
                                    onChange={(e) =>
                                        setNewProduct({
                                            ...newProduct,
                                            sku: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                    placeholder="Contoh: MYK-001"
                                    required
                                />
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Nama Produk
                                </label>
                                <input
                                    type="text"
                                    value={newProduct.name}
                                    onChange={(e) =>
                                        setNewProduct({
                                            ...newProduct,
                                            name: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                    placeholder="Nama produk"
                                    required
                                />
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Harga
                                    </label>
                                    <input
                                        type="number"
                                        value={newProduct.harga}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                harga: e.target.value,
                                            })
                                        }
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                        placeholder="0"
                                        required
                                    />
                                </div>
                                <div>
                                    <label className="mb-1 block text-xs font-medium text-slate-700">
                                        Stok Awal
                                    </label>
                                    <input
                                        type="number"
                                        value={newProduct.stock}
                                        onChange={(e) =>
                                            setNewProduct({
                                                ...newProduct,
                                                stock: e.target.value,
                                            })
                                        }
                                        className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                        placeholder="0"
                                        required
                                    />
                                </div>
                            </div>
                            <div>
                                <label className="mb-1 block text-xs font-medium text-slate-700">
                                    Min. Reorder (opsional)
                                </label>
                                <input
                                    type="number"
                                    value={newProduct.minimum_stock}
                                    onChange={(e) =>
                                        setNewProduct({
                                            ...newProduct,
                                            minimum_stock: e.target.value,
                                        })
                                    }
                                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:ring-2 focus:ring-emerald-500 focus:outline-none"
                                    placeholder="5"
                                />
                            </div>
                            {tambahError && (
                                <p className="text-xs text-rose-600">
                                    {tambahError}
                                </p>
                            )}
                            <div className="flex gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setShowTambahProduk(false)}
                                    className="flex-1 rounded-lg bg-slate-100 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                                >
                                    Batal
                                </button>
                                <button
                                    type="submit"
                                    className="flex-1 rounded-lg bg-emerald-600 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                                >
                                    Simpan
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Modal QRIS Payment */}
            {showQrisModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
                    <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl">
                        <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                            <h3 className="text-sm font-bold text-slate-900">
                                Scan QRIS Pembayaran
                            </h3>
                            <button
                                onClick={() => setShowQrisModal(false)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>
                        <div className="flex flex-col items-center justify-center space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-6">
                            {qrisImage ? (
                                <div className="flex h-48 w-48 items-center justify-center rounded-lg border-2 border-emerald-200 bg-emerald-50 p-2 shadow-inner">
                                    <img
                                        src={qrisImage}
                                        alt="QRIS Image"
                                        className="object-contain h-full w-full rounded-md"
                                    />
                                </div>
                            ) : (
                                <div className="flex h-48 w-48 items-center justify-center rounded-lg border-2 border-slate-300 bg-white p-2 shadow-inner">
                                    <Store className="mb-1 h-10 w-10 text-emerald-600" />
                                    <span>WARUNG KELONTONG</span>
                                    <span className="mt-1 text-xs font-bold text-slate-800">PAK HENDY</span>
                                    <span className="mt-0.5 text-[9px] text-slate-400">QRIS NATIONAL STANDARD</span>
                                </div>
                            )}
                            <div>
                                <p className="text-xs text-slate-500">
                                    Total Pembayaran:
                                </p>
                                <p className="text-lg font-bold text-emerald-700">
                                    Rp {grandTotal.toLocaleString('id-ID')}
                                </p>
                            </div>
                        </div>
                        <p className="mt-4 mb-4 text-[11px] text-slate-500">
                            {qrisImage
                                ? 'Silakan scan QR di atas menggunakan GoPay, OVO, DANA, BCA Mobile, atau QRIS banking lainnya.'
                                : 'Silakan unggah gambar QRIS terlebih dahulu sebelum melakukan pembayaran.'}
                        </p>
                        <button
                            onClick={() => setShowQrisModal(false)}
                            className="w-full rounded-lg bg-emerald-600 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
                        >
                            Konfirmasi Pembayaran QRIS Selesai
                        </button>
                    </div>
                </div>
            )}

            {/* Modal cURL Demo Commands */}
            {showCurlModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
                    <div className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl">
                        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                            <div className="flex items-center gap-2">
                                <Terminal className="h-4 w-4 text-emerald-600" />
                                <h3 className="text-sm font-bold text-slate-900">
                                    cURL Snippet untuk Demo 4 Menit Dosen
                                </h3>
                            </div>
                            <button
                                onClick={() => setShowCurlModal(false)}
                                className="text-slate-400 hover:text-slate-600"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </div>

                        <div className="mt-4 space-y-4 font-mono text-xs">
                            <div>
                                <p className="mb-1 font-sans font-semibold text-slate-700">
                                    1. Demo Request Sukses (201 Created):
                                </p>
                                <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 whitespace-pre text-emerald-400">
                                    {`curl -X POST "http://localhost:8090/api/v1/transaksi" \\
  -H "Content-Type: application/json" \\
  -d '{"items": [{"sku": "MYK-001", "quantity": 1}]}'`}
                                </pre>
                            </div>

                            <div>
                                <p className="mb-1 font-sans font-semibold text-slate-700">
                                    2. Demo Request Gagal Stok Kurang (409
                                    Conflict):
                                </p>
                                <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 whitespace-pre text-amber-300">
                                    {`curl -X POST "http://localhost:8090/api/v1/transaksi" \\
  -H "Content-Type: application/json" \\
  -d '{"items": [{"sku": "MYK-001", "quantity": 9999}]}'`}
                                </pre>
                            </div>

                            <div>
                                <p className="mb-1 font-sans font-semibold text-slate-700">
                                    3. Eksekusi Seluruh Feature Test:
                                </p>
                                <pre className="overflow-x-auto rounded-lg bg-slate-900 p-3 whitespace-pre text-slate-200">
                                    {`php artisan test`}
                                </pre>
                            </div>
                        </div>

                        <button
                            onClick={() => setShowCurlModal(false)}
                            className="mt-5 w-full rounded-lg bg-slate-100 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-200"
                        >
                            Tutup
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Barcode,
  Camera,
  CheckCircle2,
  ListPlus,
  Minus,
  Package,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Truck,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { PosProduct, PosProductCategory } from '@/src/types/pos';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { formatRupiah } from '@/src/utils/validation';

interface InventoryProductFormProps {
  initialProduct?: PosProduct | null;
  onSave: (
    payload: Omit<PosProduct, 'id'>,
    options?: { addAnother?: boolean; editingId?: string }
  ) => void;
  onCancel: () => void;
}

const CATEGORY_OPTIONS: { value: PosProductCategory; label: string }[] = [
  { value: 'Sembako', label: 'Sembako (Minyak, Beras, Gula)' },
  { value: 'Makanan', label: 'Mie, Makanan & Kopi' },
  { value: 'Minuman', label: 'Minuman Dingin & Kemasan' },
  { value: 'Bumbu', label: 'Bumbu Dapur & Penyedap' },
  { value: 'Rumah Tangga', label: 'Kebutuhan Rumah Tangga' },
  { value: 'Rokok', label: 'Rokok & Korek' },
];

const UNIT_OPTIONS = [
  'Pouch',
  'Pcs',
  'Bungkus',
  'Botol',
  'Dus',
  'Renteng',
  'Sak',
  'Kg',
  'Kaleng',
];

export const InventoryProductForm: React.FC<InventoryProductFormProps> = ({
  initialProduct,
  onSave,
  onCancel,
}) => {
  const isEditing = Boolean(initialProduct);

  const [name, setName] = useState(initialProduct?.name ?? '');
  const [category, setCategory] = useState<PosProductCategory>(
    initialProduct?.category ?? 'Sembako'
  );
  const [categoryLabel, setCategoryLabel] = useState(
    initialProduct?.categoryLabel ?? 'Sembako'
  );
  const [customCategoryOpen, setCustomCategoryOpen] = useState(false);
  const [customCategoryInput, setCustomCategoryInput] = useState('');

  const [sku, setSku] = useState(initialProduct?.sku ?? '');
  const [unit, setUnit] = useState(initialProduct?.unit ?? 'Pouch');
  const [brand, setBrand] = useState(initialProduct?.brand ?? '');
  const [description, setDescription] = useState(initialProduct?.description ?? '');

  const [buyPrice, setBuyPrice] = useState<number>(
    initialProduct?.costPrice ?? (initialProduct ? Math.round(initialProduct.price * 0.88) : 32500)
  );
  const [sellPrice, setSellPrice] = useState<number>(
    initialProduct?.price ?? 36000
  );
  const [marginPercent, setMarginPercent] = useState<string>(() => {
    const cost =
      initialProduct?.costPrice ??
      (initialProduct ? Math.round(initialProduct.price * 0.88) : 32500);
    const sell = initialProduct?.price ?? 36000;
    return cost > 0 ? (((sell - cost) / cost) * 100).toFixed(1) : '0';
  });
  const [marginNominal, setMarginNominal] = useState<number>(() => {
    const cost =
      initialProduct?.costPrice ??
      (initialProduct ? Math.round(initialProduct.price * 0.88) : 32500);
    const sell = initialProduct?.price ?? 36000;
    return Math.max(0, sell - cost);
  });

  const [stock, setStock] = useState<number>(initialProduct?.stock ?? 24);
  const [minStock, setMinStock] = useState<number>(initialProduct?.minStock ?? 5);
  const [shelfLocation, setShelfLocation] = useState(
    initialProduct?.shelfLocation ?? 'Rak A - Sembako Depan'
  );
  const [sellInPos, setSellInPos] = useState(initialProduct?.sellInPos ?? true);
  const [sellOnline, setSellOnline] = useState(initialProduct?.sellOnline ?? true);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(
    initialProduct?.imagePreviewUrl ?? null
  );

  const [formFeedback, setFormFeedback] = useState<{
    tone: 'danger' | 'info' | 'success';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!initialProduct) return;
    setName(initialProduct.name);
    setCategory(initialProduct.category);
    setCategoryLabel(initialProduct.categoryLabel);
    setSku(initialProduct.sku);
    setUnit(initialProduct.unit);
    setBrand(initialProduct.brand ?? '');
    setDescription(initialProduct.description ?? '');
    const cost = initialProduct.costPrice ?? Math.round(initialProduct.price * 0.88);
    setBuyPrice(cost);
    setSellPrice(initialProduct.price);
    setMarginNominal(Math.max(0, initialProduct.price - cost));
    setMarginPercent(
      cost > 0 ? (((initialProduct.price - cost) / cost) * 100).toFixed(1) : '0'
    );
    setStock(initialProduct.stock);
    setMinStock(initialProduct.minStock ?? 5);
    setShelfLocation(initialProduct.shelfLocation ?? 'Rak A - Sembako Depan');
    setSellInPos(initialProduct.sellInPos ?? true);
    setSellOnline(initialProduct.sellOnline ?? true);
    setImagePreviewUrl(initialProduct.imagePreviewUrl ?? null);
  }, [initialProduct]);

  const recalcFromSell = (nextBuy: number, nextSell: number) => {
    const profit = Math.max(0, nextSell - nextBuy);
    setMarginNominal(profit);
    setMarginPercent(nextBuy > 0 ? ((profit / nextBuy) * 100).toFixed(1) : '0');
  };

  const handleBuyPriceChange = (val: number) => {
    const clean = Math.max(0, val);
    setBuyPrice(clean);
    recalcFromSell(clean, sellPrice);
  };

  const handleSellPriceChange = (val: number) => {
    const clean = Math.max(0, val);
    setSellPrice(clean);
    recalcFromSell(buyPrice, clean);
  };

  const handleMarginPercentChange = (pctStr: string) => {
    setMarginPercent(pctStr);
    const pct = parseFloat(pctStr) || 0;
    const nominal = Math.round((buyPrice * pct) / 100);
    setMarginNominal(Math.max(0, nominal));
    setSellPrice(Math.max(0, buyPrice + nominal));
  };

  const handleMarginNominalChange = (nominalVal: number) => {
    const clean = Math.max(0, nominalVal);
    setMarginNominal(clean);
    setSellPrice(buyPrice + clean);
    setMarginPercent(buyPrice > 0 ? ((clean / buyPrice) * 100).toFixed(1) : '0');
  };

  const handleGenerateSku = () => {
    const prefixMap: Record<PosProductCategory, string> = {
      Sembako: 'SEM',
      Makanan: 'MIE',
      Minuman: 'MIN',
      Bumbu: 'BMB',
      'Rumah Tangga': 'RTG',
      Rokok: 'RKK',
    };
    const randNum = Math.floor(100 + Math.random() * 900);
    const generated = `WRG-${prefixMap[category]}-${randNum}`;
    setSku(generated);
    setFormFeedback({
      tone: 'info',
      text: `Kode SKU internal baru dibuat: ${generated}`,
    });
  };

  const handleSimulateScan = () => {
    const samples = ['8992775210148', '8998866100234', '8991001221190', '8993175538910'];
    const picked = samples[Math.floor(Math.random() * samples.length)];
    setSku(picked);
    setFormFeedback({
      tone: 'success',
      text: `Barcode terdeteksi oleh scanner: ${picked}`,
    });
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      if (typeof evt.target?.result === 'string') {
        setImagePreviewUrl(evt.target.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const submitForm = (addAnother = false) => {
    if (!name.trim()) {
      setFormFeedback({
        tone: 'danger',
        text: 'Harap isi Nama Produk Dagang terlebih dahulu.',
      });
      return;
    }
    if (!sku.trim()) {
      setFormFeedback({
        tone: 'danger',
        text: 'Barcode atau Kode SKU wajib diisi (klik Acak jika belum ada).',
      });
      return;
    }
    if (sellPrice <= 0) {
      setFormFeedback({
        tone: 'danger',
        text: 'Harga jual etalase harus lebih dari Rp 0.',
      });
      return;
    }

    onSave(
      {
        name: name.trim(),
        sku: sku.trim().toUpperCase(),
        category,
        categoryLabel: categoryLabel.trim() || category,
        price: sellPrice,
        costPrice: buyPrice,
        stock: Math.max(0, stock),
        minStock: Math.max(1, minStock),
        unit,
        brand: brand.trim() || undefined,
        shelfLocation: shelfLocation.trim() || undefined,
        description: description.trim() || undefined,
        sellInPos,
        sellOnline,
        imagePreviewUrl,
      },
      { addAnother, editingId: initialProduct?.id }
    );

    if (addAnother) {
      setName('');
      setSku('');
      setBrand('');
      setDescription('');
      setBuyPrice(0);
      setSellPrice(0);
      setMarginNominal(0);
      setMarginPercent('0');
      setStock(10);
      setImagePreviewUrl(null);
      setFormFeedback({
        tone: 'success',
        text: 'Produk disimpan. Formulir direset untuk input barang berikutnya.',
      });
    }
  };

  const netProfit = sellPrice - buyPrice;

  return (
    <div className="space-y-5">
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-xs font-bold">
            <Package className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isEditing ? 'Perbarui Data Produk' : 'Inventori Cabang Aktif'}</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] tracking-tight">
            {isEditing ? `Edit Produk: ${initialProduct?.name}` : 'Tambah Produk Baru'}
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] max-w-2xl">
            Lengkapi rincian barang dagangan, barcode scanner, modal kulakan, serta
            batas margin keuntungan etalase toko.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="md"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={onCancel}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<Save className="w-4 h-4" />}
            onClick={() => submitForm(false)}
          >
            {isEditing ? 'Simpan Perubahan' : 'Simpan Produk'}
          </Button>
        </div>
      </div>

      {formFeedback && (
        <Alert variant={formFeedback.tone}>{formFeedback.text}</Alert>
      )}

      {/* Main 2-Col Form Grid */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submitForm(false);
        }}
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
      >
        {/* Left Col: Media & Core Identity (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Media Card */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                  Foto &amp; Visual Produk
                </h2>
                <p className="text-xs text-[#64748B]">
                  Tampilkan foto kemasan untuk memudahkan pencarian visual di kasir POS.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] font-semibold text-[#64748B]">
                Rasio 1:1
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
              <div className="sm:col-span-5 relative group aspect-square rounded-2xl bg-[#F8FAFC] border-2 border-dashed border-[#CBD5E1] hover:border-[#2563EB] flex flex-col items-center justify-center p-4 text-center overflow-hidden transition-colors">
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileUpload}
                  aria-label="Unggah foto produk"
                  className="absolute inset-0 opacity-0 cursor-pointer z-10"
                />
                {imagePreviewUrl ? (
                  <>
                    <img
                      src={imagePreviewUrl}
                      alt={name || 'Pratinjau produk'}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setImagePreviewUrl(null);
                      }}
                      aria-label="Hapus foto produk"
                      className="absolute top-2 right-2 z-20 w-8 h-8 rounded-full bg-[#DC2626] text-white flex items-center justify-center shadow-md cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-2">
                    <div className="w-12 h-12 rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center">
                      <Upload className="w-6 h-6" aria-hidden="true" />
                    </div>
                    <p className="text-xs font-bold text-[#1E3A8A]">
                      Sentuh / Pilih Foto
                    </p>
                    <p className="text-[11px] text-[#64748B]">JPG, PNG maks. 2MB</p>
                  </div>
                )}
              </div>

              <div className="sm:col-span-7 space-y-3">
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#EFF6FF] hover:bg-[#DBEAFE] border border-[#DBEAFE] text-[#1E3A8A] text-xs font-semibold cursor-pointer transition-colors">
                    <Upload className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>Pilih dari Galeri</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileUpload}
                      className="sr-only"
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormFeedback({
                        tone: 'info',
                        text: 'Jika tanpa foto, ikon kategori otomatis ditampilkan pada kartu kasir POS.',
                      })
                    }
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F8FAFC] hover:bg-[#F1F5F9] border border-[#E2E8F0] text-[#475569] text-xs font-semibold cursor-pointer"
                  >
                    <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
                    <span>Pakai Ikon Kategori</span>
                  </button>
                </div>

                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-start gap-2.5 text-xs text-[#64748B]">
                  <ShieldCheck
                    className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <p className="leading-relaxed">
                    Gunakan foto asli kemasan dengan teks gramatur jelas agar kasir cepat
                    mengenali barang saat antrean ramai.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Basic Data Card */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                Identitas &amp; Klasifikasi
              </h2>
              <span className="text-xs font-semibold text-[#DC2626]">
                * Wajib diisi
              </span>
            </div>

            {/* Product Name */}
            <div className="space-y-1.5">
              <label
                htmlFor="inv-product-name"
                className="text-xs sm:text-sm font-semibold text-[#0F172A] block"
              >
                Nama Produk Dagang <span className="text-[#DC2626]">*</span>
              </label>
              <div className="relative">
                <input
                  id="inv-product-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Minyak Goreng Sania 2L Pouch"
                  className="w-full h-11 px-4 pr-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:ring-2 focus:ring-[#2563EB]/20 focus:outline-none"
                  required
                />
                <ShoppingBag
                  className="w-4 h-4 text-[#94A3B8] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Category & Quick Label */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="inv-category"
                  className="text-xs sm:text-sm font-semibold text-[#0F172A]"
                >
                  Kategori Produk <span className="text-[#DC2626]">*</span>
                </label>
                <button
                  type="button"
                  onClick={() => setCustomCategoryOpen((prev) => !prev)}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
                >
                  {customCategoryOpen ? 'Tutup Label Kustom' : '+ Sub-label Kategori'}
                </button>
              </div>
              <select
                id="inv-category"
                value={category}
                onChange={(e) => {
                  const val = e.target.value as PosProductCategory;
                  setCategory(val);
                  setCategoryLabel(val);
                }}
                className="w-full h-11 px-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none cursor-pointer"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {customCategoryOpen && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={customCategoryInput}
                    onChange={(e) => setCustomCategoryInput(e.target.value)}
                    placeholder="Contoh: Susu & Olahan / Frozen Food"
                    className="flex-1 h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      if (customCategoryInput.trim()) {
                        setCategoryLabel(customCategoryInput.trim());
                        setCustomCategoryOpen(false);
                        setCustomCategoryInput('');
                      }
                    }}
                  >
                    Terapkan Label
                  </Button>
                </div>
              )}
            </div>

            {/* Barcode / SKU */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="inv-sku"
                  className="text-xs sm:text-sm font-semibold text-[#0F172A]"
                >
                  Barcode / Kode SKU <span className="text-[#DC2626]">*</span>
                </label>
                <span className="text-[11px] text-[#64748B]">
                  Format EAN-13 / SKU Internal
                </span>
              </div>
              <div className="flex flex-col sm:flex-row items-stretch gap-2">
                <div className="relative flex-1">
                  <Barcode
                    className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="inv-sku"
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    placeholder="Pindai barcode atau ketik SKU (misal: WRG-SEM-021)"
                    className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-mono-tabular font-semibold text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                    required
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    leftIcon={<Camera className="w-4 h-4" />}
                    onClick={handleSimulateScan}
                  >
                    Scan
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    leftIcon={<RefreshCw className="w-4 h-4" />}
                    onClick={handleGenerateSku}
                  >
                    Acak
                  </Button>
                </div>
              </div>
            </div>

            {/* Unit & Brand */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="inv-unit"
                  className="text-xs sm:text-sm font-semibold text-[#0F172A] block"
                >
                  Satuan Kemasan Jual
                </label>
                <select
                  id="inv-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full h-11 px-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none cursor-pointer"
                >
                  {UNIT_OPTIONS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="inv-brand"
                  className="text-xs sm:text-sm font-semibold text-[#0F172A] block"
                >
                  Merek / Produsen
                </label>
                <input
                  id="inv-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="Contoh: Indofood, Wings, Sania"
                  className="w-full h-11 px-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="inv-desc"
                  className="text-xs sm:text-sm font-semibold text-[#0F172A]"
                >
                  Catatan / Deskripsi Tambahan
                </label>
                <span className="text-[11px] text-[#64748B]">Opsional</span>
              </div>
              <textarea
                id="inv-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Catatan internal, varian rasa, atau info agen suplier..."
                className="w-full p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none resize-none"
              />
            </div>
          </div>
        </div>

        {/* Right Col: Pricing, Margin & Stock (5 Cols) */}
        <div className="lg:col-span-5 space-y-5">
          {/* Pricing & Margin Card */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center">
                  <Wallet className="w-4 h-4" aria-hidden="true" />
                </div>
                <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                  Harga &amp; Margin
                </h2>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-bold">
                Hitung Otomatis
              </span>
            </div>

            {/* Buy Price */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="inv-buy-price"
                  className="text-xs sm:text-sm font-semibold text-[#0F172A]"
                >
                  Harga Beli (Modal Kulak) <span className="text-[#DC2626]">*</span>
                </label>
                <span className="text-[11px] text-[#64748B]">
                  Per {unit.toLowerCase()}
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                  Rp
                </span>
                <input
                  id="inv-buy-price"
                  type="number"
                  min={0}
                  step={100}
                  value={buyPrice}
                  onChange={(e) => handleBuyPriceChange(Number(e.target.value))}
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-display text-base font-bold font-mono-tabular text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                />
              </div>
            </div>

            {/* Margin Preset Bar */}
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#64748B]">
                  Margin Keuntungan Target
                </span>
                <div className="flex items-center gap-1">
                  {[5, 10, 15].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => handleMarginPercentChange(String(pct))}
                      className="px-2 py-0.5 rounded-md bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#93C5FD] text-[11px] font-bold text-[#1E3A8A] cursor-pointer"
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <div className="flex-1 relative">
                  <input
                    type="number"
                    step="0.1"
                    value={marginPercent}
                    onChange={(e) => handleMarginPercentChange(e.target.value)}
                    aria-label="Persentase margin"
                    className="w-full h-10 px-3 pr-7 rounded-lg bg-white border border-[#E2E8F0] text-sm font-bold font-mono-tabular text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#64748B]">
                    %
                  </span>
                </div>
                <span className="text-xs font-bold text-[#94A3B8]">/</span>
                <div className="flex-1 relative">
                  <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[#64748B]">
                    Rp
                  </span>
                  <input
                    type="number"
                    step={100}
                    value={marginNominal}
                    onChange={(e) =>
                      handleMarginNominalChange(Number(e.target.value))
                    }
                    aria-label="Nominal margin"
                    className="w-full h-10 pl-8 pr-2.5 rounded-lg bg-white border border-[#E2E8F0] text-sm font-bold font-mono-tabular text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
                  />
                </div>
              </div>
            </div>

            {/* Sell Price */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label
                  htmlFor="inv-sell-price"
                  className="text-xs sm:text-sm font-semibold text-[#0F172A]"
                >
                  Harga Jual Etalase Toko{' '}
                  <span className="text-[#DC2626]">*</span>
                </label>
                <span className="text-[11px] font-semibold text-[#2563EB]">
                  Kasir &amp; Label Rak
                </span>
              </div>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-[#2563EB]">
                  Rp
                </span>
                <input
                  id="inv-sell-price"
                  type="number"
                  min={0}
                  step={100}
                  value={sellPrice}
                  onChange={(e) => handleSellPriceChange(Number(e.target.value))}
                  className="w-full h-11 pl-10 pr-4 rounded-xl bg-[#EFF6FF] border border-[#BFDBFE] font-display text-lg font-bold font-mono-tabular text-[#1E3A8A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                  required
                />
              </div>
            </div>

            {/* Profit Sparkline Summary */}
            <div className="rounded-xl p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                  Estimasi Laba Bersih
                </p>
                <p
                  className={`font-display text-base sm:text-lg font-bold font-mono-tabular mt-0.5 ${
                    netProfit >= 0 ? 'text-[#16A34A]' : 'text-[#DC2626]'
                  }`}
                >
                  {netProfit >= 0 ? '+' : ''} {formatRupiah(netProfit)}{' '}
                  <span className="text-xs font-normal text-[#64748B]">
                    / {unit.toLowerCase()}
                  </span>
                </p>
              </div>
              <div className="w-24 h-10 text-[#2563EB] shrink-0">
                <svg className="w-full h-full overflow-visible" fill="none" viewBox="0 0 96 36">
                  <path
                    d="M2 30 Q 24 28, 40 18 T 72 12 T 94 4"
                    stroke="currentColor"
                    strokeLinecap="round"
                    strokeWidth="2.5"
                  />
                  <path
                    d="M2 30 Q 24 28, 40 18 T 72 12 T 94 4 L 94 36 L 2 36 Z"
                    fill="currentColor"
                    fillOpacity="0.12"
                  />
                  <circle cx="94" cy="4" fill="currentColor" r="3.5" />
                </svg>
              </div>
            </div>
          </div>

          {/* Stock & Shelf Card */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center">
                <Store className="w-4 h-4" aria-hidden="true" />
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                Stok &amp; Lokasi Rak
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#0F172A] block">
                  {isEditing ? 'Stok Etalase' : 'Stok Awal Etalase'}
                </label>
                <div className="flex items-center h-11 bg-[#F8FAFC] border border-[#E2E8F0] rounded-xl p-1">
                  <button
                    type="button"
                    onClick={() => setStock((s) => Math.max(0, s - 1))}
                    aria-label="Kurangi stok awal"
                    className="w-9 h-full rounded-lg bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#2563EB] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    min={0}
                    value={stock}
                    onChange={(e) => setStock(Math.max(0, Number(e.target.value)))}
                    aria-label="Jumlah stok"
                    className="w-full text-center bg-transparent font-display font-bold font-mono-tabular text-base text-[#0F172A] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setStock((s) => s + 1)}
                    aria-label="Tambah stok awal"
                    className="w-9 h-full rounded-lg bg-white hover:bg-[#EFF6FF] border border-[#E2E8F0] text-[#2563EB] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="inv-min-stock"
                  className="text-xs font-semibold text-[#0F172A] block"
                >
                  Batas Minimum Alert
                </label>
                <div className="relative">
                  <input
                    id="inv-min-stock"
                    type="number"
                    min={1}
                    value={minStock}
                    onChange={(e) =>
                      setMinStock(Math.max(1, Number(e.target.value)))
                    }
                    className="w-full h-11 px-3.5 pr-16 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] font-display font-bold font-mono-tabular text-base text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
                  />
                  <span className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#64748B]">
                    {unit}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="inv-shelf"
                className="text-xs font-semibold text-[#0F172A] block"
              >
                Lokasi Penyimpanan / Rak
              </label>
              <input
                id="inv-shelf"
                type="text"
                value={shelfLocation}
                onChange={(e) => setShelfLocation(e.target.value)}
                placeholder="Misal: Rak B3, Lemari Pendingin"
                className="w-full h-11 px-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>

            {/* Channel Toggles */}
            <div className="pt-1 space-y-2.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#64748B] block">
                Kanal Penjualan Produk
              </span>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#2563EB]">
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-[#0F172A]">
                      Jual di Kasir POS
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      Tampil di katalog Mesin Kasir POS
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={sellInPos}
                  onChange={(e) => setSellInPos(e.target.checked)}
                  className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                />
              </label>

              <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-white border border-[#E2E8F0] flex items-center justify-center text-[#2563EB]">
                    <Truck className="w-4 h-4" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-[#0F172A]">
                      Tampilkan Pesanan Online
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      Tersedia untuk order WhatsApp &amp; web warga
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={sellOnline}
                  onChange={(e) => setSellOnline(e.target.checked)}
                  className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Bottom Action Bar */}
        <div className="lg:col-span-12 pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            leftIcon={<X className="w-4 h-4" />}
            onClick={onCancel}
          >
            Batal &amp; Kembali
          </Button>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            {!isEditing && (
              <Button
                type="button"
                variant="secondary"
                size="md"
                leftIcon={<ListPlus className="w-4 h-4" />}
                onClick={() => submitForm(true)}
              >
                Simpan &amp; Tambah Barang Lain
              </Button>
            )}
            <Button
              type="submit"
              variant="primary"
              size="md"
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              {isEditing ? 'Simpan Perubahan' : 'Simpan Produk Ini'}
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
};

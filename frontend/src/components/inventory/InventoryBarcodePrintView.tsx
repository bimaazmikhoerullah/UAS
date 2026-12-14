import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Grid,
  Info,
  Keyboard,
  Minus,
  Package,
  Plus,
  Printer,
  ReceiptText,
  RotateCcw,
  Tag,
  Trash2,
} from 'lucide-react';
import { PosProduct } from '@/src/types/pos';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { formatRupiah } from '@/src/utils/validation';
import { usePosFlow } from '@/src/context/PosFlowContext';

interface InventoryBarcodePrintViewProps {
  products: PosProduct[];
  initialSelectedIds?: string[];
  outletName: string;
  onBack: () => void;
}

type PaperFormatId = 'thermal_50_30' | 'a4_108' | 'mini_30_20';

interface PrintQueueRow {
  product: PosProduct;
  qty: number;
}

export const InventoryBarcodePrintView: React.FC<
  InventoryBarcodePrintViewProps
> = ({ products, initialSelectedIds, outletName, onBack }) => {
  const [paperFormat, setPaperFormat] =
    useState<PaperFormatId>('thermal_50_30');
  const [showStoreName, setShowStoreName] = useState(true);
  const [showProductName, setShowProductName] = useState(true);
  const [showPrice, setShowPrice] = useState(true);
  const [showBarcode, setShowBarcode] = useState(true);
  const [showExpiry, setShowExpiry] = useState(false);
  const [showUnit, setShowUnit] = useState(true);
  const [zoomScale, setZoomScale] = useState<'fit' | '100' | '150'>('fit');

  const { uiState, updateUiState, appDataReady } = usePosFlow();
  const storedBarcode = uiState.barcode as
    | {
        paperFormat?: PaperFormatId;
        showStoreName?: boolean;
        showProductName?: boolean;
        showPrice?: boolean;
        showBarcode?: boolean;
        showExpiry?: boolean;
        showUnit?: boolean;
        zoomScale?: 'fit' | '100' | '150';
      }
    | undefined;
  const barcodeHydratedRef = useRef(false);

  useEffect(() => {
    if (!appDataReady || barcodeHydratedRef.current || !storedBarcode) return;
    barcodeHydratedRef.current = true;
    if (storedBarcode.paperFormat) setPaperFormat(storedBarcode.paperFormat);
    if (typeof storedBarcode.showStoreName === 'boolean') setShowStoreName(storedBarcode.showStoreName);
    if (typeof storedBarcode.showProductName === 'boolean') setShowProductName(storedBarcode.showProductName);
    if (typeof storedBarcode.showPrice === 'boolean') setShowPrice(storedBarcode.showPrice);
    if (typeof storedBarcode.showBarcode === 'boolean') setShowBarcode(storedBarcode.showBarcode);
    if (typeof storedBarcode.showExpiry === 'boolean') setShowExpiry(storedBarcode.showExpiry);
    if (typeof storedBarcode.showUnit === 'boolean') setShowUnit(storedBarcode.showUnit);
    if (storedBarcode.zoomScale) setZoomScale(storedBarcode.zoomScale);
  }, [appDataReady, storedBarcode]);

  useEffect(() => {
    if (!appDataReady) return;
    updateUiState({
      barcode: {
        paperFormat,
        showStoreName,
        showProductName,
        showPrice,
        showBarcode,
        showExpiry,
        showUnit,
        zoomScale,
      },
    });
  }, [
    appDataReady,
    paperFormat,
    showStoreName,
    showProductName,
    showPrice,
    showBarcode,
    showExpiry,
    showUnit,
    zoomScale,
    updateUiState,
  ]);

  const buildInitialQueue = (): PrintQueueRow[] => {
    const picked =
      initialSelectedIds && initialSelectedIds.length > 0
        ? products.filter((p) => initialSelectedIds.includes(p.id))
        : products.slice(0, 4);
    return picked.map((product, idx) => ({
      product,
      qty: idx === 2 ? 20 : 10,
    }));
  };

  const [queue, setQueue] = useState<PrintQueueRow[]>(buildInitialQueue);
  const [addProductId, setAddProductId] = useState<string>('');
  const [printSuccessMsg, setPrintSuccessMsg] = useState<string | null>(null);

  const availableToAdd = useMemo(
    () =>
      products.filter((p) => !queue.some((q) => q.product.id === p.id)),
    [products, queue]
  );

  const totalLabels = useMemo(
    () => queue.reduce((sum, item) => sum + item.qty, 0),
    [queue]
  );

  const activePreviewItem = queue[0]?.product ?? products[0] ?? null;
  const secondaryPreviewItem = queue[1]?.product ?? products[1] ?? null;

  const updateRowQty = (productId: string, nextQty: number) => {
    const clamped = Math.min(500, Math.max(1, nextQty));
    setQueue((prev) =>
      prev.map((row) =>
        row.product.id === productId ? { ...row, qty: clamped } : row
      )
    );
  };

  const removeRow = (productId: string) => {
    setQueue((prev) => prev.filter((row) => row.product.id !== productId));
  };

  const handleAddProductToQueue = () => {
    const targetId = addProductId || availableToAdd[0]?.id;
    const found = products.find((p) => p.id === targetId);
    if (!found) return;
    setQueue((prev) => [...prev, { product: found, qty: 10 }]);
    setAddProductId('');
  };

  const handleReset = () => {
    setPaperFormat('thermal_50_30');
    setShowStoreName(true);
    setShowProductName(true);
    setShowPrice(true);
    setShowBarcode(true);
    setShowExpiry(false);
    setShowUnit(true);
    setZoomScale('fit');
    setQueue(buildInitialQueue());
    setPrintSuccessMsg(null);
  };

  const handlePrint = () => {
    setPrintSuccessMsg(
      `${totalLabels} label barcode (${
        paperFormat === 'thermal_50_30'
          ? 'Thermal 50x30 mm'
          : paperFormat === 'a4_108'
          ? 'Stiker A4 T&J 108'
          : 'Label Mini 30x20'
      }) dikirim ke antrean printer.`
    );
  };

  const previewTransformClass =
    zoomScale === '150'
      ? 'scale-110'
      : zoomScale === '100'
      ? 'scale-105'
      : 'scale-100';

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2 flex-wrap">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={onBack}
            >
              Kembali ke Produk
            </Button>
            <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-bold uppercase tracking-wider">
              Modul Kasir &amp; Etalase
            </span>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16A34A]">
              <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
              Siap Cetak
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#1E3A8A] tracking-tight">
            Cetak Barcode &amp; Label Rak
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] max-w-2xl">
            Pilih produk, sesuaikan ukuran kertas label thermal atau stiker A4, dan
            cetak barcode untuk etalase warung.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="md"
            leftIcon={<RotateCcw className="w-4 h-4" />}
            onClick={handleReset}
          >
            Reset Pilihan
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            disabled={queue.length === 0}
            leftIcon={<Printer className="w-4 h-4" />}
            onClick={handlePrint}
          >
            Cetak Barcode ({totalLabels} Label)
          </Button>
        </div>
      </div>

      {printSuccessMsg && (
        <Alert variant="success" title="Perintah Cetak Dikirim">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs sm:text-sm">{printSuccessMsg}</span>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPrintSuccessMsg(null)}
            >
              Tutup
            </Button>
          </div>
        </Alert>
      )}

      {/* Main 2-Col Split Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left Column: Config & Queue (7 Cols) */}
        <div className="lg:col-span-7 space-y-5">
          {/* Paper Format */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                Format Kertas &amp; Printer
              </h2>
              <span className="text-xs text-[#64748B]">Pilih profil stiker</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {[
                {
                  id: 'thermal_50_30' as const,
                  title: 'Thermal (50x30 mm)',
                  sub: 'Label Rak Standar',
                  badge: 'THERMAL ROLL',
                  Icon: ReceiptText,
                },
                {
                  id: 'a4_108' as const,
                  title: 'Stiker A4 (T&J 108)',
                  sub: '38 x 18 mm (80 pcs/lbr)',
                  badge: 'INKJET / LASER',
                  Icon: Grid,
                },
                {
                  id: 'mini_30_20' as const,
                  title: 'Label Mini (30x20)',
                  sub: 'Permen / Barang Kecil',
                  badge: 'MICRO THERMAL',
                  Icon: Tag,
                },
              ].map((opt) => {
                const selected = paperFormat === opt.id;
                const Icon = opt.Icon;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaperFormat(opt.id)}
                    className={`text-left p-3.5 rounded-xl border transition-all cursor-pointer flex flex-col justify-between ${
                      selected
                        ? 'bg-[#EFF6FF] border-[#2563EB] ring-2 ring-[#2563EB]/20'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] hover:bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <Icon
                        className={`w-5 h-5 ${
                          selected ? 'text-[#2563EB]' : 'text-[#64748B]'
                        }`}
                        aria-hidden="true"
                      />
                      {selected ? (
                        <span className="w-5 h-5 rounded-full bg-[#2563EB] text-white flex items-center justify-center">
                          <Check className="w-3 h-3" />
                        </span>
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-[#CBD5E1]" />
                      )}
                    </div>
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#0F172A]">
                        {opt.title}
                      </p>
                      <p className="text-xs text-[#64748B] mt-0.5">{opt.sub}</p>
                      <span
                        className={`inline-block mt-2 text-[10px] font-bold uppercase tracking-wider ${
                          selected ? 'text-[#2563EB]' : 'text-[#64748B]'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Label Visual Elements */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs space-y-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                Elemen Visual Label
              </h2>
              <span className="text-xs text-[#64748B]">
                Centang data yang dicetak
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
              {[
                {
                  label: 'Nama Warung',
                  sub: outletName.slice(0, 20),
                  checked: showStoreName,
                  toggle: setShowStoreName,
                },
                {
                  label: 'Nama Produk',
                  sub: 'Judul etalase tebal',
                  checked: showProductName,
                  toggle: setShowProductName,
                },
                {
                  label: 'Harga Jual',
                  sub: 'Font besar & tebal',
                  checked: showPrice,
                  toggle: setShowPrice,
                },
                {
                  label: 'Barcode & SKU',
                  sub: 'Code 128 Standar',
                  checked: showBarcode,
                  toggle: setShowBarcode,
                },
                {
                  label: 'Tgl Kadaluarsa',
                  sub: 'Opsional makanan segar',
                  checked: showExpiry,
                  toggle: setShowExpiry,
                },
                {
                  label: 'Satuan Barang',
                  sub: '/pcs, /kg, /pouch',
                  checked: showUnit,
                  toggle: setShowUnit,
                },
              ].map((cfg) => (
                <label
                  key={cfg.label}
                  className={`flex items-center gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-colors ${
                    cfg.checked
                      ? 'bg-[#EFF6FF]/60 border-[#BFDBFE]'
                      : 'bg-[#F8FAFC] border-[#E2E8F0]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={cfg.checked}
                    onChange={(e) => cfg.toggle(e.target.checked)}
                    className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB]"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F172A]">
                      {cfg.label}
                    </p>
                    <p className="text-[11px] text-[#64748B] truncate">
                      {cfg.sub}
                    </p>
                  </div>
                </label>
              ))}
            </div>
          </div>

          {/* Print Queue Table */}
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Package className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
                <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                  Daftar Produk yang Dicetak
                </h2>
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A] text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                Total: {totalLabels} Label Siap Cetak
              </span>
            </div>

            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#F8FAFC] text-[#64748B] text-[11px] font-bold uppercase border-b border-[#E2E8F0]">
                  <tr>
                    <th className="py-2.5 px-3.5">Produk &amp; SKU</th>
                    <th className="py-2.5 px-3.5">Harga Retail</th>
                    <th className="py-2.5 px-3.5 text-center">Jumlah Label</th>
                    <th className="py-2.5 px-3.5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {queue.map(({ product, qty }) => (
                    <tr key={product.id} className="hover:bg-[#F8FAFC]">
                      <td className="py-3 px-3.5">
                        <p className="font-semibold text-[#0F172A]">
                          {product.name}
                        </p>
                        <p className="text-[11px] font-mono-tabular text-[#64748B]">
                          {product.sku} • {product.unit}
                        </p>
                      </td>
                      <td className="py-3 px-3.5 font-bold font-mono-tabular text-[#0F172A]">
                        {formatRupiah(product.price)}
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="flex items-center justify-center">
                          <div className="inline-flex items-center bg-[#F8FAFC] border border-[#E2E8F0] rounded-lg p-0.5">
                            <button
                              type="button"
                              onClick={() => updateRowQty(product.id, qty - 1)}
                              aria-label={`Kurangi label ${product.name}`}
                              className="w-7 h-7 rounded flex items-center justify-center text-[#64748B] hover:text-[#2563EB] hover:bg-white cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={qty}
                              onChange={(e) =>
                                updateRowQty(product.id, Number(e.target.value))
                              }
                              aria-label={`Jumlah label ${product.name}`}
                              className="w-12 text-center bg-transparent font-bold font-mono-tabular text-xs text-[#0F172A] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => updateRowQty(product.id, qty + 1)}
                              aria-label={`Tambah label ${product.name}`}
                              className="w-7 h-7 rounded flex items-center justify-center text-[#64748B] hover:text-[#2563EB] hover:bg-white cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => removeRow(product.id)}
                          aria-label={`Hapus ${product.name} dari antrean cetak`}
                          className="p-1.5 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#FEF2F2] cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                  {queue.length === 0 && (
                    <tr>
                      <td
                        colSpan={4}
                        className="py-6 text-center text-xs text-[#64748B]"
                      >
                        Antrean cetak kosong. Pilih produk di bawah untuk ditambahkan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Add Product Row */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
              {availableToAdd.length > 0 ? (
                <div className="flex items-center gap-2 flex-1">
                  <select
                    aria-label="Pilih produk untuk ditambah ke antrean cetak"
                    value={addProductId || availableToAdd[0]?.id}
                    onChange={(e) => setAddProductId(e.target.value)}
                    className="flex-1 h-9 px-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-medium text-[#0F172A]"
                  >
                    {availableToAdd.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<Plus className="w-3.5 h-3.5" />}
                    onClick={handleAddProductToQueue}
                  >
                    Tambah ke Antrean
                  </Button>
                </div>
              ) : (
                <span className="text-xs text-[#64748B]">
                  Semua produk katalog sudah masuk ke antrean cetak.
                </span>
              )}

              <span className="text-xs text-[#64748B] shrink-0">
                Estimasi roll terpakai:{' '}
                <strong className="text-[#1E3A8A] font-mono-tabular">
                  ~{(totalLabels * 0.032).toFixed(1)} Meter
                </strong>
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Sticky Live Preview (5 Cols) */}
        <div className="lg:col-span-5 space-y-4 lg:sticky lg:top-20">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-display text-sm sm:text-base font-bold text-[#0F172A]">
                Pratinjau Hasil Cetak
              </span>
              <div className="flex items-center gap-1 bg-[#F8FAFC] border border-[#E2E8F0] p-0.5 rounded-lg">
                {(['fit', '100', '150'] as const).map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setZoomScale(z)}
                    className={`px-2 py-0.5 rounded text-[11px] font-bold cursor-pointer ${
                      zoomScale === z
                        ? 'bg-white text-[#2563EB] shadow-xs'
                        : 'text-[#64748B] hover:text-[#0F172A]'
                    }`}
                  >
                    {z === 'fit' ? 'Fit' : `${z}%`}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <Printer className="w-5 h-5 text-[#2563EB] shrink-0" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#0F172A] truncate">
                  Printer: Epson TM-T82 / Thermal USB (Ready)
                </p>
                <p className="text-[11px] text-[#64748B]">
                  DPI: 203 dpi • Kecepatan: 90mm/detik • ESC/POS
                </p>
              </div>
              <span className="w-2 h-2 rounded-full bg-[#16A34A] shrink-0" />
            </div>
          </div>

          {/* Paper Preview Surface */}
          <div className="bg-[#EFF6FF] border border-[#DBEAFE] rounded-2xl p-6 flex flex-col items-center justify-center overflow-hidden space-y-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A8A]">
              Preview Fisik{' '}
              {paperFormat === 'thermal_50_30'
                ? '50 x 30 mm'
                : paperFormat === 'a4_108'
                ? '38 x 18 mm (A4)'
                : '30 x 20 mm'}
            </p>

            {activePreviewItem ? (
              <div
                className={`w-full max-w-[310px] bg-white rounded-xl border border-[#CBD5E1] shadow-md p-4 space-y-2.5 transition-transform duration-200 ${previewTransformClass}`}
              >
                {showStoreName && (
                  <div className="flex items-center justify-between pb-1.5 border-b border-dashed border-[#CBD5E1]">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#0F172A] truncate">
                      {outletName}
                    </span>
                    <span className="text-[9px] font-mono-tabular text-[#64748B]">
                      KASIR #01
                    </span>
                  </div>
                )}

                <div>
                  {showProductName && (
                    <p className="font-display text-sm font-extrabold text-[#0F172A] leading-tight">
                      {activePreviewItem.name}
                    </p>
                  )}
                  {showUnit && (
                    <p className="text-[11px] text-[#64748B] mt-0.5">
                      Satuan: {activePreviewItem.unit} •{' '}
                      {activePreviewItem.categoryLabel}
                    </p>
                  )}
                </div>

                {showBarcode && (
                  <div className="py-1 flex flex-col items-center bg-white">
                    <svg
                      className="w-full h-10 text-[#0F172A]"
                      preserveAspectRatio="none"
                      viewBox="0 0 240 50"
                      aria-hidden="true"
                    >
                      <rect fill="currentColor" height="42" width="3" x="0" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="5" y="0" />
                      <rect fill="currentColor" height="42" width="4" x="11" y="0" />
                      <rect fill="currentColor" height="42" width="1" x="18" y="0" />
                      <rect fill="currentColor" height="42" width="5" x="22" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="30" y="0" />
                      <rect fill="currentColor" height="42" width="4" x="34" y="0" />
                      <rect fill="currentColor" height="42" width="1" x="42" y="0" />
                      <rect fill="currentColor" height="42" width="3" x="46" y="0" />
                      <rect fill="currentColor" height="42" width="6" x="52" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="62" y="0" />
                      <rect fill="currentColor" height="42" width="4" x="68" y="0" />
                      <rect fill="currentColor" height="42" width="1" x="75" y="0" />
                      <rect fill="currentColor" height="42" width="5" x="80" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="89" y="0" />
                      <rect fill="currentColor" height="42" width="4" x="94" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="102" y="0" />
                      <rect fill="currentColor" height="42" width="5" x="108" y="0" />
                      <rect fill="currentColor" height="42" width="1" x="117" y="0" />
                      <rect fill="currentColor" height="42" width="3" x="122" y="0" />
                      <rect fill="currentColor" height="42" width="6" x="128" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="138" y="0" />
                      <rect fill="currentColor" height="42" width="4" x="144" y="0" />
                      <rect fill="currentColor" height="42" width="1" x="152" y="0" />
                      <rect fill="currentColor" height="42" width="5" x="156" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="165" y="0" />
                      <rect fill="currentColor" height="42" width="4" x="171" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="179" y="0" />
                      <rect fill="currentColor" height="42" width="6" x="185" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="195" y="0" />
                      <rect fill="currentColor" height="42" width="3" x="201" y="0" />
                      <rect fill="currentColor" height="42" width="1" x="208" y="0" />
                      <rect fill="currentColor" height="42" width="4" x="213" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="221" y="0" />
                      <rect fill="currentColor" height="42" width="5" x="227" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="235" y="0" />
                      <rect fill="currentColor" height="42" width="2" x="238" y="0" />
                    </svg>
                    <span className="font-mono-tabular text-[11px] font-bold tracking-widest text-[#0F172A] mt-0.5">
                      {activePreviewItem.sku}
                    </span>
                  </div>
                )}

                {(showPrice || showExpiry) && (
                  <div className="pt-2 border-t border-dashed border-[#CBD5E1] flex items-end justify-between">
                    {showPrice ? (
                      <div>
                        <span className="block text-[9px] font-bold uppercase text-[#64748B]">
                          Harga Etalase
                        </span>
                        <span className="font-display text-2xl font-extrabold font-mono-tabular text-[#0F172A] leading-none">
                          {formatRupiah(activePreviewItem.price)}
                        </span>
                      </div>
                    ) : (
                      <div />
                    )}
                    {showExpiry && (
                      <div className="text-right">
                        <span className="block text-[9px] font-bold uppercase text-[#64748B]">
                          Baik Sebelum
                        </span>
                        <span className="font-mono-tabular text-[11px] font-bold text-[#0F172A]">
                          12/2027
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-[#64748B]">
                Belum ada produk dipilih.
              </div>
            )}

            {secondaryPreviewItem && (
              <div className="w-full max-w-[280px] bg-white/80 border border-[#DBEAFE] rounded-lg px-3 py-2 flex items-center justify-between opacity-75">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase text-[#0F172A] truncate">
                    {secondaryPreviewItem.name}
                  </p>
                  <p className="text-[9px] font-mono-tabular text-[#64748B]">
                    {secondaryPreviewItem.sku}
                  </p>
                </div>
                <span className="text-xs font-bold font-mono-tabular text-[#0F172A]">
                  {formatRupiah(secondaryPreviewItem.price)}
                </span>
              </div>
            )}

            <p className="text-[11px] text-[#64748B] text-center flex items-start gap-1.5 max-w-xs pt-1">
              <Info className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
              <span>
                Margin otomatis dikompensasi 1.5mm agar hasil potong label thermal
                tetap presisi.
              </span>
            </p>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Keyboard className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
              <div>
                <p className="text-xs font-bold text-[#0F172A]">Pintasan Cepat</p>
                <p className="text-[11px] text-[#64748B]">
                  Cetak label etalase kapan saja
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded bg-[#F8FAFC] border border-[#E2E8F0] font-mono-tabular text-[11px] font-bold text-[#1E3A8A]">
              CTRL + P
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

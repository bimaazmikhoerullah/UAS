import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, PackagePlus, RefreshCw } from 'lucide-react';
import { api, apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { formatRupiah } from '@/src/utils/validation';

interface StockMonitorRow {
  sku: string;
  name: string;
  stock: number;
  minimum_stock: number;
  status: 'out_of_stock' | 'low_stock' | 'healthy';
  inventory_value: number;
}

interface StockMonitorResponse {
  total_products?: number;
  out_of_stock_count?: number;
  low_stock_count?: number;
  total_inventory_value?: number;
  data?: StockMonitorRow[];
}

interface ReorderRow {
  id: number;
  sku: string;
  quantity: number;
  supplier?: string | null;
  status: string;
  notes?: string | null;
  created_at?: string | null;
}

interface InventoryReorderViewProps {
  outletName: string;
  onBack: () => void;
}

const STATUS_LABELS: Record<StockMonitorRow['status'], string> = {
  out_of_stock: 'Habis',
  low_stock: 'Menipis',
  healthy: 'Aman',
};

const STATUS_CLASSES: Record<StockMonitorRow['status'], string> = {
  out_of_stock: 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]',
  low_stock: 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]',
  healthy: 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]',
};

/**
 * Pemantauan stok & pemesanan ulang supplier dari backend
 * (GET /persediaan/monitor, GET/POST /persediaan/reorder).
 */
export const InventoryReorderView: React.FC<InventoryReorderViewProps> = ({ outletName, onBack }) => {
  const [monitor, setMonitor] = useState<StockMonitorResponse | null>(null);
  const [reorders, setReorders] = useState<ReorderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState('');
  const [skuFilter, setSkuFilter] = useState('');

  const [formProduct, setFormProduct] = useState<StockMonitorRow | null>(null);
  const [formQuantity, setFormQuantity] = useState('');
  const [formSupplier, setFormSupplier] = useState('');
  const [formNotes, setFormNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const loadMonitor = useCallback(async () => {
    try {
      const res = await apiFetch<StockMonitorResponse>('/persediaan/monitor');
      setMonitor(res);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat pemantauan stok.');
    }
  }, []);

  const loadReorders = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.set('status', statusFilter);
      if (skuFilter.trim()) params.set('sku', skuFilter.trim());
      const query = params.toString();
      const res = await apiFetch<{ data?: ReorderRow[] }>(
        `/persediaan/reorder${query ? `?${query}` : ''}`
      );
      setReorders(res.data ?? []);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat daftar pemesanan ulang.');
    }
  }, [statusFilter, skuFilter]);

  useEffect(() => {
    void (async () => {
      setLoading(true);
      await loadMonitor();
      await loadReorders();
      setLoading(false);
    })();
  }, [loadMonitor]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadReorders();
    }, 450);
    return () => window.clearTimeout(timer);
  }, [loadReorders]);

  const openReorderForm = (row: StockMonitorRow) => {
    setFormProduct(row);
    setFormQuantity(String(Math.max(1, row.minimum_stock - row.stock)));
    setFormSupplier('');
    setFormNotes('');
    setError(null);
  };

  const handleSubmitReorder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formProduct) return;
    setSaving(true);
    setError(null);
    void (async () => {
      try {
        await api.post('/persediaan/reorder', {
          sku: formProduct.sku,
          quantity: Math.max(1, Number(formQuantity) || 1),
          supplier: formSupplier.trim() || null,
          notes: formNotes.trim() || null,
        });
        setSuccess(`Pemesanan ulang ${formProduct.sku} (${formProduct.name}) berhasil dibuat.`);
        setFormProduct(null);
        await loadReorders();
      } catch (err) {
        setError(
          err instanceof ApiError ? err.message : 'Pemesanan ulang gagal disimpan ke server.'
        );
      } finally {
        setSaving(false);
      }
    })();
  };

  const monitorRows = monitor?.data ?? [];

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={onBack}
          >
            Kembali
          </Button>
          <div>
            <h1 className="font-display text-xl sm:text-2xl font-bold text-[#0F172A]">
              Stok Menipis &amp; Pemesanan Ulang
            </h1>
            <p className="text-xs text-[#64748B]">
              Pemantauan stok {outletName} dari server beserta pengajuan pesan ulang ke supplier.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          leftIcon={<RefreshCw className="w-4 h-4" />}
          onClick={() => {
            void loadMonitor();
            void loadReorders();
          }}
        >
          Muat Ulang
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Persediaan bermasalah">
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" title="Berhasil">
          {success}
        </Alert>
      )}

      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">Total Produk</p>
          <p className="font-display text-2xl font-bold font-mono-tabular text-[#0F172A] mt-1">
            {monitor?.total_products ?? '-'}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">Stok Habis</p>
          <p className="font-display text-2xl font-bold font-mono-tabular text-[#991B1B] mt-1">
            {monitor?.out_of_stock_count ?? '-'}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">Stok Menipis</p>
          <p className="font-display text-2xl font-bold font-mono-tabular text-[#92400E] mt-1">
            {monitor?.low_stock_count ?? '-'}
          </p>
        </div>
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs">
          <p className="text-xs font-semibold text-[#64748B]">Nilai Inventori (harga jual)</p>
          <p className="font-display text-xl font-bold font-mono-tabular text-[#1E3A8A] mt-1">
            {monitor ? formatRupiah(monitor.total_inventory_value ?? 0) : '-'}
          </p>
        </div>
      </section>

      {formProduct && (
        <form
          onSubmit={handleSubmitReorder}
          className="bg-[#EFF6FF] rounded-2xl border border-[#DBEAFE] p-4 space-y-3"
        >
          <h2 className="font-display text-base font-bold text-[#1E3A8A]">
            Pesan Ulang: {formProduct.name} ({formProduct.sku})
          </h2>
          <p className="text-xs text-[#475569]">
            Stok saat ini {formProduct.stock} dari minimum {formProduct.minimum_stock}.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Jumlah Pesan"
              type="number"
              min="1"
              required
              value={formQuantity}
              onChange={(e) => setFormQuantity(e.target.value)}
            />
            <Input
              label="Supplier"
              value={formSupplier}
              onChange={(e) => setFormSupplier(e.target.value)}
              placeholder="Contoh: PT Sumber Jaya"
            />
            <Input
              label="Catatan"
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              placeholder="Opsional"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setFormProduct(null)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={saving}
              leftIcon={<PackagePlus className="w-4 h-4" />}
            >
              Buat Pesanan Ulang
            </Button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0]">
          <h2 className="font-display text-base font-bold text-[#0F172A]">Pemantauan Stok</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider border-b border-[#E2E8F0]">
                <th className="py-3 px-4">Produk</th>
                <th className="py-3 px-4 text-center">Stok</th>
                <th className="py-3 px-4 text-center">Minimum</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Nilai Inventori</th>
                <th className="py-3 px-4 text-center">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-center text-[#64748B]">
                    Memuat pemantauan stok…
                  </td>
                </tr>
              ) : monitorRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-center text-[#64748B]">
                    Belum ada produk untuk dipantau.
                  </td>
                </tr>
              ) : (
                monitorRows.map((row) => (
                  <tr key={row.sku} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-4">
                      <p className="font-bold text-[#0F172A]">{row.name}</p>
                      <p className="text-[11px] font-mono-tabular text-[#64748B]">{row.sku}</p>
                    </td>
                    <td className="py-3 px-4 text-center font-mono-tabular font-bold text-[#0F172A]">
                      {row.stock}
                    </td>
                    <td className="py-3 px-4 text-center font-mono-tabular text-[#0F172A]">
                      {row.minimum_stock}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <span
                        className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold ${STATUS_CLASSES[row.status]}`}
                      >
                        {STATUS_LABELS[row.status]}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono-tabular text-[#0F172A]">
                      {formatRupiah(row.inventory_value)}
                    </td>
                    <td className="py-3 px-4 text-center">
                      {row.status !== 'healthy' && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          leftIcon={<PackagePlus className="w-3.5 h-3.5" />}
                          onClick={() => openReorderForm(row)}
                        >
                          Pesan Ulang
                        </Button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-[#E2E8F0] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <h2 className="font-display text-base font-bold text-[#0F172A]">
            Daftar Pemesanan Ulang
          </h2>
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
              aria-label="Filter status reorder"
            >
              <option value="">Semua status</option>
              <option value="pending">Pending</option>
              <option value="sent">Terkirim</option>
              <option value="confirmed">Dikonfirmasi</option>
              <option value="received">Diterima</option>
            </select>
            <Input
              label=""
              placeholder="Filter SKU…"
              value={skuFilter}
              onChange={(e) => setSkuFilter(e.target.value)}
            />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider border-b border-[#E2E8F0]">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4 text-center">Jumlah</th>
                <th className="py-3 px-4">Supplier</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4">Catatan</th>
                <th className="py-3 px-4">Dibuat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {reorders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 px-4 text-center text-[#64748B]">
                    Belum ada pemesanan ulang yang cocok dengan filter.
                  </td>
                </tr>
              ) : (
                reorders.map((reorder) => (
                  <tr key={reorder.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3 px-4 font-mono-tabular font-bold text-[#0F172A]">
                      {reorder.sku}
                    </td>
                    <td className="py-3 px-4 text-center font-mono-tabular text-[#0F172A]">
                      {reorder.quantity}
                    </td>
                    <td className="py-3 px-4 text-[#0F172A]">{reorder.supplier ?? '-'}</td>
                    <td className="py-3 px-4 text-center">
                      <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-bold bg-[#EFF6FF] text-[#1E3A8A] border border-[#DBEAFE]">
                        {reorder.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-[#64748B]">{reorder.notes ?? '-'}</td>
                    <td className="py-3 px-4 font-mono-tabular text-[#64748B]">
                      {reorder.created_at
                        ? new Date(reorder.created_at).toLocaleString('id-ID')
                        : '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

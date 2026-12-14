import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Factory } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api, apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';

interface ProductionOrder {
  id: number | string;
  product_sku: string;
  quantity: number;
  status?: string | null;
  created_at?: string | null;
}

const STATUS_OPTIONS = [
  { value: 'pending', label: 'Pending' },
  { value: 'in_progress', label: 'Sedang Dibuat' },
  { value: 'completed', label: 'Selesai' },
  { value: 'cancelled', label: 'Batal' },
] as const;

export const ManufacturingPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [orders, setOrders] = useState<ProductionOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ product_sku: '', quantity: '', status: 'pending' });

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: ProductionOrder[] }>('/manufacturing/orders');
      setOrders(res.data ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat orders produksi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOrders();
  }, [loadOrders]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    void (async () => {
      try {
        await api.post('/manufacturing/orders', {
          product_sku: form.product_sku.trim(),
          quantity: Math.max(1, parseInt(form.quantity, 10) || 1),
          status: form.status,
        });
        setShowForm(false);
        setForm({ product_sku: '', quantity: '', status: 'pending' });
        setSuccess(`Perintah produksi "${form.product_sku.trim()}" berhasil dibuat.`);
        await loadOrders();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Gagal membuat order produksi.');
      } finally {
        setSaving(false);
      }
    })();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('dashboard')}
          >
            Kembali
          </Button>
          <div>
            <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Manufacturing Orders</h1>
            <p className="text-xs text-[#64748B]">Perintah produksi dari server.</p>
          </div>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<Factory className="w-4 h-4" />}
          onClick={() => setShowForm((prev) => !prev)}
        >
          {showForm ? 'Batal' : 'Buat Order'}
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Produksi bermasalah">
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" title="Berhasil">
          {success}
        </Alert>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-xl border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
        >
          <Input
            label="SKU Produk"
            required
            value={form.product_sku}
            onChange={(e) => setForm({ ...form, product_sku: e.target.value })}
            placeholder="Contoh: SMK-001"
          />
          <Input
            label="Jumlah"
            required
            type="number"
            min="1"
            value={form.quantity}
            onChange={(e) => setForm({ ...form, quantity: e.target.value })}
          />
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Status Awal</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
            >
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3 flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Buat Order Produksi
            </Button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[560px]">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider border-b border-[#E2E8F0]">
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4">Quantity</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Dibuat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-[#64748B]">
                    Memuat order produksi…
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-[#64748B]">
                    Belum ada order produksi.
                  </td>
                </tr>
              ) : (
                orders.map((order) => (
                  <tr key={order.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-4 font-mono-tabular font-bold text-[#0F172A]">
                      {order.product_sku}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[#0F172A]">{order.quantity}</td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{order.status ?? 'pending'}</td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[#64748B]">
                      {order.created_at
                        ? new Date(order.created_at).toLocaleString('id-ID')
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

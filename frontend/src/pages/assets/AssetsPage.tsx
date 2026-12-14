import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, PackagePlus } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api, apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { formatRupiah } from '@/src/utils/validation';

interface Asset {
  id: number | string;
  name: string;
  category: string;
  purchase_cost: number | string;
  purchase_date?: string | null;
  status?: string | null;
}

export const AssetsPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: '',
    category: '',
    purchase_cost: '',
    purchase_date: '',
    status: 'Aktif',
  });

  const loadAssets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: Asset[] }>('/assets');
      setAssets(res.data ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat aset.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    void (async () => {
      try {
        await api.post('/assets', {
          name: form.name.trim(),
          category: form.category.trim(),
          purchase_cost: Number(form.purchase_cost) || 0,
          purchase_date: form.purchase_date || null,
          status: form.status,
        });
        setShowForm(false);
        setForm({ name: '', category: '', purchase_cost: '', purchase_date: '', status: 'Aktif' });
        setSuccess(`Aset "${form.name.trim()}" berhasil didaftarkan.`);
        await loadAssets();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Gagal membuat aset.');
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
            <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Manajemen Aset</h1>
            <p className="text-xs text-[#64748B]">Aset tetap warung dari server.</p>
          </div>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<PackagePlus className="w-4 h-4" />}
          onClick={() => setShowForm((prev) => !prev)}
        >
          {showForm ? 'Batal' : 'Tambah Aset'}
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Aset bermasalah">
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
          className="bg-white rounded-xl border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3"
        >
          <Input
            label="Nama Aset"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <Input
            label="Kategori"
            required
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <Input
            label="Harga Beli (Rp)"
            required
            type="number"
            min="0"
            value={form.purchase_cost}
            onChange={(e) => setForm({ ...form, purchase_cost: e.target.value })}
          />
          <Input
            label="Tanggal Beli"
            type="date"
            value={form.purchase_date}
            onChange={(e) => setForm({ ...form, purchase_date: e.target.value })}
          />
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Status</label>
            <select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
            >
              <option value="Aktif">Aktif</option>
              <option value="Nonaktif">Nonaktif</option>
            </select>
          </div>
          <div className="sm:col-span-2 lg:col-span-5 flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Simpan Aset
            </Button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider border-b border-[#E2E8F0]">
                <th className="py-3 px-4">Nama</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">Harga Beli</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-[#64748B]">
                    Memuat aset…
                  </td>
                </tr>
              ) : assets.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-[#64748B]">
                    Belum ada aset terdaftar.
                  </td>
                </tr>
              ) : (
                assets.map((asset) => (
                  <tr key={asset.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-4 font-bold text-[#0F172A]">{asset.name}</td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{asset.category}</td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[#0F172A]">
                      {formatRupiah(Number(asset.purchase_cost) || 0)}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[#0F172A]">
                      {asset.purchase_date ?? '-'}
                    </td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{asset.status ?? 'Aktif'}</td>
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

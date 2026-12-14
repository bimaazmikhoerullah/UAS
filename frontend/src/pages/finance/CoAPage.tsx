import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Plus } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api, apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';

export interface CoAAccount {
  id: string | number;
  code: string;
  name: string;
  type: 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
  parent_id?: string | number | null;
  is_active: boolean | number;
}

const TYPE_LABELS: Record<CoAAccount['type'], string> = {
  asset: 'Aset',
  liability: 'Liabilitas',
  equity: 'Ekuitas',
  revenue: 'Pendapatan',
  expense: 'Biaya',
};

export const CoAPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [accounts, setAccounts] = useState<CoAAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name: '',
    type: 'expense' as CoAAccount['type'],
    parent_id: '',
    is_active: true,
  });

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: CoAAccount[] }>('/finance/coa');
      setAccounts(res.data ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat COA.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAccounts();
  }, [loadAccounts]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    void (async () => {
      try {
        await api.post('/finance/coa', {
          code: form.code.trim(),
          name: form.name.trim(),
          type: form.type,
          parent_id: form.parent_id ? Number(form.parent_id) : null,
          is_active: form.is_active,
        });
        setShowForm(false);
        setForm({ code: '', name: '', type: 'expense', parent_id: '', is_active: true });
        setSuccess(`Akun COA "${form.code.trim()}" berhasil ditambahkan.`);
        await loadAccounts();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Gagal menambahkan akun COA.');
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
            <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Daftar Akun COA</h1>
            <p className="text-xs text-[#64748B]">Bagan akun (Chart of Accounts) workspace dari server.</p>
          </div>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<Plus className="w-4 h-4" />}
          onClick={() => setShowForm((prev) => !prev)}
        >
          {showForm ? 'Batal' : 'Tambah Akun'}
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="COA bermasalah">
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
          className="bg-white rounded-xl border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3"
        >
          <Input
            label="Kode Akun"
            required
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            placeholder="Contoh: 50101"
          />
          <Input
            label="Nama Akun"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Tipe</label>
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as CoAAccount['type'] })}
              className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
            >
              {(Object.keys(TYPE_LABELS) as CoAAccount['type'][]).map((type) => (
                <option key={type} value={type}>
                  {TYPE_LABELS[type]}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Akun Induk (opsional)</label>
            <select
              value={form.parent_id}
              onChange={(e) => setForm({ ...form, parent_id: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
            >
              <option value="">Tidak ada</option>
              {accounts.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.code} — {account.name}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#334155] cursor-pointer">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
            />
            Akun aktif
          </label>
          <div className="lg:col-span-4 flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Simpan Akun
            </Button>
          </div>
        </form>
      )}

      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[560px]">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider border-b border-[#E2E8F0]">
                <th className="py-3 px-4">Kode</th>
                <th className="py-3 px-4">Nama</th>
                <th className="py-3 px-4">Tipe</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-[#64748B]">
                    Memuat COA…
                  </td>
                </tr>
              ) : accounts.length === 0 ? (
                <tr>
                  <td colSpan={4} className="py-6 px-4 text-center text-[#64748B]">
                    Belum ada akun COA. Tambahkan akun pertama lewat tombol di atas.
                  </td>
                </tr>
              ) : (
                accounts.map((account) => (
                  <tr key={account.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-4 font-mono-tabular font-bold text-[#0F172A]">
                      {account.code}
                    </td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{account.name}</td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{TYPE_LABELS[account.type] ?? account.type}</td>
                    <td className="py-3.5 px-4 text-[#0F172A]">
                      {account.is_active ? 'Aktif' : 'Non-aktif'}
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

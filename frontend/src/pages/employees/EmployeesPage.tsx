import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api, apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { formatRupiah } from '@/src/utils/validation';

interface BackendAttendance {
  id: number;
  employee_id: number;
  date: string;
  clock_in?: string | null;
  clock_out?: string | null;
  status: string;
}

interface BackendEmployee {
  id: number;
  name: string;
  position: string;
  salary: number | string;
  status?: string | null;
  attendances?: BackendAttendance[];
}

/**
 * Data karyawan resmi dari backend (GET/POST /employees).
 * Berbeda dengan profil staf lokal untuk jadwal shift di halaman Shift.
 */
export const EmployeesPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [employees, setEmployees] = useState<BackendEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ name: '', position: '', salary: '', status: 'Aktif' });

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: BackendEmployee[] }>('/employees');
      setEmployees(res.data ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat data karyawan.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    void (async () => {
      try {
        await api.post('/employees', {
          name: form.name.trim(),
          position: form.position.trim(),
          salary: Number(form.salary) || 0,
          status: form.status,
        });
        setShowForm(false);
        setForm({ name: '', position: '', salary: '', status: 'Aktif' });
        setSuccess(`Karyawan "${form.name.trim()}" berhasil disimpan.`);
        await loadEmployees();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Gagal menyimpan karyawan.');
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
            <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Karyawan</h1>
            <p className="text-xs text-[#64748B]">Data karyawan resmi workspace dari server.</p>
          </div>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<UserPlus className="w-4 h-4" />}
          onClick={() => setShowForm((prev) => !prev)}
        >
          {showForm ? 'Batal' : 'Tambah Karyawan'}
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="Data karyawan bermasalah">
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" title="Berhasil">
          {success}
        </Alert>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[#E2E8F0] p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <Input
              label="Nama"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
            <Input
              label="Jabatan"
              required
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
            />
            <Input
              label="Gaji (Rp)"
              required
              type="number"
              min="0"
              value={form.salary}
              onChange={(e) => setForm({ ...form, salary: e.target.value })}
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
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Simpan Karyawan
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
                <th className="py-3 px-4">Jabatan</th>
                <th className="py-3 px-4">Gaji</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Absensi Tercatat</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-[#64748B]">
                    Memuat karyawan…
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-[#64748B]">
                    Belum ada karyawan. Tambahkan karyawan pertama lewat tombol di atas.
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-4 font-bold text-[#0F172A]">{emp.name}</td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{emp.position}</td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[#0F172A]">
                      {formatRupiah(Number(emp.salary) || 0)}
                    </td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{emp.status ?? 'Aktif'}</td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{emp.attendances?.length ?? 0} kali</td>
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

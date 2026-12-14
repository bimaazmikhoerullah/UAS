import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, ClipboardCheck } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api, apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';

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
  attendances?: BackendAttendance[];
}

interface AttendanceRow extends BackendAttendance {
  employeeName: string;
}

const ATTENDANCE_STATUSES = ['Hadir', 'Izin', 'Sakit', 'Alpa'] as const;

/**
 * Absensi karyawan resmi dari backend. Backend mengembalikan absensi
 * menempel per karyawan di GET /employees (relasi attendances), jadi
 * daftar di sini adalah hasil flatten relasi tersebut.
 */
export const AttendancePage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [employees, setEmployees] = useState<BackendEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    employeeId: '',
    date: new Date().toISOString().slice(0, 10),
    clockIn: '',
    clockOut: '',
    status: 'Hadir' as (typeof ATTENDANCE_STATUSES)[number],
  });

  const loadEmployees = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: BackendEmployee[] }>('/employees');
      setEmployees(res.data ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat data absensi.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadEmployees();
  }, [loadEmployees]);

  const rows: AttendanceRow[] = useMemo(
    () =>
      employees
        .flatMap((emp) => (emp.attendances ?? []).map((att) => ({ ...att, employeeName: emp.name })))
        .sort((a, b) => String(b.date).localeCompare(String(a.date))),
    [employees]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.employeeId) {
      setError('Pilih karyawan terlebih dahulu.');
      return;
    }
    setSaving(true);
    setError(null);
    void (async () => {
      try {
        await api.post(`/employees/${form.employeeId}/attendances`, {
          date: form.date,
          clock_in: form.clockIn || null,
          clock_out: form.clockOut || null,
          status: form.status,
        });
        setSuccess('Absensi berhasil dicatat.');
        await loadEmployees();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Gagal mencatat absensi.');
      } finally {
        setSaving(false);
      }
    })();
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] p-4 sm:p-6 space-y-4">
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
          <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Absensi Karyawan</h1>
          <p className="text-xs text-[#64748B]">Catatan kehadiran resmi dari server.</p>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Absensi bermasalah">
          {error}
        </Alert>
      )}
      {success && (
        <Alert variant="success" title="Berhasil">
          {success}
        </Alert>
      )}

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-[#E2E8F0] p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Karyawan</label>
            <select
              required
              value={form.employeeId}
              onChange={(e) => setForm({ ...form, employeeId: e.target.value })}
              className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
            >
              <option value="">Pilih karyawan…</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </div>
          <Input
            label="Tanggal"
            type="date"
            required
            value={form.date}
            onChange={(e) => setForm({ ...form, date: e.target.value })}
          />
          <Input
            label="Jam Masuk"
            type="time"
            value={form.clockIn}
            onChange={(e) => setForm({ ...form, clockIn: e.target.value })}
          />
          <Input
            label="Jam Keluar"
            type="time"
            value={form.clockOut}
            onChange={(e) => setForm({ ...form, clockOut: e.target.value })}
          />
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Status</label>
            <select
              value={form.status}
              onChange={(e) =>
                setForm({ ...form, status: e.target.value as (typeof ATTENDANCE_STATUSES)[number] })
              }
              className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
            >
              {ATTENDANCE_STATUSES.map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="flex justify-end">
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={saving}
            leftIcon={<ClipboardCheck className="w-4 h-4" />}
          >
            Catat Absensi
          </Button>
        </div>
      </form>

      <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[640px]">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider border-b border-[#E2E8F0]">
                <th className="py-3 px-4">Karyawan</th>
                <th className="py-3 px-4">Tanggal</th>
                <th className="py-3 px-4">Clock In</th>
                <th className="py-3 px-4">Clock Out</th>
                <th className="py-3 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9] text-xs">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-[#64748B]">
                    Memuat absensi…
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-6 px-4 text-center text-[#64748B]">
                    Belum ada absensi tercatat. Catat kehadiran lewat formulir di atas.
                  </td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id} className="hover:bg-[#F8FAFC] transition-colors">
                    <td className="py-3.5 px-4 font-bold text-[#0F172A]">{row.employeeName}</td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[#0F172A]">{row.date}</td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[#0F172A]">
                      {row.clock_in ?? '-'}
                    </td>
                    <td className="py-3.5 px-4 font-mono-tabular text-[#0F172A]">
                      {row.clock_out ?? '-'}
                    </td>
                    <td className="py-3.5 px-4 text-[#0F172A]">{row.status}</td>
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

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { formatRupiah } from '@/src/utils/validation';

interface BalanceSheetRow {
  id: string | number;
  code: string;
  name: string;
  total: number | string;
}

interface BalanceSheetData {
  assets: BalanceSheetRow[];
  liabilities: BalanceSheetRow[];
  equity: BalanceSheetRow[];
  total_assets: number | string;
  total_liabilities: number | string;
  total_equity: number | string;
  total_liabilities_and_equity?: number | string;
}

export const BalanceSheetPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [balanceSheet, setBalanceSheet] = useState<BalanceSheetData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [asOfDate, setAsOfDate] = useState<string>(new Date().toISOString().split('T')[0]);

  const loadBalanceSheet = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: BalanceSheetData }>(
        `/finance/reports/balance-sheet?date=${asOfDate}`
      );
      setBalanceSheet(res.data ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat Neraca.');
    } finally {
      setLoading(false);
    }
  }, [asOfDate]);

  useEffect(() => {
    void loadBalanceSheet();
  }, [loadBalanceSheet]);

  const renderSection = (
    title: string,
    rows: BalanceSheetRow[] | undefined,
    total: number | string | undefined
  ) => (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2">
        <h2 className="font-display text-base font-bold text-[#0F172A]">{title}</h2>
        <span className="font-mono-tabular font-extrabold text-[#1E3A8A]">
          {formatRupiah(Number(total) || 0)}
        </span>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <tbody className="divide-y divide-[#F1F5F9]">
            {!rows?.length ? (
              <tr>
                <td className="py-5 px-4 text-center text-[#64748B]">Tidak ada akun pada kelompok ini.</td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-2.5 px-4">
                    <span className="font-bold text-[#0F172A]">{row.name}</span>{' '}
                    <span className="font-mono-tabular text-[#64748B]">({row.code})</span>
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono-tabular font-bold">
                    {formatRupiah(Number(row.total) || 0)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );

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
          <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Laporan Neraca</h1>
          <p className="text-xs text-[#64748B]">Posisi aset, liabilitas, dan ekuitas dari jurnal server.</p>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Neraca bermasalah">
          {error}
        </Alert>
      )}

      <div className="max-w-xs">
        <Input
          label="Per Tanggal"
          type="date"
          value={asOfDate}
          onChange={(e) => setAsOfDate(e.target.value)}
        />
      </div>

      {loading ? (
        <p className="text-sm text-[#64748B]">Memuat neraca…</p>
      ) : balanceSheet ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#EFF6FF] border border-[#DBEAFE] rounded-xl p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E3A8A]">Total Aset</p>
              <p className="font-display text-2xl font-extrabold font-mono-tabular text-[#1E3A8A] mt-1">
                {formatRupiah(Number(balanceSheet.total_assets) || 0)}
              </p>
            </div>
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#991B1B]">
                Total Liabilitas
              </p>
              <p className="font-display text-2xl font-extrabold font-mono-tabular text-[#991B1B] mt-1">
                {formatRupiah(Number(balanceSheet.total_liabilities) || 0)}
              </p>
            </div>
            <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#166534]">
                Total Ekuitas
              </p>
              <p className="font-display text-2xl font-extrabold font-mono-tabular text-[#166534] mt-1">
                {formatRupiah(Number(balanceSheet.total_equity) || 0)}
              </p>
              <p className="text-xs text-[#64748B] mt-1">
                Liabilitas + Ekuitas:{' '}
                {formatRupiah(Number(balanceSheet.total_liabilities_and_equity) || 0)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {renderSection('Aset', balanceSheet.assets, balanceSheet.total_assets)}
            {renderSection('Liabilitas', balanceSheet.liabilities, balanceSheet.total_liabilities)}
            {renderSection('Ekuitas', balanceSheet.equity, balanceSheet.total_equity)}
          </div>
        </>
      ) : null}
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { formatRupiah } from '@/src/utils/validation';

interface ProfitLossRow {
  id: string | number;
  code: string;
  name: string;
  total: number | string;
}

interface ProfitLossData {
  revenues: ProfitLossRow[];
  total_revenue: number | string;
  expenses: ProfitLossRow[];
  total_expense: number | string;
  net_profit: number | string;
}

export const ProfitLossPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [profitLoss, setProfitLoss] = useState<ProfitLossData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [periodStart, setPeriodStart] = useState<string>(new Date().getFullYear() + '-01-01');
  const [periodEnd, setPeriodEnd] = useState<string>(new Date().toISOString().split('T')[0]);

  const loadProfitLoss = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: ProfitLossData }>(
        `/finance/reports/profit-loss?start_date=${periodStart}&end_date=${periodEnd}`
      );
      setProfitLoss(res.data ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat Laba Rugi.');
    } finally {
      setLoading(false);
    }
  }, [periodStart, periodEnd]);

  useEffect(() => {
    void loadProfitLoss();
  }, [loadProfitLoss]);

  const renderTable = (title: string, rows: ProfitLossRow[] | undefined) => (
    <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
      <div className="px-4 py-3 border-b border-[#E2E8F0]">
        <h2 className="font-display text-base font-bold text-[#0F172A]">{title}</h2>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase border-b border-[#E2E8F0]">
              <th className="py-2.5 px-4">Akun</th>
              <th className="py-2.5 px-4 text-right">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F1F5F9]">
            {!rows?.length ? (
              <tr>
                <td colSpan={2} className="py-5 px-4 text-center text-[#64748B]">
                  Tidak ada transaksi pada periode ini.
                </td>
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
          <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Laporan Laba Rugi</h1>
          <p className="text-xs text-[#64748B]">Pendapatan dan biaya dari jurnal akuntansi server.</p>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Laba rugi bermasalah">
          {error}
        </Alert>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-xl">
        <Input
          label="Dari Tanggal"
          type="date"
          value={periodStart}
          onChange={(e) => setPeriodStart(e.target.value)}
        />
        <Input
          label="Sampai Tanggal"
          type="date"
          value={periodEnd}
          onChange={(e) => setPeriodEnd(e.target.value)}
        />
      </div>

      {loading ? (
        <p className="text-sm text-[#64748B]">Memuat laba rugi…</p>
      ) : profitLoss ? (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="bg-[#EFF6FF] border border-[#DBEAFE] rounded-xl p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#1E3A8A]">
                Total Pendapatan
              </p>
              <p className="font-display text-2xl font-extrabold font-mono-tabular text-[#1E3A8A] mt-1">
                {formatRupiah(Number(profitLoss.total_revenue) || 0)}
              </p>
            </div>
            <div className="bg-[#FEF2F2] border border-[#FECACA] rounded-xl p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#991B1B]">
                Total Biaya
              </p>
              <p className="font-display text-2xl font-extrabold font-mono-tabular text-[#991B1B] mt-1">
                {formatRupiah(Number(profitLoss.total_expense) || 0)}
              </p>
            </div>
            <div className="bg-[#F0FDF4] border border-[#BBF7D0] rounded-xl p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#166534]">
                Laba Bersih
              </p>
              <p className="font-display text-2xl font-extrabold font-mono-tabular text-[#166534] mt-1">
                {formatRupiah(Number(profitLoss.net_profit) || 0)}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {renderTable('Pendapatan', profitLoss.revenues)}
            {renderTable('Biaya', profitLoss.expenses)}
          </div>
        </>
      ) : null}
    </div>
  );
};

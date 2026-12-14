import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { formatRupiah } from '@/src/utils/validation';

export interface JournalEntryLine {
  id: number | string;
  journal_entry_id?: number | string;
  account_id: number | string;
  debit: number | string;
  credit: number | string;
  account?: { id: number | string; code?: string; name?: string } | null;
}

export interface JournalEntry {
  id: number | string;
  transaction_number: string;
  date: string;
  description?: string | null;
  status: string;
  lines?: JournalEntryLine[];
}

/** Halaman daftar jurnal akuntansi (read-only; pembuatan jurnal belum dibuka di UI). */
export const JournalsPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [journals, setJournals] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadJournals = useCallback(async () => {
    setLoading(true);
    try {
      // Backend mengembalikan paginator di dalam `data`: { data: [...], meta }.
      const res = await apiFetch<{ data?: { data?: JournalEntry[] } }>('/finance/journals');
      setJournals(res.data?.data ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat jurnal.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadJournals();
  }, [loadJournals]);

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
          <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Daftar Jurnal Akuntansi</h1>
          <p className="text-xs text-[#64748B]">Jurnal double-entry workspace dari server.</p>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Jurnal bermasalah">
          {error}
        </Alert>
      )}

      {loading ? (
        <p className="text-sm text-[#64748B]">Memuat jurnal…</p>
      ) : journals.length === 0 ? (
        <p className="text-sm text-[#64748B]">Belum ada jurnal tercatat.</p>
      ) : (
        <div className="space-y-4">
          {journals.map((journal) => (
            <div key={journal.id} className="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs">
                  <span className="font-bold font-mono-tabular text-[#0F172A]">
                    {journal.transaction_number}
                  </span>
                  <span className="ml-2 font-mono-tabular text-[#64748B]">{journal.date}</span>
                </div>
                <span
                  className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                    journal.status === 'posted'
                      ? 'bg-[#F0FDF4] text-[#166534] border border-[#BBF7D0]'
                      : 'bg-[#FFFBEB] text-[#92400E] border border-[#FDE68A]'
                  }`}
                >
                  {journal.status}
                </span>
              </div>
              {journal.description && (
                <p className="mt-2 text-xs text-[#475569]">{journal.description}</p>
              )}
              {!!journal.lines?.length && (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr className="text-left text-[#64748B] uppercase text-[11px] border-b border-[#E2E8F0]">
                        <th className="py-1.5 pr-3">Akun</th>
                        <th className="py-1.5 px-3 text-right">Debit</th>
                        <th className="py-1.5 pl-3 text-right">Kredit</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {journal.lines.map((line) => (
                        <tr key={line.id}>
                          <td className="py-1.5 pr-3">
                            {line.account?.name ?? `Akun #${line.account_id}`}
                            {line.account?.code && (
                              <span className="font-mono-tabular text-[#64748B]"> ({line.account.code})</span>
                            )}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono-tabular">
                            {Number(line.debit) > 0 ? formatRupiah(Number(line.debit)) : '-'}
                          </td>
                          <td className="py-1.5 pl-3 text-right font-mono-tabular">
                            {Number(line.credit) > 0 ? formatRupiah(Number(line.credit)) : '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

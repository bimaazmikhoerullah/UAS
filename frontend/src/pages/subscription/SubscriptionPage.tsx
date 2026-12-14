import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Crown } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';

interface Subscription {
  id: number | string;
  plan_name: string;
  status: string;
  expires_at: string;
  created_at?: string;
  updated_at?: string;
}

/** Langganan workspace (read-only by design backend). */
export const SubscriptionPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [subscription, setSubscription] = useState<Subscription | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadSubscription = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: Subscription }>('/subscription');
      setSubscription(res.data ?? null);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat subscription.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadSubscription();
  }, [loadSubscription]);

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
          <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Subscription</h1>
          <p className="text-xs text-[#64748B]">Paket aktif workspace ini (read-only).</p>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Subscription bermasalah">
          {error}
        </Alert>
      )}

      {loading ? (
        <p className="text-sm text-[#64748B]">Memuat subscription…</p>
      ) : subscription ? (
        <div className="max-w-xl rounded-2xl border border-[#DBEAFE] bg-[#EFF6FF] p-5">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-[#1E3A8A]" aria-hidden="true" />
            <p className="font-display text-2xl font-extrabold text-[#1E3A8A]">
              {subscription.plan_name}
            </p>
          </div>
          <p className="text-sm text-[#334155] mt-2">
            Status: <span className="font-bold capitalize">{subscription.status}</span>
          </p>
          <p className="text-sm text-[#334155]">
            Berlaku sampai:{' '}
            <span className="font-mono-tabular font-semibold">
              {new Date(subscription.expires_at).toLocaleDateString('id-ID')}
            </span>
          </p>
          <p className="text-xs text-[#64748B] mt-3">
            Halaman ini hanya menampilkan paket aktif; perubahan paket dilakukan oleh penyedia layanan.
          </p>
        </div>
      ) : (
        <p className="text-sm text-[#64748B]">Belum ada data subscription.</p>
      )}
    </div>
  );
};

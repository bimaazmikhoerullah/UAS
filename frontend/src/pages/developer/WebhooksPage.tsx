import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Copy, Webhook } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api, apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';

interface Webhook {
  id: number | string;
  target_url: string;
  event_type: string;
  created_at?: string;
}

const EVENT_OPTIONS = [
  { value: 'stok.penyesuaian', label: 'Stok Disesuaikan (stok.penyesuaian)' },
  { value: 'stok.penjualan', label: 'Stok Penjualan (stok.penjualan)' },
  { value: 'order.created', label: 'Pesanan Dibuat (order.created)' },
  { value: 'transaction.created', label: 'Transaksi Dibuat (transaction.created)' },
] as const;

export const WebhooksPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [webhooks, setWebhooks] = useState<Webhook[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createdSecret, setCreatedSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newWebhookUrl, setNewWebhookUrl] = useState('');
  const [newWebhookEvent, setNewWebhookEvent] = useState<string>('stok.penjualan');

  const loadWebhooks = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: Webhook[] }>('/developer/webhooks');
      setWebhooks(res.data ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat webhook.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWebhooks();
  }, [loadWebhooks]);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    void (async () => {
      try {
        const res = await api.post<{ secret?: string }>('/developer/webhooks', {
          url: newWebhookUrl.trim(),
          event: newWebhookEvent,
        });
        if (res?.secret) {
          setCreatedSecret(res.secret);
          setCopied(false);
        }
        setNewWebhookUrl('');
        await loadWebhooks();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Gagal membuat webhook.');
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
          <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Developer Webhooks</h1>
          <p className="text-xs text-[#64748B]">
            Langganan webhook keluar untuk integrasi eksternal. Secret hanya tampil sekali saat dibuat.
          </p>
        </div>
      </div>

      {error && (
        <Alert variant="danger" title="Webhook bermasalah">
          {error}
        </Alert>
      )}

      {createdSecret && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2">
          <p className="text-sm font-bold text-[#92400E]">
            Webhook Secret Baru — Simpan Sekarang (Hanya Sekali Ditampilkan)
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <code className="flex-1 break-all rounded-lg bg-white border border-[#FDE68A] px-3 py-2 font-mono-tabular text-xs text-[#0F172A]">
              {createdSecret}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Copy className="w-4 h-4" />}
              onClick={() => {
                void navigator.clipboard?.writeText(createdSecret).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                });
              }}
            >
              {copied ? 'Tersalin' : 'Salin'}
            </Button>
          </div>
          <button
            type="button"
            onClick={() => setCreatedSecret(null)}
            className="text-xs font-bold text-[#991B1B] underline cursor-pointer"
          >
            Tutup dan Sembunyikan
          </button>
        </div>
      )}

      <div className="space-y-2">
        <h2 className="font-display text-base font-bold text-[#0F172A]">Daftar Webhook</h2>
        {loading ? (
          <p className="text-sm text-[#64748B]">Memuat webhook…</p>
        ) : webhooks.length === 0 ? (
          <p className="text-sm text-[#64748B]">Belum ada webhook terdaftar.</p>
        ) : (
          webhooks.map((webhook) => (
            <div
              key={webhook.id}
              className="bg-white border border-[#E2E8F0] rounded-xl p-4 shadow-xs"
            >
              <div className="font-mono-tabular text-sm text-[#0F172A] break-all">
                {webhook.target_url}
              </div>
              <div className="text-xs text-[#64748B] mt-0.5">
                Event: <span className="font-semibold">{webhook.event_type}</span>
                {webhook.created_at
                  ? ` · dibuat ${new Date(webhook.created_at).toLocaleDateString('id-ID')}`
                  : ''}
              </div>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white rounded-xl border border-[#E2E8F0] p-4 grid grid-cols-1 sm:grid-cols-3 gap-3"
      >
        <div className="sm:col-span-2">
          <Input
            label="Webhook URL"
            type="url"
            required
            value={newWebhookUrl}
            onChange={(e) => setNewWebhookUrl(e.target.value)}
            placeholder="https://example.test/hook"
          />
        </div>
        <div>
          <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Event</label>
          <select
            value={newWebhookEvent}
            onChange={(e) => setNewWebhookEvent(e.target.value)}
            className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
          >
            {EVENT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-3 flex justify-end">
          <Button
            type="submit"
            variant="primary"
            size="sm"
            loading={saving}
            leftIcon={<Webhook className="w-4 h-4" />}
          >
            Buat Webhook
          </Button>
        </div>
      </form>
    </div>
  );
};

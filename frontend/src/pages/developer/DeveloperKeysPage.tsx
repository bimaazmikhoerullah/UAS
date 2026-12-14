import React, { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Copy, KeyRound } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api, apiFetch, ApiError } from '@/src/lib/api';
import { Alert } from '@/src/components/ui/Alert';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';

interface ApiKey {
  id: number | string;
  name: string;
  prefix?: string;
  scopes?: string[];
  last_used_at?: string | null;
  revoked_at?: string | null;
  created_at?: string;
}

const AVAILABLE_SCOPES = [
  { value: 'developer.keys.read', label: 'developer.keys.read' },
  { value: 'developer.keys.write', label: 'developer.keys.write' },
  { value: 'developer.webhooks.read', label: 'developer.webhooks.read' },
  { value: 'developer.webhooks.write', label: 'developer.webhooks.write' },
] as const;

export const DeveloperKeysPage: React.FC = () => {
  const { navigate } = usePosFlow();
  const [keys, setKeys] = useState<ApiKey[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [createdKey, setCreatedKey] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [showCreate, setShowCreate] = useState(false);
  const [saving, setSaving] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');
  const [selectedScopes, setSelectedScopes] = useState<string[]>(
    AVAILABLE_SCOPES.map((scope) => scope.value)
  );

  const loadKeys = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<{ data?: ApiKey[] }>('/developer/keys');
      setKeys(res.data ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Gagal memuat API keys.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  const toggleScope = (scope: string) => {
    setSelectedScopes((prev) =>
      prev.includes(scope) ? prev.filter((s) => s !== scope) : [...prev, scope]
    );
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedScopes.length === 0) {
      setError('Pilih minimal satu scope untuk API key baru.');
      return;
    }
    setSaving(true);
    setError(null);
    void (async () => {
      try {
        const res = await api.post<{ api_key?: string }>('/developer/keys', {
          name: newKeyName.trim(),
          scopes: selectedScopes,
        });
        if (res?.api_key) {
          setCreatedKey(res.api_key);
          setCopied(false);
        }
        setShowCreate(false);
        setNewKeyName('');
        await loadKeys();
      } catch (err) {
        setError(err instanceof ApiError ? err.message : 'Gagal membuat API key.');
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
            <h1 className="font-display text-xl font-extrabold text-[#0F172A]">Developer API Keys</h1>
            <p className="text-xs text-[#64748B]">
              Kunci akses mesin untuk integrasi eksternal. Nilai penuh hanya tampil sekali saat dibuat.
            </p>
          </div>
        </div>
        <Button
          type="button"
          variant="primary"
          size="sm"
          leftIcon={<KeyRound className="w-4 h-4" />}
          onClick={() => setShowCreate((prev) => !prev)}
        >
          {showCreate ? 'Batal' : 'Buat API Key'}
        </Button>
      </div>

      {error && (
        <Alert variant="danger" title="API Keys bermasalah">
          {error}
        </Alert>
      )}

      {createdKey && (
        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-4 space-y-2">
          <p className="text-sm font-bold text-[#92400E]">
            API Key Baru — Simpan Sekarang (Hanya Sekali Ditampilkan)
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <code className="flex-1 break-all rounded-lg bg-white border border-[#FDE68A] px-3 py-2 font-mono-tabular text-xs text-[#0F172A]">
              {createdKey}
            </code>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Copy className="w-4 h-4" />}
              onClick={() => {
                void navigator.clipboard?.writeText(createdKey).then(() => {
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                });
              }}
            >
              {copied ? 'Tersalin' : 'Salin'}
            </Button>
          </div>
          <p className="text-xs text-[#92400E]">
            Kunci ini tidak akan pernah ditampilkan lagi setelah panel ini ditutup.
          </p>
          <button
            type="button"
            onClick={() => setCreatedKey(null)}
            className="text-xs font-bold text-[#991B1B] underline cursor-pointer"
          >
            Tutup dan Sembunyikan
          </button>
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white rounded-xl border border-[#E2E8F0] p-4 space-y-3"
        >
          <Input
            label="Nama API Key"
            required
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            placeholder="Contoh: Integrasi Website Toko"
          />
          <div>
            <p className="text-xs font-bold text-[#0F172A] mb-1.5">Scopes</p>
            <div className="flex flex-wrap gap-2">
              {AVAILABLE_SCOPES.map((scope) => (
                <label
                  key={scope.value}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#CBD5E1] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={selectedScopes.includes(scope.value)}
                    onChange={() => toggleScope(scope.value)}
                    className="w-3.5 h-3.5 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                  />
                  <span className="font-mono-tabular">{scope.label}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="flex justify-end">
            <Button type="submit" variant="primary" size="sm" loading={saving}>
              Buat API Key
            </Button>
          </div>
        </form>
      )}

      <div className="space-y-2">
        {loading ? (
          <p className="text-sm text-[#64748B]">Memuat API keys…</p>
        ) : keys.length === 0 ? (
          <p className="text-sm text-[#64748B]">Belum ada API key. Buat kunci pertama lewat tombol di atas.</p>
        ) : (
          keys.map((key) => (
            <div
              key={key.id}
              className="bg-white border border-[#E2E8F0] rounded-xl p-4 flex flex-col sm:flex-row justify-between gap-2 shadow-xs"
            >
              <div>
                <div className="font-bold text-sm text-[#0F172A]">{key.name}</div>
                <div className="text-xs font-mono-tabular text-[#64748B]">{key.prefix}…</div>
                {!!key.scopes?.length && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {key.scopes.map((scope) => (
                      <span
                        key={scope}
                        className="inline-flex px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#1E3A8A] border border-[#DBEAFE] text-[11px] font-bold font-mono-tabular"
                      >
                        {scope}
                      </span>
                    ))}
                  </div>
                )}
              </div>
              <div className="text-xs text-[#475569]">
                <div>Status: {key.revoked_at ? 'Revoked' : 'Active'}</div>
                <div>Last used: {key.last_used_at ?? 'Never'}</div>
                <div>
                  Dibuat:{' '}
                  {key.created_at ? new Date(key.created_at).toLocaleDateString('id-ID') : '-'}
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

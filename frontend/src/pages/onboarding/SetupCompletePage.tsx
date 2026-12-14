import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Store,
  User,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { OnboardingLayout } from '@/src/components/onboarding/OnboardingLayout';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { StatusBadge } from '@/src/components/ui/Badge';

export const SetupCompletePage: React.FC = () => {
  const { profile, selectedOutlet, pinConfigured, navigate } = usePosFlow();
  const [avatarFailed, setAvatarFailed] = useState(false);

  return (
    <OnboardingLayout
      currentStep={4}
      stepSubtitle="Pengaturan Awal Selesai"
      title="Setup Complete!"
      description="Seluruh konfigurasi awal WARUNG POS untuk akun, outlet, dan keamanan kasir Anda telah siap digunakan."
      maxWidth="lg"
    >
      <div className="space-y-6">
        {/* Success Hero Banner */}
        <div className="rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] p-6 text-center space-y-3">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#2563EB] text-white flex items-center justify-center shadow-xs">
            <CheckCircle2 className="w-8 h-8" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="font-display text-xl font-bold text-[#1E3A8A]">
              Pengaturan Awal WARUNG POS Berhasil
            </h2>
            <p className="text-sm text-[#64748B] max-w-md mx-auto">
              Ringkasan di bawah ini merangkum konfigurasi outlet, profil
              operator, dan status keamanan PIN untuk sesi Anda.
            </p>
          </div>
        </div>

        {/* Summary Rows (clean surface boundaries, no nested card clutter) */}
        <div className="divide-y divide-[#E2E8F0] rounded-2xl border border-[#E2E8F0] bg-white overflow-hidden">
          {/* Profile Summary */}
          <div className="p-4 sm:p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl overflow-hidden border border-[#DBEAFE] bg-[#EFF6FF] flex items-center justify-center shrink-0">
                {profile.avatarUrl && !avatarFailed ? (
                  <img
                    src={profile.avatarUrl}
                    alt={profile.fullName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <User className="w-5 h-5 text-[#2563EB]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-medium text-[#64748B]">Profil Operator</p>
                <p className="font-display font-bold text-[#0F172A] truncate">
                  {profile.fullName}
                </p>
                <p className="text-xs text-[#64748B] truncate">
                  @{profile.username} · {profile.role} · {profile.email}
                </p>
              </div>
            </div>
            <StatusBadge tone="success" label="Lengkap" />
          </div>

          {/* Outlet Summary */}
          <div className="p-4 sm:p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <Store className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-medium text-[#64748B]">Outlet Aktif</p>
                <p className="font-display font-bold text-[#0F172A] truncate">
                  {selectedOutlet ? selectedOutlet.name : 'Belum dipilih'}
                </p>
                {selectedOutlet && (
                  <p className="text-xs text-[#64748B]">
                    <span className="font-mono-tabular">{selectedOutlet.code}</span> ·{' '}
                    {selectedOutlet.city}, {selectedOutlet.province}
                  </p>
                )}
              </div>
            </div>
            <StatusBadge tone="primary" label="Terpilih" />
          </div>

          {/* PIN Security Summary */}
          <div className="p-4 sm:p-5 flex items-start justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl border border-[#DBEAFE] bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0 space-y-0.5">
                <p className="text-xs font-medium text-[#64748B]">Keamanan Kasir</p>
                <p className="font-display font-bold text-[#0F172A]">
                  PIN Kasir 6 Digit
                </p>
                <p className="text-xs text-[#64748B]">
                  {pinConfigured
                    ? 'PIN berhasil dikonfirmasi untuk sesi aktif (tidak disimpan permanen).'
                    : 'PIN siap dikonfigurasi pada sesi kasir.'}
                </p>
              </div>
            </div>
            <StatusBadge
              tone={pinConfigured ? 'success' : 'warning'}
              label={pinConfigured ? 'Terkonfirmasi' : 'Belum Diatur'}
            />
          </div>
        </div>

        <Alert variant="success" title="Siap Digunakan">
          Pengaturan awal telah selesai. Klik tombol di bawah untuk menuju
          halaman selamat datang dan masuk ke terminal kasir WARUNG POS.
        </Alert>

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('onboarding/pin-setup')}
          >
            Kembali ke PIN
          </Button>

          <Button
            type="button"
            variant="primary"
            size="lg"
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={() => navigate('onboarding/welcome')}
          >
            Continue to WARUNG POS
          </Button>
        </div>
      </div>
    </OnboardingLayout>
  );
};

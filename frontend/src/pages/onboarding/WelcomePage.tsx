import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  LayoutDashboard,
  ShieldCheck,
  Store,
  UserCheck,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { OnboardingLayout } from '@/src/components/onboarding/OnboardingLayout';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';

export const WelcomePage: React.FC = () => {
  const { profile, selectedOutlet, pinConfigured, navigate } = usePosFlow();
  const [enteringDashboard, setEnteringDashboard] = useState(false);

  const handleEnterDashboard = () => {
    setEnteringDashboard(true);
    window.setTimeout(() => {
      setEnteringDashboard(false);
      navigate('dashboard');
    }, 400);
  };

  return (
    <OnboardingLayout
      currentStep={4}
      hideStepper
      title={`Welcome to WARUNG POS, ${profile.fullName}!`}
      description="Semua persiapan awal Anda telah selesai. Anda siap membuka shift dan mulai melayani pelanggan."
      maxWidth="lg"
    >
      <div className="space-y-6">
        {/* Highlighted Active Context */}
        <div className="rounded-2xl bg-[#1E3A8A] text-white p-6 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-semibold uppercase tracking-wider text-[#BFDBFE]">
              Outlet Aktif Anda
            </span>
            {selectedOutlet && (
              <span className="text-xs font-mono-tabular text-[#DBEAFE]">
                {selectedOutlet.code}
              </span>
            )}
          </div>

          <div className="space-y-1">
            <h2 className="font-display text-2xl font-bold text-white">
              {selectedOutlet ? selectedOutlet.name : 'Warung Kopi Nusantara'}
            </h2>
            {selectedOutlet && (
              <p className="text-sm text-[#DBEAFE]">
                {selectedOutlet.address}, {selectedOutlet.city}
              </p>
            )}
          </div>

          <div className="pt-3 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs text-[#EFF6FF]">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#93C5FD] shrink-0" aria-hidden="true" />
              <span>
                {profile.role} · @{profile.username}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Store className="w-4 h-4 text-[#93C5FD] shrink-0" aria-hidden="true" />
              <span>Outlet Siap Transaksi</span>
            </div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#93C5FD] shrink-0" aria-hidden="true" />
              <span>{pinConfigured ? 'PIN 6 Digit Aktif' : 'Mode Pratinjau'}</span>
            </div>
          </div>
        </div>

        <Alert variant="info">
          <span className="text-xs sm:text-sm">
            Anda akan memasuki <strong>Dashboard Entry &amp; Kasir Preview</strong>{' '}
            WARUNG POS untuk mencoba pencatatan pesanan dan ringkasan outlet secara
            interaktif.
          </span>
        </Alert>

        <div className="pt-2 flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('onboarding/setup-complete')}
            disabled={enteringDashboard}
          >
            Lihat Ringkasan Setup
          </Button>

          <Button
            type="button"
            variant="primary"
            size="lg"
            loading={enteringDashboard}
            leftIcon={<LayoutDashboard className="w-4 h-4" />}
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={handleEnterDashboard}
          >
            {enteringDashboard ? 'Membuka Dashboard...' : 'Masuk ke Dashboard'}
          </Button>
        </div>
      </div>
    </OnboardingLayout>
  );
};

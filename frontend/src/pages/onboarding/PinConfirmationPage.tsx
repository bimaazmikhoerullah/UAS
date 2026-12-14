import React, { useCallback, useState } from 'react';
import { ArrowLeft, Check, ShieldCheck } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { OnboardingLayout } from '@/src/components/onboarding/OnboardingLayout';
import { PinDots, PinKeypad } from '@/src/components/onboarding/PinKeypad';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';

export const PinConfirmationPage: React.FC = () => {
  const { hasDraftPin, verifyAndCompletePin, markOnboardingComplete, navigate } = usePosFlow();

  const [confirmPin, setConfirmPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [attempts, setAttempts] = useState(0);

  const handleDigit = useCallback((digit: string) => {
    setError(null);
    setConfirmPin((prev) => (prev.length < 6 ? prev + digit : prev));
  }, []);

  const handleBackspace = useCallback(() => {
    setError(null);
    setConfirmPin((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setError(null);
    setConfirmPin('');
  }, []);

  const handleConfirm = async () => {
    if (!hasDraftPin) {
      setError('Belum ada PIN awal di sesi ini. Silakan buat PIN 6 digit terlebih dahulu.');
      return;
    }

    if (confirmPin.length !== 6) {
      setError('Masukkan tepat 6 digit PIN untuk konfirmasi.');
      return;
    }

    const matched = await verifyAndCompletePin(confirmPin);
    if (!matched) {
      setAttempts((a) => a + 1);
      setConfirmPin('');
      setError(
        'Konfirmasi PIN tidak cocok dengan PIN yang Anda buat sebelumnya. Silakan masukkan ulang 6 digit PIN Anda atau buat ulang PIN.'
      );
      return;
    }

    markOnboardingComplete();
    navigate('dashboard');
  };

  return (
    <OnboardingLayout
      currentStep={3}
      stepSubtitle="Konfirmasi PIN Keamanan"
      title="Confirm Your PIN"
      description="Masukkan kembali 6 digit PIN yang baru saja Anda buat untuk memastikan tidak ada kesalahan ketik."
      maxWidth="md"
    >
      <div className="space-y-6">
        {!hasDraftPin && (
          <Alert variant="warning" title="PIN Awal Belum Tersedia">
            <div className="space-y-2">
              <p>
                Buat 6 digit PIN terlebih dahulu pada langkah sebelumnya sebelum
                melakukan konfirmasi.
              </p>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => navigate('onboarding/pin-setup')}
              >
                Ke Halaman Buat PIN
              </Button>
            </div>
          </Alert>
        )}

        <div className="text-center space-y-2">
          <p className="text-sm font-medium text-[#0F172A]">
            Ketik ulang 6 digit PIN Anda
          </p>
          <PinDots
            length={confirmPin.length}
            hasError={Boolean(error)}
            label="Konfirmasi PIN"
          />
          <p className="text-xs text-[#64748B] font-mono-tabular">
            {confirmPin.length}/6 digit terisi
            {attempts > 0 ? ` · Percobaan ulang: ${attempts}` : ''}
          </p>
        </div>

        {error && (
          <Alert variant="danger" title="PIN Tidak Cocok">
            {error}
          </Alert>
        )}

        <PinKeypad
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onClear={handleClear}
        />

        <div className="flex items-center justify-center gap-2 text-xs text-[#64748B]">
          <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
          <span>PIN tidak disimpan secara permanen dan hanya divalidasi di sesi ini.</span>
        </div>

        <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('onboarding/pin-setup')}
          >
            Ubah PIN Sebelumnya
          </Button>

          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={confirmPin.length !== 6}
            leftIcon={<Check className="w-4 h-4" />}
            onClick={handleConfirm}
          >
            Konfirmasi PIN
          </Button>
        </div>
      </div>
    </OnboardingLayout>
  );
};

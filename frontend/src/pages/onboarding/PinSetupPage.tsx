import React, { useCallback, useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { OnboardingLayout } from '@/src/components/onboarding/OnboardingLayout';
import { PinDots, PinKeypad } from '@/src/components/onboarding/PinKeypad';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { validatePinSecurity } from '@/src/utils/validation';
import { hasSession } from '@/src/lib/api';

export const PinSetupPage: React.FC = () => {
  const { pinConfigured, setDraftPin, clearDraftPin, navigate } = usePosFlow();
  const isMandatoryFirstPin = hasSession() && !pinConfigured;

  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleDigit = useCallback((digit: string) => {
    setError(null);
    setPin((prev) => (prev.length < 6 ? prev + digit : prev));
  }, []);

  const handleBackspace = useCallback(() => {
    setError(null);
    setPin((prev) => prev.slice(0, -1));
  }, []);

  const handleClear = useCallback(() => {
    setError(null);
    setPin('');
  }, []);

  const handleContinue = () => {
    const validationError = validatePinSecurity(pin);
    if (validationError) {
      setError(validationError);
      return;
    }
    setDraftPin(pin);
    navigate('onboarding/pin-confirmation');
  };

  return (
    <OnboardingLayout
      currentStep={3}
      stepSubtitle="Buat PIN Keamanan Kasir"
      title="Create Security PIN"
      description={
        isMandatoryFirstPin
          ? 'Akun baru wajib membuat 6 digit PIN keamanan kasir terlebih dahulu sebelum masuk ke dashboard dan terminal POS.'
          : 'Buat 6 digit PIN kasir untuk mengunci terminal dan memvalidasi transaksi penting di outlet.'
      }
      maxWidth="md"
    >
      <div className="space-y-6">
        {isMandatoryFirstPin && (
          <Alert variant="warning" title="Pembuatan PIN Wajib untuk Akun Baru">
            Untuk menjaga keamanan kasir dan transaksi outlet, Anda harus membuat 6 digit PIN terlebih dahulu sebelum melanjutkan.
          </Alert>
        )}
        <div className="text-center space-y-2">
          <p className="text-sm font-medium text-[#0F172A]">
            Masukkan 6 digit PIN baru Anda
          </p>
          <PinDots
            length={pin.length}
            hasError={Boolean(error)}
            label="Input PIN baru"
          />
          <p className="text-xs text-[#64748B] font-mono-tabular">
            {pin.length}/6 digit terisi
          </p>
        </div>

        {error && (
          <Alert variant="danger" title="PIN Tidak Valid">
            {error}
          </Alert>
        )}

        <PinKeypad
          onDigit={handleDigit}
          onBackspace={handleBackspace}
          onClear={handleClear}
        />

        <Alert variant="info">
          <div className="flex items-start gap-2 text-xs leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#2563EB] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong>Informasi Keamanan PIN:</strong> Hindari kombinasi berurutan
              (123456) atau angka berulang (111111). PIN Anda hanya diproses di
              memori sementara selama simulasi dan tidak pernah disimpan ke
              penyimpanan browser.
            </span>
          </div>
        </Alert>

        <div className={`pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center gap-3 ${isMandatoryFirstPin ? 'justify-end' : 'justify-between'}`}>
          {!isMandatoryFirstPin && (
            <Button
              type="button"
              variant="outline"
              size="md"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => {
                clearDraftPin();
                navigate('onboarding/profile-setup');
              }}
            >
              Kembali ke Profile
            </Button>
          )}

          <Button
            type="button"
            variant="primary"
            size="lg"
            disabled={pin.length !== 6}
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={handleContinue}
          >
            Continue
          </Button>
        </div>
      </div>
    </OnboardingLayout>
  );
};

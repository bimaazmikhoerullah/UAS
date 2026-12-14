import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Edit3,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import { ASSET_IMAGES } from '@/src/data/mockData';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api, apiFetch, hasSession } from '@/src/lib/api';
import { AuthLayout } from '@/src/components/auth/AuthLayout';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Alert } from '@/src/components/ui/Alert';
import { isValidEmail } from '@/src/utils/validation';

export const VerifyEmailPage: React.FC = () => {
  const { authSession, updatePendingEmail, markEmailVerified, navigate } = usePosFlow();

  const [imgError, setImgError] = useState(false);
  const [countdown, setCountdown] = useState(45);
  const [resendLoading, setResendLoading] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);

  const [feedback, setFeedback] = useState<{
    type: 'success' | 'danger';
    message: string;
  } | null>(null);

  const [editingEmail, setEditingEmail] = useState(false);
  const [draftEmail, setDraftEmail] = useState(authSession.email);
  const [draftEmailError, setDraftEmailError] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = window.setInterval(() => {
      setCountdown((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [countdown]);

  const handleResend = async () => {
    if (countdown > 0) return;
    setFeedback(null);
    setResendLoading(true);

    try {
      const res = await api.post<{ data?: { delivered?: boolean } }>('/auth/verify-email/resend', {
        email: authSession.email,
      });
      setCountdown(60);
      const delivered = Boolean(res?.data?.delivered);
      setFeedback({
        type: delivered ? 'success' : 'danger',
        message: delivered
          ? `Email verifikasi berhasil dikirim ulang ke ${authSession.email}. Silakan periksa kotak masuk atau folder Spam.`
          : `Permintaan diproses, tetapi email belum terkirim ke ${authSession.email} karena SMTP Keycloak belum dikonfigurasi.`,
      });
    } catch (error) {
      setFeedback({
        type: 'danger',
        message:
          error instanceof Error
            ? error.message
            : 'Gagal mengirim ulang email verifikasi.',
      });
    } finally {
      setResendLoading(false);
    }
  };

  const handleSaveEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftEmail.trim()) {
      setDraftEmailError('Email tidak boleh kosong.');
      return;
    }
    if (!isValidEmail(draftEmail)) {
      setDraftEmailError('Format email tidak valid.');
      return;
    }
    setDraftEmailError(undefined);
    setFeedback(null);

    try {
      await api.post('/auth/email', {
        current_email: authSession.email,
        email: draftEmail.trim(),
      });
      updatePendingEmail(draftEmail);
      setEditingEmail(false);
      setCountdown(30);
      setFeedback({
        type: 'success',
        message: `Alamat email tujuan diperbarui menjadi ${draftEmail.trim()}.`,
      });
    } catch (error) {
      setFeedback({
        type: 'danger',
        message:
          error instanceof Error ? error.message : 'Gagal memperbarui email.',
      });
    }
  };

  const handleContinueToOnboarding = async () => {
    setFeedback(null);
    setVerifyLoading(true);

    try {
      await api.post('/auth/verify-email', { email: authSession.email });
      markEmailVerified();
      let hasPin = false;
      if (hasSession()) {
        try {
          const pinRes = await apiFetch<{ data?: { pin_configured?: boolean } }>('/auth/pin');
          hasPin = Boolean(pinRes?.data?.pin_configured);
        } catch {
          hasPin = false;
        }
      }
      navigate(hasPin ? 'onboarding/select-outlet' : 'onboarding/pin-setup');
    } catch (error) {
      setFeedback({
        type: 'danger',
        message:
          error instanceof Error
            ? error.message
            : 'Gagal memverifikasi email. Silakan coba lagi.',
      });
    } finally {
      setVerifyLoading(false);
    }
  };

  return (
    <AuthLayout
      title="Verify Your Email"
      subtitle="Selesaikan verifikasi email sebelum mengatur outlet dan profil kasir Anda."
      footer={
        <button
          type="button"
          onClick={() => navigate('auth/login')}
          className="inline-flex items-center gap-1.5 font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Kembali ke Halaman Login</span>
        </button>
      }
    >
      <div className="space-y-5">
        {/* Email Verification Illustration */}
        <div className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/50 overflow-hidden aspect-[16/9] flex items-center justify-center">
          {!imgError ? (
            <img
              src={ASSET_IMAGES.verifyEmailHero}
              alt="Ilustrasi verifikasi email WARUNG POS"
              referrerPolicy="no-referrer"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 py-6 text-[#2563EB]">
              <MailCheck className="w-10 h-10" aria-hidden="true" />
              <span className="text-xs font-semibold text-[#1E3A8A]">
                Verifikasi Email Merchant
              </span>
            </div>
          )}
        </div>

        {/* Target Email Information */}
        <div className="rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] p-4 space-y-2">
          <p className="text-xs font-medium text-[#64748B]">
            Alamat email tujuan verifikasi
          </p>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-sm font-bold text-[#1E3A8A] font-mono-tabular break-all">
              {authSession.email}
            </span>
            <button
              type="button"
              onClick={() => {
                setDraftEmail(authSession.email);
                setDraftEmailError(undefined);
                setEditingEmail((v) => !v);
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline cursor-pointer"
            >
              <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{editingEmail ? 'Batal ubah' : 'Ubah email'}</span>
            </button>
          </div>
        </div>

        {/* Change Email Inline Form */}
        {editingEmail && (
          <form
            onSubmit={handleSaveEmail}
            noValidate
            className="rounded-xl border border-[#DBEAFE] bg-[#EFF6FF]/60 p-4 space-y-3"
          >
            <Input
              label="Alamat Email Baru"
              type="email"
              value={draftEmail}
              onChange={(e) => {
                setDraftEmail(e.target.value);
                if (draftEmailError) setDraftEmailError(undefined);
              }}
              error={draftEmailError}
              required
            />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setEditingEmail(false)}
              >
                Batal
              </Button>
              <Button type="submit" variant="primary" size="sm">
                Simpan Email
              </Button>
            </div>
          </form>
        )}

        {feedback && (
          <Alert variant={feedback.type}>
            <span className="text-xs sm:text-sm">{feedback.message}</span>
          </Alert>
        )}

        <div className="space-y-2.5">
          <Button
            type="button"
            variant="primary"
            size="lg"
            fullWidth
            loading={verifyLoading}
            rightIcon={<ArrowRight className="w-4 h-4" />}
            onClick={handleContinueToOnboarding}
          >
            {verifyLoading
              ? 'Memuat Pengaturan...'
              : 'Lanjutkan ke Pengaturan Outlet'}
          </Button>

          <Button
            type="button"
            variant="secondary"
            size="md"
            fullWidth
            loading={resendLoading}
            disabled={countdown > 0}
            leftIcon={<RefreshCw className="w-4 h-4" />}
            onClick={handleResend}
          >
            {countdown > 0 ? (
              <span className="font-mono-tabular">
                Kirim Ulang Verifikasi ({countdown}d)
              </span>
            ) : (
              'Kirim Ulang Verifikasi'
            )}
          </Button>
        </div>

        <Alert variant="info">
          <span className="text-xs">
            Simulasi Frontend: tombol &ldquo;Lanjutkan ke Pengaturan Outlet&rdquo;
            mensimulasikan status email terverifikasi untuk menguji alur
            onboarding.
          </span>
        </Alert>
      </div>
    </AuthLayout>
  );
};

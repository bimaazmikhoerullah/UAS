import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Mail, RefreshCw, Send } from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api } from '@/src/lib/api';
import { AuthLayout } from '@/src/components/auth/AuthLayout';
import { Input } from '@/src/components/ui/Input';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { isValidEmail } from '@/src/utils/validation';

export const ForgotPasswordPage: React.FC = () => {
  const { navigate } = usePosFlow();

  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState<string | undefined>(undefined);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((c) => Math.max(0, c - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (!email.trim()) {
      setEmailError('Alamat email wajib diisi.');
      return;
    }
    if (!isValidEmail(email)) {
      setEmailError('Masukkan format email yang valid.');
      return;
    }

    setEmailError(undefined);
    setLoading(true);

    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setSubmitted(true);
      setCooldown(30);
    } catch (error) {
      setGeneralError(
        error instanceof Error
          ? error.message
          : 'Gagal mengirim instruksi reset. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setGeneralError(null);
    setLoading(true);

    try {
      await api.post('/auth/forgot-password', { email: email.trim() });
      setCooldown(30);
    } catch (error) {
      setGeneralError(
        error instanceof Error
          ? error.message
          : 'Gagal mengirim ulang instruksi reset.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout
      title={submitted ? 'Check Your Inbox' : 'Reset Your Password'}
      subtitle={
        submitted
          ? 'Informasi pemulihan kata sandi telah disiapkan pada simulasi ini.'
          : 'Masukkan email akun WARUNG POS Anda untuk melihat alur pemulihan kata sandi.'
      }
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
      {!submitted ? (
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {generalError && (
            <Alert variant="danger" title="Permintaan Ditolak">
              {generalError}
            </Alert>
          )}

          <Input
            label="Alamat Email Terdaftar"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="contoh: nadia@warungkopi.id"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (emailError) setEmailError(undefined);
            }}
            leftIcon={<Mail className="w-4 h-4" />}
            error={emailError}
            required
          />

          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            loading={loading}
            rightIcon={<Send className="w-4 h-4" />}
          >
            {loading ? 'Memproses...' : 'Kirim Instruksi Reset'}
          </Button>

          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            leftIcon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('auth/login')}
          >
            Kembali ke Login
          </Button>
        </form>
      ) : (
        <div className="space-y-5">
          <div className="rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] p-4 flex items-start gap-3">
            <CheckCircle2
              className="w-5 h-5 text-[#16A34A] mt-0.5 shrink-0"
              aria-hidden="true"
            />
            <div className="space-y-1 text-sm">
              <p className="font-semibold text-[#1E3A8A]">
                Instruksi Reset Disimulasikan
              </p>
              <p className="text-[#0F172A]">
                Target email:{' '}
                <span className="font-semibold font-mono-tabular">{email}</span>
              </p>
              <p className="text-xs text-[#64748B] leading-relaxed">
                Catatan: karena aplikasi berjalan dalam mode frontend-only tanpa
                server email, tidak ada email nyata yang dikirimkan.
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              loading={loading}
              disabled={cooldown > 0}
              leftIcon={<RefreshCw className="w-4 h-4" />}
              onClick={handleResend}
            >
              {cooldown > 0 ? (
                <span className="font-mono-tabular">
                  Kirim Ulang ({cooldown}d)
                </span>
              ) : (
                'Kirim Ulang Instruksi'
              )}
            </Button>

            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigate('auth/login')}
            >
              Kembali ke Halaman Login
            </Button>
          </div>
        </div>
      )}
    </AuthLayout>
  );
};

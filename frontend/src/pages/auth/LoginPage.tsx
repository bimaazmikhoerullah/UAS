import React, { useEffect, useState } from "react";
import {
  ArrowRight,
  AtSign,
  BadgeCheck,
  CheckCircle2,
  ExternalLink,
  Fingerprint,
  Headphones,
  Layers,
  Lock,
  MessageCircle,
  ShieldCheck,
  Star,
  Store,
  Zap,
} from "lucide-react";
import { ASSET_IMAGES, MOCK_ADMIN_ACCOUNT } from "@/src/data/mockData";
import {
  ApiError,
  loginWithPassword,
  redirectToGoogle,
} from "@/src/lib/api";
import { usePosFlow } from "@/src/context/PosFlowContext";
import { BrandLogo } from "@/src/components/auth/BrandLogo";
import { Input } from "@/src/components/ui/Input";
import { PasswordInput } from "@/src/components/ui/PasswordInput";
import { Checkbox } from "@/src/components/ui/Checkbox";
import { Button } from "@/src/components/ui/Button";
import { Alert } from "@/src/components/ui/Alert";
import { Modal } from "@/src/components/ui/Modal";

type InfoModalType = "support" | "passkey" | "whatsapp" | null;

export const LoginPage: React.FC = () => {
  const { navigate, setLoginSession } = usePosFlow();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [showcaseError, setShowcaseError] = useState(false);
  const [infoModal, setInfoModal] = useState<InfoModalType>(null);

  const [fieldErrors, setFieldErrors] = useState<{
    identifier?: string;
    password?: string;
  }>({});
  const [generalError, setGeneralError] = useState<string | null>(() => {
    try {
      const oauthErr = window.sessionStorage.getItem("warungpos.oauth.error");
      if (oauthErr) {
        window.sessionStorage.removeItem("warungpos.oauth.error");
        return oauthErr;
      }
    } catch {
      // Abaikan
    }
    return null;
  });

  useEffect(() => {
    const onOAuthError = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (detail) setGeneralError(detail);
    };
    window.addEventListener("warungpos:oauth-error", onOAuthError);
    return () =>
      window.removeEventListener("warungpos:oauth-error", onOAuthError);
  }, []);

  const validate = (): boolean => {
    const errors: { identifier?: string; password?: string } = {};
    if (!identifier.trim()) {
      errors.identifier = "Masukkan email atau username akun Anda.";
    } else if (identifier.trim().length < 3) {
      errors.identifier = "Email atau username minimal 3 karakter.";
    }

    if (!password) {
      errors.password = "Kata sandi wajib diisi.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (!validate()) return;

    setLoading(true);
    try {
      await loginWithPassword(identifier.trim(), password);
      setLoginSession(identifier, rememberMe);
      // Jangan menahan spinner login di sini. Backend dev bisa hanya punya
      // satu worker, sehingga menunggu /auth/pin dan /auth/me membuat login
      // terasa menggantung. Guard di PosFlowContext akan mengarahkan ke
      // pin-setup setelah status PIN selesai dimuat di background.
      navigate("onboarding/select-outlet");
    } catch (error) {
      setGeneralError(
        error instanceof ApiError
          ? error.message
          : "Email/username atau kata sandi tidak sesuai. Periksa kembali kredensial Anda.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleFillAdmin = () => {
    setIdentifier(MOCK_ADMIN_ACCOUNT.username);
    setPassword(MOCK_ADMIN_ACCOUNT.password);
    setFieldErrors({});
    setGeneralError(null);
  };

  const handleQuickChannelDemo = (demoIdentifier: string) => {
    setInfoModal(null);
    setLoading(true);
    window.setTimeout(() => {
      setLoginSession(demoIdentifier, true);
      setLoading(false);
      navigate("onboarding/select-outlet");
    }, 300);
  };

  const handleGoogleLogin = async () => {
    try {
      setGoogleLoading(true);
      setGeneralError(null);
      await redirectToGoogle();
      // Browser akan redirect — loading state tetap true sampai page unload
    } catch (err) {
      setGoogleLoading(false);
      setGeneralError(
        err instanceof Error ? err.message : "Gagal memulai login Google.",
      );
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] flex flex-col lg:flex-row overflow-x-hidden">
      {/* Left Column (~46% desktop): WARUNG POS Showcase Hero */}
      <aside className="hidden lg:flex lg:w-[46%] flex-col justify-between p-10 xl:p-14 bg-gradient-to-br from-[#0F2A7A] via-[#1E3A8A] to-[#1D4ED8] text-white relative overflow-hidden">
        {/* Ambient Blue Atmospheric Glows */}
        <div
          className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-[#60A5FA]/15 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute top-1/2 -right-36 w-96 h-96 rounded-full bg-[#DBEAFE]/10 blur-3xl pointer-events-none"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-28 -left-20 w-80 h-80 rounded-full bg-[#93C5FD]/10 blur-3xl pointer-events-none"
          aria-hidden="true"
        />

        {/* Top: Branding & Trust Marker */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="md" tone="light" />
            <span className="text-xs px-2.5 py-0.5 rounded-md bg-white/10 text-[#DBEAFE] border border-white/15 font-semibold tracking-wide whitespace-nowrap">
              PORTAL MITRA
            </span>
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 border border-white/15 text-xs font-semibold text-[#DBEAFE] whitespace-nowrap shrink-0">
            <BadgeCheck
              className="w-3.5 h-3.5 text-[#BAE6FD]"
              aria-hidden="true"
            />
            <span>Mitra Terpercaya</span>
          </div>
        </div>

        {/* Center: Value Proposition & Hero Visual Card */}
        <div className="relative z-10 my-auto py-6 space-y-6">
          <div className="space-y-3">
            <h2 className="font-display text-3xl xl:text-4xl font-extrabold text-white leading-tight tracking-tight [text-wrap:balance]">
              Manage Your Business Smarter.
            </h2>
            <p className="text-[#DBEAFE] text-sm xl:text-base leading-relaxed max-w-lg">
              Kelola transaksi kasir harian, pantau stok produk di setiap
              cabang, dan rapikan laporan penjualan outlet secara cepat dan
              terintegrasi.
            </p>
          </div>

          {/* Hero Visual Card */}
          <div className="relative rounded-2xl overflow-hidden shadow-xl bg-white/10 border border-white/15 p-2.5 group">
            <div className="relative w-full h-60 xl:h-72 rounded-xl overflow-hidden bg-[#172554]">
              {!showcaseError ? (
                <img
                  src={ASSET_IMAGES.authShowcase}
                  alt="Terminal kasir WARUNG POS pada meja toko modern"
                  referrerPolicy="no-referrer"
                  onError={() => setShowcaseError(true)}
                  className="w-full h-full object-cover object-center group-hover:scale-[1.03] transition-transform duration-500 ease-out"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-2">
                  <Store
                    className="w-10 h-10 text-[#DBEAFE]"
                    aria-hidden="true"
                  />
                  <p className="font-display font-semibold text-white">
                    WARUNG POS Cashier Terminal
                  </p>
                </div>
              )}

              <div
                className="absolute inset-0 bg-gradient-to-t from-[#0F2A7A]/90 via-[#0F2A7A]/25 to-transparent"
                aria-hidden="true"
              />

              {/* Top Overlay Label */}
              <div className="absolute top-3 left-3">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold bg-[#0F172A]/55 backdrop-blur-sm text-white px-3 py-1 rounded-lg border border-white/20">
                  <CheckCircle2
                    className="w-3.5 h-3.5 text-[#4ADE80]"
                    aria-hidden="true"
                  />
                  <span>Kasir Digital · Siap Operasi</span>
                </span>
              </div>

              {/* Bottom Merchant Attribution */}
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-white">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border border-white/30 text-white font-bold text-xs shrink-0">
                    NP
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold leading-tight text-white truncate">
                      Nadia Pratama
                    </p>
                    <p className="text-[11px] text-[#DBEAFE] truncate">
                      Mitra Sejak 2021 · Jakarta Selatan
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1 bg-[#0F172A]/45 backdrop-blur-sm px-2.5 py-1 rounded-lg border border-white/15 text-xs font-semibold shrink-0 font-mono-tabular">
                  <Star
                    className="w-3.5 h-3.5 text-[#FCD34D] fill-current"
                    aria-hidden="true"
                  />
                  <span>4.9 / 5.0</span>
                </div>
              </div>
            </div>
          </div>

          {/* 3-Column Key Benefits Grid */}
          <div className="grid grid-cols-3 gap-3 pt-1">
            <div className="flex flex-col items-center text-center p-3 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 transition-colors">
              <CheckCircle2
                className="w-5 h-5 text-[#BAE6FD] mb-1.5"
                aria-hidden="true"
              />
              <span className="text-xs font-bold text-white leading-tight">
                100% Akurat
              </span>
              <span className="text-[11px] text-[#DBEAFE] mt-0.5">
                Rekap Otomatis
              </span>
            </div>

            <div className="flex flex-col items-center text-center p-3 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 transition-colors">
              <Zap
                className="w-5 h-5 text-[#BAE6FD] mb-1.5"
                aria-hidden="true"
              />
              <span className="text-xs font-bold text-white leading-tight">
                Kasir Cepat
              </span>
              <span className="text-[11px] text-[#DBEAFE] mt-0.5">
                Proses Instan
              </span>
            </div>

            <div className="flex flex-col items-center text-center p-3 rounded-xl bg-white/10 border border-white/10 hover:bg-white/15 transition-colors">
              <Layers
                className="w-5 h-5 text-[#BAE6FD] mb-1.5"
                aria-hidden="true"
              />
              <span className="text-xs font-bold text-white leading-tight">
                Multi Outlet
              </span>
              <span className="text-[11px] text-[#DBEAFE] mt-0.5">
                Kelola Terpusat
              </span>
            </div>
          </div>
        </div>

        {/* Bottom: Trust Footer */}
        <div className="relative z-10 pt-4 border-t border-white/15 text-[#DBEAFE] text-xs flex items-center justify-between gap-3">
          <span className="flex items-center gap-1.5 font-medium">
            <Lock className="w-3.5 h-3.5 text-[#BAE6FD]" aria-hidden="true" />
            <span>Sesi Kasir Terproteksi PIN 6 Digit</span>
          </span>
          <span className="text-[#BAE6FD] font-semibold tracking-wide whitespace-nowrap">
            WARUNG POS Web
          </span>
        </div>
      </aside>

      {/* Right Column (~54% desktop): Authentication Main Portal */}
      <main className="w-full lg:w-[54%] flex flex-col justify-between bg-white px-5 py-6 sm:px-10 sm:py-8 xl:px-16 xl:py-12 min-h-screen">
        {/* Top Support / Status Bar */}
        <header className="flex items-center justify-between gap-4 text-xs text-[#64748B] pb-4 border-b border-[#F1F5F9] lg:border-b-0 lg:pb-0">
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2
              className="w-4 h-4 text-[#16A34A] shrink-0"
              aria-hidden="true"
            />
            <span className="font-medium text-[#0F172A] truncate">
              Layanan Operasional Kasir Siap Digunakan
            </span>
          </div>

          <button
            type="button"
            onClick={() => setInfoModal("support")}
            className="text-[#2563EB] hover:text-[#1D4ED8] font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
          >
            <Headphones className="w-4 h-4" aria-hidden="true" />
            <span>Pusat Bantuan</span>
          </button>
        </header>

        {/* Form Content Container */}
        <div className="max-w-xl w-full mx-auto my-auto py-6 space-y-6">
          {/* Header & Welcome */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <BrandLogo size="lg" tone="dark" />
            </div>

            <div className="pt-1 space-y-1.5">
              <h1 className="font-display text-2xl xl:text-3xl font-bold text-[#1E3A8A] tracking-tight">
                Selamat Datang Kembali!
              </h1>
              <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
                Masuk ke akun WARUNG POS Anda untuk melanjutkan transaksi kasir
                atau memantau outlet.
              </p>
            </div>
          </div>

          {/* Login Form */}
          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {generalError && (
              <Alert variant="danger" title="Gagal Masuk">
                {generalError}
              </Alert>
            )}

            <Input
              label="Email atau Username"
              name="identifier"
              type="text"
              autoComplete="username"
              placeholder="contoh: admin atau nadia@warungkopi.id"
              value={identifier}
              onChange={(e) => {
                setIdentifier(e.target.value);
                if (fieldErrors.identifier) {
                  setFieldErrors((prev) => ({
                    ...prev,
                    identifier: undefined,
                  }));
                }
              }}
              leftIcon={<AtSign className="w-4 h-4" />}
              error={fieldErrors.identifier}
              required
            />

            <PasswordInput
              label="Kata Sandi / Password"
              name="password"
              autoComplete="current-password"
              placeholder="Masukkan kata sandi akun Anda"
              labelRight={
                <button
                  type="button"
                  onClick={() => navigate("auth/forgot-password")}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
                >
                  Lupa Kata Sandi?
                </button>
              }
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) {
                  setFieldErrors((prev) => ({ ...prev, password: undefined }));
                }
              }}
              error={fieldErrors.password}
              required
            />

            <div className="pt-0.5">
              <Checkbox
                label="Ingat sesi saya di perangkat ini"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={loading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              {loading ? "Memverifikasi..." : "Masuk Sekarang"}
            </Button>

            {/* <Button
              type="button"
              variant="secondary"
              size="md"
              fullWidth
              leftIcon={<Fingerprint className="w-4 h-4" />}
              onClick={() => setInfoModal('passkey')}
            >
              Masuk dengan Kunci Otentikasi (Passkey)
            </Button> */}
          </form>

          {/* Divider */}
          <div className="relative flex items-center justify-center my-2">
            <div className="w-full h-px bg-[#E2E8F0]" />
            <span className="absolute px-4 bg-white font-medium text-xs text-[#64748B] uppercase tracking-wider">
              atau masuk dengan
            </span>
          </div>

          {/* Alternative Quick Login Channels */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading || loading}
              className="flex items-center justify-center gap-2.5 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#DBEAFE] text-[#0F172A] font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {googleLoading ? (
                <svg
                  className="w-4 h-4 animate-spin shrink-0 text-[#4285F4]"
                  fill="none"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    className="opacity-25"
                    cx="12"
                    cy="12"
                    r="10"
                    stroke="currentColor"
                    strokeWidth="4"
                  />
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8v8z"
                  />
                </svg>
              ) : (
                <svg
                  className="w-4 h-4 shrink-0"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    fill="#4285F4"
                  />
                  <path
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    fill="#34A853"
                  />
                  <path
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                    fill="#FBBC05"
                  />
                  <path
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                    fill="#EA4335"
                  />
                </svg>
              )}
              <span>{googleLoading ? "Menghubungkan..." : "Google"}</span>
            </button>

            <button
              type="button"
              onClick={() => setInfoModal("whatsapp")}
              className="flex items-center justify-center gap-2.5 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#DBEAFE] text-[#0F172A] font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
            >
              <MessageCircle
                className="w-4 h-4 text-[#16A34A] shrink-0"
                aria-hidden="true"
              />
              <span>WhatsApp OTP</span>
            </button>
          </div>

          {/* Registration CTA Footer */}
          <div className="text-center pt-2">
            <p className="text-sm text-[#64748B]">
              Belum punya akun warung?{" "}
              <button
                type="button"
                onClick={() => navigate("auth/register")}
                className="text-sm text-[#2563EB] hover:text-[#1D4ED8] font-bold inline-flex items-center gap-1 transition-colors hover:underline cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
              >
                <span>Daftar Akun Baru</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </p>
          </div>
        </div>

        {/* Bottom Security Assurance Note */}
        <footer className="pt-5 border-t border-[#E2E8F0] flex items-center justify-center gap-2 text-center text-[#64748B]">
          <ShieldCheck
            className="w-4 h-4 text-[#2563EB] shrink-0"
            aria-hidden="true"
          />
          <span className="text-xs font-medium">
            Simulasi antarmuka aman — kata sandi dan PIN tidak disimpan ke
            penyimpanan browser.
          </span>
        </footer>
      </main>

      {/* Interactive Support / Channel Simulation Modals */}
      <Modal
        open={infoModal !== null}
        onClose={() => setInfoModal(null)}
        title={
          infoModal === "support"
            ? "Pusat Bantuan WARUNG POS"
            : infoModal === "passkey"
              ? "Masuk dengan Passkey (Simulasi)"
              : "Masuk dengan WhatsApp OTP (Simulasi)"
        }
        description={
          infoModal === "support"
            ? "Panduan singkat pengujian alur autentikasi & onboarding."
            : "Integrasi otentikasi eksternal memerlukan backend pada tahap produksi."
        }
        footer={
          infoModal === "support" ? (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setInfoModal(null)}
            >
              Tutup
            </Button>
          ) : (
            <>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setInfoModal(null)}
              >
                Batal
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  handleQuickChannelDemo(MOCK_ADMIN_ACCOUNT.username)
                }
              >
                Lanjutkan sebagai Admin Simulasi
              </Button>
            </>
          )
        }
      >
        {infoModal === "support" ? (
          <div className="space-y-3 text-sm text-[#64748B] leading-relaxed">
            <p>
              • Gunakan akun demo{" "}
              <span className="font-mono-tabular font-semibold text-[#0F172A]">
                admin / admin123
              </span>{" "}
              untuk masuk ke halaman Pilih Outlet dan melanjutkan alur
              onboarding hingga Dashboard Kasir Preview.
            </p>
            <p>
              • Klik <strong>Daftar Akun Baru</strong> untuk menguji alur
              lengkap Register → Verify Email → Select/Create Outlet → Profile
              Setup → PIN Setup &amp; Confirmation → Setup Complete → Welcome.
            </p>
          </div>
        ) : (
          <p className="text-sm text-[#64748B] leading-relaxed">
            Tahap ini merupakan simulasi antarmuka frontend-only. Anda dapat
            melanjutkan pratinjau masuk sebagai akun Admin simulasi atau kembali
            menggunakan formulir login.
          </p>
        )}
      </Modal>
    </div>
  );
};

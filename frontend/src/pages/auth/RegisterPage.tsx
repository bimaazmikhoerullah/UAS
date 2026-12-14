import React, { useState } from "react";
import {
  ArrowRight,
  AtSign,
  BadgeCheck,
  BarChart3,
  Percent,
  Phone,
  ShieldCheck,
  Star,
  Store,
  User,
} from "lucide-react";
import { ASSET_IMAGES } from "@/src/data/mockData";
import {
  api,
  apiFetch,
  clearTokens,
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
import {
  evaluatePasswordStrength,
  isValidEmail,
  isValidIndonesianPhone,
} from "@/src/utils/validation";

interface RegisterErrors {
  fullName?: string;
  username?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  acceptedTerms?: string;
}

/**
 * Verifikasi email sementara DIMATIKAN: user baru langsung masuk setelah
 * register, tanpa halaman verifikasi. Ubah ke `true` untuk menghidupkan
 * kembali alur verifikasi email seperti semula.
 */
const EMAIL_VERIFICATION_ENABLED = false;

export const RegisterPage: React.FC = () => {
  const { navigate, setRegisterSession, setLoginSession } = usePosFlow();

  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);

  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [errors, setErrors] = useState<RegisterErrors>({});
  const [policyModal, setPolicyModal] = useState<"terms" | "privacy" | null>(
    null,
  );
  const [avatarFailed, setAvatarFailed] = useState(false);

  const strength = evaluatePasswordStrength(password);

  const strengthBarMeta = (() => {
    if (!password) {
      return {
        label: "Belum diisi",
        textClass: "text-[#64748B]",
        filledBars: 0,
        barColor: "bg-[#E2E8F0]",
      };
    }
    if (strength.score <= 1) {
      return {
        label: "Lemah",
        textClass: "text-[#DC2626] font-semibold",
        filledBars: 1,
        barColor: "bg-[#DC2626]",
      };
    }
    if (strength.score === 2) {
      return {
        label: "Sedang",
        textClass: "text-[#D97706] font-semibold",
        filledBars: 2,
        barColor: "bg-[#D97706]",
      };
    }
    return {
      label: strength.score === 4 ? "Sangat Kuat" : "Kuat & Aman",
      textClass: "text-[#16A34A] font-semibold",
      filledBars: 3,
      barColor: "bg-[#2563EB]",
    };
  })();

  const validate = (): boolean => {
    const next: RegisterErrors = {};

    if (!fullName.trim()) {
      next.fullName = "Nama lengkap wajib diisi.";
    } else if (fullName.trim().length < 3) {
      next.fullName = "Nama lengkap minimal 3 karakter.";
    }

    if (!username.trim()) {
      next.username = "Username warung wajib diisi.";
    } else if (!/^[a-zA-Z0-9._]{3,24}$/.test(username.trim())) {
      next.username = "3–24 karakter (huruf, angka, titik, atau garis bawah).";
    }

    if (!email.trim()) {
      next.email = "Alamat email wajib diisi.";
    } else if (!isValidEmail(email)) {
      next.email = "Format email tidak valid (contoh: nama@toko.id).";
    }

    if (!phone.trim()) {
      next.phone = "Nomor telepon wajib diisi.";
    } else if (!isValidIndonesianPhone(phone)) {
      next.phone =
        "Masukkan nomor telepon Indonesia yang valid (contoh: 081234567890).";
    }

    if (!password) {
      next.password = "Kata sandi wajib diisi.";
    } else if (password.length < 8) {
      next.password = "Kata sandi minimal 8 karakter.";
    } else if (strength.score < 2) {
      next.password =
        "Kata sandi terlalu lemah. Kombinasikan huruf besar, kecil, dan angka.";
    }

    if (!confirmPassword) {
      next.confirmPassword = "Konfirmasi kata sandi wajib diisi.";
    } else if (confirmPassword !== password) {
      next.confirmPassword = "Konfirmasi kata sandi tidak cocok.";
    }

    if (!acceptedTerms) {
      next.acceptedTerms =
        "Anda harus menyetujui Syarat & Ketentuan serta Kebijakan Privasi.";
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (!validate()) {
      setGeneralError(
        "Periksa kembali kolom yang ditandai sebelum melanjutkan.",
      );
      return;
    }

    setLoading(true);
    try {
      await api.post("/auth/register", {
        full_name: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password,
      });
      // Hapus token sesi lama agar tidak terbawa ke akun yang baru didaftarkan
      clearTokens();
      await loginWithPassword(email.trim(), password);

      if (!EMAIL_VERIFICATION_ENABLED) {
        // Verifikasi email sedang dimatikan: register langsung masuk
        // seperti alur login biasa (pin-setup bila admin belum punya PIN).
        setRegisterSession({
          fullName,
          username,
          email,
          phone,
        });
        setLoginSession(email.trim(), false);
        let hasPin = true;
        let isAdmin = true;
        try {
          const [pinRes, meRes] = await Promise.allSettled([
            apiFetch<{ data?: { pin_configured?: boolean } }>("/auth/pin"),
            apiFetch<{ data?: { team?: { role?: string } } }>("/auth/me"),
          ]);
          if (pinRes.status === "fulfilled") {
            hasPin = Boolean(pinRes.value?.data?.pin_configured);
          }
          if (meRes.status === "fulfilled") {
            const r = meRes.value?.data?.team?.role;
            if (r) isAdmin = r === "owner" || r === "admin";
          }
        } catch {
          // Jika pengecekan gagal, fallback ke onboarding/select-outlet (guard akan memeriksa ulang)
        }
        navigate(
          !hasPin && isAdmin
            ? "onboarding/pin-setup"
            : "onboarding/select-outlet",
        );
        return;
      }

      setRegisterSession({
        fullName,
        username,
        email,
        phone,
      });
      navigate("auth/verify");
    } catch (error) {
      setGeneralError(
        error instanceof Error
          ? error.message
          : "Gagal membuat akun. Silakan coba lagi.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleRegister = async () => {
    try {
      setGoogleLoading(true);
      setGeneralError(null);
      clearTokens();
      await redirectToGoogle();
    } catch (err) {
      setGoogleLoading(false);
      setGeneralError(
        err instanceof Error
          ? err.message
          : "Gagal memulai pendaftaran dengan Google.",
      );
    }
  };

  return (
    <div className="min-h-screen w-full bg-[#F8FAFC] flex flex-col justify-center overflow-x-hidden">
      <div className="w-full min-h-screen grid grid-cols-1 lg:grid-cols-12">
        {/* Left Showcase Side Panel (~42% desktop) */}
        <aside className="lg:col-span-5 bg-gradient-to-br from-[#0F2A7A] via-[#1E3A8A] to-[#1D4ED8] p-6 sm:p-8 lg:p-12 xl:p-14 flex flex-col justify-between relative overflow-hidden text-white">
          {/* Subtle ambient glow shapes in Blue */}
          <div
            className="absolute -right-24 -top-24 w-96 h-96 rounded-full bg-[#60A5FA]/15 blur-3xl pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute -left-20 -bottom-20 w-80 h-80 rounded-full bg-[#DBEAFE]/10 blur-3xl pointer-events-none"
            aria-hidden="true"
          />

          <div className="relative z-10 space-y-6">
            {/* Compact Top Kicker */}
            <div className="inline-flex items-center gap-2 bg-white/10 px-3.5 py-1.5 rounded-xl border border-white/15">
              <BadgeCheck
                className="w-4 h-4 text-[#BAE6FD] shrink-0"
                aria-hidden="true"
              />
              <span className="text-xs tracking-wide font-semibold text-[#EFF6FF] uppercase">
                Komunitas Warung Modern
              </span>
            </div>

            {/* Headline & Description */}
            <div className="space-y-3">
              <h2 className="font-display text-2xl sm:text-3xl xl:text-[36px] text-white font-extrabold leading-tight tracking-tight [text-wrap:balance]">
                Manage Your Business Smarter.
              </h2>
              <p className="text-[#DBEAFE] text-sm sm:text-[15px] leading-relaxed max-w-xl">
                Platform kasir modern dan manajemen outlet untuk juragan warung,
                kedai kopi, dan toko ritel agar pencatatan penjualan serta stok
                lebih rapi dan cepat.
              </p>
            </div>

            {/* 3 Benefit Cards */}
            <div className="space-y-3">
              <div className="flex items-center gap-3.5 bg-white/10 hover:bg-white/15 transition-colors rounded-xl p-3.5 border border-white/10">
                <div className="w-10 h-10 rounded-lg bg-[#2563EB]/50 border border-white/15 flex items-center justify-center text-[#DBEAFE] shrink-0">
                  <Percent className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm text-white font-semibold">
                    Diskon &amp; Harga Terkontrol
                  </p>
                  <p className="text-xs text-[#DBEAFE]/90 leading-relaxed">
                    Atur harga jual, promo harian, dan margin produk per outlet
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 bg-white/10 hover:bg-white/15 transition-colors rounded-xl p-3.5 border border-white/10">
                <div className="w-10 h-10 rounded-lg bg-[#2563EB]/50 border border-white/15 flex items-center justify-center text-[#DBEAFE] shrink-0">
                  <BarChart3 className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm text-white font-semibold">
                    Rekap Kasir Real-Time
                  </p>
                  <p className="text-xs text-[#DBEAFE]/90 leading-relaxed">
                    Pantau omzet shift, pembayaran QRIS/tunai, dan ringkasan
                    harian
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3.5 bg-white/10 hover:bg-white/15 transition-colors rounded-xl p-3.5 border border-white/10">
                <div className="w-10 h-10 rounded-lg bg-[#2563EB]/50 border border-white/15 flex items-center justify-center text-[#DBEAFE] shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="min-w-0">
                  <p className="font-display text-sm text-white font-semibold">
                    Keamanan PIN 6 Digit
                  </p>
                  <p className="text-xs text-[#DBEAFE]/90 leading-relaxed">
                    Lindungi akses terminal kasir dengan PIN khusus setiap
                    operator
                  </p>
                </div>
              </div>
            </div>

            {/* Community Stats */}
            <div className="grid grid-cols-3 gap-3 pt-2 pb-5 border-b border-white/15">
              <div>
                <p className="text-lg sm:text-xl xl:text-2xl font-bold text-white tracking-tight font-mono-tabular">
                  45.000+
                </p>
                <p className="text-xs text-[#DBEAFE] font-medium">
                  Mitra Warung
                </p>
              </div>
              <div>
                <p className="text-lg sm:text-xl xl:text-2xl font-bold text-white tracking-tight font-mono-tabular">
                  34 Kota
                </p>
                <p className="text-xs text-[#DBEAFE] font-medium">Jangkauan</p>
              </div>
              <div>
                <p className="text-lg sm:text-xl xl:text-2xl font-bold text-white tracking-tight font-mono-tabular">
                  99.4%
                </p>
                <p className="text-xs text-[#DBEAFE] font-medium">
                  Akurasi Kasir
                </p>
              </div>
            </div>
          </div>

          {/* Partner Testimonial Card */}
          <div className="relative z-10 bg-white/10 backdrop-blur-md rounded-2xl p-4 flex items-center gap-4 border border-white/15 mt-6">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-xl overflow-hidden shrink-0 border border-white/20 bg-[#1E40AF] flex items-center justify-center">
              {!avatarFailed ? (
                <img
                  src={ASSET_IMAGES.avatarPresetOwner}
                  alt="Pemilik Outlet Mitra WARUNG POS"
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <User className="w-7 h-7 text-[#DBEAFE]" aria-hidden="true" />
              )}
            </div>
            <div className="min-w-0">
              <div
                className="flex items-center gap-0.5 text-[#BAE6FD] mb-1"
                aria-label="Rating 5 dari 5"
              >
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className="w-3.5 h-3.5 fill-current"
                    aria-hidden="true"
                  />
                ))}
              </div>
              <p className="text-white font-semibold text-[13px] leading-snug">
                &ldquo;Omset warung lebih terkontrol sejak pakai WARUNG
                POS!&rdquo;
              </p>
              <p className="text-[#DBEAFE] text-xs mt-0.5 truncate">
                Ibu Nadia Pratama · Pemilik Warung Kopi Nusantara
              </p>
            </div>
          </div>
        </aside>

        {/* Right Registration Form Area (~58% desktop) */}
        <main className="lg:col-span-7 p-5 sm:p-10 xl:p-14 flex flex-col justify-center bg-white">
          <div className="w-full max-w-2xl mx-auto">
            {/* Logo & Header */}
            <div className="mb-7 space-y-3">
              <div className="flex flex-wrap items-center gap-3">
                <BrandLogo size="lg" tone="dark" />
                <span className="text-xs font-semibold text-[#2563EB] bg-[#EFF6FF] border border-[#DBEAFE] px-2.5 py-1 rounded-md">
                  Merchant &amp; Outlet
                </span>
              </div>

              <div className="space-y-1">
                <h1 className="font-display text-2xl lg:text-3xl font-bold text-[#1E3A8A] tracking-tight">
                  Daftar Akun Baru
                </h1>
                <p className="text-sm text-[#64748B]">
                  Create Merchant Account — mulai atur kasir dan kelola cabang
                  usaha Anda bersama WARUNG POS.
                </p>
              </div>
            </div>

            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              {generalError && (
                <Alert
                  variant="danger"
                  title="Pendaftaran Belum Dapat Diproses"
                >
                  {generalError}
                </Alert>
              )}

              {/* Row 1: Nama Lengkap & Username Warung */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Nama Lengkap"
                  name="fullName"
                  type="text"
                  autoComplete="name"
                  placeholder="Contoh: Budi Santoso"
                  value={fullName}
                  onChange={(e) => {
                    setFullName(e.target.value);
                    if (errors.fullName)
                      setErrors((p) => ({ ...p, fullName: undefined }));
                  }}
                  leftIcon={<User className="w-4 h-4" />}
                  error={errors.fullName}
                  required
                />

                <Input
                  label="Username Warung"
                  name="username"
                  type="text"
                  autoComplete="username"
                  placeholder="warung.makmur"
                  value={username}
                  onChange={(e) => {
                    setUsername(
                      e.target.value.toLowerCase().replace(/\s+/g, ""),
                    );
                    if (errors.username)
                      setErrors((p) => ({ ...p, username: undefined }));
                  }}
                  leftIcon={<Store className="w-4 h-4" />}
                  error={errors.username}
                  required
                />
              </div>

              {/* Row 2: Email Aktif & Nomor Handphone / WhatsApp */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Email Aktif"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder="nama@email.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (errors.email)
                      setErrors((p) => ({ ...p, email: undefined }));
                  }}
                  leftIcon={<AtSign className="w-4 h-4" />}
                  error={errors.email}
                  required
                />

                <Input
                  label="Nomor Handphone / WhatsApp"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder=""
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (errors.phone)
                      setErrors((p) => ({ ...p, phone: undefined }));
                  }}
                  leftIcon={<Phone className="w-4 h-4" />}
                  error={errors.phone}
                  required
                />
              </div>

              {/* Row 3: Kata Sandi & Konfirmasi Kata Sandi */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
                <div className="space-y-2">
                  <PasswordInput
                    label="Kata Sandi"
                    name="password"
                    autoComplete="new-password"
                    placeholder="Minimal 8 karakter unik"
                    labelRight={
                      <span className={`text-xs ${strengthBarMeta.textClass}`}>
                        Kekuatan: {strengthBarMeta.label}
                      </span>
                    }
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (errors.password)
                        setErrors((p) => ({ ...p, password: undefined }));
                    }}
                    error={errors.password}
                    required
                  />
                  {/* 3-segment strength bar matching reference */}
                  <div
                    className="w-full bg-[#F1F5F9] h-1.5 rounded-full overflow-hidden flex gap-1"
                    aria-hidden="true"
                  >
                    {[1, 2, 3].map((segment) => (
                      <div
                        key={segment}
                        className={`h-full w-1/3 transition-colors duration-200 ${
                          strengthBarMeta.filledBars >= segment
                            ? strengthBarMeta.barColor
                            : "bg-[#E2E8F0]"
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <PasswordInput
                  label="Konfirmasi Kata Sandi"
                  name="confirmPassword"
                  autoComplete="new-password"
                  placeholder="Ulangi kata sandi Anda"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    if (errors.confirmPassword) {
                      setErrors((p) => ({ ...p, confirmPassword: undefined }));
                    }
                  }}
                  error={errors.confirmPassword}
                  required
                />
              </div>

              {/* Terms & Conditions Checkbox */}
              <Checkbox
                checked={acceptedTerms}
                onChange={(e) => {
                  setAcceptedTerms(e.target.checked);
                  if (errors.acceptedTerms) {
                    setErrors((p) => ({ ...p, acceptedTerms: undefined }));
                  }
                }}
                error={errors.acceptedTerms}
                label={
                  <span className="text-xs text-[#64748B] leading-relaxed">
                    Saya setuju dengan{" "}
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.preventDefault();
                        setPolicyModal("terms");
                      }}
                      className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                    >
                      Syarat &amp; Ketentuan
                    </button>{" "}
                    serta{" "}
                    <button
                      type="button"
                      onClick={(ev) => {
                        ev.preventDefault();
                        setPolicyModal("privacy");
                      }}
                      className="font-semibold text-[#2563EB] hover:underline cursor-pointer"
                    >
                      Kebijakan Privasi
                    </button>{" "}
                    yang berlaku di WARUNG POS.
                  </span>
                }
              />

              {/* Primary Register Button */}
              <Button
                type="submit"
                variant="primary"
                size="lg"
                fullWidth
                loading={loading}
                disabled={googleLoading}
                rightIcon={<ArrowRight className="w-4 h-4" />}
              >
                {loading ? "Menyiapkan Akun..." : "Daftar Sekarang"}
              </Button>
            </form>

            {/* Divider */}
            <div className="relative flex items-center justify-center my-5">
              <div className="w-full h-px bg-[#E2E8F0]" />
              <span className="absolute px-4 bg-white font-medium text-xs text-[#64748B] uppercase tracking-wider">
                atau daftar dengan
              </span>
            </div>

            {/* Register with Google */}
            <button
              type="button"
              onClick={handleGoogleRegister}
              disabled={googleLoading || loading}
              className="w-full flex items-center justify-center gap-2.5 min-h-[44px] py-2.5 px-4 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#DBEAFE] text-[#0F172A] font-semibold text-sm transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] disabled:opacity-60 disabled:cursor-not-allowed"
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
              <span>
                {googleLoading
                  ? "Menghubungkan ke Google..."
                  : "Daftar dengan Google"}
              </span>
            </button>

            {/* Direct Link to Login */}
            <div className="mt-6 text-center pt-2">
              <p className="text-sm text-[#64748B]">
                Sudah punya akun?{" "}
                <button
                  type="button"
                  onClick={() => navigate("auth/login")}
                  className="font-semibold text-[#2563EB] hover:text-[#1D4ED8] underline ml-1 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
                >
                  Masuk di sini (Login)
                </button>
              </p>
            </div>
          </div>
        </main>
      </div>

      <Modal
        open={policyModal !== null}
        onClose={() => setPolicyModal(null)}
        title={
          policyModal === "privacy"
            ? "Kebijakan Privasi WARUNG POS"
            : "Syarat & Ketentuan WARUNG POS"
        }
        description="Ringkasan kebijakan penggunaan antarmuka merchant."
        footer={
          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              setAcceptedTerms(true);
              setErrors((p) => ({ ...p, acceptedTerms: undefined }));
              setPolicyModal(null);
            }}
          >
            Setuju &amp; Tutup
          </Button>
        }
      >
        {policyModal === "privacy" ? (
          <div className="space-y-3 text-sm text-[#64748B] leading-relaxed">
            <p>
              1. Dalam tahap pratinjau frontend ini, seluruh data akun, profil,
              kata sandi, dan PIN kasir hanya diproses sementara di memori sesi
              React tanpa pengiriman ke server eksternal.
            </p>
            <p>
              2. Informasi outlet dan operator tidak disimpan ke penyimpanan
              permanen browser (`localStorage` maupun `sessionStorage`).
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm text-[#64748B] leading-relaxed">
            <p>
              1. Akun merchant digunakan untuk mengakses terminal kasir WARUNG
              POS serta mengelola pengaturan outlet dan operator.
            </p>
            <p>
              2. Pemilik usaha bertanggung jawab menjaga kerahasiaan kata sandi
              dan PIN kasir 6 digit pada setiap perangkat outlet yang aktif.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
};

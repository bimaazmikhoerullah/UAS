import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  BadgeCheck,
  KeyRound,
  LockKeyhole,
  LogOut,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  User,
  UserCheck,
  UserPlus,
  AtSign,
} from 'lucide-react';
import { ASSET_IMAGES, ROLE_OPTIONS } from '@/src/data/mockData';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { hasSession } from '@/src/lib/api';
import { ProfileData, StaffProfileItem, UserRole } from '@/src/types/pos';
import { BrandLogo } from '@/src/components/auth/BrandLogo';
import { StatusBadge } from '@/src/components/ui/Badge';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';
import { Input } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';
import { Alert } from '@/src/components/ui/Alert';
import { ProfileAvatar } from '@/src/components/onboarding/ProfileAvatar';
import { PinDots, PinKeypad } from '@/src/components/onboarding/PinKeypad';
import { isValidEmail, isValidIndonesianPhone } from '@/src/utils/validation';

type ProfileErrors = Partial<Record<keyof ProfileData, string>>;

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'WP'
  );
}

function getRoleBadgeStyle(role: UserRole): string {
  switch (role) {
    case 'Admin (Owner)':
      return 'bg-[#2563EB] text-white border border-[#2563EB]';
    case 'Karyawan':
    default:
      return 'bg-[#EFF6FF] text-[#2563EB] border border-[#DBEAFE]';
  }
}

function getAvatarToneStyle(role: UserRole): string {
  switch (role) {
    case 'Admin (Owner)':
      return 'bg-[#1E3A8A] text-white';
    case 'Karyawan':
    default:
      return 'bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE]';
  }
}

export const ProfileSetupPage: React.FC = () => {
  const {
    authSession,
    selectedOutlet,
    profile,
    staffProfiles,
    updateProfile,
    addStaffProfile,
    markOnboardingComplete,
    navigate,
    resetAllDemoState,
    verifyPinCode,
    pinConfigured,
    canManageAdminFeatures,
  } = usePosFlow();

  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  // Quick-PIN Authentication Modal state (kept strictly in transient memory)
  const [pinTarget, setPinTarget] = useState<StaffProfileItem | null>(null);
  const [quickPin, setQuickPin] = useState('');
  const [pinStatus, setPinStatus] = useState<'idle' | 'verifying' | 'success' | 'error'>('idle');
  const [pinErrorMessage, setPinErrorMessage] = useState<string | null>(null);

  // Add New Profile Modal state
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newForm, setNewForm] = useState<ProfileData>({
    fullName: '',
    username: '',
    email: '',
    phone: '',
    role: 'Karyawan',
    bio: '',
    avatarUrl: null,
  });
  const [newErrors, setNewErrors] = useState<ProfileErrors>({});
  const [createGeneralError, setCreateGeneralError] = useState<string | null>(null);

  // Sync primary logged-in user (e.g., admin or newly registered user) into the first card
  const displayedProfiles = useMemo<StaffProfileItem[]>(() => {
    const hasCustomLogin = Boolean(authSession.identifier.trim());
    if (!hasCustomLogin) return staffProfiles;

    const currentUserCard: StaffProfileItem = {
      id: 'staff-session-active',
      fullName: profile.fullName || authSession.fullName,
      username: profile.username,
      email: profile.email || authSession.email,
      phone: profile.phone || authSession.phone,
      role: profile.role,
      bio: profile.bio,
      avatarUrl: profile.avatarUrl ?? ASSET_IMAGES.avatarPresetOwner,
      initials: getInitials(profile.fullName || authSession.fullName),
      pinConfigured: hasSession() ? pinConfigured : true,
    };

    const rest = staffProfiles.filter(
      (item) =>
        item.id !== 'staff-owner-1' &&
        item.username.toLowerCase() !== currentUserCard.username.toLowerCase()
    );
    return [currentUserCard, ...rest];
  }, [authSession, profile, staffProfiles]);

  const activeOutlet = selectedOutlet;

  const outletStatusMeta = useMemo(() => {
    if (!activeOutlet || activeOutlet.status === 'active') {
      return { tone: 'success' as const, label: 'Buka · Aktif' };
    }
    if (activeOutlet.status === 'pending') {
      return { tone: 'warning' as const, label: 'Perlu Setup' };
    }
    return { tone: 'neutral' as const, label: 'Tutup · Nonaktif' };
  }, [activeOutlet]);

  // Quick-PIN modal triggers
  const openQuickPinModal = (staff: StaffProfileItem) => {
    updateProfile({
      fullName: staff.fullName,
      username: staff.username,
      email: staff.email,
      phone: staff.phone,
      role: staff.role,
      bio: staff.bio,
      avatarUrl: staff.avatarUrl,
    });
    if (!staff.pinConfigured) {
      if (canManageAdminFeatures) {
        navigate('onboarding/pin-setup');
        return;
      }
      setPinTarget(staff);
      setQuickPin('');
      setPinStatus('error');
      setPinErrorMessage('PIN kasir belum diatur oleh Admin/Owner. Hubungi Admin untuk mengatur PIN.');
      return;
    }
    setPinTarget(staff);
    setQuickPin('');
    setPinStatus('idle');
    setPinErrorMessage(null);
  };

  const closeQuickPinModal = useCallback(() => {
    setPinTarget(null);
    setQuickPin('');
    setPinStatus('idle');
    setPinErrorMessage(null);
  }, []);

  const handleQuickDigit = useCallback(
    (digit: string) => {
      if (pinStatus !== 'idle') return;
      setPinErrorMessage(null);
      setQuickPin((prev) => (prev.length < 6 ? prev + digit : prev));
    },
    [pinStatus]
  );

  const handleQuickBackspace = useCallback(() => {
    if (pinStatus !== 'idle') return;
    setPinErrorMessage(null);
    setQuickPin((prev) => prev.slice(0, -1));
  }, [pinStatus]);

  const handleQuickClear = useCallback(() => {
    if (pinStatus !== 'idle') return;
    setPinErrorMessage(null);
    setQuickPin('');
  }, [pinStatus]);

  useEffect(() => {
    if (!pinTarget || quickPin.length !== 6) return;

    let isMounted = true;
    setPinStatus('verifying');
    setPinErrorMessage(null);

    // Timeout pengaman maksimal 8 detik — jika server tidak merespons sama sekali
    // (bukan 422, melainkan koneksi putus), tampilkan error agar pengguna bisa coba lagi
    const safetyTimeout = window.setTimeout(() => {
      if (!isMounted) return;
      console.warn('Verifikasi PIN server timeout.');
      setPinStatus('error');
      setPinErrorMessage('Server tidak merespons. Periksa koneksi dan coba lagi.');
      window.setTimeout(() => {
        if (!isMounted) return;
        setQuickPin('');
        setPinStatus('idle');
      }, 2000);
    }, 8000);

    void verifyPinCode(quickPin)
      .then((isValid) => {
        if (!isMounted) return;
        window.clearTimeout(safetyTimeout);

        if (isValid) {
          setPinStatus('success');
          markOnboardingComplete();
          window.setTimeout(() => {
            if (!isMounted) return;
            setQuickPin('');
            setPinTarget(null);
            setPinStatus('idle');
            navigate('dashboard');
          }, 600);
        } else {
          setPinStatus('error');
          setPinErrorMessage('PIN salah. Silakan coba lagi atau atur ulang PIN.');
          window.setTimeout(() => {
            if (!isMounted) return;
            setQuickPin('');
            setPinStatus('idle');
          }, 1500);
        }
      })
      .catch(() => {
        if (!isMounted) return;
        window.clearTimeout(safetyTimeout);
        // Error jaringan atau server — tampilkan pesan, jangan bypass keamanan
        setPinStatus('error');
        setPinErrorMessage('Gagal terhubung ke server. Periksa koneksi dan coba lagi.');
        window.setTimeout(() => {
          if (!isMounted) return;
          setQuickPin('');
          setPinStatus('idle');
        }, 2000);
      });

    return () => {
      isMounted = false;
      window.clearTimeout(safetyTimeout);
    };
  }, [pinTarget, quickPin, markOnboardingComplete, navigate, verifyPinCode]);

  // Add New Profile Modal handlers
  const updateNewField = <K extends keyof ProfileData>(
    key: K,
    value: ProfileData[K]
  ) => {
    setNewForm((prev) => ({ ...prev, [key]: value }));
    if (newErrors[key]) {
      setNewErrors((prev) => ({ ...prev, [key]: undefined }));
    }
  };

  const validateNewProfile = (): boolean => {
    const next: ProfileErrors = {};
    if (!newForm.fullName.trim() || newForm.fullName.trim().length < 3) {
      next.fullName = 'Nama lengkap minimal 3 karakter.';
    }
    if (!newForm.username.trim()) {
      next.username = 'Username wajib diisi.';
    } else if (!/^[a-zA-Z0-9._]{3,24}$/.test(newForm.username.trim())) {
      next.username = 'Username 3–24 karakter (huruf, angka, titik, garis bawah).';
    }
    if (!newForm.email.trim() || !isValidEmail(newForm.email)) {
      next.email = 'Masukkan format email yang valid.';
    }
    if (!newForm.phone.trim() || !isValidIndonesianPhone(newForm.phone)) {
      next.phone = 'Masukkan nomor telepon Indonesia yang valid.';
    }
    if (!newForm.role) {
      next.role = 'Pilih jabatan atau peran di outlet.';
    }
    setNewErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleCreateProfileSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setCreateGeneralError(null);
    if (!validateNewProfile()) {
      setCreateGeneralError('Periksa kembali informasi profil yang belum valid.');
      return;
    }

    addStaffProfile({
      ...newForm,
      fullName: newForm.fullName.trim(),
      username: newForm.username.trim().toLowerCase(),
      email: newForm.email.trim(),
      phone: newForm.phone.trim(),
      bio: newForm.bio.trim() || `Operator ${newForm.role} pada outlet terpilih.`,
    });

    setCreateModalOpen(false);
    setNewForm({
      fullName: '',
      username: '',
      email: '',
      phone: '',
      role: 'Karyawan',
      bio: '',
      avatarUrl: null,
    });
    setNewErrors({});
    navigate('onboarding/pin-setup');
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      {/* Top Fixed Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandLogo size="sm" tone="dark" />
            <span className="hidden md:inline text-xs text-[#64748B] border-l border-[#E2E8F0] pl-3">
              Sistem Manajemen Kasir &amp; Outlet
            </span>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-4 shrink-0">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
              onClick={() => navigate('onboarding/select-outlet')}
            >
              Ganti Cabang
            </Button>

            <div className="hidden sm:flex items-center gap-2.5 pl-2 border-l border-[#E2E8F0]">
              <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white flex items-center justify-center shrink-0">
                <User className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-[#0F172A] truncate max-w-[160px]">
                  {profile.fullName}
                </p>
                <p className="text-[11px] text-[#64748B]">{profile.role}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setLogoutModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FEF2F2] hover:bg-[#FEE2E2] border border-[#FECACA] text-[#DC2626] text-xs font-semibold transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626]"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full">
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
          {/* Context / Store Header Bar */}
          <section className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5">
            <div className="flex items-start sm:items-center gap-3.5 min-w-0">
              <button
                type="button"
                onClick={() => navigate('onboarding/select-outlet')}
                aria-label="Kembali ke pemilihan outlet"
                className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#DBEAFE] text-[#0F172A] hover:text-[#2563EB] transition-colors shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]"
              >
                <ArrowLeft className="w-5 h-5" aria-hidden="true" />
              </button>

              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base sm:text-lg font-bold text-[#1E3A8A] truncate">
                    {activeOutlet?.name ?? 'Warung Kopi Nusantara — Sudirman'}
                  </span>
                  <StatusBadge
                    tone={outletStatusMeta.tone}
                    label={outletStatusMeta.label}
                  />
                </div>

                <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#64748B]">
                  <span className="font-mono-tabular font-semibold text-[#2563EB]">
                    ID Toko: {activeOutlet?.code ?? 'WRG-JKT-001'}
                  </span>
                  <span aria-hidden="true">•</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#2563EB] shrink-0" aria-hidden="true" />
                    <span>
                      {activeOutlet
                        ? `${activeOutlet.address}, ${activeOutlet.city}`
                        : 'Jl. Jend. Sudirman Kav. 52-53, Jakarta Selatan'}
                    </span>
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<Store className="w-4 h-4" />}
                onClick={() => navigate('onboarding/select-outlet')}
              >
                Ganti Cabang
              </Button>
            </div>
          </section>

          {/* Editorial Title & Persona Greeting */}
          <section className="text-center max-w-2xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A] text-xs font-semibold">
              <LockKeyhole className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>Autentikasi Cepat Multi-Pengguna</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-[#0F172A] tracking-tight [text-wrap:balance]">
              Siapa yang sedang bertugas?
            </h1>

            <p className="text-sm sm:text-base text-[#64748B] leading-relaxed">
              Pilih profil akun Anda untuk masuk ke sistem kasir, inventaris, dan
              dashboard operasional toko.
            </p>
          </section>

          {/* User Profile Grid (Bento Cards) */}
          <section
            aria-label="Daftar Profil Operator Outlet"
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5"
          >
            {displayedProfiles.map((staff) => {
              const isSelected =
                staff.username.toLowerCase() === profile.username.toLowerCase();
              const showPhoto = Boolean(staff.avatarUrl) && !failedImages[staff.id];

              return (
                <button
                  key={staff.id}
                  type="button"
                  onClick={() => openQuickPinModal(staff)}
                  className={`group relative flex flex-col items-center justify-center p-7 rounded-2xl bg-white border transition-all duration-200 text-center cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] hover:-translate-y-1 hover:shadow-md ${
                    isSelected
                      ? 'border-[#2563EB] ring-1 ring-[#2563EB] bg-[#EFF6FF]/35 shadow-sm'
                      : 'border-[#E2E8F0] hover:border-[#2563EB]'
                  }`}
                >
                  {isSelected && (
                    <span className="absolute top-3.5 right-3.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EFF6FF] border border-[#DBEAFE] text-[11px] font-semibold text-[#2563EB]">
                      <UserCheck className="w-3 h-3" aria-hidden="true" />
                      <span>Aktif</span>
                    </span>
                  )}

                  <div className="relative w-20 h-20 mb-4 rounded-full overflow-hidden shadow-sm border-2 border-[#DBEAFE] group-hover:scale-105 transition-transform duration-200">
                    {showPhoto ? (
                      <img
                        src={staff.avatarUrl!}
                        alt={`Foto ${staff.fullName}`}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [staff.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className={`w-full h-full flex items-center justify-center font-display text-xl font-bold ${getAvatarToneStyle(
                          staff.role
                        )}`}
                      >
                        {staff.initials}
                      </div>
                    )}
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#0F172A] group-hover:text-[#2563EB] transition-colors mb-1.5 line-clamp-1">
                    {staff.fullName}
                  </h3>

                  <span
                    className={`px-3 py-1 rounded-lg text-xs font-semibold tracking-wide ${getRoleBadgeStyle(
                      staff.role
                    )}`}
                  >
                    {staff.role}
                  </span>

                  <span className="mt-3 text-xs font-medium text-[#64748B] group-hover:text-[#2563EB] transition-colors">
                    Klik untuk masuk dengan PIN
                  </span>
                </button>
              );
            })}
          </section>

          {/* Security Information & Alternative Actions */}
          <section className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 p-5 sm:p-6 rounded-2xl bg-white border border-[#E2E8F0]">
            <div className="flex items-start sm:items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] flex items-center justify-center text-[#2563EB] shrink-0">
                <BadgeCheck className="w-6 h-6" aria-hidden="true" />
              </div>
              <div className="space-y-0.5">
                <p className="font-display text-sm sm:text-base font-bold text-[#0F172A]">
                  Keamanan Multi-Sesi WARUNG POS
                </p>
                <p className="text-xs sm:text-sm text-[#64748B]">
                  Setiap transaksi tercatat otomatis sesuai ID pengguna untuk
                  akurasi laporan kas &amp; pembagian insentif outlet.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {canManageAdminFeatures && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  leftIcon={<UserPlus className="w-4 h-4" />}
                  onClick={() => setCreateModalOpen(true)}
                >
                  Tambah Profil Baru
                </Button>
              )}

              <Button
                type="button"
                variant="secondary"
                size="sm"
                leftIcon={<LogOut className="w-4 h-4" />}
                onClick={() => setLogoutModalOpen(true)}
              >
                Login Akun Lain
              </Button>
            </div>
          </section>

          {/* Linear Onboarding Action Strip */}
          <div className="flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3 pt-1">
            <Button
              type="button"
              variant="outline"
              size="md"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigate('onboarding/select-outlet')}
            >
              Kembali ke Outlet
            </Button>

            {canManageAdminFeatures && (
              <Button
                type="button"
                variant="primary"
                size="lg"
                leftIcon={<KeyRound className="w-4 h-4" />}
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={() => navigate('onboarding/pin-setup')}
              >
                Atur PIN Keamanan
              </Button>
            )}
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full bg-white border-t border-[#E2E8F0] py-5 mt-4">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <div className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>WARUNG POS · Platform Kasir &amp; Manajemen Outlet Modern</span>
          </div>
          <span>© 2026 WARUNG POS. Simulasi Frontend.</span>
        </div>
      </footer>

      {/* Interactive Quick-PIN Modal Overlay */}
      <Modal
        open={pinTarget !== null}
        onClose={closeQuickPinModal}
        title={pinTarget ? pinTarget.fullName : 'Verifikasi PIN Kasir'}
        description={
          pinTarget
            ? `Peran: ${pinTarget.role} · ${activeOutlet?.name ?? 'Outlet Aktif'}`
            : undefined
        }
        size="sm"
      >
        {pinTarget && (
          <div className="flex flex-col items-center text-center space-y-5">
            {/* Avatar Badge */}
            <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-[#DBEAFE] shadow-xs flex items-center justify-center bg-[#2563EB] text-white font-display text-xl font-bold">
              {pinTarget.avatarUrl && !failedImages[pinTarget.id] ? (
                <img
                  src={pinTarget.avatarUrl}
                  alt={pinTarget.fullName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                pinTarget.initials
              )}
            </div>

            <p className="text-xs sm:text-sm text-[#64748B] max-w-xs leading-relaxed">
              Masukkan 6 digit PIN profil untuk autentikasi cepat kasir.
            </p>

            {/* 6-Digit PIN Dots */}
            <PinDots
              length={quickPin.length}
              maxLength={6}
              label="PIN Profil"
            />

            {/* Numeric Keypad */}
            <PinKeypad
              onDigit={handleQuickDigit}
              onBackspace={handleQuickBackspace}
              onClear={handleQuickClear}
              disabled={pinStatus !== 'idle'}
            />

            {/* Status / Helper Feedback */}
            <div className="min-h-[20px] text-xs font-medium">
              {pinStatus === 'verifying' ? (
                <span className="text-[#2563EB] font-semibold">
                  Memverifikasi PIN kasir ke server...
                </span>
              ) : pinStatus === 'success' ? (
                <span className="text-[#16A34A] font-bold">
                  PIN Terverifikasi! Mengalihkan ke Dashboard...
                </span>
              ) : pinStatus === 'error' ? (
                <span className="text-[#DC2626] font-semibold">
                  {pinErrorMessage ?? 'PIN tidak sesuai.'}
                </span>
              ) : (
                <span className="text-[#64748B]">
                  Masukkan 6 digit PIN kasir yang telah Anda buat.
                </span>
              )}
            </div>

            {/* Setup / Reset PIN Link */}
            <div className="w-full pt-3 border-t border-[#E2E8F0] flex flex-col sm:flex-row items-center justify-between gap-2">
              {canManageAdminFeatures ? (
                <button
                  type="button"
                  onClick={() => {
                    closeQuickPinModal();
                    navigate('onboarding/pin-setup');
                  }}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] hover:underline cursor-pointer"
                >
                  Lupa atau ingin ubah PIN profil ini?
                </button>
              ) : (
                <span className="text-xs text-[#64748B]">
                  Hubungi Admin/Owner jika lupa PIN.
                </span>
              )}

              <button
                type="button"
                onClick={closeQuickPinModal}
                className="text-xs font-medium text-[#64748B] hover:text-[#0F172A] cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Add New Staff Profile Modal */}
      <Modal
        open={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        title="Tambah Profil Operator Baru"
        description="Daftarkan akun kasir, supervisor, atau manajer baru untuk cabang ini."
        size="lg"
      >
        <form onSubmit={handleCreateProfileSubmit} noValidate className="space-y-5">
          {createGeneralError && (
            <Alert variant="danger" title="Profil Belum Dapat Ditambahkan">
              {createGeneralError}
            </Alert>
          )}

          <ProfileAvatar
            avatarUrl={newForm.avatarUrl}
            fullName={newForm.fullName || 'Operator Baru'}
            onChangeAvatar={(url) => updateNewField('avatarUrl', url)}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Nama Lengkap"
              placeholder="contoh: Ahmad Fauzi"
              value={newForm.fullName}
              onChange={(e) => updateNewField('fullName', e.target.value)}
              leftIcon={<User className="w-4 h-4" />}
              error={newErrors.fullName}
              required
            />

            <Input
              label="Username"
              placeholder="contoh: ahmadfauzi"
              value={newForm.username}
              onChange={(e) =>
                updateNewField(
                  'username',
                  e.target.value.toLowerCase().replace(/\s+/g, '')
                )
              }
              leftIcon={<AtSign className="w-4 h-4" />}
              error={newErrors.username}
              required
            />

            <Input
              label="Email"
              type="email"
              placeholder="ahmad@warungpos.id"
              value={newForm.email}
              onChange={(e) => updateNewField('email', e.target.value)}
              leftIcon={<Mail className="w-4 h-4" />}
              error={newErrors.email}
              required
            />

            <Input
              label="Nomor Telepon"
              type="tel"
              placeholder="081234567890"
              value={newForm.phone}
              onChange={(e) => updateNewField('phone', e.target.value)}
              leftIcon={<Phone className="w-4 h-4" />}
              error={newErrors.phone}
              required
            />
          </div>

          <Select
            label="Jabatan / Role di Outlet"
            value={newForm.role}
            onChange={(e) => updateNewField('role', e.target.value as UserRole)}
            options={ROLE_OPTIONS.map((r) => ({ value: r.value, label: r.label }))}
            error={newErrors.role}
            required
          />

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="new-profile-bio"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Catatan Shift
              </label>
              <span className="text-xs text-[#64748B]">Opsional</span>
            </div>
            <textarea
              id="new-profile-bio"
              rows={2}
              placeholder="contoh: Kasir shift sore dan penutupan laci."
              value={newForm.bio}
              onChange={(e) => updateNewField('bio', e.target.value)}
              className="w-full rounded-xl bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] border border-[#E2E8F0] hover:border-[#CBD5E1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/25 focus-visible:border-[#2563EB] px-3.5 py-2.5"
            />
          </div>

          <div className="pt-3 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setCreateModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Simpan &amp; Lanjut Atur PIN
            </Button>
          </div>
        </form>
      </Modal>

      {/* Logout / Switch Account Confirmation Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Keluar atau Ganti Akun?"
        description="Anda akan kembali ke halaman Login dan sesi onboarding sementara akan direset."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setLogoutModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="sm"
              onClick={() => {
                setLogoutModalOpen(false);
                resetAllDemoState();
              }}
            >
              Ya, Kembali ke Login
            </Button>
          </>
        }
      >
        <p className="text-sm text-[#64748B]">
          Sesi aktif atas nama{' '}
          <span className="font-semibold text-[#0F172A]">{profile.fullName}</span>{' '}
          akan diakhiri dengan aman.
        </p>
      </Modal>
    </div>
  );
};

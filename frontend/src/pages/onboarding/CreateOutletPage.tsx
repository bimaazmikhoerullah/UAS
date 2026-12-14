import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, Save } from 'lucide-react';
import { INDONESIA_PROVINCES } from '@/src/data/mockData';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { ApiError } from '@/src/lib/api';
import { CreateOutletPayload } from '@/src/types/pos';
import { OnboardingLayout } from '@/src/components/onboarding/OnboardingLayout';
import { Input } from '@/src/components/ui/Input';
import { Select } from '@/src/components/ui/Select';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { isValidEmail, isValidIndonesianPhone } from '@/src/utils/validation';

type FormErrors = Partial<Record<keyof CreateOutletPayload, string>>;

export const CreateOutletPage: React.FC = () => {
  const { createOutlet, navigate } = usePosFlow();

  const [form, setForm] = useState<CreateOutletPayload>({
    name: '',
    code: '',
    phone: '',
    email: '',
    address: '',
    province: '',
    city: '',
    district: '',
    postalCode: '',
    description: '',
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [generalError, setGeneralError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [createdSuccessName, setCreatedSuccessName] = useState<string | null>(null);

  const updateField = <K extends keyof CreateOutletPayload>(
    field: K,
    value: CreateOutletPayload[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleGenerateCode = () => {
    const prefix = form.name
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '')
      .slice(0, 3) || 'WRG';
    const suffix = String(Math.floor(100 + Math.random() * 900));
    updateField('code', `${prefix}-OUT-${suffix}`);
  };

  const validate = (): boolean => {
    const next: FormErrors = {};

    if (!form.name.trim()) next.name = 'Nama outlet wajib diisi.';
    if (!form.code.trim()) {
      next.code = 'Kode outlet wajib diisi.';
    } else if (!/^[A-Za-z0-9\-_]{3,20}$/.test(form.code.trim())) {
      next.code = 'Kode outlet harus 3–20 karakter (huruf, angka, atau tanda hubung).';
    }

    if (!form.phone.trim()) {
      next.phone = 'Nomor telepon outlet wajib diisi.';
    } else if (!isValidIndonesianPhone(form.phone)) {
      next.phone = 'Format nomor telepon tidak valid.';
    }

    if (!form.email.trim()) {
      next.email = 'Email outlet wajib diisi.';
    } else if (!isValidEmail(form.email)) {
      next.email = 'Format email outlet tidak valid.';
    }

    if (!form.address.trim()) next.address = 'Alamat lengkap outlet wajib diisi.';
    if (!form.province) next.province = 'Pilih provinsi outlet.';
    if (!form.city.trim()) next.city = 'Kota/Kabupaten wajib diisi.';
    if (!form.district.trim()) next.district = 'Kecamatan wajib diisi.';

    if (!form.postalCode.trim()) {
      next.postalCode = 'Kode pos wajib diisi.';
    } else if (!/^\d{5}$/.test(form.postalCode.trim())) {
      next.postalCode = 'Kode pos harus 5 digit angka.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);

    if (!validate()) {
      setGeneralError('Lengkapi seluruh kolom wajib dengan format yang benar.');
      return;
    }

    setSaving(true);
    void (async () => {
      try {
        const created = await createOutlet(form);
        setCreatedSuccessName(created.name);
      } catch (error) {
        setGeneralError(
          error instanceof ApiError
            ? error.message
            : 'Outlet gagal disimpan ke server. Silakan coba lagi.'
        );
      } finally {
        setSaving(false);
      }
    })();
  };

  return (
    <OnboardingLayout
      currentStep={1}
      stepSubtitle="Sub-langkah: Tambah Outlet"
      title="Create New Outlet"
      description="Tambahkan outlet baru sebagai workspace baru di server untuk melanjutkan proses onboarding."
      maxWidth="xl"
    >
      {createdSuccessName ? (
        <div className="space-y-6 py-4">
          <div className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-6 flex items-start gap-4">
            <CheckCircle2 className="w-6 h-6 text-[#16A34A] shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="font-display text-lg font-bold text-[#14532D]">
                Outlet Berhasil Ditambahkan
              </h2>
              <p className="text-sm text-[#166534]">
                Outlet <span className="font-semibold">{createdSuccessName}</span> telah
                disimpan di server sebagai workspace baru dan otomatis dipilih.
              </p>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => navigate('onboarding/select-outlet')}
            >
              Kembali ke Daftar Outlet
            </Button>
            <Button
              type="button"
              variant="primary"
              size="lg"
              onClick={() => navigate('onboarding/profile-setup')}
            >
              Lanjut ke Profile Setup
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {generalError && (
            <Alert variant="danger" title="Formulir Belum Lengkap">
              {generalError}
            </Alert>
          )}

          <Alert variant="info">
            <span className="text-xs">
              Outlet baru akan disimpan sebagai workspace baru di server dan
              langsung dipilih. Detail kontak dan alamat outlet tersimpan di
              profil workspace.
            </span>
          </Alert>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input
              label="Nama Outlet"
              placeholder="contoh: Warung Kopi Menteng"
              value={form.name}
              onChange={(e) => updateField('name', e.target.value)}
              error={errors.name}
              required
            />

            <Input
              label="Kode Outlet"
              placeholder="contoh: WRG-JKT-005"
              value={form.code}
              onChange={(e) => updateField('code', e.target.value.toUpperCase())}
              error={errors.code}
              rightAdornment={
                <button
                  type="button"
                  onClick={handleGenerateCode}
                  className="text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] px-2 py-1 rounded-md hover:bg-[#EFF6FF] cursor-pointer"
                >
                  Auto
                </button>
              }
              required
            />

            <Input
              label="Nomor Telepon Outlet"
              type="tel"
              placeholder="021-5550199 atau 08123456789"
              value={form.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              error={errors.phone}
              required
            />

            <Input
              label="Email Outlet"
              type="email"
              placeholder="outlet@warung.id"
              value={form.email}
              onChange={(e) => updateField('email', e.target.value)}
              error={errors.email}
              required
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="outlet-address"
              className="block text-sm font-medium text-[#0F172A]"
            >
              Alamat Lengkap <span className="text-[#DC2626]">*</span>
            </label>
            <textarea
              id="outlet-address"
              rows={2}
              placeholder="Jalan, nomor bangunan, patokan lokasi..."
              value={form.address}
              onChange={(e) => updateField('address', e.target.value)}
              aria-invalid={Boolean(errors.address)}
              className={`w-full rounded-xl bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] border px-3.5 py-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/25 ${
                errors.address
                  ? 'border-[#DC2626]'
                  : 'border-[#E2E8F0] hover:border-[#CBD5E1] focus-visible:border-[#2563EB]'
              }`}
            />
            {errors.address && (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {errors.address}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Provinsi"
              placeholder="Pilih provinsi..."
              value={form.province}
              onChange={(e) => updateField('province', e.target.value)}
              options={INDONESIA_PROVINCES.map((p) => ({ value: p, label: p }))}
              error={errors.province}
              required
            />

            <Input
              label="Kota / Kabupaten"
              placeholder="contoh: Jakarta Pusat"
              value={form.city}
              onChange={(e) => updateField('city', e.target.value)}
              error={errors.city}
              required
            />

            <Input
              label="Kecamatan"
              placeholder="contoh: Menteng"
              value={form.district}
              onChange={(e) => updateField('district', e.target.value)}
              error={errors.district}
              required
            />

            <Input
              label="Kode Pos"
              inputMode="numeric"
              maxLength={5}
              placeholder="10310"
              value={form.postalCode}
              onChange={(e) =>
                updateField('postalCode', e.target.value.replace(/\D/g, '').slice(0, 5))
              }
              error={errors.postalCode}
              required
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="outlet-desc"
                className="block text-sm font-medium text-[#0F172A]"
              >
                Deskripsi Outlet
              </label>
              <span className="text-xs text-[#64748B]">Opsional</span>
            </div>
            <textarea
              id="outlet-desc"
              rows={2}
              placeholder="Catatan singkat jam operasional atau jenis layanan outlet..."
              value={form.description}
              onChange={(e) => updateField('description', e.target.value)}
              className="w-full rounded-xl bg-white text-sm text-[#0F172A] placeholder:text-[#94A3B8] border border-[#E2E8F0] hover:border-[#CBD5E1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB]/25 focus-visible:border-[#2563EB] px-3.5 py-2.5"
            />
          </div>

          <div className="pt-4 border-t border-[#E2E8F0] flex flex-col-reverse sm:flex-row sm:items-center justify-between gap-3">
            <Button
              type="button"
              variant="outline"
              size="md"
              leftIcon={<ArrowLeft className="w-4 h-4" />}
              onClick={() => navigate('onboarding/select-outlet')}
            >
              Batal &amp; Kembali
            </Button>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              loading={saving}
              leftIcon={<Save className="w-4 h-4" />}
            >
              {saving ? 'Menambahkan...' : 'Simpan Outlet'}
            </Button>
          </div>
        </form>
      )}
    </OnboardingLayout>
  );
};

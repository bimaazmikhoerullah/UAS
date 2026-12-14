import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { ShiftPeriodId, ShiftRuleSettings } from '@/src/types/pos';
import { Modal } from '@/src/components/ui/Modal';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';

export interface AddShiftModalProps {
  open: boolean;
  onClose: () => void;
  defaultPeriod?: ShiftPeriodId;
  outletName: string;
  onSave: (payload: {
    staffName: string;
    roleTitle: string;
    phone: string;
    shiftPeriod: ShiftPeriodId;
  }) => void;
}

export const AddShiftModal: React.FC<AddShiftModalProps> = ({
  open,
  onClose,
  defaultPeriod = 'siang',
  outletName,
  onSave,
}) => {
  const [staffName, setStaffName] = useState('');
  const [roleTitle, setRoleTitle] = useState('Kasir & Pramuniaga');
  const [phone, setPhone] = useState('');
  const [shiftPeriod, setShiftPeriod] = useState<ShiftPeriodId>(defaultPeriod);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setStaffName('');
    setRoleTitle('Kasir & Pramuniaga');
    setPhone('');
    setShiftPeriod(defaultPeriod);
    setErrorMsg(null);
  }, [open, defaultPeriod]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (staffName.trim().length < 2) {
      setErrorMsg('Nama karyawan wajib diisi minimal 2 karakter.');
      return;
    }
    if (phone.trim().length < 8) {
      setErrorMsg('Nomor WhatsApp karyawan wajib diisi untuk notifikasi shift.');
      return;
    }

    onSave({
      staffName: staffName.trim(),
      roleTitle: roleTitle.trim() || 'Kasir & Pramuniaga',
      phone: phone.trim(),
      shiftPeriod,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Tambah Jadwal Shift Karyawan"
      description={`Tetapkan giliran kerja staf baru pada cabang ${outletName}.`}
      size="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && <Alert variant="danger">{errorMsg}</Alert>}

        <div className="space-y-1.5">
          <label
            htmlFor="shift-staff-name"
            className="text-xs font-bold text-[#0F172A]"
          >
            Nama Lengkap Karyawan *
          </label>
          <input
            id="shift-staff-name"
            type="text"
            value={staffName}
            onChange={(e) => setStaffName(e.target.value)}
            placeholder="Contoh: Dewi Lestari"
            className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#2563EB] text-sm text-[#0F172A] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label
              htmlFor="shift-staff-role"
              className="text-xs font-bold text-[#0F172A]"
            >
              Posisi / Tugas Warung
            </label>
            <input
              id="shift-staff-role"
              type="text"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="Kasir Utama / Gudang / Kurir"
              className="w-full h-11 px-3.5 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#2563EB] text-sm text-[#0F172A] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="shift-staff-phone"
              className="text-xs font-bold text-[#0F172A]"
            >
              Nomor WhatsApp *
            </label>
            <div className="relative">
              <Phone
                className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="shift-staff-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0812-3456-7890"
                className="w-full h-11 pl-9 pr-3.5 rounded-xl bg-white border border-[#E2E8F0] focus:border-[#2563EB] text-sm text-[#0F172A] font-mono-tabular focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold text-[#0F172A] block">
            Pilih Giliran Jam Kerja
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                { id: 'pagi', label: 'Shift Pagi', hours: '06:00 - 14:00 WIB' },
                { id: 'siang', label: 'Shift Siang', hours: '14:00 - 22:00 WIB' },
                { id: 'malam', label: 'Shift Malam', hours: '22:00 - 06:00 WIB' },
                { id: 'off', label: 'Libur / Day Off', hours: 'Bebas Tugas' },
              ] as const
            ).map((opt) => {
              const active = shiftPeriod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setShiftPeriod(opt.id)}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                    active
                      ? 'bg-[#EFF6FF] border-[#2563EB] ring-1 ring-[#2563EB]'
                      : 'bg-white border-[#E2E8F0] hover:border-[#93C5FD]'
                  }`}
                >
                  <p className="text-xs font-bold text-[#0F172A]">{opt.label}</p>
                  <p className="text-[11px] font-mono-tabular text-[#64748B] mt-0.5">
                    {opt.hours}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
          <Button type="button" variant="outline" size="md" onClick={onClose}>
            Batal
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="md"
            leftIcon={<UserPlus className="w-4 h-4" />}
          >
            Simpan Jadwal Staf
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export interface ShiftRulesModalProps {
  open: boolean;
  onClose: () => void;
  rules: ShiftRuleSettings;
  onSaveRules: (next: ShiftRuleSettings) => void;
  onApplyPreset: (preset: '2shift' | '3shift') => void;
}

export const ShiftRulesModal: React.FC<ShiftRulesModalProps> = ({
  open,
  onClose,
  rules,
  onSaveRules,
  onApplyPreset,
}) => {
  const [lateTolerance, setLateTolerance] = useState(rules.lateToleranceMinutes);
  const [earlyCheckIn, setEarlyCheckIn] = useState(rules.earlyCheckInMinutes);
  const [gpsRadius, setGpsRadius] = useState(rules.gpsRadiusMeters);
  const [requireSwapH1, setRequireSwapH1] = useState(rules.requireSwapH1);

  useEffect(() => {
    if (!open) return;
    setLateTolerance(rules.lateToleranceMinutes);
    setEarlyCheckIn(rules.earlyCheckInMinutes);
    setGpsRadius(rules.gpsRadiusMeters);
    setRequireSwapH1(rules.requireSwapH1);
  }, [open, rules]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveRules({
      lateToleranceMinutes: lateTolerance,
      earlyCheckInMinutes: earlyCheckIn,
      gpsRadiusMeters: gpsRadius,
      requireSwapH1,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Aturan Shift, Preset & Toleransi Presensi"
      description="Terapkan template giliran kerja standar warung atau atur kebijakan absensi."
      size="lg"
    >
      <div className="space-y-5">
        {/* Preset Templates */}
        <div className="space-y-2.5">
          <h4 className="text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>Template Shift Standar Warung Siap Pakai</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                onApplyPreset('2shift');
                onClose();
              }}
              className="p-3.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#2563EB] text-left transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F172A]">
                  Preset 2 Shift Operasional
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#DBEAFE] text-[#1E3A8A] text-[10px] font-bold">
                  06:00 - 22:00
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] mt-1">
                Shift Pagi (06:00-14:00) &amp; Shift Siang (14:00-22:00) untuk warung
                reguler.
              </p>
            </button>

            <button
              type="button"
              onClick={() => {
                onApplyPreset('3shift');
                onClose();
              }}
              className="p-3.5 rounded-xl bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#2563EB] text-left transition-all cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F172A]">
                  Preset 3 Shift (24 Jam)
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#2563EB] text-white text-[10px] font-bold">
                  Lengkap 7 Staf
                </span>
              </div>
              <p className="text-[11px] text-[#64748B] mt-1">
                Pagi, Siang, dan Shift Malam (22:00-06:00) untuk warung buka 24 jam.
              </p>
            </button>
          </div>
        </div>

        {/* Tolerance Settings Form */}
        <form onSubmit={handleSave} className="space-y-4 pt-3 border-t border-[#E2E8F0]">
          <h4 className="text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>Parameter Toleransi &amp; Verifikasi Presensi</span>
          </h4>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <label
                htmlFor="rule-late"
                className="text-[11px] font-semibold text-[#64748B]"
              >
                Toleransi Terlambat (Menit)
              </label>
              <input
                id="rule-late"
                type="number"
                min={0}
                max={60}
                value={lateTolerance}
                onChange={(e) => setLateTolerance(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-sm font-bold font-mono-tabular text-[#0F172A]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="rule-early"
                className="text-[11px] font-semibold text-[#64748B]"
              >
                Buka Absen Awal (Menit)
              </label>
              <input
                id="rule-early"
                type="number"
                min={5}
                max={60}
                value={earlyCheckIn}
                onChange={(e) => setEarlyCheckIn(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-sm font-bold font-mono-tabular text-[#0F172A]"
              />
            </div>

            <div className="space-y-1">
              <label
                htmlFor="rule-gps"
                className="text-[11px] font-semibold text-[#64748B] inline-flex items-center gap-1"
              >
                <MapPin className="w-3 h-3 text-[#2563EB]" aria-hidden="true" />
                <span>Radius GPS Toko (Meter)</span>
              </label>
              <input
                id="rule-gps"
                type="number"
                min={10}
                max={500}
                value={gpsRadius}
                onChange={(e) => setGpsRadius(Number(e.target.value))}
                className="w-full h-10 px-3 rounded-xl bg-white border border-[#E2E8F0] text-sm font-bold font-mono-tabular text-[#0F172A]"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={requireSwapH1}
              onChange={(e) => setRequireSwapH1(e.target.checked)}
              className="mt-0.5 w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB]"
            />
            <span className="text-xs text-[#0F172A]">
              <strong className="inline-flex items-center gap-1 text-[#1E3A8A]">
                <ShieldCheck className="w-3.5 h-3.5 text-[#2563EB]" />
                Wajib Pengajuan Tukar Shift Minimal H-1 (24 Jam)
              </strong>
              <span className="block text-[11px] text-[#64748B] mt-0.5">
                Pengajuan mendadak di hari yang sama akan ditandai memerlukan
                persetujuan supervisor.
              </span>
            </span>
          </label>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
            <Button type="button" variant="outline" size="md" onClick={onClose}>
              Tutup
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="md"
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              Simpan Aturan Shift
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
};

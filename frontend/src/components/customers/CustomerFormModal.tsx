import React, { useEffect, useState } from 'react';
import {
  Award,
  Cake,
  CheckCircle2,
  Mail,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
} from 'lucide-react';
import { MemberCustomer } from '@/src/types/pos';
import { Modal } from '@/src/components/ui/Modal';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { formatRupiah } from '@/src/utils/validation';

interface CustomerFormModalProps {
  open: boolean;
  onClose: () => void;
  onSave: (payload: Omit<MemberCustomer, 'id'>) => void;
}

export const CustomerFormModal: React.FC<CustomerFormModalProps> = ({
  open,
  onClose,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [gender, setGender] = useState<'Pria' | 'Wanita'>('Wanita');
  const [birthDate, setBirthDate] = useState('');
  const [email, setEmail] = useState('');
  const [isMember, setIsMember] = useState(true);
  const [discountPct, setDiscountPct] = useState<number>(5);
  const [creditLimit, setCreditLimit] = useState<number>(250000);
  const [note, setNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setName('');
    setPhone('');
    setGender('Wanita');
    setBirthDate('');
    setEmail('');
    setIsMember(true);
    setDiscountPct(5);
    setCreditLimit(250000);
    setNote('');
    setErrorMsg(null);
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Mohon isi Nama Lengkap pelanggan terlebih dahulu.');
      return;
    }
    if (!phone.trim()) {
      setErrorMsg('Mohon isi Nomor WhatsApp / HP pelanggan terlebih dahulu.');
      return;
    }

    const rate = isMember ? Math.max(0, Math.min(0.3, discountPct / 100)) : 0;
    const tier: MemberCustomer['tier'] = !isMember
      ? 'Walk-in'
      : discountPct >= 10
      ? 'Gold'
      : 'Silver';

    onSave({
      name: name.trim(),
      phone: phone.trim(),
      email: email.trim() || undefined,
      gender,
      birthDate: birthDate || undefined,
      tier,
      discountRate: rate,
      creditLimit: isMember ? creditLimit : 0,
      note:
        note.trim() ||
        (isMember
          ? `Member ${tier} · Diskon ${discountPct}%`
          : 'Pelanggan Reguler (Non-Member)'),
      points: isMember ? 50 : 0,
      totalSpent: 0,
      transactionCount: 0,
      sinceLabel: 'Pelanggan baru hari ini',
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title="Tambah Pelanggan Baru"
      description="Daftarkan data pelanggan setia warung untuk program loyalitas, diskon member, dan riwayat belanja POS."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {errorMsg && <Alert variant="danger">{errorMsg}</Alert>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <label
              htmlFor="new-cust-name"
              className="text-xs font-semibold text-[#0F172A] flex items-center justify-between"
            >
              <span>
                Nama Lengkap <span className="text-[#DC2626]">*</span>
              </span>
              <span className="text-[11px] font-normal text-[#64748B]">
                Wajib diisi
              </span>
            </label>
            <div className="relative">
              <User
                className="w-4 h-4 text-[#2563EB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="new-cust-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="Contoh: Ibu Haryati / Mas Dimas"
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-cust-phone"
              className="text-xs font-semibold text-[#0F172A] flex items-center justify-between"
            >
              <span>
                No. WhatsApp / HP <span className="text-[#DC2626]">*</span>
              </span>
              <span className="text-[11px] font-medium text-[#2563EB]">
                Kirim struk WA
              </span>
            </label>
            <div className="relative">
              <Phone
                className="w-4 h-4 text-[#2563EB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="new-cust-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setErrorMsg(null);
                }}
                placeholder="0812-xxxx-xxxx"
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-mono-tabular text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="space-y-1.5">
            <span className="text-xs font-semibold text-[#0F172A] block">
              Jenis Kelamin
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(['Pria', 'Wanita'] as const).map((opt) => {
                const active = gender === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setGender(opt)}
                    className={`h-10 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A]'
                        : 'bg-[#F8FAFC] border-[#E2E8F0] text-[#475569] hover:bg-white'
                    }`}
                  >
                    {opt === 'Pria' ? 'Laki-laki' : 'Perempuan'}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="new-cust-dob"
              className="text-xs font-semibold text-[#0F172A] flex items-center justify-between"
            >
              <span>Tanggal Ulang Tahun</span>
              <span className="text-[11px] font-medium text-[#2563EB]">
                Promo Ultah
              </span>
            </label>
            <div className="relative">
              <Cake
                className="w-4 h-4 text-[#2563EB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="new-cust-dob"
                type="date"
                value={birthDate}
                onChange={(e) => setBirthDate(e.target.value)}
                className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="new-cust-email"
            className="text-xs font-semibold text-[#0F172A] flex items-center justify-between"
          >
            <span>Gmail / Alamat Email</span>
            <span className="text-[11px] font-normal text-[#64748B]">
              Opsional untuk info promo &amp; invoice
            </span>
          </label>
          <div className="relative">
            <Mail
              className="w-4 h-4 text-[#2563EB] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              id="new-cust-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@gmail.com"
              className="w-full h-10 pl-9 pr-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        {/* Loyalty Membership Activation Card */}
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                <Award className="w-4 h-4" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-[#0F172A]">
                  Aktifkan Member Loyalitas Warung
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Kumpulkan 1 poin setiap belanja kelipatan Rp 10.000
                </p>
              </div>
            </div>

            <input
              type="checkbox"
              aria-label="Aktifkan Member Loyalitas Warung"
              checked={isMember}
              onChange={(e) => setIsMember(e.target.checked)}
              className="w-5 h-5 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
            />
          </div>

          {isMember && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[#E2E8F0]">
              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-[#64748B] block">
                  Level Diskon Member
                </span>
                <div className="flex items-center gap-1.5">
                  {[2, 5, 10, 15].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setDiscountPct(pct)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-bold font-mono-tabular cursor-pointer border ${
                        discountPct === pct
                          ? 'bg-[#2563EB] border-[#2563EB] text-white'
                          : 'bg-white border-[#E2E8F0] text-[#0F172A] hover:bg-[#EFF6FF]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[11px] font-semibold text-[#64748B] block">
                  Plafon Kasbon / Tempo
                </span>
                <select
                  aria-label="Pilih plafon kasbon"
                  value={creditLimit}
                  onChange={(e) => setCreditLimit(Number(e.target.value))}
                  className="w-full h-9 px-2.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#0F172A]"
                >
                  <option value={0}>Tidak Aktif (Tunai/QRIS)</option>
                  <option value={250000}>Aktif · {formatRupiah(250000)}</option>
                  <option value={500000}>Aktif · {formatRupiah(500000)}</option>
                  <option value={1000000}>Aktif · {formatRupiah(1000000)}</option>
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="new-cust-note"
            className="text-xs font-semibold text-[#0F172A] flex items-center justify-between"
          >
            <span>Catatan Khusus / Alamat Singkat</span>
            <span className="text-[11px] font-normal text-[#64748B]">
              Opsional
            </span>
          </label>
          <textarea
            id="new-cust-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Contoh: Rumah Biru Gang 3, langganan beras & minyak goreng..."
            className="w-full p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none resize-none"
          />
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-[#E2E8F0]">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B]">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            Langsung sinkron ke Mesin Kasir POS
          </span>

          <div className="flex items-center gap-2 justify-end">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              leftIcon={<CheckCircle2 className="w-4 h-4" />}
            >
              Simpan Pelanggan
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
};

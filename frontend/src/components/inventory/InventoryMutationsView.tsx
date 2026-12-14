import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  BadgeCheck,
  Calculator,
  Calendar,
  Download,
  FilterX,
  PlusCircle,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  PosProduct,
  StockMutationRecord,
  StockMutationType,
} from '@/src/types/pos';
import { Button } from '@/src/components/ui/Button';
import { Modal } from '@/src/components/ui/Modal';

interface InventoryMutationsViewProps {
  products: PosProduct[];
  mutations: StockMutationRecord[];
  outletName: string;
  onRecordOpname: (
    productId: string,
    delta: number,
    type: StockMutationType,
    note: string
  ) => void;
  onBack: () => void;
  onExportCsv: () => void;
}

type DateRangeFilter = 'all' | 'today' | 'week';
type TypeFilter = 'all' | StockMutationType;

export const InventoryMutationsView: React.FC<InventoryMutationsViewProps> = ({
  products,
  mutations,
  outletName,
  onRecordOpname,
  onBack,
  onExportCsv,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [dateRange, setDateRange] = useState<DateRangeFilter>('all');
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [operatorFilter, setOperatorFilter] = useState('all');

  const [opnameOpen, setOpnameOpen] = useState(false);
  const [opnameProductId, setOpnameProductId] = useState<string>(
    () => products[0]?.id ?? ''
  );
  const [opnameType, setOpnameType] = useState<StockMutationType>('opname');
  const [opnameDelta, setOpnameDelta] = useState<string>('-1');
  const [opnameNote, setOpnameNote] = useState<string>('Penyesuaian stok opname rak');

  const operators = useMemo(() => {
    const names = new Set<string>();
    mutations.forEach((m) => names.add(m.operatorName));
    return Array.from(names);
  }, [mutations]);

  const filteredMutations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return mutations.filter((m) => {
      const dateOk =
        dateRange === 'all' ||
        (dateRange === 'today' ? m.periodGroup === 'today' : true);
      const typeOk = typeFilter === 'all' || m.type === typeFilter;
      const opOk =
        operatorFilter === 'all' || m.operatorName === operatorFilter;
      const qOk =
        !q ||
        m.productName.toLowerCase().includes(q) ||
        m.referenceNo.toLowerCase().includes(q) ||
        m.note.toLowerCase().includes(q);
      return dateOk && typeOk && opOk && qOk;
    });
  }, [mutations, searchQuery, dateRange, typeFilter, operatorFilter]);

  const summary = useMemo(() => {
    let totalIn = 0;
    let totalOutSales = 0;
    let totalOpname = 0;
    mutations.forEach((m) => {
      if (m.type === 'restock' || m.type === 'return') {
        totalIn += Math.max(0, m.delta);
      } else if (m.type === 'sale') {
        totalOutSales += Math.abs(m.delta);
      } else if (m.type === 'opname') {
        totalOpname += m.delta;
      }
    });
    return { totalIn, totalOutSales, totalOpname };
  }, [mutations]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setDateRange('all');
    setTypeFilter('all');
    setOperatorFilter('all');
  };

  const handleOpnameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = opnameProductId || products[0]?.id;
    const parsedDelta = Number(opnameDelta);
    if (!targetId || Number.isNaN(parsedDelta) || parsedDelta === 0) return;

    onRecordOpname(
      targetId,
      parsedDelta,
      opnameType,
      opnameNote.trim() || 'Penyesuaian stok manual'
    );
    setOpnameOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeft className="w-3.5 h-3.5" />}
              onClick={onBack}
            >
              Kembali ke Produk
            </Button>
            <span className="text-xs text-[#64748B]">Cabang: {outletName}</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-[#1E3A8A] tracking-tight">
            Riwayat Mutasi Stok Barang
          </h1>
          <p className="text-xs sm:text-sm text-[#64748B] mt-0.5">
            Catatan log pergerakan stok masuk kulakan, penjualan kasir POS, retur, dan
            penyesuaian opname.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Button
            type="button"
            variant="secondary"
            size="md"
            leftIcon={<Download className="w-4 h-4" />}
            onClick={onExportCsv}
          >
            Ekspor CSV
          </Button>
          <Button
            type="button"
            variant="primary"
            size="md"
            leftIcon={<PlusCircle className="w-4 h-4" />}
            disabled={products.length === 0}
            onClick={() => {
              setOpnameProductId(products[0]?.id ?? '');
              setOpnameDelta('-1');
              setOpnameType('opname');
              setOpnameNote('Penyesuaian stok opname rak');
              setOpnameOpen(true);
            }}
          >
            Catat Opname / Restock
          </Button>
        </div>
      </div>

      {/* Stat Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs space-y-2">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Total Stok Masuk
              </p>
              <p className="text-xs text-[#64748B]">Kulakan &amp; Restock</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center">
              <ArrowDownLeft className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold font-mono-tabular text-[#1E3A8A]">
              + {summary.totalIn}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB] text-[11px] font-bold">
              Tercatat
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs space-y-2">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Terjual via Kasir POS
              </p>
              <p className="text-xs text-[#64748B]">Penjualan Sukses</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center">
              <Calculator className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold font-mono-tabular text-[#0F172A]">
              - {summary.totalOutSales}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] text-[11px] font-bold">
              Auto Sinkron
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs space-y-2">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Penyesuaian / Selisih
              </p>
              <p className="text-xs text-[#64748B]">Opname &amp; Rusak</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold font-mono-tabular text-[#DC2626]">
              {summary.totalOpname}
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#FEF2F2] text-[#DC2626] text-[11px] font-bold">
              Log Audit
            </span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs space-y-2">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Akurasi Inventori
              </p>
              <p className="text-xs text-[#64748B]">Status Sinkron POS Aktif</p>
            </div>
            <div className="w-9 h-9 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center">
              <BadgeCheck className="w-4 h-4" aria-hidden="true" />
            </div>
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-display text-2xl font-bold font-mono-tabular text-[#16A34A]">
              99.2%
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#F0FDF4] text-[#16A34A] text-[11px] font-bold">
              Real-time
            </span>
          </div>
        </div>
      </div>

      {/* Filter Panel */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search
              className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama barang, no. referensi, atau keterangan..."
              className="w-full pl-10 pr-4 py-2 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A] focus:bg-white focus:border-[#2563EB] focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-[#64748B] mr-1 inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
              Rentang:
            </span>
            {[
              { key: 'today' as const, label: 'Hari Ini' },
              { key: 'week' as const, label: '7 Hari Terakhir' },
              { key: 'all' as const, label: 'Semua Riwayat' },
            ].map((chip) => (
              <button
                key={chip.key}
                type="button"
                onClick={() => setDateRange(chip.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  dateRange === chip.key
                    ? 'bg-[#2563EB] text-white'
                    : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569] hover:bg-[#EFF6FF]'
                }`}
              >
                {chip.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <select
            aria-label="Filter jenis mutasi"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as TypeFilter)}
            className="h-10 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
          >
            <option value="all">Semua Jenis Mutasi</option>
            <option value="sale">Penjualan Kasir POS</option>
            <option value="restock">Restock Kulakan Masuk</option>
            <option value="opname">Koreksi Opname / Rusak</option>
            <option value="return">Retur Pembeli</option>
          </select>

          <select
            aria-label="Filter petugas"
            value={operatorFilter}
            onChange={(e) => setOperatorFilter(e.target.value)}
            className="h-10 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs font-semibold text-[#0F172A] focus:outline-none focus:border-[#2563EB]"
          >
            <option value="all">Semua Petugas</option>
            {operators.map((op) => (
              <option key={op} value={op}>
                {op}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<FilterX className="w-4 h-4" />}
            onClick={handleResetFilters}
          >
            Reset Filter
          </Button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
        <div className="px-4 py-3 bg-[#F8FAFC] border-b border-[#E2E8F0] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-sm font-bold text-[#0F172A]">
              Daftar Transaksi Stok
            </span>
            <span className="px-2 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-bold font-mono-tabular">
              {filteredMutations.length} Mutasi
            </span>
          </div>
          <span className="text-xs text-[#64748B] inline-flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#16A34A]" aria-hidden="true" />
            Terakhir disinkronkan: Baru saja
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] font-bold uppercase tracking-wider border-b border-[#E2E8F0]">
                <th className="py-3 px-4">Waktu &amp; Tanggal</th>
                <th className="py-3 px-4">No. Referensi</th>
                <th className="py-3 px-4">Nama Produk</th>
                <th className="py-3 px-4">Jenis Mutasi</th>
                <th className="py-3 px-4 text-right">Perubahan</th>
                <th className="py-3 px-4 text-right">Sisa Stok</th>
                <th className="py-3 px-4">Petugas</th>
                <th className="py-3 px-4">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {filteredMutations.map((m) => (
                <tr key={m.id} className="hover:bg-[#F8FAFC] transition-colors">
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <p className="font-semibold text-[#0F172A]">{m.dateLabel}</p>
                    <p className="text-[11px] text-[#64748B]">{m.timeLabel}</p>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="px-2 py-1 rounded-md bg-[#EFF6FF] text-[#1E3A8A] font-mono-tabular text-[11px] font-bold">
                      {m.referenceNo}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 min-w-[200px]">
                    <p className="font-semibold text-[#0F172A]">{m.productName}</p>
                    <p className="text-[11px] text-[#64748B]">{m.categoryLabel}</p>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {m.type === 'restock' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] text-[11px] font-bold">
                        Restock Kulakan
                      </span>
                    )}
                    {m.type === 'sale' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-bold">
                        Keluar Penjualan
                      </span>
                    )}
                    {m.type === 'opname' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626] text-[11px] font-bold">
                        Koreksi Opname
                      </span>
                    )}
                    {m.type === 'return' && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706] text-[11px] font-bold">
                        Retur Pembeli
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono-tabular font-bold">
                    <span
                      className={`px-2 py-0.5 rounded ${
                        m.delta > 0
                          ? 'bg-[#F0FDF4] text-[#16A34A]'
                          : m.type === 'opname'
                          ? 'bg-[#FEF2F2] text-[#DC2626]'
                          : 'bg-[#EFF6FF] text-[#1E3A8A]'
                      }`}
                    >
                      {m.delta > 0 ? `+ ${m.delta}` : m.delta} {m.unit}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap font-mono-tabular font-bold text-[#0F172A]">
                    {m.remainingStock} {m.unit}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="inline-flex items-center gap-1.5">
                      <span className="w-6 h-6 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A] text-[11px] font-bold flex items-center justify-center">
                        {m.operatorInitials}
                      </span>
                      <span className="text-[#0F172A] font-medium">
                        {m.operatorName}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-[#64748B] max-w-[220px] truncate">
                    {m.note}
                  </td>
                </tr>
              ))}
              {filteredMutations.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-[#64748B]">
                    Tidak ada riwayat mutasi yang cocok dengan filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Opname / Restock Manual */}
      <Modal
        open={opnameOpen}
        onClose={() => setOpnameOpen(false)}
        title="Catat Penyesuaian Stok (Opname / Kulakan)"
        description="Perubahan stok langsung tercatat ke katalog produk dan log mutasi."
      >
        <form onSubmit={handleOpnameSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#0F172A] block">
              Pilih Produk
            </label>
            <select
              value={opnameProductId}
              onChange={(e) => setOpnameProductId(e.target.value)}
              className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A]"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Stok saat ini: {p.stock} {p.unit})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#0F172A] block">
                Jenis Mutasi
              </label>
              <select
                value={opnameType}
                onChange={(e) =>
                  setOpnameType(e.target.value as StockMutationType)
                }
                className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A]"
              >
                <option value="opname">Koreksi Opname</option>
                <option value="restock">Restock Kulakan</option>
                <option value="return">Retur Pembeli</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#0F172A] block">
                Selisih Jumlah (+/-)
              </label>
              <input
                type="number"
                value={opnameDelta}
                onChange={(e) => setOpnameDelta(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm font-mono-tabular font-bold text-[#0F172A]"
                required
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-[#0F172A] block">
              Keterangan / Catatan
            </label>
            <input
              type="text"
              value={opnameNote}
              onChange={(e) => setOpnameNote(e.target.value)}
              placeholder="Misal: Barang rusak, restock suplier..."
              className="w-full h-11 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-sm text-[#0F172A]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setOpnameOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Simpan Mutasi Stok
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

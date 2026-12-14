import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Calendar,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Download,
  Eye,
  FileSpreadsheet,
  Filter,
  History,
  Info,
  Lightbulb,
  LogIn,
  LogOut,
  MessageSquare,
  Moon,
  Phone,
  Plus,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Store,
  Sun,
  Sunrise,
  Table2,
  Trash2,
  User,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import {
  AttendanceStatus,
  ShiftPeriodId,
  StaffShiftEntry,
  WeekdayShort,
} from '@/src/types/pos';
import { BrandLogo } from '@/src/components/auth/BrandLogo';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { Modal } from '@/src/components/ui/Modal';
import { useNetworkStatus } from '@/src/hooks/useNetworkStatus';
import { NetworkStatusIndicator } from '@/src/components/dashboard/NetworkStatusIndicator';
import { ShiftSwapModal } from '@/src/components/shift/ShiftSwapModal';
import {
  AddShiftModal,
  ShiftRulesModal,
} from '@/src/components/shift/ShiftFormModal';

type ViewMode = 'table' | 'calendar';
type ShiftFilter = 'all' | ShiftPeriodId;

const WEEKDAYS: WeekdayShort[] = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

const WA_SHIFT_TEMPLATES = [
  {
    id: 'shift-change',
    label: 'Template: Peringatan Pergantian Shift Kerja',
    body: 'Halo {Nama_Staf}, pengingat jadwal shift Anda di WARUNG POS hari ini ({Jam_Shift}). Harap hadir 10 menit sebelum serah terima laci kasir.',
  },
  {
    id: 'clockout-reminder',
    label: 'Template: Pengingat Absen Pulang & Rekap Kasir',
    body: 'Halo {Nama_Staf}, jangan lupa lakukan rekap laci kasir dan tap Absen Pulang setelah serah terima shift selesai ya!',
  },
  {
    id: 'stock-opname',
    label: 'Template: Jadwal Khusus Stok Opname Warung',
    body: 'Halo {Nama_Staf}, hari ini terdapat jadwal tambahan pengecekan rak sembako dan stok opname bersama supervisor.',
  },
];

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'ST'
  );
}

function getAttendanceBadge(status: AttendanceStatus): {
  label: string;
  classes: string;
  dotColor: string;
} {
  switch (status) {
    case 'working':
      return {
        label: 'Sedang Bekerja',
        classes: 'bg-[#EFF6FF] border border-[#BFDBFE] text-[#1E3A8A]',
        dotColor: 'bg-[#2563EB]',
      };
    case 'tolerance':
      return {
        label: 'Bekerja (Toleransi)',
        classes: 'bg-[#FFFBEB] border border-[#FDE68A] text-[#D97706]',
        dotColor: 'bg-[#D97706]',
      };
    case 'absent':
      return {
        label: 'Belum Absen',
        classes: 'bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626]',
        dotColor: 'bg-[#DC2626]',
      };
    case 'completed':
      return {
        label: 'Selesai Shift',
        classes: 'bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A]',
        dotColor: 'bg-[#16A34A]',
      };
    case 'leave':
      return {
        label: 'Izin / Libur',
        classes: 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B]',
        dotColor: 'bg-[#94A3B8]',
      };
    case 'scheduled':
    default:
      return {
        label: 'Menunggu Shift',
        classes: 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#475569]',
        dotColor: 'bg-[#64748B]',
      };
  }
}

function getPeriodBadgeMeta(period: ShiftPeriodId): {
  short: string;
  hours: string;
  classes: string;
} {
  switch (period) {
    case 'pagi':
      return {
        short: 'Pagi',
        hours: '06-14',
        classes: 'bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A]',
      };
    case 'siang':
      return {
        short: 'Siang',
        hours: '14-22',
        classes: 'bg-[#2563EB] text-white',
      };
    case 'malam':
      return {
        short: 'Malam',
        hours: '22-06',
        classes: 'bg-[#1E3A8A] text-white',
      };
    case 'off':
    default:
      return {
        short: 'Libur',
        hours: 'Off',
        classes: 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#94A3B8]',
      };
  }
}

function downloadAttendanceCsv(filename: string, rows: string[][]) {
  const csvContent = rows
    .map((cols) =>
      cols
        .map((cell) => `"${String(cell ?? '').replace(/"/g, '""')}"`)
        .join(',')
    )
    .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const ShiftPage: React.FC = () => {
  const {
    profile,
    outlets,
    selectedOutlet,
    selectedOutletId,
    selectOutlet,
    staffShifts,
    shiftSwapRequests,
    shiftAuditLogs,
    shiftRules,
    selfAttendance,
    clockInSelf,
    clockOutSelf,
    addStaffShift,
    bulkReassignShift,
    bulkAuthorizeAttendance,
    bulkApproveLeave,
    authorizeSingleAttendance,
    submitShiftSwapRequest,
    resolveShiftSwapRequest,
    applyShiftPreset,
    copyLastWeekShifts,
    clearAllShifts,
    updateShiftRules,
    recordShiftAuditLog,
    navigate,
    resetAllDemoState,
  } = usePosFlow();

  const network = useNetworkStatus();
  const [now, setNow] = useState<Date>(() => new Date());

  // Toolbar & Navigation State
  const [searchQuery, setSearchQuery] = useState('');
  const [shiftFilter, setShiftFilter] = useState<ShiftFilter>('all');
  const [dayOffset, setDayOffset] = useState<number>(0);
  const [viewMode, setViewMode] = useState<ViewMode>('table');

  // Bulk Selection State
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkTargetShift, setBulkTargetShift] = useState<
    'pagi' | 'siang' | 'malam' | 'off' | 'lembur'
  >('malam');
  const [bulkReason, setBulkReason] = useState('');
  const [selectedWaTemplateId, setSelectedWaTemplateId] = useState(
    WA_SHIFT_TEMPLATES[0].id
  );

  // Feedback & Modals
  const [statusFeedback, setStatusFeedback] = useState<{
    tone: 'info' | 'success' | 'warning';
    text: string;
  } | null>(null);
  const [swapModalOpen, setSwapModalOpen] = useState(false);
  const [swapRequester, setSwapRequester] = useState<{
    name: string;
    shiftLabel: string;
  } | null>(null);
  const [addShiftModalOpen, setAddShiftModalOpen] = useState(false);
  const [addShiftDefaultPeriod, setAddShiftDefaultPeriod] =
    useState<ShiftPeriodId>('siang');
  const [rulesModalOpen, setRulesModalOpen] = useState(false);
  const [auditModalOpen, setAuditModalOpen] = useState(false);
  const [detailShiftEntry, setDetailShiftEntry] =
    useState<StaffShiftEntry | null>(null);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);

  // Live clock tick
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Esc clears bulk selection
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedIds.length > 0) {
        setSelectedIds([]);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIds.length]);

  const outletName =
    selectedOutlet?.name ?? 'Warung Kopi Nusantara — Sudirman';
  const userInitials = getInitials(profile.fullName);

  const liveTimeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;

  const activeDateLabel = useMemo(() => {
    const target = new Date(now);
    target.setDate(target.getDate() + dayOffset);
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'Mei',
      'Jun',
      'Jul',
      'Agu',
      'Sep',
      'Okt',
      'Nov',
      'Des',
    ];
    const prefix =
      dayOffset === 0
        ? 'Hari Ini: '
        : dayOffset === -1
        ? 'Kemarin: '
        : dayOffset === 1
        ? 'Besok: '
        : `${days[target.getDay()]}: `;
    return `${prefix}${target.getDate()} ${months[target.getMonth()]} ${target.getFullYear()}`;
  }, [now, dayOffset]);

  // Keep selectedIds synced with existing shifts
  useEffect(() => {
    const valid = new Set(staffShifts.map((s) => s.id));
    setSelectedIds((prev) => prev.filter((id) => valid.has(id)));
  }, [staffShifts]);

  // Filtering
  const filteredShifts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return staffShifts.filter((s) => {
      const periodOk = shiftFilter === 'all' || s.shiftPeriod === shiftFilter;
      const queryOk =
        !q ||
        s.staffName.toLowerCase().includes(q) ||
        s.roleTitle.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q);
      return periodOk && queryOk;
    });
  }, [staffShifts, shiftFilter, searchQuery]);

  // Group shifts by period
  const groupedShifts = useMemo(() => {
    return {
      siang: filteredShifts.filter((s) => s.shiftPeriod === 'siang'),
      pagi: filteredShifts.filter((s) => s.shiftPeriod === 'pagi'),
      malam: filteredShifts.filter((s) => s.shiftPeriod === 'malam'),
      off: filteredShifts.filter((s) => s.shiftPeriod === 'off'),
    };
  }, [filteredShifts]);

  // Dynamic KPI Metrics
  const kpi = useMemo(() => {
    const total = staffShifts.length;
    const siangCount = staffShifts.filter((s) => s.shiftPeriod === 'siang').length;
    const clockedInCount = staffShifts.filter(
      (s) =>
        s.attendanceStatus === 'working' ||
        s.attendanceStatus === 'tolerance' ||
        s.attendanceStatus === 'completed'
    ).length;
    const absentList = staffShifts.filter((s) => s.attendanceStatus === 'absent');
    const completedList = staffShifts.filter(
      (s) => s.attendanceStatus === 'completed'
    );
    const activeShiftStaff = staffShifts.filter((s) => s.shiftPeriod !== 'off');
    const punctualityPct =
      activeShiftStaff.length > 0
        ? Math.round((clockedInCount / activeShiftStaff.length) * 100)
        : 0;

    return {
      total,
      siangCount,
      clockedInCount,
      activeCount: activeShiftStaff.length,
      absentList,
      completedList,
      punctualityPct,
    };
  }, [staffShifts]);

  const selectedEntries = useMemo(
    () => staffShifts.filter((s) => selectedIds.includes(s.id)),
    [staffShifts, selectedIds]
  );

  const pendingSwapCount = useMemo(
    () => shiftSwapRequests.filter((r) => r.status === 'pending').length,
    [shiftSwapRequests]
  );

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAllFiltered = () => {
    const visibleIds = filteredShifts.map((s) => s.id);
    if (visibleIds.length === 0) return;
    const allSelected = visibleIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    }
  };

  const allFilteredSelected =
    filteredShifts.length > 0 &&
    filteredShifts.every((s) => selectedIds.includes(s.id));

  const handleApplyBulkReassign = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedIds.length === 0) return;
    if (bulkTargetShift === 'lembur') {
      bulkReassignShift(selectedIds, 'siang', bulkReason.trim(), 2);
      setStatusFeedback({
        tone: 'success',
        text: `Perpanjangan lembur (+2 jam) diterapkan untuk ${selectedIds.length} karyawan terpilih.`,
      });
    } else {
      bulkReassignShift(selectedIds, bulkTargetShift, bulkReason.trim());
      setStatusFeedback({
        tone: 'success',
        text: `${selectedIds.length} karyawan berhasil dipindahkan ke jadwal baru.`,
      });
    }
    setBulkReason('');
    setSelectedIds([]);
  };

  const handleBulkAuthorize = () => {
    if (selectedIds.length === 0) return;
    bulkAuthorizeAttendance(selectedIds);
    setStatusFeedback({
      tone: 'success',
      text: `${selectedIds.length} karyawan ditandai Hadir Manual (Otorisasi ${profile.fullName}).`,
    });
    setSelectedIds([]);
  };

  const handleBulkLeave = () => {
    if (selectedIds.length === 0) return;
    bulkApproveLeave(selectedIds);
    setStatusFeedback({
      tone: 'info',
      text: `Status Izin / Cuti Resmi diterapkan untuk ${selectedIds.length} karyawan terpilih.`,
    });
    setSelectedIds([]);
  };

  const handleSendWhatsAppBroadcast = () => {
    if (selectedEntries.length === 0) return;
    const tpl =
      WA_SHIFT_TEMPLATES.find((t) => t.id === selectedWaTemplateId) ??
      WA_SHIFT_TEMPLATES[0];
    recordShiftAuditLog(
      'Broadcast Notifikasi WhatsApp',
      `Mengirim "${tpl.label}" ke ${selectedEntries.length} staf (${selectedEntries
        .map((s) => s.staffName)
        .join(', ')}).`,
      'authorize'
    );
    setStatusFeedback({
      tone: 'success',
      text: `Notifikasi WhatsApp ("${tpl.label}") berhasil dikirim ke ${selectedEntries.length} karyawan terpilih.`,
    });
  };

  const handleExportCsv = () => {
    const header = [
      'Nama Karyawan',
      'Posisi',
      'Cabang',
      'Shift',
      'Jam Jadwal',
      'Absen Masuk',
      'Absen Pulang',
      'Status Kehadiran',
      'Keterangan',
    ];
    const rows = staffShifts.map((s) => [
      s.staffName,
      s.roleTitle,
      outletName,
      s.shiftPeriod.toUpperCase(),
      s.scheduleTime,
      s.clockInTime ?? '-',
      s.clockOutTime ?? '-',
      getAttendanceBadge(s.attendanceStatus).label,
      s.clockInNote ?? '-',
    ]);
    downloadAttendanceCsv('rekap-shift-presensi-warungpos.csv', [header, ...rows]);
    setStatusFeedback({
      tone: 'success',
      text: `Rekap absensi ${staffShifts.length} karyawan berhasil diekspor ke CSV.`,
    });
  };

  const openSwapForStaff = (staff?: StaffShiftEntry) => {
    if (staff) {
      const shiftLabel =
        staff.shiftPeriod === 'pagi'
          ? `Shift Pagi (${staff.scheduleTime})`
          : staff.shiftPeriod === 'siang'
          ? `Shift Siang (${staff.scheduleTime})`
          : staff.shiftPeriod === 'malam'
          ? `Shift Malam (${staff.scheduleTime})`
          : 'Libur Rutin';
      setSwapRequester({ name: staff.staffName, shiftLabel });
    } else {
      setSwapRequester({
        name: profile.fullName,
        shiftLabel: `${selfAttendance.shiftLabel} (${selfAttendance.scheduleHours})`,
      });
    }
    setSwapModalOpen(true);
  };

  const activeWaTemplate =
    WA_SHIFT_TEMPLATES.find((t) => t.id === selectedWaTemplateId) ??
    WA_SHIFT_TEMPLATES[0];

  const renderShiftGroupCard = (
    period: 'siang' | 'pagi' | 'malam',
    title: string,
    subtitle: string,
    statusChip: string,
    isPriority: boolean,
    IconComponent: React.ElementType,
    entries: StaffShiftEntry[]
  ) => {
    if (entries.length === 0) return null;

    return (
      <div
        key={period}
        className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden"
      >
        {/* Shift Group Header */}
        <div
          className={`px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E8F0] ${
            isPriority ? 'bg-[#EFF6FF]' : 'bg-[#F8FAFC]'
          }`}
        >
          <div className="flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                isPriority
                  ? 'bg-[#2563EB] text-white'
                  : 'bg-white border border-[#E2E8F0] text-[#475569]'
              }`}
            >
              <IconComponent className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3
                  className={`font-display text-sm sm:text-base font-bold ${
                    isPriority ? 'text-[#1E3A8A]' : 'text-[#0F172A]'
                  }`}
                >
                  {title}
                </h3>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                    isPriority
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white border border-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  {statusChip}
                </span>
              </div>
              <p className="text-xs text-[#64748B] mt-0.5">{subtitle}</p>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs shrink-0">
            <span className="text-[#64748B] font-mono-tabular">
              Kapasitas:{' '}
              <strong className="text-[#0F172A]">{entries.length} Staf</strong>
            </span>
            <button
              type="button"
              onClick={() => {
                if (period === 'malam') {
                  setAddShiftDefaultPeriod('malam');
                  setAddShiftModalOpen(true);
                } else {
                  openSwapForStaff(entries[0]);
                }
              }}
              className="inline-flex items-center gap-1 font-semibold text-[#2563EB] hover:text-[#1D4ED8] cursor-pointer"
            >
              {period === 'malam' ? (
                <>
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Tambah Staf</span>
                </>
              ) : (
                <>
                  <ArrowLeftRight className="w-3.5 h-3.5" />
                  <span>Tukar Jadwal Shift</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Employee Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] font-bold uppercase tracking-wider border-b border-[#E2E8F0]">
                <th className="py-2.5 px-4 w-10 text-center">
                  <span className="sr-only">Pilih</span>
                </th>
                <th className="py-2.5 px-3">Karyawan &amp; Posisi</th>
                <th className="py-2.5 px-3">Jam Jadwal</th>
                <th className="py-2.5 px-3">Absen Masuk</th>
                <th className="py-2.5 px-3">Absen Pulang</th>
                <th className="py-2.5 px-3">Status Kehadiran</th>
                <th className="py-2.5 px-4 text-right">Aksi Manajemen</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {entries.map((entry) => {
                const isChecked = selectedIds.includes(entry.id);
                const badge = getAttendanceBadge(entry.attendanceStatus);
                const isAbsent = entry.attendanceStatus === 'absent';

                return (
                  <tr
                    key={entry.id}
                    onClick={() => toggleSelectOne(entry.id)}
                    className={`transition-colors cursor-pointer ${
                      isChecked
                        ? 'bg-[#EFF6FF]'
                        : isAbsent
                        ? 'bg-[#FEF2F2]/60 hover:bg-[#FEF2F2]'
                        : 'hover:bg-[#F8FAFC]'
                    }`}
                  >
                    <td
                      className="py-3 px-4 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleSelectOne(entry.id)}
                        aria-label={`Pilih ${entry.staffName}`}
                        className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                      />
                    </td>

                    <td className="py-3 px-3 min-w-[200px]">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-display font-bold text-xs shrink-0 ${
                            isAbsent
                              ? 'bg-[#FEE2E2] text-[#DC2626]'
                              : isPriority
                              ? 'bg-[#DBEAFE] text-[#1E3A8A]'
                              : 'bg-[#F1F5F9] text-[#475569]'
                          }`}
                        >
                          {entry.initials}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[#0F172A] truncate">
                            {entry.staffName}
                          </p>
                          <p className="text-[11px] text-[#64748B] truncate">
                            {entry.roleTitle}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap font-mono-tabular font-semibold text-[#0F172A]">
                      {entry.scheduleTime}
                      {entry.overtimeHours ? (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#EFF6FF] text-[#2563EB] text-[10px] font-bold">
                          +{entry.overtimeHours}j
                        </span>
                      ) : null}
                    </td>

                    <td className="py-3 px-3 min-w-[150px]">
                      {entry.clockInTime ? (
                        <div>
                          <p className="font-mono-tabular font-bold text-[#0F172A] inline-flex items-center gap-1">
                            <LogIn
                              className="w-3.5 h-3.5 text-[#2563EB]"
                              aria-hidden="true"
                            />
                            <span>{entry.clockInTime}</span>
                          </p>
                          <p
                            className={`text-[11px] ${
                              entry.attendanceStatus === 'tolerance'
                                ? 'text-[#D97706] font-semibold'
                                : 'text-[#64748B]'
                            }`}
                          >
                            {entry.clockInNote}
                          </p>
                        </div>
                      ) : isAbsent ? (
                        <div>
                          <p className="font-bold text-[#DC2626] inline-flex items-center gap-1">
                            <AlertTriangle
                              className="w-3.5 h-3.5"
                              aria-hidden="true"
                            />
                            <span>Belum Hadir</span>
                          </p>
                          <p className="text-[11px] text-[#DC2626]">
                            {entry.clockInNote}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="font-mono-tabular text-[#94A3B8] font-semibold">
                            -- : --
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {entry.clockInNote}
                          </p>
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 min-w-[130px]">
                      {entry.clockOutTime ? (
                        <div>
                          <p className="font-mono-tabular font-bold text-[#0F172A] inline-flex items-center gap-1">
                            <LogOut
                              className="w-3.5 h-3.5 text-[#16A34A]"
                              aria-hidden="true"
                            />
                            <span>{entry.clockOutTime}</span>
                          </p>
                          <p className="text-[11px] text-[#64748B]">
                            {entry.clockOutNote}
                          </p>
                        </div>
                      ) : (
                        <div>
                          <p className="font-mono-tabular text-[#94A3B8] font-semibold">
                            -- : --
                          </p>
                          <p className="text-[11px] text-[#94A3B8]">
                            {entry.shiftPeriod === 'malam'
                              ? 'Menunggu mulai'
                              : 'Belum jam pulang'}
                          </p>
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold ${badge.classes}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${badge.dotColor}`} />
                        <span>{badge.label}</span>
                      </span>
                    </td>

                    <td
                      className="py-3 px-4 text-right whitespace-nowrap"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-1">
                        {isAbsent && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setStatusFeedback({
                                  tone: 'info',
                                  text: `Pengingat absen dikirim via WhatsApp ke ${entry.staffName} (${entry.phone}).`,
                                });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E8F0] hover:border-[#2563EB] text-[#2563EB] text-xs font-semibold cursor-pointer"
                            >
                              <Phone className="w-3 h-3" />
                              <span>Hubungi</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                authorizeSingleAttendance(entry.id);
                                setStatusFeedback({
                                  tone: 'success',
                                  text: `${entry.staffName} diotorisasi hadir secara manual.`,
                                });
                              }}
                              title="Otorisasi Hadir Manual"
                              className="p-1.5 rounded-lg bg-[#EFF6FF] hover:bg-[#DBEAFE] text-[#2563EB] cursor-pointer"
                            >
                              <UserCheck className="w-4 h-4" />
                            </button>
                          </>
                        )}

                        <button
                          type="button"
                          onClick={() => openSwapForStaff(entry)}
                          title="Ajukan Tukar Shift"
                          className="p-1.5 rounded-lg hover:bg-[#EFF6FF] text-[#64748B] hover:text-[#2563EB] cursor-pointer"
                        >
                          <ArrowLeftRight className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailShiftEntry(entry)}
                          title="Lihat Detail Presensi"
                          className="p-1.5 rounded-lg hover:bg-[#EFF6FF] text-[#64748B] hover:text-[#2563EB] cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col justify-between">
      {/* Top Fixed Header (Consistent across Dashboard, POS, Orders, Inventory, Customers, Shift) */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F8FAFC] hover:bg-[#EFF6FF] border border-[#E2E8F0] hover:border-[#DBEAFE] text-xs font-semibold text-[#0F172A] hover:text-[#2563EB] transition-colors cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Dashboard</span>
            </button>
            <BrandLogo size="sm" tone="dark" />
            <span className="hidden xl:inline text-xs text-[#64748B] border-l border-[#E2E8F0] pl-3 truncate">
              {outletName}
            </span>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <NetworkStatusIndicator network={network} />

            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
              onClick={() => navigate('onboarding/select-outlet')}
              className="hidden md:inline-flex"
            >
              Ganti Cabang
            </Button>

            <div className="hidden lg:flex items-center gap-2 pl-2 border-l border-[#E2E8F0]">
              <div className="w-8 h-8 rounded-full bg-[#2563EB] text-white flex items-center justify-center text-xs font-bold shrink-0">
                {userInitials}
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-[#0F172A] truncate max-w-[130px]">
                  {profile.fullName}
                </p>
                <p className="text-[11px] font-medium text-[#2563EB]">
                  {profile.role}
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              leftIcon={<LogOut className="w-3.5 h-3.5 text-[#DC2626]" />}
              onClick={() => setLogoutModalOpen(true)}
              className="border-[#FECACA] text-[#DC2626] hover:bg-[#FEF2F2]"
            >
              <span className="hidden sm:inline">Keluar</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5">
        {/* Offline / Recovery Network Banner */}
        {!network.isOnline && (
          <Alert variant="warning">
            Mode offline aktif — absensi tetap tersimpan di terminal dan akan
            disinkronkan otomatis saat koneksi internet kembali pulih.
          </Alert>
        )}
        {network.recoveredNotice && (
          <Alert variant="success">
            <div className="flex items-center justify-between gap-3">
              <span>
                Koneksi server toko kembali normal. Data presensi &amp; jadwal
                shift tersinkronisasi.
              </span>
              <button
                type="button"
                onClick={network.dismissRecoveredNotice}
                className="text-xs font-bold underline shrink-0 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </Alert>
        )}

        {statusFeedback && (
          <Alert variant={statusFeedback.tone}>
            <div className="flex items-center justify-between gap-3">
              <span>{statusFeedback.text}</span>
              <button
                type="button"
                onClick={() => setStatusFeedback(null)}
                className="text-xs font-bold underline shrink-0 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </Alert>
        )}

        {/* Breadcrumb & Header Title + Action CTAs */}
        <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-[#64748B]"
            >
              <button
                type="button"
                onClick={() => navigate('dashboard')}
                className="hover:text-[#2563EB] cursor-pointer"
              >
                Beranda
              </button>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Karyawan &amp; Operasional</span>
              <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
              <span className="font-bold text-[#2563EB]">Shift &amp; Presensi</span>
            </nav>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Shift Kerja &amp; Presensi Karyawan
            </h1>
            <p className="text-xs sm:text-sm text-[#64748B] max-w-2xl">
              Kelola jadwal pergantian giliran kerja, absensi masuk/pulang, tukar
              shift staf, dan monitoring kehadiran seluruh tim warung secara
              real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="md"
              leftIcon={<ArrowLeftRight className="w-4 h-4 text-[#2563EB]" />}
              onClick={() => openSwapForStaff()}
            >
              Ajukan Tukar Shift
              {pendingSwapCount > 0 && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[10px] font-mono-tabular font-bold text-[#2563EB]">
                  {pendingSwapCount}
                </span>
              )}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="md"
              leftIcon={<SlidersHorizontal className="w-4 h-4" />}
              onClick={() => setRulesModalOpen(true)}
            >
              Atur Jadwal Shift
            </Button>
            <Button
              type="button"
              variant="primary"
              size="md"
              leftIcon={<UserPlus className="w-4 h-4" />}
              onClick={() => {
                setAddShiftDefaultPeriod('siang');
                setAddShiftModalOpen(true);
              }}
            >
              + Tambah Jadwal Karyawan
            </Button>
          </div>
        </section>

        {/* Real-time Personal Cashier Clock-In / Clock-Out Widget (Absensi Mandiri) */}
        <section className="bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center font-display font-extrabold text-lg shrink-0 overflow-hidden">
              {profile.avatarUrl ? (
                <img
                  src={profile.avatarUrl}
                  alt={profile.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                userInitials
              )}
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase tracking-wide ${
                    selfAttendance.status === 'completed'
                      ? 'bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A]'
                      : selfAttendance.status === 'working'
                      ? 'bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A]'
                      : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B]'
                  }`}
                >
                  {selfAttendance.shiftLabel}
                </span>
                <span className="text-xs text-[#64748B]">• {profile.role}</span>
              </div>
              <h2 className="font-display text-base sm:text-lg font-bold text-[#0F172A]">
                {profile.fullName}{' '}
                <span className="text-sm font-normal text-[#64748B]">
                  (Absensi Mandiri)
                </span>
              </h2>
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                  <span>
                    Jadwal Anda:{' '}
                    <strong className="text-[#0F172A] font-mono-tabular">
                      {selfAttendance.scheduleHours}
                    </strong>
                  </span>
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 font-semibold text-[#2563EB]">
                  <BadgeCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{selfAttendance.punctualityLabel}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Live Server Clock + Clock In / Clock Out Controls */}
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-[#F8FAFC] border border-[#E2E8F0] px-4 py-3 rounded-xl shrink-0">
            <div className="sm:pr-3 sm:border-r sm:border-[#E2E8F0]">
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#64748B]">
                Waktu Server Toko
              </p>
              <p className="font-display text-xl sm:text-2xl font-extrabold text-[#1E3A8A] font-mono-tabular leading-tight">
                {liveTimeStr}{' '}
                <span className="text-xs font-semibold text-[#64748B]">WIB</span>
              </p>
              <p className="text-[11px] text-[#64748B]">{activeDateLabel}</p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {selfAttendance.clockedInAt ? (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-[#E2E8F0]">
                  <CheckCircle2
                    className="w-4 h-4 text-[#16A34A] shrink-0"
                    aria-hidden="true"
                  />
                  <div className="leading-tight">
                    <p className="text-[10px] text-[#64748B]">Absen Masuk</p>
                    <p className="text-xs font-bold font-mono-tabular text-[#0F172A]">
                      {selfAttendance.clockedInAt}
                    </p>
                  </div>
                </div>
              ) : (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  leftIcon={<LogIn className="w-4 h-4" />}
                  onClick={() => {
                    clockInSelf();
                    setStatusFeedback({
                      tone: 'success',
                      text: 'Absen masuk mandiri berhasil dicatat!',
                    });
                  }}
                >
                  Absen Masuk Sekarang
                </Button>
              )}

              {selfAttendance.status !== 'completed' ? (
                <Button
                  type="button"
                  variant="primary"
                  size="md"
                  leftIcon={<LogOut className="w-4 h-4" />}
                  onClick={() => {
                    clockOutSelf();
                    setStatusFeedback({
                      tone: 'success',
                      text: 'Absen pulang tercatat. Terima kasih atas kerja keras shift hari ini!',
                    });
                  }}
                >
                  Absen Pulang Sekarang
                </Button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    clockInSelf();
                    setStatusFeedback({
                      tone: 'info',
                      text: 'Shift baru dimulai ulang untuk sesi mandiri.',
                    });
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-xs font-bold hover:bg-[#DBEAFE] cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Mulai Shift Baru</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Top 4 KPI Summary Cards */}
        <section
          aria-label="Ringkasan Kehadiran Shift"
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
        >
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
              <Sun className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Shift Aktif Saat Ini
              </p>
              <p className="font-display text-lg font-extrabold text-[#0F172A] mt-0.5">
                {kpi.total === 0 ? '- / Belum Dimulai' : 'Shift Siang'}
              </p>
              <p className="text-xs text-[#2563EB] font-semibold mt-0.5 font-mono-tabular">
                {kpi.total === 0
                  ? '0 Shift Terjadwal Hari Ini'
                  : `14:00 - 22:00 WIB (${kpi.siangCount} Staf)`}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0] text-[#16A34A] flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Sudah Absen Masuk
              </p>
              <p className="font-display text-lg font-extrabold text-[#0F172A] font-mono-tabular mt-0.5">
                {kpi.clockedInCount} / {kpi.activeCount} Karyawan
              </p>
              <div className="w-full h-1.5 rounded-full bg-[#E2E8F0] mt-2 overflow-hidden">
                <div
                  className="h-full bg-[#2563EB] rounded-full transition-all"
                  style={{ width: `${kpi.punctualityPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                kpi.absentList.length > 0
                  ? 'bg-[#FEF2F2] border border-[#FECACA] text-[#DC2626]'
                  : 'bg-[#F8FAFC] border border-[#E2E8F0] text-[#64748B]'
              }`}
            >
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Belum Absen Masuk
              </p>
              <p
                className={`font-display text-lg font-extrabold font-mono-tabular mt-0.5 ${
                  kpi.absentList.length > 0
                    ? 'text-[#DC2626]'
                    : 'text-[#0F172A]'
                }`}
              >
                {kpi.absentList.length > 0
                  ? `${kpi.absentList.length} Staf Terlambat`
                  : '0 Karyawan'}
              </p>
              <p className="text-xs text-[#64748B] truncate mt-0.5">
                {kpi.absentList.length > 0
                  ? kpi.absentList.map((a) => a.staffName).join(', ')
                  : 'Tidak ada keterlambatan'}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A] flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Selesai Shift / Pulang
              </p>
              <p className="font-display text-lg font-extrabold text-[#0F172A] font-mono-tabular mt-0.5">
                {kpi.completedList.length} Staf Shift Pagi
              </p>
              <p className="text-xs text-[#64748B] mt-0.5">
                {kpi.completedList.length > 0
                  ? 'Presensi pulang lengkap'
                  : 'Belum ada riwayat pulang'}
              </p>
            </div>
          </div>
        </section>

        {/* Filter & View Mode Toolbar */}
        <section className="bg-white rounded-2xl border border-[#E2E8F0] p-3.5 shadow-xs flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            {/* Search */}
            <div className="relative min-w-[230px] flex-1 max-w-sm">
              <Search
                className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama karyawan atau posisi..."
                className="w-full h-10 pl-10 pr-8 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] text-xs sm:text-sm text-[#0F172A] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Hapus pencarian"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-[#0F172A] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Outlet Selector */}
            <div className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <Store className="w-4 h-4 text-[#2563EB] shrink-0" aria-hidden="true" />
              <select
                aria-label="Pilih cabang warung"
                value={selectedOutletId ?? outlets[0].id}
                onChange={(e) => selectOutlet(e.target.value)}
                className="bg-transparent text-xs font-semibold text-[#0F172A] focus:outline-none cursor-pointer max-w-[190px] truncate"
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Shift Filter */}
            <div className="inline-flex items-center gap-1.5 px-3 h-10 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
              <Filter className="w-4 h-4 text-[#64748B] shrink-0" aria-hidden="true" />
              <select
                aria-label="Filter giliran shift"
                value={shiftFilter}
                onChange={(e) => setShiftFilter(e.target.value as ShiftFilter)}
                className="bg-transparent text-xs font-semibold text-[#0F172A] focus:outline-none cursor-pointer"
              >
                <option value="all">Semua Shift Kerja</option>
                <option value="pagi">Shift Pagi (06:00 - 14:00)</option>
                <option value="siang">Shift Siang (14:00 - 22:00)</option>
                <option value="malam">Shift Malam (22:00 - 06:00)</option>
                <option value="off">Izin / Libur</option>
              </select>
            </div>

            {/* Date Navigator */}
            <div className="inline-flex items-center h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] px-1">
              <button
                type="button"
                onClick={() => setDayOffset((d) => d - 1)}
                title="Hari Sebelumnya"
                className="p-1.5 rounded-lg hover:bg-white text-[#2563EB] cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setDayOffset(0)}
                className="px-2.5 text-xs font-bold text-[#1E3A8A] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Calendar className="w-3.5 h-3.5 text-[#2563EB]" aria-hidden="true" />
                <span>{activeDateLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => setDayOffset((d) => d + 1)}
                title="Hari Berikutnya"
                className="p-1.5 rounded-lg hover:bg-white text-[#2563EB] cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Right Controls: Select All, Clear Schedule, Table/Calendar Toggle */}
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {staffShifts.length > 0 && (
              <>
                <button
                  type="button"
                  onClick={toggleSelectAllFiltered}
                  className="h-10 px-3 rounded-xl border border-[#E2E8F0] hover:border-[#2563EB] text-xs font-semibold text-[#0F172A] hover:text-[#2563EB] cursor-pointer"
                >
                  {allFilteredSelected ? 'Batal Pilih Semua' : 'Pilih Semua'}
                </button>
                <button
                  type="button"
                  onClick={() => setClearConfirmOpen(true)}
                  className="h-10 px-2.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626] cursor-pointer"
                >
                  Kosongkan Jadwal
                </button>
              </>
            )}

            <div className="flex items-center bg-[#F1F5F9] p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === 'table'
                    ? 'bg-white text-[#2563EB] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Tampilan Tabel</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('calendar')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  viewMode === 'calendar'
                    ? 'bg-white text-[#2563EB] shadow-xs'
                    : 'text-[#64748B] hover:text-[#0F172A]'
                }`}
              >
                <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Kalender Staf</span>
              </button>
            </div>
          </div>
        </section>

        {/* EMPTY STATE VIEW (when staffShifts.length === 0) */}
        {staffShifts.length === 0 ? (
          <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="py-12 px-6 md:px-12 flex flex-col items-center text-center max-w-3xl mx-auto">
              <div className="w-20 h-20 rounded-2xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center mb-5">
                <Clock className="w-10 h-10" aria-hidden="true" />
              </div>
              <h2 className="font-display text-xl sm:text-2xl font-extrabold text-[#0F172A]">
                Belum Ada Jadwal Shift &amp; Presensi
              </h2>
              <p className="text-sm text-[#64748B] mt-2 max-w-xl leading-relaxed">
                Jadwal shift kerja staf warung untuk tanggal ini belum dibuat.
                Buat jadwal kerja baru, terapkan template shift mingguan, atau
                salin jadwal dari minggu sebelumnya untuk memulai presensi kasir.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 mt-6 mb-10">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  leftIcon={<Plus className="w-4 h-4" />}
                  onClick={() => {
                    setAddShiftDefaultPeriod('siang');
                    setAddShiftModalOpen(true);
                  }}
                >
                  + Buat Jadwal Shift Hari Ini
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  leftIcon={<Copy className="w-4 h-4" />}
                  onClick={() => setRulesModalOpen(true)}
                >
                  Gunakan Template Shift
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  leftIcon={<History className="w-4 h-4" />}
                  onClick={() => {
                    copyLastWeekShifts();
                    setStatusFeedback({
                      tone: 'success',
                      text: 'Jadwal minggu lalu (7 staf warung) berhasil disalin ke hari ini.',
                    });
                  }}
                >
                  Salin dari Minggu Lalu
                </Button>
              </div>

              {/* 3-Step Onboarding Guide */}
              <div className="w-full pt-8 border-t border-[#E2E8F0]">
                <p className="text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-4">
                  3 Langkah Cepat Pengelolaan Shift Warung
                </p>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-left">
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                    <span className="w-7 h-7 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center">
                      1
                    </span>
                    <p className="text-sm font-bold text-[#0F172A]">
                      Tentukan Jam Giliran
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Pilih Shift Pagi (06:00), Siang (14:00), atau Malam untuk
                      rotasi operasional toko.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                    <span className="w-7 h-7 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center">
                      2
                    </span>
                    <p className="text-sm font-bold text-[#0F172A]">
                      Tugaskan Karyawan
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Tetapkan staf ke pos: Kasir Utama, Gudang &amp; Display, atau
                      Kurir Delivery.
                    </p>
                  </div>
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1.5">
                    <span className="w-7 h-7 rounded-full bg-[#2563EB] text-white text-xs font-bold flex items-center justify-center">
                      3
                    </span>
                    <p className="text-sm font-bold text-[#0F172A]">
                      Pantau Presensi Real-Time
                    </p>
                    <p className="text-xs text-[#64748B]">
                      Verifikasi kehadiran staf seketika melalui PIN Kasir &amp;
                      radius GPS Warung.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="bg-[#F8FAFC] px-6 py-4 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                  <Sparkles className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <p className="text-xs sm:text-sm font-bold text-[#0F172A]">
                    Template Shift Standar Warung Siap Pakai
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Tersedia preset otomatis 2 Shift (Pagi 06:00-14:00, Siang
                    14:00-22:00) atau 3 Shift 24 Jam.
                  </p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setRulesModalOpen(true)}
              >
                Lihat Template Preset
              </Button>
            </div>
          </section>
        ) : (
          <>
            {/* FLOATING / STICKY BULK ACTION BAR (when >= 1 checkbox selected) */}
            {selectedIds.length > 0 && (
              <section
                role="region"
                aria-label="Aksi massal karyawan terpilih"
                className="sticky top-[72px] z-20 bg-[#1E3A8A] text-white rounded-2xl px-4 py-3.5 shadow-lg border border-[#2563EB] flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-8 h-8 rounded-xl bg-[#2563EB] text-white font-display font-bold text-sm font-mono-tabular flex items-center justify-center shrink-0">
                    {selectedIds.length}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-bold leading-tight">
                        {selectedIds.length} Karyawan Terpilih
                      </p>
                      <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-semibold text-[#DBEAFE]">
                        Operasi Massal
                      </span>
                    </div>
                    <p className="text-[11px] text-[#BFDBFE] truncate max-w-md">
                      {selectedEntries.map((s) => s.staffName).join(', ')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleBulkAuthorize}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white text-[#1E3A8A] hover:bg-[#EFF6FF] text-xs font-bold cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A]" />
                    <span>Tandai Hadir Manual (Otorisasi)</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBulkLeave}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Setujui Izin / Cuti</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSendWhatsAppBroadcast}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>Kirim Notifikasi WA</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-white/25 hover:bg-white/10 text-xs font-medium text-[#DBEAFE] cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Batal Pilih (Esc)</span>
                  </button>
                </div>
              </section>
            )}

            {/* VIEW MODE: TABEL vs KALENDER STAF */}
            {viewMode === 'calendar' ? (
              <section className="bg-white rounded-2xl border border-[#E2E8F0] shadow-xs overflow-hidden">
                <div className="px-5 py-4 bg-[#F8FAFC] border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0F172A]">
                      Kalender Roster Mingguan Staf
                    </h3>
                    <p className="text-xs text-[#64748B]">
                      Klik salah satu sel untuk mengajukan tukar shift staf
                      terkait.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                    <span className="px-2.5 py-1 rounded-lg bg-[#EFF6FF] border border-[#DBEAFE] text-[#1E3A8A]">
                      Pagi (06-14)
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#2563EB] text-white">
                      Siang (14-22)
                    </span>
                    <span className="px-2.5 py-1 rounded-lg bg-[#1E3A8A] text-white">
                      Malam (22-06)
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] font-bold uppercase tracking-wider border-b border-[#E2E8F0]">
                        <th className="py-3 px-4 min-w-[200px]">Karyawan</th>
                        {WEEKDAYS.map((day) => (
                          <th key={day} className="py-3 px-2.5 text-center">
                            {day}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {filteredShifts.map((staff) => (
                        <tr key={staff.id} className="hover:bg-[#F8FAFC]">
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <div className="w-8 h-8 rounded-full bg-[#EFF6FF] text-[#1E3A8A] font-bold flex items-center justify-center shrink-0">
                                {staff.initials}
                              </div>
                              <div className="min-w-0">
                                <p className="font-bold text-[#0F172A] truncate">
                                  {staff.staffName}
                                </p>
                                <p className="text-[11px] text-[#64748B] truncate">
                                  {staff.roleTitle}
                                </p>
                              </div>
                            </div>
                          </td>
                          {WEEKDAYS.map((day) => {
                            const period = staff.weeklyDays[day];
                            const pill = getPeriodBadgeMeta(period);
                            return (
                              <td key={day} className="py-2.5 px-2 text-center">
                                <button
                                  type="button"
                                  onClick={() => openSwapForStaff(staff)}
                                  className={`w-full py-1.5 px-2 rounded-lg text-[11px] font-bold font-mono-tabular transition-transform hover:scale-[1.02] cursor-pointer ${pill.classes}`}
                                >
                                  <div>{pill.short}</div>
                                  <div className="text-[10px] opacity-80">
                                    {pill.hours}
                                  </div>
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ) : (
              /* MAIN SPLIT CONTENT AREA */
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                {/* LEFT COLUMN: GROUPED SHIFT TABLES */}
                <div
                  className={
                    selectedIds.length > 0
                      ? 'lg:col-span-8 space-y-4'
                      : 'lg:col-span-12 space-y-4'
                  }
                >
                  {filteredShifts.length === 0 ? (
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center space-y-2">
                      <p className="text-sm font-bold text-[#0F172A]">
                        Tidak ada staf yang cocok dengan filter ini
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setShiftFilter('all');
                        }}
                        className="text-xs font-bold text-[#2563EB] hover:underline cursor-pointer"
                      >
                        Reset Filter Pencarian
                      </button>
                    </div>
                  ) : (
                    <>
                      {renderShiftGroupCard(
                        'siang',
                        'Shift Siang (14:00 - 22:00 WIB)',
                        'Kasir aktif & pengiriman pesanan sore',
                        'Sedang Berlangsung',
                        true,
                        Sun,
                        groupedShifts.siang
                      )}
                      {renderShiftGroupCard(
                        'pagi',
                        'Shift Pagi (06:00 - 14:00 WIB)',
                        'Pembukaan toko & penataan barang pagi',
                        'Selesai Bertugas',
                        false,
                        Sunrise,
                        groupedShifts.pagi
                      )}
                      {renderShiftGroupCard(
                        'malam',
                        'Shift Malam / Jaga Toko (22:00 - 06:00 WIB)',
                        'Keamanan toko 24 jam & penerimaan suplai malam',
                        'Mulai 22:00 WIB',
                        false,
                        Moon,
                        groupedShifts.malam
                      )}

                      {groupedShifts.off.length > 0 && (
                        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4 shadow-xs">
                          <div className="flex items-center justify-between gap-2 mb-3">
                            <h3 className="font-display text-sm font-bold text-[#0F172A]">
                              Karyawan Izin / Libur Rutin (
                              {groupedShifts.off.length})
                            </h3>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {groupedShifts.off.map((staff) => (
                              <div
                                key={staff.id}
                                className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center justify-between gap-2"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <input
                                    type="checkbox"
                                    checked={selectedIds.includes(staff.id)}
                                    onChange={() => toggleSelectOne(staff.id)}
                                    aria-label={`Pilih ${staff.staffName}`}
                                    className="w-4 h-4 rounded border-[#CBD5E1] text-[#2563EB]"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-[#0F172A] truncate">
                                      {staff.staffName}
                                    </p>
                                    <p className="text-[11px] text-[#64748B] truncate">
                                      {staff.clockInNote}
                                    </p>
                                  </div>
                                </div>
                                <span className="px-2 py-0.5 rounded-full bg-white border border-[#E2E8F0] text-[10px] font-bold text-[#64748B] shrink-0">
                                  Libur/Izin
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* RIGHT STICKY DRAWER: AKSI MASSAL (appears when selectedIds.length > 0) */}
                {selectedIds.length > 0 && (
                  <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-[152px]">
                    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="font-display text-base font-bold text-[#1E3A8A] inline-flex items-center gap-2">
                          <SlidersHorizontal
                            className="w-4 h-4 text-[#2563EB]"
                            aria-hidden="true"
                          />
                          <span>Aksi Massal</span>
                        </h2>
                        <span className="px-2.5 py-0.5 rounded-full bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] text-[11px] font-bold">
                          {selectedIds.length} Staf Aktif
                        </span>
                      </div>

                      {/* Selected Staff Chips */}
                      <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-2.5">
                        <p className="text-[11px] font-bold text-[#64748B]">
                          Staf Terpilih:
                        </p>
                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                          {selectedEntries.map((staff) => (
                            <span
                              key={staff.id}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white border border-[#E2E8F0] text-[11px] font-semibold text-[#1E3A8A]"
                            >
                              <User className="w-3 h-3 text-[#2563EB]" />
                              <span>{staff.staffName}</span>
                            </span>
                          ))}
                        </div>
                        <div className="pt-2 border-t border-[#E2E8F0] flex items-center justify-between text-[11px] text-[#64748B]">
                          <span>
                            Total Jam Kerja:{' '}
                            <strong className="text-[#0F172A] font-mono-tabular">
                              {selectedEntries.length * 8} Jam
                            </strong>
                          </span>
                          <button
                            type="button"
                            onClick={() => setSelectedIds([])}
                            className="font-bold text-[#2563EB] hover:underline cursor-pointer"
                          >
                            Reset
                          </button>
                        </div>
                      </div>

                      {/* Form: Reassign Shift */}
                      <form
                        onSubmit={handleApplyBulkReassign}
                        className="space-y-3"
                      >
                        <div className="space-y-1">
                          <label
                            htmlFor="bulk-target-shift"
                            className="text-xs font-bold text-[#0F172A]"
                          >
                            Pindahkan ke Shift Baru
                          </label>
                          <select
                            id="bulk-target-shift"
                            value={bulkTargetShift}
                            onChange={(e) =>
                              setBulkTargetShift(
                                e.target.value as
                                  | 'pagi'
                                  | 'siang'
                                  | 'malam'
                                  | 'off'
                                  | 'lembur'
                              )
                            }
                            className="w-full h-10 px-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] text-xs font-semibold text-[#0F172A]"
                          >
                            <option value="malam">
                              Shift Malam (22:00 - 06:00 WIB)
                            </option>
                            <option value="pagi">
                              Shift Pagi (06:00 - 14:00 WIB)
                            </option>
                            <option value="siang">
                              Shift Siang (14:00 - 22:00 WIB)
                            </option>
                            <option value="off">
                              Libur / Hari Bebas Tugas (Day Off)
                            </option>
                            <option value="lembur">
                              Perpanjang Lembur (+2 Jam)
                            </option>
                          </select>
                        </div>

                        <div className="space-y-1">
                          <label
                            htmlFor="bulk-shift-reason"
                            className="text-xs font-bold text-[#0F172A]"
                          >
                            Alasan Penyesuaian Jadwal
                          </label>
                          <textarea
                            id="bulk-shift-reason"
                            rows={2}
                            value={bulkReason}
                            onChange={(e) => setBulkReason(e.target.value)}
                            placeholder="Contoh: Lonjakan pesanan sembako online malam hari..."
                            className="w-full p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] focus:border-[#2563EB] text-xs text-[#0F172A] resize-none focus:outline-none"
                          />
                        </div>

                        <Button
                          type="submit"
                          variant="primary"
                          size="md"
                          fullWidth
                          leftIcon={<Save className="w-4 h-4" />}
                        >
                          Terapkan Perubahan Shift
                        </Button>
                      </form>

                      <div className="border-t border-[#E2E8F0] pt-3 space-y-2.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-bold text-[#0F172A]">
                            Broadcast Notifikasi WhatsApp
                          </span>
                          <span className="text-[11px] font-semibold text-[#16A34A]">
                            Terkoneksi
                          </span>
                        </div>
                        <select
                          aria-label="Template pesan WhatsApp shift"
                          value={selectedWaTemplateId}
                          onChange={(e) =>
                            setSelectedWaTemplateId(e.target.value)
                          }
                          className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs text-[#0F172A]"
                        >
                          {WA_SHIFT_TEMPLATES.map((tpl) => (
                            <option key={tpl.id} value={tpl.id}>
                              {tpl.label}
                            </option>
                          ))}
                        </select>
                        <div className="p-2.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-[11px] text-[#475569] leading-relaxed">
                          {activeWaTemplate.body.replace(
                            '{Nama_Staf}',
                            selectedEntries[0]?.staffName ?? 'Rekan'
                          )}
                        </div>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          fullWidth
                          leftIcon={<Send className="w-3.5 h-3.5" />}
                          onClick={handleSendWhatsAppBroadcast}
                        >
                          Kirim Pesan ke {selectedEntries.length} Nomor WhatsApp
                        </Button>
                      </div>
                    </div>

                    <div className="bg-[#EFF6FF] rounded-2xl border border-[#DBEAFE] p-4 flex items-start gap-3">
                      <Lightbulb
                        className="w-5 h-5 text-[#2563EB] shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-xs font-bold text-[#1E3A8A]">
                          Otorisasi Presensi Massal
                        </p>
                        <p className="text-[11px] text-[#475569] mt-0.5 leading-relaxed">
                          Gunakan tombol <strong>Tandai Hadir Manual</strong> di
                          bar atas jika mesin absen kasir sedang terkendala
                          teknis.
                        </p>
                      </div>
                    </div>
                  </aside>
                )}
              </section>
            )}
          </>
        )}

        {/* Weekly Analytics & Audit Log Compliance Footer Card */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-4 sm:p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h4 className="font-display text-sm sm:text-base font-bold text-[#0F172A]">
                  Kedisiplinan &amp; Kehadiran Mingguan ({kpi.punctualityPct}%)
                </h4>
                <p className="text-xs text-[#64748B] mt-0.5">
                  {kpi.clockedInCount} dari {kpi.activeCount} jadwal hari ini
                  terverifikasi masuk · Toleransi terlambat{' '}
                  {shiftRules.lateToleranceMinutes} menit.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<Download className="w-3.5 h-3.5" />}
                onClick={handleExportCsv}
              >
                Ekspor Rekap (.CSV)
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                leftIcon={<Settings className="w-3.5 h-3.5" />}
                onClick={() => setRulesModalOpen(true)}
              >
                Aturan Jam
              </Button>
            </div>
          </div>

          <div className="lg:col-span-5 bg-[#EFF6FF] rounded-2xl border border-[#DBEAFE] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-white border border-[#DBEAFE] text-[#2563EB] flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-bold text-[#1E3A8A]">
                  Log Audit &amp; Keamanan Jadwal
                </p>
                <p className="text-[11px] text-[#475569] mt-0.5">
                  {shiftAuditLogs.length} aktivitas perpindahan shift &amp;
                  otorisasi tercatat resmi.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAuditModalOpen(true)}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#2563EB] hover:underline shrink-0 cursor-pointer"
            >
              <span>Lihat Riwayat Log</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </section>
      </main>

      {/* Modals */}
      <ShiftSwapModal
        open={swapModalOpen}
        onClose={() => setSwapModalOpen(false)}
        requesterName={swapRequester?.name ?? profile.fullName}
        requesterShiftLabel={
          swapRequester?.shiftLabel ??
          `${selfAttendance.shiftLabel} (${selfAttendance.scheduleHours})`
        }
        outletName={outletName}
        staffShifts={staffShifts}
        swapRequests={shiftSwapRequests}
        canApproveRequests={profile.role === 'Admin (Owner)'}
        onSubmitSwap={(payload) => {
          submitShiftSwapRequest(payload);
          setStatusFeedback({
            tone: 'success',
            text: `Permohonan tukar shift dengan ${payload.targetPeerName} berhasil dikirim ke Admin.`,
          });
        }}
        onResolveSwap={(requestId, status, note) => {
          resolveShiftSwapRequest(requestId, status, note);
          setStatusFeedback({
            tone: status === 'approved' ? 'success' : 'info',
            text: `Status pengajuan tukar shift diperbarui menjadi ${status.toUpperCase()}.`,
          });
        }}
      />

      <AddShiftModal
        open={addShiftModalOpen}
        onClose={() => setAddShiftModalOpen(false)}
        defaultPeriod={addShiftDefaultPeriod}
        outletName={outletName}
        onSave={(payload) => {
          const created = addStaffShift(payload);
          setStatusFeedback({
            tone: 'success',
            text: `Jadwal ${created.staffName} (${created.scheduleTime}) berhasil ditambahkan.`,
          });
        }}
      />

      <ShiftRulesModal
        open={rulesModalOpen}
        onClose={() => setRulesModalOpen(false)}
        rules={shiftRules}
        onSaveRules={(next) => {
          updateShiftRules(next);
          setStatusFeedback({
            tone: 'success',
            text: `Aturan toleransi (${next.lateToleranceMinutes} mnt) dan radius GPS (${next.gpsRadiusMeters}m) disimpan.`,
          });
        }}
        onApplyPreset={(preset) => {
          applyShiftPreset(preset);
          setStatusFeedback({
            tone: 'success',
            text:
              preset === '2shift'
                ? 'Template 2 Shift Operasional (Pagi & Siang) diterapkan.'
                : 'Template 3 Shift 24 Jam (7 Staf) diterapkan.',
          });
        }}
      />

      {/* Detail Presensi Staf Modal */}
      <Modal
        open={detailShiftEntry !== null}
        onClose={() => setDetailShiftEntry(null)}
        title={detailShiftEntry ? `Detail Presensi · ${detailShiftEntry.staffName}` : ''}
        description={detailShiftEntry?.roleTitle}
        size="md"
      >
        {detailShiftEntry && (
          <div className="space-y-4 text-xs">
            <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] grid grid-cols-2 gap-3">
              <div>
                <span className="text-[#64748B]">Jam Jadwal</span>
                <p className="font-bold font-mono-tabular text-[#0F172A] mt-0.5">
                  {detailShiftEntry.scheduleTime} WIB
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">Nomor WhatsApp</span>
                <p className="font-bold font-mono-tabular text-[#0F172A] mt-0.5">
                  {detailShiftEntry.phone}
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">Absen Masuk</span>
                <p className="font-bold font-mono-tabular text-[#2563EB] mt-0.5">
                  {detailShiftEntry.clockInTime ?? 'Belum tap masuk'}
                </p>
              </div>
              <div>
                <span className="text-[#64748B]">Absen Pulang</span>
                <p className="font-bold font-mono-tabular text-[#0F172A] mt-0.5">
                  {detailShiftEntry.clockOutTime ?? '-- : --'}
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <p className="font-bold text-[#0F172A]">
                Jadwal Mingguan ({detailShiftEntry.staffName})
              </p>
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS.map((day) => {
                  const p = detailShiftEntry.weeklyDays[day];
                  const pill = getPeriodBadgeMeta(p);
                  return (
                    <div
                      key={day}
                      className={`p-1.5 rounded-lg text-center ${pill.classes}`}
                    >
                      <p className="text-[10px] font-bold">{day}</p>
                      <p className="text-[10px] font-mono-tabular">{pill.short}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
              {detailShiftEntry.attendanceStatus === 'absent' && (
                <Button
                  type="button"
                  variant="primary"
                  size="sm"
                  leftIcon={<Check className="w-3.5 h-3.5" />}
                  onClick={() => {
                    authorizeSingleAttendance(detailShiftEntry.id);
                    setDetailShiftEntry(null);
                  }}
                >
                  Otorisasi Hadir Manual
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
                onClick={() => {
                  const target = detailShiftEntry;
                  setDetailShiftEntry(null);
                  openSwapForStaff(target);
                }}
              >
                Tukar Shift
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Audit Log Modal */}
      <Modal
        open={auditModalOpen}
        onClose={() => setAuditModalOpen(false)}
        title="Riwayat Log Audit Jadwal & Presensi"
        description="Seluruh perubahan jadwal shift, otorisasi manual, dan persetujuan tukar shift."
        size="lg"
      >
        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
          {shiftAuditLogs.map((log) => (
            <div
              key={log.id}
              className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#0F172A]">
                  {log.actionTitle}
                </span>
                <span className="text-[11px] font-mono-tabular text-[#64748B]">
                  {log.timestampLabel}
                </span>
              </div>
              <p className="text-xs text-[#475569]">{log.detail}</p>
              <p className="text-[11px] text-[#2563EB] font-semibold">
                Oleh: {log.actorName}
              </p>
            </div>
          ))}
        </div>
      </Modal>

      {/* Clear Schedule Confirm Modal */}
      <Modal
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        title="Kosongkan Jadwal Shift Hari Ini?"
        description="Daftar shift harian akan dikosongkan agar Anda dapat menyusun ulang dari awal atau mencoba tampilan Empty State."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setClearConfirmOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="md"
              leftIcon={<Trash2 className="w-4 h-4" />}
              onClick={() => {
                clearAllShifts();
                setSelectedIds([]);
                setClearConfirmOpen(false);
              }}
            >
              Kosongkan Jadwal
            </Button>
          </>
        }
      >
        <Alert variant="warning">
          Anda dapat memulihkan jadwal kapan saja melalui tombol{' '}
          <strong>Salin dari Minggu Lalu</strong> atau{' '}
          <strong>Gunakan Template Shift</strong>.
        </Alert>
      </Modal>

      {/* Logout Confirm Modal */}
      <Modal
        open={logoutModalOpen}
        onClose={() => setLogoutModalOpen(false)}
        title="Keluar dari Sesi Kasir?"
        description="Pastikan pencatatan absensi shift dan serah terima laci kasir telah selesai."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="md"
              onClick={() => setLogoutModalOpen(false)}
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              size="md"
              leftIcon={<LogOut className="w-4 h-4" />}
              onClick={() => {
                setLogoutModalOpen(false);
                resetAllDemoState();
              }}
            >
              Keluar Akun
            </Button>
          </>
        }
      >
        <p className="text-xs text-[#64748B]">
          Anda akan diarahkan kembali ke halaman Login WARUNG POS.
        </p>
      </Modal>

      <footer className="bg-white border-t border-[#E2E8F0] mt-8">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <div className="inline-flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#2563EB]" aria-hidden="true" />
            <span>WARUNG POS · Manajemen Shift &amp; Presensi Karyawan</span>
          </div>
          <span>© 2026 WARUNG POS Indonesia</span>
        </div>
      </footer>
    </div>
  );
};

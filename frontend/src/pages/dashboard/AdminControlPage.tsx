import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Crown,
  Edit3,
  Eye,
  Lock,
  LogOut,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { usePosFlow } from '@/src/context/PosFlowContext';
import { api, apiFetch, ApiError } from '@/src/lib/api';
import { OutletItem, OutletStatus, PosProduct } from '@/src/types/pos';
import { BrandLogo } from '@/src/components/auth/BrandLogo';
import { Button } from '@/src/components/ui/Button';
import { Alert } from '@/src/components/ui/Alert';
import { Input } from '@/src/components/ui/Input';
import { Modal } from '@/src/components/ui/Modal';
import { formatRupiah } from '@/src/utils/validation';
import { useNetworkStatus } from '@/src/hooks/useNetworkStatus';
import { NetworkStatusIndicator } from '@/src/components/dashboard/NetworkStatusIndicator';

type AdminTab = 'staff' | 'outlets' | 'catalog' | 'audit';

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

/** Anggota workspace dari GET /team/members (respons TeamMemberResource). */
interface BackendTeamMember {
  id: number;
  role: string;
  role_label: string;
  status: string;
  joined_at?: string | null;
  user: { id: number; name: string; email: string };
}

/** Undangan workspace dari GET /team/invitations (respons TeamInvitationResource). */
interface BackendTeamInvitation {
  code: string;
  email: string;
  role: string;
  role_label: string;
  status: string;
  expires_at?: string | null;
  inviter?: { name?: string } | null;
}

/** Baris audit backend dari GET /audit-logs (respons AuditLogResource). */
interface BackendAuditLog {
  id: number;
  action: string;
  description?: string | null;
  created_at?: string | null;
  user?: { name?: string; email?: string } | null;
}

/** Pilihan role yang boleh diberikan aktor (backend: TeamRole::assignableBy, owner tidak termasuk). */
const TEAM_ROLE_OPTIONS: { value: string; label: string }[] = [
  { value: 'admin', label: 'Admin' },
  { value: 'manager', label: 'Manager' },
  { value: 'finance', label: 'Finance' },
  { value: 'purchasing', label: 'Purchasing' },
  { value: 'inventory', label: 'Inventory' },
  { value: 'cashier', label: 'Kasir' },
  { value: 'auditor', label: 'Auditor' },
  { value: 'member', label: 'Member' },
];

const PERMISSION_MATRIX = [
  { feature: 'Mesin Kasir POS & Cetak Struk', admin: true, karyawan: true },
  { feature: 'Pesanan Online & Persiapan Barang', admin: true, karyawan: true },
  { feature: 'Lihat & Cari Stok Produk', admin: true, karyawan: true },
  { feature: 'Absensi Shift Mandiri & Ajukan Tukar Shift', admin: true, karyawan: true },
  { feature: 'Laporan Keuangan, Laba Bersih & Ekspor', admin: true, karyawan: false },
  { feature: 'Edit Harga Jual, Modal & Hapus Produk', admin: true, karyawan: false },
  { feature: 'Kelola Semua Cabang / Outlet', admin: true, karyawan: false },
  { feature: 'Tambah, Edit & Hapus Akun Karyawan', admin: true, karyawan: false },
  { feature: 'Setujui / Tolak Pengajuan Tukar Shift', admin: true, karyawan: false },
  { feature: 'Pengaturan Pajak, Printer, PIN & Reset Data', admin: true, karyawan: false },
];

export const AdminControlPage: React.FC = () => {
  const {
    profile,
    outlets,
    products,
    customers,
    onlineOrders,
    shiftAuditLogs,
    stockMutations,
    updateOutlet,
    updateProduct,
    navigate,
    resetAllDemoState,
  } = usePosFlow();
  const network = useNetworkStatus();

  const [activeTab, setActiveTab] = useState<AdminTab>('staff');
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [productSearch, setProductSearch] = useState('');

  // Data tim dari backend (GET /team/members + /team/invitations)
  const [teamMembers, setTeamMembers] = useState<BackendTeamMember[]>([]);
  const [teamInvitations, setTeamInvitations] = useState<BackendTeamInvitation[]>([]);
  const [teamLoading, setTeamLoading] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [invitationError, setInvitationError] = useState<string | null>(null);
  const [auditLogs, setAuditLogs] = useState<BackendAuditLog[]>([]);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);
  const [auditActionFilter, setAuditActionFilter] = useState('');

  // Staff invite/role-change modal state
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingMember, setEditingMember] = useState<BackendTeamMember | null>(null);
  const [staffEmail, setStaffEmail] = useState('');
  const [staffRole, setStaffRole] = useState<string>('cashier');

  // Outlet edit modal state
  const [editingOutlet, setEditingOutlet] = useState<OutletItem | null>(null);
  const [outletName, setOutletName] = useState('');
  const [outletPhone, setOutletPhone] = useState('');
  const [outletAddress, setOutletAddress] = useState('');
  const [outletHours, setOutletHours] = useState('');
  const [outletStatus, setOutletStatus] = useState<OutletStatus>('active');

  // Product quick edit modal state
  const [editingProduct, setEditingProduct] = useState<PosProduct | null>(null);
  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodCost, setProdCost] = useState('');
  const [prodStock, setProdStock] = useState('');

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const loadTeamData = useCallback(async () => {
    setTeamLoading(true);
    const [membersRes, invitationsRes] = await Promise.allSettled([
      apiFetch<{ data?: BackendTeamMember[] }>('/team/members'),
      apiFetch<{ data?: BackendTeamInvitation[] }>('/team/invitations'),
    ]);

    if (membersRes.status === 'fulfilled') {
      setTeamMembers(membersRes.value.data ?? []);
      setTeamError(null);
    } else {
      setTeamError(
        membersRes.reason instanceof ApiError
          ? membersRes.reason.message
          : 'Gagal memuat anggota workspace dari server.'
      );
    }

    if (invitationsRes.status === 'fulfilled') {
      setTeamInvitations(invitationsRes.value.data ?? []);
      setInvitationError(null);
    } else {
      setTeamInvitations([]);
      setInvitationError(
        invitationsRes.reason instanceof ApiError
          ? invitationsRes.reason.message
          : 'Gagal memuat undangan workspace.'
      );
    }

    setTeamLoading(false);
  }, []);

  useEffect(() => {
    void loadTeamData();
  }, [loadTeamData]);

  const loadAuditLogs = useCallback(async () => {
    setAuditLoading(true);
    try {
      const query = auditActionFilter
        ? `?per_page=25&action=${encodeURIComponent(auditActionFilter)}`
        : '?per_page=25';
      const res = await apiFetch<{ data?: BackendAuditLog[] }>(`/audit-logs${query}`);
      setAuditLogs(res.data ?? []);
      setAuditError(null);
    } catch (error) {
      setAuditLogs([]);
      setAuditError(
        error instanceof ApiError
          ? error.message
          : 'Gagal memuat audit log dari server.'
      );
    } finally {
      setAuditLoading(false);
    }
  }, [auditActionFilter]);

  useEffect(() => {
    if (activeTab === 'audit') {
      void loadAuditLogs();
    }
  }, [activeTab, loadAuditLogs]);

  const isAdmin = profile.role === 'Admin (Owner)';
  const userInitials = getInitials(profile.fullName);

  const totalInventoryValue = useMemo(
    () => products.reduce((acc, p) => acc + p.price * p.stock, 0),
    [products]
  );

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        p.categoryLabel.toLowerCase().includes(q)
    );
  }, [products, productSearch]);

  const openAddStaff = () => {
    setEditingMember(null);
    setStaffEmail('');
    setStaffRole('cashier');
    setStaffModalOpen(true);
  };

  const openEditStaff = (member: BackendTeamMember) => {
    setEditingMember(member);
    setStaffEmail(member.user.email);
    setStaffRole(member.role);
    setStaffModalOpen(true);
  };

  const handleSaveStaff = (e: React.FormEvent) => {
    e.preventDefault();
    void (async () => {
      try {
        if (editingMember) {
          await api.patch(`/team/members/${editingMember.user.id}`, { role: staffRole });
          showToast(`Role ${editingMember.user.name} berhasil diubah.`);
        } else {
          if (!staffEmail.trim()) return;
          await api.post('/team/invitations', {
            email: staffEmail.trim(),
            role: staffRole,
          });
          showToast(`Undangan berhasil dikirim ke ${staffEmail.trim()}.`);
        }
        setStaffModalOpen(false);
        await loadTeamData();
      } catch (error) {
        showToast(
          error instanceof ApiError
            ? error.message
            : 'Perubahan anggota gagal disimpan ke server. Silakan coba lagi.'
        );
      }
    })();
  };

  const handleRemoveMember = (member: BackendTeamMember) => {
    void (async () => {
      try {
        await api.delete(`/team/members/${member.user.id}`);
        showToast(`Akun ${member.user.name} dikeluarkan dari workspace.`);
        await loadTeamData();
      } catch (error) {
        showToast(
          error instanceof ApiError
            ? error.message
            : 'Gagal mengeluarkan anggota dari workspace. Silakan coba lagi.'
        );
      }
    })();
  };

  const handleCancelInvitation = (invitation: BackendTeamInvitation) => {
    void (async () => {
      try {
        await api.delete(`/team/invitations/${encodeURIComponent(invitation.code)}`);
        showToast(`Undangan ke ${invitation.email} dibatalkan.`);
        await loadTeamData();
      } catch (error) {
        showToast(
          error instanceof ApiError
            ? error.message
            : 'Gagal membatalkan undangan. Silakan coba lagi.'
        );
      }
    })();
  };

  const openEditOutlet = (o: OutletItem) => {
    setEditingOutlet(o);
    setOutletName(o.name);
    setOutletPhone(o.phone);
    setOutletAddress(o.address);
    setOutletHours(o.operatingHours ?? '07:00 - 21:00 WIB');
    setOutletStatus(o.status);
  };

  const handleSaveOutlet = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingOutlet || !outletName.trim()) return;
    updateOutlet(editingOutlet.id, {
      name: outletName.trim(),
      phone: outletPhone.trim(),
      address: outletAddress.trim(),
      operatingHours: outletHours.trim(),
      status: outletStatus,
    });
    showToast(`Cabang "${outletName.trim()}" berhasil diperbarui.`);
    setEditingOutlet(null);
  };

  const openEditProduct = (p: PosProduct) => {
    setEditingProduct(p);
    setProdName(p.name);
    setProdPrice(String(p.price));
    setProdCost(String(p.costPrice ?? Math.round(p.price * 0.85)));
    setProdStock(String(p.stock));
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct) return;
    void (async () => {
      try {
        await updateProduct(editingProduct.id, {
          name: prodName.trim() || editingProduct.name,
          price: Math.max(0, Number(prodPrice) || 0),
          costPrice: Math.max(0, Number(prodCost) || 0),
          stock: Math.max(0, Number(prodStock) || 0),
        });
        showToast(`Produk "${prodName.trim()}" berhasil diperbarui.`);
        setEditingProduct(null);
      } catch (error) {
        showToast(
          error instanceof ApiError
            ? error.message
            : 'Perubahan produk gagal disimpan ke server. Silakan coba lagi.'
        );
      }
    })();
  };

  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white border border-[#E2E8F0] rounded-2xl p-6 shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-display text-xl font-bold text-[#0F172A]">
            Akses Khusus Admin (Owner)
          </h1>
          <p className="text-sm text-[#64748B]">
            Halaman Panel Kontrol Admin hanya dapat diakses oleh akun dengan role{' '}
            <strong>Admin (Owner)</strong>. Role Anda saat ini adalah <strong>{profile.role}</strong>.
          </p>
          <Button type="button" variant="primary" onClick={() => navigate('dashboard')}>
            Kembali ke Dashboard
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-[#64748B] hover:text-[#0F172A] hover:bg-[#F1F5F9] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Dashboard</span>
            </button>
            <div className="h-5 w-px bg-[#E2E8F0] hidden sm:block" />
            <BrandLogo size="sm" tone="dark" />
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <NetworkStatusIndicator network={network} />

            <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1E3A8A] text-white text-xs font-bold">
              <Crown className="w-3.5 h-3.5 text-[#FDE047]" />
              Mode Admin (Owner)
            </span>

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#E2E8F0]">
              <div className="w-8 h-8 rounded-full bg-[#1E3A8A] text-white text-xs font-bold flex items-center justify-center">
                {userInitials}
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-[#0F172A]">{profile.fullName}</p>
                <p className="text-[11px] text-[#2563EB] font-semibold">{profile.role}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={resetAllDemoState}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E8F0] text-xs font-semibold text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Toast */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium border border-white/10">
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Hero Banner */}
        <div className="bg-gradient-to-r from-[#1E3A8A] to-[#2563EB] rounded-2xl p-5 sm:p-6 text-white shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/15 text-xs font-bold">
              <Crown className="w-3.5 h-3.5 text-[#FDE047]" />
              <span>Akses Penuh Pemilik Usaha</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
              Panel Kontrol Admin (Owner)
            </h1>
            <p className="text-sm text-blue-100 max-w-2xl">
              Pantau dan edit seluruh data warung dari satu tempat: akun karyawan, semua cabang outlet, harga &amp; stok produk, hingga log audit aktivitas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<UserPlus className="w-4 h-4" />}
              onClick={openAddStaff}
            >
              Tambah Karyawan
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<Plus className="w-4 h-4" />}
              onClick={() => navigate('onboarding/create-outlet')}
            >
              Tambah Cabang
            </Button>
          </div>
        </div>

        {/* 4 Global Overview KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Total Cabang / Outlet</span>
              <Building2 className="w-4 h-4 text-[#2563EB]" />
            </div>
            <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
              {outlets.length} Cabang
            </p>
            <p className="text-xs text-[#16A34A] font-medium mt-1">
              {outlets.filter((o) => o.status === 'active').length} aktif beroperasi
            </p>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Total Akun Staf</span>
              <Users className="w-4 h-4 text-[#2563EB]" />
            </div>
            <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
              {teamMembers.length} Orang
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              {teamMembers.filter((m) => m.role === 'owner' || m.role === 'admin').length} Admin •{' '}
              {teamMembers.filter((m) => m.role !== 'owner' && m.role !== 'admin').length} Karyawan
            </p>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Estimasi Aset Stok</span>
              <Package className="w-4 h-4 text-[#2563EB]" />
            </div>
            <p className="font-display text-2xl font-extrabold text-[#1E3A8A] font-mono-tabular mt-1">
              {formatRupiah(totalInventoryValue)}
            </p>
            <p className="text-xs text-[#64748B] mt-1">{products.length} SKU produk terdaftar</p>
          </div>

          <div className="bg-white rounded-xl border border-[#E2E8F0] p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">Pelanggan &amp; Order</span>
              <Activity className="w-4 h-4 text-[#2563EB]" />
            </div>
            <p className="font-display text-2xl font-extrabold text-[#0F172A] font-mono-tabular mt-1">
              {customers.length} Member
            </p>
            <p className="text-xs text-[#64748B] mt-1">
              {onlineOrders.length} pesanan online tercatat
            </p>
          </div>
        </div>

        {/* Admin Sub-Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EFF6FF] rounded-xl border border-[#DBEAFE]">
          {[
            { id: 'staff', label: 'Manajemen Karyawan & Role', icon: <Users className="w-4 h-4" /> },
            { id: 'outlets', label: 'Kelola Semua Cabang', icon: <Store className="w-4 h-4" /> },
            { id: 'catalog', label: 'Edit Harga & Stok Global', icon: <Package className="w-4 h-4" /> },
            { id: 'audit', label: 'Log Aktivitas & Hak Akses', icon: <ShieldCheck className="w-4 h-4" /> },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as AdminTab)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-white text-[#1E3A8A] shadow-xs border border-[#DBEAFE]'
                  : 'text-[#64748B] hover:text-[#0F172A] hover:bg-white/60'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* TAB 1: MANAJEMEN KARYAWAN & ROLE */}
        {activeTab === 'staff' && (
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Daftar Akun Admin &amp; Karyawan
                </h2>
                <p className="text-xs text-[#64748B]">
                  Admin dapat mengundang anggota baru, mengubah role, atau mengeluarkan anggota dari
                  workspace.
                </p>
              </div>
              <Button
                type="button"
                variant="primary"
                size="sm"
                leftIcon={<UserPlus className="w-4 h-4" />}
                onClick={openAddStaff}
              >
                Undang Karyawan
              </Button>
            </div>

            {teamError && (
              <div className="px-5 pt-4">
                <Alert variant="danger" title="Gagal memuat anggota">
                  {teamError}
                </Alert>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[700px]">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider border-b border-[#E2E8F0]">
                    <th className="py-3 px-4">Nama &amp; Bergabung</th>
                    <th className="py-3 px-4">Kontak</th>
                    <th className="py-3 px-4">Role Akses</th>
                    <th className="py-3 px-4 text-center">Aksi Admin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-xs">
                  {teamLoading && teamMembers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 px-4 text-center text-[#64748B]">
                        Memuat anggota workspace…
                      </td>
                    </tr>
                  ) : teamMembers.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-6 px-4 text-center text-[#64748B]">
                        Belum ada anggota workspace.
                      </td>
                    </tr>
                  ) : (
                    teamMembers.map((member) => (
                      <tr key={member.id} className="hover:bg-[#F8FAFC] transition-colors">
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-3">
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ${
                                member.role === 'owner' || member.role === 'admin'
                                  ? 'bg-[#1E3A8A] text-white'
                                  : 'bg-[#EFF6FF] text-[#2563EB] border border-[#DBEAFE]'
                              }`}
                            >
                              {getInitials(member.user.name)}
                            </div>
                            <div>
                              <p className="font-bold text-[#0F172A]">{member.user.name}</p>
                              <p className="text-[11px] text-[#64748B]">
                                Bergabung{' '}
                                {member.joined_at
                                  ? new Date(member.joined_at).toLocaleDateString('id-ID')
                                  : '-'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <p className="font-semibold text-[#0F172A]">{member.user.email}</p>
                          <p className="text-[11px] text-[#64748B] capitalize">{member.status}</p>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold ${
                              member.role === 'owner' || member.role === 'admin'
                                ? 'bg-[#1E3A8A] text-white'
                                : 'bg-[#EFF6FF] text-[#2563EB]'
                            }`}
                          >
                            {member.role === 'owner' && (
                              <Crown className="w-3 h-3 text-[#FDE047]" />
                            )}
                            {member.role_label}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          <div className="inline-flex items-center gap-1.5">
                            {member.role !== 'owner' && (
                              <>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                                  onClick={() => openEditStaff(member)}
                                >
                                  Ubah Role
                                </Button>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveMember(member)}
                                  className="p-2 rounded-lg text-[#DC2626] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                                  title="Keluarkan dari Workspace"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="p-5 border-t border-[#E2E8F0]">
              <h3 className="font-display text-sm font-bold text-[#0F172A]">
                Undangan yang Dikirim
              </h3>
              {invitationError ? (
                <p className="text-xs text-[#991B1B] mt-2">{invitationError}</p>
              ) : teamInvitations.length === 0 ? (
                <p className="text-xs text-[#64748B] mt-2">Belum ada undangan workspace.</p>
              ) : (
                <ul className="mt-3 space-y-2">
                  {teamInvitations.map((invitation) => (
                    <li
                      key={invitation.code}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] px-3.5 py-2.5 text-xs"
                    >
                      <span>
                        <span className="font-semibold text-[#0F172A]">{invitation.email}</span>{' '}
                        <span className="text-[#64748B]">
                          · {invitation.role_label} · {invitation.status}
                          {invitation.expires_at
                            ? ` · berakhir ${new Date(invitation.expires_at).toLocaleDateString('id-ID')}`
                            : ''}
                        </span>
                      </span>
                      {invitation.status === 'pending' && (
                        <button
                          type="button"
                          onClick={() => handleCancelInvitation(invitation)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#FECACA] text-[#991B1B] font-semibold hover:bg-[#FEF2F2] transition-colors cursor-pointer self-start sm:self-auto"
                        >
                          Batalkan Undangan
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: KELOLA SEMUA CABANG */}
        {activeTab === 'outlets' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {outlets.map((o) => (
              <div
                key={o.id}
                className="bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-mono-tabular font-bold text-[#2563EB]">
                        {o.code}
                      </span>
                      <h3 className="font-display text-base font-bold text-[#0F172A]">{o.name}</h3>
                    </div>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        o.status === 'active'
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : o.status === 'pending'
                          ? 'bg-[#FEF3C7] text-[#B45309]'
                          : 'bg-[#F1F5F9] text-[#64748B]'
                      }`}
                    >
                      {o.status === 'active'
                        ? 'Aktif'
                        : o.status === 'pending'
                        ? 'Menunggu'
                        : 'Nonaktif'}
                    </span>
                  </div>
                  <p className="text-xs text-[#64748B]">{o.address}</p>
                  <div className="flex flex-wrap gap-3 text-[11px] text-[#475569] pt-1">
                    <span>Telp: {o.phone}</span>
                    <span>•</span>
                    <span>Jam: {o.operatingHours ?? '07:00 - 21:00 WIB'}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-[#F1F5F9]">
                  <span className="text-xs text-[#64748B]">{o.category}</span>
                  <div className="flex items-center gap-2">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                      onClick={() => openEditOutlet(o)}
                    >
                      Edit Cabang
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 3: EDIT HARGA & STOK GLOBAL */}
        {activeTab === 'catalog' && (
          <div className="bg-white rounded-xl border border-[#E2E8F0] shadow-xs overflow-hidden">
            <div className="p-5 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#0F172A]">
                  Kontrol Cepat Harga &amp; Stok Produk
                </h2>
                <p className="text-xs text-[#64748B]">
                  Edit harga jual, harga modal, dan stok produk secara langsung sebagai Admin.
                </p>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={productSearch}
                  onChange={(e) => setProductSearch(e.target.value)}
                  placeholder="Cari produk atau SKU..."
                  className="w-full h-9 pl-9 pr-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] text-xs focus:outline-none focus:border-[#2563EB]"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[720px]">
                <thead>
                  <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase tracking-wider border-b border-[#E2E8F0]">
                    <th className="py-3 px-4">Produk &amp; SKU</th>
                    <th className="py-3 px-4">Kategori</th>
                    <th className="py-3 px-4 text-right">Harga Modal</th>
                    <th className="py-3 px-4 text-right">Harga Jual</th>
                    <th className="py-3 px-4 text-center">Stok</th>
                    <th className="py-3 px-4 text-center">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] text-xs">
                  {filteredProducts.slice(0, 12).map((p) => (
                    <tr key={p.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3 px-4">
                        <p className="font-bold text-[#0F172A]">{p.name}</p>
                        <p className="text-[11px] text-[#64748B] font-mono-tabular">{p.sku}</p>
                      </td>
                      <td className="py-3 px-4 text-[#64748B]">{p.categoryLabel}</td>
                      <td className="py-3 px-4 text-right font-mono-tabular text-[#64748B]">
                        {formatRupiah(p.costPrice ?? Math.round(p.price * 0.85))}
                      </td>
                      <td className="py-3 px-4 text-right font-mono-tabular font-bold text-[#1E3A8A]">
                        {formatRupiah(p.price)}
                      </td>
                      <td className="py-3 px-4 text-center font-mono-tabular font-bold">
                        {p.stock} {p.unit}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          leftIcon={<Edit3 className="w-3.5 h-3.5" />}
                          onClick={() => openEditProduct(p)}
                        >
                          Edit
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 4: LOG AKTIVITAS & HAK AKSES */}
        {activeTab === 'audit' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Permission Matrix */}
            <div className="lg:col-span-7 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#0F172A] mb-1">
                Matriks Hak Akses Role
              </h2>
              <p className="text-xs text-[#64748B] mb-4">
                Perbandingan kewenangan antara Admin (Owner) dan Karyawan.
              </p>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#F8FAFC] text-[#64748B] text-[11px] uppercase border-b border-[#E2E8F0]">
                      <th className="py-2.5 px-3">Fitur / Modul</th>
                      <th className="py-2.5 px-3 text-center">Admin (Owner)</th>
                      <th className="py-2.5 px-3 text-center">Karyawan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {PERMISSION_MATRIX.map((row) => (
                      <tr key={row.feature}>
                        <td className="py-2.5 px-3 font-medium text-[#0F172A]">{row.feature}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] font-bold text-[11px]">
                            Penuh
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          {row.karyawan ? (
                            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-[#EFF6FF] text-[#2563EB] font-bold text-[11px]">
                              Diizinkan
                            </span>
                          ) : (
                            <span className="inline-flex items-center justify-center px-2 py-0.5 rounded-full bg-[#F1F5F9] text-[#94A3B8] font-semibold text-[11px]">
                              Terkunci
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Live Audit Feed */}
            <div className="lg:col-span-5 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0F172A]">
                    Log Audit Aktivitas
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Audit backend dari server, ditambah aktivitas lokal shift &amp; mutasi stok
                  </p>
                </div>
                <Eye className="w-4 h-4 text-[#2563EB]" />
              </div>

              <div className="flex items-center gap-2">
                <select
                  value={auditActionFilter}
                  onChange={(e) => setAuditActionFilter(e.target.value)}
                  className="flex-1 h-9 px-2.5 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
                  aria-label="Filter aksi audit"
                >
                  <option value="">Semua aksi</option>
                  <option value="product.created">product.created</option>
                  <option value="product.updated">product.updated</option>
                  <option value="product.deleted">product.deleted</option>
                  <option value="sale.created">sale.created</option>
                  <option value="sale.pos_processed">sale.pos_processed</option>
                  <option value="customer.updated">customer.updated</option>
                  <option value="customer.deleted">customer.deleted</option>
                  <option value="inventory.adjusted">inventory.adjusted</option>
                  <option value="team.created">team.created</option>
                  <option value="team.member.role_changed">team.member.role_changed</option>
                  <option value="team.member.removed">team.member.removed</option>
                  <option value="team.invitation.created">team.invitation.created</option>
                  <option value="team.invitation.cancelled">team.invitation.cancelled</option>
                </select>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => void loadAuditLogs()}
                >
                  Muat Ulang
                </Button>
              </div>

              {auditError && (
                <Alert variant="danger" title="Gagal memuat audit backend">
                  {auditError}
                </Alert>
              )}

              <div className="space-y-2.5 max-h-[380px] overflow-y-auto pr-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#64748B] sticky top-0 bg-white py-1">
                  Server — Audit Backend
                </p>
                {auditLoading ? (
                  <p className="text-xs text-[#64748B]">Memuat audit backend…</p>
                ) : auditLogs.length === 0 && !auditError ? (
                  <p className="text-xs text-[#64748B]">Belum ada aktivitas tercatat di server.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-[#EFF6FF] border border-[#DBEAFE] text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#0F172A] font-mono-tabular">{log.action}</span>
                        <span className="text-[10px] text-[#64748B]">
                          {log.created_at
                            ? new Date(log.created_at).toLocaleString('id-ID')
                            : '-'}
                        </span>
                      </div>
                      {log.description && <p className="text-[#475569]">{log.description}</p>}
                      <p className="text-[11px] font-semibold text-[#2563EB]">
                        Oleh: {log.user?.name ?? log.user?.email ?? 'Sistem'}
                      </p>
                    </div>
                  ))
                )}

                <p className="text-[11px] font-bold uppercase tracking-wide text-[#64748B] pt-2">
                  Shift (lokal)
                </p>
                {shiftAuditLogs.slice(0, 6).map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0F172A]">{log.actionTitle}</span>
                      <span className="text-[10px] text-[#64748B]">{log.timestampLabel}</span>
                    </div>
                    <p className="text-[#475569]">{log.detail}</p>
                    <p className="text-[11px] font-semibold text-[#2563EB]">
                      Oleh: {log.actorName}
                    </p>
                  </div>
                ))}
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#64748B] pt-2">
                  Stok (lokal)
                </p>
                {stockMutations.slice(0, 4).map((mut) => (
                  <div
                    key={mut.id}
                    className="p-3 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#0F172A]">
                        Stok: {mut.productName} ({mut.delta > 0 ? `+${mut.delta}` : mut.delta})
                      </span>
                      <span className="text-[10px] text-[#64748B]">{mut.timeLabel}</span>
                    </div>
                    <p className="text-[#475569]">{mut.note}</p>
                    <p className="text-[11px] font-semibold text-[#0284C7]">
                      Operator: {mut.operatorName}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Staff Add/Edit Modal */}
      <Modal
        open={staffModalOpen}
        onClose={() => setStaffModalOpen(false)}
        title={editingMember ? 'Ubah Role Anggota' : 'Undang Karyawan / Admin'}
        description="Perubahan role langsung mengatur hak akses pengguna di seluruh sistem."
      >
        <form onSubmit={handleSaveStaff} className="space-y-3.5">
          {editingMember ? (
            <>
              <Input label="Nama Lengkap" value={editingMember.user.name} disabled />
              <Input label="Email" type="email" value={editingMember.user.email} disabled />
            </>
          ) : (
            <Input
              label="Email Undangan"
              type="email"
              value={staffEmail}
              onChange={(e) => setStaffEmail(e.target.value)}
              required
            />
          )}
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Role Akses</label>
            <select
              value={staffRole}
              onChange={(e) => setStaffRole(e.target.value)}
              className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
            >
              {TEAM_ROLE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setStaffModalOpen(false)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm">
              {editingMember ? 'Simpan Role' : 'Kirim Undangan'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Outlet Edit Modal */}
      <Modal
        open={Boolean(editingOutlet)}
        onClose={() => setEditingOutlet(null)}
        title={`Edit Cabang ${editingOutlet?.code ?? ''}`}
        description="Perbarui identitas, jam operasional, atau status aktif cabang."
      >
        <form onSubmit={handleSaveOutlet} className="space-y-3.5">
          <Input
            label="Nama Cabang"
            value={outletName}
            onChange={(e) => setOutletName(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Input
              label="Telepon Cabang"
              value={outletPhone}
              onChange={(e) => setOutletPhone(e.target.value)}
            />
            <Input
              label="Jam Operasional"
              value={outletHours}
              onChange={(e) => setOutletHours(e.target.value)}
            />
          </div>
          <Input
            label="Alamat Lengkap"
            value={outletAddress}
            onChange={(e) => setOutletAddress(e.target.value)}
          />
          <div>
            <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Status Cabang</label>
            <select
              value={outletStatus}
              onChange={(e) => setOutletStatus(e.target.value as OutletStatus)}
              className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
            >
              <option value="active">Aktif</option>
              <option value="pending">Menunggu Verifikasi</option>
              <option value="inactive">Nonaktif</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setEditingOutlet(null)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Simpan Cabang
            </Button>
          </div>
        </form>
      </Modal>

      {/* Quick Product Edit Modal */}
      <Modal
        open={Boolean(editingProduct)}
        onClose={() => setEditingProduct(null)}
        title={`Edit Produk ${editingProduct?.sku ?? ''}`}
        description="Ubah nama, harga modal, harga jual, atau stok produk."
      >
        <form onSubmit={handleSaveProduct} className="space-y-3.5">
          <Input
            label="Nama Produk"
            value={prodName}
            onChange={(e) => setProdName(e.target.value)}
            required
          />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Input
              label="Harga Modal (Rp)"
              type="number"
              value={prodCost}
              onChange={(e) => setProdCost(e.target.value)}
            />
            <Input
              label="Harga Jual (Rp)"
              type="number"
              value={prodPrice}
              onChange={(e) => setProdPrice(e.target.value)}
            />
            <Input
              label="Stok"
              type="number"
              value={prodStock}
              onChange={(e) => setProdStock(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setEditingProduct(null)}
            >
              Batal
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Simpan Produk
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

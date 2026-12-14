import {
  MemberCustomer,
  OnlineOrder,
  OutletItem,
  PosProduct,
  SelfAttendanceState,
  ShiftAuditLog,
  ShiftRuleSettings,
  ShiftSwapRequest,
  StaffProfileItem,
  StaffShiftEntry,
  StockMutationRecord,
  UserRole,
} from '@/src/types/pos';

export const ASSET_IMAGES = {
  authShowcase: '/src/assets/images/auth_pos_showcase_1794909528174.jpg',
  verifyEmailHero: '/src/assets/images/verify_email_hero_1794909527124.jpg',
  avatarPresetOwner: '/src/assets/images/avatar_preset_owner_1794909527712.jpg',
} as const;

export interface MockAccountRecord {
  username: string;
  email: string;
  password: string;
  fullName: string;
  phone: string;
  role: UserRole;
  bio: string;
}

export const MOCK_ADMIN_ACCOUNT: MockAccountRecord = {
  username: 'admin',
  email: 'admin@warungpos.id',
  password: '',
  fullName: 'Admin',
  phone: '',
  role: 'Admin (Owner)',
  bio: '',
};

export const INITIAL_OUTLETS: OutletItem[] = [];

export const INDONESIA_PROVINCES = [
  'DKI Jakarta',
  'Jawa Barat',
  'Jawa Tengah',
  'Jawa Timur',
  'Banten',
  'DI Yogyakarta',
  'Bali',
  'Sumatera Utara',
  'Sulawesi Selatan',
] as const;

export const ROLE_OPTIONS: { value: UserRole; label: string; description: string }[] = [
  {
    value: 'Admin (Owner)',
    label: 'Admin (Owner)',
    description: 'Akses penuh ke seluruh outlet, laporan keuangan, manajemen karyawan, dan pengaturan.',
  },
  {
    value: 'Karyawan',
    label: 'Karyawan',
    description: 'Akses operasional harian untuk kasir POS, pesanan online, stok, dan absensi shift.',
  },
];

export const INITIAL_STAFF_PROFILES: StaffProfileItem[] = [];

export const MOCK_POS_PRODUCTS: PosProduct[] = [];

export const MOCK_MEMBERS: MemberCustomer[] = [];

export const MOCK_ONLINE_ORDERS: OnlineOrder[] = [];

export const MOCK_STOCK_MUTATIONS: StockMutationRecord[] = [];

export const DEFAULT_SHIFT_RULES: ShiftRuleSettings = {
  lateToleranceMinutes: 15,
  earlyCheckInMinutes: 30,
  requireSwapH1: true,
  gpsRadiusMeters: 100,
};

export const DEFAULT_SELF_ATTENDANCE: SelfAttendanceState = {
  clockedInAt: null,
  clockedOutAt: null,
  status: 'not_started',
  shiftLabel: 'Belum Mulai Shift',
  scheduleHours: '-',
  punctualityLabel: 'Belum melakukan absensi',
};

export const MOCK_STAFF_SHIFTS: StaffShiftEntry[] = [];

export const MOCK_SHIFT_SWAP_REQUESTS: ShiftSwapRequest[] = [];

export const MOCK_SHIFT_AUDIT_LOGS: ShiftAuditLog[] = [];

export type AppRoute =
  | 'auth/login'
  | 'auth/register'
  | 'auth/forgot-password'
  | 'auth/verify'
  | 'onboarding/select-outlet'
  | 'onboarding/create-outlet'
  | 'onboarding/profile-setup'
  | 'onboarding/pin-setup'
  | 'onboarding/pin-confirmation'
  | 'onboarding/setup-complete'
  | 'onboarding/welcome'
  | 'dashboard'
  | 'pos'
  | 'orders'
  | 'inventory'
  | 'customers'
  | 'shift'
  | 'reports'
  | 'settings'
  | 'admin'
  | 'employees'
  | 'attendance'
  | 'assets'
  | 'finance/coa'
  | 'finance/journals'
  | 'finance/profit-loss'
  | 'finance/balance-sheet'
  | 'developer/keys'
  | 'developer/webhooks'
  | 'manufacturing'
  | 'subscription';

export type OutletStatus = 'active' | 'pending' | 'inactive';

export interface OutletItem {
  id: string;
  name: string;
  code: string;
  /** Slug workspace di backend (dipakai POST /auth/switch-team). */
  slug?: string;
  phone: string;
  email: string;
  address: string;
  province: string;
  city: string;
  district: string;
  postalCode: string;
  description?: string;
  status: OutletStatus;
  category: string;
  operatingHours?: string;
  activeCashiers?: number;
  todayReceipts?: number;
  isMainBranch?: boolean;
}

export interface CreateOutletPayload {
  name: string;
  code: string;
  phone: string;
  email: string;
  address: string;
  province: string;
  city: string;
  district: string;
  postalCode: string;
  description: string;
}

export type UserRole = 'Admin (Owner)' | 'Kasir' | 'Supervisor' | 'Karyawan';

export interface ProfileData {
  fullName: string;
  username: string;
  email: string;
  phone: string;
  role: UserRole;
  bio: string;
  avatarUrl: string | null;
}

export interface StaffProfileItem extends ProfileData {
  id: string;
  initials: string;
  pinConfigured?: boolean;
}

export interface AuthSession {
  identifier: string;
  fullName: string;
  email: string;
  phone: string;
  emailVerified: boolean;
  rememberMe: boolean;
  mode: 'login' | 'register';
}

export type PosProductCategory =
  | 'Sembako'
  | 'Makanan'
  | 'Minuman'
  | 'Bumbu'
  | 'Rumah Tangga'
  | 'Rokok';

export interface PosProduct {
  id: string;
  name: string;
  sku: string;
  category: PosProductCategory;
  categoryLabel: string;
  price: number;
  costPrice?: number;
  stock: number;
  minStock?: number;
  unit: string;
  brand?: string;
  shelfLocation?: string;
  description?: string;
  sellInPos?: boolean;
  sellOnline?: boolean;
  imagePreviewUrl?: string | null;
  badge?: string;
}

export interface CartItem {
  product: PosProduct;
  quantity: number;
}

export interface MemberCustomer {
  id: string;
  /** Id pelanggan di backend bila pelanggan ini berasal dari server. */
  backendId?: string;
  code?: string;
  name: string;
  tier: 'Walk-in' | 'Silver' | 'Gold';
  phone?: string;
  email?: string;
  gender?: 'Pria' | 'Wanita';
  birthDate?: string;
  note: string;
  discountRate: number;
  points?: number;
  totalSpent?: number;
  transactionCount?: number;
  creditLimit?: number;
  sinceLabel?: string;
}

export type PosPaymentMethod = 'cash' | 'qris' | 'edc' | 'kasbon';

export interface ShiftSummary {
  openingCash: number;
  cashSales: number;
  nonCashSales: number;
  kasbonSales: number;
  completedOrders: number;
}

export type OnlineOrderStatus =
  | 'new'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export type OnlineOrderDeliveryMethod = 'courier' | 'pickup';

export type OnlineOrderPaymentType = 'qris' | 'cod' | 'transfer';

export interface OnlineOrderItem {
  id: string;
  name: string;
  spec: string;
  rackLocation: string;
  category: PosProductCategory;
  quantity: number;
  unitPrice: number;
  checked: boolean;
}

export interface OnlineOrder {
  id: string;
  orderNumber: string;
  status: OnlineOrderStatus;
  createdAtLabel: string;
  relativeTimeLabel: string;
  periodGroup: 'today' | 'yesterday';
  channel: 'App Pelanggan' | 'WhatsApp Warung' | 'Web Toko';
  customerName: string;
  customerInitials: string;
  customerLabel: string;
  customerPhone: string;
  deliveryMethod: OnlineOrderDeliveryMethod;
  addressShort: string;
  addressDetail: string;
  customerNote?: string;
  paymentType: OnlineOrderPaymentType;
  paymentLabel: string;
  paymentPaid: boolean;
  paymentRef: string;
  shippingFee: number;
  discountAmount: number;
  items: OnlineOrderItem[];
  cancelReason?: string;
  /** Status antrean ingestion (QUEUED/PROCESSING/SUCCESS/FAILED) untuk pesanan dari POST /orders. */
  ingestionStatus?: string;
  /** Sumber pesanan: penjualan tercatat (sale) atau antrean ingestion (ingestion). */
  source?: 'sale' | 'ingestion';
}

export type StockMutationType = 'sale' | 'restock' | 'opname' | 'return';

export interface StockMutationRecord {
  id: string;
  dateLabel: string;
  timeLabel: string;
  periodGroup: 'today' | 'week' | 'month';
  referenceNo: string;
  productId: string;
  productName: string;
  category: PosProductCategory;
  categoryLabel: string;
  type: StockMutationType;
  delta: number;
  remainingStock: number;
  unit: string;
  operatorName: string;
  operatorInitials: string;
  outletName: string;
  note: string;
}

export type ShiftPeriodId = 'pagi' | 'siang' | 'malam' | 'off';

export type AttendanceStatus =
  | 'working'
  | 'tolerance'
  | 'absent'
  | 'completed'
  | 'scheduled'
  | 'leave';

export type WeekdayShort = 'Sen' | 'Sel' | 'Rab' | 'Kam' | 'Jum' | 'Sab' | 'Min';

export interface StaffShiftEntry {
  id: string;
  staffName: string;
  initials: string;
  roleTitle: string;
  phone: string;
  outletId: string;
  shiftPeriod: ShiftPeriodId;
  scheduleTime: string;
  clockInTime?: string;
  clockInNote?: string;
  clockOutTime?: string;
  clockOutNote?: string;
  attendanceStatus: AttendanceStatus;
  overtimeHours?: number;
  weeklyDays: Record<WeekdayShort, ShiftPeriodId>;
}

export type ShiftSwapStatus = 'pending' | 'approved' | 'delayed' | 'rejected';

export interface ShiftSwapRequest {
  id: string;
  requesterName: string;
  requesterShiftLabel: string;
  targetPeerName: string;
  targetPeerRole: string;
  targetPeerShiftLabel: string;
  targetDate: string;
  reason: string;
  status: ShiftSwapStatus;
  reviewerName?: string;
  reviewNote?: string;
  createdAtLabel: string;
}

export interface ShiftAuditLog {
  id: string;
  timestampLabel: string;
  actorName: string;
  actionTitle: string;
  detail: string;
  category: 'reassign' | 'authorize' | 'swap' | 'self' | 'preset';
}

export interface ShiftRuleSettings {
  lateToleranceMinutes: number;
  earlyCheckInMinutes: number;
  requireSwapH1: boolean;
  gpsRadiusMeters: number;
}

export interface SelfAttendanceState {
  clockedInAt: string | null;
  clockedOutAt: string | null;
  status: 'not_started' | 'working' | 'completed';
  shiftLabel: string;
  scheduleHours: string;
  punctualityLabel: string;
}

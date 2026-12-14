/**
 * Penerjemah bentuk data backend (snake_case) ke tipe yang dipakai UI frontend.
 * Murni fungsi transformasi — tidak menyentuh tampilan.
 */
import type {
  AttendanceStatus,
  MemberCustomer,
  OnlineOrder,
  OutletItem,
  PosProduct,
  PosProductCategory,
  SelfAttendanceState,
  ShiftPeriodId,
  ShiftRuleSettings,
  ShiftSwapRequest,
  StaffShiftEntry,
  WeekdayShort,
} from '@/src/types/pos';

export interface BackendCategory {
  id: string | number;
  name: string;
  slug?: string;
  description?: string | null;
}

export interface BackendUnit {
  id: string | number;
  name: string;
  symbol?: string | null;
}

export interface BackendProduct {
  id: string | number;
  sku: string;
  name: string;
  barcode?: string | null;
  description?: string | null;
  harga: number | string;
  stock: number | string;
  minimum_stock?: number | string | null;
  cost?: number | string | null;
  category?: BackendCategory | null;
  unit?: BackendUnit | null;
}

export interface BackendTeam {
  id: string | number;
  name: string;
  slug?: string;
  is_personal?: boolean;
  role?: string | null;
  role_label?: string | null;
  is_current?: boolean;
  permissions?: string[];
}

export interface BackendUser {
  id: string | number;
  name: string;
  email: string;
  email_verified_at?: string | null;
}

export interface BackendCustomer {
  id: string | number;
  name: string;
  phone?: string | null;
  email?: string | null;
  loyalty_points?: number | string | null;
}

export interface BackendTransactionItem {
  id?: number | string;
  sku?: string | null;
  name?: string | null;
  quantity?: number | string;
  price?: number | string;
  subtotal?: number | string;
  checked?: boolean;
}

export interface BackendTransaction {
  id?: string | number;
  transaction_id?: string;
  total_price?: number | string;
  items?: BackendTransactionItem[];
  payment_method?: string | null;
  fulfillment_status?: string | null;
  payment_amount?: number | string | null;
  discount?: number | string | null;
  created_at?: string | null;
}

/** Pesanan antrean ingestion dari GET /orders (respons OrderIngestionController@index). */
export interface BackendIngestionOrder {
  transaction_id: string;
  status: string;
  fulfillment_status?: string | null;
  customer_name?: string | null;
  payment_method?: string | null;
  cash_received?: number | string | null;
  total_price?: number | string | null;
  discount?: number | string | null;
  tax_amount?: number | string | null;
  items?: BackendTransactionItem[];
  created_at?: string | null;
}

const POS_CATEGORIES: PosProductCategory[] = [
  'Sembako',
  'Makanan',
  'Minuman',
  'Bumbu',
  'Rumah Tangga',
  'Rokok',
];

const numberValue = (value: unknown, fallback = 0): number => {
  const parsed = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

const stringValue = (value: unknown, fallback = ''): string =>
  typeof value === 'string' ? value : value == null ? fallback : String(value);

function toPosCategory(name: string): PosProductCategory {
  const exact = POS_CATEGORIES.find((category) => category.toLowerCase() === name.toLowerCase());
  if (exact) return exact;
  const partial = POS_CATEGORIES.find((category) => name.toLowerCase().includes(category.toLowerCase()));
  return partial ?? 'Sembako';
}

export function toPosProduct(product: BackendProduct): PosProduct {
  const categoryName = stringValue(product.category?.name, 'Lainnya');
  return {
    id: String(product.id),
    name: stringValue(product.name, 'Produk tanpa nama'),
    sku: stringValue(product.sku),
    category: toPosCategory(categoryName),
    categoryLabel: categoryName || 'Lainnya',
    price: numberValue(product.harga),
    costPrice: product.cost == null ? undefined : numberValue(product.cost),
    stock: numberValue(product.stock),
    minStock: numberValue(product.minimum_stock, 5),
    unit: stringValue(product.unit?.symbol ?? product.unit?.name, 'pcs'),
    description: stringValue(product.description, '') || undefined,
    sellInPos: true,
    sellOnline: true,
    imagePreviewUrl: null,
  };
}

export function toOutlet(team: BackendTeam): OutletItem {
  return {
    id: String(team.id),
    name: stringValue(team.name, 'Workspace'),
    code: stringValue(team.slug, String(team.id)),
    slug: stringValue(team.slug, '') || undefined,
    phone: '',
    email: '',
    address: '',
    province: '',
    city: '',
    district: '',
    postalCode: '',
    status: 'active',
    category: 'Warung',
    isMainBranch: Boolean(team.is_personal),
  };
}

export function toMemberCustomer(customer: BackendCustomer): MemberCustomer {
  return {
    id: String(customer.id),
    backendId: String(customer.id),
    name: stringValue(customer.name, 'Pelanggan'),
    tier: 'Walk-in',
    phone: stringValue(customer.phone, '') || undefined,
    email: stringValue(customer.email, '') || undefined,
    note: '',
    discountRate: 0,
    points: numberValue(customer.loyalty_points),
    totalSpent: 0,
    transactionCount: 0,
    sinceLabel: '',
  };
}

function formatTransactionDate(value: string | null | undefined): {
  createdAtLabel: string;
  relativeTimeLabel: string;
  periodGroup: 'today' | 'yesterday';
} {
  if (!value) {
    return { createdAtLabel: '-', relativeTimeLabel: '-', periodGroup: 'today' };
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { createdAtLabel: value, relativeTimeLabel: value, periodGroup: 'today' };
  }
  return {
    createdAtLabel: new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date),
    relativeTimeLabel: new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
    }).format(date),
    periodGroup: 'today',
  };
}

const FULFILLMENT_STATUSES = ['new', 'preparing', 'ready', 'completed', 'cancelled'] as const;

function toFulfillmentStatus(value: string | null | undefined): OnlineOrder['status'] {
  return (FULFILLMENT_STATUSES as readonly string[]).includes(value ?? '')
    ? (value as OnlineOrder['status'])
    : 'completed';
}

export function toOnlineOrder(transaction: BackendTransaction): OnlineOrder {
  const reference = stringValue(
    transaction.transaction_id,
    stringValue(transaction.id, 'TRX')
  );
  const dateInfo = formatTransactionDate(transaction.created_at);
  const method = stringValue(transaction.payment_method, 'cash');
  const paymentType = method === 'qris' ? 'qris' : method === 'cash' ? 'cod' : 'transfer';
  const paymentLabel =
    method === 'cash' ? 'Tunai' : method === 'qris' ? 'QRIS' : method.toUpperCase();

  return {
    id: reference,
    orderNumber: reference.slice(0, 12).toUpperCase(),
    status: toFulfillmentStatus(transaction.fulfillment_status),
    createdAtLabel: dateInfo.createdAtLabel,
    relativeTimeLabel: dateInfo.relativeTimeLabel,
    periodGroup: dateInfo.periodGroup,
    channel: 'App Pelanggan',
    customerName: 'Pelanggan',
    customerInitials: 'PL',
    customerLabel: 'Pelanggan',
    customerPhone: '',
    deliveryMethod: 'pickup',
    addressShort: '-',
    addressDetail: '',
    paymentType,
    paymentLabel,
    paymentPaid: true,
    paymentRef: reference,
    shippingFee: 0,
    discountAmount: numberValue(transaction.discount),
    source: 'sale',
    items: (transaction.items ?? []).map((item, index) => ({
      id: item.id != null ? String(item.id) : `${stringValue(item.sku, 'item')}-${index}`,
      name: stringValue(item.name, 'Produk'),
      spec: '',
      rackLocation: '',
      category: 'Sembako',
      quantity: numberValue(item.quantity),
      unitPrice: numberValue(item.price),
      checked: item.checked ?? false,
    })),
  };
}

/** Petakan pesanan antrean ingestion (POST /orders) menjadi OnlineOrder untuk monitoring. */
export function toIngestionOnlineOrder(order: BackendIngestionOrder): OnlineOrder {
  const reference = stringValue(order.transaction_id, 'ORD');
  const dateInfo = formatTransactionDate(order.created_at);
  const method = stringValue(order.payment_method, 'cash');
  const fulfillment =
    toFulfillmentStatus(order.fulfillment_status) ??
    (order.status === 'SUCCESS'
      ? 'completed'
      : order.status === 'FAILED'
        ? 'cancelled'
        : order.status === 'PROCESSING'
          ? 'preparing'
          : 'new');

  return {
    id: reference,
    orderNumber: reference.slice(0, 12).toUpperCase(),
    status: fulfillment,
    ingestionStatus: order.status,
    source: 'ingestion',
    createdAtLabel: dateInfo.createdAtLabel,
    relativeTimeLabel: dateInfo.relativeTimeLabel,
    periodGroup: dateInfo.periodGroup,
    channel: 'Web Toko',
    customerName: stringValue(order.customer_name, 'Pelanggan') || 'Pelanggan',
    customerInitials: 'PL',
    customerLabel: 'Pelanggan',
    customerPhone: '',
    deliveryMethod: 'pickup',
    addressShort: '-',
    addressDetail: '',
    paymentType: method === 'qris' ? 'qris' : method === 'cash' ? 'cod' : 'transfer',
    paymentLabel: method === 'cash' ? 'Tunai' : method === 'qris' ? 'QRIS' : method.toUpperCase(),
    paymentPaid: fulfillment === 'completed',
    paymentRef: reference,
    shippingFee: 0,
    discountAmount: numberValue(order.discount),
    items: (order.items ?? []).map((item, index) => ({
      id: item.id != null ? String(item.id) : `${stringValue(item.sku, 'item')}-${index}`,
      name: stringValue(item.name, stringValue(item.sku, 'Produk')),
      spec: '',
      rackLocation: '',
      category: 'Sembako',
      quantity: numberValue(item.quantity),
      unitPrice: numberValue(item.price),
      checked: item.checked ?? false,
    })),
  };
}

/** Baris roster shift dari GET /shifts (respons StaffShiftResource). */
export interface BackendStaffShift {
  id: number | string;
  staff_name: string;
  initials?: string;
  role_title?: string | null;
  phone?: string | null;
  outlet_ref?: string | null;
  shift_period: string;
  schedule_time?: string | null;
  clock_in_time?: string | null;
  clock_in_note?: string | null;
  clock_out_time?: string | null;
  clock_out_note?: string | null;
  attendance_status?: string | null;
  overtime_hours?: number | string | null;
  weekly_days?: Partial<Record<WeekdayShort, string>> | null;
}

/** Pengajuan tukar shift dari GET /shift-swap-requests (ShiftSwapRequestResource). */
export interface BackendShiftSwapRequest {
  id: number | string;
  requester_name: string;
  requester_shift_label: string;
  target_peer_name: string;
  target_peer_role?: string | null;
  target_peer_shift_label: string;
  target_date: string;
  reason?: string | null;
  status: string;
  reviewer_name?: string | null;
  review_note?: string | null;
  created_at?: string | null;
}

/** Aturan shift dari GET /shift-rules (ShiftRuleResource). */
export interface BackendShiftRule {
  late_tolerance_minutes: number;
  early_checkin_minutes: number;
  require_swap_h1: boolean;
  gps_radius_meters: number;
}

const SHIFT_PERIODS: ShiftPeriodId[] = ['pagi', 'siang', 'malam', 'off'];
const WEEKDAYS: WeekdayShort[] = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const ATTENDANCE_STATUSES: AttendanceStatus[] = [
  'scheduled',
  'working',
  'completed',
  'leave',
  'tolerance',
  'absent',
];

function toShiftPeriod(value: string | null | undefined): ShiftPeriodId {
  return (SHIFT_PERIODS as string[]).includes(value ?? '') ? (value as ShiftPeriodId) : 'off';
}

function toAttendanceStatus(value: string | null | undefined): AttendanceStatus {
  return (ATTENDANCE_STATUSES as string[]).includes(value ?? '')
    ? (value as AttendanceStatus)
    : 'scheduled';
}

/** Baris backend staff_shifts menjadi entri roster UI. */
export function toStaffShiftEntry(row: BackendStaffShift): StaffShiftEntry {
  const weeklyDays = {} as Record<WeekdayShort, ShiftPeriodId>;
  for (const day of WEEKDAYS) {
    weeklyDays[day] = toShiftPeriod(row.weekly_days?.[day] ?? row.shift_period);
  }
  return {
    id: String(row.id),
    staffName: row.staff_name,
    initials: row.initials || 'ST',
    roleTitle: row.role_title ?? '',
    phone: row.phone ?? '',
    outletId: row.outlet_ref ?? '',
    shiftPeriod: toShiftPeriod(row.shift_period),
    scheduleTime: row.schedule_time ?? '',
    clockInTime: row.clock_in_time ?? undefined,
    clockInNote: row.clock_in_note ?? undefined,
    clockOutTime: row.clock_out_time ?? undefined,
    clockOutNote: row.clock_out_note ?? undefined,
    attendanceStatus: toAttendanceStatus(row.attendance_status),
    overtimeHours:
      row.overtime_hours != null ? numberValue(row.overtime_hours) || undefined : undefined,
    weeklyDays,
  };
}

/** Baris backend shift_swap_requests menjadi pengajuan tukar shift UI. */
export function toShiftSwapRequest(row: BackendShiftSwapRequest): ShiftSwapRequest {
  const validStatuses = ['pending', 'approved', 'delayed', 'rejected'] as const;
  const dateInfo = formatTransactionDate(row.created_at);
  return {
    id: String(row.id),
    requesterName: row.requester_name,
    requesterShiftLabel: row.requester_shift_label,
    targetPeerName: row.target_peer_name,
    targetPeerRole: row.target_peer_role ?? '',
    targetPeerShiftLabel: row.target_peer_shift_label,
    targetDate: row.target_date,
    reason: row.reason ?? '',
    status: (validStatuses as readonly string[]).includes(row.status)
      ? (row.status as ShiftSwapRequest['status'])
      : 'pending',
    reviewerName: row.reviewer_name ?? undefined,
    reviewNote: row.review_note ?? undefined,
    createdAtLabel: dateInfo.createdAtLabel,
  };
}

/** Aturan shift backend menjadi bentuk yang dipakai halaman Shift. */
export function toShiftRuleSettings(row: BackendShiftRule): ShiftRuleSettings {
  return {
    lateToleranceMinutes: numberValue(row.late_tolerance_minutes),
    earlyCheckInMinutes: numberValue(row.early_checkin_minutes),
    requireSwapH1: Boolean(row.require_swap_h1),
    gpsRadiusMeters: numberValue(row.gps_radius_meters),
  };
}

/** Absensi hari ini dari backend menjadi state absensi mandiri UI. */
export function toSelfAttendanceState(
  todayAttendance: { clock_in?: string | null; clock_out?: string | null } | null | undefined,
  fallback: SelfAttendanceState
): SelfAttendanceState {
  if (!todayAttendance) {
    return { ...fallback, clockedInAt: null, clockedOutAt: null, status: 'not_started' };
  }
  const formatTime = (value?: string | null) =>
    value ? `${value.slice(0, 5)} WIB` : null;
  const clockedInAt = formatTime(todayAttendance.clock_in);
  const clockedOutAt = formatTime(todayAttendance.clock_out);
  if (clockedOutAt) {
    return {
      ...fallback,
      clockedInAt,
      clockedOutAt,
      status: 'completed',
      shiftLabel: 'Shift Selesai',
      punctualityLabel: `Masuk ${clockedInAt ?? '-'} · Pulang ${clockedOutAt}`,
    };
  }
  return {
    ...fallback,
    clockedInAt,
    clockedOutAt: null,
    status: 'working',
    shiftLabel: 'Shift Siang Aktif',
    punctualityLabel: `Masuk: ${clockedInAt ?? '-'} (Tercatat Real-Time)`,
  };
}

/** Payload untuk POST /api/v1/produk. */
export function toBackendProductPayload(
  product: Omit<PosProduct, 'id'>,
  categoryId?: string | number | null,
  unitId?: string | number | null
): Record<string, unknown> {
  return {
    sku: product.sku,
    nama: product.name,
    kategori_id: categoryId ?? null,
    unit_id: unitId ?? null,
    deskripsi: product.description ?? null,
    harga: Math.round(product.price),
    stock: Math.round(product.stock),
    minimum_stock: Math.round(product.minStock ?? 5),
    cost: product.costPrice == null ? null : Math.round(product.costPrice),
  };
}

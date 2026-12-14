import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  api,
  ApiError,
  apiFetch,
  clearTokens,
  exchangeOAuthCode,
  hasPendingOAuth,
  hasSession,
  hasUsableToken,
  logoutFromBackend,
  refreshAccessToken,
  setActiveTeamId,
  SESSION_EXPIRED_EVENT,
} from '@/src/lib/api';
import {
  toBackendProductPayload,
  toIngestionOnlineOrder,
  toMemberCustomer,
  toOnlineOrder,
  toOutlet,
  toPosProduct,
  toSelfAttendanceState,
  toShiftRuleSettings,
  toShiftSwapRequest,
  toStaffShiftEntry,
} from '@/src/lib/backendAdapter';
import type {
  BackendCategory,
  BackendCustomer,
  BackendIngestionOrder,
  BackendProduct,
  BackendShiftRule,
  BackendShiftSwapRequest,
  BackendStaffShift,
  BackendTeam,
  BackendTransaction,
  BackendUnit,
  BackendUser,
} from '@/src/lib/backendAdapter';
import type { CartItem } from '@/src/types/pos';
import {
  ASSET_IMAGES,
  DEFAULT_SELF_ATTENDANCE,
  DEFAULT_SHIFT_RULES,
  INITIAL_OUTLETS,
  INITIAL_STAFF_PROFILES,
  MOCK_ADMIN_ACCOUNT,
  MOCK_MEMBERS,
  MOCK_ONLINE_ORDERS,
  MOCK_POS_PRODUCTS,
  MOCK_SHIFT_AUDIT_LOGS,
  MOCK_SHIFT_SWAP_REQUESTS,
  MOCK_STAFF_SHIFTS,
  MOCK_STOCK_MUTATIONS,
} from '@/src/data/mockData';
import { Alert } from '@/src/components/ui/Alert';
import {
  AppRoute,
  AuthSession,
  CreateOutletPayload,
  MemberCustomer,
  OnlineOrder,
  OnlineOrderStatus,
  OutletItem,
  PosPaymentMethod,
  PosProduct,
  PosProductCategory,
  ProfileData,
  SelfAttendanceState,
  ShiftAuditLog,
  ShiftPeriodId,
  ShiftRuleSettings,
  ShiftSummary,
  ShiftSwapRequest,
  ShiftSwapStatus,
  StaffProfileItem,
  StaffShiftEntry,
  StockMutationRecord,
  StockMutationType,
} from '@/src/types/pos';

/** Pelanggan default untuk transaksi kasir tanpa member. */
const WALKIN_CUSTOMER: MemberCustomer = {
  id: 'mem-walkin',
  code: 'WALKIN',
  name: 'Pelanggan Umum',
  tier: 'Walk-in',
  note: '',
  discountRate: 0,
  points: 0,
  totalSpent: 0,
  transactionCount: 0,
  sinceLabel: '',
};

/**
 * Resolusi id backend pelanggan: dari field backendId, atau dari id lokal
 * yang memang id numerik backend (pelanggan hasil muat awal sebelum
 * backendId disimpan). Pelanggan lokal murni tidak punya backendId.
 */
function resolveBackendCustomerId(customer: MemberCustomer): string | undefined {
  if (customer.backendId) return customer.backendId;
  return /^\d+$/.test(customer.id) ? customer.id : undefined;
}

/** Ringkasan hasil transaksi POS dari backend (respons POST /transaksi). */
export interface PosSaleResult {
  transactionId?: string;
  subtotal?: number;
  discount?: number;
  taxAmount?: number;
  totalPrice?: number;
  changeAmount?: number;
  paymentMethod?: string;
}

/** Bentuk respons POST /api/v1/transaksi yang dipakai submitPosSale. */
interface PosSaleResponse {
  transaction?: {
    transaction_id?: string;
    discount?: number;
    tax_amount?: number;
    total_price?: number;
    change_amount?: number;
    payment_method?: string;
  };
  subtotal?: number;
  total_price?: number;
}

interface BackendAuditLogRow {
  id: number | string;
  action?: string;
  subject_type?: string | null;
  description?: string | null;
  created_at?: string | null;
  user?: { name?: string } | null;
}

/** Petakan baris audit backend menjadi log shift UI (null bila bukan aktivitas shift). */
function mapAuditLogToShiftLog(row: BackendAuditLogRow): ShiftAuditLog | null {
  const subject = String(row.subject_type ?? '');
  const action = String(row.action ?? '');
  const isShift =
    subject.endsWith('StaffShift') ||
    subject.endsWith('ShiftSwapRequest') ||
    subject.endsWith('ShiftRule') ||
    action.startsWith('shift') ||
    action.startsWith('attendance.self');
  if (!isShift) return null;

  const category: ShiftAuditLog['category'] = action.startsWith('shift_swap')
    ? 'swap'
    : action.startsWith('attendance.self')
      ? 'self'
      : action.startsWith('shift_rules')
        ? 'preset'
        : 'reassign';
  const date = row.created_at ? new Date(row.created_at) : null;
  const timeStr = date
    ? `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')} WIB`
    : '';

  return {
    id: `aud-${row.id}`,
    timestampLabel: `Hari ini · ${timeStr}`,
    actorName: row.user?.name ?? 'Sistem',
    actionTitle: action,
    detail: row.description ?? '',
    category,
  };
}

/** Rekaman data UI yang dipersistenkan ke database (company_settings). */
interface PersistedWorkspace {
  outlets?: OutletItem[];
  selectedOutletId?: string | null;
  profile?: ProfileData;
  staffProfiles?: StaffProfileItem[];
  onboardingCompleted?: boolean;
  shiftSummary?: ShiftSummary;
  stockMutations?: StockMutationRecord[];
  staffShifts?: StaffShiftEntry[];
  shiftSwapRequests?: ShiftSwapRequest[];
  shiftAuditLogs?: ShiftAuditLog[];
  shiftRules?: ShiftRuleSettings;
  selfAttendance?: SelfAttendanceState;
  products?: PosProduct[];
  customers?: MemberCustomer[];
  onlineOrders?: OnlineOrder[];
  uiState?: Record<string, unknown>;
}

const VALID_ROUTES: AppRoute[] = [
  'auth/login',
  'auth/register',
  'auth/forgot-password',
  'auth/verify',
  'onboarding/select-outlet',
  'onboarding/create-outlet',
  'onboarding/profile-setup',
  'onboarding/pin-setup',
  'onboarding/pin-confirmation',
  'onboarding/setup-complete',
  'onboarding/welcome',
  'dashboard',
  'pos',
  'orders',
  'inventory',
  'customers',
  'shift',
  'reports',
  'settings',
  'admin',
  'employees',
  'attendance',
  'assets',
  'finance/coa',
  'finance/journals',
  'finance/profit-loss',
  'finance/balance-sheet',
  'developer/keys',
  'developer/webhooks',
  'manufacturing',
  'subscription',
];

function parseHashRoute(): AppRoute {
  if (typeof window === 'undefined') return 'auth/login';
  const raw = window.location.hash.replace(/^#\/?/, '') as AppRoute;
  return VALID_ROUTES.includes(raw) ? raw : 'auth/login';
}

interface PosFlowContextValue {
  route: AppRoute;
  navigate: (nextRoute: AppRoute) => void;
  authSession: AuthSession;
  setLoginSession: (identifier: string, rememberMe: boolean) => void;
  setRegisterSession: (payload: {
    fullName: string;
    username?: string;
    email: string;
    phone: string;
  }) => void;
  updatePendingEmail: (nextEmail: string) => void;
  markEmailVerified: () => void;
  outlets: OutletItem[];
  selectedOutletId: string | null;
  selectedOutlet: OutletItem | null;
  selectOutlet: (outletId: string) => void;
  createOutlet: (payload: CreateOutletPayload) => Promise<OutletItem>;
  updateOutlet: (outletId: string, patch: Partial<Omit<OutletItem, 'id'>>) => void;
  profile: ProfileData;
  staffProfiles: StaffProfileItem[];
  addStaffProfile: (next: ProfileData) => StaffProfileItem;
  updateStaffProfile: (staffId: string, patch: Partial<Omit<StaffProfileItem, 'id'>>) => void;
  deleteStaffProfile: (staffId: string) => void;
  updateProfile: (next: ProfileData) => void;
  uiState: Record<string, unknown>;
  updateUiState: (patch: Record<string, unknown>) => void;
  appDataReady: boolean;
  teamRole: string | null;
  canManageAdminFeatures: boolean;
  pinConfigured: boolean;
  hasDraftPin: boolean;
  setDraftPin: (pin: string) => void;
  verifyAndCompletePin: (confirmedPin: string) => Promise<boolean>;
  verifyPinCode: (pin: string) => Promise<boolean>;
  clearDraftPin: () => void;
  onboardingCompleted: boolean;
  markOnboardingComplete: () => void;
  shiftSummary: ShiftSummary;
  updateOpeningCash: (amount: number) => void;
  recordPosSale: (amount: number, method: PosPaymentMethod) => void;
  submitPosSale: (
    items: CartItem[],
    amountPaid: number,
    method: PosPaymentMethod,
    options?: {
      cashReceived?: number;
      discountAmount?: number;
      applyTax?: boolean;
      idempotencyKey?: string;
    }
  ) => Promise<PosSaleResult | undefined>;
  logout: () => Promise<void>;
  onlineOrders: OnlineOrder[];
  toggleOnlineOrderItemCheck: (orderId: string, itemId: string) => Promise<void>;
  checkAllOnlineOrderItems: (orderId: string) => Promise<void>;
  updateOnlineOrderStatus: (
    orderId: string,
    nextStatus: OnlineOrderStatus,
    cancelReason?: string
  ) => Promise<void>;
  products: PosProduct[];
  stockMutations: StockMutationRecord[];
  adjustProductStock: (
    productId: string,
    delta: number,
    type?: StockMutationType,
    note?: string,
    refPrefix?: string
  ) => void;
  addProduct: (payload: Omit<PosProduct, 'id'>) => PosProduct;
  updateProduct: (productId: string, payload: Partial<Omit<PosProduct, 'id'>>) => Promise<void>;
  deleteProducts: (
    productIds: string[]
  ) => Promise<{ deleted: number; failed: number; message?: string }>;
  bulkUpdateCategory: (productIds: string[], category: PosProductCategory, categoryLabel: string) => void;
  bulkApplyMarginPercent: (productIds: string[], marginPercent: number) => void;
  clearAllProducts: () => void;
  loadSampleProducts: () => void;
  customers: MemberCustomer[];
  addCustomer: (payload: Omit<MemberCustomer, 'id'>) => MemberCustomer;
  updateCustomer: (customerId: string, payload: Partial<Omit<MemberCustomer, 'id'>>) => Promise<void>;
  deleteCustomers: (
    customerIds: string[]
  ) => Promise<{ deleted: number; failed: number; message?: string }>;
  bulkUpdateCustomerDiscount: (customerIds: string[], discountRate: number) => void;
  bulkAddCustomerPoints: (
    customerIds: string[],
    pointsDelta: number
  ) => Promise<{ failed: number; message?: string }>;
  awardCustomerPurchase: (customerId: string, amountPaid: number) => void;
  clearAllCustomers: () => void;
  loadSampleCustomers: () => void;
  staffShifts: StaffShiftEntry[];
  shiftSwapRequests: ShiftSwapRequest[];
  shiftAuditLogs: ShiftAuditLog[];
  shiftRules: ShiftRuleSettings;
  selfAttendance: SelfAttendanceState;
  clockInSelf: () => void;
  clockOutSelf: () => void;
  addStaffShift: (payload: {
    staffName: string;
    roleTitle: string;
    phone: string;
    shiftPeriod: ShiftPeriodId;
    outletId?: string;
  }) => StaffShiftEntry;
  bulkReassignShift: (
    shiftIds: string[],
    targetPeriod: ShiftPeriodId,
    reason: string,
    overtimeHours?: number
  ) => void;
  bulkAuthorizeAttendance: (shiftIds: string[]) => void;
  bulkApproveLeave: (shiftIds: string[]) => void;
  authorizeSingleAttendance: (shiftId: string) => void;
  submitShiftSwapRequest: (payload: {
    requesterName: string;
    requesterShiftLabel: string;
    targetPeerName: string;
    targetPeerRole: string;
    targetPeerShiftLabel: string;
    targetDate: string;
    reason: string;
  }) => ShiftSwapRequest;
  resolveShiftSwapRequest: (
    requestId: string,
    status: ShiftSwapStatus,
    reviewNote?: string
  ) => void;
  applyShiftPreset: (preset: '2shift' | '3shift') => void;
  copyLastWeekShifts: () => void;
  clearAllShifts: () => void;
  updateShiftRules: (next: ShiftRuleSettings) => void;
  recordShiftAuditLog: (
    actionTitle: string,
    detail: string,
    category?: ShiftAuditLog['category']
  ) => void;
  resetAllDemoState: () => void;
}

const defaultProfile: ProfileData = {
  fullName: '',
  username: '',
  email: '',
  phone: '',
  role: 'Karyawan',
  bio: '',
  avatarUrl: null,
};

const defaultAuthSession: AuthSession = {
  identifier: '',
  fullName: '',
  email: '',
  phone: '',
  emailVerified: false,
  rememberMe: false,
  mode: 'login',
};

const PosFlowContext = createContext<PosFlowContextValue | null>(null);

export const PosFlowProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [route, setRoute] = useState<AppRoute>(() => parseHashRoute());
  const [authSession, setAuthSession] = useState<AuthSession>(() => {
    try {
      const saved = window.sessionStorage.getItem('warungpos.pending.auth');
      if (saved) {
        return { ...defaultAuthSession, ...(JSON.parse(saved) as Partial<AuthSession>) };
      }
    } catch {
      // Abaikan
    }
    return defaultAuthSession;
  });
  const [outlets, setOutlets] = useState<OutletItem[]>(INITIAL_OUTLETS);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(
    INITIAL_OUTLETS[0]?.id ?? null
  );
  const [profile, setProfile] = useState<ProfileData>(defaultProfile);
  const [staffProfiles, setStaffProfiles] = useState<StaffProfileItem[]>(INITIAL_STAFF_PROFILES);

  // Sensitive PIN values remain strictly in transient React memory (never persisted to storage)
  const [draftPin, setDraftPinState] = useState<string>('');
  const [teamRole, setTeamRole] = useState<string | null>(null);
  const [pinConfigured, setPinConfigured] = useState<boolean>(false);
  const [pinStatusLoaded, setPinStatusLoaded] = useState<boolean>(false);
  const canManageAdminFeatures =
    teamRole === null ? !hasSession() : teamRole === 'owner' || teamRole === 'admin';
  const [onboardingCompleted, setOnboardingCompleted] = useState<boolean>(false);
  const [shiftSummary, setShiftSummary] = useState<ShiftSummary>({
    openingCash: 0,
    cashSales: 0,
    nonCashSales: 0,
    kasbonSales: 0,
    completedOrders: 0,
  });
  const [onlineOrders, setOnlineOrders] = useState<OnlineOrder[]>(MOCK_ONLINE_ORDERS);
  const [products, setProducts] = useState<PosProduct[]>(MOCK_POS_PRODUCTS);
  const [backendCategories, setBackendCategories] = useState<BackendCategory[]>([]);
  const [backendUnits, setBackendUnits] = useState<BackendUnit[]>([]);
  const [stockMutations, setStockMutations] = useState<StockMutationRecord[]>(
    MOCK_STOCK_MUTATIONS
  );
  const [customers, setCustomers] = useState<MemberCustomer[]>([WALKIN_CUSTOMER]);
  const [outletSwitchError, setOutletSwitchError] = useState<string | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setOutletSwitchError(detail || 'Gagal mengganti outlet. Silakan coba lagi.');
      window.setTimeout(() => setOutletSwitchError(null), 6000);
    };
    window.addEventListener('warungpos:outlet-error', handler);
    return () => window.removeEventListener('warungpos:outlet-error', handler);
  }, []);

  const [shiftError, setShiftError] = useState<string | null>(null);

  useEffect(() => {
    const handler = (event: Event) => {
      const detail = (event as CustomEvent<string>).detail;
      setShiftError(detail || 'Operasi shift gagal. Silakan coba lagi.');
      window.setTimeout(() => setShiftError(null), 6000);
    };
    window.addEventListener('warungpos:shift-error', handler);
    return () => window.removeEventListener('warungpos:shift-error', handler);
  }, []);
  const [staffShifts, setStaffShifts] = useState<StaffShiftEntry[]>(MOCK_STAFF_SHIFTS);
  const [shiftSwapRequests, setShiftSwapRequests] = useState<ShiftSwapRequest[]>(
    MOCK_SHIFT_SWAP_REQUESTS
  );
  const [shiftAuditLogs, setShiftAuditLogs] = useState<ShiftAuditLog[]>(
    MOCK_SHIFT_AUDIT_LOGS
  );
  const [shiftRules, setShiftRules] = useState<ShiftRuleSettings>(DEFAULT_SHIFT_RULES);
  const [selfAttendance, setSelfAttendance] = useState<SelfAttendanceState>(
    DEFAULT_SELF_ATTENDANCE
  );
  const [uiState, setUiState] = useState<Record<string, unknown>>({});
  const [appDataReady, setAppDataReady] = useState<boolean>(false);

  const navigate = useCallback((nextRoute: AppRoute) => {
    setRoute(nextRoute);
    const nextHash = `#/${nextRoute}`;
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    if (!window.location.hash) {
      window.location.hash = '#/auth/login';
    }
    const handleHashChange = () => {
      setRoute(parseHashRoute());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  /** Muat ulang log audit aktivitas shift dari backend (setelah aksi shift). */
  const loadShiftAuditLogs = useCallback(async () => {
    if (!hasSession()) return;
    try {
      const res = await apiFetch<{ data?: BackendAuditLogRow[] }>('/audit-logs?per_page=100');
      const mapped = (res.data ?? [])
        .map(mapAuditLogToShiftLog)
        .filter((log): log is ShiftAuditLog => log !== null);
      setShiftAuditLogs(mapped);
    } catch {
      // Daftar log lokal yang sudah ada tetap dipakai bila backend tak terjangkau.
    }
  }, []);

  /**
   * Menarik data inti dari backend setelah token tersedia.
   * Gagal pada satu endpoint tidak membatalkan endpoint lainnya.
   */
  const loadBackendData = useCallback(async () => {
    if (!hasSession()) return;
    if (!hasUsableToken()) {
      const refreshed = await refreshAccessToken();
      if (!refreshed) return;
    }

    const listFrom = <T,>(payload: unknown): T[] => {
      if (Array.isArray(payload)) return payload as T[];
      if (payload && typeof payload === 'object') {
        const value = (payload as Record<string, unknown>).data;
        if (Array.isArray(value)) return value as T[];
      }
      return [];
    };

    const [
      meResult,
      teamsResult,
      productsResult,
      customersResult,
      transactionsResult,
      ingestionOrdersResult,
      shiftsResult,
      swapRequestsResult,
      shiftRulesResult,
      selfAttendanceResult,
      auditLogsResult,
      categoriesResult,
      unitsResult,
      pinResult,
      appDataResult,
    ] = await Promise.allSettled([
      apiFetch<{ data: { user: BackendUser; team: BackendTeam | null; role?: string } }>(
        '/auth/me'
      ),
      apiFetch<{ data: BackendTeam[] }>('/auth/teams'),
      apiFetch<BackendProduct[]>('/produk'),
      apiFetch<{ data: BackendCustomer[] }>('/customers'),
      apiFetch<{ data: BackendTransaction[] }>('/transaksi?limit=50'),
      apiFetch<{ data: BackendIngestionOrder[] }>('/orders?limit=50'),
      apiFetch<{ data: BackendStaffShift[] }>('/shifts'),
      apiFetch<{ data: BackendShiftSwapRequest[] }>('/shift-swap-requests'),
      apiFetch<{ data: BackendShiftRule }>('/shift-rules'),
      apiFetch<{
        data?: {
          today_attendance?: { clock_in?: string | null; clock_out?: string | null } | null;
        };
      }>('/shift-self-attendance'),
      apiFetch<{ data: BackendAuditLogRow[] }>('/audit-logs?per_page=100'),
      apiFetch<{ data: BackendCategory[] }>('/kategori'),
      apiFetch<{ data: BackendUnit[] }>('/satuan'),
      apiFetch<{ data: { pin_configured: boolean } }>('/auth/pin'),
      apiFetch<{ data: PersistedWorkspace }>('/app-data'),
    ]);

    if (meResult.status === 'fulfilled') {
      const me = meResult.value.data;
      if (me?.user) {
        const user = me.user;
        const resolvedTeamRole = me.team?.role ?? me.role ?? null;
        const mappedUiRole: ProfileData['role'] =
          resolvedTeamRole === 'owner' || resolvedTeamRole === 'admin'
            ? 'Admin (Owner)'
            : resolvedTeamRole === 'cashier'
              ? 'Kasir'
              : resolvedTeamRole === 'manager'
                ? 'Supervisor'
                : 'Kasir'; // fallback aman: role tidak dikenali → Kasir
        setAuthSession((prev) => ({
          ...prev,
          identifier: user.email || prev.identifier,
          fullName: user.name || prev.fullName,
          email: user.email || prev.email,
          emailVerified: Boolean(user.email_verified_at),
        }));
        setProfile((prev) => ({
          ...prev,
          fullName: user.name || prev.fullName,
          email: user.email || prev.email,
          username: user.email ? user.email.split('@')[0] : prev.username,
          role: mappedUiRole, // selalu set, tidak skip
        }));
      }
      if (me?.team) {
        const teamIdStr = String(me.team.id);
        setSelectedOutletId(teamIdStr);
        setActiveTeamId(teamIdStr);
        setTeamRole(me.team.role ?? null);
      } else if (me?.role) {
        setTeamRole(me.role);
      }
    }

    if (teamsResult.status === 'fulfilled') {
      const teams = listFrom<BackendTeam>(teamsResult.value);
      const mapped = teams.map(toOutlet);
      if (mapped.length > 0) {
        setOutlets(mapped);
        setSelectedOutletId((current) => {
          const stillExists = mapped.some((outlet) => outlet.id === current);
          const currentTeam =
            meResult.status === 'fulfilled' ? meResult.value.data?.team : null;
          return stillExists
            ? current
            : currentTeam
              ? String(currentTeam.id)
              : (mapped[0]?.id ?? null);
        });
      }
    }

    const backendProducts =
      productsResult.status === 'fulfilled'
        ? listFrom<BackendProduct>(productsResult.value).map(toPosProduct)
        : null;

    if (backendProducts !== null) {
      setProducts(backendProducts);
    }

    const backendCustomers =
      customersResult.status === 'fulfilled'
        ? listFrom<BackendCustomer>(customersResult.value).map(toMemberCustomer)
        : null;

    if (backendCustomers !== null) {
      setCustomers([WALKIN_CUSTOMER, ...backendCustomers]);
    }

    const backendSaleOrders =
      transactionsResult.status === 'fulfilled'
        ? listFrom<BackendTransaction>(transactionsResult.value).map(toOnlineOrder)
        : null;
    const backendIngestionOrders =
      ingestionOrdersResult.status === 'fulfilled'
        ? listFrom<BackendIngestionOrder>(ingestionOrdersResult.value).map(toIngestionOnlineOrder)
        : null;
    const backendOrdersAll =
      backendSaleOrders !== null || backendIngestionOrders !== null
        ? [
            ...(backendIngestionOrders ?? []),
            ...(backendSaleOrders ?? []).filter(
              (saleOrder) => !(backendIngestionOrders ?? []).some((ing) => ing.id === saleOrder.id)
            ),
          ]
        : null;

    if (backendOrdersAll !== null) {
      setOnlineOrders(backendOrdersAll);
    }

    // Domain shift dari backend (menggantikan persistensi /app-data).
    if (shiftsResult.status === 'fulfilled') {
      setStaffShifts(listFrom<BackendStaffShift>(shiftsResult.value).map(toStaffShiftEntry));
    }
    if (swapRequestsResult.status === 'fulfilled') {
      setShiftSwapRequests(
        listFrom<BackendShiftSwapRequest>(swapRequestsResult.value).map(toShiftSwapRequest)
      );
    }
    if (shiftRulesResult.status === 'fulfilled' && shiftRulesResult.value.data) {
      setShiftRules(toShiftRuleSettings(shiftRulesResult.value.data));
    }
    if (selfAttendanceResult.status === 'fulfilled' && selfAttendanceResult.value.data) {
      setSelfAttendance(
        toSelfAttendanceState(
          selfAttendanceResult.value.data.today_attendance,
          DEFAULT_SELF_ATTENDANCE
        )
      );
    }
    if (auditLogsResult.status === 'fulfilled') {
      setShiftAuditLogs(
        listFrom<BackendAuditLogRow>(auditLogsResult.value)
          .map(mapAuditLogToShiftLog)
          .filter((log): log is ShiftAuditLog => log !== null)
      );
    }

    if (categoriesResult.status === 'fulfilled') {
      setBackendCategories(listFrom<BackendCategory>(categoriesResult.value));
    }

    if (unitsResult.status === 'fulfilled') {
      setBackendUnits(listFrom<BackendUnit>(unitsResult.value));
    }

    if (pinResult.status === 'fulfilled') {
      setPinConfigured(Boolean(pinResult.value.data?.pin_configured));
      setPinStatusLoaded(true);
    }

    // Data dokumen UI dari database menggantikan nilai awan/mock setelah data inti selesai.
    if (appDataResult.status === 'fulfilled') {
      const workspace = appDataResult.value.data ?? {};

      if (Array.isArray(workspace.products)) {
        if (backendProducts !== null) {
          const uiByKey = new Map<string, PosProduct>();
          for (const wp of workspace.products) {
            if (wp.sku) uiByKey.set(`sku:${wp.sku.toLowerCase()}`, wp);
            uiByKey.set(`id:${wp.id}`, wp);
          }
          setProducts(
            backendProducts.map((bp) => {
              const saved =
                (bp.sku ? uiByKey.get(`sku:${bp.sku.toLowerCase()}`) : undefined) ??
                uiByKey.get(`id:${bp.id}`);
              if (!saved) return bp;
              return {
                ...bp,
                imagePreviewUrl: saved.imagePreviewUrl ?? bp.imagePreviewUrl,
                sellInPos: saved.sellInPos ?? bp.sellInPos,
                sellOnline: saved.sellOnline ?? bp.sellOnline,
                category: saved.category ?? bp.category,
                categoryLabel: saved.categoryLabel || bp.categoryLabel,
              };
            })
          );
        } else {
          setProducts(workspace.products);
        }
      }
      if (Array.isArray(workspace.customers)) {
        const savedCustomers = workspace.customers.filter((c) => c.id !== 'mem-walkin');
        if (backendCustomers !== null) {
          // Field kanonik (nama/kontak/poin) selalu dari backend; /app-data
          // hanya menyumbang field UI (diskon, tier, total belanja, label).
          const savedByBackendId = new Map<string, MemberCustomer>();
          for (const saved of savedCustomers) {
            const key = resolveBackendCustomerId(saved);
            if (key) savedByBackendId.set(key, saved);
          }
          const mergedCustomers = backendCustomers.map((bp) => {
            const saved = savedByBackendId.get(bp.backendId ?? bp.id);
            if (!saved) return bp;
            return {
              ...bp,
              code: saved.code ?? bp.code,
              tier: saved.tier ?? bp.tier,
              gender: saved.gender ?? bp.gender,
              birthDate: saved.birthDate ?? bp.birthDate,
              note: saved.note ?? bp.note,
              discountRate: saved.discountRate ?? bp.discountRate,
              totalSpent: saved.totalSpent ?? bp.totalSpent,
              transactionCount: saved.transactionCount ?? bp.transactionCount,
              creditLimit: saved.creditLimit ?? bp.creditLimit,
              sinceLabel: saved.sinceLabel ?? bp.sinceLabel,
            };
          });
          // Pelanggan lokal murni (dibuat saat offline) dipertahankan.
          // Yang punya backendId tetapi tidak ada di backend berarti sudah
          // dihapus di server — jangan dihidupkan lagi dari /app-data.
          const localOnly = savedCustomers.filter(
            (saved) =>
              !resolveBackendCustomerId(saved) &&
              !backendCustomers.some((bp) => bp.id === saved.id)
          );
          setCustomers([WALKIN_CUSTOMER, ...mergedCustomers, ...localOnly]);
        } else {
          setCustomers([WALKIN_CUSTOMER, ...savedCustomers]);
        }
      }
      if (Array.isArray(workspace.onlineOrders) && backendOrdersAll === null) {
        setOnlineOrders(workspace.onlineOrders);
      }
      if (Array.isArray(workspace.outlets) && workspace.outlets.length > 0) {
        setOutlets(workspace.outlets);
        if (workspace.outlets.some((outlet) => outlet.id === workspace.selectedOutletId)) {
          setSelectedOutletId(workspace.selectedOutletId ?? null);
        }
      }
      if (workspace.profile) {
        setProfile((prev) => ({ ...prev, ...workspace.profile }));
      }
      if (Array.isArray(workspace.staffProfiles)) {
        setStaffProfiles(workspace.staffProfiles);
      }
      if (typeof workspace.onboardingCompleted === 'boolean') {
        setOnboardingCompleted(workspace.onboardingCompleted);
      }
      if (workspace.shiftSummary) {
        setShiftSummary(workspace.shiftSummary);
      }
      if (Array.isArray(workspace.stockMutations)) {
        setStockMutations(workspace.stockMutations);
      }
      // staffShifts/shiftSwapRequests/shiftAuditLogs/shiftRules/selfAttendance
      // TIDAK lagi diterapkan dari /app-data: domain shift kini bersumber
      // dari backend (dimuat di atas) dan tidak ditulis balik ke workspace.
      if (workspace.uiState) {
        setUiState(workspace.uiState);
      }
    }

    setAppDataReady(true);
  }, []);

  const onlineOrdersRef = useRef(onlineOrders);
  useEffect(() => {
    onlineOrdersRef.current = onlineOrders;
  }, [onlineOrders]);

  // Polling status antrean ingestion (QUEUED/PROCESSING) tiap 8 detik.
  // Interval dibuat sekali di mount provider; pengambilan data dilewati
  // saat belum ada sesi, dan interval dibersihkan saat provider unmount.
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (!hasSession()) return;
      const pending = onlineOrdersRef.current.filter(
        (order) => order.ingestionStatus === 'QUEUED' || order.ingestionStatus === 'PROCESSING'
      );
      if (pending.length === 0) return;

      void (async () => {
        const results = await Promise.allSettled(
          pending.map((order) =>
            apiFetch<{ status?: string }>(`/orders/${encodeURIComponent(order.id)}/status`)
          )
        );
        const updates = new Map<string, string>();
        results.forEach((result, index) => {
          if (result.status === 'fulfilled' && result.value?.status) {
            updates.set(pending[index].id, result.value.status);
          }
        });
        if (updates.size === 0) return;

        setOnlineOrders((prev) =>
          prev.map((ord) => {
            const nextIngestion = updates.get(ord.id);
            if (!nextIngestion) return ord;
            const derived: OnlineOrderStatus | null =
              nextIngestion === 'SUCCESS'
                ? 'completed'
                : nextIngestion === 'FAILED'
                  ? 'cancelled'
                  : null;
            const canAutoAdvance =
              derived !== null &&
              (ord.status === 'new' || ord.status === 'preparing' || ord.status === 'ready');
            return {
              ...ord,
              ingestionStatus: nextIngestion,
              ...(canAutoAdvance ? { status: derived } : {}),
            };
          })
        );
      })();
    }, 8000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!hasSession()) return;
    void loadBackendData();
  }, [loadBackendData]);

  useEffect(() => {
    const handleSessionExpired = () => {
      setAppDataReady(false);
      setTeamRole(null);
      setPinConfigured(false);
      setPinStatusLoaded(false);
      setAuthSession(defaultAuthSession);
      navigate('auth/login');
    };
    window.addEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, handleSessionExpired);
  }, [navigate]);

  // Wajibkan user baru (Admin/Owner) yang belum memiliki PIN untuk membuat PIN terlebih dahulu,
  // dan cegah role non-admin (mis. Kasir) mengakses halaman atur PIN atau Kontrol Admin.
  useEffect(() => {
    if (!hasSession()) return;
    if (teamRole !== null && !canManageAdminFeatures) {
      const adminOnlyRoutes: AppRoute[] = [
        'admin',
        'onboarding/pin-setup',
        'onboarding/pin-confirmation',
      ];
      if (adminOnlyRoutes.includes(route)) {
        navigate(onboardingCompleted ? 'dashboard' : 'onboarding/profile-setup');
      }
      return;
    }
    if (!pinStatusLoaded || pinConfigured || !canManageAdminFeatures) return;
    const allowedWithoutPin: AppRoute[] = [
      'auth/login',
      'auth/register',
      'auth/forgot-password',
      'auth/verify',
      'onboarding/pin-setup',
      'onboarding/pin-confirmation',
    ];
    if (!allowedWithoutPin.includes(route)) {
      navigate('onboarding/pin-setup');
    }
  }, [route, teamRole, canManageAdminFeatures, pinStatusLoaded, pinConfigured, onboardingCompleted, navigate]);

  /** Simpan seluruh data UI ke database setelah hydrasi awal selesai. */
  useEffect(() => {
    if (!appDataReady || !hasSession()) return;

    const workspace: PersistedWorkspace = {
      outlets,
      selectedOutletId,
      profile,
      staffProfiles,
      onboardingCompleted,
      shiftSummary,
      stockMutations,
      products,
      customers: customers.filter((customer) => customer.id !== 'mem-walkin'),
      onlineOrders,
      uiState,
    };

    const timer = window.setTimeout(() => {
      void api.put('/app-data', { data: workspace }).catch((error) => {
        console.error('Gagal menyimpan data workspace ke backend:', error);
      });
    }, 150);

    return () => window.clearTimeout(timer);
  }, [
    appDataReady,
    outlets,
    selectedOutletId,
    profile,
    staffProfiles,
    onboardingCompleted,
    shiftSummary,
    stockMutations,
    staffShifts,
    shiftSwapRequests,
    shiftAuditLogs,
    shiftRules,
    selfAttendance,
    products,
    customers,
    onlineOrders,
    uiState,
  ]);

  const updateUiState = useCallback((patch: Record<string, unknown>) => {
    setUiState((prev) => ({ ...prev, ...patch }));
  }, []);

  const setLoginSession = useCallback((identifier: string, rememberMe: boolean) => {
    try {
      window.sessionStorage.removeItem('warungpos.pending.auth');
    } catch {
      // Abaikan
    }
    const clean = identifier.trim();
    const normalized = clean.toLowerCase();
    const isAdmin =
      normalized === MOCK_ADMIN_ACCOUNT.username ||
      normalized === MOCK_ADMIN_ACCOUNT.email;

    if (isAdmin) {
      setAuthSession({
        identifier: MOCK_ADMIN_ACCOUNT.username,
        fullName: MOCK_ADMIN_ACCOUNT.fullName,
        email: MOCK_ADMIN_ACCOUNT.email,
        phone: MOCK_ADMIN_ACCOUNT.phone,
        emailVerified: true,
        rememberMe,
        mode: 'login',
      });

      setProfile((prev) => ({
        ...prev,
        fullName: MOCK_ADMIN_ACCOUNT.fullName,
        username: MOCK_ADMIN_ACCOUNT.username,
        email: MOCK_ADMIN_ACCOUNT.email,
        phone: MOCK_ADMIN_ACCOUNT.phone,
        role: MOCK_ADMIN_ACCOUNT.role,
        bio: MOCK_ADMIN_ACCOUNT.bio,
      }));
      if (hasSession()) void loadBackendData();
      return;
    }

    const looksLikeEmail = clean.includes('@');
    const derivedName = looksLikeEmail
      ? clean.split('@')[0].replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
      : clean.replace(/[._-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

    setAuthSession({
      identifier: clean,
      fullName: derivedName || 'Merchant Partner',
      email: looksLikeEmail ? clean : `${clean.toLowerCase().replace(/\s+/g, '')}@warungpos.id`,
      phone: '081234567890',
      emailVerified: true,
      rememberMe,
      mode: 'login',
    });

    setProfile((prev) => ({
      ...prev,
      fullName: derivedName || prev.fullName,
      username: looksLikeEmail ? clean.split('@')[0] : clean.toLowerCase().replace(/\s+/g, ''),
      email: looksLikeEmail ? clean : prev.email,
    }));
    if (hasSession()) void loadBackendData();
  }, [loadBackendData]);

  // Tangani callback OAuth (Google via Keycloak OIDC) jika URL mengandung ?code=... atau ?error=...
  useEffect(() => {
    if (typeof window === 'undefined' || !window.location.search) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get('code');
    const state = params.get('state');
    const oauthError = params.get('error');
    const oauthErrorDesc = params.get('error_description');

    if (!oauthError && !(code && hasPendingOAuth())) return;

    const cleanUrl = `${window.location.pathname}${window.location.hash || '#/auth/login'}`;
    window.history.replaceState({}, '', cleanUrl);

    const publishError = (message: string) => {
      try {
        window.sessionStorage.setItem('warungpos.oauth.error', message);
      } catch {
        // Abaikan
      }
      window.dispatchEvent(new CustomEvent('warungpos:oauth-error', { detail: message }));
    };

    if (oauthError) {
      publishError(oauthErrorDesc || `Login Google dibatalkan atau gagal (${oauthError}).`);
      navigate('auth/login');
      return;
    }

    if (code) {
      void (async () => {
        try {
          await exchangeOAuthCode(code, state);
          let identifier = 'google-user';
          let hasPin = true;
          let isAdmin = true;
          const [meRes, pinRes] = await Promise.allSettled([
            apiFetch<{ data?: { email?: string; name?: string; team?: { role?: string } } }>('/auth/me'),
            apiFetch<{ data?: { pin_configured?: boolean } }>('/auth/pin'),
          ]);
          if (meRes.status === 'fulfilled') {
            identifier = meRes.value?.data?.email || meRes.value?.data?.name || identifier;
            const fetchedRole = meRes.value?.data?.team?.role ?? null;
            if (fetchedRole) {
              setTeamRole(fetchedRole);
              isAdmin = fetchedRole === 'owner' || fetchedRole === 'admin';
            }
          }
          if (pinRes.status === 'fulfilled') {
            hasPin = Boolean(pinRes.value?.data?.pin_configured);
            setPinConfigured(hasPin);
            setPinStatusLoaded(true);
          }
          setLoginSession(identifier, true);
          navigate(!hasPin && isAdmin ? 'onboarding/pin-setup' : 'onboarding/select-outlet');
        } catch (err) {
          const message =
            err instanceof Error ? err.message : 'Gagal menyelesaikan login Google.';
          publishError(message);
          navigate('auth/login');
        }
      })();
    }
  }, [navigate, setLoginSession]);

  const setRegisterSession = useCallback(
    (payload: {
      fullName: string;
      username?: string;
      email: string;
      phone: string;
    }) => {
      const cleanedUsername = payload.username
        ?.trim()
        .toLowerCase()
        .replace(/[^a-z0-9._]/g, '');
      const usernameSuggestion =
        cleanedUsername ||
        payload.email
          .split('@')[0]
          .toLowerCase()
          .replace(/[^a-z0-9._]/g, '');

      const nextSession: AuthSession = {
        identifier: payload.email,
        fullName: payload.fullName.trim(),
        email: payload.email.trim(),
        phone: payload.phone.trim(),
        emailVerified: false,
        rememberMe: false,
        mode: 'register',
      };
      setAuthSession(nextSession);
      try {
        window.sessionStorage.setItem('warungpos.pending.auth', JSON.stringify(nextSession));
      } catch {
        // Abaikan
      }

      setProfile((prev) => ({
        ...prev,
        fullName: payload.fullName.trim(),
        username: usernameSuggestion || 'merchant',
        email: payload.email.trim(),
        phone: payload.phone.trim(),
      }));

      setPinConfigured(false);
      setDraftPinState('');
      setOnboardingCompleted(false);
    },
    []
  );

  const updatePendingEmail = useCallback((nextEmail: string) => {
    const trimmed = nextEmail.trim();
    setAuthSession((prev) => {
      const next = {
        ...prev,
        email: trimmed,
        identifier: trimmed,
        emailVerified: false,
      };
      try {
        window.sessionStorage.setItem('warungpos.pending.auth', JSON.stringify(next));
      } catch {
        // Abaikan
      }
      return next;
    });
    setProfile((prev) => ({
      ...prev,
      email: trimmed,
    }));
  }, []);

  const markEmailVerified = useCallback(() => {
    try {
      window.sessionStorage.removeItem('warungpos.pending.auth');
    } catch {
      // Abaikan
    }
    setAuthSession((prev) => ({ ...prev, emailVerified: true }));
  }, []);

  const selectOutlet = useCallback(
    (outletId: string) => {
      void (async () => {
        const previousId = selectedOutletId;
        if (outletId === previousId) return;

        setSelectedOutletId(outletId);
        setActiveTeamId(outletId);
        if (!hasSession()) return;

        try {
          const target = outlets.find((o) => o.id === outletId);
          let slug = target?.slug;
          if (!slug) {
            const teamsRes = await apiFetch<{ data?: BackendTeam[] }>('/auth/teams');
            slug = teamsRes.data?.find((t) => String(t.id) === outletId)?.slug;
          }
          if (!slug) {
            throw new ApiError('Outlet tidak ditemukan di server.', 404);
          }

          await api.post('/auth/switch-team', { team: slug });

          // Muat ulang seluruh data milik workspace baru (termasuk PIN).
          void loadBackendData();
        } catch (error) {
          // Gagal: kembalikan outlet aktif sebelumnya dan tampilkan error.
          setSelectedOutletId(previousId);
          if (previousId) setActiveTeamId(previousId);
          console.error('Gagal mengganti outlet:', error);
          window.dispatchEvent(
            new CustomEvent('warungpos:outlet-error', {
              detail:
                error instanceof ApiError
                  ? error.message
                  : 'Gagal mengganti outlet. Silakan coba lagi.',
            })
          );
        }
      })();
    },
    [outlets, selectedOutletId, loadBackendData]
  );

  /**
   * Buat outlet baru sebagai workspace/team sungguhan di backend
   * (POST /team; user menjadi owner). Detail formulir selain nama
   * (kontak/alamat/kode) adalah field UI outlet yang tetap disimpan
   * lewat /app-data. Melempar ApiError bila server menolak.
   */
  const createOutlet = useCallback(async (payload: CreateOutletPayload): Promise<OutletItem> => {
    const response = await api.post<{ data?: BackendTeam }>('/team', {
      name: payload.name.trim(),
    });
    const team = response?.data;
    if (!team) {
      throw new ApiError('Server tidak mengembalikan data outlet baru.', 502);
    }

    const created: OutletItem = {
      ...toOutlet(team),
      code: payload.code.trim().toUpperCase() || String(team.slug ?? team.id),
      phone: payload.phone.trim(),
      email: payload.email.trim(),
      address: payload.address.trim(),
      province: payload.province,
      city: payload.city.trim(),
      district: payload.district.trim(),
      postalCode: payload.postalCode.trim(),
      description: payload.description.trim() || undefined,
      status: 'active',
      category: 'Outlet Baru',
    };
    setOutlets((prev) => [created, ...prev.filter((o) => o.id !== created.id)]);
    setSelectedOutletId(created.id);
    setActiveTeamId(created.id);
    if (hasSession()) {
      void apiFetch<{ data: { pin_configured: boolean } }>('/auth/pin')
        .then((res) => {
          if (res?.data) {
            setPinConfigured(Boolean(res.data.pin_configured));
          }
        })
        .catch(() => {});
    }
    return created;
  }, []);

  const updateOutlet = useCallback(
    (outletId: string, patch: Partial<Omit<OutletItem, 'id'>>) => {
      setOutlets((prev) =>
        prev.map((item) => (item.id === outletId ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const updateProfile = useCallback((next: ProfileData) => {
    setProfile(next);
    setAuthSession((prev) => ({
      ...prev,
      fullName: next.fullName,
      email: next.email,
      phone: next.phone,
    }));
  }, []);

  const addStaffProfile = useCallback((next: ProfileData): StaffProfileItem => {
    const initials = next.fullName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'WP';

    const created: StaffProfileItem = {
      ...next,
      id: `staff-custom-${Date.now()}`,
      initials,
      pinConfigured: false,
    };
    setStaffProfiles((prev) => [...prev, created]);
    return created;
  }, []);

  const updateStaffProfile = useCallback(
    (staffId: string, patch: Partial<Omit<StaffProfileItem, 'id'>>) => {
      setStaffProfiles((prev) =>
        prev.map((st) => {
          if (st.id !== staffId) return st;
          const nextName = patch.fullName ?? st.fullName;
          const initials =
            nextName
              .trim()
              .split(/\s+/)
              .slice(0, 2)
              .map((p) => p[0]?.toUpperCase() ?? '')
              .join('') || st.initials;
          return { ...st, ...patch, initials };
        })
      );
    },
    []
  );

  const deleteStaffProfile = useCallback((staffId: string) => {
    setStaffProfiles((prev) => prev.filter((st) => st.id !== staffId));
  }, []);

  const setDraftPin = useCallback((pin: string) => {
    setDraftPinState(pin);
  }, []);

  const verifyAndCompletePin = useCallback(
    async (confirmedPin: string): Promise<boolean> => {
      if (draftPin.length !== 6 || confirmedPin !== draftPin) {
        return false;
      }
      if (!hasSession()) return false;

      try {
        await api.post('/auth/pin', { pin: confirmedPin });
      } catch {
        return false;
      }
      setDraftPinState('');
      setPinConfigured(true);
      setPinStatusLoaded(true);
      return true;
    },
    [draftPin]
  );

  const verifyPinCode = useCallback(async (pin: string): Promise<boolean> => {
    if (pin.length !== 6) return false;
    // Jika tidak ada sesi (token), PIN tidak bisa diverifikasi ke server
    if (!hasSession()) return false;

    try {
      const res = await api.post<{ data: { valid: boolean } }>('/auth/pin/verify', { pin });
      return Boolean(res?.data?.valid);
    } catch (err) {
      // 422 dari backend berarti PIN salah (Hash::check gagal) → false
      // Error jaringan / server lain juga false agar tidak bypass keamanan
      return false;
    }
  }, []);

  const clearDraftPin = useCallback(() => {
    setDraftPinState('');
  }, []);

  const markOnboardingComplete = useCallback(() => {
    setOnboardingCompleted(true);
  }, []);

  const updateOpeningCash = useCallback((amount: number) => {
    setShiftSummary((prev) => ({ ...prev, openingCash: Math.max(0, amount) }));
  }, []);

  const recordPosSale = useCallback((amount: number, method: PosPaymentMethod) => {
    setShiftSummary((prev) => ({
      ...prev,
      completedOrders: prev.completedOrders + 1,
      cashSales: method === 'cash' ? prev.cashSales + amount : prev.cashSales,
      nonCashSales:
        method === 'qris' || method === 'edc'
          ? prev.nonCashSales + amount
          : prev.nonCashSales,
      kasbonSales: method === 'kasbon' ? prev.kasbonSales + amount : prev.kasbonSales,
    }));
  }, []);

  /**
   * Mencatat transaksi POS ke backend lewat POST /transaksi (satu-satunya
   * endpoint transaksi kasir: metode bayar, diskon, PPN, kembalian, dan
   * idempotency diproses server; stok dipotong tepat sekali di sana).
   * Melempar ApiError bila server menolak — pemanggil wajib menampilkannya
   * dan tidak melanjutkan alur sukses. Tanpa sesi (mode demo/offline)
   * transaksi hanya dicatat lokal seperti sebelumnya.
   */
  const submitPosSale = useCallback(
    async (
      items: CartItem[],
      amountPaid: number,
      method: PosPaymentMethod,
      options?: {
        cashReceived?: number;
        discountAmount?: number;
        applyTax?: boolean;
        idempotencyKey?: string;
      }
    ): Promise<PosSaleResult | undefined> => {
      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;
      const dateStr = new Intl.DateTimeFormat('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(now);
      const newTrxRef = `TRX-${Date.now().toString().slice(-6)}`;

      const localOrder: OnlineOrder = {
        id: newTrxRef,
        orderNumber: newTrxRef,
        status: 'completed',
        createdAtLabel: `${dateStr}, ${timeStr}`,
        relativeTimeLabel: timeStr,
        periodGroup: 'today',
        channel: 'App Pelanggan',
        customerName: 'Pelanggan Umum',
        customerInitials: 'PU',
        customerLabel: 'Pelanggan',
        customerPhone: '-',
        deliveryMethod: 'pickup',
        addressShort: '-',
        addressDetail: '',
        paymentType: method === 'qris' ? 'qris' : method === 'cash' ? 'cod' : 'transfer',
        paymentLabel: method === 'cash' ? 'Tunai' : method === 'qris' ? 'QRIS' : method.toUpperCase(),
        paymentPaid: true,
        paymentRef: newTrxRef,
        shippingFee: 0,
        discountAmount: options?.discountAmount ?? 0,
        items: items.map((ci, idx) => ({
          id: `${ci.product.sku || 'item'}-${idx}`,
          name: ci.product.name,
          spec: '',
          rackLocation: '',
          category: ci.product.category,
          quantity: ci.quantity,
          unitPrice: ci.product.price,
          checked: true,
        })),
      };

      if (!hasSession() || items.length === 0) {
        setOnlineOrders((prev) => [localOrder, ...prev]);
        return undefined;
      }

      const body: Record<string, unknown> = {
        items: items.map((item) => ({
          sku: item.product.sku,
          quantity: item.quantity,
        })),
        payment_method: method,
        apply_tax: options?.applyTax ?? false,
      };
      if (options?.discountAmount !== undefined) {
        body.discount_amount = options.discountAmount;
      }
      if (method === 'cash') {
        body.cash_received = options?.cashReceived ?? amountPaid;
      }

      const idempotencyKey =
        options?.idempotencyKey ??
        (typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `pos-${Date.now()}-${Math.floor(Math.random() * 1e9)}`);

      const response = await apiFetch<PosSaleResponse>('/transaksi', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify(body),
      });

      setOnlineOrders((prev) => [localOrder, ...prev]);

      const tx = response?.transaction;
      return {
        transactionId: tx?.transaction_id,
        subtotal: response?.subtotal,
        discount: tx?.discount,
        taxAmount: tx?.tax_amount,
        totalPrice: response?.total_price ?? tx?.total_price,
        changeAmount: tx?.change_amount,
        paymentMethod: tx?.payment_method,
      };
    },
    []
  );

  const logout = useCallback(async () => {
    await logoutFromBackend();
    clearTokens();
    setAuthSession(defaultAuthSession);
  }, []);

  // Item pesanan dari backend membawa id numerik order_items; pesanan lokal
  // murni (mis. hasil submitPosSale sebelum reload) tidak punya id backend.
  const backendItemIdOf = (itemId: string): number | undefined =>
    /^\d+$/.test(itemId) ? Number(itemId) : undefined;

  const toggleOnlineOrderItemCheck = useCallback(
    async (orderId: string, itemId: string): Promise<void> => {
      const target = onlineOrders.find((ord) => ord.id === orderId);
      const targetItem = target?.items.find((item) => item.id === itemId);
      if (!target || !targetItem) return;

      setOnlineOrders((prev) =>
        prev.map((ord) =>
          ord.id !== orderId
            ? ord
            : {
                ...ord,
                items: ord.items.map((item) =>
                  item.id === itemId ? { ...item, checked: !item.checked } : item
                ),
              }
        )
      );

      const backendItemId = backendItemIdOf(itemId);
      if (!hasSession() || !target.source || backendItemId === undefined) return;

      try {
        await api.patch(`/orders/${encodeURIComponent(orderId)}/status`, {
          items: [{ id: backendItemId, checked: !targetItem.checked }],
        });
      } catch (error) {
        setOnlineOrders((prev) => prev.map((ord) => (ord.id === orderId ? target : ord)));
        console.error('Gagal menyimpan checklist pesanan ke backend:', error);
        throw error;
      }
    },
    [onlineOrders]
  );

  const checkAllOnlineOrderItems = useCallback(
    async (orderId: string): Promise<void> => {
      const target = onlineOrders.find((ord) => ord.id === orderId);
      if (!target) return;

      const allChecked = target.items.every((item) => item.checked);
      const nextChecked = !allChecked;

      setOnlineOrders((prev) =>
        prev.map((ord) =>
          ord.id !== orderId
            ? ord
            : {
                ...ord,
                items: ord.items.map((item) => ({ ...item, checked: nextChecked })),
              }
        )
      );

      if (!hasSession() || !target.source) return;
      const remoteItems = target.items
        .map((item) => backendItemIdOf(item.id))
        .filter((id): id is number => id !== undefined)
        .map((id) => ({ id, checked: nextChecked }));
      if (remoteItems.length === 0) return;

      try {
        await api.patch(`/orders/${encodeURIComponent(orderId)}/status`, { items: remoteItems });
      } catch (error) {
        setOnlineOrders((prev) => prev.map((ord) => (ord.id === orderId ? target : ord)));
        console.error('Gagal menyimpan checklist pesanan ke backend:', error);
        throw error;
      }
    },
    [onlineOrders]
  );

  const updateOnlineOrderStatus = useCallback(
    async (orderId: string, nextStatus: OnlineOrderStatus, cancelReason?: string): Promise<void> => {
      const target = onlineOrders.find((ord) => ord.id === orderId);
      if (!target) return;

      const applyLocal = (ord: OnlineOrder): OnlineOrder => ({
        ...ord,
        status: nextStatus,
        paymentPaid: nextStatus === 'completed' ? true : ord.paymentPaid,
        cancelReason: nextStatus === 'cancelled' ? cancelReason : ord.cancelReason,
        items:
          nextStatus === 'preparing' || nextStatus === 'ready' || nextStatus === 'completed'
            ? ord.items.map((it) => ({ ...it, checked: true }))
            : ord.items,
      });
      setOnlineOrders((prev) => prev.map((ord) => (ord.id === orderId ? applyLocal(ord) : ord)));

      if (hasSession() && target.source) {
        const body: Record<string, unknown> = { status: nextStatus };
        if (nextStatus === 'preparing' || nextStatus === 'ready' || nextStatus === 'completed') {
          body.items = target.items
            .map((item) => backendItemIdOf(item.id))
            .filter((id): id is number => id !== undefined)
            .map((id) => ({ id, checked: true }));
        }
        try {
          await api.patch(`/orders/${encodeURIComponent(orderId)}/status`, body);
        } catch (error) {
          setOnlineOrders((prev) => prev.map((ord) => (ord.id === orderId ? target : ord)));
          console.error('Gagal menyimpan status pesanan ke backend:', error);
          throw error;
        }
      }

      if (nextStatus === 'completed' && target.status !== 'completed') {
        const subtotal = target.items.reduce(
          (acc, item) => acc + item.quantity * item.unitPrice,
          0
        );
        const total = Math.max(0, subtotal + target.shippingFee - target.discountAmount);
        const saleMethod: PosPaymentMethod =
          target.paymentType === 'cod' ? 'cash' : 'qris';
        recordPosSale(total, saleMethod);
      }
    },
    [onlineOrders, recordPosSale]
  );

  const adjustProductStock = useCallback(
    (
      productId: string,
      delta: number,
      type: StockMutationType = 'opname',
      note?: string,
      refPrefix?: string
    ) => {
      if (delta === 0) return;
      const target = products.find((p) => p.id === productId);
      if (!target) return;

      const nextStock = Math.max(0, target.stock + delta);
      const actualDelta = nextStock - target.stock;
      if (actualDelta === 0) return;

      setProducts((prev) =>
        prev.map((p) => (p.id === productId ? { ...p, stock: nextStock } : p))
      );

      // Penjualan kasir sudah menurunkan stok lewat POST /pos/transaksi.
      if (hasSession() && target.sku && type !== 'sale') {
        void api
          .post(`/produk/${encodeURIComponent(target.sku)}/penyesuaian-stok`, {
            quantity: actualDelta,
            alasan: note || type,
          })
          .catch(() => {
            // UI tetap konsisten bila backend sedang tidak tersedia.
          });
      }

      const now = new Date();
      const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')} WIB`;
      const initials =
        profile.fullName
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((part) => part[0]?.toUpperCase() ?? '')
          .join('') || 'WP';
      const prefix =
        refPrefix ??
        (type === 'restock' ? 'KULAK' : type === 'sale' ? 'TRX' : 'OPN');
      const refNo = `${prefix}-2026-${String(Math.floor(100 + Math.random() * 900))}`;

      const activeOutletName =
        outlets.find((o) => o.id === selectedOutletId)?.name ??
        'Warung Kopi Nusantara — Sudirman';

      const newMutation: StockMutationRecord = {
        id: `mut-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        dateLabel: '17 Nov 2026',
        timeLabel: timeStr,
        periodGroup: 'today',
        referenceNo: refNo,
        productId: target.id,
        productName: target.name,
        category: target.category,
        categoryLabel: target.categoryLabel,
        type,
        delta: actualDelta,
        remainingStock: nextStock,
        unit: target.unit,
        operatorName: profile.fullName,
        operatorInitials: initials,
        outletName: activeOutletName,
        note:
          note ||
          (actualDelta > 0
            ? 'Penambahan stok masuk etalase'
            : 'Penyesuaian stok etalase'),
      };

      setStockMutations((prev) => [newMutation, ...prev]);
    },
    [products, profile.fullName, outlets, selectedOutletId]
  );

  const addProduct = useCallback(
    (payload: Omit<PosProduct, 'id'>): PosProduct => {
      const created: PosProduct = {
        ...payload,
        id: `prd-custom-${Date.now()}`,
      };
      setProducts((prev) => [created, ...prev]);

      if (hasSession()) {
        const categoryId = backendCategories.find(
          (category) =>
            category.name.toLowerCase() === created.categoryLabel.toLowerCase()
        )?.id;
        const unitId = backendUnits.find(
          (unit) =>
            unit.name.toLowerCase() === created.unit.toLowerCase() ||
            (unit.symbol ?? '').toLowerCase() === created.unit.toLowerCase()
        )?.id;

        void api
          .post<{ data?: BackendProduct }>(
            '/produk',
            toBackendProductPayload(payload, categoryId, unitId)
          )
          .then((response) => {
            if (!response?.data) return;
            const synced = toPosProduct(response.data);
            setProducts((prev) =>
              prev.map((item) =>
                item.id === created.id
                  ? {
                      ...synced,
                      id: created.id,
                      imagePreviewUrl: item.imagePreviewUrl ?? synced.imagePreviewUrl,
                      sellInPos: item.sellInPos,
                      sellOnline: item.sellOnline,
                    }
                  : item
              )
            );
          })
          .catch(() => {
            // Produk tetap tampil di UI meski penyimpanan backend gagal.
          });
      }

      if (created.stock > 0) {
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')} WIB`;
        const initials =
          profile.fullName
            .trim()
            .split(/\s+/)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? '')
            .join('') || 'WP';
        const activeOutletName =
          outlets.find((o) => o.id === selectedOutletId)?.name ??
          'Warung Kopi Nusantara — Sudirman';

        const initMutation: StockMutationRecord = {
          id: `mut-init-${Date.now()}`,
          dateLabel: '17 Nov 2026',
          timeLabel: timeStr,
          periodGroup: 'today',
          referenceNo: `INIT-${String(Math.floor(100 + Math.random() * 900))}`,
          productId: created.id,
          productName: created.name,
          category: created.category,
          categoryLabel: created.categoryLabel,
          type: 'restock',
          delta: created.stock,
          remainingStock: created.stock,
          unit: created.unit,
          operatorName: profile.fullName,
          operatorInitials: initials,
          outletName: activeOutletName,
          note: 'Stok awal produk baru',
        };
        setStockMutations((prev) => [initMutation, ...prev]);
      }

      return created;
    },
    [backendCategories, backendUnits, profile.fullName, outlets, selectedOutletId]
  );

  const updateProduct = useCallback(
    async (productId: string, payload: Partial<Omit<PosProduct, 'id'>>): Promise<void> => {
      const target = products.find((p) => p.id === productId);
      if (!target) return;

      const merged: PosProduct = { ...target, ...payload };
      setProducts((prev) => prev.map((p) => (p.id === productId ? merged : p)));

      if (!hasSession() || !target.sku) return;

      const categoryId = backendCategories.find(
        (category) => category.name.toLowerCase() === merged.categoryLabel.toLowerCase()
      )?.id;
      const unitId = backendUnits.find(
        (unit) =>
          unit.name.toLowerCase() === merged.unit.toLowerCase() ||
          (unit.symbol ?? '').toLowerCase() === merged.unit.toLowerCase()
      )?.id;

      const body = toBackendProductPayload(merged, categoryId, unitId);
      // Label yang tidak ada di backend: jangan kirim kategori_id/unit_id null,
      // karena update parsial di server akan mengosongkan nilai yang sudah ada.
      if (categoryId === undefined) delete body.kategori_id;
      if (unitId === undefined) delete body.unit_id;

      try {
        const response = await api.put<{ data?: BackendProduct }>(
          `/produk/${encodeURIComponent(target.sku)}`,
          body
        );
        if (response?.data) {
          const synced = toPosProduct(response.data);
          setProducts((prev) =>
            prev.map((item) =>
              item.id === productId
                ? {
                    ...synced,
                    id: item.id,
                    imagePreviewUrl: item.imagePreviewUrl ?? synced.imagePreviewUrl,
                    sellInPos: item.sellInPos,
                    sellOnline: item.sellOnline,
                    category: merged.category,
                    categoryLabel: merged.categoryLabel,
                  }
                : item
            )
          );
        }
      } catch (error) {
        // Optimistic rollback: kembalikan produk seperti sebelum edit.
        setProducts((prev) => prev.map((p) => (p.id === productId ? target : p)));
        console.error('Gagal menyimpan perubahan produk ke backend:', error);
        throw error;
      }
    },
    [products, backendCategories, backendUnits]
  );

  const deleteProducts = useCallback(
    async (
      productIds: string[]
    ): Promise<{ deleted: number; failed: number; message?: string }> => {
      const targets = products.filter((p) => productIds.includes(p.id));
      if (targets.length === 0) return { deleted: 0, failed: 0 };

      const removedIds = new Set(targets.map((t) => t.id));
      setProducts((prev) => prev.filter((p) => !removedIds.has(p.id)));

      if (!hasSession()) return { deleted: targets.length, failed: 0 };

      const remote = targets.filter((t) => t.sku);
      const results = await Promise.allSettled(
        remote.map((t) => api.delete(`/produk/${encodeURIComponent(t.sku)}`))
      );

      const failedProducts: PosProduct[] = [];
      let message: string | undefined;
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          failedProducts.push(remote[index]);
          if (!message) {
            message =
              result.reason instanceof ApiError
                ? result.reason.message
                : 'Sebagian produk gagal dihapus di server.';
          }
        }
      });

      if (failedProducts.length > 0) {
        console.error('Sebagian produk gagal dihapus di backend:', failedProducts.map((p) => p.sku));
        setProducts((prev) => [...prev, ...failedProducts]);
      }

      return {
        deleted: targets.length - failedProducts.length,
        failed: failedProducts.length,
        ...(message ? { message } : {}),
      };
    },
    [products]
  );

  const bulkUpdateCategory = useCallback(
    (productIds: string[], category: PosProductCategory, categoryLabel: string) => {
      // Lewat updateProduct agar perubahan kategori ikut tersimpan permanen
      // di backend (rollback per item bila gagal; item lain tetap jalan).
      productIds.forEach((id) => {
        void updateProduct(id, { category, categoryLabel }).catch(() => {});
      });
    },
    [updateProduct]
  );

  const bulkApplyMarginPercent = useCallback(
    (productIds: string[], marginPercent: number) => {
      productIds.forEach((id) => {
        const product = products.find((p) => p.id === id);
        if (!product) return;
        const cost = product.costPrice ?? Math.round(product.price * 0.88);
        const nextPrice = Math.max(
          100,
          Math.round((cost * (1 + marginPercent / 100)) / 100) * 100
        );
        void updateProduct(id, { costPrice: cost, price: nextPrice }).catch(() => {});
      });
    },
    [products, updateProduct]
  );

  const clearAllProducts = useCallback(() => {
    setProducts([]);
  }, []);

  const loadSampleProducts = useCallback(() => {
    setProducts(MOCK_POS_PRODUCTS);
  }, []);

  const addCustomer = useCallback((payload: Omit<MemberCustomer, 'id'>): MemberCustomer => {
    const seq = Math.floor(130 + Math.random() * 800);
    const created: MemberCustomer = {
      ...payload,
      id: `mem-custom-${Date.now()}`,
      code: payload.code || `CUST-${String(seq).padStart(4, '0')}`,
      points: payload.points ?? (payload.tier !== 'Walk-in' ? 50 : 0),
      totalSpent: payload.totalSpent ?? 0,
      transactionCount: payload.transactionCount ?? 0,
      sinceLabel: payload.sinceLabel ?? 'Pelanggan baru hari ini',
    };
    setCustomers((prev) => {
      const walkin = prev.find((c) => c.id === 'mem-walkin');
      const rest = prev.filter((c) => c.id !== 'mem-walkin');
      return walkin ? [walkin, created, ...rest] : [created, ...rest];
    });

    if (hasSession()) {
      void api
        .post<{ data?: BackendCustomer }>('/customers', {
          name: created.name,
          phone: created.phone || null,
          email: created.email || null,
          loyalty_points: created.points ?? 0,
        })
        .then((response) => {
          if (!response?.data) return;
          const synced = toMemberCustomer(response.data);
          setCustomers((prev) =>
            prev.map((item) => (item.id === created.id ? { ...synced, id: created.id } : item))
          );
        })
        .catch(() => {
          // Pelanggan tetap tampil di UI meski penyimpanan backend gagal.
        });
    }

    return created;
  }, []);

  const updateCustomer = useCallback(
    async (customerId: string, payload: Partial<Omit<MemberCustomer, 'id'>>): Promise<void> => {
      const target = customers.find((c) => c.id === customerId);
      if (!target) return;

      setCustomers((prev) =>
        prev.map((c) => (c.id === customerId ? { ...c, ...payload } : c))
      );

      const backendId = resolveBackendCustomerId(target);
      if (!hasSession() || !backendId) return;

      // Hanya field domain yang dikirim; sisanya (diskon, tier, catatan,
      // dsb.) adalah field UI yang tetap hidup di /app-data.
      const body: Record<string, unknown> = {};
      if (payload.name !== undefined) body.name = payload.name;
      if (payload.phone !== undefined) body.phone = payload.phone || null;
      if (payload.email !== undefined) body.email = payload.email || null;
      if (payload.points !== undefined) body.loyalty_points = payload.points;

      if (Object.keys(body).length === 0) return;

      try {
        const response = await api.put<{ data?: BackendCustomer }>(
          `/customers/${encodeURIComponent(backendId)}`,
          body
        );
        if (response?.data) {
          const synced = toMemberCustomer(response.data);
          setCustomers((prev) =>
            prev.map((c) =>
              c.id === customerId
                ? { ...c, name: synced.name, phone: synced.phone, email: synced.email, points: synced.points }
                : c
            )
          );
        }
      } catch (error) {
        setCustomers((prev) => prev.map((c) => (c.id === customerId ? target : c)));
        console.error('Gagal menyimpan perubahan pelanggan ke backend:', error);
        throw error;
      }
    },
    [customers]
  );

  const deleteCustomers = useCallback(
    async (
      customerIds: string[]
    ): Promise<{ deleted: number; failed: number; message?: string }> => {
      const targets = customers.filter(
        (c) => c.id !== 'mem-walkin' && customerIds.includes(c.id)
      );
      if (targets.length === 0) return { deleted: 0, failed: 0 };

      const removedIds = new Set(targets.map((t) => t.id));
      setCustomers((prev) => prev.filter((c) => c.id === 'mem-walkin' || !removedIds.has(c.id)));

      if (!hasSession()) return { deleted: targets.length, failed: 0 };

      const remote = targets
        .map((t) => ({ customer: t, backendId: resolveBackendCustomerId(t) }))
        .filter((entry): entry is { customer: MemberCustomer; backendId: string } => !!entry.backendId);
      const results = await Promise.allSettled(
        remote.map((entry) => api.delete(`/customers/${encodeURIComponent(entry.backendId)}`))
      );

      const failedCustomers: MemberCustomer[] = [];
      let message: string | undefined;
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          failedCustomers.push(remote[index].customer);
          if (!message) {
            message =
              result.reason instanceof ApiError
                ? result.reason.message
                : 'Sebagian pelanggan gagal dihapus di server.';
          }
        }
      });

      if (failedCustomers.length > 0) {
        console.error('Sebagian pelanggan gagal dihapus di backend:', failedCustomers.map((c) => c.id));
        setCustomers((prev) => [...prev, ...failedCustomers]);
      }

      return {
        deleted: targets.length - failedCustomers.length,
        failed: failedCustomers.length,
        ...(message ? { message } : {}),
      };
    },
    [customers]
  );

  // Diskon/tier member adalah field UI (backend tidak punya kolomnya),
  // jadi hanya disimpan lokal + /app-data — berbeda dengan poin/nama/kontak.
  const bulkUpdateCustomerDiscount = useCallback(
    (customerIds: string[], discountRate: number) => {
      const idSet = new Set(customerIds);
      const nextTier: MemberCustomer['tier'] =
        discountRate >= 0.1 ? 'Gold' : discountRate > 0 ? 'Silver' : 'Walk-in';
      setCustomers((prev) =>
        prev.map((c) =>
          idSet.has(c.id) && c.id !== 'mem-walkin'
            ? { ...c, discountRate, tier: nextTier }
            : c
        )
      );
    },
    []
  );

  const bulkAddCustomerPoints = useCallback(
    async (
      customerIds: string[],
      pointsDelta: number
    ): Promise<{ failed: number; message?: string }> => {
      if (pointsDelta === 0) return { failed: 0 };

      const targets = customers.filter(
        (c) => c.id !== 'mem-walkin' && customerIds.includes(c.id)
      );
      const previousPoints = new Map(targets.map((t) => [t.id, t.points ?? 0]));
      setCustomers((prev) =>
        prev.map((c) =>
          targets.some((t) => t.id === c.id)
            ? { ...c, points: Math.max(0, (c.points ?? 0) + pointsDelta) }
            : c
        )
      );

      if (!hasSession()) return { failed: 0 };

      const remote = targets
        .map((t) => ({ customer: t, backendId: resolveBackendCustomerId(t) }))
        .filter((entry): entry is { customer: MemberCustomer; backendId: string } => !!entry.backendId);
      const results = await Promise.allSettled(
        remote.map((entry) =>
          api.patch(`/customers/${encodeURIComponent(entry.backendId)}`, {
            loyalty_points_delta: pointsDelta,
          })
        )
      );

      const failedIds = new Set<string>();
      let message: string | undefined;
      results.forEach((result, index) => {
        if (result.status === 'rejected') {
          failedIds.add(remote[index].customer.id);
          if (!message) {
            message =
              result.reason instanceof ApiError
                ? result.reason.message
                : 'Sebagian poin gagal disimpan di server.';
          }
        }
      });

      if (failedIds.size > 0) {
        console.error('Sebagian poin pelanggan gagal disimpan di backend:', [...failedIds]);
        setCustomers((prev) =>
          prev.map((c) =>
            failedIds.has(c.id) ? { ...c, points: previousPoints.get(c.id) ?? c.points } : c
          )
        );
      }

      return { failed: failedIds.size, ...(message ? { message } : {}) };
    },
    [customers]
  );

  const awardCustomerPurchase = useCallback(
    (customerId: string, amountPaid: number) => {
      if (!customerId || customerId === 'mem-walkin' || amountPaid <= 0) return;
      const earnedPoints = Math.floor(amountPaid / 10000);
      const target = customers.find((c) => c.id === customerId);
      if (!target) return;

      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customerId
            ? {
                ...c,
                points: (c.points ?? 0) + earnedPoints,
                totalSpent: (c.totalSpent ?? 0) + amountPaid,
                transactionCount: (c.transactionCount ?? 0) + 1,
              }
            : c
        )
      );

      const backendId = resolveBackendCustomerId(target);
      if (!hasSession() || !backendId || earnedPoints === 0) return;

      void api
        .patch(`/customers/${encodeURIComponent(backendId)}`, {
          loyalty_points_delta: earnedPoints,
        })
        .catch((error) => {
          console.error('Gagal menyimpan poin pembelian ke backend:', error);
          setCustomers((prev) => prev.map((c) => (c.id === customerId ? target : c)));
        });
    },
    [customers]
  );

  const clearAllCustomers = useCallback(() => {
    setCustomers((prev) => prev.filter((c) => c.id === 'mem-walkin'));
  }, []);

  const loadSampleCustomers = useCallback(() => {
    setCustomers([WALKIN_CUSTOMER, ...MOCK_MEMBERS]);
  }, []);

  const getShiftScheduleLabel = (period: ShiftPeriodId): string => {
    switch (period) {
      case 'pagi':
        return '06:00 - 14:00';
      case 'siang':
        return '14:00 - 22:00';
      case 'malam':
        return '22:00 - 06:00';
      case 'off':
        return 'Libur / Day Off';
    }
  };

  const getCurrentTimeLabel = (): string => {
    const now = new Date();
    return `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} WIB`;
  };

  const recordShiftAuditLog = useCallback(
    (
      actionTitle: string,
      detail: string,
      category: ShiftAuditLog['category'] = 'reassign'
    ) => {
      const entry: ShiftAuditLog = {
        id: `aud-${Date.now()}-${Math.floor(Math.random() * 100)}`,
        timestampLabel: `Hari ini · ${getCurrentTimeLabel()}`,
        actorName: profile.fullName,
        actionTitle,
        detail,
        category,
      };
      setShiftAuditLogs((prev) => [entry, ...prev]);
    },
    [profile.fullName]
  );

  const notifyShiftError = useCallback((error: unknown, fallback: string) => {
    console.error('Operasi shift gagal:', error);
    window.dispatchEvent(
      new CustomEvent('warungpos:shift-error', {
        detail: error instanceof ApiError ? error.message : fallback,
      })
    );
  }, []);

  const reloadSelfAttendance = useCallback(async () => {
    if (!hasSession()) return;
    try {
      const res = await apiFetch<{
        data?: {
          today_attendance?: { clock_in?: string | null; clock_out?: string | null } | null;
        };
      }>('/shift-self-attendance');
      if (res.data) {
        setSelfAttendance(toSelfAttendanceState(res.data.today_attendance, DEFAULT_SELF_ATTENDANCE));
      }
    } catch {
      // State lokal optimistic tetap dipakai bila muat ulang gagal.
    }
  }, []);

  const clockInSelf = useCallback(() => {
    const timeStr = getCurrentTimeLabel();
    setSelfAttendance((prev) => ({
      ...prev,
      clockedInAt: timeStr,
      clockedOutAt: null,
      status: 'working',
      shiftLabel: 'Shift Siang Aktif',
      punctualityLabel: `Masuk: ${timeStr} (Tercatat Real-Time)`,
    }));
    if (hasSession()) {
      void (async () => {
        try {
          await api.post('/shift-self-attendance/clock-in', {});
          void loadShiftAuditLogs();
        } catch (error) {
          notifyShiftError(error, 'Absen masuk gagal disimpan ke server.');
          void reloadSelfAttendance();
        }
      })();
    } else {
      recordShiftAuditLog(
        'Absen Masuk Mandiri',
        `${profile.fullName} melakukan presensi masuk pada ${timeStr}.`,
        'self'
      );
    }
  }, [profile.fullName, recordShiftAuditLog, loadShiftAuditLogs, notifyShiftError, reloadSelfAttendance]);

  const clockOutSelf = useCallback(() => {
    const timeStr = getCurrentTimeLabel();
    setSelfAttendance((prev) => ({
      ...prev,
      clockedOutAt: timeStr,
      status: 'completed',
      shiftLabel: 'Shift Selesai',
      punctualityLabel: `Masuk ${prev.clockedInAt ?? '13:50 WIB'} · Pulang ${timeStr}`,
    }));
    if (hasSession()) {
      void (async () => {
        try {
          await api.post('/shift-self-attendance/clock-out', {});
          void loadShiftAuditLogs();
        } catch (error) {
          notifyShiftError(error, 'Absen pulang gagal disimpan ke server.');
          void reloadSelfAttendance();
        }
      })();
    } else {
      recordShiftAuditLog(
        'Absen Pulang Mandiri',
        `${profile.fullName} menyelesaikan shift dan melakukan absen pulang pada ${timeStr}.`,
        'self'
      );
    }
  }, [profile.fullName, recordShiftAuditLog, loadShiftAuditLogs, notifyShiftError, reloadSelfAttendance]);

  const addStaffShift = useCallback(
    (payload: {
      staffName: string;
      roleTitle: string;
      phone: string;
      shiftPeriod: ShiftPeriodId;
      outletId?: string;
    }): StaffShiftEntry => {
      const initials =
        payload.staffName
          .trim()
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() ?? '')
          .join('') || 'ST';
      const entry: StaffShiftEntry = {
        id: `shf-${Date.now()}`,
        staffName: payload.staffName.trim(),
        initials,
        roleTitle: payload.roleTitle.trim() || 'Kasir & Staf Warung',
        phone: payload.phone.trim() || '0812-0000-0000',
        outletId: payload.outletId ?? selectedOutletId ?? 'out-jkt-01',
        shiftPeriod: payload.shiftPeriod,
        scheduleTime: getShiftScheduleLabel(payload.shiftPeriod),
        clockInNote:
          payload.shiftPeriod === 'off'
            ? 'Jadwal libur rutin'
            : `Terjadwal (${getShiftScheduleLabel(payload.shiftPeriod)})`,
        attendanceStatus: payload.shiftPeriod === 'off' ? 'leave' : 'scheduled',
        weeklyDays: {
          Sen: payload.shiftPeriod,
          Sel: payload.shiftPeriod,
          Rab: payload.shiftPeriod,
          Kam: payload.shiftPeriod,
          Jum: payload.shiftPeriod,
          Sab: payload.shiftPeriod,
          Min: 'off',
        },
      };
      setStaffShifts((prev) => [entry, ...prev]);
      if (hasSession()) {
        void (async () => {
          try {
            const res = await api.post<{ data?: BackendStaffShift }>('/shifts', {
              staff_name: entry.staffName,
              role_title: entry.roleTitle,
              phone: entry.phone,
              outlet_ref: entry.outletId,
              shift_period: entry.shiftPeriod,
              schedule_time: entry.scheduleTime,
              clock_in_note: entry.clockInNote,
              attendance_status: entry.attendanceStatus,
              weekly_days: entry.weeklyDays,
            });
            const realId = res?.data?.id != null ? String(res.data.id) : undefined;
            if (realId) {
              setStaffShifts((prev) =>
                prev.map((s) => (s.id === entry.id ? { ...entry, id: realId } : s))
              );
            }
            void loadShiftAuditLogs();
          } catch (error) {
            setStaffShifts((prev) => prev.filter((s) => s.id !== entry.id));
            notifyShiftError(error, 'Jadwal shift gagal disimpan ke server.');
          }
        })();
      } else {
        recordShiftAuditLog(
          'Tambah Jadwal Karyawan',
          `${entry.staffName} (${entry.roleTitle}) dijadwalkan ke Shift ${payload.shiftPeriod.toUpperCase()}.`,
          'reassign'
        );
      }
      return entry;
    },
    [selectedOutletId, recordShiftAuditLog, loadShiftAuditLogs, notifyShiftError]
  );

  const bulkReassignShift = useCallback(
    (
      shiftIds: string[],
      targetPeriod: ShiftPeriodId,
      reason: string,
      overtimeHours?: number
    ) => {
      const targets = staffShifts.filter((item) => shiftIds.includes(item.id));
      if (targets.length === 0) return;
      const snapshot = new Map(targets.map((t) => [t.id, t]));
      const nextSchedule = getShiftScheduleLabel(targetPeriod);

      const patchedById = new Map<string, StaffShiftEntry>();
      targets.forEach((item) => {
        if (overtimeHours && overtimeHours > 0) {
          patchedById.set(item.id, {
            ...item,
            overtimeHours: (item.overtimeHours ?? 0) + overtimeHours,
            clockInNote: `${item.clockInNote ?? 'Aktif'} · Lembur +${overtimeHours} Jam`,
          });
          return;
        }
        patchedById.set(item.id, {
          ...item,
          shiftPeriod: targetPeriod,
          scheduleTime: nextSchedule,
          attendanceStatus:
            targetPeriod === 'off' ? 'leave' : targetPeriod === 'siang' ? 'working' : 'scheduled',
          clockInTime:
            targetPeriod === 'siang' ? item.clockInTime ?? getCurrentTimeLabel() : undefined,
          clockInNote:
            targetPeriod === 'off'
              ? reason || 'Libur / Day Off disetujui'
              : `Dipindah ke ${nextSchedule}`,
        });
      });

      setStaffShifts((prev) => prev.map((item) => patchedById.get(item.id) ?? item));

      if (hasSession()) {
        void (async () => {
          const results = await Promise.allSettled(
            targets.map((item) => {
              const patched = patchedById.get(item.id) as StaffShiftEntry;
              const body =
                overtimeHours && overtimeHours > 0
                  ? { overtime_hours: patched.overtimeHours, clock_in_note: patched.clockInNote }
                  : {
                      shift_period: patched.shiftPeriod,
                      schedule_time: patched.scheduleTime,
                      attendance_status: patched.attendanceStatus,
                      clock_in_time: patched.clockInTime ?? null,
                      clock_in_note: patched.clockInNote,
                    };
              return api.patch(`/shifts/${encodeURIComponent(item.id)}`, body);
            })
          );
          const failedIds = new Set(
            results.flatMap((result, index) => (result.status === 'rejected' ? [targets[index].id] : []))
          );
          if (failedIds.size > 0) {
            setStaffShifts((prev) =>
              prev.map((item) => (failedIds.has(item.id) ? (snapshot.get(item.id) as StaffShiftEntry) : item))
            );
            notifyShiftError(null, `${failedIds.size} jadwal shift gagal diperbarui di server.`);
          }
          void loadShiftAuditLogs();
        })();
      } else {
        recordShiftAuditLog(
          overtimeHours ? 'Perpanjangan Lembur Massal' : 'Pemindahan Shift Massal',
          `${shiftIds.length} staf diperbarui (${overtimeHours ? `Lembur +${overtimeHours} jam` : nextSchedule}). ${reason ? `Alasan: ${reason}` : ''}`.trim(),
          'reassign'
        );
      }
    },
    [staffShifts, recordShiftAuditLog, loadShiftAuditLogs, notifyShiftError]
  );

  const patchShifts = useCallback(
    async (
      targets: StaffShiftEntry[],
      bodyOf: (patched: StaffShiftEntry) => Record<string, unknown>
    ) => {
      const results = await Promise.allSettled(
        targets.map((item) => api.patch(`/shifts/${encodeURIComponent(item.id)}`, bodyOf(item)))
      );
      const failedIds = new Set(
        results.flatMap((result, index) => (result.status === 'rejected' ? [targets[index].id] : []))
      );
      return failedIds;
    },
    []
  );

  const bulkAuthorizeAttendance = useCallback(
    (shiftIds: string[]) => {
      const targets = staffShifts.filter((item) => shiftIds.includes(item.id));
      if (targets.length === 0) return;
      const snapshot = new Map(targets.map((t) => [t.id, t]));
      const timeStr = getCurrentTimeLabel();
      const patchedById = new Map<string, StaffShiftEntry>();
      targets.forEach((item) => {
        patchedById.set(item.id, {
          ...item,
          clockInTime: item.clockInTime ?? timeStr,
          clockInNote: `Hadir Manual (Otorisasi ${profile.fullName})`,
          attendanceStatus: item.attendanceStatus === 'completed' ? 'completed' : 'working',
        });
      });
      setStaffShifts((prev) => prev.map((item) => patchedById.get(item.id) ?? item));

      if (hasSession()) {
        void (async () => {
          const failedIds = await patchShifts(targets, (item) => {
            const patched = patchedById.get(item.id) as StaffShiftEntry;
            return {
              clock_in_time: patched.clockInTime,
              clock_in_note: patched.clockInNote,
              attendance_status: patched.attendanceStatus,
            };
          });
          if (failedIds.size > 0) {
            setStaffShifts((prev) =>
              prev.map((item) => (failedIds.has(item.id) ? (snapshot.get(item.id) as StaffShiftEntry) : item))
            );
            notifyShiftError(null, `${failedIds.size} presensi gagal diotorisasi di server.`);
          }
          void loadShiftAuditLogs();
        })();
      } else {
        recordShiftAuditLog(
          'Otorisasi Presensi Manual Massal',
          `${shiftIds.length} karyawan ditandai hadir secara manual pada ${timeStr}.`,
          'authorize'
        );
      }
    },
    [staffShifts, profile.fullName, recordShiftAuditLog, patchShifts, loadShiftAuditLogs, notifyShiftError]
  );

  const authorizeSingleAttendance = useCallback(
    (shiftId: string) => {
      const target = staffShifts.find((s) => s.id === shiftId);
      if (!target) return;
      const timeStr = getCurrentTimeLabel();
      const patched: StaffShiftEntry = {
        ...target,
        clockInTime: target.clockInTime ?? timeStr,
        clockInNote: `Hadir Manual (Otorisasi ${profile.fullName})`,
        attendanceStatus: 'working',
      };
      setStaffShifts((prev) => prev.map((item) => (item.id === shiftId ? patched : item)));

      if (hasSession()) {
        void (async () => {
          const failedIds = await patchShifts([target], () => ({
            clock_in_time: patched.clockInTime,
            clock_in_note: patched.clockInNote,
            attendance_status: patched.attendanceStatus,
          }));
          if (failedIds.size > 0) {
            setStaffShifts((prev) => prev.map((item) => (item.id === shiftId ? target : item)));
            notifyShiftError(null, 'Presensi manual gagal diotorisasi di server.');
          }
          void loadShiftAuditLogs();
        })();
      } else {
        recordShiftAuditLog(
          'Otorisasi Hadir Manual',
          `${target.staffName} ditandai hadir oleh ${profile.fullName} pukul ${timeStr}.`,
          'authorize'
        );
      }
    },
    [staffShifts, profile.fullName, recordShiftAuditLog, patchShifts, loadShiftAuditLogs, notifyShiftError]
  );

  const bulkApproveLeave = useCallback(
    (shiftIds: string[]) => {
      const targets = staffShifts.filter((item) => shiftIds.includes(item.id));
      if (targets.length === 0) return;
      const snapshot = new Map(targets.map((t) => [t.id, t]));
      setStaffShifts((prev) =>
        prev.map((item) =>
          snapshot.has(item.id)
            ? {
                ...item,
                shiftPeriod: 'off' as const,
                scheduleTime: 'Izin / Cuti',
                attendanceStatus: 'leave' as const,
                clockInTime: undefined,
                clockInNote: 'Izin / Cuti Resmi Disetujui',
              }
            : item
        )
      );

      if (hasSession()) {
        void (async () => {
          const failedIds = await patchShifts(targets, () => ({
            shift_period: 'off',
            schedule_time: 'Izin / Cuti',
            attendance_status: 'leave',
            clock_in_time: null,
            clock_in_note: 'Izin / Cuti Resmi Disetujui',
          }));
          if (failedIds.size > 0) {
            setStaffShifts((prev) =>
              prev.map((item) => (failedIds.has(item.id) ? (snapshot.get(item.id) as StaffShiftEntry) : item))
            );
            notifyShiftError(null, `${failedIds.size} izin/cuti gagal disimpan di server.`);
          }
          void loadShiftAuditLogs();
        })();
      } else {
        recordShiftAuditLog(
          'Persetujuan Izin / Cuti Massal',
          `${shiftIds.length} karyawan diberikan status Izin / Cuti Resmi.`,
          'reassign'
        );
      }
    },
    [staffShifts, recordShiftAuditLog, patchShifts, loadShiftAuditLogs, notifyShiftError]
  );

  const submitShiftSwapRequest = useCallback(
    (payload: {
      requesterName: string;
      requesterShiftLabel: string;
      targetPeerName: string;
      targetPeerRole: string;
      targetPeerShiftLabel: string;
      targetDate: string;
      reason: string;
    }): ShiftSwapRequest => {
      const created: ShiftSwapRequest = {
        id: `swp-${Date.now()}`,
        ...payload,
        status: 'pending',
        createdAtLabel: 'Baru saja',
      };
      setShiftSwapRequests((prev) => [created, ...prev]);
      if (hasSession()) {
        void (async () => {
          try {
            const res = await api.post<{ data?: BackendShiftSwapRequest }>('/shift-swap-requests', {
              requester_name: payload.requesterName,
              requester_shift_label: payload.requesterShiftLabel,
              target_peer_name: payload.targetPeerName,
              target_peer_role: payload.targetPeerRole,
              target_peer_shift_label: payload.targetPeerShiftLabel,
              target_date: payload.targetDate,
              reason: payload.reason,
            });
            const realId = res?.data?.id != null ? String(res.data.id) : undefined;
            if (realId) {
              setShiftSwapRequests((prev) =>
                prev.map((req) => (req.id === created.id ? { ...created, id: realId } : req))
              );
            }
            void loadShiftAuditLogs();
          } catch (error) {
            setShiftSwapRequests((prev) => prev.filter((req) => req.id !== created.id));
            notifyShiftError(error, 'Pengajuan tukar shift gagal disimpan ke server.');
          }
        })();
      } else {
        recordShiftAuditLog(
          'Pengajuan Tukar Shift',
          `${payload.requesterName} mengajukan tukar shift dengan ${payload.targetPeerName} untuk ${payload.targetDate}.`,
          'swap'
        );
      }
      return created;
    },
    [recordShiftAuditLog, loadShiftAuditLogs, notifyShiftError]
  );

  const resolveShiftSwapRequest = useCallback(
    (requestId: string, status: ShiftSwapStatus, reviewNote?: string) => {
      const target = shiftSwapRequests.find((r) => r.id === requestId);
      if (!target) return;
      const reviewerName = `${profile.fullName} (${profile.role})`;
      const finalNote =
        reviewNote ||
        (status === 'approved'
          ? 'Disetujui dan disinkronkan ke jadwal shift kasir POS.'
          : status === 'rejected'
            ? 'Ditolak oleh penanggung jawab toko.'
            : 'Menunggu penyesuaian kuota kasir.');
      setShiftSwapRequests((prev) =>
        prev.map((req) =>
          req.id === requestId ? { ...req, status, reviewerName, reviewNote: finalNote } : req
        )
      );

      if (hasSession()) {
        void (async () => {
          try {
            await api.patch(`/shift-swap-requests/${encodeURIComponent(requestId)}`, {
              status,
              reviewer_name: reviewerName,
              review_note: finalNote,
            });
            void loadShiftAuditLogs();
          } catch (error) {
            setShiftSwapRequests((prev) => prev.map((req) => (req.id === requestId ? target : req)));
            notifyShiftError(error, 'Evaluasi pengajuan tukar shift gagal disimpan ke server.');
          }
        })();
      } else {
        const label =
          status === 'approved' ? 'Disetujui' : status === 'rejected' ? 'Ditolak' : 'Ditunda';
        recordShiftAuditLog(
          `Evaluasi Tukar Shift: ${label}`,
          `Pengajuan ${target.requesterName} ↔ ${target.targetPeerName} (${label}).`,
          'swap'
        );
      }
    },
    [shiftSwapRequests, profile.fullName, profile.role, recordShiftAuditLog, loadShiftAuditLogs, notifyShiftError]
  );

  const persistShiftRoster = useCallback(
    (entries: StaffShiftEntry[]) => {
      if (!hasSession()) return;
      void (async () => {
        try {
          await api.delete('/shifts');
          for (const entry of entries) {
            await api.post('/shifts', {
              staff_name: entry.staffName,
              role_title: entry.roleTitle,
              phone: entry.phone,
              outlet_ref: entry.outletId,
              shift_period: entry.shiftPeriod,
              schedule_time: entry.scheduleTime,
              clock_in_time: entry.clockInTime ?? null,
              clock_in_note: entry.clockInNote ?? null,
              clock_out_time: entry.clockOutTime ?? null,
              clock_out_note: entry.clockOutNote ?? null,
              attendance_status: entry.attendanceStatus,
              overtime_hours: entry.overtimeHours ?? null,
              weekly_days: entry.weeklyDays,
            });
          }
          void loadShiftAuditLogs();
        } catch (error) {
          notifyShiftError(error, 'Jadwal shift gagal disimpan ke server.');
        }
      })();
    },
    [loadShiftAuditLogs, notifyShiftError]
  );

  const applyShiftPreset = useCallback(
    (preset: '2shift' | '3shift') => {
      const entries = (
        preset === '2shift'
          ? MOCK_STAFF_SHIFTS.filter((s) => s.shiftPeriod !== 'malam')
          : MOCK_STAFF_SHIFTS
      ).map((s) => ({
        ...s,
        outletId: selectedOutletId ?? s.outletId,
      }));
      setStaffShifts(entries);
      if (hasSession()) {
        persistShiftRoster(entries);
      } else if (preset === '2shift') {
        recordShiftAuditLog(
          'Terapkan Preset 2 Shift Standar',
          'Jadwal Pagi (06:00-14:00) & Siang (14:00-22:00) berhasil dimuat.',
          'preset'
        );
      } else {
        recordShiftAuditLog(
          'Terapkan Preset 3 Shift 24 Jam',
          'Jadwal lengkap Pagi, Siang, dan Malam (7 staf) berhasil dimuat.',
          'preset'
        );
      }
    },
    [selectedOutletId, recordShiftAuditLog, persistShiftRoster]
  );

  const copyLastWeekShifts = useCallback(() => {
    const entries = MOCK_STAFF_SHIFTS.map((s) => ({
      ...s,
      outletId: selectedOutletId ?? s.outletId,
    }));
    setStaffShifts(entries);
    if (hasSession()) {
      persistShiftRoster(entries);
    } else {
      recordShiftAuditLog(
        'Salin Jadwal Minggu Lalu',
        'Roster lengkap 7 staf warung disalin ke jadwal hari ini.',
        'preset'
      );
    }
  }, [selectedOutletId, recordShiftAuditLog, persistShiftRoster]);

  const clearAllShifts = useCallback(() => {
    setStaffShifts([]);
    if (hasSession()) {
      persistShiftRoster([]);
    } else {
      recordShiftAuditLog(
        'Kosongkan Jadwal Harian',
        'Daftar shift hari ini dikosongkan untuk penyusunan jadwal baru.',
        'preset'
      );
    }
  }, [recordShiftAuditLog, persistShiftRoster]);

  const updateShiftRules = useCallback(
    (next: ShiftRuleSettings) => {
      const previous = shiftRules;
      setShiftRules(next);
      if (hasSession()) {
        void (async () => {
          try {
            await api.put('/shift-rules', {
              late_tolerance_minutes: next.lateToleranceMinutes,
              early_checkin_minutes: next.earlyCheckInMinutes,
              require_swap_h1: next.requireSwapH1,
              gps_radius_meters: next.gpsRadiusMeters,
            });
            void loadShiftAuditLogs();
          } catch (error) {
            setShiftRules(previous);
            notifyShiftError(error, 'Aturan shift gagal disimpan ke server.');
          }
        })();
      } else {
        recordShiftAuditLog(
          'Perbarui Aturan Jam & Toleransi',
          `Toleransi telat ${next.lateToleranceMinutes} menit · Radius GPS ${next.gpsRadiusMeters}m.`,
          'preset'
        );
      }
    },
    [shiftRules, recordShiftAuditLog, loadShiftAuditLogs, notifyShiftError]
  );

  const resetAllDemoState = useCallback(() => {
    setAuthSession(defaultAuthSession);
    setOutlets(INITIAL_OUTLETS);
    setSelectedOutletId(INITIAL_OUTLETS[0]?.id ?? null);
    setProfile(defaultProfile);
    setStaffProfiles(INITIAL_STAFF_PROFILES);
    setDraftPinState('');
    setTeamRole(null);
    setPinConfigured(false);
    setPinStatusLoaded(false);
    setOnboardingCompleted(false);
    setShiftSummary({
      openingCash: 0,
      cashSales: 0,
      nonCashSales: 0,
      kasbonSales: 0,
      completedOrders: 0,
    });
    setOnlineOrders(MOCK_ONLINE_ORDERS);
    setProducts(MOCK_POS_PRODUCTS);
    setStockMutations(MOCK_STOCK_MUTATIONS);
    setCustomers([WALKIN_CUSTOMER, ...MOCK_MEMBERS]);
    setPinConfigured(false);
    setStaffShifts(MOCK_STAFF_SHIFTS);
    setShiftSwapRequests(MOCK_SHIFT_SWAP_REQUESTS);
    setShiftAuditLogs(MOCK_SHIFT_AUDIT_LOGS);
    setShiftRules(DEFAULT_SHIFT_RULES);
    setSelfAttendance(DEFAULT_SELF_ATTENDANCE);
    setUiState({});
    if (hasSession()) {
      void api.delete('/app-data').catch(() => {
        // Abaikan bila backend sedang tidak tersedia.
      });
      void api.delete('/shifts').catch(() => {
        // Roster backend dikosongkan best-effort mengikuti reset demo.
      });
    }
    navigate('auth/login');
  }, [navigate]);

  const selectedOutlet = useMemo(
    () => outlets.find((item) => item.id === selectedOutletId) ?? null,
    [outlets, selectedOutletId]
  );

  const value = useMemo<PosFlowContextValue>(
    () => ({
      route,
      navigate,
      authSession,
      setLoginSession,
      setRegisterSession,
      updatePendingEmail,
      markEmailVerified,
      outlets,
      selectedOutletId,
      selectedOutlet,
      selectOutlet,
      createOutlet,
      updateOutlet,
      profile,
      staffProfiles,
      addStaffProfile,
      updateStaffProfile,
      deleteStaffProfile,
      updateProfile,
      uiState,
      updateUiState,
      appDataReady,
      teamRole,
      canManageAdminFeatures,
      pinConfigured,
      hasDraftPin: draftPin.length === 6,
      setDraftPin,
      verifyAndCompletePin,
      verifyPinCode,
      clearDraftPin,
      onboardingCompleted,
      markOnboardingComplete,
      shiftSummary,
      updateOpeningCash,
      recordPosSale,
      submitPosSale,
      logout,
      onlineOrders,
      toggleOnlineOrderItemCheck,
      checkAllOnlineOrderItems,
      updateOnlineOrderStatus,
      products,
      stockMutations,
      adjustProductStock,
      addProduct,
      updateProduct,
      deleteProducts,
      bulkUpdateCategory,
      bulkApplyMarginPercent,
      clearAllProducts,
      loadSampleProducts,
      customers,
      addCustomer,
      updateCustomer,
      deleteCustomers,
      bulkUpdateCustomerDiscount,
      bulkAddCustomerPoints,
      awardCustomerPurchase,
      clearAllCustomers,
      loadSampleCustomers,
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
      resetAllDemoState,
    }),
    [
      route,
      navigate,
      authSession,
      setLoginSession,
      setRegisterSession,
      updatePendingEmail,
      markEmailVerified,
      outlets,
      selectedOutletId,
      selectedOutlet,
      selectOutlet,
      createOutlet,
      updateOutlet,
      profile,
      staffProfiles,
      addStaffProfile,
      updateStaffProfile,
      deleteStaffProfile,
      updateProfile,
      uiState,
      updateUiState,
      appDataReady,
      teamRole,
      canManageAdminFeatures,
      pinConfigured,
      draftPin.length,
      setDraftPin,
      verifyAndCompletePin,
      verifyPinCode,
      clearDraftPin,
      onboardingCompleted,
      markOnboardingComplete,
      shiftSummary,
      updateOpeningCash,
      recordPosSale,
      submitPosSale,
      logout,
      onlineOrders,
      toggleOnlineOrderItemCheck,
      checkAllOnlineOrderItems,
      updateOnlineOrderStatus,
      products,
      stockMutations,
      adjustProductStock,
      addProduct,
      updateProduct,
      deleteProducts,
      bulkUpdateCategory,
      bulkApplyMarginPercent,
      clearAllProducts,
      loadSampleProducts,
      customers,
      addCustomer,
      updateCustomer,
      deleteCustomers,
      bulkUpdateCustomerDiscount,
      bulkAddCustomerPoints,
      awardCustomerPurchase,
      clearAllCustomers,
      loadSampleCustomers,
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
      resetAllDemoState,
    ]
  );

  return (
    <PosFlowContext.Provider value={value}>
      {children}
      {outletSwitchError && (
        <div className="fixed top-4 right-4 z-50 w-[22rem] max-w-[90vw] space-y-2">
          <Alert variant="danger" title="Gagal mengganti outlet">
            {outletSwitchError}
          </Alert>
          <button
            type="button"
            onClick={() => setOutletSwitchError(null)}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#FECACA] text-xs font-semibold text-[#991B1B] cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}
      {shiftError && (
        <div className="fixed top-4 right-4 z-50 w-[22rem] max-w-[90vw] space-y-2">
          <Alert variant="danger" title="Operasi shift gagal">
            {shiftError}
          </Alert>
          <button
            type="button"
            onClick={() => setShiftError(null)}
            className="px-3 py-1.5 rounded-lg bg-white border border-[#FECACA] text-xs font-semibold text-[#991B1B] cursor-pointer"
          >
            Tutup
          </button>
        </div>
      )}
    </PosFlowContext.Provider>
  );
};

export function usePosFlow(): PosFlowContextValue {
  const ctx = useContext(PosFlowContext);
  if (!ctx) {
    throw new Error('usePosFlow must be used inside PosFlowProvider');
  }
  return ctx;
}

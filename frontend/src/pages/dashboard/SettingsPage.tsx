import React, { useEffect, useRef, useState } from "react";
import { api, apiFetch, ApiError, hasSession } from "@/src/lib/api";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowLeftRight,
  Bell,
  Bluetooth,
  Building2,
  CheckCircle2,
  CreditCard,
  Camera,
  Database,
  Download,
  KeyRound,
  Lock,
  LogOut,
  MessageSquare,
  Percent,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  Store,
  Trash2,
  Usb,
  Users,
  Wallet,
  Wifi,
} from "lucide-react";
import { usePosFlow } from "@/src/context/PosFlowContext";
import { BrandLogo } from "@/src/components/auth/BrandLogo";
import { Alert } from "@/src/components/ui/Alert";
import { Button } from "@/src/components/ui/Button";
import { Input } from "@/src/components/ui/Input";
import { Modal } from "@/src/components/ui/Modal";
import { formatRupiah } from "@/src/utils/validation";
import { useNetworkStatus } from "@/src/hooks/useNetworkStatus";
import { NetworkStatusIndicator } from "@/src/components/dashboard/NetworkStatusIndicator";

type SettingsSectionId =
  | "outlet"
  | "printer"
  | "payment"
  | "security"
  | "notifications"
  | "system";

/** Semua field pengaturan yang dipersistenkan ke database. */
interface SettingsSnapshot {
  outletName: string;
  outletCode: string;
  outletCategory: string;
  outletPhone: string;
  outletEmail: string;
  operatingHours: string;
  outletAddress: string;
  outletCity: string;
  outletPostal: string;
  printerConnection: "bluetooth" | "usb" | "lan";
  printerName: string;
  printerIp: string;
  paperWidth: "58mm" | "80mm";
  autoPrint: boolean;
  printDuplicate: boolean;
  kickDrawer: boolean;
  showLogoOnReceipt: boolean;
  showCashierOnReceipt: boolean;
  showQrisInfo: boolean;
  receiptHeader: string;
  receiptFooter: string;
  enablePpn: boolean;
  ppnRate: string;
  taxInclusive: boolean;
  enableServiceCharge: boolean;
  serviceRate: string;
  roundingRule: "none" | "100" | "500";
  payCash: boolean;
  payQris: boolean;
  qrisNmid: string;
  qrisMerchantName: string;
  qrisLogo: string;
  payEdc: boolean;
  edcBank: string;
  edcMerchantName: string;
  edcAccountNumber: string;
  edcAccountHolder: string;
  edcSettlementAccount: string;
  payKasbon: boolean;
  kasbonLimit: string;
  kasbonDueDays: string;
  pinForVoid: boolean;
  pinForDiscount: boolean;
  pinForDrawer: boolean;
  pinForCloseShift: boolean;
  autoLockMinutes: "off" | "5" | "15" | "30";
  lowStockAlert: boolean;
  lowStockThreshold: string;
  waDailySummary: boolean;
  waOwnerPhone: string;
  onlineOrderSound: boolean;
  kasbonReminder: boolean;
  syncInterval: "realtime" | "5m" | "15m";
  offlineQueueEnabled: boolean;
}

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (next: boolean) => void;
}

const ToggleRow: React.FC<ToggleRowProps> = ({
  title,
  description,
  checked,
  onChange,
}) => (
  <div className="flex items-start justify-between gap-4 py-3.5 border-b border-[#F1F5F9] last:border-b-0">
    <div>
      <p className="text-sm font-semibold text-[#0F172A]">{title}</p>
      <p className="text-xs text-[#64748B] mt-0.5">{description}</p>
    </div>
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-6 w-11 shrink-0 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] ${
        checked ? "bg-[#2563EB]" : "bg-[#CBD5E1]"
      }`}
    >
      <span
        className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-xs transition-transform mt-0.5 ${
          checked ? "translate-x-5.5" : "translate-x-0.5"
        }`}
      />
    </button>
  </div>
);

/**
 * Field pengaturan bisnis yang disimpan sebagai company_settings di backend
 * (GET/POST /settings). Field perangkat/UI lokal (printer, tampilan struk,
 * preferensi notifikasi/sinkron) tetap hidup di /app-data.
 */
const BUSINESS_SETTING_KEYS = [
  "outletName", "outletCode", "outletCategory", "outletPhone", "outletEmail",
  "operatingHours", "outletAddress", "outletCity", "outletPostal",
  "enablePpn", "ppnRate", "taxInclusive", "enableServiceCharge", "serviceRate",
  "roundingRule", "payCash", "payQris", "qrisNmid", "qrisMerchantName",
  "payEdc", "edcBank", "edcMerchantName", "edcAccountNumber",
  "edcAccountHolder", "edcSettlementAccount", "payKasbon", "kasbonLimit",
  "kasbonDueDays", "pinForVoid", "pinForDiscount", "pinForDrawer",
  "pinForCloseShift", "autoLockMinutes", "waOwnerPhone",
] as const;

function serializeSettingValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "1" : "0";
  return String(value ?? "");
}

function parseBoolSetting(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  return value === "1" || value === "true";
}

/** URL publik file storage backend (upload QRIS) untuk pratinjau. */
function storageUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  const configured = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "");
  if (configured) return `${configured}/storage/${path}`;
  return `${window.location.protocol}//${window.location.hostname}:8000/storage/${path}`;
}

function getInitials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "WP"
  );
}

export const SettingsPage: React.FC = () => {
  const {
    profile,
    selectedOutlet,
    products,
    customers,
    onlineOrders,
    pinConfigured,
    navigate,
    resetAllDemoState,
    uiState,
    updateUiState,
    appDataReady,
  } = usePosFlow();
  const network = useNetworkStatus();

  const [activeSection, setActiveSection] =
    useState<SettingsSectionId>("outlet");
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  // 1. Outlet Profile State
  const [outletName, setOutletName] = useState(selectedOutlet?.name ?? "");
  const [outletCode, setOutletCode] = useState(selectedOutlet?.code ?? "");
  const [outletCategory, setOutletCategory] = useState(
    selectedOutlet?.category ?? "",
  );
  const [outletPhone, setOutletPhone] = useState(selectedOutlet?.phone ?? "");
  const [outletEmail, setOutletEmail] = useState(selectedOutlet?.email ?? "");
  const [operatingHours, setOperatingHours] = useState(
    selectedOutlet?.operatingHours ?? "",
  );
  const [outletAddress, setOutletAddress] = useState(
    selectedOutlet?.address ?? "",
  );
  const [outletCity, setOutletCity] = useState(selectedOutlet?.city ?? "");
  const [outletPostal, setOutletPostal] = useState(
    selectedOutlet?.postalCode ?? "",
  );

  // 2. Printer & Receipt State
  const [printerConnection, setPrinterConnection] = useState<
    "bluetooth" | "usb" | "lan"
  >("bluetooth");
  const [printerName, setPrinterName] = useState("");
  const [printerIp, setPrinterIp] = useState("");
  const [paperWidth, setPaperWidth] = useState<"58mm" | "80mm">("58mm");
  const [autoPrint, setAutoPrint] = useState(true);
  const [printDuplicate, setPrintDuplicate] = useState(false);
  const [kickDrawer, setKickDrawer] = useState(true);
  const [showLogoOnReceipt, setShowLogoOnReceipt] = useState(true);
  const [showCashierOnReceipt, setShowCashierOnReceipt] = useState(true);
  const [showQrisInfo, setShowQrisInfo] = useState(true);
  const [receiptHeader, setReceiptHeader] = useState(outletName);
  const [receiptFooter, setReceiptFooter] = useState("");

  // 3. Tax, Rounding & Payment State
  const [enablePpn, setEnablePpn] = useState(false);
  const [ppnRate, setPpnRate] = useState("11");
  const [taxInclusive, setTaxInclusive] = useState(true);
  const [enableServiceCharge, setEnableServiceCharge] = useState(false);
  const [serviceRate, setServiceRate] = useState("5");
  const [roundingRule, setRoundingRule] = useState<"none" | "100" | "500">(
    "none",
  );

  const [payCash, setPayCash] = useState(true);
  const [payQris, setPayQris] = useState(true);
  const [qrisNmid, setQrisNmid] = useState("");
  const [qrisMerchantName, setQrisMerchantName] = useState("");
  const [qrisLogo, setQrisLogo] = useState("");
  const [qrisLogoPreview, setQrisLogoPreview] = useState<string | null>(null);
  const [payEdc, setPayEdc] = useState(true);
  const [edcBank, setEdcBank] = useState("");
  const [edcMerchantName, setEdcMerchantName] = useState("");
  const [edcAccountNumber, setEdcAccountNumber] = useState("");
  const [edcAccountHolder, setEdcAccountHolder] = useState("");
  const [edcSettlementAccount, setEdcSettlementAccount] = useState("");
  const [payKasbon, setPayKasbon] = useState(true);
  const [kasbonLimit, setKasbonLimit] = useState("0");
  const [kasbonDueDays, setKasbonDueDays] = useState("7");

  // 4. Security & PIN State
  const [pinForVoid, setPinForVoid] = useState(true);
  const [pinForDiscount, setPinForDiscount] = useState(true);
  const [pinForDrawer, setPinForDrawer] = useState(true);
  const [pinForCloseShift, setPinForCloseShift] = useState(true);
  const [autoLockMinutes, setAutoLockMinutes] = useState<
    "off" | "5" | "15" | "30"
  >("15");

  // 5. Notifications & WhatsApp State
  const [lowStockAlert, setLowStockAlert] = useState(true);
  const [lowStockThreshold, setLowStockThreshold] = useState("5");
  const [waDailySummary, setWaDailySummary] = useState(true);
  const [waOwnerPhone, setWaOwnerPhone] = useState(
    profile.phone || "081234567890",
  );
  const [onlineOrderSound, setOnlineOrderSound] = useState(true);
  const [kasbonReminder, setKasbonReminder] = useState(true);

  // 6. System & Backup State
  const [syncInterval, setSyncInterval] = useState<"realtime" | "5m" | "15m">(
    "realtime",
  );
  const [offlineQueueEnabled, setOfflineQueueEnabled] = useState(true);

  const storedSettings = uiState.settings as SettingsSnapshot | undefined;
  const hydratedRef = useRef(false);
  const qrisLogoFileInputRef = useRef<HTMLInputElement>(null);

  // Sinkronisasi pengaturan bisnis ke backend (/settings): baseline terakhir
  // yang diketahui server, agar hanya perubahan yang dikirim.
  const businessSyncedRef = useRef<Record<string, string>>({});
  const businessHydratedRef = useRef(false);
  const businessServerAvailableRef = useRef(false);
  const businessSaveTimerRef = useRef<number | null>(null);

  // Payment gateway (GET/POST /payments/gateways). Nilai kredensial yang
  // tersimpan TIDAK pernah ditampilkan di UI — hanya nama field-nya.
  const [gateways, setGateways] = useState<
    { gateway_name: string; is_active: boolean; credentialKeys: string[] }[]
  >([]);
  const [gatewayName, setGatewayName] = useState("");
  const [gatewayActive, setGatewayActive] = useState(true);
  const [gatewayCredApiKey, setGatewayCredApiKey] = useState("");
  const [gatewayCredSecretKey, setGatewayCredSecretKey] = useState("");
  const [gatewayCredClientKey, setGatewayCredClientKey] = useState("");
  const [gatewayCredMerchantId, setGatewayCredMerchantId] = useState("");
  const [editingGatewayName, setEditingGatewayName] = useState<string | null>(null);
  const [gatewaySaving, setGatewaySaving] = useState(false);
  const [gatewayError, setGatewayError] = useState<string | null>(null);

  const loadGateways = async () => {
    try {
      const res = await apiFetch<{
        data?: {
          gateway_name: string;
          is_active?: boolean | number;
          credentials?: Record<string, unknown> | null;
        }[];
      }>("/payments/gateways");
      setGateways(
        (res.data ?? []).map((row) => ({
          gateway_name: row.gateway_name,
          is_active: Boolean(row.is_active),
          credentialKeys: Object.keys(row.credentials ?? {}),
        }))
      );
    } catch {
      // Daftar gateway gagal dimuat: bagian ini menampilkan keadaan kosong.
    }
  };

  useEffect(() => {
    if (appDataReady && hasSession()) {
      void loadGateways();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appDataReady]);

  const handleSaveGateway = () => {
    const name = gatewayName.trim();
    if (!name) {
      setGatewayError("Nama gateway wajib diisi.");
      return;
    }
    setGatewayError(null);
    setGatewaySaving(true);
    void (async () => {
      try {
        const credentials: Record<string, string> = {};
        if (gatewayCredApiKey.trim()) credentials.api_key = gatewayCredApiKey.trim();
        if (gatewayCredSecretKey.trim()) credentials.secret_key = gatewayCredSecretKey.trim();
        if (gatewayCredClientKey.trim()) credentials.client_key = gatewayCredClientKey.trim();
        if (gatewayCredMerchantId.trim()) credentials.merchant_id = gatewayCredMerchantId.trim();

        await api.post("/payments/gateways", {
          gateway_name: name,
          is_active: gatewayActive,
          ...(Object.keys(credentials).length > 0 ? { credentials } : {}),
        });

        showToast(`Payment gateway "${name}" berhasil disimpan.`);
        setEditingGatewayName(null);
        setGatewayName("");
        setGatewayActive(true);
        setGatewayCredApiKey("");
        setGatewayCredSecretKey("");
        setGatewayCredClientKey("");
        setGatewayCredMerchantId("");
        await loadGateways();
      } catch (error) {
        setGatewayError(
          error instanceof ApiError
            ? error.message
            : "Payment gateway gagal disimpan ke server. Silakan coba lagi."
        );
      } finally {
        setGatewaySaving(false);
      }
    })();
  };

  const applyStoredBusinessSettings = (s: SettingsSnapshot) => {
    setOutletName(s.outletName ?? "");
    setOutletCode(s.outletCode ?? "");
    setOutletCategory(s.outletCategory ?? "");
    setOutletPhone(s.outletPhone ?? "");
    setOutletEmail(s.outletEmail ?? "");
    setOperatingHours(s.operatingHours ?? "");
    setOutletAddress(s.outletAddress ?? "");
    setOutletCity(s.outletCity ?? "");
    setOutletPostal(s.outletPostal ?? "");
    setEnablePpn(s.enablePpn ?? false);
    setPpnRate(s.ppnRate ?? "11");
    setTaxInclusive(s.taxInclusive ?? true);
    setEnableServiceCharge(s.enableServiceCharge ?? false);
    setServiceRate(s.serviceRate ?? "5");
    setRoundingRule(s.roundingRule ?? "none");
    setPayCash(s.payCash ?? true);
    setPayQris(s.payQris ?? true);
    setQrisNmid(s.qrisNmid ?? "");
    setQrisMerchantName(s.qrisMerchantName ?? "");
    setPayEdc(s.payEdc ?? true);
    setEdcBank(s.edcBank ?? "");
    setEdcMerchantName(s.edcMerchantName ?? "");
    setEdcAccountNumber(s.edcAccountNumber ?? "");
    setEdcAccountHolder(s.edcAccountHolder ?? "");
    setEdcSettlementAccount(s.edcSettlementAccount ?? "");
    setPayKasbon(s.payKasbon ?? true);
    setKasbonLimit(s.kasbonLimit ?? "0");
    setKasbonDueDays(s.kasbonDueDays ?? "7");
    setPinForVoid(s.pinForVoid ?? true);
    setPinForDiscount(s.pinForDiscount ?? true);
    setPinForDrawer(s.pinForDrawer ?? true);
    setPinForCloseShift(s.pinForCloseShift ?? true);
    setAutoLockMinutes(s.autoLockMinutes ?? "15");
    setWaOwnerPhone(s.waOwnerPhone ?? "");
  };

  const applyStoredLocalSettings = (s: SettingsSnapshot) => {
    setPrinterConnection(s.printerConnection ?? "bluetooth");
    setPrinterName(s.printerName ?? "");
    setPrinterIp(s.printerIp ?? "");
    setPaperWidth(s.paperWidth ?? "58mm");
    setAutoPrint(s.autoPrint ?? true);
    setPrintDuplicate(s.printDuplicate ?? false);
    setKickDrawer(s.kickDrawer ?? true);
    setShowLogoOnReceipt(s.showLogoOnReceipt ?? true);
    setShowCashierOnReceipt(s.showCashierOnReceipt ?? true);
    setShowQrisInfo(s.showQrisInfo ?? true);
    setReceiptHeader(s.receiptHeader ?? "");
    setReceiptFooter(s.receiptFooter ?? "");
    setQrisLogo(s.qrisLogo ?? "");
    setLowStockAlert(s.lowStockAlert ?? true);
    setLowStockThreshold(s.lowStockThreshold ?? "5");
    setWaDailySummary(s.waDailySummary ?? true);
    setOnlineOrderSound(s.onlineOrderSound ?? true);
    setKasbonReminder(s.kasbonReminder ?? true);
    setSyncInterval(s.syncInterval ?? "realtime");
    setOfflineQueueEnabled(s.offlineQueueEnabled ?? true);
  };

  // Terapkan nilai pengaturan bisnis dari /settings (semua string).
  const applyBusinessSettingsFromMap = (map: Record<string, string>) => {
    const str = (key: string) => map[key];
    if ("outletName" in map) setOutletName(str("outletName"));
    if ("outletCode" in map) setOutletCode(str("outletCode"));
    if ("outletCategory" in map) setOutletCategory(str("outletCategory"));
    if ("outletPhone" in map) setOutletPhone(str("outletPhone"));
    if ("outletEmail" in map) setOutletEmail(str("outletEmail"));
    if ("operatingHours" in map) setOperatingHours(str("operatingHours"));
    if ("outletAddress" in map) setOutletAddress(str("outletAddress"));
    if ("outletCity" in map) setOutletCity(str("outletCity"));
    if ("outletPostal" in map) setOutletPostal(str("outletPostal"));
    if ("enablePpn" in map) setEnablePpn(parseBoolSetting(str("enablePpn"), false));
    if ("ppnRate" in map) setPpnRate(str("ppnRate"));
    if ("taxInclusive" in map) setTaxInclusive(parseBoolSetting(str("taxInclusive"), true));
    if ("enableServiceCharge" in map) setEnableServiceCharge(parseBoolSetting(str("enableServiceCharge"), false));
    if ("serviceRate" in map) setServiceRate(str("serviceRate"));
    if ("roundingRule" in map) setRoundingRule(str("roundingRule") as SettingsSnapshot["roundingRule"]);
    if ("payCash" in map) setPayCash(parseBoolSetting(str("payCash"), true));
    if ("payQris" in map) setPayQris(parseBoolSetting(str("payQris"), true));
    if ("qrisNmid" in map) setQrisNmid(str("qrisNmid"));
    if ("qrisMerchantName" in map) setQrisMerchantName(str("qrisMerchantName"));
    if ("payEdc" in map) setPayEdc(parseBoolSetting(str("payEdc"), true));
    if ("edcBank" in map) setEdcBank(str("edcBank"));
    if ("edcMerchantName" in map) setEdcMerchantName(str("edcMerchantName"));
    if ("edcAccountNumber" in map) setEdcAccountNumber(str("edcAccountNumber"));
    if ("edcAccountHolder" in map) setEdcAccountHolder(str("edcAccountHolder"));
    if ("edcSettlementAccount" in map) setEdcSettlementAccount(str("edcSettlementAccount"));
    if ("payKasbon" in map) setPayKasbon(parseBoolSetting(str("payKasbon"), true));
    if ("kasbonLimit" in map) setKasbonLimit(str("kasbonLimit"));
    if ("kasbonDueDays" in map) setKasbonDueDays(str("kasbonDueDays"));
    if ("pinForVoid" in map) setPinForVoid(parseBoolSetting(str("pinForVoid"), true));
    if ("pinForDiscount" in map) setPinForDiscount(parseBoolSetting(str("pinForDiscount"), true));
    if ("pinForDrawer" in map) setPinForDrawer(parseBoolSetting(str("pinForDrawer"), true));
    if ("pinForCloseShift" in map) setPinForCloseShift(parseBoolSetting(str("pinForCloseShift"), true));
    if ("autoLockMinutes" in map) setAutoLockMinutes(str("autoLockMinutes") as SettingsSnapshot["autoLockMinutes"]);
    if ("waOwnerPhone" in map) setWaOwnerPhone(str("waOwnerPhone"));
  };

  // Isi field dari database setelah data workspace selesai dimuat.
  // Pengaturan bisnis dari /settings (bila sudah dimuat) tidak ditimpa
  // nilai lama di /app-data.
  useEffect(() => {
    if (!appDataReady || hydratedRef.current || !storedSettings) return;
    hydratedRef.current = true;
    applyStoredLocalSettings(storedSettings);
    if (!businessHydratedRef.current) {
      applyStoredBusinessSettings(storedSettings);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appDataReady, storedSettings]);

  // Muat pengaturan bisnis + gambar QRIS dari backend saat halaman dibuka.
  useEffect(() => {
    if (!appDataReady || businessHydratedRef.current) return;
    if (!hasSession()) {
      businessHydratedRef.current = true;
      return;
    }
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiFetch<{
          data?: { key: string; value?: string | null }[];
          qris_image_path?: string | null;
        }>("/settings");
        if (cancelled) return;
        const map: Record<string, string> = {};
        for (const row of res.data ?? []) {
          if (row.key && !row.key.startsWith("app:")) {
            map[row.key] = String(row.value ?? "");
          }
        }
        businessSyncedRef.current = map;
        applyBusinessSettingsFromMap(map);
        if (res.qris_image_path) {
          setQrisLogo(res.qris_image_path);
          setQrisLogoPreview(storageUrl(res.qris_image_path));
        }
        businessServerAvailableRef.current = true;
      } catch {
        // Gagal memuat dari server: tetap pakai nilai /app-data seperti sebelumnya.
      } finally {
        if (!cancelled) businessHydratedRef.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [appDataReady]);

  // Simpan perubahan pengaturan bisnis ke backend (debounce 800ms, per key).
  useEffect(() => {
    if (!appDataReady || !businessHydratedRef.current || !businessServerAvailableRef.current) return;

    const currentValues: Record<string, unknown> = {
      outletName, outletCode, outletCategory, outletPhone, outletEmail,
      operatingHours, outletAddress, outletCity, outletPostal,
      enablePpn, ppnRate, taxInclusive, enableServiceCharge, serviceRate,
      roundingRule, payCash, payQris, qrisNmid, qrisMerchantName,
      payEdc, edcBank, edcMerchantName, edcAccountNumber, edcAccountHolder,
      edcSettlementAccount, payKasbon, kasbonLimit, kasbonDueDays,
      pinForVoid, pinForDiscount, pinForDrawer, pinForCloseShift,
      autoLockMinutes, waOwnerPhone,
    };
    const changed = BUSINESS_SETTING_KEYS.map((key) => [
      key,
      serializeSettingValue(currentValues[key]),
    ] as const).filter(([key, value]) => businessSyncedRef.current[key] !== value);
    if (changed.length === 0) return;

    if (businessSaveTimerRef.current) window.clearTimeout(businessSaveTimerRef.current);
    businessSaveTimerRef.current = window.setTimeout(() => {
      void (async () => {
        for (const [key, value] of changed) {
          try {
            await api.post("/settings", { key, value });
            businessSyncedRef.current[key] = value;
          } catch (error) {
            console.error(`Gagal menyimpan pengaturan ${key} ke backend:`, error);
            showToast(
              error instanceof ApiError
                ? error.message
                : "Sebagian pengaturan gagal disimpan ke server."
            );
            break;
          }
        }
      })();
    }, 800);
  });

  // Simpan setiap perubahan ke workspace database melalui context.
  useEffect(() => {
    if (!appDataReady) return;
    const snapshot: SettingsSnapshot = {
      outletName,
      outletCode,
      outletCategory,
      outletPhone,
      outletEmail,
      operatingHours,
      outletAddress,
      outletCity,
      outletPostal,
      printerConnection,
      printerName,
      printerIp,
      paperWidth,
      autoPrint,
      printDuplicate,
      kickDrawer,
      showLogoOnReceipt,
      showCashierOnReceipt,
      showQrisInfo,
      receiptHeader,
      receiptFooter,
      enablePpn,
      ppnRate,
      taxInclusive,
      enableServiceCharge,
      serviceRate,
      roundingRule,
      payCash,
      payQris,
      qrisNmid,
      qrisMerchantName,
      qrisLogo,
      payEdc,
      edcBank,
      edcMerchantName,
      edcAccountNumber,
      edcAccountHolder,
      edcSettlementAccount,
      payKasbon,
      kasbonLimit,
      kasbonDueDays,
      pinForVoid,
      pinForDiscount,
      pinForDrawer,
      pinForCloseShift,
      autoLockMinutes,
      lowStockAlert,
      lowStockThreshold,
      waDailySummary,
      waOwnerPhone,
      onlineOrderSound,
      kasbonReminder,
      syncInterval,
      offlineQueueEnabled,
    };
    updateUiState({ settings: snapshot });
  }, [
    outletName,
    outletCode,
    outletCategory,
    outletPhone,
    outletEmail,
    operatingHours,
    outletAddress,
    outletCity,
    outletPostal,
    printerConnection,
    printerName,
    printerIp,
    paperWidth,
    autoPrint,
    printDuplicate,
    kickDrawer,
    showLogoOnReceipt,
    showCashierOnReceipt,
    showQrisInfo,
    receiptHeader,
    receiptFooter,
    enablePpn,
    ppnRate,
    taxInclusive,
    enableServiceCharge,
    serviceRate,
    roundingRule,
    payCash,
    payQris,
    qrisNmid,
    payEdc,
    edcBank,
    payKasbon,
    kasbonLimit,
    kasbonDueDays,
    pinForVoid,
    pinForDiscount,
    pinForDrawer,
    pinForCloseShift,
    autoLockMinutes,
    lowStockAlert,
    lowStockThreshold,
    waDailySummary,
    waOwnerPhone,
    onlineOrderSound,
    kasbonReminder,
    syncInterval,
    offlineQueueEnabled,
    updateUiState,
    appDataReady,
  ]);

  const userInitials = getInitials(profile.fullName);

  const navItems: {
    id: SettingsSectionId;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: "outlet",
      label: "Profil & Cabang",
      subtitle: "Identitas warung & jam buka",
      icon: <Store className="w-4 h-4" />,
    },
    {
      id: "printer",
      label: "Printer & Struk",
      subtitle: "Thermal 58/80mm & preview",
      icon: <Printer className="w-4 h-4" />,
    },
    {
      id: "payment",
      label: "Pajak & Pembayaran",
      subtitle: "PPN, QRIS, EDC, Kasbon",
      icon: <CreditCard className="w-4 h-4" />,
    },
    {
      id: "security",
      label: "Kasir & Keamanan",
      subtitle: "Otorisasi PIN & kunci layar",
      icon: <ShieldCheck className="w-4 h-4" />,
    },
    {
      id: "notifications",
      label: "Notifikasi & WA",
      subtitle: "Stok menipis & rekap harian",
      icon: <Bell className="w-4 h-4" />,
    },
    {
      id: "system",
      label: "Data & Sistem",
      subtitle: "Sinkronisasi & backup JSON",
      icon: <Database className="w-4 h-4" />,
    },
  ];

  const handleSaveSection = (sectionLabel: string) => {
    showToast(`Pengaturan ${sectionLabel} berhasil disimpan.`);
  };

  const handleExportBackup = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      outlet: {
        name: outletName,
        code: outletCode,
        category: outletCategory,
        phone: outletPhone,
        address: outletAddress,
      },
      printer: {
        printerConnection,
        printerName,
        paperWidth,
        autoPrint,
        kickDrawer,
      },
      payment: {
        enablePpn,
        ppnRate,
        roundingRule,
        payQris,
        qrisNmid,
        payEdc,
        payKasbon,
      },
      stats: {
        totalProducts: products.length,
        totalCustomers: customers.length,
        totalOnlineOrders: onlineOrders.length,
      },
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `backup-warungpos-${outletCode.toLowerCase()}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    showToast("Backup konfigurasi & data warung (JSON) berhasil diunduh.");
  };

  function setValidationMessage(arg0: null) {
    throw new Error("Function not implemented.");
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      {/* Top Sticky Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-[#E2E8F0]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => navigate("dashboard")}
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

            <Button
              type="button"
              variant="secondary"
              size="sm"
              leftIcon={<ArrowLeftRight className="w-3.5 h-3.5" />}
              onClick={() => navigate("onboarding/select-outlet")}
              className="hidden md:inline-flex"
            >
              Ganti Cabang
            </Button>

            <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-[#E2E8F0]">
              <div className="w-8 h-8 rounded-full bg-[#1E3A8A] text-white text-xs font-bold flex items-center justify-center">
                {userInitials}
              </div>
              <div className="text-left leading-tight">
                <p className="text-xs font-bold text-[#0F172A]">
                  {profile.fullName}
                </p>
                <p className="text-[11px] text-[#64748B]">{profile.role}</p>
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

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#0F172A] text-white px-4 py-3 rounded-xl shadow-lg flex items-center gap-2.5 text-sm font-medium border border-white/10">
          <CheckCircle2 className="w-4 h-4 text-[#4ADE80] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Page Heading */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="px-2.5 py-0.5 rounded-full bg-[#DBEAFE] text-[#1E3A8A] text-[11px] font-bold uppercase tracking-wide">
                Konfigurasi Sistem
              </span>
              <span className="text-xs text-[#64748B] font-mono-tabular">
                Kode Cabang: {outletCode}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-[#0F172A] tracking-tight">
              Pengaturan Warung &amp; POS
            </h1>
            <p className="text-sm text-[#64748B] mt-0.5">
              Kelola profil cabang, perangkat printer struk, pajak, metode
              pembayaran, dan keamanan kasir.
            </p>
          </div>

          <Button
            type="button"
            variant="primary"
            size="sm"
            leftIcon={<Save className="w-4 h-4" />}
            onClick={() => handleSaveSection("Semua Konfigurasi")}
          >
            Simpan Semua Perubahan
          </Button>
        </div>

        {/* Layout: Left Sidebar Navigation + Right Detail Panel */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Sidebar Navigation */}
          <aside className="lg:col-span-3 bg-white rounded-xl border border-[#E2E8F0] p-2 shadow-xs lg:sticky lg:top-22">
            <nav className="flex lg:flex-col gap-1 overflow-x-auto lg:overflow-visible">
              {navItems.map((item) => {
                const isActive = activeSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveSection(item.id)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-all shrink-0 lg:shrink cursor-pointer ${
                      isActive
                        ? "bg-[#EFF6FF] text-[#1E3A8A] border border-[#DBEAFE]"
                        : "text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#0F172A] border border-transparent"
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                        isActive
                          ? "bg-[#2563EB] text-white"
                          : "bg-[#F1F5F9] text-[#64748B]"
                      }`}
                    >
                      {item.icon}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold leading-tight">
                        {item.label}
                      </p>
                      <p className="text-[11px] text-[#64748B] truncate hidden lg:block mt-0.5">
                        {item.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Right Content Panel */}
          <section className="lg:col-span-9 space-y-6">
            {/* ============================================================= */}
            {/* SECTION 1: PROFIL & CABANG WARUNG                              */}
            {/* ============================================================= */}
            {activeSection === "outlet" && (
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                      <Building2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Profil &amp; Identitas Cabang
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Informasi ini tampil pada struk belanja, laporan
                        keuangan, dan aplikasi pelanggan.
                      </p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-bold self-start sm:self-auto">
                    <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                    Cabang Aktif
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Nama Warung / Cabang"
                    value={outletName}
                    onChange={(e) => {
                      setOutletName(e.target.value);
                      setReceiptHeader(e.target.value);
                    }}
                  />
                  <Input
                    label="Kode Outlet"
                    value={outletCode}
                    onChange={(e) => setOutletCode(e.target.value)}
                  />
                  <Input
                    label="Kategori Usaha"
                    value={outletCategory}
                    onChange={(e) => setOutletCategory(e.target.value)}
                  />
                  <Input
                    label="Jam Operasional"
                    value={operatingHours}
                    onChange={(e) => setOperatingHours(e.target.value)}
                  />
                  <Input
                    label="Nomor Telepon / WhatsApp Toko"
                    value={outletPhone}
                    onChange={(e) => setOutletPhone(e.target.value)}
                  />
                  <Input
                    label="Email Cabang"
                    type="email"
                    value={outletEmail}
                    onChange={(e) => setOutletEmail(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-3">
                    <Input
                      label="Alamat Lengkap"
                      value={outletAddress}
                      onChange={(e) => setOutletAddress(e.target.value)}
                    />
                  </div>
                  <Input
                    label="Kota / Kabupaten"
                    value={outletCity}
                    onChange={(e) => setOutletCity(e.target.value)}
                  />
                  <Input
                    label="Kode Pos"
                    value={outletPostal}
                    onChange={(e) => setOutletPostal(e.target.value)}
                  />
                  <div className="flex items-end">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      fullWidth
                      leftIcon={<ArrowLeftRight className="w-4 h-4" />}
                      onClick={() => navigate("onboarding/select-outlet")}
                    >
                      Kelola Daftar Cabang
                    </Button>
                  </div>
                </div>

                <div className="flex justify-end pt-3 border-t border-[#F1F5F9]">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    leftIcon={<Save className="w-4 h-4" />}
                    onClick={() => handleSaveSection("Profil & Cabang")}
                  >
                    Simpan Profil Cabang
                  </Button>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* SECTION 2: PRINTER & STRUK KASIR (+ LIVE PREVIEW)              */}
            {/* ============================================================= */}
            {activeSection === "printer" && (
              <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
                <div className="xl:col-span-7 bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-5">
                  <div className="flex items-center justify-between pb-4 border-b border-[#E2E8F0]">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                        <Printer className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="font-display text-lg font-bold text-[#0F172A]">
                          Perangkat Printer &amp; Struk
                        </h2>
                        <p className="text-xs text-[#64748B]">
                          Atur koneksi printer thermal dan tata letak struk
                          belanja.
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Connection Type Selector */}
                  <div>
                    <label className="block text-xs font-bold text-[#0F172A] mb-2">
                      Metode Koneksi Printer
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        {
                          id: "bluetooth",
                          label: "Bluetooth",
                          icon: <Bluetooth className="w-4 h-4" />,
                        },
                        {
                          id: "usb",
                          label: "USB Direct",
                          icon: <Usb className="w-4 h-4" />,
                        },
                        {
                          id: "lan",
                          label: "LAN / Wi-Fi",
                          icon: <Wifi className="w-4 h-4" />,
                        },
                      ].map((conn) => (
                        <button
                          key={conn.id}
                          type="button"
                          onClick={() =>
                            setPrinterConnection(
                              conn.id as "bluetooth" | "usb" | "lan",
                            )
                          }
                          className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                            printerConnection === conn.id
                              ? "bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A]"
                              : "bg-white border-[#E2E8F0] text-[#64748B] hover:bg-[#F8FAFC]"
                          }`}
                        >
                          {conn.icon}
                          <span>{conn.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Input
                      label={
                        printerConnection === "lan"
                          ? "Alamat IP & Port Printer"
                          : "Nama Perangkat Printer"
                      }
                      value={
                        printerConnection === "lan" ? printerIp : printerName
                      }
                      onChange={(e) =>
                        printerConnection === "lan"
                          ? setPrinterIp(e.target.value)
                          : setPrinterName(e.target.value)
                      }
                    />
                    <div>
                      <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                        Ukuran Kertas Thermal
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        {(["58mm", "80mm"] as const).map((size) => (
                          <button
                            key={size}
                            type="button"
                            onClick={() => setPaperWidth(size)}
                            className={`h-10 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                              paperWidth === size
                                ? "bg-[#1E3A8A] border-[#1E3A8A] text-white"
                                : "bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]"
                            }`}
                          >
                            Kertas {size}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 pt-2">
                    <Input
                      label="Judul Header Struk"
                      value={receiptHeader}
                      onChange={(e) => setReceiptHeader(e.target.value)}
                    />
                    <Input
                      label="Pesan Footer Struk"
                      value={receiptFooter}
                      onChange={(e) => setReceiptFooter(e.target.value)}
                    />
                  </div>

                  <div>
                    <ToggleRow
                      title="Cetak Struk Otomatis"
                      description="Langsung mencetak struk setelah pembayaran berhasil dikonfirmasi."
                      checked={autoPrint}
                      onChange={setAutoPrint}
                    />
                    <ToggleRow
                      title="Cetak Salinan (2 Rangkap)"
                      description="Cetak lembar kedua untuk arsip kasir atau bagian dapur/gudang."
                      checked={printDuplicate}
                      onChange={setPrintDuplicate}
                    />
                    <ToggleRow
                      title="Buka Laci Kasir Otomatis (Cash Drawer)"
                      description="Kirim sinyal RJ-11 untuk membuka laci uang pada transaksi tunai."
                      checked={kickDrawer}
                      onChange={setKickDrawer}
                    />
                    <ToggleRow
                      title="Tampilkan Logo & Nama Kasir"
                      description="Sertakan logo WARUNG POS dan nama kasir bertugas di struk."
                      checked={showLogoOnReceipt && showCashierOnReceipt}
                      onChange={(v) => {
                        setShowLogoOnReceipt(v);
                        setShowCashierOnReceipt(v);
                      }}
                    />
                    <ToggleRow
                      title="Tampilkan Info QRIS di Footer"
                      description="Tambahkan keterangan pembayaran non-tunai QRIS yang diterima."
                      checked={showQrisInfo}
                      onChange={setShowQrisInfo}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F1F5F9]">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<Printer className="w-4 h-4" />}
                      onClick={() =>
                        showToast(
                          `Test print berhasil dikirim ke ${printerName} (${paperWidth}).`,
                        )
                      }
                    >
                      Test Print Struk
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      leftIcon={<Save className="w-4 h-4" />}
                      onClick={() => handleSaveSection("Printer & Struk")}
                    >
                      Simpan Konfigurasi Printer
                    </Button>
                  </div>
                </div>

                {/* Live Thermal Receipt Preview */}
                <div className="xl:col-span-5 bg-white rounded-xl border border-[#E2E8F0] p-5 shadow-xs flex flex-col items-center">
                  <div className="w-full flex items-center justify-between mb-4">
                    <span className="text-xs font-bold text-[#0F172A] inline-flex items-center gap-1.5">
                      <Receipt className="w-4 h-4 text-[#2563EB]" />
                      Pratinjau Struk ({paperWidth})
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-[11px] font-bold">
                      Live Preview
                    </span>
                  </div>

                  <div
                    className={`bg-[#FFFEFA] border border-dashed border-[#CBD5E1] rounded-lg p-4 shadow-xs font-mono text-[11px] text-[#0F172A] space-y-2 transition-all ${
                      paperWidth === "58mm"
                        ? "w-full max-w-[260px]"
                        : "w-full max-w-[320px]"
                    }`}
                  >
                    <div className="text-center space-y-0.5 pb-2 border-b border-dashed border-[#94A3B8]">
                      {showLogoOnReceipt && (
                        <p className="font-extrabold text-xs tracking-wider text-[#1E3A8A]">
                          [ WARUNG POS ]
                        </p>
                      )}
                      <p className="font-bold text-xs">
                        {receiptHeader || outletName}
                      </p>
                      <p className="text-[10px] text-[#64748B]">
                        {outletAddress}
                      </p>
                      <p className="text-[10px] text-[#64748B]">
                        Telp: {outletPhone}
                      </p>
                    </div>

                    <div className="text-[10px] text-[#475569] space-y-0.5 pb-2 border-b border-dashed border-[#94A3B8]">
                      <div className="flex justify-between">
                        <span>No: #TRX-0042</span>
                        <span>17/10/25 14:48</span>
                      </div>
                      {showCashierOnReceipt && (
                        <div className="flex justify-between">
                          <span>Kasir: {profile.fullName}</span>
                          <span>Shift 1</span>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 pb-2 border-b border-dashed border-[#94A3B8]">
                      <div>
                        <p className="font-semibold">Beras Rojolele 5kg</p>
                        <div className="flex justify-between text-[#475569]">
                          <span>1 x 75.000</span>
                          <span>75.000</span>
                        </div>
                      </div>
                      <div>
                        <p className="font-semibold">Minyak Bimoli 2L</p>
                        <div className="flex justify-between text-[#475569]">
                          <span>2 x 38.000</span>
                          <span>76.000</span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1 pb-2 border-b border-dashed border-[#94A3B8]">
                      <div className="flex justify-between">
                        <span>Subtotal</span>
                        <span>151.000</span>
                      </div>
                      {enablePpn && (
                        <div className="flex justify-between text-[#475569]">
                          <span>PPN ({ppnRate}%)</span>
                          <span>
                            {formatRupiah(
                              Math.round(151000 * (Number(ppnRate) / 100)),
                            )}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-xs pt-1">
                        <span>TOTAL</span>
                        <span>
                          {formatRupiah(
                            enablePpn && !taxInclusive
                              ? Math.round(151000 * (1 + Number(ppnRate) / 100))
                              : 151000,
                          )}
                        </span>
                      </div>
                      <div className="flex justify-between text-[#475569]">
                        <span>Tunai</span>
                        <span>200.000</span>
                      </div>
                      <div className="flex justify-between text-[#475569]">
                        <span>Kembali</span>
                        <span>49.000</span>
                      </div>
                    </div>

                    <div className="text-center text-[10px] text-[#64748B] pt-1 space-y-1">
                      <p>{receiptFooter}</p>
                      {showQrisInfo && (
                        <p className="font-semibold text-[#1E3A8A]">
                          Menerima Pembayaran QRIS &amp; Debit EDC
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* SECTION 3: PAJAK, PEMBULATAN & PEMBAYARAN                      */}
            {/* ============================================================= */}
            {activeSection === "payment" && (
              <div className="space-y-6">
                {/* Tax & Rounding Card */}
                <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex items-center gap-3 pb-3 border-b border-[#E2E8F0]">
                    <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                      <Percent className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Pajak (PPN) &amp; Pembulatan Kasir
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Atur perhitungan pajak otomatis dan aturan pembulatan
                        uang tunai.
                      </p>
                    </div>
                  </div>

                  <ToggleRow
                    title="Aktifkan Pajak Pertambahan Nilai (PPN)"
                    description="Terapkan tarif PPN pada setiap transaksi penjualan di kasir."
                    checked={enablePpn}
                    onChange={setEnablePpn}
                  />

                  {enablePpn && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAFC] p-4 rounded-xl border border-[#E2E8F0]">
                      <Input
                        label="Tarif PPN (%)"
                        type="number"
                        value={ppnRate}
                        onChange={(e) => setPpnRate(e.target.value)}
                      />
                      <div>
                        <label className="block text-xs font-bold text-[#0F172A] mb-1.5">
                          Metode Perhitungan Pajak
                        </label>
                        <select
                          value={taxInclusive ? "inclusive" : "exclusive"}
                          onChange={(e) =>
                            setTaxInclusive(e.target.value === "inclusive")
                          }
                          className="w-full h-10 px-3 rounded-lg bg-white border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="inclusive">
                            Harga Produk Sudah Termasuk PPN
                          </option>
                          <option value="exclusive">
                            Tambahkan PPN di Akhir Struk
                          </option>
                        </select>
                      </div>
                    </div>
                  )}

                  <ToggleRow
                    title="Biaya Layanan (Service Charge)"
                    description="Tambahkan persentase biaya layanan opsional untuk pesanan tertentu."
                    checked={enableServiceCharge}
                    onChange={setEnableServiceCharge}
                  />
                  {enableServiceCharge && (
                    <div className="max-w-xs">
                      <Input
                        label="Tarif Service Charge (%)"
                        type="number"
                        value={serviceRate}
                        onChange={(e) => setServiceRate(e.target.value)}
                      />
                    </div>
                  )}

                  <div className="pt-2">
                    <label className="block text-xs font-bold text-[#0F172A] mb-2">
                      Aturan Pembulatan Pembayaran Tunai
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {[
                        { id: "none", label: "Tanpa Pembulatan" },
                        { id: "100", label: "Bulatkan ke Rp 100" },
                        { id: "500", label: "Bulatkan ke Rp 500" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setRoundingRule(opt.id as "none" | "100" | "500")
                          }
                          className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                            roundingRule === opt.id
                              ? "bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A]"
                              : "bg-white border-[#E2E8F0] text-[#64748B]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Payment Methods Card */}
                <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-4">
                  <div className="flex items-center gap-3 pb-3 border-b border-[#E2E8F0]">
                    <div className="w-10 h-10 rounded-xl bg-[#E0F2FE] text-[#0284C7] flex items-center justify-center">
                      <Wallet className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Kanal Pembayaran Aktif
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Pilih metode pembayaran yang tampil di layar pembayaran
                        Mesin Kasir POS.
                      </p>
                    </div>
                  </div>

                  <ToggleRow
                    title="Pembayaran Tunai (Cash)"
                    description="Terima uang fisik dengan kalkulator kembalian cepat."
                    checked={payCash}
                    onChange={setPayCash}
                  />
                  <div className="bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0] flex items-center gap-3">
                    <Wallet className="w-5 h-5 text-[#16A34A] shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-[#0F172A]">
                        Uang Masuk: Laci Kasir
                      </p>
                      <p className="text-xs text-[#64748B]">
                        Setiap transaksi cash akan langsung dimasukkan ke laci
                        uang fisik di kasir.
                      </p>
                    </div>
                  </div>

                  <ToggleRow
                    title="QRIS Dinamis"
                    description="Generate kode QR otomatis sesuai nominal belanja pelanggan."
                    checked={payQris}
                    onChange={setPayQris}
                  />
                  {payQris && (
                    <div className="bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0] flex items-center gap-3">
                      <QrCode className="w-5 h-5 text-[#1E3A8A] shrink-0" />
                      <div className="flex-1">
                        <Input
                          label="NMID / Merchant ID QRIS"
                          value={qrisNmid}
                          onChange={(e) => setQrisNmid(e.target.value)}
                        />

                        {/* QRIS Logo Upload */}
                        <div className="mt-4 p-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]">
                          <h3 className="text-xs font-semibold text-[#0F172A] mb-3">
                            Gambar Logo QRIS
                          </h3>
                          <div className="grid gap-2">
                            <label className="cursor-pointer rounded border-2 border-dashed border-[#64748B] p-6 text-center transition">
                              <div className="mb-3">
                                <Camera className="h-6 w-6 text-[#64748B] mb-2" />
                                <span className="text-[#64748B]">Unggah Logo</span>
                              </div>
                              <p className="text-xs text-[#64748B]">
                                JPG, PNG, maksimal 2MB
                              </p>
                              <input
                                type="file"
                                accept="image/*"
                                ref={qrisLogoFileInputRef}
                                onChange={(e) => {
                                  const file = e.target.files?.[0];
                                  if (!file) return;
                                  if (file.size > 2 * 1024 * 1024) {
                                    showToast("Ukuran file maksimal 2MB!");
                                    return;
                                  }
                                  void (async () => {
                                    try {
                                      const formData = new FormData();
                                      formData.append("qris_image", file);
                                      const res = await apiFetch<{
                                        qris_image_url?: string;
                                        qris_image_path?: string;
                                      }>("/settings", { method: "POST", body: formData });
                                      if (res?.qris_image_url) {
                                        setQrisLogoPreview(res.qris_image_url);
                                      }
                                      setQrisLogo(res?.qris_image_path ?? file.name);
                                      showToast("Gambar QRIS berhasil diunggah.");
                                    } catch (error) {
                                      showToast(
                                        error instanceof ApiError
                                          ? error.message
                                          : "Gagal mengunggah gambar QRIS. Silakan coba lagi."
                                      );
                                    }
                                  })();
                                }}
                                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                              />
                            </label>
                            {qrisLogoPreview && (
                              <div className="flex items-center gap-3">
                                <img
                                  src={qrisLogoPreview}
                                  alt="QRIS Logo Preview"
                                  className="h-16 w-auto rounded-md"
                                />
                                <button
                                  onClick={() => {
                                    void (async () => {
                                      try {
                                        await api.post("/settings", { delete_qris_image: true });
                                        setQrisLogoPreview(null);
                                        setQrisLogo("");
                                        if (qrisLogoFileInputRef.current) {
                                          qrisLogoFileInputRef.current.value = '';
                                        }
                                        showToast("Gambar QRIS berhasil dihapus.");
                                      } catch (error) {
                                        showToast(
                                          error instanceof ApiError
                                            ? error.message
                                            : "Gagal menghapus gambar QRIS. Silakan coba lagi."
                                        );
                                      }
                                    })();
                                  }}
                                  className="text-sm text-[#DC2626] underline">
                                    Hapus
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        <Input
                          label="Nama Merchant QRIS"
                          value={qrisMerchantName}
                          onChange={(e) => setQrisMerchantName(e.target.value)}
                          placeholder="Contoh: QRIS Warung Pak Hendy"
                        />
                        <p className="text-xs text-[#64748B] mt-2">
                          Dana masuk: Rekening Merchant QRIS
                          (BCA/Mandiri/BRI/BNI)
                        </p>
                        <p className="text-xs text-[#64748B] mt-1">
                          * foto bukti transfer opsional untuk audit
                        </p>
                      </div>
                    </div>
                    )}

                  <ToggleRow
                    title="Kartu Debit / Mesin EDC"
                    description="Catat transaksi kartu debit/kredit dengan nomor referensi batch."
                    checked={payEdc}
                    onChange={setPayEdc}
                  />
                  {payEdc && (
                    <div className="bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
                      <Input
                        label="Bank Penyedia EDC Utama"
                        value={edcBank}
                        onChange={(e) => setEdcBank(e.target.value)}
                      />
                      <Input
                        label="Nama Merchant / Rekening EDC"
                        value={edcMerchantName}
                        onChange={(e) => setEdcMerchantName(e.target.value)}
                        placeholder="Contoh: HENDRY SETIABUDI"
                      />
                      <Input
                        label="Nomor Rekening EDC"
                        type="number"
                        value={edcAccountNumber}
                        onChange={(e) => setEdcAccountNumber(e.target.value)}
                        placeholder="Contoh: 1234567890"
                      />
                      <Input
                        label="Pemilik Rekening EDC"
                        value={edcAccountHolder}
                        onChange={(e) => setEdcAccountHolder(e.target.value)}
                        placeholder="Contoh: HENDRY SETIABUDI"
                      />
                      <Input
                        label="Rekening Settlement EDC"
                        value={edcSettlementAccount}
                        onChange={(e) =>
                          setEdcSettlementAccount(e.target.value)
                        }
                        placeholder="Contoh: 1234567890 (BCA)"
                      />
                      <p className="text-xs text-[#64748B] mt-2">
                        Dana masuk: Rekening Settlement EDC Bank Penyedia
                      </p>
                    </div>
                  )}

                  <ToggleRow
                    title="Kasbon Warung (Buku Hutang)"
                    description="Izinkan pelanggan terpercaya mencatat tempo pembayaran."
                    checked={payKasbon}
                    onChange={setPayKasbon}
                  />
                  {payKasbon && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0]">
                      <Input
                        label="Limit Default Kasbon (Rp)"
                        type="number"
                        value={kasbonLimit}
                        onChange={(e) => setKasbonLimit(e.target.value)}
                      />
                      <Input
                        label="Jatuh Tempo Default (Hari)"
                        type="number"
                        value={kasbonDueDays}
                        onChange={(e) => setKasbonDueDays(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0] flex items-center gap-3 mt-2">
                    <Users className="w-5 h-5 text-[#2563EB] shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-[#0F172A]">
                        Uang Masuk: Piutang Pelanggan
                      </p>
                      <p className="text-xs text-[#64748B]">
                        Saldo kasbon masuk ke rekening piutang dan akan
                        dikurangi saat pelanggan melunasi.
                      </p>
                    </div>
                  </div>

                  {/* Payment Gateway settings (backend /payments/gateways) */}
                  <div className="rounded-xl border border-[#E2E8F0] p-4 space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-[#0F172A]">Payment Gateway</h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Konfigurasi provider pembayaran (mis. Midtrans/Xendit) milik workspace ini.
                        Nilai kredensial tidak pernah ditampilkan kembali — kosongkan field bila
                        tidak ingin menggantinya.
                      </p>
                    </div>

                    {gatewayError && (
                      <Alert variant="danger" title="Payment gateway gagal disimpan">
                        {gatewayError}
                      </Alert>
                    )}

                    {gateways.length > 0 ? (
                      <ul className="space-y-2">
                        {gateways.map((gateway) => (
                          <li
                            key={gateway.gateway_name}
                            className="flex items-center justify-between gap-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0] px-3.5 py-2.5 text-xs"
                          >
                            <span>
                              <span className="font-semibold text-[#0F172A]">
                                {gateway.gateway_name}
                              </span>{" "}
                              <span className="text-[#64748B]">
                                · {gateway.is_active ? "Aktif" : "Nonaktif"}
                                {gateway.credentialKeys.length > 0
                                  ? " · Kredensial tersimpan"
                                  : " · Belum ada kredensial"}
                              </span>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGatewayName(gateway.gateway_name);
                                setGatewayName(gateway.gateway_name);
                                setGatewayActive(gateway.is_active);
                                setGatewayCredApiKey("");
                                setGatewayCredSecretKey("");
                                setGatewayCredClientKey("");
                                setGatewayCredMerchantId("");
                                setGatewayError(null);
                              }}
                              className="px-2.5 py-1.5 rounded-lg border border-[#DBEAFE] text-[#1E3A8A] font-semibold hover:bg-[#EFF6FF] transition-colors cursor-pointer"
                            >
                              Ubah
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#64748B]">Belum ada payment gateway terkonfigurasi.</p>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <Input
                        label="Nama Gateway"
                        value={gatewayName}
                        onChange={(e) => setGatewayName(e.target.value)}
                        placeholder="Contoh: midtrans"
                        disabled={editingGatewayName !== null}
                      />
                      <div>
                        <label className="block text-xs font-bold text-[#0F172A] mb-1.5">Status</label>
                        <select
                          value={gatewayActive ? "active" : "inactive"}
                          onChange={(e) => setGatewayActive(e.target.value === "active")}
                          className="w-full h-10 px-3 rounded-lg bg-[#F8FAFC] border border-[#CBD5E1] text-xs font-semibold text-[#0F172A]"
                        >
                          <option value="active">Aktif</option>
                          <option value="inactive">Nonaktif</option>
                        </select>
                      </div>
                      <Input
                        label="API Key"
                        type="password"
                        autoComplete="off"
                        value={gatewayCredApiKey}
                        onChange={(e) => setGatewayCredApiKey(e.target.value)}
                        placeholder={editingGatewayName ? "Kosongkan bila tidak diubah" : undefined}
                      />
                      <Input
                        label="Secret Key"
                        type="password"
                        autoComplete="off"
                        value={gatewayCredSecretKey}
                        onChange={(e) => setGatewayCredSecretKey(e.target.value)}
                        placeholder={editingGatewayName ? "Kosongkan bila tidak diubah" : undefined}
                      />
                      <Input
                        label="Client Key"
                        type="password"
                        autoComplete="off"
                        value={gatewayCredClientKey}
                        onChange={(e) => setGatewayCredClientKey(e.target.value)}
                        placeholder={editingGatewayName ? "Kosongkan bila tidak diubah" : undefined}
                      />
                      <Input
                        label="Merchant ID"
                        value={gatewayCredMerchantId}
                        onChange={(e) => setGatewayCredMerchantId(e.target.value)}
                        placeholder={editingGatewayName ? "Kosongkan bila tidak diubah" : undefined}
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      {editingGatewayName && (
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            setEditingGatewayName(null);
                            setGatewayName("");
                            setGatewayActive(true);
                            setGatewayCredApiKey("");
                            setGatewayCredSecretKey("");
                            setGatewayCredClientKey("");
                            setGatewayCredMerchantId("");
                            setGatewayError(null);
                          }}
                        >
                          Batal
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        loading={gatewaySaving}
                        onClick={handleSaveGateway}
                      >
                        {editingGatewayName ? "Simpan Perubahan Gateway" : "Simpan Payment Gateway"}
                      </Button>
                    </div>
                  </div>

                  <div className="flex justify-end pt-3 border-t border-[#F1F5F9]">
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      leftIcon={<Save className="w-4 h-4" />}
                      onClick={() => handleSaveSection("Pajak & Pembayaran")}
                    >
                      Simpan Pajak &amp; Pembayaran
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* SECTION 4: KASIR, KEAMANAN & PIN                               */}
            {/* ============================================================= */}
            {activeSection === "security" && (
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E8F0]">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Keamanan Kasir &amp; Otorisasi PIN
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Lindungi aksi sensitif di terminal POS dengan verifikasi
                        PIN 6-digit.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    leftIcon={<KeyRound className="w-4 h-4" />}
                    onClick={() => navigate("onboarding/pin-setup")}
                  >
                    {pinConfigured ? "Ubah PIN Kasir" : "Atur PIN Kasir"}
                  </Button>
                </div>

                <div>
                  <ToggleRow
                    title="Wajib PIN untuk Void / Batalkan Transaksi"
                    description="Mencegah pembatalan struk tanpa sepengetahuan pemilik atau supervisor."
                    checked={pinForVoid}
                    onChange={setPinForVoid}
                  />
                  <ToggleRow
                    title="Wajib PIN untuk Diskon Manual > 10%"
                    description="Potongan harga khusus di atas 10% memerlukan otorisasi PIN."
                    checked={pinForDiscount}
                    onChange={setPinForDiscount}
                  />
                  <ToggleRow
                    title="Wajib PIN untuk Buka Laci Tanpa Transaksi"
                    description="Catat dan kunci akses pembukaan laci uang di luar pembayaran."
                    checked={pinForDrawer}
                    onChange={setPinForDrawer}
                  />
                  <ToggleRow
                    title="Wajib PIN saat Tutup Shift"
                    description="Verifikasi identitas kasir saat melakukan rekonsiliasi akhir shift."
                    checked={pinForCloseShift}
                    onChange={setPinForCloseShift}
                  />
                </div>

                <div className="pt-2">
                  <label className="block text-xs font-bold text-[#0F172A] mb-2">
                    Kunci Layar Otomatis (Auto-Lock) saat Idle
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {[
                      { id: "off", label: "Nonaktif" },
                      { id: "5", label: "5 Menit" },
                      { id: "15", label: "15 Menit" },
                      { id: "30", label: "30 Menit" },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          setAutoLockMinutes(
                            opt.id as "off" | "5" | "15" | "30",
                          )
                        }
                        className={`py-2 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                          autoLockMinutes === opt.id
                            ? "bg-[#1E3A8A] border-[#1E3A8A] text-white"
                            : "bg-[#F8FAFC] border-[#E2E8F0] text-[#0F172A]"
                        }`}
                      >
                        <Lock className="w-3.5 h-3.5 inline mr-1.5" />
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Users className="w-5 h-5 text-[#1E3A8A] shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-[#0F172A]">
                        Manajemen Hak Akses Staf
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Atur jadwal shift, peran kasir, dan otorisasi kehadiran
                        di menu Kelola Shift.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => navigate("shift")}
                  >
                    Buka Kelola Shift
                  </Button>
                </div>

                <div className="flex justify-end pt-3 border-t border-[#F1F5F9]">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    leftIcon={<Save className="w-4 h-4" />}
                    onClick={() => handleSaveSection("Keamanan & PIN")}
                  >
                    Simpan Pengaturan Keamanan
                  </Button>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* SECTION 5: NOTIFIKASI & WHATSAPP                               */}
            {/* ============================================================= */}
            {activeSection === "notifications" && (
              <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-5">
                <div className="flex items-center gap-3 pb-4 border-b border-[#E2E8F0]">
                  <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                    <Bell className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0F172A]">
                      Notifikasi &amp; Laporan WhatsApp
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Atur peringatan otomatis stok menipis, pesanan masuk, dan
                      rekap harian ke WhatsApp.
                    </p>
                  </div>
                </div>

                <div>
                  <ToggleRow
                    title="Peringatan Stok Menipis"
                    description="Tampilkan notifikasi otomatis jika stok barang berada di bawah batas minimum."
                    checked={lowStockAlert}
                    onChange={setLowStockAlert}
                  />
                  {lowStockAlert && (
                    <div className="my-3 max-w-xs">
                      <Input
                        label="Batas Minimum Stok Default (Unit)"
                        type="number"
                        value={lowStockThreshold}
                        onChange={(e) => setLowStockThreshold(e.target.value)}
                      />
                    </div>
                  )}

                  <ToggleRow
                    title="Kirim Rekap Penutupan Harian via WhatsApp"
                    description="Kirim ringkasan omzet, kas laci, dan laba bersih otomatis setiap tutup toko."
                    checked={waDailySummary}
                    onChange={setWaDailySummary}
                  />
                  {waDailySummary && (
                    <div className="my-3 bg-[#F8FAFC] p-3.5 rounded-xl border border-[#E2E8F0] flex items-center gap-3">
                      <MessageSquare className="w-5 h-5 text-[#16A34A] shrink-0" />
                      <div className="flex-1">
                        <Input
                          label="Nomor WhatsApp Pemilik Warung"
                          value={waOwnerPhone}
                          onChange={(e) => setWaOwnerPhone(e.target.value)}
                        />
                      </div>
                    </div>
                  )}

                  <ToggleRow
                    title="Suara Notifikasi Pesanan Online Masuk"
                    description="Bunyikan alarm singkat saat ada pesanan baru dari App Pelanggan / WhatsApp."
                    checked={onlineOrderSound}
                    onChange={setOnlineOrderSound}
                  />
                  <ToggleRow
                    title="Pengingat Jatuh Tempo Kasbon"
                    description="Tandai otomatis piutang pelanggan yang mendekati batas jatuh tempo."
                    checked={kasbonReminder}
                    onChange={setKasbonReminder}
                  />
                </div>

                <div className="flex justify-end pt-3 border-t border-[#F1F5F9]">
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    leftIcon={<Save className="w-4 h-4" />}
                    onClick={() => handleSaveSection("Notifikasi & WhatsApp")}
                  >
                    Simpan Pengaturan Notifikasi
                  </Button>
                </div>
              </div>
            )}

            {/* ============================================================= */}
            {/* SECTION 6: DATA, SINKRONISASI & SISTEM                         */}
            {/* ============================================================= */}
            {activeSection === "system" && (
              <div className="space-y-6">
                <div className="bg-white rounded-xl border border-[#E2E8F0] p-5 sm:p-6 shadow-xs space-y-5">
                  <div className="flex items-center gap-3 pb-4 border-b border-[#E2E8F0]">
                    <div className="w-10 h-10 rounded-xl bg-[#EFF6FF] text-[#2563EB] flex items-center justify-center">
                      <Database className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="font-display text-lg font-bold text-[#0F172A]">
                        Sinkronisasi &amp; Backup Data
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Kelola sinkronisasi cloud, mode offline kasir, dan
                        ekspor cadangan data.
                      </p>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#0F172A] mb-2">
                      Interval Sinkronisasi Otomatis
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: "realtime", label: "Real-time (Instan)" },
                        { id: "5m", label: "Setiap 5 Menit" },
                        { id: "15m", label: "Setiap 15 Menit" },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setSyncInterval(opt.id as "realtime" | "5m" | "15m")
                          }
                          className={`py-2.5 px-3 rounded-xl border text-xs font-bold transition-all cursor-pointer ${
                            syncInterval === opt.id
                              ? "bg-[#EFF6FF] border-[#2563EB] text-[#1E3A8A]"
                              : "bg-white border-[#E2E8F0] text-[#64748B]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <ToggleRow
                    title="Antrean Mode Offline (Offline-First)"
                    description="Simpan transaksi sementara di perangkat saat internet terputus dan sinkronkan otomatis saat kembali online."
                    checked={offlineQueueEnabled}
                    onChange={setOfflineQueueEnabled}
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <p className="text-[11px] text-[#64748B]">
                        Total Produk Terdaftar
                      </p>
                      <p className="font-display text-lg font-extrabold text-[#0F172A] font-mono-tabular">
                        {products.length} Item
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <p className="text-[11px] text-[#64748B]">
                        Pelanggan &amp; Member
                      </p>
                      <p className="font-display text-lg font-extrabold text-[#0F172A] font-mono-tabular">
                        {customers.length} Data
                      </p>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0]">
                      <p className="text-[11px] text-[#64748B]">
                        Pesanan Online
                      </p>
                      <p className="font-display text-lg font-extrabold text-[#0F172A] font-mono-tabular">
                        {onlineOrders.length} Pesanan
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#F1F5F9]">
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      leftIcon={<RefreshCw className="w-4 h-4" />}
                      onClick={() =>
                        showToast(
                          "Sinkronisasi data selesai. Semua data mutakhir.",
                        )
                      }
                    >
                      Sinkronkan Sekarang
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      leftIcon={<Download className="w-4 h-4" />}
                      onClick={handleExportBackup}
                    >
                      Unduh Backup JSON
                    </Button>
                  </div>
                </div>

                {/* Danger Zone */}
                <div className="bg-white rounded-xl border border-[#FECACA] p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-xl bg-[#FEF2F2] text-[#DC2626] flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-display text-sm font-bold text-[#991B1B]">
                        Reset Data Simulasi Warung
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Kembalikan seluruh data produk, pelanggan, shift, dan
                        sesi login ke kondisi awal demo.
                      </p>
                    </div>
                  </div>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    leftIcon={<RotateCcw className="w-4 h-4" />}
                    onClick={() => setResetModalOpen(true)}
                  >
                    Reset Demo
                  </Button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>

      {/* Confirm Reset Modal */}
      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Konfirmasi Reset Data Simulasi"
        description="Tindakan ini akan mengembalikan semua perubahan lokal ke data awal dan mengarahkan Anda ke halaman Login."
      >
        <div className="flex items-center justify-end gap-2 pt-2">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setResetModalOpen(false)}
          >
            Batal
          </Button>
          <Button
            type="button"
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="w-4 h-4" />}
            onClick={() => {
              setResetModalOpen(false);
              resetAllDemoState();
            }}
          >
            Ya, Reset Semua Data
          </Button>
        </div>
      </Modal>
    </div>
  );
};

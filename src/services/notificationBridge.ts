export interface InstalledAppItem {
  packageName: string;
  appName: string;
}

export interface AllowedNotifApp {
  packageName: string;
  appName: string;
  walletId: string;
  walletName: string;
}

export interface NotificationAutoSettings {
  enabled: boolean;
  autoMergeTransfers: boolean;
  allowedApps: Record<string, AllowedNotifApp>;
}

export interface RawBankNotification {
  id: string;
  packageName: string;
  appName: string;
  walletId: string;
  walletName: string;
  title: string;
  text: string;
  postedAt: string; // ISO string
}

export interface OfflineNotificationQueueItem extends RawBankNotification {
  status: 'pending' | 'error';
  lastError?: string;
  attempts: number;
}

export interface NotificationDecisionLog {
  id: string;
  timestamp: string;
  appName: string;
  walletName: string;
  status: 'recorded' | 'merged_transfer' | 'ignored' | 'blocked_otp' | 'offline_queued';
  summary: string;
  amount?: number;
  txType?: 'income' | 'expense' | 'transfer';
  reason: string;
}

export interface AutoRecordedNotificationItem extends RawBankNotification {
  ai: {
    isTransaction: boolean;
    classification: 'income' | 'expense' | 'transfer' | 'ignore';
    confidence: 'high' | 'medium' | 'low';
    amount: number;
    title: string;
    counterparty: string;
    categoryId: string;
    reason: string;
  };
}

export interface BackgroundNotificationLog {
  appName: string;
  walletName: string;
  status: 'ignored' | 'blocked_otp';
  summary: string;
  reason: string;
}

export interface NotificationListenerStats {
  queueCount: number;
  blockedCount: number;
  serviceConnected: boolean;
  totalSeen: number;
  totalQueued: number;
  lastSeenAt: string;
  lastSeenApp: string;
  lastSeenStatus: string;
}

interface NativeNotificationPlugin {
  isEnabled?: () => Promise<{ enabled?: boolean; serviceConnected?: boolean }>;
  openSettings?: () => Promise<void>;
  getInstalledApps?: () => Promise<{ appsJson?: string }>;
  saveConfig?: (opts: {
    enabled: boolean;
    allowedAppsJson: string;
    webAppUrl?: string;
    secretPin?: string;
    categoriesJson?: string;
    autoMergeTransfers?: boolean;
  }) => Promise<{ ok?: boolean; serviceConnected?: boolean }>;
  scanActiveNotifications?: () => Promise<{
    ok?: boolean;
    hasAccess?: boolean;
    serviceConnected?: boolean;
    scannedCount?: number;
    queuedCount?: number;
  }>;
  reconnectListener?: () => Promise<{
    ok?: boolean;
    hasAccess?: boolean;
    serviceConnected?: boolean;
  }>;
  consumePendingNotifications?: () => Promise<{
    notificationsJson?: string;
    autoRecordedJson?: string;
    bgLogsJson?: string;
    blockedCount?: number;
  }>;
  getStats?: () => Promise<{
    queueCount?: number;
    blockedCount?: number;
    serviceConnected?: boolean;
    totalSeen?: number;
    totalQueued?: number;
    lastSeenAt?: string;
    lastSeenApp?: string;
    lastSeenStatus?: string;
  }>;
}

interface CapacitorNotifWindow {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      FinansialQuuNotification?: NativeNotificationPlugin;
    };
  };
}

export const NOTIF_SETTINGS_KEY = 'fq_notif_settings_v1';
export const NOTIF_OFFLINE_QUEUE_KEY = 'fq_notif_offline_queue_v1';
export const NOTIF_LOGS_KEY = 'fq_notif_decision_logs_v1';

export const PRESET_FINANCE_APPS: InstalledAppItem[] = [
  { packageName: 'id.co.bankbkemobile.digitalbank', appName: 'SeaBank' },
  { packageName: 'com.bca', appName: 'BCA mobile' },
  { packageName: 'com.bca.mybca.omni.android', appName: 'myBCA' },
  { packageName: 'id.co.bri.brimo', appName: 'BRImo' },
  { packageName: 'src.com.bni', appName: 'BNI Mobile / wondr' },
  { packageName: 'id.bmri.livin', appName: "Livin' Mandiri" },
  { packageName: 'co.id.bankbsi.superapp', appName: 'BSI / BYOND' },
  { packageName: 'com.jago.digitalBanking', appName: 'Bank Jago' },
  { packageName: 'com.bcadigital.blu', appName: 'blu by BCA Digital' },
  { packageName: 'com.btpn.dc', appName: 'Jenius' },
  { packageName: 'com.gojek.app', appName: 'GoPay / Gojek' },
  { packageName: 'com.gojek.gopay', appName: 'GoPay' },
  { packageName: 'id.dana', appName: 'DANA' },
  { packageName: 'ovo.id', appName: 'OVO' },
  { packageName: 'com.shopee.id', appName: 'ShopeePay / Shopee' },
  { packageName: 'com.telkom.mwallet', appName: 'LinkAja' },
  { packageName: 'id.flip', appName: 'Flip' },
  { packageName: 'com.neobank.id', appName: 'neobank / BNC' },
];

const FINANCE_HINT_RE =
  /bank|seabank|bca|bri|brimo|bni|wondr|mandiri|livin|bsi|byond|jago|jenius|blu|cimb|permata|danamon|ocbc|btn|gopay|gojek|dana|ovo|shopee|linkaja|flip|doku|neobank|superbank|allo|sakuku|isaku|astrapay|bibit|ajaib|pay|wallet|finance|kredit|kredivo|akulaku|spay/i;

export function isLikelyFinanceApp(app: InstalledAppItem): boolean {
  return FINANCE_HINT_RE.test(app.appName) || FINANCE_HINT_RE.test(app.packageName);
}

const OTP_SECURITY_RE =
  /\b(?:otp|kode\s+verifikasi|verification\s+code|kode\s+rahasia|kode\s+keamanan|mpin|cvv|password|passcode|kata\s+sandi|jangan\s+berikan|jangan\s+bagikan|do\s+not\s+share)\b/i;

export function maskSensitiveDigits(input: string): string {
  return input.replace(/\b\d{4,}(\d{4})\b/g, '****$1').trim();
}

export interface LocalPreFilterResult {
  allow: boolean;
  reason: string;
  isSecurityBlock: boolean;
  maskedTitle: string;
  maskedText: string;
}

/**
 * Local "satpam" pre-filter before anything is queued or sent to Gemini AI.
 * Intentionally keeps keywords like "cashback", "bonus", and "promo" so Gemini AI
 * decides whether money actually arrived or it was just a marketing notification.
 */
export function preFilterNotificationText(rawTitle: string, rawText: string): LocalPreFilterResult {
  const title = String(rawTitle || '').trim();
  const text = String(rawText || '').trim();
  const combined = [title, text].filter(Boolean).join(' ').trim();

  if (!combined) {
    return {
      allow: false,
      reason: 'Notifikasi kosong.',
      isSecurityBlock: false,
      maskedTitle: '',
      maskedText: '',
    };
  }

  if (OTP_SECURITY_RE.test(combined)) {
    return {
      allow: false,
      reason: 'Diblokir lokal: mengandung kata sensitif OTP/PIN/keamanan.',
      isSecurityBlock: true,
      maskedTitle: '',
      maskedText: '',
    };
  }

  if (!/\d/.test(combined)) {
    return {
      allow: false,
      reason: 'Diabaikan lokal: tidak mengandung nominal angka.',
      isSecurityBlock: false,
      maskedTitle: '',
      maskedText: '',
    };
  }

  return {
    allow: true,
    reason: 'Lolos filter keamanan lokal.',
    isSecurityBlock: false,
    maskedTitle: maskSensitiveDigits(title).slice(0, 200),
    maskedText: maskSensitiveDigits(text).slice(0, 600),
  };
}

function getNotificationPlugin(): NativeNotificationPlugin | null {
  if (typeof window === 'undefined') return null;
  const win = window as CapacitorNotifWindow;
  if (!win.Capacitor?.isNativePlatform?.()) return null;
  return win.Capacitor.Plugins?.FinansialQuuNotification || null;
}

export function isNativeNotificationSupported(): boolean {
  return Boolean(getNotificationPlugin());
}

export function loadNotificationSettings(): NotificationAutoSettings {
  try {
    const raw = localStorage.getItem(NOTIF_SETTINGS_KEY);
    if (!raw) {
      return { enabled: false, autoMergeTransfers: true, allowedApps: {} };
    }
    const parsed = JSON.parse(raw) as Partial<NotificationAutoSettings>;
    return {
      enabled: Boolean(parsed.enabled),
      autoMergeTransfers: parsed.autoMergeTransfers !== false,
      allowedApps:
        parsed.allowedApps && typeof parsed.allowedApps === 'object' ? parsed.allowedApps : {},
    };
  } catch {
    return { enabled: false, autoMergeTransfers: true, allowedApps: {} };
  }
}

export function saveNotificationSettings(settings: NotificationAutoSettings): void {
  try {
    localStorage.setItem(NOTIF_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Abaikan jika storage penuh
  }
}

export interface NativeNotificationSyncContext {
  webAppUrl?: string;
  secretPin?: string;
  categories?: Array<{ id: string; name: string; type: string }>;
}

export async function syncNotificationConfigToNative(
  settings: NotificationAutoSettings,
  context?: NativeNotificationSyncContext
): Promise<void> {
  const plugin = getNotificationPlugin();
  if (!plugin?.saveConfig) return;
  try {
    await plugin.saveConfig({
      enabled: Boolean(settings.enabled),
      allowedAppsJson: JSON.stringify(settings.allowedApps || {}),
      ...(context?.webAppUrl !== undefined ? { webAppUrl: context.webAppUrl } : {}),
      ...(context?.secretPin !== undefined ? { secretPin: context.secretPin } : {}),
      ...(context?.categories ? { categoriesJson: JSON.stringify(context.categories) } : {}),
      autoMergeTransfers: settings.autoMergeTransfers !== false,
    });
  } catch {
    // Abaikan pada versi APK lama
  }
}

export async function checkNotificationListenerPermission(): Promise<boolean> {
  const plugin = getNotificationPlugin();
  if (!plugin?.isEnabled) return false;
  try {
    const res = await plugin.isEnabled();
    return Boolean(res?.enabled);
  } catch {
    return false;
  }
}

export async function openNotificationListenerSettings(): Promise<boolean> {
  const plugin = getNotificationPlugin();
  if (!plugin?.openSettings) return false;
  try {
    await plugin.openSettings();
    return true;
  } catch {
    return false;
  }
}

export async function scanActiveNativeNotifications(): Promise<{
  ok: boolean;
  hasAccess: boolean;
  serviceConnected: boolean;
  scannedCount: number;
  queuedCount: number;
}> {
  const plugin = getNotificationPlugin();
  if (!plugin?.scanActiveNotifications) {
    return {
      ok: false,
      hasAccess: false,
      serviceConnected: false,
      scannedCount: 0,
      queuedCount: 0,
    };
  }
  try {
    const res = await plugin.scanActiveNotifications();
    return {
      ok: Boolean(res?.ok),
      hasAccess: Boolean(res?.hasAccess),
      serviceConnected: Boolean(res?.serviceConnected),
      scannedCount: Number(res?.scannedCount || 0) || 0,
      queuedCount: Number(res?.queuedCount || 0) || 0,
    };
  } catch {
    return {
      ok: false,
      hasAccess: false,
      serviceConnected: false,
      scannedCount: 0,
      queuedCount: 0,
    };
  }
}

export async function reconnectNotificationListener(): Promise<{
  ok: boolean;
  hasAccess: boolean;
  serviceConnected: boolean;
}> {
  const plugin = getNotificationPlugin();
  if (!plugin?.reconnectListener) {
    const hasAccess = await checkNotificationListenerPermission();
    const stats = await getNotificationListenerStats();
    return {
      ok: Boolean(stats?.serviceConnected),
      hasAccess,
      serviceConnected: Boolean(stats?.serviceConnected),
    };
  }
  try {
    const res = await plugin.reconnectListener();
    return {
      ok: Boolean(res?.ok),
      hasAccess: Boolean(res?.hasAccess),
      serviceConnected: Boolean(res?.serviceConnected),
    };
  } catch {
    return { ok: false, hasAccess: false, serviceConnected: false };
  }
}

export async function getNotificationListenerStats(): Promise<NotificationListenerStats | null> {
  const plugin = getNotificationPlugin();
  if (!plugin?.getStats) return null;
  try {
    const res = await plugin.getStats();
    return {
      queueCount: Number(res?.queueCount || 0) || 0,
      blockedCount: Number(res?.blockedCount || 0) || 0,
      serviceConnected: Boolean(res?.serviceConnected),
      totalSeen: Number(res?.totalSeen || 0) || 0,
      totalQueued: Number(res?.totalQueued || 0) || 0,
      lastSeenAt: String(res?.lastSeenAt || ''),
      lastSeenApp: String(res?.lastSeenApp || ''),
      lastSeenStatus: String(res?.lastSeenStatus || ''),
    };
  } catch {
    return null;
  }
}

export async function loadInstalledAppsList(): Promise<{
  apps: InstalledAppItem[];
  source: 'native' | 'preset';
}> {
  const plugin = getNotificationPlugin();
  if (plugin?.getInstalledApps) {
    try {
      const res = await plugin.getInstalledApps();
      const raw = (res?.appsJson || '').trim();
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const apps: InstalledAppItem[] = parsed
            .filter(
              (item): item is InstalledAppItem =>
                Boolean(item) &&
                typeof item.packageName === 'string' &&
                item.packageName.trim().length > 0 &&
                typeof item.appName === 'string' &&
                item.appName.trim().length > 0
            )
            .map((item) => ({
              packageName: item.packageName.trim(),
              appName: item.appName.trim(),
            }))
            .sort((a, b) => {
              const aFin = isLikelyFinanceApp(a) ? 0 : 1;
              const bFin = isLikelyFinanceApp(b) ? 0 : 1;
              if (aFin !== bFin) return aFin - bFin;
              return a.appName.localeCompare(b.appName, 'id');
            });
          return { apps, source: 'native' };
        }
      }
    } catch {
      // Jatuh ke preset jika gagal membaca daftar aplikasi
    }
  }
  return { apps: PRESET_FINANCE_APPS, source: 'preset' };
}

export async function consumeNativePendingNotifications(): Promise<{
  notifications: RawBankNotification[];
  autoRecorded: AutoRecordedNotificationItem[];
  bgLogs: BackgroundNotificationLog[];
  blockedCount: number;
}> {
  const plugin = getNotificationPlugin();
  if (!plugin?.consumePendingNotifications) {
    return { notifications: [], autoRecorded: [], bgLogs: [], blockedCount: 0 };
  }
  try {
    const res = await plugin.consumePendingNotifications();
    const raw = (res?.notificationsJson || '').trim();
    const rawAuto = (res?.autoRecordedJson || '').trim();
    const rawLogs = (res?.bgLogsJson || '').trim();
    const blockedCount = Number(res?.blockedCount || 0) || 0;

    let notifications: RawBankNotification[] = [];
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        notifications = parsed
          .filter((item) => Boolean(item) && (typeof item.text === 'string' || typeof item.title === 'string'))
          .map((item) => ({
            id: String(item.id || `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
            packageName: String(item.packageName || ''),
            appName: String(item.appName || item.packageName || 'Aplikasi Bank'),
            walletId: String(item.walletId || ''),
            walletName: String(item.walletName || ''),
            title: String(item.title || '').trim(),
            text: String(item.text || '').trim(),
            postedAt: String(item.postedAt || new Date().toISOString()),
          }));
      }
    }

    let autoRecorded: AutoRecordedNotificationItem[] = [];
    if (rawAuto) {
      const parsedAuto = JSON.parse(rawAuto);
      if (Array.isArray(parsedAuto)) {
        autoRecorded = parsedAuto
          .filter((item) => Boolean(item) && item.ai && Number(item.ai.amount || 0) > 0)
          .map((item) => {
            const cls = String(item.ai.classification || 'expense').toLowerCase();
            const classification: 'income' | 'expense' | 'transfer' | 'ignore' =
              cls === 'income' || cls === 'transfer' || cls === 'expense' ? cls : 'ignore';
            const conf = String(item.ai.confidence || 'medium').toLowerCase();
            const confidence: 'high' | 'medium' | 'low' =
              conf === 'high' || conf === 'low' ? conf : 'medium';
            return {
              id: String(item.id || `ntf_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`),
              packageName: String(item.packageName || ''),
              appName: String(item.appName || item.packageName || 'Aplikasi Bank'),
              walletId: String(item.walletId || ''),
              walletName: String(item.walletName || ''),
              title: String(item.title || '').trim(),
              text: String(item.text || '').trim(),
              postedAt: String(item.postedAt || new Date().toISOString()),
              ai: {
                isTransaction: Boolean(item.ai.isTransaction) && classification !== 'ignore',
                classification,
                confidence,
                amount: Math.round(Number(item.ai.amount || 0)),
                title: String(item.ai.title || '').trim(),
                counterparty: String(item.ai.counterparty || '').trim(),
                categoryId: String(item.ai.categoryId || '').trim(),
                reason: String(item.ai.reason || 'Dicatat otomatis di latar belakang.'),
              },
            };
          });
      }
    }

    let bgLogs: BackgroundNotificationLog[] = [];
    if (rawLogs) {
      const parsedLogs = JSON.parse(rawLogs);
      if (Array.isArray(parsedLogs)) {
        bgLogs = parsedLogs
          .filter((l) => Boolean(l) && typeof l.summary === 'string')
          .map((l) => ({
            appName: String(l.appName || 'Aplikasi Bank'),
            walletName: String(l.walletName || ''),
            status: l.status === 'blocked_otp' ? 'blocked_otp' : 'ignored',
            summary: String(l.summary || ''),
            reason: String(l.reason || 'Diabaikan Gemini AI.'),
          }));
      }
    }

    return { notifications, autoRecorded, bgLogs, blockedCount };
  } catch {
    return { notifications: [], autoRecorded: [], bgLogs: [], blockedCount: 0 };
  }
}

export function loadOfflineNotificationQueue(): OfflineNotificationQueueItem[] {
  try {
    const raw = localStorage.getItem(NOTIF_OFFLINE_QUEUE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveOfflineNotificationQueue(items: OfflineNotificationQueueItem[]): void {
  try {
    localStorage.setItem(NOTIF_OFFLINE_QUEUE_KEY, JSON.stringify(items.slice(0, 120)));
  } catch {
    // Abaikan jika storage penuh
  }
}

export function loadNotificationDecisionLogs(): NotificationDecisionLog[] {
  try {
    const raw = localStorage.getItem(NOTIF_LOGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendNotificationDecisionLog(
  entry: Omit<NotificationDecisionLog, 'id' | 'timestamp'>
): NotificationDecisionLog[] {
  const prev = loadNotificationDecisionLogs();
  const next: NotificationDecisionLog[] = [
    {
      ...entry,
      id: `nl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
    },
    ...prev,
  ].slice(0, 35);
  try {
    localStorage.setItem(NOTIF_LOGS_KEY, JSON.stringify(next));
  } catch {
    // Abaikan jika storage penuh
  }
  return next;
}

export function clearNotificationDecisionLogs(): void {
  try {
    localStorage.removeItem(NOTIF_LOGS_KEY);
  } catch {
    // Abaikan
  }
}

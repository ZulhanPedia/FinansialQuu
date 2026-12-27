export interface WidgetRecentItem {
  title: string;
  subtitle: string;
  amountText: string;
  kind: 'income' | 'expense' | 'transfer' | 'pending';
}

export interface WidgetWalletItem {
  id: string;
  name: string;
}

export interface WidgetSnapshotPayload {
  totalBalanceText: string;
  totalBalanceAmount?: number;
  hideBalances: boolean;
  recent: WidgetRecentItem[];
  wallets?: WidgetWalletItem[];
}

export interface WidgetEntryOverrides {
  kind?: 'debt' | 'debt_payment' | 'savings';
  debtKind?: 'debt' | 'receivable';
  personName?: string;
  walletId?: string;
  updateWallet?: boolean;
  date?: string; // YYYY-MM-DD
  goalName?: string;
  savingsAction?: 'deposit' | 'withdraw';
}

export interface PendingWidgetEntry {
  id: string;
  text: string;
  createdAt: string;
  overrides?: WidgetEntryOverrides;
}

interface NativeWidgetPlugin {
  syncSnapshot?: (opts: { payloadJson: string }) => Promise<{ ok?: boolean }>;
  consumePendingEntries?: () => Promise<{ entriesJson?: string }>;
  consumePendingMenu?: () => Promise<{ menu?: string }>;
}

interface CapacitorBridgeWindow {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      FinansialQuuWidget?: NativeWidgetPlugin;
    };
  };
}

function getWidgetPlugin(): NativeWidgetPlugin | null {
  if (typeof window === 'undefined') return null;
  const win = window as CapacitorBridgeWindow;
  if (!win.Capacitor?.isNativePlatform?.()) return null;
  return win.Capacitor.Plugins?.FinansialQuuWidget || null;
}

export async function syncWidgetSnapshot(payload: WidgetSnapshotPayload): Promise<void> {
  const plugin = getWidgetPlugin();
  if (!plugin?.syncSnapshot) return;
  try {
    await plugin.syncSnapshot({ payloadJson: JSON.stringify(payload) });
  } catch {
    // Abaikan jika plugin belum tersedia pada versi APK lama
  }
}

function sanitizeOverrides(raw: unknown): WidgetEntryOverrides | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  const out: WidgetEntryOverrides = {};

  if (obj.kind === 'debt' || obj.kind === 'debt_payment' || obj.kind === 'savings') {
    out.kind = obj.kind;
  }
  if (obj.debtKind === 'debt' || obj.debtKind === 'receivable') {
    out.debtKind = obj.debtKind;
  }
  if (typeof obj.personName === 'string' && obj.personName.trim()) {
    out.personName = obj.personName.trim();
  }
  if (typeof obj.walletId === 'string' && obj.walletId.trim()) {
    out.walletId = obj.walletId.trim();
  }
  if (typeof obj.updateWallet === 'boolean') {
    out.updateWallet = obj.updateWallet;
  }
  if (typeof obj.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.date.trim())) {
    out.date = obj.date.trim();
  }
  if (typeof obj.goalName === 'string' && obj.goalName.trim()) {
    out.goalName = obj.goalName.trim();
  }
  if (obj.savingsAction === 'deposit' || obj.savingsAction === 'withdraw') {
    out.savingsAction = obj.savingsAction;
  }

  return Object.keys(out).length > 0 ? out : undefined;
}

export async function consumePendingWidgetEntries(): Promise<PendingWidgetEntry[]> {
  const plugin = getWidgetPlugin();
  if (!plugin?.consumePendingEntries) return [];
  try {
    const res = await plugin.consumePendingEntries();
    const raw = (res?.entriesJson || '').trim();
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (item): item is PendingWidgetEntry =>
          Boolean(item) && typeof item.text === 'string' && item.text.trim().length > 0
      )
      .map((item) => ({
        id: String(item.id || `${Date.now()}`),
        text: item.text.trim(),
        createdAt: String(item.createdAt || new Date().toISOString()),
        overrides: sanitizeOverrides(item.overrides),
      }));
  } catch {
    return [];
  }
}

export async function consumePendingWidgetMenu(): Promise<'dashboard' | 'transactions' | null> {
  const plugin = getWidgetPlugin();
  if (!plugin?.consumePendingMenu) return null;
  try {
    const res = await plugin.consumePendingMenu();
    const menu = (res?.menu || '').trim();
    if (menu === 'transactions' || menu === 'dashboard') {
      return menu;
    }
    return null;
  } catch {
    return null;
  }
}

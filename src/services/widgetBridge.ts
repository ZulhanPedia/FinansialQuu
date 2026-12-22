export interface WidgetRecentItem {
  title: string;
  subtitle: string;
  amountText: string;
  kind: 'income' | 'expense' | 'transfer' | 'pending';
}

export interface WidgetSnapshotPayload {
  totalBalanceText: string;
  hideBalances: boolean;
  recent: WidgetRecentItem[];
}

export interface PendingWidgetEntry {
  id: string;
  text: string;
  createdAt: string;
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

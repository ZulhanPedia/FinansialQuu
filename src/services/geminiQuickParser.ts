import { Category, CategoryIconName, TransactionType, Wallet } from '../types/finance';
import { ParsedQuickCommand, parseQuickCommand } from './quickCommandParser';

export interface GeminiQuickParseResponse {
  ok: boolean;
  source: 'gemini' | 'local';
  parsed: ParsedQuickCommand;
  error?: string;
}

const VALID_ICONS: CategoryIconName[] = [
  'utensils',
  'coffee',
  'car',
  'shopping-bag',
  'receipt',
  'home',
  'heart-pulse',
  'gamepad',
  'graduation-cap',
  'briefcase',
  'gift',
  'trending-up',
  'coins',
  'wrench',
];

function isNativeCapacitorRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return window.location.protocol === 'capacitor:' || window.location.protocol === 'file:';
}

export async function parseQuickCommandWithGemini(
  rawInput: string,
  wallets: Wallet[],
  categories: Category[],
  forcedType?: TransactionType
): Promise<GeminiQuickParseResponse> {
  const localFallback = parseQuickCommand(rawInput, wallets, categories, forcedType);
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return { ok: false, source: 'local', parsed: localFallback, error: 'Masukkan teks transaksi terlebih dahulu.' };
  }

  try {
    const res = await fetch('/api/gemini/parse-quick-command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: trimmed,
        forcedType: forcedType === 'income' || forcedType === 'expense' ? forcedType : undefined,
        wallets: wallets.map((w) => ({ id: w.id, name: w.name, type: w.type })),
        categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      if (isNativeCapacitorRuntime()) {
        return {
          ok: true,
          source: 'local',
          parsed: localFallback,
        };
      }
      return {
        ok: false,
        source: 'local',
        parsed: localFallback,
        error: 'Layanan AI server tidak tersedia pada mode statis.',
      };
    }

    const payload = (await res.json()) as {
      ok?: boolean;
      error?: string;
      data?: {
        kind?: 'transaction' | 'initial_balance';
        type?: 'expense' | 'income';
        amount?: number;
        title?: string;
        note?: string;
        paymentMethod?: string;
        matchedWalletId?: string;
        suggestedWalletName?: string;
        suggestedWalletType?: Wallet['type'];
        matchedCategoryId?: string;
        suggestedCategoryName?: string;
        suggestedCategoryIcon?: string;
      };
    };

    if (!res.ok || !payload.ok || !payload.data) {
      return {
        ok: false,
        source: 'local',
        parsed: localFallback,
        error: payload.error || `Gagal menganalisa perintah (HTTP ${res.status}).`,
      };
    }

    const d = payload.data;
    const txType: 'expense' | 'income' =
      forcedType === 'income' || forcedType === 'expense'
        ? forcedType
        : d.type === 'income'
          ? 'income'
          : 'expense';

    const amount = Number.isFinite(Number(d.amount)) && Number(d.amount) > 0
      ? Math.round(Number(d.amount))
      : localFallback.amount;

    const walletExists = d.matchedWalletId
      ? wallets.find((w) => w.id === d.matchedWalletId)
      : undefined;

    const categoryExists = d.matchedCategoryId
      ? categories.find((c) => c.id === d.matchedCategoryId && c.type === txType)
      : undefined;

    const safeIcon: CategoryIconName = VALID_ICONS.includes(d.suggestedCategoryIcon as CategoryIconName)
      ? (d.suggestedCategoryIcon as CategoryIconName)
      : localFallback.suggestedCategory.icon;

    const suggestedWallet =
      !walletExists && d.suggestedWalletName?.trim()
        ? {
            name: d.suggestedWalletName.trim(),
            type: d.suggestedWalletType || 'ewallet',
            color: '#2563EB',
          }
        : localFallback.suggestedWallet;

    const title = (d.title || '').trim() || localFallback.title;

    const merged: ParsedQuickCommand = {
      kind: d.kind === 'initial_balance' ? 'initial_balance' : 'transaction',
      valid: amount > 0 && Boolean(title),
      type: txType,
      amount,
      title,
      note: (d.note ?? '').trim(),
      paymentMethod: (d.paymentMethod ?? '').trim() || localFallback.paymentMethod,
      matchedWalletId: walletExists?.id || (suggestedWallet ? '' : localFallback.matchedWalletId),
      suggestedWallet,
      matchedCategoryId: categoryExists?.id || localFallback.matchedCategoryId,
      suggestedCategory: {
        name: (d.suggestedCategoryName || '').trim() || localFallback.suggestedCategory.name,
        icon: safeIcon,
        color: txType === 'income' ? '#16A34A' : '#2563EB',
      },
    };

    return {
      ok: true,
      source: 'gemini',
      parsed: merged,
    };
  } catch (err) {
    if (isNativeCapacitorRuntime()) {
      return {
        ok: true,
        source: 'local',
        parsed: localFallback,
      };
    }
    return {
      ok: false,
      source: 'local',
      parsed: localFallback,
      error: err instanceof Error ? err.message : 'Gagal menghubungi layanan AI.',
    };
  }
}

import { Category, CategoryIconName, SyncConfig, TransactionType, Wallet } from '../types/finance';
import {
  inferWalletMeta,
  ParsedQuickCommand,
  parseQuickCommand,
  QuickCommandKind,
} from './quickCommandParser';
import { resolveEffectiveEndpoint } from './syncService';

export interface GeminiQuickParseResponse {
  ok: boolean;
  source: 'gemini' | 'local';
  modelUsed?: string;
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

const VALID_KINDS: QuickCommandKind[] = [
  'transaction',
  'initial_balance',
  'debt',
  'debt_payment',
  'savings',
  'wishlist',
  'recurring',
  'budget',
];

interface RawGeminiParseData {
  kind?: QuickCommandKind;
  type?: 'expense' | 'income' | 'transfer';
  amount?: number;
  title?: string;
  note?: string;
  paymentMethod?: string;
  matchedWalletId?: string;
  suggestedWalletName?: string;
  suggestedWalletType?: Wallet['type'];
  toWalletId?: string;
  suggestedToWalletName?: string;
  suggestedToWalletType?: Wallet['type'];
  matchedCategoryId?: string;
  suggestedCategoryName?: string;
  suggestedCategoryIcon?: string;
  debtKind?: 'debt' | 'receivable';
  personName?: string;
  goalName?: string;
  savingsAction?: 'deposit' | 'withdraw';
  recurringType?: 'expense' | 'income';
  dueDay?: number;
  frequency?: 'monthly' | 'weekly' | 'yearly';
  wishlistPriority?: 'high' | 'medium' | 'low';
}

function isNativeCapacitorRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return window.location.protocol === 'capacitor:' || window.location.protocol === 'file:';
}

function normalizeGeminiPayload(
  d: RawGeminiParseData,
  localFallback: ParsedQuickCommand,
  wallets: Wallet[],
  categories: Category[],
  forcedType?: TransactionType
): ParsedQuickCommand {
  const txType: TransactionType = forcedType
    ? forcedType
    : d.type === 'transfer'
      ? 'transfer'
      : d.type === 'income'
        ? 'income'
        : d.type === 'expense'
          ? 'expense'
          : localFallback.type;

  const amount =
    Number.isFinite(Number(d.amount)) && Number(d.amount) > 0
      ? Math.round(Number(d.amount))
      : localFallback.amount;

  const walletExists = d.matchedWalletId
    ? wallets.find((w) => w.id === d.matchedWalletId)
    : undefined;

  const toWalletExists = d.toWalletId
    ? wallets.find((w) => w.id === d.toWalletId)
    : undefined;

  const categoryExists =
    txType === 'transfer'
      ? undefined
      : d.matchedCategoryId
        ? categories.find((c) => c.id === d.matchedCategoryId && c.type === txType)
        : undefined;

  const safeIcon: CategoryIconName = VALID_ICONS.includes(
    d.suggestedCategoryIcon as CategoryIconName
  )
    ? (d.suggestedCategoryIcon as CategoryIconName)
    : localFallback.suggestedCategory.icon;

  const suggestedWallet =
    !walletExists && d.suggestedWalletName?.trim()
      ? (() => {
          const inferred = inferWalletMeta(d.suggestedWalletName.trim(), d.suggestedWalletType);
          return {
            name: d.suggestedWalletName.trim(),
            type: inferred.type,
            color: inferred.color,
          };
        })()
      : localFallback.suggestedWallet;

  const suggestedToWallet =
    txType === 'transfer'
      ? !toWalletExists && d.suggestedToWalletName?.trim()
        ? (() => {
            const inferred = inferWalletMeta(
              d.suggestedToWalletName.trim(),
              d.suggestedToWalletType
            );
            return {
              name: d.suggestedToWalletName.trim(),
              type: inferred.type,
              color: inferred.color,
            };
          })()
        : localFallback.suggestedToWallet
      : undefined;

  const resolvedFromId = walletExists?.id || (suggestedWallet ? '' : localFallback.matchedWalletId);
  const resolvedToId =
    txType === 'transfer'
      ? toWalletExists?.id || (suggestedToWallet ? '' : localFallback.toWalletId || '')
      : undefined;

  const resolvedKind: QuickCommandKind = VALID_KINDS.includes(d.kind as QuickCommandKind)
    ? (d.kind as QuickCommandKind)
    : localFallback.kind;

  const title = (d.title || '').trim() || localFallback.title;
  const resolvedDebtKind: 'debt' | 'receivable' | undefined =
    resolvedKind === 'debt' || resolvedKind === 'debt_payment'
      ? d.debtKind === 'receivable'
        ? 'receivable'
        : d.debtKind === 'debt'
          ? 'debt'
          : localFallback.debtKind || 'debt'
      : undefined;

  const resolvedRecurringType: 'expense' | 'income' | undefined =
    resolvedKind === 'recurring'
      ? d.recurringType === 'income'
        ? 'income'
        : d.recurringType === 'expense'
          ? 'expense'
          : localFallback.recurringType || (txType === 'income' ? 'income' : 'expense')
      : undefined;

  const resolvedSavingsAction: 'deposit' | 'withdraw' | undefined =
    resolvedKind === 'savings'
      ? d.savingsAction === 'withdraw'
        ? 'withdraw'
        : d.savingsAction === 'deposit'
          ? 'deposit'
          : localFallback.savingsAction || 'deposit'
      : undefined;

  const dueDayNum = Number(d.dueDay);
  const dueDay =
    Number.isFinite(dueDayNum) && dueDayNum >= 1 && dueDayNum <= 31
      ? Math.min(28, Math.round(dueDayNum))
      : localFallback.dueDay;

  return {
    kind: resolvedKind,
    valid: amount > 0 && (resolvedKind !== 'transaction' || txType === 'transfer' || Boolean(title)),
    type:
      resolvedKind === 'debt'
        ? resolvedDebtKind === 'receivable'
          ? 'expense'
          : 'income'
        : resolvedKind === 'debt_payment'
          ? resolvedDebtKind === 'receivable'
            ? 'income'
            : 'expense'
          : resolvedKind === 'savings'
            ? 'transfer'
            : resolvedKind === 'recurring'
              ? resolvedRecurringType || 'expense'
              : txType,
    amount,
    title: title || (txType === 'transfer' ? 'Pindah Saldo' : ''),
    note: (d.note ?? '').trim() || localFallback.note,
    paymentMethod: (d.paymentMethod ?? '').trim() || localFallback.paymentMethod,
    matchedWalletId: resolvedFromId,
    suggestedWallet,
    toWalletId: resolvedToId,
    suggestedToWallet,
    matchedCategoryId:
      txType === 'transfer' || resolvedKind === 'savings'
        ? 'transfer'
        : categoryExists?.id || localFallback.matchedCategoryId,
    suggestedCategory:
      txType === 'transfer' || resolvedKind === 'savings'
        ? { name: resolvedKind === 'savings' ? 'Tabungan' : 'Pindah Saldo', icon: 'coins', color: resolvedKind === 'savings' ? '#16A34A' : '#2563EB' }
        : {
            name: (d.suggestedCategoryName || '').trim() || localFallback.suggestedCategory.name,
            icon: safeIcon,
            color: txType === 'income' ? '#16A34A' : '#2563EB',
          },
    debtKind: resolvedDebtKind,
    personName:
      resolvedKind === 'debt' || resolvedKind === 'debt_payment'
        ? (d.personName || '').trim() || localFallback.personName || ''
        : undefined,
    updateWallet:
      resolvedKind === 'debt' || resolvedKind === 'debt_payment'
        ? Boolean(localFallback.updateWallet)
        : undefined,
    entryDate: localFallback.entryDate,
    goalName:
      resolvedKind === 'savings'
        ? (d.goalName || '').trim() || localFallback.goalName || title
        : undefined,
    savingsAction: resolvedSavingsAction,
    recurringType: resolvedRecurringType,
    dueDay,
    frequency:
      resolvedKind === 'recurring'
        ? d.frequency === 'weekly' || d.frequency === 'yearly' || d.frequency === 'monthly'
          ? d.frequency
          : localFallback.frequency || 'monthly'
        : undefined,
    wishlistPriority:
      resolvedKind === 'wishlist'
        ? d.wishlistPriority === 'high' || d.wishlistPriority === 'low' || d.wishlistPriority === 'medium'
          ? d.wishlistPriority
          : localFallback.wishlistPriority || 'medium'
        : undefined,
  };
}

async function callAppsScriptQuickParseOnce(
  webAppUrl: string,
  secretPin: string,
  trimmed: string,
  wallets: Wallet[],
  categories: Category[],
  forcedType: TransactionType | undefined,
  localFallback: ParsedQuickCommand,
  models: string[]
): Promise<{ result: GeminiQuickParseResponse | null; retryable: boolean }> {
  try {
    const res = await fetch(webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'gemini_parse',
        pin: secretPin,
        text: trimmed,
        forcedType: forcedType || undefined,
        wallets: wallets.map((w) => ({ id: w.id, name: w.name, type: w.type })),
        categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
        models,
      }),
    });

    const payload = (await res.json()) as {
      ok?: boolean;
      noKey?: boolean;
      modelUsed?: string;
      data?: RawGeminiParseData;
      error?: string;
    };

    if (payload.ok && payload.data) {
      return {
        retryable: false,
        result: {
          ok: true,
          source: 'gemini',
          modelUsed: payload.modelUsed,
          parsed: normalizeGeminiPayload(payload.data, localFallback, wallets, categories, forcedType),
        },
      };
    }

    if (payload.noKey) {
      return { retryable: false, result: null };
    }

    const errMsg = payload.error || 'Gagal menganalisa perintah melalui Apps Script.';
    const retryable = /\b(503|500|502|504|429)\b|high demand|unavailable|overloaded|temporarily|try again/i.test(
      errMsg
    );
    return {
      retryable,
      result: {
        ok: false,
        source: 'local',
        parsed: localFallback,
        error: errMsg,
      },
    };
  } catch {
    return { retryable: false, result: null };
  }
}

async function tryAppsScriptGeminiBridge(
  trimmed: string,
  wallets: Wallet[],
  categories: Category[],
  forcedType: TransactionType | undefined,
  syncConfig: SyncConfig | undefined,
  localFallback: ParsedQuickCommand
): Promise<GeminiQuickParseResponse | null> {
  const endpoint = resolveEffectiveEndpoint(syncConfig);
  if (!endpoint.isConfigured) {
    return null;
  }

  const first = await callAppsScriptQuickParseOnce(
    endpoint.webAppUrl,
    endpoint.secretPin,
    trimmed,
    wallets,
    categories,
    forcedType,
    localFallback,
    ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-2.5-flash-lite', 'gemini-2.5-flash']
  );
  if (first.result?.ok || !first.retryable) {
    return first.result;
  }

  await new Promise((resolve) => setTimeout(resolve, 1200));
  const second = await callAppsScriptQuickParseOnce(
    endpoint.webAppUrl,
    endpoint.secretPin,
    trimmed,
    wallets,
    categories,
    forcedType,
    localFallback,
    ['gemini-4-hydrogen', 'gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-3.5-flash-lite']
  );
  return second.result;
}

export async function parseQuickCommandWithGemini(
  rawInput: string,
  wallets: Wallet[],
  categories: Category[],
  forcedType?: TransactionType,
  syncConfig?: SyncConfig
): Promise<GeminiQuickParseResponse> {
  const localFallback = parseQuickCommand(rawInput, wallets, categories, forcedType);
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      ok: false,
      source: 'local',
      parsed: localFallback,
      error: 'Masukkan teks transaksi terlebih dahulu.',
    };
  }

  try {
    const res = await fetch('/api/gemini/parse-quick-command', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text: trimmed,
        forcedType: forcedType || undefined,
        wallets: wallets.map((w) => ({ id: w.id, name: w.name, type: w.type })),
        categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const bridgeRes = await tryAppsScriptGeminiBridge(
        trimmed,
        wallets,
        categories,
        forcedType,
        syncConfig,
        localFallback
      );
      if (bridgeRes) return bridgeRes;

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
      modelUsed?: string;
      error?: string;
      data?: RawGeminiParseData;
    };

    if (!res.ok || !payload.ok || !payload.data) {
      return {
        ok: false,
        source: 'local',
        parsed: localFallback,
        error: payload.error || `Gagal menganalisa perintah (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      source: 'gemini',
      modelUsed: payload.modelUsed,
      parsed: normalizeGeminiPayload(payload.data, localFallback, wallets, categories, forcedType),
    };
  } catch (err) {
    const bridgeRes = await tryAppsScriptGeminiBridge(
      trimmed,
      wallets,
      categories,
      forcedType,
      syncConfig,
      localFallback
    );
    if (bridgeRes) return bridgeRes;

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

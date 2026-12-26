import { Category, FinanceState, SyncConfig, Transaction, Wallet } from '../types/finance';
import { formatIDR, generateId, toHHMM, toISODate } from '../utils/format';
import {
  preFilterNotificationText,
  RawBankNotification,
} from './notificationBridge';
import { resolveEffectiveEndpoint } from './syncService';

export interface NotificationAiClassification {
  isTransaction: boolean;
  classification: 'income' | 'expense' | 'transfer' | 'ignore';
  confidence: 'high' | 'medium' | 'low';
  amount: number;
  title: string;
  counterparty: string;
  categoryId: string;
  reason: string;
}

export interface AnalyzeNotificationResult {
  ok: boolean;
  shouldQueueOffline: boolean;
  source: 'gemini' | 'local-security' | 'offline';
  modelUsed?: string;
  data?: NotificationAiClassification;
  error?: string;
}

function normalizeAiClassification(
  raw: Record<string, unknown> | undefined,
  categories: Category[]
): NotificationAiClassification {
  const classificationRaw = String(raw?.classification || 'ignore').toLowerCase();
  const classification: 'income' | 'expense' | 'transfer' | 'ignore' =
    classificationRaw === 'income' ||
    classificationRaw === 'expense' ||
    classificationRaw === 'transfer'
      ? classificationRaw
      : 'ignore';

  const amountNum = Number(raw?.amount || 0);
  const amount = Number.isFinite(amountNum) && amountNum > 0 ? Math.round(amountNum) : 0;
  const isTx = Boolean(raw?.isTransaction) && classification !== 'ignore' && amount > 0;

  const confRaw = String(raw?.confidence || 'medium').toLowerCase();
  const confidence: 'high' | 'medium' | 'low' =
    confRaw === 'high' || confRaw === 'low' ? confRaw : 'medium';

  const rawCatId = String(raw?.categoryId || '').trim();
  const matchedCat =
    classification === 'income' || classification === 'expense'
      ? categories.find((c) => c.id === rawCatId && c.type === classification)
      : undefined;

  return {
    isTransaction: isTx,
    classification: isTx ? classification : 'ignore',
    confidence,
    amount: isTx ? amount : 0,
    title: String(raw?.title || '').trim(),
    counterparty: String(raw?.counterparty || '').trim(),
    categoryId: matchedCat?.id || '',
    reason: String(raw?.reason || '').trim() || (isTx ? 'Terdeteksi transaksi berhasil.' : 'Bukan transaksi nyata.'),
  };
}

function isOnline(): boolean {
  if (typeof navigator === 'undefined') return true;
  return navigator.onLine !== false;
}

async function tryAppsScriptNotificationParse(
  appName: string,
  title: string,
  text: string,
  walletName: string,
  categories: Category[],
  syncConfig?: SyncConfig
): Promise<AnalyzeNotificationResult | null> {
  const endpoint = resolveEffectiveEndpoint(syncConfig);
  if (!endpoint.isConfigured) return null;

  try {
    const res = await fetch(endpoint.webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'gemini_parse_notification',
        pin: endpoint.secretPin,
        appName,
        title,
        text,
        walletName,
        categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
        models: ['gemini-3.5-flash-lite', 'gemini-4-hydrogen', 'gemini-2.5-flash-lite'],
      }),
    });

    const payload = (await res.json()) as {
      ok?: boolean;
      noKey?: boolean;
      keyMode?: string;
      data?: Record<string, unknown>;
      error?: string;
    };

    if (payload.ok && payload.data) {
      return {
        ok: true,
        shouldQueueOffline: false,
        source: 'gemini',
        modelUsed: payload.keyMode || 'gemini-apps-script',
        data: normalizeAiClassification(payload.data, categories),
      };
    }

    if (payload.noKey || /Aksi POST tidak dikenal/i.test(payload.error || '')) {
      return {
        ok: false,
        shouldQueueOffline: true,
        source: 'offline',
        error: payload.noKey
          ? 'API key AI belum diatur di Script Properties Apps Script.'
          : 'Kode.js Master belum diperbarui: salin Kode_Master.js dari ZIP terbaru ke Apps Script lalu Deploy → Versi baru.',
      };
    }

    return {
      ok: false,
      shouldQueueOffline: true,
      source: 'offline',
      error: payload.error || 'Gagal menghubungi AI melalui Apps Script.',
    };
  } catch {
    return {
      ok: false,
      shouldQueueOffline: true,
      source: 'offline',
      error: 'Koneksi internet tidak tersedia. Disimpan ke antrean offline.',
    };
  }
}

export async function analyzeBankNotification(
  notif: RawBankNotification,
  categories: Category[],
  syncConfig?: SyncConfig
): Promise<AnalyzeNotificationResult> {
  // Stage 1: Local security & sanity guard (never sends OTP/PIN/no-number text over network)
  const pre = preFilterNotificationText(notif.title, notif.text);
  if (!pre.allow) {
    return {
      ok: true,
      shouldQueueOffline: false,
      source: 'local-security',
      data: {
        isTransaction: false,
        classification: 'ignore',
        confidence: 'high',
        amount: 0,
        title: '',
        counterparty: '',
        categoryId: '',
        reason: pre.reason,
      },
    };
  }

  // Stage 2: If device is offline, immediately queue for later Gemini AI analysis
  if (!isOnline()) {
    return {
      ok: false,
      shouldQueueOffline: true,
      source: 'offline',
      error: 'Sedang offline — notifikasi disimpan di antrean offline.',
    };
  }

  try {
    const res = await fetch('/api/gemini/parse-notification', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        appName: notif.appName,
        title: pre.maskedTitle,
        text: pre.maskedText,
        walletName: notif.walletName,
        categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
      }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const bridgeRes = await tryAppsScriptNotificationParse(
        notif.appName,
        pre.maskedTitle,
        pre.maskedText,
        notif.walletName,
        categories,
        syncConfig
      );
      if (bridgeRes) return bridgeRes;

      return {
        ok: false,
        shouldQueueOffline: true,
        source: 'offline',
        error: 'Server AI tidak tersedia — disimpan ke antrean offline.',
      };
    }

    const payload = (await res.json()) as {
      ok?: boolean;
      modelUsed?: string;
      error?: string;
      data?: Record<string, unknown>;
    };

    if (!res.ok || !payload.ok || !payload.data) {
      return {
        ok: false,
        shouldQueueOffline: true,
        source: 'offline',
        error: payload.error || `Gagal menganalisa notifikasi (HTTP ${res.status}).`,
      };
    }

    return {
      ok: true,
      shouldQueueOffline: false,
      source: 'gemini',
      modelUsed: payload.modelUsed,
      data: normalizeAiClassification(payload.data, categories),
    };
  } catch {
    const bridgeRes = await tryAppsScriptNotificationParse(
      notif.appName,
      pre.maskedTitle,
      pre.maskedText,
      notif.walletName,
      categories,
      syncConfig
    );
    if (bridgeRes) return bridgeRes;

    return {
      ok: false,
      shouldQueueOffline: true,
      source: 'offline',
      error: 'Koneksi gagal — disimpan ke antrean offline.',
    };
  }
}

function resolveFallbackCategoryId(
  categories: Category[],
  type: 'income' | 'expense',
  title: string
): string {
  const lower = title.toLowerCase();
  const sameType = categories.filter((c) => c.type === type);
  if (type === 'income') {
    if (/cashback|bonus|hadiah|refund|reward/.test(lower)) {
      const hit = sameType.find((c) => /bonus|hadiah|cashback|lain/.test(c.name.toLowerCase()));
      if (hit) return hit.id;
    }
    return (
      sameType.find((c) => c.id === 'cat_pemasukan_lain' || c.name.toLowerCase().includes('lain'))?.id ||
      sameType[0]?.id ||
      ''
    );
  }
  if (/qris|kopi|makan|bakso|resto|cafe|kafe|gofood|grabfood/.test(lower)) {
    const hit = sameType.find((c) => /makan|minum|jajan|kuliner/.test(c.name.toLowerCase()));
    if (hit) return hit.id;
  }
  if (/alfamart|indomaret|superindo|belanja|shopee|tokopedia/.test(lower)) {
    const hit = sameType.find((c) => /belanja|kebutuhan/.test(c.name.toLowerCase()));
    if (hit) return hit.id;
  }
  return (
    sameType.find((c) => c.id === 'cat_lainnya' || c.name.toLowerCase().includes('lain'))?.id ||
    sameType[0]?.id ||
    ''
  );
}

function resolveTargetWallet(wallets: Wallet[], walletId: string, appName: string): Wallet | undefined {
  if (walletId) {
    const byId = wallets.find((w) => w.id === walletId);
    if (byId) return byId;
  }
  const lowerApp = appName.toLowerCase();
  const byName = wallets.find((w) => lowerApp.includes(w.name.toLowerCase()));
  return byName || wallets[0];
}

export interface ApplyNotificationResult {
  nextState: FinanceState;
  status: 'recorded' | 'merged_transfer';
  summary: string;
  txId: string;
}

/**
 * Applies a Gemini-verified bank notification to FinanceState.
 * If autoMergeTransfers is true, checks for a matching opposite-direction notification
 * transaction within 3 minutes from a different wallet with the exact same amount,
 * converting the pair into a single transfer ("Pindah Saldo") to avoid double counting.
 */
export function applyVerifiedNotificationToState(
  state: FinanceState,
  notif: RawBankNotification,
  aiData: NotificationAiClassification,
  autoMergeTransfers = true
): ApplyNotificationResult {
  const postedDateObj = new Date(notif.postedAt);
  const effectiveDate = !Number.isNaN(postedDateObj.getTime()) ? postedDateObj : new Date();
  const dateStr = toISODate(effectiveDate);
  const timeStr = toHHMM(effectiveDate);
  const nowIso = new Date().toISOString();

  const targetWallet = resolveTargetWallet(state.wallets, notif.walletId, notif.appName);
  const walletId = targetWallet?.id || state.wallets[0]?.id || '';
  const walletLabel = targetWallet?.name || notif.walletName || notif.appName;

  const cleanTitle =
    aiData.title ||
    (aiData.classification === 'income'
      ? `Pemasukan ${notif.appName}`
      : `Pengeluaran ${notif.appName}`);

  // Check for opposite-direction notification transaction within 3 minutes (transfer pair)
  if (
    autoMergeTransfers &&
    (aiData.classification === 'income' || aiData.classification === 'expense') &&
    walletId
  ) {
    const oppositeType = aiData.classification === 'income' ? 'expense' : 'income';
    const pair = state.transactions.find((tx) => {
      if (tx.type !== oppositeType) return false;
      if (tx.amount !== aiData.amount) return false;
      if (tx.walletId === walletId) return false;
      if (!tx.note.includes('Notif ·')) return false;
      const txTime = new Date(tx.updatedAt).getTime();
      if (!Number.isFinite(txTime)) return false;
      return Math.abs(effectiveDate.getTime() - txTime) <= 3 * 60 * 1000;
    });

    if (pair) {
      const fromWalletId = pair.type === 'expense' ? pair.walletId : walletId;
      const toWalletId = pair.type === 'expense' ? walletId : pair.walletId;
      const fromName = state.wallets.find((w) => w.id === fromWalletId)?.name || 'Dompet Asal';
      const toName = state.wallets.find((w) => w.id === toWalletId)?.name || 'Dompet Tujuan';
      const mergedTitle = `Pindah Saldo ${fromName} → ${toName}`;

      const nextTransactions = state.transactions.map((tx) =>
        tx.id === pair.id
          ? {
              ...tx,
              type: 'transfer' as const,
              title: mergedTitle,
              paymentMethod: `${fromName} → ${toName}`,
              categoryId: 'transfer',
              walletId: fromWalletId,
              toWalletId,
              note: `Notif · Digabung otomatis (${fromName} → ${toName})`,
              syncStatus: 'pending' as const,
              updatedAt: nowIso,
            }
          : tx
      );

      return {
        txId: pair.id,
        status: 'merged_transfer',
        summary: `${mergedTitle} (${formatIDR(aiData.amount)})`,
        nextState: {
          ...state,
          transactions: nextTransactions,
          syncQueue: [
            {
              id: generateId('sq'),
              action: 'upsert_transaction' as const,
              entityId: pair.id,
              label: `Pindah Saldo: ${fromName} → ${toName} (${formatIDR(aiData.amount)})`,
              createdAt: nowIso,
            },
            ...state.syncQueue,
          ],
        },
      };
    }
  }

  const txId = generateId('tx');
  const txType = aiData.classification === 'transfer' ? 'transfer' : aiData.classification === 'income' ? 'income' : 'expense';
  const categoryId =
    txType === 'transfer'
      ? 'transfer'
      : aiData.categoryId || resolveFallbackCategoryId(state.categories, txType, cleanTitle);

  const newTx: Transaction = {
    id: txId,
    type: txType,
    amount: aiData.amount,
    title: cleanTitle,
    paymentMethod: walletLabel,
    categoryId,
    walletId,
    date: dateStr,
    time: timeStr,
    note: `Notif · ${notif.appName}${aiData.reason ? ` (${aiData.reason})` : ''}`,
    syncStatus: 'pending',
    updatedAt: effectiveDate.toISOString(),
  };

  return {
    txId,
    status: 'recorded',
    summary: `${cleanTitle} (${formatIDR(aiData.amount)})`,
    nextState: {
      ...state,
      transactions: [newTx, ...state.transactions],
      syncQueue: [
        {
          id: generateId('sq'),
          action: 'upsert_transaction' as const,
          entityId: txId,
          label: `Notif ${txType === 'income' ? 'Masuk' : 'Keluar'}: ${cleanTitle} (${formatIDR(aiData.amount)})`,
          createdAt: nowIso,
        },
        ...state.syncQueue,
      ],
    },
  };
}

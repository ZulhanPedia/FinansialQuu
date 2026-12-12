import { FinanceState, SyncConfig } from '../types/finance';

export interface PingResult {
  ok: boolean;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
  hasGeminiKey?: boolean;
  aiProviders?: string[];
  timestamp?: string;
  error?: string;
}

export interface PushResult {
  ok: boolean;
  message?: string;
  spreadsheetUrl?: string;
  timestamp?: string;
  error?: string;
}

export interface PullResult {
  ok: boolean;
  spreadsheetUrl?: string;
  data?: Partial<
    Pick<
      FinanceState,
      'transactions' | 'wallets' | 'goals' | 'budgets' | 'recurring' | 'debts' | 'categories'
    >
  >;
  error?: string;
}

function validateUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) {
    throw new Error('URL Web App Apps Script belum diisi.');
  }
  if (!trimmed.startsWith('https://script.google.com/')) {
    throw new Error('URL harus berawalan https://script.google.com/...');
  }
  return trimmed;
}

export async function pingAppsScript(config: SyncConfig): Promise<PingResult> {
  try {
    const baseUrl = validateUrl(config.webAppUrl);
    const url = `${baseUrl}?action=ping&pin=${encodeURIComponent(config.secretPin.trim())}`;
    const res = await fetch(url, { method: 'GET' });
    const json = (await res.json()) as PingResult;
    return json;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghubungi Google Apps Script.',
    };
  }
}

export async function pushFinanceSnapshot(
  config: SyncConfig,
  state: FinanceState
): Promise<PushResult> {
  try {
    const baseUrl = validateUrl(config.webAppUrl);
    // Gunakan text/plain agar browser & WebView tidak memicu CORS preflight OPTIONS yang ditolak Apps Script
    const res = await fetch(baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'sync_snapshot',
        pin: config.secretPin.trim(),
        data: {
          wallets: state.wallets,
          categories: state.categories,
          transactions: state.transactions.map((t) => ({ ...t, syncStatus: 'synced' })),
          goals: state.goals,
          budgets: state.budgets,
          recurring: state.recurring,
          debts: state.debts,
        },
      }),
    });
    const json = (await res.json()) as PushResult;
    return json;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengirim data ke Spreadsheet.',
    };
  }
}

export async function pullFinanceSnapshot(config: SyncConfig): Promise<PullResult> {
  try {
    const baseUrl = validateUrl(config.webAppUrl);
    const url = `${baseUrl}?action=pull_all&pin=${encodeURIComponent(config.secretPin.trim())}`;
    const res = await fetch(url, { method: 'GET' });
    const json = (await res.json()) as PullResult;
    return json;
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal mengambil data dari Spreadsheet.',
    };
  }
}

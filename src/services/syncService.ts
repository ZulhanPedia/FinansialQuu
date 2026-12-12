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
  const trimmed = url.replace(/\s+/g, '').trim();
  if (!trimmed) {
    throw new Error('URL Web App Apps Script belum diisi.');
  }
  if (!trimmed.startsWith('https://script.google.com/')) {
    throw new Error('URL harus berawalan https://script.google.com/...');
  }
  if (/\/dev(?:\?.*)?$/i.test(trimmed)) {
    throw new Error(
      'URL berakhiran /dev adalah link uji coba editor. Gunakan URL Web App dari menu Terapkan → Deployment Baru yang berakhiran /exec.'
    );
  }
  if (!trimmed.includes('/macros/s/') || !/\/exec(?:\?.*)?$/i.test(trimmed)) {
    throw new Error(
      'URL Web App belum tepat. Pastikan menyalin URL hasil Terapkan → Aplikasi Web yang berakhiran /exec.'
    );
  }
  return trimmed.split('?')[0];
}

function parseAppsScriptJson<T>(rawText: string, fallbackErr: string): T {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error(fallbackErr);
  }
  try {
    return JSON.parse(trimmed) as T;
  } catch {
    if (/<html|accounts\.google\.com|ServiceLogin|<!DOCTYPE/i.test(trimmed)) {
      throw new Error(
        'Akses Web App masih meminta login Google. Di Apps Script buka Terapkan → Kelola deployment → Edit, lalu ubah "Yang memiliki akses" menjadi: Siapa saja (Anyone).'
      );
    }
    throw new Error(
      'Respons Google Apps Script tidak valid. Pastikan Kode Script sudah disimpan dan di-deploy sebagai Aplikasi Web (Akses: Siapa saja).'
    );
  }
}

function formatAppsScriptError(err: unknown, fallbackErr: string): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return 'Perangkat sedang offline. Aktifkan internet lalu coba simpan ulang.';
  }
  const raw = err instanceof Error ? err.message : '';
  if (/failed to fetch|load failed|networkerror|network request failed/i.test(raw)) {
    return 'Gagal terhubung ke Google Apps Script. Cek 3 hal: (1) Di Apps Script → Terapkan → Aplikasi Web, ubah "Yang memiliki akses" menjadi "Siapa saja (Anyone)"; (2) Gunakan akun @gmail.com pribadi (akun sekolah/kantor sering memblokir akses); (3) Pastikan URL berakhiran /exec tanpa spasi.';
  }
  return raw || fallbackErr;
}

export async function pingAppsScript(config: SyncConfig): Promise<PingResult> {
  try {
    const baseUrl = validateUrl(config.webAppUrl);
    const url = `${baseUrl}?action=ping&pin=${encodeURIComponent(config.secretPin.trim())}`;
    const res = await fetch(url, { method: 'GET', redirect: 'follow' });
    const text = await res.text();
    return parseAppsScriptJson<PingResult>(text, 'Gagal membaca respons Google Apps Script.');
  } catch (err) {
    return {
      ok: false,
      error: formatAppsScriptError(err, 'Gagal menghubungi Google Apps Script.'),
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
      redirect: 'follow',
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
    const text = await res.text();
    return parseAppsScriptJson<PushResult>(text, 'Gagal mengirim data ke Spreadsheet.');
  } catch (err) {
    return {
      ok: false,
      error: formatAppsScriptError(err, 'Gagal mengirim data ke Spreadsheet.'),
    };
  }
}

export async function pullFinanceSnapshot(config: SyncConfig): Promise<PullResult> {
  try {
    const baseUrl = validateUrl(config.webAppUrl);
    const url = `${baseUrl}?action=pull_all&pin=${encodeURIComponent(config.secretPin.trim())}`;
    const res = await fetch(url, { method: 'GET', redirect: 'follow' });
    const text = await res.text();
    return parseAppsScriptJson<PullResult>(text, 'Gagal mengambil data dari Spreadsheet.');
  } catch (err) {
    return {
      ok: false,
      error: formatAppsScriptError(err, 'Gagal mengambil data dari Spreadsheet.'),
    };
  }
}

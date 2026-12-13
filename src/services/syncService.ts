import {
  DEFAULT_MASTER_SECRET_PIN,
  DEFAULT_MASTER_SHEETS_URL,
} from '../data/defaultData';
import { AppPreferences, FinanceState, SheetsSyncMode, SyncConfig } from '../types/finance';

export interface SyncUserCredentials {
  username?: string;
  name?: string;
  email?: string;
  identifier?: string;
  authHash?: string;
}

export interface PingResult {
  ok: boolean;
  mode?: string;
  spreadsheetName?: string;
  spreadsheetUrl?: string;
  hasGeminiKey?: boolean;
  aiProviders?: string[];
  user?: {
    username?: string;
    name?: string;
    email?: string;
  };
  timestamp?: string;
  error?: string;
}

export interface PushResult {
  ok: boolean;
  message?: string;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
  authError?: boolean;
  timestamp?: string;
  error?: string;
}

export interface PullResult {
  ok: boolean;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
  authError?: boolean;
  notFound?: boolean;
  data?: Partial<
    Pick<
      FinanceState,
      'transactions' | 'wallets' | 'goals' | 'budgets' | 'recurring' | 'debts' | 'categories' | 'wishlist'
    >
  >;
  error?: string;
}

export interface MasterAuthResult {
  ok: boolean;
  created?: boolean;
  authError?: boolean;
  notFound?: boolean;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
  user?: {
    username: string;
    name: string;
    email: string;
  };
  error?: string;
}

export async function hashAuthSecret(raw: string): Promise<string> {
  const input = `fq_local_salt::${raw}`;
  if (typeof window !== 'undefined' && window.crypto?.subtle) {
    try {
      const encoded = new TextEncoder().encode(input);
      const buf = await window.crypto.subtle.digest('SHA-256', encoded);
      return Array.from(new Uint8Array(buf))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    } catch {
      // Fallback below for non-secure contexts
    }
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv_${(h >>> 0).toString(16)}`;
}

export function resolveEffectiveEndpoint(syncConfig?: SyncConfig): {
  mode: SheetsSyncMode;
  webAppUrl: string;
  secretPin: string;
  isConfigured: boolean;
} {
  const mode: SheetsSyncMode = syncConfig?.mode === 'custom' ? 'custom' : 'default_master';
  if (mode === 'custom') {
    const url = (syncConfig?.webAppUrl || '').trim();
    return {
      mode: 'custom',
      webAppUrl: url,
      secretPin: (syncConfig?.secretPin || '').trim(),
      isConfigured: url.startsWith('https://script.google.com/'),
    };
  }
  const masterUrl = (syncConfig?.masterWebAppUrl || DEFAULT_MASTER_SHEETS_URL || '').trim();
  return {
    mode: 'default_master',
    webAppUrl: masterUrl,
    secretPin: DEFAULT_MASTER_SECRET_PIN,
    isConfigured: masterUrl.startsWith('https://script.google.com/'),
  };
}

export function buildSyncUserFromPreferences(
  prefs?: Partial<AppPreferences>
): SyncUserCredentials {
  const email = (prefs?.userEmail || '').trim().toLowerCase();
  const rawUsername = (prefs?.username || '').trim().toLowerCase();
  const name = (prefs?.userName || '').trim();
  const fallbackUsername =
    rawUsername ||
    (email.includes('@')
      ? email.split('@')[0].replace(/[^a-z0-9._-]/g, '')
      : email.replace(/[^a-z0-9._-]/g, '')) ||
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '');

  return {
    username: fallbackUsername,
    name,
    email,
    authHash: (prefs?.authHash || '').trim(),
  };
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

export async function pingAppsScript(
  config: SyncConfig,
  user?: SyncUserCredentials
): Promise<PingResult> {
  try {
    const endpoint = resolveEffectiveEndpoint(config);
    const baseUrl = validateUrl(endpoint.webAppUrl);

    if (endpoint.mode === 'default_master') {
      const res = await fetch(baseUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'ping',
          pin: endpoint.secretPin,
          user,
        }),
      });
      const text = await res.text();
      return parseAppsScriptJson<PingResult>(text, 'Gagal membaca respons Google Apps Script.');
    }

    const url = `${baseUrl}?action=ping&pin=${encodeURIComponent(endpoint.secretPin)}`;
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

export async function registerUserOnMaster(
  masterUrl: string,
  user: SyncUserCredentials
): Promise<MasterAuthResult> {
  try {
    const baseUrl = validateUrl(masterUrl);
    const res = await fetch(baseUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'register_user',
        pin: DEFAULT_MASTER_SECRET_PIN,
        user,
      }),
    });
    const text = await res.text();
    return parseAppsScriptJson<MasterAuthResult>(text, 'Gagal mendaftarkan akun ke Spreadsheet Induk.');
  } catch (err) {
    return {
      ok: false,
      error: formatAppsScriptError(err, 'Gagal terhubung ke Spreadsheet Induk.'),
    };
  }
}

export async function loginUserOnMaster(
  masterUrl: string,
  identifier: string,
  authHash: string
): Promise<MasterAuthResult> {
  try {
    const baseUrl = validateUrl(masterUrl);
    const cleanId = identifier.trim().toLowerCase();
    const res = await fetch(baseUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'login_user',
        pin: DEFAULT_MASTER_SECRET_PIN,
        user: {
          identifier: cleanId,
          username: cleanId.includes('@') ? undefined : cleanId,
          email: cleanId.includes('@') ? cleanId : undefined,
          authHash,
        },
      }),
    });
    const text = await res.text();
    return parseAppsScriptJson<MasterAuthResult>(text, 'Gagal memeriksa akun di Spreadsheet Induk.');
  } catch (err) {
    return {
      ok: false,
      error: formatAppsScriptError(err, 'Gagal menghubungi Spreadsheet Induk.'),
    };
  }
}

export async function pushFinanceSnapshot(
  config: SyncConfig,
  state: FinanceState
): Promise<PushResult> {
  try {
    const endpoint = resolveEffectiveEndpoint(config);
    const baseUrl = validateUrl(endpoint.webAppUrl);
    const user = buildSyncUserFromPreferences(state.preferences);

    // Gunakan text/plain agar browser & WebView tidak memicu CORS preflight OPTIONS yang ditolak Apps Script
    const res = await fetch(baseUrl, {
      method: 'POST',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'sync_snapshot',
        pin: endpoint.secretPin,
        user,
        data: {
          wallets: state.wallets,
          categories: state.categories,
          transactions: state.transactions.map((t) => ({ ...t, syncStatus: 'synced' })),
          goals: state.goals,
          budgets: state.budgets,
          recurring: state.recurring,
          debts: state.debts,
          wishlist: state.wishlist || [],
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

export async function pullFinanceSnapshot(
  config: SyncConfig,
  preferences?: Partial<AppPreferences>
): Promise<PullResult> {
  try {
    const endpoint = resolveEffectiveEndpoint(config);
    const baseUrl = validateUrl(endpoint.webAppUrl);

    if (endpoint.mode === 'default_master') {
      const user = buildSyncUserFromPreferences(preferences);
      const res = await fetch(baseUrl, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'pull_all',
          pin: endpoint.secretPin,
          user,
        }),
      });
      const text = await res.text();
      return parseAppsScriptJson<PullResult>(text, 'Gagal mengambil data dari Spreadsheet.');
    }

    const url = `${baseUrl}?action=pull_all&pin=${encodeURIComponent(endpoint.secretPin)}`;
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

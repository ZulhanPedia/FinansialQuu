import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, UserPlus } from 'lucide-react';
import { DEFAULT_MASTER_SHEETS_URL } from '../data/defaultData';
import {
  hashAuthSecret,
  loginUserOnMaster,
  registerUserOnMaster,
} from '../services/syncService';
import { AppLogo, FinderTrafficLights } from './AppLogo';

export interface LocalAccountRecord {
  id: string;
  name: string;
  username?: string;
  email?: string;
  identifier: string; // normalized lowercase username or email
  displayIdentifier: string;
  passwordHash: string;
  createdAt: string;
}

export const LOCAL_ACCOUNTS_KEY = 'finalsialquu_local_accounts_v1';

export function sanitizeUsername(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '.')
    .replace(/[^a-z0-9._-]/g, '');
}

export function loadLocalAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalAccounts(accounts: LocalAccountRecord[]): void {
  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
}

export function lookupLocalAccountCredentials(
  emailOrUsername: string
): { username: string; authHash: string } | null {
  const clean = emailOrUsername.trim().toLowerCase();
  if (!clean) return null;
  const accounts = loadLocalAccounts();
  const matched = accounts.find(
    (acc) =>
      acc.identifier === clean ||
      (acc.username || '').toLowerCase() === clean ||
      (acc.email || '').toLowerCase() === clean
  );
  if (!matched) return null;
  const inferredUsername =
    matched.username ||
    (matched.email && matched.email.includes('@')
      ? sanitizeUsername(matched.email.split('@')[0])
      : sanitizeUsername(matched.identifier));
  return {
    username: inferredUsername,
    authHash: matched.passwordHash,
  };
}

export interface AuthResultPayload {
  userName: string;
  userEmail: string;
  username: string;
  authHash: string;
  fromCloudLogin?: boolean;
  spreadsheetUrl?: string;
  spreadsheetName?: string;
}

interface AuthGateScreenProps {
  masterWebAppUrl?: string;
  onAuthenticated: (payload: AuthResultPayload) => void;
}

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  masterWebAppUrl,
  onAuthenticated,
}) => {
  const [accounts, setAccounts] = useState<LocalAccountRecord[]>(() => loadLocalAccounts());
  const [mode, setMode] = useState<'register' | 'login'>(() =>
    loadLocalAccounts().length > 0 ? 'login' : 'register'
  );

  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const effectiveMasterUrl = (masterWebAppUrl || DEFAULT_MASTER_SHEETS_URL || '').trim();
  const hasMasterServer = effectiveMasterUrl.startsWith('https://script.google.com/');

  useEffect(() => {
    const loaded = loadLocalAccounts();
    setAccounts(loaded);
    if (loaded.length > 0 && !identifier) {
      setIdentifier(loaded[0].username || loaded[0].displayIdentifier);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (password.length < 4) {
      setError('Kata sandi minimal 4 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const passwordHash = await hashAuthSecret(password);
      const currentAccounts = loadLocalAccounts();

      if (mode === 'register') {
        const cleanName = name.trim();
        const cleanUsername = sanitizeUsername(username);
        const cleanEmail = email.trim().toLowerCase();

        if (!cleanName) {
          setError('Masukkan nama lengkap Anda.');
          return;
        }
        if (!cleanUsername || cleanUsername.length < 3) {
          setError('Username minimal 3 karakter (huruf, angka, titik, atau garis bawah).');
          return;
        }
        if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
          setError('Masukkan alamat email yang valid.');
          return;
        }

        const duplicateLocal = currentAccounts.find(
          (acc) =>
            acc.identifier === cleanUsername ||
            acc.identifier === cleanEmail ||
            (acc.username || '').toLowerCase() === cleanUsername ||
            (acc.email || '').toLowerCase() === cleanEmail
        );
        if (duplicateLocal) {
          setError('Username atau email tersebut sudah terdaftar di perangkat ini. Silakan masuk.');
          return;
        }

        let cloudUrl: string | undefined;
        let cloudName: string | undefined;
        const isOnline = typeof navigator === 'undefined' || navigator.onLine;

        if (hasMasterServer && isOnline) {
          const masterRes = await registerUserOnMaster(effectiveMasterUrl, {
            username: cleanUsername,
            name: cleanName,
            email: cleanEmail,
            authHash: passwordHash,
          });
          if (!masterRes.ok) {
            if (masterRes.authError) {
              setError(masterRes.error || 'Username atau email sudah terdaftar. Silakan masuk.');
              return;
            }
          } else {
            cloudUrl = masterRes.spreadsheetUrl;
            cloudName = masterRes.spreadsheetName;
          }
        }

        const newAcc: LocalAccountRecord = {
          id: `acc_${Date.now()}`,
          name: cleanName,
          username: cleanUsername,
          email: cleanEmail,
          identifier: cleanEmail,
          displayIdentifier: cleanEmail,
          passwordHash,
          createdAt: new Date().toISOString(),
        };
        const nextAccounts = [newAcc, ...currentAccounts];
        saveLocalAccounts(nextAccounts);
        setAccounts(nextAccounts);
        onAuthenticated({
          userName: cleanName,
          userEmail: cleanEmail,
          username: cleanUsername,
          authHash: passwordHash,
          spreadsheetUrl: cloudUrl,
          spreadsheetName: cloudName,
        });
      } else {
        const cleanId = identifier.trim().toLowerCase();
        if (!cleanId) {
          setError('Masukkan username atau email.');
          return;
        }

        const matched = currentAccounts.find(
          (acc) =>
            acc.identifier === cleanId ||
            (acc.username || '').toLowerCase() === cleanId ||
            (acc.email || '').toLowerCase() === cleanId
        );

        if (matched) {
          if (matched.passwordHash !== passwordHash) {
            setError('Kata sandi tidak cocok.');
            return;
          }
          const resolvedUsername =
            matched.username ||
            (matched.email && matched.email.includes('@')
              ? sanitizeUsername(matched.email.split('@')[0])
              : sanitizeUsername(matched.identifier));
          const resolvedEmail =
            matched.email || (matched.displayIdentifier.includes('@') ? matched.displayIdentifier : '');

          onAuthenticated({
            userName: matched.name,
            userEmail: resolvedEmail || matched.displayIdentifier,
            username: resolvedUsername,
            authHash: matched.passwordHash,
            fromCloudLogin: true,
          });
          return;
        }

        // Not found locally: try Master Spreadsheet login for cross-device restore
        const isOnline = typeof navigator === 'undefined' || navigator.onLine;
        if (hasMasterServer && isOnline) {
          const cloudLogin = await loginUserOnMaster(effectiveMasterUrl, cleanId, passwordHash);
          if (cloudLogin.ok && cloudLogin.user) {
            const restoredUser = cloudLogin.user;
            const restoredAcc: LocalAccountRecord = {
              id: `acc_${Date.now()}`,
              name: restoredUser.name,
              username: restoredUser.username,
              email: restoredUser.email,
              identifier: restoredUser.email || restoredUser.username,
              displayIdentifier: restoredUser.email || restoredUser.username,
              passwordHash,
              createdAt: new Date().toISOString(),
            };
            const nextAccounts = [restoredAcc, ...currentAccounts];
            saveLocalAccounts(nextAccounts);
            setAccounts(nextAccounts);

            onAuthenticated({
              userName: restoredUser.name,
              userEmail: restoredUser.email || restoredUser.username,
              username: restoredUser.username,
              authHash: passwordHash,
              fromCloudLogin: true,
              spreadsheetUrl: cloudLogin.spreadsheetUrl,
              spreadsheetName: cloudLogin.spreadsheetName,
            });
            return;
          }

          if (cloudLogin.error) {
            setError(cloudLogin.error);
            return;
          }
        }

        setError('Akun tidak ditemukan di perangkat ini. Silakan daftar baru.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-full flex-1 bg-[#ECEEF1] dark:bg-[#111318] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#181B22] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden">
        {/* Top-left macOS Finder window bar */}
        <div className="h-11 px-4 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.07] bg-slate-50/80 dark:bg-white/[0.02]">
          <FinderTrafficLights syncing={submitting} />
        </div>

        <div className="p-6 space-y-5">
          {/* App Brand Header */}
          <div className="flex flex-col items-center text-center space-y-2.5">
            <AppLogo sizeClass="w-14 h-14" />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                FinansialQuu
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Catatan Keuangan Pribadi — Aman &amp; Teratur
              </p>
            </div>
          </div>

          {/* Tab Switcher */}
          <div className="grid grid-cols-2 p-1 rounded-2xl bg-slate-100 dark:bg-white/[0.06]">
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                mode === 'register'
                  ? 'bg-white dark:bg-[#232732] text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              Daftar Baru
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                mode === 'login'
                  ? 'bg-white dark:bg-[#232732] text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              Masuk
            </button>
          </div>

          {/* Saved local accounts selector when on Login tab */}
          {mode === 'login' && accounts.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                Akun Tersimpan di Perangkat Ini:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {accounts.map((acc) => {
                  const targetValue = acc.username || acc.displayIdentifier;
                  const cleanCurrent = identifier.trim().toLowerCase();
                  const isSelected =
                    cleanCurrent === acc.identifier ||
                    (acc.username || '').toLowerCase() === cleanCurrent ||
                    (acc.email || '').toLowerCase() === cleanCurrent;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setIdentifier(targetValue);
                        setError('');
                      }}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                        isSelected
                          ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                          : 'border-black/[0.08] dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.03] text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {acc.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' ? (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Nama Lengkap
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);
                      setError('');
                    }}
                    placeholder="Contoh: Budi Santoso"
                    className="w-full h-11 px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#111318] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    autoComplete="username"
                    value={username}
                    onChange={(e) => {
                      setUsername(sanitizeUsername(e.target.value));
                      setError('');
                    }}
                    placeholder="contoh: budi.santoso"
                    className="w-full h-11 px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#111318] text-sm font-mono text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setError('');
                    }}
                    placeholder="contoh: budi@gmail.com"
                    className="w-full h-11 px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#111318] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                  />
                </div>
              </>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Username atau Email
                </label>
                <input
                  type="text"
                  autoComplete="username"
                  value={identifier}
                  onChange={(e) => {
                    setIdentifier(e.target.value);
                    setError('');
                  }}
                  placeholder="contoh: budi.santoso atau budi@gmail.com"
                  className="w-full h-11 px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#111318] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Kata Sandi Akun
              </label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setError('');
                  }}
                  placeholder="Minimal 4 karakter"
                  className="w-full h-11 pl-3.5 pr-11 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#111318] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Sembunyikan sandi' : 'Lihat sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-600 dark:text-rose-300">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-[0.99] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all disabled:opacity-60 shadow-sm"
            >
              {mode === 'register' ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  {submitting ? 'Menyiapkan Akun...' : 'Buat Akun & Mulai'}
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  {submitting ? 'Memeriksa Akun...' : 'Masuk ke FinansialQuu'}
                </>
              )}
            </button>
          </form>

          {/* Local privacy & cloud protection note */}
          <div className="rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] p-3 flex items-start gap-2.5 text-left">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
            <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-300">
              {mode === 'register'
                ? 'Username, email, dan kunci hash terproteksi disimpan untuk membuka ruangan Google Sheets khusus milik Anda (tidak menyimpan sandi asli).'
                : hasMasterServer
                  ? 'Bisa masuk langsung memakai akun di perangkat ini maupun akun yang sudah tersimpan di Spreadsheet Induk.'
                  : 'Akun, dompet, kategori, dan transaksi Anda disimpan secara aman pada perangkat ini.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

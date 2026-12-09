import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Lock, LogIn, ShieldCheck, Smartphone, UserPlus } from 'lucide-react';
import { AppLogo, FinderTrafficLights } from './AppLogo';

interface LocalAccountRecord {
  id: string;
  name: string;
  identifier: string; // normalized lowercase username or email
  displayIdentifier: string;
  passwordHash: string;
  createdAt: string;
}

const LOCAL_ACCOUNTS_KEY = 'finalsialquu_local_accounts_v1';

async function hashLocalPassword(raw: string): Promise<string> {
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

function loadLocalAccounts(): LocalAccountRecord[] {
  try {
    const raw = localStorage.getItem(LOCAL_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: LocalAccountRecord[]): void {
  localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
}

interface AuthGateScreenProps {
  onAuthenticated: (userName: string, userEmail: string) => void;
}

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({ onAuthenticated }) => {
  const [accounts, setAccounts] = useState<LocalAccountRecord[]>(() => loadLocalAccounts());
  const [mode, setMode] = useState<'register' | 'login'>(() =>
    loadLocalAccounts().length > 0 ? 'login' : 'register'
  );

  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const loaded = loadLocalAccounts();
    setAccounts(loaded);
    if (loaded.length > 0 && !identifier) {
      setIdentifier(loaded[0].displayIdentifier);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const cleanId = identifier.trim().toLowerCase();
    if (!cleanId) {
      setError('Masukkan username atau email.');
      return;
    }
    if (password.length < 4) {
      setError('Kata sandi minimal 4 karakter.');
      return;
    }

    setSubmitting(true);
    try {
      const passwordHash = await hashLocalPassword(password);
      const currentAccounts = loadLocalAccounts();

      if (mode === 'register') {
        const cleanName = name.trim();
        if (!cleanName) {
          setError('Masukkan nama lengkap Anda.');
          return;
        }
        if (currentAccounts.some((acc) => acc.identifier === cleanId)) {
          setError('Username / email tersebut sudah terdaftar di perangkat ini. Silakan masuk.');
          return;
        }

        const newAcc: LocalAccountRecord = {
          id: `acc_${Date.now()}`,
          name: cleanName,
          identifier: cleanId,
          displayIdentifier: identifier.trim(),
          passwordHash,
          createdAt: new Date().toISOString(),
        };
        const nextAccounts = [newAcc, ...currentAccounts];
        saveLocalAccounts(nextAccounts);
        setAccounts(nextAccounts);
        onAuthenticated(newAcc.name, newAcc.displayIdentifier);
      } else {
        const matched = currentAccounts.find((acc) => acc.identifier === cleanId);
        if (!matched) {
          setError('Akun tidak ditemukan di perangkat ini. Silakan daftar baru.');
          return;
        }
        if (matched.passwordHash !== passwordHash) {
          setError('Kata sandi tidak cocok.');
          return;
        }
        onAuthenticated(matched.name, matched.displayIdentifier);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#ECEEF1] dark:bg-[#111318] text-slate-900 dark:text-slate-100 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#181B22] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden">
        {/* Top-left macOS Finder window bar */}
        <div className="h-11 px-4 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.07] bg-slate-50/80 dark:bg-white/[0.02]">
          <FinderTrafficLights />
          <span className="text-[11px] font-medium text-blue-600 dark:text-blue-400">
            Lokal
          </span>
        </div>

        <div className="p-6 space-y-5">
          {/* App Brand Header */}
          <div className="flex flex-col items-center text-center space-y-2.5">
            <AppLogo sizeClass="w-14 h-14" />
            <div>
              <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                FinalsialQuu
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Catatan Keuangan Pribadi — Mulai Bersih di Perangkat Anda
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
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => {
                      setIdentifier(acc.displayIdentifier);
                      setError('');
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                      identifier.trim().toLowerCase() === acc.identifier
                        ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                        : 'border-black/[0.08] dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.03] text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {acc.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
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
                  placeholder="Nama panggilan atau lengkap"
                  className="w-full h-11 px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#111318] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
                />
              </div>
            )}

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
                placeholder="contoh: budi atau nama@email.com"
                className="w-full h-11 px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#111318] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500/40"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Kata Sandi Lokal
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
                  {submitting ? 'Membuat Akun...' : 'Buat Akun & Mulai'}
                </>
              ) : (
                <>
                  <Lock className="w-4 h-4" />
                  {submitting ? 'Memeriksa...' : 'Masuk ke FinalsialQuu'}
                </>
              )}
            </button>
          </form>

          {/* Local privacy note */}
          <div className="rounded-2xl bg-slate-50 dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] p-3 flex items-start gap-2.5 text-left">
            <Smartphone className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
              <span className="font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                100% Penyimpanan Perangkat
              </span>{' '}
              — Akun, dompet, kategori, dan transaksi Anda disimpan secara lokal di HP/browser ini
              dalam keadaan bersih tanpa data bawaan.
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

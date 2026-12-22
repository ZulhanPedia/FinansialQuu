import React, { useEffect, useState } from 'react';
import { LogIn, LogOut, UserCheck, X } from 'lucide-react';
import { AppPreferences } from '../types/finance';
import { useModalBackHandler } from '../utils/useModalBackHandler';

interface UserProfileModalProps {
  open: boolean;
  preferences: AppPreferences;
  onClose: () => void;
  onSaveProfile: (name: string, email: string) => void;
  onLogout: () => void;
}

export const UserProfileModal: React.FC<UserProfileModalProps> = ({
  open,
  preferences,
  onClose,
  onSaveProfile,
  onLogout,
}) => {
  const [name, setName] = useState(
    preferences.isLoggedIn ? preferences.userName : ''
  );
  const [email, setEmail] = useState(preferences.userEmail || '');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setName(preferences.isLoggedIn ? preferences.userName : '');
      setEmail(preferences.userEmail || '');
      setError('');
    }
  }, [open, preferences.isLoggedIn, preferences.userName, preferences.userEmail]);

  useModalBackHandler(open, onClose);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Masukkan nama Anda terlebih dahulu.');
      return;
    }
    onSaveProfile(name.trim(), email.trim());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-xs p-4 overscroll-none"
      role="dialog"
      aria-modal="true"
      aria-label="Akun Pengguna"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl">
        <div className="px-5 py-4 bg-zinc-100/80 dark:bg-zinc-800/60 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-blue-600 text-white flex items-center justify-center">
              {preferences.isLoggedIn ? (
                <UserCheck className="w-4 h-4" />
              ) : (
                <LogIn className="w-4 h-4" />
              )}
            </span>
            <div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {preferences.isLoggedIn ? 'Profil Pengguna FinansialQuu' : 'Masuk ke FinansialQuu'}
              </h3>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Identitas pemilik catatan keuangan di perangkat ini
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Nama Pengguna
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              placeholder="Contoh: Budi Santoso"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Email / Catatan Akun (Opsional)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@gmail.com"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>

          {error && <p className="text-xs font-medium text-red-600">{error}</p>}

          <div className="flex items-center justify-between gap-2 pt-1">
            {preferences.isLoggedIn ? (
              <button
                type="button"
                onClick={() => {
                  onLogout();
                  onClose();
                }}
                className="px-3.5 py-2.5 rounded-xl border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 text-xs font-semibold flex items-center gap-1.5"
              >
                <LogOut className="w-4 h-4" />
                Keluar Akun
              </button>
            ) : (
              <div />
            )}

            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
            >
              {preferences.isLoggedIn ? 'Simpan Profil' : 'Masuk Sekarang'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

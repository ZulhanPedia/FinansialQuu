import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint, X } from 'lucide-react';
import {
  authenticateWithDeviceLock,
  isBiometricBridgeSupported,
} from '../services/biometricBridge';
import { AppLogo } from './AppLogo';

interface PinLockScreenProps {
  expectedPin: string;
  pinEnabled: boolean;
  biometricEnabled: boolean;
  userName: string;
  onUnlock: () => void;
  onSwitchAccount?: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  expectedPin,
  pinEnabled,
  biometricEnabled,
  userName,
  onUnlock,
  onSwitchAccount,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checkingBio, setCheckingBio] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);
  const [showSwitchConfirm, setShowSwitchConfirm] = useState(false);
  const autoTriggeredRef = useRef(false);
  const nativeBioAvailable = isBiometricBridgeSupported();

  const firstName = (userName || '').trim().split(/\s+/)[0] || '';
  const greetingText =
    firstName && firstName.toLowerCase() !== 'belum'
      ? `Selamat Datang Kembali, ${firstName}`
      : 'Selamat Datang Kembali';

  const triggerDeviceUnlock = useCallback(async () => {
    if (!biometricEnabled || checkingBio) return;
    setError('');
    if (!nativeBioAvailable) {
      setError('Sidik jari & pola layar HP tersedia di APK Android.');
      return;
    }
    setCheckingBio(true);
    try {
      const res = await authenticateWithDeviceLock(
        'Buka FinansialQuu',
        'Gunakan sidik jari atau pola/PIN layar HP Anda'
      );
      if (res.ok) {
        onUnlock();
      } else if (!res.cancelled && res.error) {
        setError(res.error);
      }
    } finally {
      setCheckingBio(false);
    }
  }, [biometricEnabled, checkingBio, nativeBioAvailable, onUnlock]);

  useEffect(() => {
    if (biometricEnabled && nativeBioAvailable && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      void triggerDeviceUnlock();
    }
  }, [biometricEnabled, nativeBioAvailable, triggerDeviceUnlock]);

  const handleDigit = (digit: string) => {
    if (pin.length >= expectedPin.length) return;
    const next = pin + digit;
    setPin(next);
    setError('');
    if (next.length === expectedPin.length) {
      if (next === expectedPin) {
        onUnlock();
      } else {
        setError('PIN tidak cocok, coba lagi');
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
    setError('');
  };

  const dotGapClass = expectedPin.length <= 4 ? 'gap-7' : 'gap-5';

  return (
    <div className="fixed inset-0 z-50 w-screen h-dvh bg-white dark:bg-[#0E1117] flex flex-col justify-between overflow-y-auto pt-[max(env(safe-area-inset-top),2.25rem)] pb-[max(env(safe-area-inset-bottom),1.75rem)] px-6 select-none">
      {/* Upper brand, greeting & PIN indicators */}
      <div className="w-full max-w-sm mx-auto flex-1 flex flex-col items-center justify-start pt-[clamp(3.25rem,11vh,6.5rem)] text-center">
        {/* Horizontal brand lockup */}
        <div className="flex items-center justify-center gap-2.5 mb-12">
          <AppLogo sizeClass="w-10 h-10" />
          <span className="text-[26px] font-bold tracking-tight text-blue-600 dark:text-blue-400">
            FinansialQuu
          </span>
        </div>

        <h1 className="text-[16px] font-semibold text-slate-900 dark:text-white tracking-tight">
          {greetingText}
        </h1>

        {pinEnabled ? (
          <div className="mt-7 flex flex-col items-center">
            <div className={`flex items-center justify-center ${dotGapClass}`}>
              {Array.from({ length: expectedPin.length }).map((_, i) => {
                const filled = i < pin.length;
                return (
                  <span
                    key={i}
                    className={`w-3 h-3 rounded-full transition-all duration-150 ${
                      filled
                        ? 'bg-blue-600 dark:bg-blue-400 scale-110'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  />
                );
              })}
            </div>

            <p
              className={`mt-7 min-h-5 text-[13px] font-medium ${
                error
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {error || (checkingBio ? 'Memverifikasi sidik jari...' : 'Masukkan PIN kamu')}
            </p>
          </div>
        ) : (
          <div className="mt-10 flex flex-col items-center gap-4">
            <button
              type="button"
              disabled={checkingBio}
              onClick={() => void triggerDeviceUnlock()}
              aria-label="Buka dengan Sidik Jari atau Pola HP"
              className="w-20 h-20 rounded-full bg-slate-100 dark:bg-white/[0.08] hover:bg-blue-50 dark:hover:bg-blue-950/40 active:scale-95 disabled:opacity-60 flex items-center justify-center text-blue-600 dark:text-blue-400 transition-all"
            >
              <Fingerprint className="w-9 h-9" />
            </button>
            <p
              className={`text-[13px] font-medium ${
                error
                  ? 'text-rose-500 dark:text-rose-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {error || (checkingBio ? 'Memverifikasi...' : 'Ketuk untuk sidik jari / pola HP')}
            </p>
            {!nativeBioAvailable && (
              <button
                type="button"
                onClick={onUnlock}
                className="mt-1 px-4 h-9 rounded-full border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
              >
                Lanjut di Mode Browser
              </button>
            )}
          </div>
        )}
      </div>

      {/* Bottom circular keypad & footer actions */}
      <div className="w-full max-w-[320px] mx-auto pt-4">
        {pinEnabled && (
          <div className="grid grid-cols-3 justify-items-center gap-y-4 gap-x-5">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => handleDigit(d)}
                className="w-[68px] h-[68px] rounded-full bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200/80 dark:hover:bg-white/[0.13] active:scale-95 text-[26px] font-medium text-slate-900 dark:text-white tabular-nums flex items-center justify-center transition-all"
              >
                {d}
              </button>
            ))}

            {biometricEnabled ? (
              <button
                type="button"
                disabled={checkingBio}
                onClick={() => void triggerDeviceUnlock()}
                aria-label="Buka dengan Sidik Jari atau Pola HP"
                className="w-[68px] h-[68px] rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.06] active:scale-95 disabled:opacity-50 flex items-center justify-center text-slate-800 dark:text-slate-100 transition-all"
              >
                <Fingerprint className="w-7 h-7 stroke-[1.75]" />
              </button>
            ) : (
              <div className="w-[68px] h-[68px]" />
            )}

            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="w-[68px] h-[68px] rounded-full bg-slate-100/90 dark:bg-white/[0.08] hover:bg-slate-200/80 dark:hover:bg-white/[0.13] active:scale-95 text-[26px] font-medium text-slate-900 dark:text-white tabular-nums flex items-center justify-center transition-all"
            >
              0
            </button>

            <button
              type="button"
              onClick={handleBackspace}
              aria-label="Hapus digit"
              className="w-[68px] h-[68px] rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.06] active:scale-95 flex items-center justify-center text-slate-800 dark:text-slate-100 transition-all"
            >
              <Delete className="w-6 h-6 stroke-[1.75]" />
            </button>
          </div>
        )}

        {/* Bottom footer links like SeaBank */}
        <div className="mt-7 flex items-center justify-center gap-6">
          {onSwitchAccount && (
            <>
              <button
                type="button"
                onClick={() => setShowSwitchConfirm(true)}
                className="text-[13px] font-semibold text-blue-600 dark:text-blue-400 active:opacity-70 py-1 px-2"
              >
                Ganti Akun
              </button>
              <span className="h-3.5 w-px bg-slate-200 dark:bg-slate-700" aria-hidden="true" />
            </>
          )}
          <button
            type="button"
            onClick={() => setShowForgotInfo(true)}
            className="text-[13px] font-semibold text-blue-600 dark:text-blue-400 active:opacity-70 py-1 px-2"
          >
            Lupa PIN?
          </button>
        </div>
      </div>

      {/* Lupa PIN info sheet */}
      {showForgotInfo && (
        <div className="fixed inset-0 z-60 bg-black/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#181C24] border border-slate-200/70 dark:border-white/10 p-5 space-y-3.5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-slate-900 dark:text-white">Lupa PIN?</h2>
              <button
                type="button"
                onClick={() => setShowForgotInfo(false)}
                aria-label="Tutup"
                className="p-1.5 rounded-full text-slate-400 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
              {biometricEnabled
                ? 'Kamu tetap bisa membuka aplikasi memakai sidik jari atau pola/PIN layar HP, lalu mengubah PIN baru di menu Pengaturan & PIN.'
                : 'Pilih Ganti Akun untuk masuk ulang menggunakan akunmu, lalu atur ulang PIN baru di menu Pengaturan & PIN.'}
            </p>
            <div className="flex flex-col gap-2 pt-1">
              {biometricEnabled && (
                <button
                  type="button"
                  onClick={() => {
                    setShowForgotInfo(false);
                    void triggerDeviceUnlock();
                  }}
                  className="w-full h-11 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold flex items-center justify-center gap-2"
                >
                  <Fingerprint className="w-4 h-4" />
                  Gunakan Sidik Jari / Pola HP
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowForgotInfo(false)}
                className="w-full h-10 rounded-2xl bg-slate-100 dark:bg-white/10 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Mengerti
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Ganti Akun */}
      {showSwitchConfirm && onSwitchAccount && (
        <div className="fixed inset-0 z-60 bg-black/40 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#181C24] border border-slate-200/70 dark:border-white/10 p-5 space-y-3.5 shadow-xl">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Ganti Akun?</h2>
            <p className="text-[13px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Kamu akan keluar ke halaman login. Catatan keuanganmu tetap tersimpan aman dan tidak dihapus.
            </p>
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setShowSwitchConfirm(false)}
                className="h-10 rounded-2xl bg-slate-100 dark:bg-white/10 text-sm font-semibold text-slate-700 dark:text-slate-200"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSwitchConfirm(false);
                  onSwitchAccount();
                }}
                className="h-10 rounded-2xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
              >
                Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

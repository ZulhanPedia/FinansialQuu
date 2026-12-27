import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Delete, Fingerprint, Lock } from 'lucide-react';
import {
  authenticateWithDeviceLock,
  isBiometricBridgeSupported,
} from '../services/biometricBridge';
import { AppLogo, FinderTrafficLights } from './AppLogo';

interface PinLockScreenProps {
  expectedPin: string;
  pinEnabled: boolean;
  biometricEnabled: boolean;
  userName: string;
  onUnlock: () => void;
}

export const PinLockScreen: React.FC<PinLockScreenProps> = ({
  expectedPin,
  pinEnabled,
  biometricEnabled,
  userName,
  onUnlock,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checkingBio, setCheckingBio] = useState(false);
  const autoTriggeredRef = useRef(false);
  const nativeBioAvailable = isBiometricBridgeSupported();

  const triggerDeviceUnlock = useCallback(async () => {
    if (!biometricEnabled || checkingBio) return;
    setError('');
    if (!nativeBioAvailable) {
      if (!pinEnabled) {
        setError('Sidik jari & pola layar HP tersedia di APK Android.');
        return;
      }
      setError('Sidik jari & pola layar HP hanya aktif di APK Android. Silakan masukkan PIN.');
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
  }, [biometricEnabled, checkingBio, nativeBioAvailable, onUnlock, pinEnabled]);

  useEffect(() => {
    if (biometricEnabled && nativeBioAvailable && !autoTriggeredRef.current) {
      autoTriggeredRef.current = true;
      void triggerDeviceUnlock();
    }
  }, [biometricEnabled, nativeBioAvailable, triggerDeviceUnlock]);

  const handleDigit = (digit: string) => {
    if (pin.length >= 6) return;
    const next = pin + digit;
    setPin(next);
    setError('');
    if (next.length === expectedPin.length) {
      if (next === expectedPin) {
        onUnlock();
      } else {
        setError('PIN tidak cocok, coba lagi.');
        setTimeout(() => setPin(''), 350);
      }
    }
  };

  const handleBackspace = () => {
    setPin((p) => p.slice(0, -1));
    setError('');
  };

  const subtitleText =
    biometricEnabled && pinEnabled
      ? `Buka dengan sidik jari, pola HP, atau PIN untuk catatan ${userName || 'Anda'}`
      : biometricEnabled
        ? `Gunakan sidik jari atau pola/PIN layar HP untuk catatan ${userName || 'Anda'}`
        : `Masukkan PIN untuk membuka catatan ${userName || 'Anda'}`;

  return (
    <div className="fixed inset-0 z-50 bg-[#ECEEF1] dark:bg-[#111318] flex flex-col items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#181B22] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden">
        <div className="h-11 px-4 flex items-center justify-between border-b border-black/[0.06] dark:border-white/[0.07] bg-slate-50/70 dark:bg-white/[0.02]">
          <FinderTrafficLights />
          <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
            FinansialQuu — Kunci Keamanan
          </span>
          <Lock className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
        </div>

        <div className="px-6 py-7 flex flex-col items-center text-center space-y-5">
          <AppLogo sizeClass="w-14 h-14" />

          <div>
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              FinansialQuu Terkunci
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{subtitleText}</p>
          </div>

          {biometricEnabled && (
            <button
              type="button"
              disabled={checkingBio}
              onClick={() => void triggerDeviceUnlock()}
              className="w-full h-12 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              <Fingerprint className="w-5 h-5" />
              {checkingBio ? 'Memverifikasi...' : 'Buka dengan Sidik Jari / Pola HP'}
            </button>
          )}

          {pinEnabled && (
            <>
              <div className="flex items-center gap-3 py-1">
                {Array.from({ length: expectedPin.length }).map((_, i) => (
                  <span
                    key={i}
                    className={`w-3.5 h-3.5 rounded-full border-2 transition-all ${
                      i < pin.length
                        ? 'bg-emerald-600 border-emerald-600 scale-110'
                        : 'bg-transparent border-slate-300 dark:border-slate-600'
                    }`}
                  />
                ))}
              </div>

              {error && <p className="text-xs font-medium text-rose-500">{error}</p>}

              <div className="grid grid-cols-3 gap-2.5 w-full pt-1">
                {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => handleDigit(d)}
                    className="h-13 rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 active:scale-95 text-lg font-bold text-slate-900 dark:text-white tabular-nums transition-all"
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
                    className="h-13 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 active:scale-95 flex items-center justify-center text-emerald-600 dark:text-emerald-400 transition-all"
                  >
                    <Fingerprint className="w-5 h-5" />
                  </button>
                ) : (
                  <div />
                )}
                <button
                  type="button"
                  onClick={() => handleDigit('0')}
                  className="h-13 rounded-2xl bg-slate-100 dark:bg-white/[0.06] hover:bg-emerald-50 dark:hover:bg-emerald-950/40 active:scale-95 text-lg font-bold text-slate-900 dark:text-white tabular-nums transition-all"
                >
                  0
                </button>
                <button
                  type="button"
                  onClick={handleBackspace}
                  aria-label="Hapus digit"
                  className="h-13 rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] hover:bg-rose-50 dark:hover:bg-rose-950/30 active:scale-95 flex items-center justify-center text-slate-600 dark:text-slate-300 transition-all"
                >
                  <Delete className="w-5 h-5" />
                </button>
              </div>
            </>
          )}

          {!pinEnabled && (
            <div className="space-y-2 w-full">
              {error && <p className="text-xs font-medium text-rose-500">{error}</p>}
              {!nativeBioAvailable && (
                <button
                  type="button"
                  onClick={onUnlock}
                  className="w-full h-10 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Lanjut di Mode Browser
                </button>
              )}
              <p className="text-[11px] text-slate-400 dark:text-slate-500">
                Jika jari kotor atau basah, pilih opsi pola/PIN layar HP pada jendela verifikasi.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  Fingerprint,
  Lock,
  Monitor,
  Moon,
  RotateCcw,
  Sun,
  Upload,
} from 'lucide-react';
import {
  checkBiometricAvailability,
  isBiometricBridgeSupported,
} from '../services/biometricBridge';
import { exportFinanceToExcel, importFinanceFromExcel } from '../services/excelExporter';
import { AppPreferences, FinanceState } from '../types/finance';
import { ConfirmModal } from './ConfirmModal';
import { ToggleSwitch } from './ToggleSwitch';

interface PreferencesSecurityViewProps {
  state: FinanceState;
  hasSafetyBackup?: boolean;
  onRestoreSafetyBackup?: () => void;
  onUpdatePreferences: (prefs: AppPreferences) => void;
  onRestoreJson: (nextState: FinanceState) => void;
  onResetEmpty: () => void;
  onLoadDemo: () => void;
}

export const PreferencesSecurityView: React.FC<PreferencesSecurityViewProps> = ({
  state,
  hasSafetyBackup = false,
  onRestoreSafetyBackup,
  onUpdatePreferences,
  onRestoreJson,
  onResetEmpty,
  onLoadDemo,
}) => {
  const { preferences } = state;
  const [userName, setUserName] = useState(preferences.userName);
  const [newPin, setNewPin] = useState(preferences.pinCode);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmMode, setConfirmMode] = useState<'empty' | 'demo' | null>(null);
  const [biometricHint, setBiometricHint] = useState<string>('');
  const [biometricSupported] = useState<boolean>(() => isBiometricBridgeSupported());
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    void checkBiometricAvailability().then((info) => {
      if (active) setBiometricHint(info.statusText);
    });
    return () => {
      active = false;
    };
  }, []);

  const savedPinValid = /^\d{4,6}$/.test((preferences.pinCode || '').trim());

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPin = newPin.replace(/\D/g, '').slice(0, 6);
    if (cleanedPin.length === 0) {
      const hadLocks = Boolean(preferences.pinEnabled || preferences.biometricEnabled);
      onUpdatePreferences({
        ...preferences,
        userName: userName.trim() || preferences.userName,
        pinCode: '',
        pinEnabled: false,
        biometricEnabled: false,
      });
      setNotice(
        hadLocks
          ? 'Kode PIN dihapus. Kunci Sidik Jari & PIN otomatis dinonaktifkan.'
          : 'Preferensi profil disimpan.'
      );
      return;
    }
    if (cleanedPin.length < 4) {
      setNotice('PIN kunci aplikasi minimal 4 digit angka (atau kosongkan untuk menonaktifkan kunci).');
      return;
    }
    onUpdatePreferences({
      ...preferences,
      userName: userName.trim() || preferences.userName,
      pinCode: cleanedPin,
    });
    setNotice('Preferensi profil & Kode PIN disimpan. Sakelar Sidik Jari dan PIN siap digunakan.');
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finansialquu-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setNotice('File cadangan JSON berhasil diunduh.');
  };

  const handleExportCsv = () => {
    const headers = ['ID', 'Tanggal', 'Waktu', 'Tipe', 'Judul', 'Metode', 'Kategori', 'Dompet', 'Tujuan', 'Nominal', 'Catatan'];
    const rows = state.transactions.map((tx) => {
      const cat = state.categories.find((c) => c.id === tx.categoryId)?.name || tx.categoryId;
      const wal = state.wallets.find((w) => w.id === tx.walletId)?.name || tx.walletId;
      const toWal = tx.toWalletId
        ? state.wallets.find((w) => w.id === tx.toWalletId)?.name || tx.toWalletId
        : '';
      return [
        tx.id,
        tx.date,
        tx.time,
        tx.type,
        `"${(tx.title || '').replace(/"/g, '""')}"`,
        `"${(tx.paymentMethod || '').replace(/"/g, '""')}"`,
        `"${cat.replace(/"/g, '""')}"`,
        `"${wal.replace(/"/g, '""')}"`,
        `"${toWal.replace(/"/g, '""')}"`,
        tx.amount,
        `"${(tx.note || '').replace(/"/g, '""')}"`,
      ].join(',');
    });
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `finansialquu-transaksi-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
    setNotice('File CSV transaksi berhasil diekspor.');
  };

  const handleExportExcel = async () => {
    try {
      const res = await exportFinanceToExcel(state);
      setNotice(res.message);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal membuat file Excel (.xlsx).');
    }
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const isExcel =
        file.name.toLowerCase().endsWith('.xlsx') ||
        file.type === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
      if (isExcel) {
        const restored = await importFinanceFromExcel(file, state);
        onRestoreJson(restored);
        setNotice(
          `Data berhasil dipulihkan dari Excel (${restored.transactions.length} transaksi, ${restored.wallets.length} dompet).`
        );
        return;
      }
      const text = await file.text();
      const parsed = JSON.parse(text) as FinanceState;
      if (!Array.isArray(parsed.wallets) || !Array.isArray(parsed.transactions)) {
        setNotice('Format file JSON tidak valid.');
        return;
      }
      onRestoreJson(parsed);
      setNotice('Data berhasil dipulihkan dari file backup JSON.');
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Gagal membaca file cadangan.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          Pengaturan & PIN
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Atur PIN kunci aplikasi, tanggal gajian, tampilan, dan cadangan
        </p>
      </div>

      {notice && (
        <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-xs font-medium text-blue-800 dark:text-blue-300">
          {notice}
        </div>
      )}

      {/* Profile, Payday & PIN */}
      <form
        onSubmit={handleSaveProfile}
        className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3"
      >
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Profil, Tanggal Awal Bulan & PIN
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Nama Pengguna
            </label>
            <input
              type="text"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Tanggal Awal Hitung Bulanan (Gajian)
            </label>
            <select
              value={preferences.paydayStartDay}
              onChange={(e) =>
                onUpdatePreferences({
                  ...preferences,
                  paydayStartDay: Number(e.target.value),
                })
              }
              className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
            >
              {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => (
                <option key={d} value={d}>
                  Tanggal {d} setiap bulan
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Fingerprint className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  Sidik Jari / Pola Layar HP
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug">
                  Terkunci otomatis setelah 30 detik di latar belakang. Cadangan: pola/PIN HP.
                </p>
                {biometricHint && (
                  <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400 mt-0.5">
                    {biometricHint}
                  </p>
                )}
              </div>
            </div>
            <ToggleSwitch
              checked={savedPinValid && Boolean(preferences.biometricEnabled)}
              ariaLabel="Kunci Sidik Jari dan Pola Layar HP"
              onChange={(nextChecked) => {
                if (!nextChecked) {
                  onUpdatePreferences({
                    ...preferences,
                    biometricEnabled: false,
                  });
                  setNotice('Kunci sidik jari & pola HP dinonaktifkan.');
                  return;
                }
                if (!savedPinValid) {
                  setNotice(
                    'Atur dan simpan Kode PIN (4–6 digit) terlebih dahulu sebelum mengaktifkan Sidik Jari / Pola Layar HP.'
                  );
                  return;
                }
                if (!biometricSupported) {
                  onUpdatePreferences({
                    ...preferences,
                    biometricEnabled: true,
                  });
                  setNotice(
                    'Pengaturan disimpan. Di HP Android (APK), kunci sidik jari & pola layar akan aktif otomatis setelah 30 detik.'
                  );
                  return;
                }
                void checkBiometricAvailability().then((info) => {
                  setBiometricHint(info.statusText);
                  if (!info.available) {
                    setNotice(
                      'Aktifkan sidik jari atau pola/PIN layar di Pengaturan HP Android terlebih dahulu.'
                    );
                    return;
                  }
                  onUpdatePreferences({
                    ...preferences,
                    biometricEnabled: true,
                  });
                  setNotice('Kunci sidik jari & pola layar HP diaktifkan (jeda 30 detik).');
                });
              }}
            />
          </div>

          <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Lock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  Kunci Aplikasi dengan PIN
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Terkunci otomatis setelah 30 detik di latar belakang
                </p>
              </div>
            </div>
            <ToggleSwitch
              checked={savedPinValid && preferences.pinEnabled}
              ariaLabel="Kunci Aplikasi dengan PIN"
              onChange={(nextChecked) => {
                if (nextChecked && !savedPinValid) {
                  setNotice(
                    'Atur dan simpan Kode PIN (4–6 digit) terlebih dahulu sebelum mengaktifkan Kunci Aplikasi.'
                  );
                  return;
                }
                onUpdatePreferences({
                  ...preferences,
                  pinEnabled: nextChecked,
                });
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Kode PIN (4–6 Digit)
            </label>
            <input
              type="password"
              inputMode="numeric"
              maxLength={6}
              value={newPin}
              placeholder="Contoh: 1234"
              onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
              className="w-full max-w-xs h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-mono tracking-widest"
            />
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
              {savedPinValid
                ? 'PIN tersimpan. Sakelar Sidik Jari dan Kunci PIN siap diaktifkan.'
                : 'Wajib diisi dan tekan "Simpan Perubahan" sebelum mengaktifkan Sidik Jari atau Kunci PIN.'}
            </p>
          </div>
        </div>

        <button
          type="submit"
          className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold"
        >
          Simpan Perubahan
        </button>
      </form>

      {/* Theme */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-2.5">
        <div>
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Tema Tampilan
          </h2>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-0.5">
            Default mengikuti tema gelap/terang perangkat Anda.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 max-w-md">
          {([
            { id: 'system', label: 'Sistem HP', Icon: Monitor },
            { id: 'light', label: 'Terang', Icon: Sun },
            { id: 'dark', label: 'Gelap', Icon: Moon },
          ] as const).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => onUpdatePreferences({ ...preferences, theme: id })}
              className={`h-10 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                preferences.theme === id
                  ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-400'
                  : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* Backup & Reset */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Simpan Cadangan &amp; Kelola Data
        </h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5 text-blue-600" />
            Simpan File Cadangan
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5"
          >
            <Upload className="w-3.5 h-3.5 text-blue-600" />
            Kembalikan (JSON / Excel)
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.xlsx,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={(e) => void handleImportFile(e)}
            className="hidden"
          />

          {hasSafetyBackup && onRestoreSafetyBackup && (
            <button
              type="button"
              onClick={() => {
                onRestoreSafetyBackup();
                setNotice('Data sebelumnya berhasil dikembalikan dari cadangan otomatis.');
              }}
              className="px-3 py-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Kembalikan Data Sebelumnya
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleExportExcel()}
            className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-[#1B8A4B] dark:text-emerald-400 flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Unduh Excel (.xlsx) 7 Tab
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-zinc-500" />
            Unduh CSV Transaksi
          </button>
        </div>

        <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setConfirmMode('empty')}
            className="px-3 py-2 rounded-xl bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-xs font-semibold flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Hapus Semua Catatan
          </button>
          <button
            type="button"
            onClick={() => setConfirmMode('demo')}
            className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-semibold"
          >
            Isi Contoh Data
          </button>
        </div>
      </section>

      <ConfirmModal
        open={confirmMode !== null}
        title={
          confirmMode === 'empty'
            ? 'Hapus Semua Catatan?'
            : 'Isi Contoh Data?'
        }
        description={
          confirmMode === 'empty'
            ? 'Semua catatan pemasukan, pengeluaran, target tabungan, dan utang akan dikosongkan ke Rp 0.'
            : 'Data saat ini akan diganti sementara dengan contoh transaksi supaya Anda bisa melihat contoh tampilan grafik.'
        }
        confirmLabel={confirmMode === 'empty' ? 'Ya, Hapus Semua' : 'Muat Contoh'}
        destructive={confirmMode === 'empty'}
        onCancel={() => setConfirmMode(null)}
        onConfirm={() => {
          if (confirmMode === 'empty') onResetEmpty();
          if (confirmMode === 'demo') onLoadDemo();
          setConfirmMode(null);
          setNotice(
            confirmMode === 'empty'
              ? 'Semua catatan berhasil dikosongkan.'
              : 'Contoh data berhasil dimuat.'
          );
        }}
      />
    </div>
  );
};

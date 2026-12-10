import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  PlugZap,
  XCircle,
} from 'lucide-react';
import { FINANSIALKU_APPS_SCRIPT } from '../services/appsScriptCode';
import { pingAppsScript } from '../services/syncService';
import { SyncConfig } from '../types/finance';

interface SpreadsheetSetupViewProps {
  syncConfig: SyncConfig;
  onSaveConfig: (next: SyncConfig) => void;
}

export const SpreadsheetSetupView: React.FC<SpreadsheetSetupViewProps> = ({
  syncConfig,
  onSaveConfig,
}) => {
  const [webAppUrl, setWebAppUrl] = useState(syncConfig.webAppUrl);
  const [secretPin, setSecretPin] = useState(syncConfig.secretPin);
  const [autoSyncOnSave, setAutoSyncOnSave] = useState(
    syncConfig.webAppUrl ? syncConfig.autoSyncOnSave : true
  );
  const [copied, setCopied] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{
    ok: boolean;
    message: string;
    spreadsheetUrl?: string;
  } | null>(null);

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(FINANSIALKU_APPS_SCRIPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      ...syncConfig,
      webAppUrl: webAppUrl.trim(),
      secretPin: secretPin.trim(),
      autoSyncOnSave,
    });
    setTestResult({
      ok: true,
      message: 'Konfigurasi koneksi berhasil disimpan.',
      spreadsheetUrl: syncConfig.spreadsheetUrl,
    });
  };

  const handleTest = async () => {
    setTesting(true);
    setTestResult(null);
    const nextCfg: SyncConfig = {
      ...syncConfig,
      webAppUrl: webAppUrl.trim(),
      secretPin: secretPin.trim(),
      autoSyncOnSave,
    };
    const res = await pingAppsScript(nextCfg);
    setTesting(false);
    if (res.ok) {
      onSaveConfig({
        ...nextCfg,
        spreadsheetUrl: res.spreadsheetUrl || nextCfg.spreadsheetUrl,
      });
      setTestResult({
        ok: true,
        message: `Terhubung ke "${res.spreadsheetName || 'Google Spreadsheet'}". Semua 7 tab otomatis disiapkan.`,
        spreadsheetUrl: res.spreadsheetUrl,
      });
    } else {
      setTestResult({
        ok: false,
        message: res.error || 'Koneksi gagal. Periksa URL Web App dan PIN.',
      });
    }
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
          Koneksi Spreadsheet Pribadi
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Simpan seluruh data keuangan ke Google Spreadsheet pribadi Anda tanpa login Google di APK
        </p>
      </div>

      {/* Step by step Wizard */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-4">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Panduan Pemasangan (Sekali Saja, 2 Menit)
        </h2>
        <ol className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-400 list-decimal list-inside leading-relaxed">
          <li>
            Buat Google Spreadsheet kosong baru di Google Drive pribadi Anda.
          </li>
          <li>
            Buka menu <strong className="text-zinc-900 dark:text-zinc-200">Ekstensi → Apps Script</strong>, lalu tempel kode jembatan Finansialku di bawah ini.
          </li>
          <li>
            Pastikan nilai <code className="font-mono text-[#1B8A4B]">SECRET_PIN</code> di dalam script sama dengan PIN Keamanan di form bawah.
          </li>
          <li>
            Klik <strong className="text-zinc-900 dark:text-zinc-200">Terapkan (Deploy) → Deployment Baru → Aplikasi Web</strong>. Setel <em>Execute as</em>: <strong className="text-zinc-900 dark:text-zinc-200">Saya (Me)</strong> dan <em>Who has access</em>: <strong className="text-zinc-900 dark:text-zinc-200">Siapa saja (Anyone)</strong>.
          </li>
          <li>
            Salin <strong>URL Web App</strong> yang muncul, tempel di bawah, lalu tekan <strong>Tes Koneksi</strong>. Semua tab (Transaksi, Dompet, Tabungan, Anggaran, Rutin, Utang, Kategori) otomatis dibuatkan!
          </li>
        </ol>

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            onClick={handleCopyCode}
            className="px-4 py-2.5 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap"
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? 'Kode Apps Script Tersalin' : 'Salin Kode Apps Script (.gs)'}
          </button>

          <button
            type="button"
            onClick={() => setShowCode((v) => !v)}
            className="px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 whitespace-nowrap"
          >
            {showCode ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            {showCode ? 'Sembunyikan Kode' : 'Lihat Kode Script'}
          </button>
        </div>

        {showCode && (
          <pre className="p-4 rounded-xl bg-zinc-950 text-emerald-300 text-[11px] font-mono overflow-x-auto max-h-72 leading-relaxed">
            {FINANSIALKU_APPS_SCRIPT}
          </pre>
        )}
      </section>

      {/* Form Input URL & PIN */}
      <form
        onSubmit={handleSave}
        className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-4"
      >
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Konfigurasi Endpoint Spreadsheet Anda
        </h2>

        <div className="space-y-3">
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              URL Web App Google Apps Script
            </label>
            <input
              type="url"
              value={webAppUrl}
              onChange={(e) => setWebAppUrl(e.target.value)}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              PIN Keamanan Script (SECRET_PIN)
            </label>
            <input
              type="text"
              value={secretPin}
              onChange={(e) => setSecretPin(e.target.value)}
              placeholder="Masukkan PIN pribadi Anda"
              className="w-full max-w-xs h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-mono text-zinc-900 dark:text-zinc-100"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 pt-1">
            <input
              type="checkbox"
              checked={autoSyncOnSave}
              onChange={(e) => setAutoSyncOnSave(e.target.checked)}
              className="w-4 h-4 accent-[#1B8A4B]"
            />
            Coba kirim otomatis ke Spreadsheet setiap kali menyimpan transaksi baru (jika online)
          </label>
        </div>

        {testResult && (
          <div
            className={`p-3.5 rounded-xl border text-xs flex items-start gap-2.5 ${
              testResult.ok
                ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-700 dark:text-red-300'
            }`}
          >
            {testResult.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <p className="font-medium">{testResult.message}</p>
              {testResult.spreadsheetUrl && (
                <a
                  href={testResult.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold underline"
                >
                  Buka File Spreadsheet <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold"
          >
            Simpan Pengaturan
          </button>
          <button
            type="button"
            onClick={handleTest}
            disabled={testing}
            className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5"
          >
            <PlugZap className="w-4 h-4 text-[#1B8A4B]" />
            {testing ? 'Menghubungkan...' : 'Tes Koneksi'}
          </button>
        </div>
      </form>
    </div>
  );
};

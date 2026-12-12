import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  CloudUpload,
  Copy,
  ExternalLink,
  RefreshCw,
  Settings,
} from 'lucide-react';
import { FINANSIALKU_APPS_SCRIPT } from '../services/appsScriptCode';
import { pingAppsScript } from '../services/syncService';
import { SyncConfig, SyncQueueItem } from '../types/finance';
import { ConfirmModal } from './ConfirmModal';

interface SyncCenterViewProps {
  syncConfig: SyncConfig;
  syncQueue: SyncQueueItem[];
  isSyncing: boolean;
  onPushNow: () => void;
  onPullNow: () => void;
  onSaveConfig: (next: SyncConfig) => void;
}

export const SyncCenterView: React.FC<SyncCenterViewProps> = ({
  syncConfig,
  syncQueue,
  isSyncing,
  onPushNow,
  onPullNow,
  onSaveConfig,
}) => {
  const hasUrl = Boolean(syncConfig.webAppUrl.trim());
  const isConnected = Boolean(
    hasUrl &&
      (syncConfig.connectionVerified ||
        syncConfig.spreadsheetUrl ||
        syncConfig.lastSyncAt)
  );

  const [confirmPull, setConfirmPull] = useState(false);
  const [showSetup, setShowSetup] = useState(!isConnected);
  const [showGuide, setShowGuide] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [copied, setCopied] = useState(false);

  const [webAppUrl, setWebAppUrl] = useState(syncConfig.webAppUrl);
  const [secretPin, setSecretPin] = useState(syncConfig.secretPin);
  const [autoSyncOnSave, setAutoSyncOnSave] = useState(
    syncConfig.webAppUrl ? syncConfig.autoSyncOnSave : true
  );
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<{
    status: 'connected' | 'warning' | 'cleared';
    message: string;
    hasGeminiKey?: boolean;
    aiProviders?: string[];
  } | null>(null);

  const isFormDirty =
    webAppUrl.trim() !== syncConfig.webAppUrl.trim() ||
    secretPin.trim() !== syncConfig.secretPin.trim() ||
    autoSyncOnSave !== syncConfig.autoSyncOnSave;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(FINANSIALKU_APPS_SCRIPT);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedUrl = webAppUrl.replace(/\s+/g, '').trim();
    const cleanedPin = secretPin.trim();
    if (cleanedUrl !== webAppUrl) {
      setWebAppUrl(cleanedUrl);
    }

    if (!cleanedUrl) {
      onSaveConfig({
        ...syncConfig,
        webAppUrl: '',
        secretPin: cleanedPin,
        spreadsheetUrl: '',
        spreadsheetName: undefined,
        connectionVerified: false,
        autoSyncOnSave,
      });
      setSaveState({
        status: 'cleared',
        message: 'URL Web App dikosongkan. Koneksi Google Sheets dinonaktifkan.',
      });
      return;
    }

    if (!cleanedUrl.startsWith('https://script.google.com/')) {
      setSaveState({
        status: 'warning',
        message: 'URL harus berawalan https://script.google.com/...',
      });
      return;
    }

    setSaving(true);
    setSaveState(null);

    const draftCfg: SyncConfig = {
      ...syncConfig,
      webAppUrl: cleanedUrl,
      secretPin: cleanedPin,
      autoSyncOnSave,
    };

    const res = await pingAppsScript(draftCfg);
    setSaving(false);

    if (res.ok) {
      onSaveConfig({
        ...draftCfg,
        spreadsheetUrl: res.spreadsheetUrl || draftCfg.spreadsheetUrl,
        spreadsheetName: res.spreadsheetName || draftCfg.spreadsheetName,
        connectionVerified: true,
      });
      setSaveState({
        status: 'connected',
        hasGeminiKey: res.hasGeminiKey,
        aiProviders: res.aiProviders,
        message: `Spreadsheet "${res.spreadsheetName || 'Google Sheets'}" berhasil terhubung & disimpan.`,
      });
    } else {
      onSaveConfig({
        ...draftCfg,
        connectionVerified: false,
      });
      setSaveState({
        status: 'warning',
        message:
          res.error ||
          'Pengaturan disimpan, tetapi gagal terhubung ke Spreadsheet. Periksa URL Web App & PIN.',
      });
    }
  };

  const showConnectedHighlight =
    (saveState?.status === 'connected' || isConnected) && !isFormDirty;

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Google Sheets
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Kirim, ambil data &amp; atur koneksi spreadsheet pribadi
          </p>
        </div>

        {syncConfig.spreadsheetUrl && (
          <a
            href={syncConfig.spreadsheetUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#1B8A4B] dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            Buka Sheets <ExternalLink className="w-3.5 h-3.5" />
          </a>
        )}
      </div>

      {/* Ringkasan Sambungan & Indikator Status Terhubung */}
      <section
        className={`rounded-2xl border p-4 space-y-3 transition-colors ${
          isConnected
            ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-300 dark:border-emerald-800/80'
            : hasUrl
              ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800/80'
              : 'bg-white dark:bg-zinc-900 border-zinc-200/80 dark:border-zinc-800'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                  isConnected
                    ? 'bg-emerald-600 text-white'
                    : hasUrl
                      ? 'bg-amber-500 text-white'
                      : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    isConnected
                      ? 'bg-emerald-200 animate-pulse'
                      : hasUrl
                        ? 'bg-amber-100'
                        : 'bg-zinc-500'
                  }`}
                />
                {isConnected
                  ? 'Terhubung'
                  : hasUrl
                    ? 'Menunggu Verifikasi'
                    : 'Belum Terhubung'}
              </span>

              {isConnected && syncConfig.spreadsheetName && (
                <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 truncate">
                  {syncConfig.spreadsheetName}
                </span>
              )}
            </div>

            <p className="text-[11px] text-zinc-600 dark:text-zinc-400 tabular-nums">
              Terakhir kirim:{' '}
              {syncConfig.lastSyncAt
                ? new Date(syncConfig.lastSyncAt).toLocaleString('id-ID', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })
                : 'Belum pernah'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setShowSetup((v) => !v)}
            className="px-3 py-1.5 rounded-xl bg-white/90 dark:bg-zinc-900/90 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Settings className="w-3.5 h-3.5" />
            {showSetup ? 'Tutup Atur' : 'Atur Koneksi'}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => {
              if (!hasUrl) {
                setShowSetup(true);
              } else {
                onPushNow();
              }
            }}
            className="h-10 px-4 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2"
          >
            {isSyncing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <CloudUpload className="w-4 h-4" />
            )}
            {hasUrl
              ? syncQueue.length > 0
                ? `Kirim Data (${syncQueue.length})`
                : 'Kirim Data ke Sheets'
              : 'Hubungkan Dulu'}
          </button>

          <button
            type="button"
            disabled={isSyncing || !hasUrl}
            onClick={() => setConfirmPull(true)}
            className="h-10 px-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 text-zinc-800 dark:text-zinc-200 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <CloudDownload className="w-4 h-4" />
            Ambil Data dari Sheets
          </button>
        </div>
      </section>

      {/* Panel Koneksi & Kode Apps Script (Gabungan dalam 1 menu) */}
      {showSetup && (
        <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Koneksi &amp; Kode Apps Script
            </h2>
            <button
              type="button"
              onClick={() => setShowGuide((v) => !v)}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1"
            >
              {showGuide ? 'Sembunyikan Panduan' : 'Panduan Singkat'}
              {showGuide ? (
                <ChevronUp className="w-3.5 h-3.5" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {showGuide && (
            <ol className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 space-y-1.5 text-[11px] text-zinc-600 dark:text-zinc-300 list-decimal list-inside leading-relaxed">
              <li>Buat Spreadsheet baru, lalu buka menu Ekstensi → Apps Script.</li>
              <li>Salin kode di bawah, tempel ke Kode.gs, lalu Simpan.</li>
              <li>Pastikan SECRET_PIN sama dengan PIN di form bawah.</li>
              <li>
                Klik Terapkan → Deployment Baru → Aplikasi Web → <strong>Jalankan sebagai: Saya</strong> →{' '}
                <strong>Yang memiliki akses: Siapa saja (Anyone)</strong> (wajib, jangan "Hanya saya").
              </li>
              <li>Salin URL Web App yang berakhiran <code className="font-mono">/exec</code>, tempel di bawah, lalu klik Simpan Pengaturan.</li>
              <li>
                Opsional AI: tambahkan <code className="font-mono">GEMINI_API_KEY</code>,{' '}
                <code className="font-mono">OPENAI_API_KEY</code>,{' '}
                <code className="font-mono">ANTHROPIC_API_KEY</code>, atau{' '}
                <code className="font-mono">AI_API_KEY</code> di <strong>Project Settings → Script Properties</strong>.
              </li>
            </ol>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyCode}
              className="px-3.5 py-2 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Kode Tersalin' : 'Salin Kode Script (.gs)'}
            </button>

            <button
              type="button"
              onClick={() => setShowCode((v) => !v)}
              className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1 whitespace-nowrap"
            >
              {showCode ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {showCode ? 'Tutup Kode' : 'Lihat Kode'}
            </button>
          </div>

          {showCode && (
            <pre className="p-3 rounded-xl bg-zinc-950 text-emerald-300 text-[11px] font-mono overflow-x-auto max-h-60 leading-relaxed">
              {FINANSIALKU_APPS_SCRIPT}
            </pre>
          )}

          <form
            onSubmit={handleSave}
            className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800"
          >
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                URL Web App Apps Script
              </label>
              <input
                type="url"
                value={webAppUrl}
                onChange={(e) => {
                  setWebAppUrl(e.target.value);
                  if (saveState) setSaveState(null);
                }}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-900 dark:text-zinc-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  PIN Keamanan (SECRET_PIN)
                </label>
                <input
                  type="text"
                  value={secretPin}
                  onChange={(e) => {
                    setSecretPin(e.target.value);
                    if (saveState) setSaveState(null);
                  }}
                  placeholder="FIN2026"
                  className="w-full h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 h-10">
                <input
                  type="checkbox"
                  checked={autoSyncOnSave}
                  onChange={(e) => setAutoSyncOnSave(e.target.checked)}
                  className="w-4 h-4 accent-[#1B8A4B]"
                />
                Kirim otomatis saat simpan catatan
              </label>
            </div>

            {saveState && (
              <div
                className={`p-3 rounded-xl border text-xs flex items-start gap-2 ${
                  saveState.status === 'connected'
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                    : saveState.status === 'warning'
                      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200'
                      : 'bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300'
                }`}
              >
                {saveState.status === 'connected' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <div className="space-y-0.5 min-w-0">
                  <p className="font-semibold leading-snug">{saveState.message}</p>
                  {saveState.status === 'connected' && saveState.hasGeminiKey !== undefined && (
                    <p className="text-[11px] opacity-90">
                      {saveState.hasGeminiKey
                        ? `API Key AI terdeteksi (${saveState.aiProviders?.length ? saveState.aiProviders.join(', ') : 'Aktif'}) untuk Scan Struk & Catat Cepat.`
                        : 'API Key AI belum diisi di Script Properties Apps Script (opsional: Gemini, ChatGPT, atau Claude).'}
                    </p>
                  )}
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-0.5">
              <button
                type="submit"
                disabled={saving}
                className={`px-4 py-2.5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                  showConnectedHighlight
                    ? 'bg-[#1B8A4B] hover:bg-[#15733E]'
                    : 'bg-blue-600 hover:bg-blue-700'
                }`}
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    Menyimpan &amp; Menghubungkan...
                  </>
                ) : showConnectedHighlight ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Tersimpan &amp; Terhubung
                  </>
                ) : (
                  'Simpan Pengaturan'
                )}
              </button>
            </div>
          </form>
        </section>
      )}

      <ConfirmModal
        open={confirmPull}
        title="Ambil Data dari Google Sheets?"
        description="Data lokal di perangkat akan digantikan dengan data terbaru yang tersimpan di Google Spreadsheet Anda."
        confirmLabel="Ya, Ambil Data"
        onCancel={() => setConfirmPull(false)}
        onConfirm={() => {
          setConfirmPull(false);
          onPullNow();
        }}
      />
    </div>
  );
};

import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  CloudUpload,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  Settings,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { DEFAULT_MASTER_SHEETS_URL } from '../data/defaultData';
import {
  FINANSIALKU_APPS_SCRIPT,
  getMasterAppsScriptCode,
} from '../services/appsScriptCode';
import { downloadAppsScriptCodeFile } from '../services/excelExporter';
import { isPreviewWebEnvironment } from '../services/githubUpdater';
import {
  buildSyncUserFromPreferences,
  pingAppsScript,
  resolveEffectiveEndpoint,
} from '../services/syncService';
import {
  AppPreferences,
  SheetsSyncMode,
  SyncConfig,
  SyncQueueItem,
} from '../types/finance';
import { ConfirmModal } from './ConfirmModal';

interface SyncCenterViewProps {
  syncConfig: SyncConfig;
  preferences: AppPreferences;
  syncQueue: SyncQueueItem[];
  isSyncing: boolean;
  onPushNow: () => void;
  onPullNow: () => void;
  onExportExcel?: () => void;
  onNotify?: (message: string) => void;
  onSaveConfig: (next: SyncConfig) => void;
}

export const SyncCenterView: React.FC<SyncCenterViewProps> = ({
  syncConfig,
  preferences,
  syncQueue,
  isSyncing,
  onPushNow,
  onPullNow,
  onExportExcel,
  onNotify,
  onSaveConfig,
}) => {
  const initialMode: SheetsSyncMode =
    syncConfig.mode === 'custom' ? 'custom' : 'default_master';
  const [selectedMode, setSelectedMode] = useState<SheetsSyncMode>(initialMode);

  const effectiveEndpoint = resolveEffectiveEndpoint({
    ...syncConfig,
    mode: selectedMode,
  });
  const activeEndpoint = resolveEffectiveEndpoint(syncConfig);
  const hasUrl = activeEndpoint.isConfigured;
  const isConnected = Boolean(
    hasUrl &&
      (syncConfig.connectionVerified ||
        syncConfig.spreadsheetUrl ||
        syncConfig.lastSyncAt)
  );

  const isPreviewAdmin =
    import.meta.env.VITE_BUILD_TARGET !== 'apk' && isPreviewWebEnvironment();
  const hasBuiltinMasterUrl = Boolean(
    DEFAULT_MASTER_SHEETS_URL && DEFAULT_MASTER_SHEETS_URL.startsWith('https://script.google.com/')
  );

  const [confirmPull, setConfirmPull] = useState(false);
  const [showSetup, setShowSetup] = useState(
    !isConnected || (!hasBuiltinMasterUrl && isPreviewAdmin)
  );
  const [showGuide, setShowGuide] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const [copiedPersonal, setCopiedPersonal] = useState(false);
  const [copiedMaster, setCopiedMaster] = useState(false);
  const [downloadedCodeMsg, setDownloadedCodeMsg] = useState<string | null>(null);

  const [masterWebAppUrl, setMasterWebAppUrl] = useState(
    syncConfig.masterWebAppUrl || DEFAULT_MASTER_SHEETS_URL
  );
  const [webAppUrl, setWebAppUrl] = useState(syncConfig.webAppUrl);
  const [secretPin, setSecretPin] = useState(syncConfig.secretPin);
  const [autoSyncOnSave, setAutoSyncOnSave] = useState(
    hasUrl ? syncConfig.autoSyncOnSave : true
  );
  const [saving, setSaving] = useState(false);
  const [saveState, setSaveState] = useState<{
    status: 'connected' | 'warning' | 'cleared';
    message: string;
    hasGeminiKey?: boolean;
    aiProviders?: string[];
  } | null>(null);

  useEffect(() => {
    setSelectedMode(syncConfig.mode === 'custom' ? 'custom' : 'default_master');
    setMasterWebAppUrl(syncConfig.masterWebAppUrl || DEFAULT_MASTER_SHEETS_URL);
    setWebAppUrl(syncConfig.webAppUrl);
    setSecretPin(syncConfig.secretPin);
    setAutoSyncOnSave(syncConfig.autoSyncOnSave);
  }, [syncConfig]);

  const userCredentials = buildSyncUserFromPreferences(preferences);
  const masterCode =
    import.meta.env.VITE_BUILD_TARGET !== 'apk' && isPreviewAdmin
      ? getMasterAppsScriptCode()
      : '';

  const isFormDirty =
    selectedMode !== (syncConfig.mode === 'custom' ? 'custom' : 'default_master') ||
    (selectedMode === 'default_master'
      ? isPreviewAdmin &&
        masterWebAppUrl.trim() !== (syncConfig.masterWebAppUrl || DEFAULT_MASTER_SHEETS_URL).trim()
      : webAppUrl.trim() !== syncConfig.webAppUrl.trim() ||
        secretPin.trim() !== syncConfig.secretPin.trim()) ||
    autoSyncOnSave !== syncConfig.autoSyncOnSave;

  const handleCopyPersonalCode = async () => {
    try {
      await navigator.clipboard.writeText(FINANSIALKU_APPS_SCRIPT);
      setCopiedPersonal(true);
      setTimeout(() => setCopiedPersonal(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleCopyMasterCode = async () => {
    try {
      await navigator.clipboard.writeText(masterCode);
      setCopiedMaster(true);
      setTimeout(() => setCopiedMaster(false), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadCodeJs = async (code: string, fileName: string) => {
    try {
      const res = await downloadAppsScriptCodeFile(code, fileName);
      setDownloadedCodeMsg(res.message);
      onNotify?.(res.message);
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Gagal mengunduh file ${fileName}.`;
      setDownloadedCodeMsg(msg);
      onNotify?.(msg);
    }
  };

  const handleSwitchMode = (nextMode: SheetsSyncMode) => {
    setSelectedMode(nextMode);
    setSaveState(null);
    setShowCode(false);
    setShowGuide(false);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveState(null);

    if (selectedMode === 'default_master') {
      const cleanedMasterUrl = (
        isPreviewAdmin
          ? masterWebAppUrl || DEFAULT_MASTER_SHEETS_URL
          : DEFAULT_MASTER_SHEETS_URL
      )
        .replace(/\s+/g, '')
        .trim();

      if (isPreviewAdmin && cleanedMasterUrl !== masterWebAppUrl) {
        setMasterWebAppUrl(cleanedMasterUrl);
      }

      if (!cleanedMasterUrl) {
        onSaveConfig({
          ...syncConfig,
          mode: 'default_master',
          masterWebAppUrl: '',
          spreadsheetUrl: '',
          spreadsheetName: undefined,
          connectionVerified: false,
          autoSyncOnSave,
        });
        setSaveState({
          status: 'cleared',
          message: 'URL Spreadsheet Induk dikosongkan. Mode otomatis menunggu URL /exec induk.',
        });
        return;
      }

      if (!cleanedMasterUrl.startsWith('https://script.google.com/')) {
        setSaveState({
          status: 'warning',
          message: 'URL Spreadsheet Induk harus berawalan https://script.google.com/...',
        });
        return;
      }

      setSaving(true);
      const draftCfg: SyncConfig = {
        ...syncConfig,
        mode: 'default_master',
        masterWebAppUrl: cleanedMasterUrl,
        autoSyncOnSave,
      };
      const res = await pingAppsScript(draftCfg, userCredentials);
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
          message: res.user
            ? `Terhubung ke ruangan pribadi "${res.spreadsheetName || '@' + res.user.username}".`
            : `Spreadsheet Induk "${res.spreadsheetName || 'Master'}" aktif! Ruangan 7 tab otomatis dibuat saat kirim data pertama.`,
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
            'Pengaturan mode Bawaan disimpan, tetapi gagal menghubungi Spreadsheet Induk.',
        });
      }
      return;
    }

    // Mode Spreadsheet Pribadi (custom)
    const cleanedUrl = webAppUrl.replace(/\s+/g, '').trim();
    const cleanedPin = secretPin.trim();
    if (cleanedUrl !== webAppUrl) {
      setWebAppUrl(cleanedUrl);
    }

    if (!cleanedUrl) {
      onSaveConfig({
        ...syncConfig,
        mode: 'custom',
        webAppUrl: '',
        secretPin: cleanedPin,
        spreadsheetUrl: '',
        spreadsheetName: undefined,
        connectionVerified: false,
        autoSyncOnSave,
      });
      setSaveState({
        status: 'cleared',
        message: 'URL Web App pribadi dikosongkan.',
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
    const draftCfg: SyncConfig = {
      ...syncConfig,
      mode: 'custom',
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
        message: `Spreadsheet pribadi "${res.spreadsheetName || 'Google Sheets'}" berhasil terhubung & disimpan.`,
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
          'Pengaturan disimpan, tetapi gagal terhubung ke Spreadsheet pribadi. Periksa URL & SECRET_PIN.',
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
            Pilih Spreadsheet Bawaan (otomatis per akun) atau Spreadsheet Pribadi
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {onExportExcel && (
            <button
              type="button"
              onClick={onExportExcel}
              className="px-3 py-1.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 border border-blue-200/70 dark:border-blue-800/70 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Unduh Excel (.xlsx)
            </button>
          )}

          {syncConfig.spreadsheetUrl && (
            <a
              href={syncConfig.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#1B8A4B] dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-800/70 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              Buka Sheets <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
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

              <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 text-[10px] font-bold">
                {activeEndpoint.mode === 'custom'
                  ? 'Spreadsheet Pribadi'
                  : 'Spreadsheet Bawaan'}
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
              : 'Atur Koneksi Dulu'}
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

      {/* Panel Pengaturan Mode Bawaan vs Mode Pribadi */}
      {showSetup && (
        <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3.5">
          {/* Pemilih Mode */}
          <div className="space-y-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Mode Penyimpanan Google Sheets
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleSwitchMode('default_master')}
                className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                  selectedMode === 'default_master'
                    ? 'border-blue-600 bg-blue-50/70 dark:bg-blue-950/30'
                    : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                }`}
              >
                <Sparkles
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    selectedMode === 'default_master' ? 'text-blue-600' : 'text-zinc-400'
                  }`}
                />
                <div>
                  <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    Otomatis (Spreadsheet Bawaan)
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">
                    Praktis tanpa setting &amp; tanpa PIN baru. Setiap akun mendapat ruangan 7 tab khusus.
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => handleSwitchMode('custom')}
                className={`p-3 rounded-xl border text-left transition-all flex items-start gap-2.5 ${
                  selectedMode === 'custom'
                    ? 'border-emerald-600 bg-emerald-50/70 dark:bg-emerald-950/30'
                    : 'border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/50'
                }`}
              >
                <Database
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    selectedMode === 'custom' ? 'text-emerald-600' : 'text-zinc-400'
                  }`}
                />
                <div>
                  <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    Spreadsheet Pribadi
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-snug mt-0.5">
                    Pakai Google Drive &amp; PIN Keamanan (SECRET_PIN) milik Anda sendiri.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* KONTEN MODE 1: SPREADSHEET BAWAAN (MASTER) */}
          {selectedMode === 'default_master' && (
            <form
              onSubmit={handleSave}
              className="space-y-3 pt-2 border-t border-zinc-100 dark:border-zinc-800"
            >
              {/* Kartu Identitas Akun & Proteksi Login */}
              <div className="p-3 rounded-xl bg-slate-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-700/70 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <UserCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
                    <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      {preferences.userName || 'Pengguna'}
                    </span>
                    {userCredentials.username && (
                      <span className="text-[11px] font-mono text-blue-600 dark:text-blue-400 truncate">
                        @{userCredentials.username}
                      </span>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {userCredentials.authHash ? 'Kunci Hash Aktif' : 'Perlu Login Ulang'}
                  </span>
                </div>
                {preferences.userEmail && (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                    Email terdaftar: {preferences.userEmail}
                  </p>
                )}
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  Tidak perlu membuat PIN lagi. Informasi login (Username, Email, &amp; Kunci Hash ganda) membuka ruangan 7 tab khusus milik Anda yang dikunci (<code className="font-mono">Sheet Protection</code>) dan tidak dapat dilihat user lain.
                </p>
              </div>

              {/* Panel Siapkan / Deploy Master Spreadsheet — HANYA TAMPIL DI MODE PREVIEW */}
              {import.meta.env.VITE_BUILD_TARGET !== 'apk' && isPreviewAdmin ? (
                <div className="p-3.5 rounded-xl bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/80 dark:border-blue-900/60 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <h3 className="text-xs font-bold text-blue-950 dark:text-blue-100">
                          Pengaturan Spreadsheet Induk (Master)
                        </h3>
                        <span className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-bold">
                          Khusus Preview
                        </span>
                      </div>
                      <p className="text-[11px] text-blue-800/80 dark:text-blue-300/80 mt-0.5">
                        Panel ini hanya muncul di Preview untuk menyiapkan &amp; menguji Spreadsheet Induk (tidak tampil di APK user).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowGuide((v) => !v)}
                      className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1"
                    >
                      {showGuide ? 'Tutup Panduan' : 'Panduan Deploy Induk'}
                      {showGuide ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  {showGuide && (
                    <ol className="p-3 rounded-xl bg-white/90 dark:bg-zinc-900/90 space-y-1.5 text-[11px] text-zinc-700 dark:text-zinc-300 list-decimal list-inside leading-relaxed">
                      <li>Buat 1 Google Spreadsheet baru khusus untuk <strong>Spreadsheet Induk FinansialQuu</strong>.</li>
                      <li>Buka <strong>Ekstensi → Apps Script</strong>, hapus isi lama, lalu tempel kode dari tombol <strong>Salin Script Induk (Master .gs)</strong> di bawah.</li>
                      <li>Simpan (<code className="font-mono">Ctrl+S</code>), lalu klik <strong>Terapkan → Deployment Baru → Aplikasi Web</strong>.</li>
                      <li>Atur <strong>Jalankan sebagai: Saya</strong> &amp; <strong>Yang memiliki akses: Siapa saja (Anyone)</strong>, lalu izinkan akses Google Sheets &amp; Google Drive saat diminta.</li>
                      <li>Tempel URL <code className="font-mono">/exec</code> di bawah untuk tes di Preview, lalu kirim URL tersebut ke chat agar ditanam langsung ke build APK.</li>
                    </ol>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleCopyMasterCode}
                      className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                    >
                      {copiedMaster ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                      {copiedMaster ? 'Script Induk Tersalin' : 'Salin Script Induk (Master .gs)'}
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleDownloadCodeJs(masterCode, 'master-code.js')}
                      className="px-3.5 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-zinc-900 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh master-code.js
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowCode((v) => !v)}
                      className="px-3 py-2 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-zinc-900 text-xs font-semibold text-blue-800 dark:text-blue-200 flex items-center gap-1 whitespace-nowrap"
                    >
                      {showCode ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      {showCode ? 'Tutup Kode' : 'Lihat Script Induk'}
                    </button>
                  </div>

                  {showCode && (
                    <pre className="p-3 rounded-xl bg-zinc-950 text-sky-300 text-[11px] font-mono overflow-x-auto max-h-60 leading-relaxed">
                      {masterCode}
                    </pre>
                  )}

                  <div>
                    <label className="block text-xs font-semibold text-zinc-700 dark:text-zinc-300 mb-1">
                      URL Web App Spreadsheet Induk (/exec)
                    </label>
                    <input
                      type="url"
                      value={masterWebAppUrl}
                      onChange={(e) => {
                        setMasterWebAppUrl(e.target.value);
                        if (saveState) setSaveState(null);
                      }}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="w-full h-10 px-3 rounded-xl border border-blue-200 dark:border-blue-800 bg-white dark:bg-zinc-900 text-xs font-mono text-zinc-900 dark:text-zinc-100"
                    />
                  </div>
                </div>
              ) : !hasBuiltinMasterUrl ? (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 leading-relaxed">
                  Spreadsheet Bawaan belum ditanam di versi aplikasi ini. Silakan pilih tab <strong>Spreadsheet Pribadi</strong> di samping untuk memakai Google Drive Anda sendiri.
                </div>
              ) : null}

              <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300 pt-1">
                <input
                  type="checkbox"
                  checked={autoSyncOnSave}
                  onChange={(e) => setAutoSyncOnSave(e.target.checked)}
                  className="w-4 h-4 accent-blue-600"
                />
                Kirim otomatis ke ruangan saya setiap simpan catatan
              </label>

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
                          : 'API Key AI belum diisi di Script Properties Induk (opsional: Gemini, ChatGPT, atau Claude).'}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {(isPreviewAdmin || hasBuiltinMasterUrl) && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="submit"
                    disabled={saving || (!effectiveEndpoint.isConfigured && !masterWebAppUrl.trim())}
                    className={`px-4 py-2.5 rounded-xl text-white text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                      showConnectedHighlight
                        ? 'bg-[#1B8A4B] hover:bg-[#15733E]'
                        : 'bg-blue-600 hover:bg-blue-700'
                    }`}
                  >
                    {saving ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Menghubungkan...
                      </>
                    ) : showConnectedHighlight ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Spreadsheet Bawaan Aktif
                      </>
                    ) : hasBuiltinMasterUrl && !isPreviewAdmin ? (
                      'Aktifkan Spreadsheet Bawaan'
                    ) : (
                      'Simpan & Uji Spreadsheet Induk'
                    )}
                  </button>
                </div>
              )}
            </form>
          )}

          {/* KONTEN MODE 2: SPREADSHEET PRIBADI (CUSTOM + PIN) */}
          {selectedMode === 'custom' && (
            <div className="space-y-3.5 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                  Koneksi &amp; Kode Apps Script Pribadi
                </h3>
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
                  <li>
                    Klik <strong>Unduh File code.js</strong> (agar mudah dikirim ke laptop) atau{' '}
                    <strong>Salin Kode Script (.gs)</strong>, lalu tempel isinya ke <strong>Kode.gs</strong> dan Simpan.
                  </li>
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
                  onClick={() => void handleDownloadCodeJs(FINANSIALKU_APPS_SCRIPT, 'code.js')}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Unduh File code.js
                </button>

                <button
                  type="button"
                  onClick={handleCopyPersonalCode}
                  className="px-3.5 py-2 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  {copiedPersonal ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copiedPersonal ? 'Kode Tersalin' : 'Salin Kode Script (.gs)'}
                </button>

                <button
                  type="button"
                  onClick={() => setShowCode((v) => !v)}
                  className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1 whitespace-nowrap"
                >
                  {showCode ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                  {showCode ? 'Tutup Kode' : 'Lihat Kode'}
                </button>
              </div>

              {downloadedCodeMsg && (
                <p className="text-[11px] font-medium text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40 border border-blue-200/70 dark:border-blue-800/60 px-3 py-2 rounded-xl">
                  {downloadedCodeMsg}
                </p>
              )}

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
                    URL Web App Apps Script Pribadi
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
                      'Simpan Pengaturan Pribadi'
                    )}
                  </button>
                </div>
              </form>
            </div>
          )}
        </section>
      )}

      <ConfirmModal
        open={confirmPull}
        title="Ambil Data dari Google Sheets?"
        description="Data lokal di perangkat akan digantikan dengan data terbaru yang tersimpan di ruangan Google Spreadsheet Anda."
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

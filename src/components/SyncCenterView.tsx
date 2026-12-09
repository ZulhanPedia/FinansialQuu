import React, { useState } from 'react';
import {
  CheckCircle2,
  CloudDownload,
  CloudUpload,
  ExternalLink,
  RefreshCw,
  Settings,
  XCircle,
} from 'lucide-react';
import { MenuId, SyncConfig, SyncLogEntry, SyncQueueItem } from '../types/finance';
import { ConfirmModal } from './ConfirmModal';

interface SyncCenterViewProps {
  syncConfig: SyncConfig;
  syncQueue: SyncQueueItem[];
  syncLogs: SyncLogEntry[];
  isSyncing: boolean;
  onPushNow: () => void;
  onPullNow: () => void;
  onNavigate: (menu: MenuId) => void;
}

export const SyncCenterView: React.FC<SyncCenterViewProps> = ({
  syncConfig,
  syncQueue,
  syncLogs,
  isSyncing,
  onPushNow,
  onPullNow,
  onNavigate,
}) => {
  const [confirmPull, setConfirmPull] = useState(false);

  const isConfigured = Boolean(syncConfig.webAppUrl.trim());

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Simpan ke Google Sheets
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Kirim catatan baru ke Google Sheets pribadi atau ambil kembali data lama Anda
          </p>
        </div>
        <button
          type="button"
          onClick={() => onNavigate('spreadsheet_setup')}
          className="px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Settings className="w-4 h-4" />
          Atur Koneksi
        </button>
      </div>

      {/* Status Card */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Status Sambungan</p>
            <p className="text-base font-bold text-zinc-900 dark:text-zinc-100 mt-0.5">
              {isConfigured ? 'Sudah Terhubung ke Google Sheets' : 'Belum Dihubungkan'}
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5 tabular-nums">
              Terakhir dikirim:{' '}
              {syncConfig.lastSyncAt
                ? new Date(syncConfig.lastSyncAt).toLocaleString('id-ID')
                : 'Belum pernah'}
            </p>
          </div>

          {syncConfig.spreadsheetUrl && (
            <a
              href={syncConfig.spreadsheetUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#1B8A4B] dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              Buka Google Sheets <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            disabled={isSyncing}
            onClick={() => {
              if (!isConfigured) {
                onNavigate('spreadsheet_setup');
              } else {
                onPushNow();
              }
            }}
            className="h-11 px-4 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2"
          >
            {isSyncing ? (
              <RefreshCw className="w-4 h-4 animate-spin" />
            ) : (
              <CloudUpload className="w-4 h-4" />
            )}
            {isConfigured
              ? `Kirim Data ke Google Sheets (${syncQueue.length} menunggu)`
              : 'Hubungkan Google Sheets Dulu'}
          </button>

          <button
            type="button"
            disabled={isSyncing || !isConfigured}
            onClick={() => setConfirmPull(true)}
            className="h-11 px-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-50 text-zinc-800 dark:text-zinc-200 text-xs font-semibold flex items-center justify-center gap-2"
          >
            <CloudDownload className="w-4 h-4" />
            Ambil Data dari Google Sheets
          </button>
        </div>
      </div>

      {/* Pending Queue */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            Catatan Belum Terkirim ({syncQueue.length})
          </h2>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            Otomatis bersih setelah terkirim
          </span>
        </div>

        {syncQueue.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-3">
            Semua catatan di HP sudah tersimpan rapi.
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {syncQueue.map((item) => (
              <div key={item.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                  {item.label}
                </span>
                <span className="text-zinc-400 tabular-nums shrink-0">
                  {new Date(item.createdAt).toLocaleDateString('id-ID')}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Sync Activity Log */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-3">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
          Riwayat Kirim & Ambil Data
        </h2>
        {syncLogs.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Belum ada riwayat pengiriman data.</p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {syncLogs.slice(0, 10).map((log) => (
              <div key={log.id} className="py-2.5 flex items-start gap-2.5 text-xs">
                {log.status === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#1B8A4B] shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-zinc-800 dark:text-zinc-200 font-medium">{log.message}</p>
                  <p className="text-zinc-400 tabular-nums mt-0.5">
                    {new Date(log.timestamp).toLocaleString('id-ID')} ·{' '}
                    {log.direction === 'push' ? 'Kirim' : log.direction === 'pull' ? 'Tarik' : 'Tes'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmModal
        open={confirmPull}
        title="Tarik Data dari Spreadsheet?"
        description="Data lokal di perangkat akan digantikan dengan data terbaru yang tersimpan di Google Spreadsheet Anda. Pastikan tidak ada catatan offline penting yang belum dikirim."
        confirmLabel="Ya, Tarik Data"
        onCancel={() => setConfirmPull(false)}
        onConfirm={() => {
          setConfirmPull(false);
          onPullNow();
        }}
      />
    </div>
  );
};

import React from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  History,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import { canInstallApkNatively, formatCleanReleaseNotes } from '../services/githubUpdater';
import { GitHubReleaseInfo } from '../types/finance';

export type UpdatePopupState =
  | {
      mode: 'available';
      currentVersion: string;
      release: GitHubReleaseInfo;
    }
  | {
      mode: 'updated';
      fromVersion: string;
      toVersion: string;
      releaseTitle: string;
      notes: string;
    }
  | null;

interface UpdatePopupModalProps {
  popup: UpdatePopupState;
  downloading: boolean;
  progress: number;
  statusText: string | null;
  errorText: string | null;
  onInstallNow: () => void;
  onOpenUpdatePage: () => void;
  onClose: () => void;
}

export const UpdatePopupModal: React.FC<UpdatePopupModalProps> = ({
  popup,
  downloading,
  progress,
  statusText,
  errorText,
  onInstallNow,
  onOpenUpdatePage,
  onClose,
}) => {
  if (!popup) return null;

  const isNative = canInstallApkNatively();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={popup.mode === 'available' ? 'Pembaruan Aplikasi Tersedia' : 'Aplikasi Berhasil Diperbarui'}
    >
      <div className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xl overflow-hidden flex flex-col max-h-[90dvh]">
        {/* Header */}
        <div className="px-5 py-4 bg-zinc-100/85 dark:bg-zinc-800/70 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                popup.mode === 'updated'
                  ? 'bg-emerald-600 text-white'
                  : 'bg-blue-600 text-white'
              }`}
            >
              {popup.mode === 'updated' ? (
                <CheckCircle2 className="w-5 h-5" />
              ) : (
                <RefreshCw className={`w-5 h-5 ${downloading ? 'animate-spin' : ''}`} />
              )}
            </span>
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                {popup.mode === 'available'
                  ? 'Pembaruan Versi Terbaru Tersedia'
                  : 'Aplikasi Berhasil Diperbarui'}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums truncate">
                {popup.mode === 'available'
                  ? `v${popup.currentVersion} → v${popup.release.version} · ${new Date(
                      popup.release.publishedAt
                    ).toLocaleDateString('id-ID')}`
                  : `Diperbarui dari v${popup.fromVersion} ke v${popup.toVersion}`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup popup pembaruan"
            className="p-1.5 rounded-xl text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          <div className="rounded-2xl bg-blue-50/80 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-900/60 px-3.5 py-2.5 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
            <p className="text-xs text-blue-900 dark:text-blue-200 leading-relaxed">
              {popup.mode === 'available'
                ? 'Pembaruan diunduh langsung di dalam aplikasi. Catatan keuangan, dompet, & akun lokal Anda tetap aman tanpa perlu hapus aplikasi.'
                : 'Seluruh catatan transaksi, saldo dompet, tabungan, dan pengaturan Anda tetap tersimpan utuh.'}
            </p>
          </div>

          {/* Release Title & Update Log */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-zinc-700 dark:text-zinc-300">
              <History className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span>
                Log Update:{' '}
                {popup.mode === 'available' ? popup.release.name : popup.releaseTitle}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-950 border border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-700 dark:text-zinc-300 whitespace-pre-line leading-relaxed max-h-56 overflow-y-auto">
              {formatCleanReleaseNotes(
                popup.mode === 'available' ? popup.release.body : popup.notes
              )}
            </div>
          </div>

          {/* Download Progress */}
          {popup.mode === 'available' && downloading && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums">
                <span>Mengunduh pembaruan di dalam aplikasi...</span>
                <span>{progress}%</span>
              </div>
              <div className="w-full h-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
          )}

          {statusText && (
            <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
              {statusText}
            </div>
          )}

          {errorText && (
            <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
              {errorText}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-4 border-t border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900 flex flex-wrap items-center justify-end gap-2.5">
          {popup.mode === 'available' ? (
            <>
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Nanti Saja
              </button>

              {popup.release.apkUrl ? (
                <button
                  type="button"
                  onClick={onInstallNow}
                  disabled={downloading}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  {isNative ? (
                    <Smartphone className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {downloading
                    ? `Mengunduh (${progress}%)...`
                    : isNative
                      ? 'Update & Pasang di Aplikasi'
                      : 'Unduh APK Pembaruan'}
                </button>
              ) : (
                <a
                  href={popup.release.htmlUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5"
                >
                  Lihat Rilis GitHub <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenUpdatePage();
                }}
                className="px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                Riwayat Update
              </button>
              <button
                type="button"
                onClick={onClose}
                className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                Lanjutkan
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

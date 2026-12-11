import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  GitBranch,
  History,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import {
  canInstallApkNatively,
  downloadAndInstallApk,
  formatCleanReleaseNotes,
  isNewerVersion,
} from '../services/githubUpdater';
import { UpdateConfig, UpdateLogEntry } from '../types/finance';

interface AppUpdateViewProps {
  updateConfig: UpdateConfig;
  updateLogs: UpdateLogEntry[];
  onUpdateConfig: (next: UpdateConfig) => void;
  onAddUpdateLog: (entry: Omit<UpdateLogEntry, 'id' | 'timestamp'>) => void;
  onCheckNow: (overrideRepo?: string) => Promise<{ ok: boolean; message: string; isNewer?: boolean }>;
}

const MAX_VISIBLE_LOGS = 3;

export const AppUpdateView: React.FC<AppUpdateViewProps> = ({
  updateConfig,
  updateLogs,
  onUpdateConfig,
  onAddUpdateLog,
  onCheckNow,
}) => {
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installProgress, setInstallProgress] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);

  const handleCheck = async () => {
    setChecking(true);
    setStatusMessage(null);
    setStatusError(null);

    const res = await onCheckNow(updateConfig.githubRepo);
    setChecking(false);

    if (res.ok) {
      setStatusMessage(res.message);
    } else {
      setStatusError(res.message);
    }
  };

  const handleInstallApk = async () => {
    const release = updateConfig.latestRelease;
    if (!release?.apkUrl) return;

    setInstalling(true);
    setInstallProgress(5);
    setStatusMessage(null);
    setStatusError(null);

    try {
      const result = await downloadAndInstallApk({
        apkUrl: release.apkUrl,
        version: release.version,
        onProgress: (pct) => setInstallProgress(pct),
      });

      onAddUpdateLog({
        fromVersion: updateConfig.currentVersion,
        toVersion: release.version,
        releaseTitle: release.name,
        notes: result.message,
        kind: 'download',
      });

      if (result.needsPermission) {
        setStatusError(result.message);
      } else {
        setStatusMessage(result.message);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengunduh / memasang APK.';
      setStatusError(msg);
      onAddUpdateLog({
        fromVersion: updateConfig.currentVersion,
        toVersion: release.version,
        releaseTitle: release.name,
        notes: msg,
        kind: 'error',
      });
    } finally {
      setInstalling(false);
    }
  };

  const hasNewer =
    updateConfig.latestRelease &&
    isNewerVersion(updateConfig.latestRelease.version, updateConfig.currentVersion);

  const nativeApkAvailable = canInstallApkNatively();
  const recentLogs = updateLogs.slice(0, MAX_VISIBLE_LOGS);

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-lg font-bold text-slate-900 dark:text-slate-100">
          Update Aplikasi
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Periksa versi terbaru dan pasang pembaruan langsung
        </p>
      </div>

      {/* Ringkasan Versi & Cek Update */}
      <section className="rounded-2xl bg-white dark:bg-[#181B22] border border-black/[0.08] dark:border-white/[0.1] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <GitBranch className="w-5 h-5" />
            </span>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Versi Terpasang</p>
              <p className="text-base font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                FinansialQuu v{updateConfig.currentVersion}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCheck}
            disabled={checking}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Memeriksa...' : 'Periksa Update'}
          </button>
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
          <input
            type="checkbox"
            checked={updateConfig.autoCheckOnLaunch}
            onChange={(e) =>
              onUpdateConfig({
                ...updateConfig,
                autoCheckOnLaunch: e.target.checked,
              })
            }
            className="w-4 h-4 accent-blue-600"
          />
          Periksa pembaruan otomatis saat aplikasi dibuka
        </label>

        {statusMessage && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}

        {statusError && (
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
            {statusError}
          </div>
        )}
      </section>

      {/* Info Rilis Terbaru */}
      {updateConfig.latestRelease && (
        <section className="rounded-2xl bg-white dark:bg-[#181B22] border border-black/[0.08] dark:border-white/[0.1] p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="min-w-0">
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                {updateConfig.latestRelease.name}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                v{updateConfig.latestRelease.version} ·{' '}
                <span className={hasNewer ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''}>
                  {hasNewer ? 'Pembaruan Tersedia' : 'Sudah Terbaru'}
                </span>{' '}
                · {new Date(updateConfig.latestRelease.publishedAt).toLocaleDateString('id-ID')}
              </p>
            </div>

            {updateConfig.latestRelease.apkUrl && (
              <button
                type="button"
                onClick={handleInstallApk}
                disabled={installing}
                className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                {nativeApkAvailable ? (
                  <Smartphone className="w-3.5 h-3.5" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                {installing
                  ? `Mengunduh (${installProgress}%)...`
                  : nativeApkAvailable
                    ? 'Unduh & Install APK'
                    : 'Unduh APK'}
              </button>
            )}
          </div>

          {installing && (
            <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${installProgress}%` }}
              />
            </div>
          )}

          <div className="p-3 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06] text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">
            {formatCleanReleaseNotes(updateConfig.latestRelease.body)}
          </div>
        </section>
      )}

      {/* Beberapa Log Terbaru Saja */}
      {recentLogs.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-[#181B22] border border-black/[0.08] dark:border-white/[0.1] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <History className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <h2 className="text-xs font-bold text-slate-900 dark:text-slate-100">
                Log Pembaruan Terbaru
              </h2>
            </div>
            <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              {recentLogs.length} terbaru
            </span>
          </div>

          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {recentLogs.map((log) => (
              <div key={log.id} className="py-2 first:pt-0 last:pb-0 space-y-0.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {log.kind === 'updated' && `Update v${log.fromVersion} → v${log.toVersion}`}
                    {log.kind === 'available' && `Tersedia v${log.toVersion}`}
                    {log.kind === 'download' && `Unduh/Install v${log.toVersion}`}
                    {log.kind === 'check' && `Cek v${log.toVersion} (Terbaru)`}
                    {log.kind === 'error' && `Gagal Cek/Update (${log.releaseTitle})`}
                  </span>
                  <span className="text-[10px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {new Date(log.timestamp).toLocaleDateString('id-ID')}
                  </span>
                </div>
                {log.notes && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                    {formatCleanReleaseNotes(log.notes, log.notes)}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

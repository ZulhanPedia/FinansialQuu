import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FolderArchive,
  GitBranch,
  History,
  PackageCheck,
  RefreshCw,
  Smartphone,
} from 'lucide-react';
import {
  canInstallApkNatively,
  downloadAndInstallApk,
  formatCleanReleaseNotes,
  isNewerVersion,
  isPreviewWebEnvironment,
} from '../services/githubUpdater';
import { UpdateConfig, UpdateLogEntry } from '../types/finance';

interface AppUpdateViewProps {
  updateConfig: UpdateConfig;
  updateLogs: UpdateLogEntry[];
  onUpdateConfig: (next: UpdateConfig) => void;
  onAddUpdateLog: (entry: Omit<UpdateLogEntry, 'id' | 'timestamp'>) => void;
  onCheckNow: (overrideRepo?: string) => Promise<{ ok: boolean; message: string; isNewer?: boolean }>;
}

export const AppUpdateView: React.FC<AppUpdateViewProps> = ({
  updateConfig,
  updateLogs,
  onUpdateConfig,
  onAddUpdateLog,
  onCheckNow,
}) => {
  const [repo, setRepo] = useState(updateConfig.githubRepo);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [installProgress, setInstallProgress] = useState<number>(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [zipLoading, setZipLoading] = useState(false);

  const handleCheck = async () => {
    setChecking(true);
    setStatusMessage(null);
    setStatusError(null);

    const res = await onCheckNow(repo);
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

  const handleDownloadZipKit = async () => {
    if (!isPreviewWebEnvironment()) return;
    setZipLoading(true);
    setStatusMessage(null);
    setStatusError(null);
    try {
      const { downloadTermuxGitHubBundle } = await import('../services/apkPackageExporter');
      await downloadTermuxGitHubBundle();
      setStatusMessage(
        'Paket lengkap FinansialQuu (.zip) berisi source code, Capacitor Android, workflow rilis berurutan GitHub Actions, & Code.gs berhasil diunduh.'
      );
    } catch {
      setStatusError('Gagal membuat file zip paket proyek.');
    } finally {
      setZipLoading(false);
    }
  };

  const hasNewer =
    updateConfig.latestRelease &&
    isNewerVersion(updateConfig.latestRelease.version, updateConfig.currentVersion);

  const nativeApkAvailable = canInstallApkNatively();
  const showProjectZip = isPreviewWebEnvironment();

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900 dark:text-slate-100">
          Update Aplikasi
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {showProjectZip
            ? 'Cek versi terbaru dari GitHub, pasang pembaruan langsung di aplikasi, & unduh file proyek (.zip)'
            : 'Cek versi terbaru dan pasang pembaruan langsung dari dalam aplikasi'}
        </p>
      </div>

      {/* Prominent Full Project + APK Kit ZIP Card (Preview Web Only) */}
      {showProjectZip && (
        <section className="rounded-2xl bg-gradient-to-br from-blue-600 to-blue-800 text-white p-5 shadow-md space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1 max-w-xl">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-blue-100">
                <PackageCheck className="w-3.5 h-3.5" />
                Untuk Android 10 ke atas
              </div>
              <h2 className="text-base font-bold">
                Unduh Paket Lengkap Proyek & Pembuat APK (.zip)
              </h2>
              <p className="text-xs text-blue-100 leading-relaxed">
                Berisi seluruh kode aplikasi siap upload ke GitHub untuk membuat file APK Android 10+ yang bisa di-update langsung tanpa menghapus data Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDownloadZipKit}
              disabled={zipLoading}
              className="px-4 py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 disabled:opacity-70 text-xs font-bold flex items-center gap-2 whitespace-nowrap shadow-xs shrink-0"
            >
              <FolderArchive className="w-4 h-4" />
              {zipLoading ? 'Menyiapkan Zip...' : 'Unduh Paket ZIP Lengkap'}
            </button>
          </div>
        </section>
      )}

      {/* Current Version & GitHub Repo */}
      <section className="rounded-2xl bg-white dark:bg-[#181B22] border border-black/[0.08] dark:border-white/[0.1] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <GitBranch className="w-5 h-5" />
            </span>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Versi Terpasang</p>
              <p className="text-lg font-extrabold text-slate-900 dark:text-slate-100 tabular-nums">
                FinansialQuu v{updateConfig.currentVersion}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCheck}
            disabled={checking}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${checking ? 'animate-spin' : ''}`} />
            {checking ? 'Memeriksa...' : 'Periksa Update GitHub'}
          </button>
        </div>

        <div className="space-y-3 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Repositori GitHub Pembaruan (username/nama-repo)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={repo}
                onChange={(e) => setRepo(e.target.value)}
                placeholder="ZulhanPedia/FinansialQuu"
                className="flex-1 h-11 px-3.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] bg-white dark:bg-[#111318] text-sm font-mono text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={() =>
                  onUpdateConfig({ ...updateConfig, githubRepo: repo.trim() })
                }
                className="px-4 h-11 rounded-xl border border-black/[0.1] dark:border-white/[0.12] text-xs font-semibold text-slate-800 dark:text-slate-200 whitespace-nowrap hover:bg-slate-50 dark:hover:bg-white/[0.04]"
              >
                Simpan Repo
              </button>
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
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
            Periksa pembaruan otomatis dari GitHub setiap kali aplikasi dibuka
          </label>
        </div>

        {statusMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{statusMessage}</span>
          </div>
        )}

        {statusError && (
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-300">
            {statusError}
          </div>
        )}
      </section>

      {/* Latest Release Info if available */}
      {updateConfig.latestRelease && (
        <section className="rounded-2xl bg-white dark:bg-[#181B22] border border-black/[0.08] dark:border-white/[0.1] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
                {updateConfig.latestRelease.name}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                Versi Rilis: v{updateConfig.latestRelease.version} · Status:{' '}
                <span className={hasNewer ? 'text-blue-600 dark:text-blue-400 font-semibold' : ''}>
                  {hasNewer ? 'Pembaruan Tersedia' : 'Versi Terbaru'}
                </span>{' '}
                · {new Date(updateConfig.latestRelease.publishedAt).toLocaleDateString('id-ID')}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {updateConfig.latestRelease.apkUrl && (
                <button
                  type="button"
                  onClick={handleInstallApk}
                  disabled={installing}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
                >
                  {nativeApkAvailable ? (
                    <Smartphone className="w-4 h-4" />
                  ) : (
                    <Download className="w-4 h-4" />
                  )}
                  {installing
                    ? `Mengunduh (${installProgress}%)...`
                    : nativeApkAvailable
                      ? 'Unduh & Install APK'
                      : 'Unduh APK Terbaru'}
                </button>
              )}

              <a
                href={updateConfig.latestRelease.htmlUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2.5 rounded-xl border border-black/[0.1] dark:border-white/[0.12] text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
              >
                Halaman GitHub <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {installing && (
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-white/[0.08] overflow-hidden">
              <div
                className="h-full bg-blue-600 transition-all duration-200"
                style={{ width: `${installProgress}%` }}
              />
            </div>
          )}

          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              Catatan Rilis:
            </p>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-black/[0.05] dark:border-white/[0.06] text-xs text-slate-700 dark:text-slate-300 whitespace-pre-line leading-relaxed">
              {formatCleanReleaseNotes(updateConfig.latestRelease.body)}
            </div>
          </div>
        </section>
      )}

      {/* In-App Update Log Timeline */}
      <section className="rounded-2xl bg-white dark:bg-[#181B22] border border-black/[0.08] dark:border-white/[0.1] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-blue-600 dark:text-blue-400" />
            <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100">
              Log Pembaruan Aplikasi
            </h2>
          </div>
          <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {updateLogs.length} catatan
          </span>
        </div>

        {updateLogs.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
            Belum ada riwayat pemeriksaan atau pemasangan pembaruan. Log otomatis tercatat setelah Anda memeriksa rilis GitHub atau menginstal versi baru.
          </p>
        ) : (
          <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
            {updateLogs.map((log) => (
              <div
                key={log.id}
                className="rounded-xl border border-black/[0.06] dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.02] p-3 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900 dark:text-slate-100">
                    {log.kind === 'updated' && `Berhasil Update: v${log.fromVersion} → v${log.toVersion}`}
                    {log.kind === 'available' && `Update Tersedia: ${log.releaseTitle} (v${log.toVersion})`}
                    {log.kind === 'download' && `Unduh/Install APK v${log.toVersion}`}
                    {log.kind === 'check' && `Cek Versi: v${log.toVersion} (Terbaru)`}
                    {log.kind === 'error' && `Gagal Cek/Update (${log.releaseTitle})`}
                  </span>
                  <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {new Date(log.timestamp).toLocaleString('id-ID', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </span>
                </div>
                {log.notes && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-line leading-relaxed">
                    {formatCleanReleaseNotes(log.notes, log.notes)}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};

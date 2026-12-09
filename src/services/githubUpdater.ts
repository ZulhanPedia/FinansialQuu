import { GitHubReleaseInfo } from '../types/finance';

interface RawGitHubRelease {
  draft?: boolean;
  tag_name?: string;
  name?: string;
  body?: string;
  published_at?: string;
  html_url?: string;
  assets?: { name: string; browser_download_url: string }[];
}

export function normalizeVersion(v: string): string {
  const cleaned = v.trim().replace(/^v/i, '').split('-')[0];
  const match = cleaned.match(/\d+(?:\.\d+)*/);
  return match ? match[0] : '0.0.0';
}

export function isNewerVersion(latest: string, current: string): boolean {
  const a = normalizeVersion(latest).split('.').map((n) => parseInt(n, 10) || 0);
  const b = normalizeVersion(current).split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(a.length, b.length);
  for (let i = 0; i < len; i++) {
    const x = a[i] || 0;
    const y = b[i] || 0;
    if (x > y) return true;
    if (x < y) return false;
  }
  return false;
}

function mapRelease(data: RawGitHubRelease, cleanRepo: string): GitHubReleaseInfo {
  const apkAsset = data.assets?.find((a) => a.name.toLowerCase().endsWith('.apk')) || null;
  return {
    version: normalizeVersion(data.tag_name || data.name || '0.0.0'),
    name: data.name || data.tag_name || 'Rilis Terbaru',
    body: data.body || 'Pembaruan stabilitas, log rilis, dan peningkatan aplikasi.',
    publishedAt: data.published_at || new Date().toISOString(),
    htmlUrl: data.html_url || `https://github.com/${cleanRepo}/releases`,
    apkUrl: apkAsset ? apkAsset.browser_download_url : null,
  };
}

export async function checkGitHubLatestRelease(repo: string): Promise<{
  ok: boolean;
  release?: GitHubReleaseInfo;
  error?: string;
}> {
  const cleanRepo = repo
    .trim()
    .replace(/^https?:\/\/github\.com\//i, '')
    .replace(/\/$/, '');

  if (!cleanRepo || !cleanRepo.includes('/')) {
    return { ok: false, error: 'Format repositori harus username/nama-repo.' };
  }

  try {
    const latestRes = await fetch(
      `https://api.github.com/repos/${cleanRepo}/releases/latest`,
      { headers: { Accept: 'application/vnd.github+json' } }
    );

    if (latestRes.ok) {
      const data = (await latestRes.json()) as RawGitHubRelease;
      return { ok: true, release: mapRelease(data, cleanRepo) };
    }

    // Fallback to /releases list in case release is pre-release or tag format varies
    if (latestRes.status === 404) {
      const listRes = await fetch(
        `https://api.github.com/repos/${cleanRepo}/releases?per_page=10`,
        { headers: { Accept: 'application/vnd.github+json' } }
      );
      if (listRes.ok) {
        const list = (await listRes.json()) as RawGitHubRelease[];
        const valid = list.find((r) => !r.draft);
        if (valid) {
          return { ok: true, release: mapRelease(valid, cleanRepo) };
        }
      }
      return {
        ok: false,
        error: `Belum ada rilis publik di github.com/${cleanRepo} (pastikan repo publik & sudah ada GitHub Release).`,
      };
    }

    return { ok: false, error: `GitHub API merespons status ${latestRes.status}.` };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Gagal menghubungi GitHub Releases API.',
    };
  }
}

interface CapacitorApkInstallerPlugin {
  downloadAndInstall(options: { url: string; fileName?: string }): Promise<{
    launched?: boolean;
    needsPermission?: boolean;
    message?: string;
  }>;
  addListener?: (
    eventName: string,
    listenerFunc: (info: { progress?: number }) => void
  ) => Promise<{ remove: () => Promise<void> }>;
}

interface CapacitorWindowBridge {
  Capacitor?: {
    isNativePlatform?: () => boolean;
    Plugins?: {
      ApkInstaller?: CapacitorApkInstallerPlugin;
    };
  };
}

export function canInstallApkNatively(): boolean {
  const bridge = window as unknown as CapacitorWindowBridge;
  return Boolean(
    bridge?.Capacitor?.isNativePlatform?.() && bridge?.Capacitor?.Plugins?.ApkInstaller
  );
}

export async function downloadAndInstallApk(params: {
  apkUrl: string;
  version: string;
  onProgress?: (percent: number) => void;
}): Promise<{
  launched: boolean;
  needsPermission?: boolean;
  browserDownloaded?: boolean;
  message: string;
}> {
  const { apkUrl, version, onProgress } = params;
  const fileName = `FinalsialQuu-v${normalizeVersion(version)}.apk`;
  const bridge = window as unknown as CapacitorWindowBridge;
  const plugin = bridge?.Capacitor?.Plugins?.ApkInstaller;

  if (bridge?.Capacitor?.isNativePlatform?.() && plugin) {
    let listenerHandle: { remove: () => Promise<void> } | null = null;
    try {
      if (plugin.addListener) {
        listenerHandle = await plugin.addListener('downloadProgress', (info) => {
          if (typeof info.progress === 'number') {
            onProgress?.(Math.min(100, Math.max(0, Math.round(info.progress))));
          }
        });
      }

      const res = await plugin.downloadAndInstall({ url: apkUrl, fileName });
      onProgress?.(100);

      if (res?.needsPermission) {
        return {
          launched: false,
          needsPermission: true,
          message:
            res.message ||
            'Izinkan "Install aplikasi tidak dikenal" untuk FinalsialQuu di Pengaturan Android, lalu tekan Install lagi.',
        };
      }

      return {
        launched: res?.launched !== false,
        message:
          res?.message ||
          `APK v${normalizeVersion(version)} selesai diunduh. Installer Android sedang dibuka.`,
      };
    } finally {
      if (listenerHandle) {
        await listenerHandle.remove().catch(() => {});
      }
    }
  }

  // Web / PWA fallback: trigger browser download of APK asset directly
  onProgress?.(50);
  const link = document.createElement('a');
  link.href = apkUrl;
  link.download = fileName;
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
  onProgress?.(100);

  return {
    launched: false,
    browserDownloaded: true,
    message: `Mengunduh ${fileName} lewat browser. Setelah selesai, ketuk file APK di notifikasi/unduhan HP Anda untuk memasang pembaruan.`,
  };
}

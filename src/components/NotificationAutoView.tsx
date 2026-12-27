import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  CheckCircle2,
  CloudOff,
  ExternalLink,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  XCircle,
} from 'lucide-react';
import { Category, SyncConfig, Wallet } from '../types/finance';
import { formatIDR } from '../utils/format';
import {
  analyzeBankNotification,
  NotificationAiClassification,
} from '../services/notificationAutoParser';
import {
  checkNotificationListenerPermission,
  clearNotificationDecisionLogs,
  getNotificationListenerStats,
  InstalledAppItem,
  isLikelyFinanceApp,
  isNativeNotificationSupported,
  loadInstalledAppsList,
  NotificationAutoSettings,
  NotificationDecisionLog,
  NotificationListenerStats,
  OfflineNotificationQueueItem,
  openNotificationListenerSettings,
  scanActiveNativeNotifications,
} from '../services/notificationBridge';

interface NotificationAutoViewProps {
  wallets: Wallet[];
  categories: Category[];
  syncConfig: SyncConfig;
  settings: NotificationAutoSettings;
  offlineQueue: OfflineNotificationQueueItem[];
  decisionLogs: NotificationDecisionLog[];
  processingQueue: boolean;
  onUpdateSettings: (next: NotificationAutoSettings) => void;
  onProcessOfflineQueue: () => Promise<void>;
  onRemoveQueueItem: (id: string) => void;
  onClearOfflineQueue: () => void;
  onClearLogs: () => void;
  onNotify: (msg: string) => void;
}

const SAMPLE_TESTS = [
  {
    label: 'Promo Cashback',
    appName: 'SeaBank',
    title: 'Promo Spesial Akhir Tahun!',
    text: 'Dapatkan cashback hingga Rp50.000 dengan transaksi QRIS hari ini. S&K berlaku.',
  },
  {
    label: 'Cashback Masuk',
    appName: 'GoPay',
    title: 'Cashback Diterima',
    text: 'Selamat! Cashback Rp5.000 telah berhasil masuk ke saldo GoPay kamu.',
  },
  {
    label: 'Transfer Masuk',
    appName: 'BCA mobile',
    title: 'Transfer Masuk',
    text: 'Anda menerima transfer Rp250.000 dari BUDI SANTOSO ke rekening 1234567890.',
  },
  {
    label: 'QRIS Keluar',
    appName: 'SeaBank',
    title: 'Pembayaran QRIS Berhasil',
    text: 'Pembayaran QRIS sebesar Rp32.500 di WARUNG KOPI JAYA berhasil.',
  },
  {
    label: 'OTP Bank',
    appName: 'BRImo',
    title: 'Kode OTP',
    text: 'Kode OTP Anda 883921. Jangan berikan kode rahasia ini kepada siapapun.',
  },
];

export const NotificationAutoView: React.FC<NotificationAutoViewProps> = ({
  wallets,
  categories,
  syncConfig,
  settings,
  offlineQueue,
  decisionLogs,
  processingQueue,
  onUpdateSettings,
  onProcessOfflineQueue,
  onRemoveQueueItem,
  onClearOfflineQueue,
  onClearLogs,
  onNotify,
}) => {
  const isNative = isNativeNotificationSupported();
  const [hasPermission, setHasPermission] = useState(false);
  const [listenerStats, setListenerStats] = useState<NotificationListenerStats | null>(null);
  const [scanningActive, setScanningActive] = useState(false);
  const [apps, setApps] = useState<InstalledAppItem[]>([]);
  const [appsSource, setAppsSource] = useState<'native' | 'preset'>('preset');
  const [loadingApps, setLoadingApps] = useState(true);
  const [search, setSearch] = useState('');
  const [filterMode, setFilterMode] = useState<'finance' | 'selected' | 'all'>('finance');

  // AI Sandbox test state
  const [testApp, setTestApp] = useState('SeaBank');
  const [testTitle, setTestTitle] = useState('');
  const [testText, setTestText] = useState('');
  const [testingAi, setTestingAi] = useState(false);
  const [testResult, setTestResult] = useState<{
    source: string;
    modelUsed?: string;
    error?: string;
    shouldQueueOffline?: boolean;
    data?: NotificationAiClassification;
  } | null>(null);

  const refreshPermissionAndApps = async () => {
    setLoadingApps(true);
    try {
      const [perm, appRes, stats] = await Promise.all([
        checkNotificationListenerPermission(),
        loadInstalledAppsList(),
        getNotificationListenerStats(),
      ]);
      setHasPermission(perm);
      setApps(appRes.apps);
      setAppsSource(appRes.source);
      setListenerStats(stats);
    } finally {
      setLoadingApps(false);
    }
  };

  useEffect(() => {
    void refreshPermissionAndApps();
  }, []);

  useEffect(() => {
    const refreshLive = () => {
      void checkNotificationListenerPermission().then(setHasPermission);
      void getNotificationListenerStats().then((s) => {
        if (s) setListenerStats(s);
      });
    };
    window.addEventListener('focus', refreshLive);
    const interval = isNative ? window.setInterval(refreshLive, 6000) : 0;
    return () => {
      window.removeEventListener('focus', refreshLive);
      if (interval) window.clearInterval(interval);
    };
  }, [isNative]);

  const handleScanActiveNow = async () => {
    if (!settings.enabled) {
      onNotify('Aktifkan dulu sakelar "Catat Otomatis dari Notifikasi" di atas.');
      return;
    }
    setScanningActive(true);
    try {
      const scanRes = await scanActiveNativeNotifications();
      if (!scanRes.hasAccess) {
        onNotify('Izin Akses Notifikasi HP belum aktif. Ketuk "Buka Izin HP" dulu.');
      } else if (!scanRes.serviceConnected) {
        onNotify('Layanan pembaca sedang dihubungkan ulang oleh Android. Coba matikan lalu nyalakan lagi izin HP jika belum aktif.');
      } else {
        await onProcessOfflineQueue();
        onNotify(
          scanRes.queuedCount > 0
            ? `Pindai selesai: ${scanRes.queuedCount} notifikasi baru diproses dari status bar.`
            : `Pindai selesai (${scanRes.scannedCount} notif dicek, tidak ada transaksi baru).`
        );
      }
      const stats = await getNotificationListenerStats();
      if (stats) setListenerStats(stats);
    } finally {
      setScanningActive(false);
    }
  };

  const selectedCount = Object.keys(settings.allowedApps).length;

  const guessWalletId = (appName: string): string => {
    const lower = appName.toLowerCase();
    const matched = wallets.find((w) => {
      const wn = w.name.toLowerCase().trim();
      return wn.length >= 2 && (lower.includes(wn) || wn.includes(lower.split(' ')[0]));
    });
    return matched?.id || wallets[0]?.id || '';
  };

  const toggleApp = (app: InstalledAppItem) => {
    const nextAllowed = { ...settings.allowedApps };
    if (nextAllowed[app.packageName]) {
      delete nextAllowed[app.packageName];
    } else {
      const walletId = guessWalletId(app.appName);
      const walletName = wallets.find((w) => w.id === walletId)?.name || app.appName;
      nextAllowed[app.packageName] = {
        packageName: app.packageName,
        appName: app.appName,
        walletId,
        walletName,
      };
    }
    onUpdateSettings({ ...settings, allowedApps: nextAllowed });
  };

  const updateAppWallet = (packageName: string, walletId: string) => {
    const current = settings.allowedApps[packageName];
    if (!current) return;
    const walletName = wallets.find((w) => w.id === walletId)?.name || '';
    onUpdateSettings({
      ...settings,
      allowedApps: {
        ...settings.allowedApps,
        [packageName]: {
          ...current,
          walletId,
          walletName,
        },
      },
    });
  };

  const filteredApps = useMemo(() => {
    const q = search.trim().toLowerCase();
    return apps.filter((app) => {
      const isSelected = Boolean(settings.allowedApps[app.packageName]);
      if (filterMode === 'selected' && !isSelected) return false;
      if (filterMode === 'finance' && !isSelected && !isLikelyFinanceApp(app)) return false;
      if (!q) return true;
      return app.appName.toLowerCase().includes(q) || app.packageName.toLowerCase().includes(q);
    });
  }, [apps, search, filterMode, settings.allowedApps]);

  const handleOpenPermission = async () => {
    const ok = await openNotificationListenerSettings();
    if (!ok) {
      onNotify('Pengaturan izin notifikasi Android hanya tersedia di APK Android.');
    }
  };

  const handleRunTest = async (
    overrideApp?: string,
    overrideTitle?: string,
    overrideText?: string
  ) => {
    const aName = (overrideApp ?? testApp).trim() || 'SeaBank';
    const tTitle = (overrideTitle ?? testTitle).trim();
    const tText = (overrideText ?? testText).trim();
    if (!tTitle && !tText) {
      onNotify('Isi contoh judul atau teks notifikasi terlebih dahulu.');
      return;
    }

    setTestingAi(true);
    setTestResult(null);
    try {
      const matchedWalletId = guessWalletId(aName);
      const walletName = wallets.find((w) => w.id === matchedWalletId)?.name || aName;
      const res = await analyzeBankNotification(
        {
          id: `test_${Date.now()}`,
          packageName: 'test.preview',
          appName: aName,
          walletId: matchedWalletId,
          walletName,
          title: tTitle,
          text: tText,
          postedAt: new Date().toISOString(),
        },
        categories,
        syncConfig
      );
      setTestResult({
        source: res.source,
        modelUsed: res.modelUsed,
        error: res.error,
        shouldQueueOffline: res.shouldQueueOffline,
        data: res.data,
      });
    } finally {
      setTestingAi(false);
    }
  };

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          Baca Notifikasi Otomatis
        </h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Catat transfer &amp; cashback dari m-banking secara otomatis lewat Gemini AI
        </p>
      </div>

      {/* Main Switch & Android Permission */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Bell className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Catat Otomatis dari Notifikasi
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 leading-relaxed">
                Hanya membaca aplikasi yang kamu centang. OTP, PIN, promo, dan iklan otomatis diabaikan.
              </p>
            </div>
          </div>
          <div className="flex flex-col items-center gap-1 shrink-0">
            <button
              type="button"
              role="switch"
              aria-checked={settings.enabled}
              aria-label="Catat Otomatis dari Notifikasi"
              onClick={() => {
                const nextEnabled = !settings.enabled;
                onUpdateSettings({ ...settings, enabled: nextEnabled });
                if (nextEnabled) {
                  window.setTimeout(() => {
                    void onProcessOfflineQueue();
                  }, 180);
                }
              }}
              className={`relative inline-flex h-7 w-12 items-center rounded-full border transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                settings.enabled
                  ? 'bg-blue-600 border-blue-500'
                  : 'bg-zinc-200 dark:bg-zinc-700 border-zinc-300 dark:border-zinc-600'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
                  settings.enabled ? 'translate-x-6' : 'translate-x-0.5'
                }`}
              />
            </button>
            <span
              className={`text-[10px] font-bold tracking-wide uppercase ${
                settings.enabled
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {settings.enabled ? 'ON' : 'OFF'}
            </span>
          </div>
        </div>

        <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {isNative ? (
              hasPermission ? (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                  <ShieldCheck className="w-4 h-4" />
                  Izin Akses Notifikasi: Aktif
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-400">
                  <ShieldAlert className="w-4 h-4" />
                  Izin Akses Notifikasi belum aktif
                </span>
              )
            ) : (
              <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Mode Web Preview — pembacaan langsung berjalan di APK Android.
              </span>
            )}
          </div>
          {isNative && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={scanningActive || processingQueue}
                onClick={() => void handleScanActiveNow()}
                className="px-2.5 py-1.5 rounded-lg bg-emerald-600 disabled:opacity-50 text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${scanningActive || processingQueue ? 'animate-spin' : ''}`} />
                {scanningActive ? 'Memindai...' : 'Pindai Notif Aktif'}
              </button>
              <button
                type="button"
                onClick={() => void refreshPermissionAndApps()}
                className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 inline-flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Cek Ulang
              </button>
              <button
                type="button"
                onClick={() => void handleOpenPermission()}
                className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                Buka Izin HP
              </button>
            </div>
          )}
        </div>

        {isNative && listenerStats && (
          <div className="px-2.5 py-2 rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/70 dark:border-zinc-700/70 text-[11px] text-zinc-600 dark:text-zinc-300 space-y-0.5">
            <div className="flex items-center justify-between gap-2">
              <span>
                Layanan latar:{' '}
                <strong
                  className={
                    listenerStats.serviceConnected
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-amber-600 dark:text-amber-400'
                  }
                >
                  {listenerStats.serviceConnected ? 'Terhubung' : 'Belum terhubung (coba aktifkan ulang izin HP)'}
                </strong>
              </span>
              <span className="tabular-nums text-zinc-500 dark:text-zinc-400">
                Terpantau {listenerStats.totalSeen} · Antre {listenerStats.totalQueued}
              </span>
            </div>
            {listenerStats.lastSeenApp && (
              <p className="text-[10.5px] text-zinc-500 dark:text-zinc-400 truncate">
                Terakhir: <strong className="text-zinc-700 dark:text-zinc-200">{listenerStats.lastSeenApp}</strong> — {listenerStats.lastSeenStatus}
              </p>
            )}
          </div>
        )}

        <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" />
            <div>
              <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Gabung transfer antar dompet (3 menit)
              </p>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Mencegah dobel catat saat pindah saldo antar aplikasi milikmu
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`text-[10px] font-bold tracking-wide uppercase ${
                settings.autoMergeTransfers
                  ? 'text-emerald-600 dark:text-emerald-400'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              {settings.autoMergeTransfers ? 'ON' : 'OFF'}
            </span>
            <button
              type="button"
              role="switch"
              aria-checked={settings.autoMergeTransfers}
              aria-label="Gabung transfer antar dompet"
              onClick={() =>
                onUpdateSettings({
                  ...settings,
                  autoMergeTransfers: !settings.autoMergeTransfers,
                })
              }
              className={`relative inline-flex h-6 w-11 items-center rounded-full border transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 ${
                settings.autoMergeTransfers
                  ? 'bg-emerald-600 border-emerald-500'
                  : 'bg-zinc-200 dark:bg-zinc-700 border-zinc-300 dark:border-zinc-600'
              }`}
            >
              <span
                className={`inline-block h-4 w-4 rounded-full bg-white shadow-sm transform transition-transform duration-200 ${
                  settings.autoMergeTransfers ? 'translate-x-6' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        </div>

        <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/60 text-[11px] text-emerald-800 dark:text-emerald-300 flex items-start gap-2">
          <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            <strong>Privasi terjaga:</strong> Notifikasi berisi OTP, PIN, CVV, atau kata sandi langsung diblokir di HP dan nomor rekening panjang disamarkan (<code className="font-mono">****1234</code>) sebelum dianalisis AI.
          </span>
        </div>
      </section>

      {/* Dedicated Offline Queue */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CloudOff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                Antrean Offline Notifikasi ({offlineQueue.length})
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                Disimpan otomatis saat offline, lalu dianalisis Gemini AI saat internet aktif
              </p>
            </div>
          </div>
          {offlineQueue.length > 0 && (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={processingQueue}
                onClick={() => void onProcessOfflineQueue()}
                className="px-2.5 py-1.5 rounded-lg bg-blue-600 disabled:opacity-60 text-white text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <RefreshCw className={`w-3 h-3 ${processingQueue ? 'animate-spin' : ''}`} />
                {processingQueue ? 'Memproses...' : 'Proses Sekarang'}
              </button>
              <button
                type="button"
                disabled={processingQueue}
                onClick={onClearOfflineQueue}
                className="px-2 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-400 text-[11px] font-semibold"
                aria-label="Kosongkan antrean offline"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {offlineQueue.length === 0 ? (
          <p className="text-xs text-zinc-500 dark:text-zinc-400 py-2 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
            Tidak ada notifikasi yang menunggu di antrean offline.
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 rounded-xl border border-zinc-200/70 dark:border-zinc-800 overflow-hidden">
            {offlineQueue.map((item) => (
              <div key={item.id} className="p-2.5 flex items-start justify-between gap-2 bg-zinc-50/50 dark:bg-zinc-950/30">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-bold text-zinc-900 dark:text-zinc-100">
                      {item.appName}
                    </span>
                    {item.walletName && (
                      <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-400">
                        → {item.walletName}
                      </span>
                    )}
                    <span className="text-[10px] text-zinc-400 tabular-nums">
                      {new Date(item.postedAt).toLocaleString('id-ID', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-700 dark:text-zinc-300 line-clamp-2">
                    {[item.title, item.text].filter(Boolean).join(' — ')}
                  </p>
                  {item.lastError && (
                    <p className="text-[10px] text-amber-700 dark:text-amber-400">
                      {item.lastError}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveQueueItem(item.id)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 shrink-0"
                  aria-label="Hapus item antrean"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Installed Apps Whitelist & Wallet Mapping */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Pilih Aplikasi &amp; Dompet ({selectedCount} aktif)
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              {appsSource === 'native'
                ? 'Menampilkan aplikasi yang terinstal di HP kamu'
                : 'Daftar preset bank & e-wallet Indonesia'}
            </p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari aplikasi bank atau e-wallet..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
            />
          </div>
          <div className="grid grid-cols-3 gap-1 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl shrink-0">
            {([
              { id: 'finance', label: 'Bank/Pay' },
              { id: 'selected', label: 'Aktif' },
              { id: 'all', label: 'Semua' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                  filterMode === tab.id
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loadingApps ? (
          <p className="text-xs text-zinc-500 py-4 text-center">Memuat daftar aplikasi...</p>
        ) : filteredApps.length === 0 ? (
          <p className="text-xs text-zinc-500 py-4 text-center border border-dashed border-zinc-200 dark:border-zinc-800 rounded-xl">
            Tidak ada aplikasi yang cocok. Coba ubah filter ke <strong>Semua</strong>.
          </p>
        ) : (
          <div className="max-h-80 overflow-y-auto divide-y divide-zinc-100 dark:divide-zinc-800 rounded-xl border border-zinc-200/70 dark:border-zinc-800">
            {filteredApps.map((app) => {
              const selected = settings.allowedApps[app.packageName];
              return (
                <div
                  key={app.packageName}
                  className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <label className="flex items-center gap-2.5 min-w-0 cursor-pointer flex-1">
                    <input
                      type="checkbox"
                      checked={Boolean(selected)}
                      onChange={() => toggleApp(app)}
                      className="w-4 h-4 rounded accent-blue-600 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {app.appName}
                      </p>
                      <p className="text-[10px] text-zinc-400 truncate font-mono">
                        {app.packageName}
                      </p>
                    </div>
                  </label>

                  {selected && (
                    <div className="flex items-center gap-1.5 pl-6 sm:pl-0 shrink-0">
                      <span className="text-[10px] text-zinc-500">Dompet:</span>
                      <select
                        value={selected.walletId}
                        onChange={(e) => updateAppWallet(app.packageName, e.target.value)}
                        className="h-8 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-[11px] font-medium"
                      >
                        {wallets.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* AI Classifier Test Sandbox */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-blue-600 dark:text-blue-400" />
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Uji Filter Gemini AI
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Coba bagaimana AI membedakan promo, OTP, transfer, dan cashback asli
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {SAMPLE_TESTS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setTestApp(sample.appName);
                setTestTitle(sample.title);
                setTestText(sample.text);
                void handleRunTest(sample.appName, sample.title, sample.text);
              }}
              className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200"
            >
              {sample.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <input
            type="text"
            value={testApp}
            onChange={(e) => setTestApp(e.target.value)}
            placeholder="Nama aplikasi"
            className="h-9 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
          />
          <input
            type="text"
            value={testTitle}
            onChange={(e) => setTestTitle(e.target.value)}
            placeholder="Judul notifikasi"
            className="h-9 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs sm:col-span-2"
          />
        </div>
        <textarea
          rows={2}
          value={testText}
          onChange={(e) => setTestText(e.target.value)}
          placeholder="Tempel contoh isi notifikasi m-banking..."
          className="w-full p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 text-xs"
        />
        <button
          type="button"
          disabled={testingAi}
          onClick={() => void handleRunTest()}
          className="px-3.5 py-2 rounded-xl bg-blue-600 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {testingAi ? 'Menganalisa...' : 'Uji dengan Gemini AI'}
        </button>

        {testResult && (
          <div className="p-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-950/50 space-y-1 text-xs">
            {testResult.error ? (
              <p className="text-amber-700 dark:text-amber-400 font-medium">
                {testResult.error}
              </p>
            ) : testResult.data?.isTransaction ? (
              <div className="space-y-1">
                <p className="font-bold text-emerald-700 dark:text-emerald-400 inline-flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  Akan Dicatat ({testResult.data.classification === 'income' ? 'Pemasukan' : testResult.data.classification === 'transfer' ? 'Transfer' : 'Pengeluaran'})
                </p>
                <p className="text-zinc-800 dark:text-zinc-200 font-semibold">
                  {testResult.data.title} · {formatIDR(testResult.data.amount)}
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Alasan: {testResult.data.reason}
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                <p className="font-bold text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-1.5">
                  <XCircle className="w-4 h-4 text-red-500" />
                  Otomatis Diabaikan ({testResult.source === 'local-security' ? 'Filter Keamanan Lokal' : 'Gemini AI'})
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Alasan: {testResult.data?.reason || 'Bukan transaksi nyata.'}
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Decision Log */}
      {decisionLogs.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Riwayat Keputusan Terbaru
            </h2>
            <button
              type="button"
              onClick={() => {
                clearNotificationDecisionLogs();
                onClearLogs();
              }}
              className="text-[11px] font-semibold text-zinc-500 hover:text-red-600"
            >
              Bersihkan
            </button>
          </div>
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800 max-h-60 overflow-y-auto">
            {decisionLogs.map((log) => (
              <div key={log.id} className="py-2 flex items-start justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                    {log.appName} · {log.summary}
                  </p>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    {log.reason}
                  </p>
                </div>
                <span
                  className={`text-[10px] font-bold shrink-0 px-2 py-0.5 rounded-md ${
                    log.status === 'recorded' || log.status === 'merged_transfer'
                      ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                      : log.status === 'offline_queued'
                        ? 'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {log.status === 'recorded'
                    ? 'Dicatat'
                    : log.status === 'merged_transfer'
                      ? 'Transfer'
                      : log.status === 'offline_queued'
                        ? 'Antrean'
                        : log.status === 'blocked_otp'
                          ? 'OTP'
                          : 'Abaikan'}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};

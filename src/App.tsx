import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  CalendarClock,
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  HandCoins,
  Home,
  LayoutGrid,
  ListOrdered,
  Lock,
  PieChart,
  Plus,
  RefreshCw,
  ShieldCheck,
  ShoppingBag,
  Tags,
  Target,
  Wallet as WalletIcon,
} from 'lucide-react';
import { FinderTrafficLights } from './components/AppLogo';
import {
  AuthGateScreen,
  AuthResultPayload,
  lookupLocalAccountCredentials,
} from './components/AuthGateScreen';
import { BudgetingView } from './components/BudgetingView';
import { CalendarView } from './components/CalendarView';
import { CategoriesView } from './components/CategoriesView';
import { DashboardView } from './components/DashboardView';
import { DebtsView } from './components/DebtsView';
import { MoreMenuView } from './components/MoreMenuView';
import { NotificationAutoView } from './components/NotificationAutoView';
import { PinLockScreen } from './components/PinLockScreen';
import { PreferencesSecurityView } from './components/PreferencesSecurityView';
import { PreviewZipTopBar } from './components/PreviewZipTopBar';
import { QuickEntryModal } from './components/QuickEntryModal';
import { RecurringView } from './components/RecurringView';
import { ReportsView } from './components/ReportsView';
import { SavingsGoalsView } from './components/SavingsGoalsView';
import { SyncCenterView } from './components/SyncCenterView';
import { TransactionsView } from './components/TransactionsView';
import { UserProfileModal } from './components/UserProfileModal';
import { WalletsView } from './components/WalletsView';
import { WishlistView } from './components/WishlistView';
import {
  APP_VERSION,
  CLEAN_INITIAL_STATE,
  DEFAULT_CATEGORIES,
  DEFAULT_MASTER_SHEETS_URL,
  DEFAULT_WALLETS,
  DEMO_FINANCE_STATE,
} from './data/defaultData';
import {
  checkGitHubLatestRelease,
  downloadAndInstallApk,
  formatCleanReleaseNotes,
  isNewerVersion,
} from './services/githubUpdater';
import { exportFinanceToExcel } from './services/excelExporter';
import { executeQuickCommand } from './services/quickCommandExecutor';
import { ParsedQuickCommand, parseQuickCommand } from './services/quickCommandParser';
import {
  analyzeBankNotification,
  applyVerifiedNotificationToState,
} from './services/notificationAutoParser';
import {
  appendNotificationDecisionLog,
  consumeNativePendingNotifications,
  loadNotificationDecisionLogs,
  loadNotificationSettings,
  loadOfflineNotificationQueue,
  NotificationAutoSettings,
  NotificationDecisionLog,
  OfflineNotificationQueueItem,
  saveNotificationSettings,
  saveOfflineNotificationQueue,
  scanActiveNativeNotifications,
  syncNotificationConfigToNative,
} from './services/notificationBridge';
import {
  consumePendingWidgetEntries,
  consumePendingWidgetMenu,
  syncWidgetSnapshot,
  WidgetRecentItem,
} from './services/widgetBridge';
import {
  pullFinanceSnapshot,
  pushFinanceSnapshot,
  resolveEffectiveEndpoint,
} from './services/syncService';
import {
  AppPreferences,
  Category,
  DebtRecord,
  FinanceState,
  MenuId,
  ReceiptLineItem,
  RecurringItem,
  SavingsGoal,
  SheetsSyncMode,
  SyncConfig,
  Transaction,
  TransactionType,
  UpdateLogEntry,
  Wallet,
  WalletType,
  WishlistItem,
} from './types/finance';
import {
  computeWalletBalance,
  formatIDR,
  formatShortDate,
  generateId,
  toHHMM,
  toISODate,
} from './utils/format';
import { markModalClosingForNavigation } from './utils/useModalBackHandler';

const STORAGE_KEY = 'finalsialquu_state_v1';
const DEFAULTS_SEEDED_KEY = 'finalsialquu_defaults_seeded_v1';
const CLEAN_RESET_KEY = 'finalsialquu_clean_start_v2';

function mergeDefaultWalletsAndCategories(
  wallets: Wallet[],
  categories: Category[]
): { wallets: Wallet[]; categories: Category[] } {
  const existingWallets = (Array.isArray(wallets) ? wallets : []).filter(
    (w) => w.id !== 'w_qris' && w.name.trim().toLowerCase() !== 'qris'
  );
  const hasTunai = existingWallets.some(
    (w) => w.id === 'w_tunai' || w.name.toLowerCase().includes('tunai')
  );
  const nextWallets = [
    ...existingWallets,
    ...(hasTunai ? [] : [DEFAULT_WALLETS[0]]),
  ];

  const existingCats = Array.isArray(categories) ? categories : [];
  const missingCats = DEFAULT_CATEGORIES.filter(
    (defCat) =>
      !existingCats.some(
        (c) =>
          c.id === defCat.id ||
          (c.type === defCat.type &&
            c.name.trim().toLowerCase() === defCat.name.trim().toLowerCase())
      )
  );
  const nextCategories = [...existingCats, ...missingCats];

  return { wallets: nextWallets, categories: nextCategories };
}

const SUB_MENUS: MenuId[] = [
  'savings',
  'wallets',
  'budgeting',
  'recurring',
  'debts',
  'categories',
  'calendar',
  'wishlist',
  'sync_center',
  'spreadsheet_setup',
  'notification_sync',
  'preferences',
];

const ROOT_TAB_ORDER: MenuId[] = ['dashboard', 'transactions', 'reports', 'more'];

function resolveNavTransition(fromMenu: MenuId, toMenu: MenuId): 'right' | 'left' | 'up' {
  if (SUB_MENUS.includes(toMenu)) return 'up';
  if (SUB_MENUS.includes(fromMenu)) return 'left';
  const fromIdx = ROOT_TAB_ORDER.indexOf(fromMenu);
  const toIdx = ROOT_TAB_ORDER.indexOf(toMenu);
  if (fromIdx !== -1 && toIdx !== -1) {
    return toIdx >= fromIdx ? 'right' : 'left';
  }
  return 'right';
}

const MENU_TITLES: Record<MenuId, string> = {
  dashboard: 'Beranda',
  transactions: 'Catatan Keuangan',
  savings: 'Catatan Tabungan & Target',
  reports: 'Laporan Keuangan',
  more: 'Semua Menu',
  wallets: 'Dompet & Rekening',
  budgeting: 'Batas Pengeluaran',
  recurring: 'Tagihan & Gaji Rutin',
  debts: 'Utang & Piutang',
  categories: 'Daftar Kategori',
  calendar: 'Kalender Keuangan',
  wishlist: 'Rencana Belanja',
  sync_center: 'Google Sheets',
  spreadsheet_setup: 'Google Sheets',
  notification_sync: 'Baca Notifikasi Otomatis',
  preferences: 'Pengaturan & PIN',
};

export function App() {
  const [state, setState] = useState<FinanceState>(() => {
    try {
      const hasDoneCleanReset = Boolean(localStorage.getItem(CLEAN_RESET_KEY));
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<FinanceState>;
        const savedRepo = (parsed?.updateConfig?.githubRepo || '').trim();

        if (!hasDoneCleanReset) {
          const mergedCats = mergeDefaultWalletsAndCategories([], parsed?.categories || []).categories;
          localStorage.setItem(CLEAN_RESET_KEY, '1');
          localStorage.setItem(DEFAULTS_SEEDED_KEY, '1');
          return {
            ...CLEAN_INITIAL_STATE,
            wallets: DEFAULT_WALLETS,
            categories: mergedCats.length > 0 ? mergedCats : DEFAULT_CATEGORIES,
            syncConfig: CLEAN_INITIAL_STATE.syncConfig,
            updateConfig: {
              ...CLEAN_INITIAL_STATE.updateConfig,
              githubRepo: savedRepo || CLEAN_INITIAL_STATE.updateConfig.githubRepo,
            },
            preferences: { ...CLEAN_INITIAL_STATE.preferences, ...(parsed?.preferences || {}) },
          };
        }

        if (parsed && Array.isArray(parsed.wallets) && Array.isArray(parsed.transactions)) {
          const prevInstalled =
            parsed.updateConfig?.lastInstalledVersion ||
            parsed.updateConfig?.currentVersion ||
            APP_VERSION;
          const prevLogs = (Array.isArray(parsed.updateLogs) ? parsed.updateLogs : []).map(
            (log) => ({
              ...log,
              notes: formatCleanReleaseNotes(log.notes, log.notes),
            })
          );
          const upgraded = prevInstalled !== APP_VERSION;
          const matchedNotes =
            parsed.updateConfig?.latestRelease?.version === APP_VERSION
              ? formatCleanReleaseNotes(parsed.updateConfig.latestRelease.body)
              : `Aplikasi diperbarui ke v${APP_VERSION}.`;

          const upgradeLog: UpdateLogEntry[] = upgraded
            ? [
                {
                  id: generateId('ul'),
                  timestamp: new Date().toISOString(),
                  fromVersion: prevInstalled,
                  toVersion: APP_VERSION,
                  releaseTitle:
                    parsed.updateConfig?.latestRelease?.name || `FinansialQuu v${APP_VERSION}`,
                  notes: matchedNotes,
                  kind: 'updated' as const,
                },
                ...prevLogs,
              ].slice(0, 40)
            : prevLogs;

          const hasSeededDefaults = Boolean(localStorage.getItem(DEFAULTS_SEEDED_KEY));
          const rawWallets = (Array.isArray(parsed.wallets) ? parsed.wallets : []).filter(
            (w) => w.id !== 'w_qris' && w.name.trim().toLowerCase() !== 'qris'
          );
          const rawCategories = Array.isArray(parsed.categories) ? parsed.categories : [];

          let loadedWallets = rawWallets.length > 0 ? rawWallets : DEFAULT_WALLETS;
          let loadedCategories = rawCategories.length > 0 ? rawCategories : DEFAULT_CATEGORIES;

          if (!localStorage.getItem('fq_seabank_ewallet_fix_v1')) {
            loadedWallets = loadedWallets.map((w) => {
              const norm = w.name.trim().toLowerCase().replace(/\s+/g, '');
              if (norm === 'seabank' && w.type === 'bank') {
                return { ...w, type: 'ewallet' as const };
              }
              return w;
            });
            localStorage.setItem('fq_seabank_ewallet_fix_v1', '1');
          }

          if (!hasSeededDefaults) {
            const merged = mergeDefaultWalletsAndCategories(rawWallets, rawCategories);
            loadedWallets = merged.wallets;
            loadedCategories = merged.categories;
            localStorage.setItem(DEFAULTS_SEEDED_KEY, '1');
          }

          const sanitizedLatestRelease = parsed.updateConfig?.latestRelease
            ? {
                ...parsed.updateConfig.latestRelease,
                body: formatCleanReleaseNotes(parsed.updateConfig.latestRelease.body),
              }
            : null;

          const rawSync = (parsed.syncConfig || {}) as Partial<SyncConfig>;
          const inferredMode: SheetsSyncMode =
            rawSync.mode === 'custom' || rawSync.mode === 'default_master'
              ? rawSync.mode
              : rawSync.webAppUrl?.trim()
                ? 'custom'
                : 'default_master';

          const mergedSyncConfig: SyncConfig = {
            ...CLEAN_INITIAL_STATE.syncConfig,
            ...rawSync,
            mode: inferredMode,
            masterWebAppUrl: DEFAULT_MASTER_SHEETS_URL || rawSync.masterWebAppUrl || '',
          };
          if (
            resolveEffectiveEndpoint(mergedSyncConfig).isConfigured &&
            !localStorage.getItem('fq_autosync_default_v4')
          ) {
            mergedSyncConfig.autoSyncOnSave = true;
            localStorage.setItem('fq_autosync_default_v4', '1');
          }

          const mergedPrefs: AppPreferences = {
            ...CLEAN_INITIAL_STATE.preferences,
            ...(parsed.preferences || {}),
          };
          if (!mergedPrefs.authHash || !mergedPrefs.username) {
            const recovered = lookupLocalAccountCredentials(
              mergedPrefs.username || mergedPrefs.userEmail || mergedPrefs.userName
            );
            if (recovered) {
              mergedPrefs.username = mergedPrefs.username || recovered.username;
              mergedPrefs.authHash = mergedPrefs.authHash || recovered.authHash;
            }
          }

          return {
            ...CLEAN_INITIAL_STATE,
            ...parsed,
            wallets: loadedWallets,
            categories: loadedCategories,
            wishlist: Array.isArray(parsed.wishlist) ? parsed.wishlist : [],
            updateLogs: upgradeLog,
            syncConfig: mergedSyncConfig,
            updateConfig: {
              ...CLEAN_INITIAL_STATE.updateConfig,
              ...(parsed.updateConfig || {}),
              latestRelease: sanitizedLatestRelease,
              githubRepo: savedRepo || CLEAN_INITIAL_STATE.updateConfig.githubRepo,
              currentVersion: APP_VERSION,
              lastInstalledVersion: APP_VERSION,
            },
            preferences: mergedPrefs,
          };
        }
      }
      localStorage.setItem(CLEAN_RESET_KEY, '1');
      localStorage.setItem(DEFAULTS_SEEDED_KEY, '1');
    } catch {
      // ignore storage errors
    }
    return CLEAN_INITIAL_STATE;
  });

  const [activeMenu, setActiveMenuRaw] = useState<MenuId>('dashboard');
  const [navTransition, setNavTransition] = useState<'none' | 'right' | 'left' | 'up'>('none');
  const [fabPulse, setFabPulse] = useState(0);
  const activeMenuRef = useRef<MenuId>('dashboard');
  const lastRootMenuRef = useRef<MenuId>('more');
  const swipeRef = useRef<{ x: number; y: number; time: number; ignored: boolean } | null>(null);

  useEffect(() => {
    activeMenuRef.current = activeMenu;
    if (!SUB_MENUS.includes(activeMenu)) {
      lastRootMenuRef.current = activeMenu;
    }
  }, [activeMenu]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!window.history.state?.fqMenu) {
      window.history.replaceState({ fqMenu: 'dashboard' }, '');
    }
    const handlePopState = (event: PopStateEvent) => {
      const stateMenu = event.state?.fqMenu as MenuId | undefined;
      if (stateMenu) {
        if (stateMenu !== activeMenuRef.current) {
          setNavTransition(resolveNavTransition(activeMenuRef.current, stateMenu));
          activeMenuRef.current = stateMenu;
          setActiveMenuRaw(stateMenu);
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
        return;
      }
      if (activeMenuRef.current !== 'dashboard') {
        const fallback: MenuId = SUB_MENUS.includes(activeMenuRef.current)
          ? lastRootMenuRef.current || 'more'
          : 'dashboard';
        window.history.replaceState({ fqMenu: fallback }, '');
        setNavTransition(resolveNavTransition(activeMenuRef.current, fallback));
        activeMenuRef.current = fallback;
        setActiveMenuRaw(fallback);
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const navigateTo = useCallback((nextMenu: MenuId) => {
    const resolvedMenu: MenuId = nextMenu === 'spreadsheet_setup' ? 'sync_center' : nextMenu;
    const curr = activeMenuRef.current;
    if (curr === resolvedMenu) return;

    if (typeof window !== 'undefined') {
      if (window.history.state?.fqModalId) {
        markModalClosingForNavigation();
        window.history.replaceState({ fqMenu: curr }, '');
      }

      const currIsSub = SUB_MENUS.includes(curr);
      const nextIsSub = SUB_MENUS.includes(resolvedMenu);

      if (resolvedMenu === 'dashboard') {
        window.history.replaceState({ fqMenu: 'dashboard' }, '');
      } else if (nextIsSub) {
        if (curr === 'dashboard') {
          window.history.pushState({ fqMenu: lastRootMenuRef.current || 'more' }, '');
        }
        if (!currIsSub) {
          window.history.pushState({ fqMenu: resolvedMenu }, '');
        } else {
          window.history.pushState({ fqMenu: resolvedMenu }, '');
        }
      } else if (curr === 'dashboard') {
        window.history.pushState({ fqMenu: resolvedMenu }, '');
      } else {
        window.history.replaceState({ fqMenu: resolvedMenu }, '');
      }
    }

    setNavTransition(resolveNavTransition(curr, resolvedMenu));
    activeMenuRef.current = resolvedMenu;
    setActiveMenuRaw(resolvedMenu);
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const goBackFromSubMenu = useCallback(() => {
    const curr = activeMenuRef.current;
    if (!SUB_MENUS.includes(curr)) return;
    if (typeof window !== 'undefined' && window.history.state?.fqMenu === curr) {
      window.history.back();
    } else {
      navigateTo(lastRootMenuRef.current || 'more');
    }
  }, [navigateTo]);

  const [quickModal, setQuickModal] = useState<{ open: boolean; editing: Transaction | null }>({
    open: false,
    editing: null,
  });
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const savedPinValid = /^\d{4,6}$/.test((state.preferences.pinCode || '').trim());
  const isLockConfigured =
    savedPinValid &&
    Boolean(state.preferences.pinEnabled || state.preferences.biometricEnabled);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => !isLockConfigured);
  const backgroundedAtRef = useRef<number | null>(null);
  const [hasSafetyBackup, setHasSafetyBackup] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem('fq_safety_backup_v1'));
    } catch {
      return false;
    }
  });
  const [isSyncing, setIsSyncing] = useState(false);
  const [autoSyncTick, setAutoSyncTick] = useState(0);
  const stateRef = useRef<FinanceState>(state);
  stateRef.current = state;
  const isSyncingRef = useRef(false);
  const pendingResyncRef = useRef(false);
  const [dismissedBannerVersion, setDismissedBannerVersion] = useState<string | null>(null);
  const [bannerInstalling, setBannerInstalling] = useState(false);
  const [bannerProgress, setBannerProgress] = useState(0);
  const [showUpdateDetail, setShowUpdateDetail] = useState(false);
  const [walletOnboardingDismissed, setWalletOnboardingDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('fq_wallet_setup_dismissed_v1') === '1';
    } catch {
      return false;
    }
  });
  const [toast, setToast] = useState<string | null>(null);
  const lastAutoCheckAtRef = useRef(0);
  const lastAutoCheckOkRef = useRef(false);
  const autoCheckInFlightRef = useRef(false);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota errors
    }
  }, [state]);

  // Automatic Dark / Light mode following system preference by default
  useEffect(() => {
    const applyTheme = () => {
      const pref = state.preferences.theme;
      const isDark =
        pref === 'dark' ||
        (pref === 'system' &&
          typeof window !== 'undefined' &&
          window.matchMedia('(prefers-color-scheme: dark)').matches);
      document.documentElement.classList.toggle('dark', isDark);
    };
    applyTheme();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', applyTheme);
    return () => mq.removeEventListener('change', applyTheme);
  }, [state.preferences.theme]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  const widgetDrainInFlightRef = useRef(false);
  const notifDrainInFlightRef = useRef(false);
  const [notifSettings, setNotifSettings] = useState<NotificationAutoSettings>(() =>
    loadNotificationSettings()
  );
  const [notifOfflineQueue, setNotifOfflineQueue] = useState<OfflineNotificationQueueItem[]>(() =>
    loadOfflineNotificationQueue()
  );
  const [notifLogs, setNotifLogs] = useState<NotificationDecisionLog[]>(() =>
    loadNotificationDecisionLogs()
  );
  const [notifProcessing, setNotifProcessing] = useState(false);
  const notifSettingsRef = useRef(notifSettings);
  const notifQueueRef = useRef(notifOfflineQueue);
  useEffect(() => {
    notifSettingsRef.current = notifSettings;
  }, [notifSettings]);
  useEffect(() => {
    notifQueueRef.current = notifOfflineQueue;
  }, [notifOfflineQueue]);

  // Sync saldo siap pakai & 3 riwayat terbaru ke widget Android Home Screen
  useEffect(() => {
    if (!state.preferences.isLoggedIn) return;
    const timer = window.setTimeout(() => {
      const spendableTotal = state.wallets
        .filter((w) => !w.excludeFromSpendable)
        .reduce((sum, w) => sum + computeWalletBalance(w, state.transactions), 0);

      const walletMap = new Map(state.wallets.map((w) => [w.id, w.name]));
      const catMap = new Map(state.categories.map((c) => [c.id, c.name]));

      const sortedRecent = [...state.transactions]
        .sort((a, b) => {
          const da = `${a.date || ''}T${a.time || '00:00'}`;
          const db = `${b.date || ''}T${b.time || '00:00'}`;
          if (da !== db) return db.localeCompare(da);
          return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
        })
        .slice(0, 3);

      const recent: WidgetRecentItem[] = sortedRecent.map((tx) => {
        const walletLabel =
          tx.type === 'transfer'
            ? `${walletMap.get(tx.walletId) || 'Asal'} → ${walletMap.get(tx.toWalletId || '') || 'Tujuan'}`
            : walletMap.get(tx.walletId) || tx.paymentMethod || catMap.get(tx.categoryId) || '';
        const dateLabel = formatShortDate(tx.date);
        const amountText =
          tx.type === 'income'
            ? `+${formatIDR(tx.amount)}`
            : tx.type === 'expense'
              ? `-${formatIDR(tx.amount)}`
              : formatIDR(tx.amount);
        return {
          title: tx.title || 'Transaksi',
          subtitle: [walletLabel, dateLabel].filter(Boolean).join(' · '),
          amountText,
          kind: tx.type,
        };
      });

      void syncWidgetSnapshot({
        totalBalanceText: formatIDR(spendableTotal),
        totalBalanceAmount: Math.round(spendableTotal),
        hideBalances: Boolean(state.preferences.hideBalances),
        recent,
        wallets: state.wallets.map((w) => ({ id: w.id, name: w.name })),
      });
    }, 200);

    return () => window.clearTimeout(timer);
  }, [
    state.preferences.isLoggedIn,
    state.preferences.hideBalances,
    state.wallets,
    state.transactions,
    state.categories,
  ]);

  // Konsumsi antrean catatan cepat & arah menu dari widget Android saat app dibuka / kembali aktif
  const drainWidgetBridge = useCallback(async () => {
    if (!stateRef.current.preferences.isLoggedIn) return;
    if (widgetDrainInFlightRef.current) return;
    widgetDrainInFlightRef.current = true;
    try {
      const targetMenu = await consumePendingWidgetMenu();
      if (targetMenu === 'transactions' || targetMenu === 'dashboard') {
        navigateTo(targetMenu);
      }

      const pendingEntries = await consumePendingWidgetEntries();
      if (pendingEntries.length === 0) return;

      let workingState = stateRef.current;
      let addedCount = 0;
      let skippedCount = 0;
      const addedLabels: string[] = [];

      for (const entry of pendingEntries) {
        const rawText = entry.text.trim();
        if (!rawText) continue;

        const ov = entry.overrides;
        let parsed = parseQuickCommand(
          rawText,
          workingState.wallets,
          workingState.categories,
          ov?.kind === 'debt' && ov.debtKind === 'receivable'
            ? 'expense'
            : ov?.kind === 'debt' && ov.debtKind === 'debt'
              ? 'income'
              : undefined,
          ov?.kind
        );

        if (ov?.kind) {
          parsed = {
            ...parsed,
            kind: ov.kind,
            ...(ov.debtKind ? { debtKind: ov.debtKind } : {}),
            ...(ov.savingsAction ? { savingsAction: ov.savingsAction } : {}),
          };
        }

        const parsedDate = new Date(entry.createdAt);
        let entryDate = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
        if (ov?.date && /^\d{4}-\d{2}-\d{2}$/.test(ov.date)) {
          const [y, m, d] = ov.date.split('-').map(Number);
          const localChosen = new Date(y, m - 1, d, entryDate.getHours(), entryDate.getMinutes());
          if (!Number.isNaN(localChosen.getTime())) {
            entryDate = localChosen;
          }
        }

        const execRes = executeQuickCommand(parsed, workingState, {
          entryDate,
          overrideWalletId: ov?.walletId,
          overridePersonName: ov?.personName,
          overrideGoalName: ov?.goalName,
          overrideUpdateWallet: ov?.updateWallet,
          sourceLabel: 'Widget Android',
        });

        if (execRes.ok) {
          workingState = execRes.nextState;
          addedCount += 1;
          addedLabels.push(ov?.personName || ov?.goalName || parsed.title || rawText);
        } else {
          skippedCount += 1;
        }
      }

      if (addedCount > 0) {
        const finalState = workingState;
        stateRef.current = finalState;
        setState(finalState);
        setAutoSyncTick((n) => n + 1);
        const preview = addedLabels.slice(0, 2).join(', ');
        showToast(
          skippedCount > 0
            ? `${addedCount} catatan widget masuk (${preview}; ${skippedCount} gagal dibaca).`
            : `${addedCount} catatan widget masuk (${preview}) & antre ke Google Sheets.`
        );
      } else if (skippedCount > 0) {
        showToast(`${skippedCount} catatan widget gagal dibaca karena tanpa nominal atau target belum ada.`);
      }
    } finally {
      widgetDrainInFlightRef.current = false;
    }
  }, [navigateTo, showToast]);

  // Konsumsi antrean notifikasi bank Android + proses Antrean Offline lewat Gemini AI saat online
  const drainNotificationBridge = useCallback(
    async (manualTrigger = false) => {
      if (!stateRef.current.preferences.isLoggedIn) return;
      if (notifDrainInFlightRef.current) return;
      notifDrainInFlightRef.current = true;
      setNotifProcessing(true);

      try {
        // 0. If enabled, sweep currently active notifications in the Android status bar too
        if (notifSettingsRef.current.enabled) {
          await scanActiveNativeNotifications();
        }
        // 1. Pull newly captured notifications, background auto-recorded transactions & ignored logs
        const nativeRes = await consumeNativePendingNotifications();
        let nextLogs = loadNotificationDecisionLogs();
        const autoMerge = notifSettingsRef.current.autoMergeTransfers !== false;

        if (nativeRes.blockedCount > 0) {
          nextLogs = appendNotificationDecisionLog({
            appName: 'Keamanan HP',
            walletName: '',
            status: 'blocked_otp',
            summary: `${nativeRes.blockedCount} notifikasi sensitif/kosong diblokir`,
            reason: 'Disaring lokal sebelum masuk antrean AI.',
          });
        }

        for (const bgLog of nativeRes.bgLogs) {
          nextLogs = appendNotificationDecisionLog({
            appName: bgLog.appName,
            walletName: bgLog.walletName,
            status: bgLog.status,
            summary: bgLog.summary,
            reason: bgLog.reason,
          });
        }

        // 1b. Absorb transactions already analyzed by Gemini AI & displayed on Home Screen Widget (no double AI call!)
        let workingState = stateRef.current;
        let autoRecordedCount = 0;
        let autoMergedCount = 0;
        if (nativeRes.autoRecorded.length > 0) {
          for (const autoItem of nativeRes.autoRecorded) {
            if (!autoItem.ai.isTransaction || autoItem.ai.classification === 'ignore') continue;
            const applied = applyVerifiedNotificationToState(
              workingState,
              autoItem,
              autoItem.ai,
              autoMerge
            );
            workingState = applied.nextState;
            if (applied.status === 'merged_transfer') {
              autoMergedCount += 1;
            } else {
              autoRecordedCount += 1;
            }
            nextLogs = appendNotificationDecisionLog({
              appName: autoItem.appName,
              walletName: autoItem.walletName,
              status: applied.status,
              summary: applied.summary,
              amount: autoItem.ai.amount,
              txType: autoItem.ai.classification,
              reason: autoItem.ai.reason,
            });
          }
          if (autoRecordedCount > 0 || autoMergedCount > 0) {
            stateRef.current = workingState;
            setState(workingState);
            setAutoSyncTick((n) => n + 1);
          }
        }

        // Combine existing offline queue with freshly received raw/offline native notifications
        let combinedQueue: OfflineNotificationQueueItem[] = [
          ...notifQueueRef.current,
          ...nativeRes.notifications.map((n) => ({
            ...n,
            status: 'pending' as const,
            attempts: 0,
          })),
        ];

        if (combinedQueue.length === 0) {
          setNotifLogs(nextLogs);
          if (autoRecordedCount > 0 || autoMergedCount > 0) {
            const parts: string[] = [];
            if (autoRecordedCount > 0) parts.push(`${autoRecordedCount} masuk dari widget`);
            if (autoMergedCount > 0) parts.push(`${autoMergedCount} transfer digabung`);
            showToast(`Notifikasi otomatis: ${parts.join(', ')}.`);
          }
          return;
        }

        // Persist immediately so nothing is lost if app closes while processing
        saveOfflineNotificationQueue(combinedQueue);
        notifQueueRef.current = combinedQueue;
        setNotifOfflineQueue(combinedQueue);

        const isDeviceOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
        if (isDeviceOffline) {
          if (nativeRes.notifications.length > 0) {
            nextLogs = appendNotificationDecisionLog({
              appName: 'Antrean Offline',
              walletName: '',
              status: 'offline_queued',
              summary: `${nativeRes.notifications.length} notifikasi menunggu internet`,
              reason: 'Akan dianalisis Gemini AI saat perangkat online.',
            });
            setNotifLogs(nextLogs);
            showToast(
              `${nativeRes.notifications.length} notifikasi disimpan ke Antrean Offline.`
            );
          } else if (manualTrigger) {
            showToast('Perangkat masih offline. Antrean akan diproses saat online.');
          }
          return;
        }

        const remainingQueue: OfflineNotificationQueueItem[] = [];
        let recordedCount = autoRecordedCount;
        let mergedCount = autoMergedCount;
        let ignoredCount = 0;

        for (const item of combinedQueue) {
          const analysis = await analyzeBankNotification(
            item,
            workingState.categories,
            workingState.syncConfig
          );

          if (!analysis.ok && analysis.shouldQueueOffline) {
            remainingQueue.push({
              ...item,
              status: 'error',
              attempts: (item.attempts || 0) + 1,
              lastError: analysis.error || 'Menunggu koneksi ke Gemini AI.',
            });
            continue;
          }

          if (!analysis.data?.isTransaction) {
            ignoredCount += 1;
            nextLogs = appendNotificationDecisionLog({
              appName: item.appName,
              walletName: item.walletName,
              status: analysis.source === 'local-security' ? 'blocked_otp' : 'ignored',
              summary: (item.title || item.text).slice(0, 60) || 'Notifikasi non-transaksi',
              reason: analysis.data?.reason || 'Bukan transfer/cashback nyata.',
            });
            continue;
          }

          const applied = applyVerifiedNotificationToState(
            workingState,
            item,
            analysis.data,
            autoMerge
          );
          workingState = applied.nextState;
          if (applied.status === 'merged_transfer') {
            mergedCount += 1;
          } else {
            recordedCount += 1;
          }

          nextLogs = appendNotificationDecisionLog({
            appName: item.appName,
            walletName: item.walletName,
            status: applied.status,
            summary: applied.summary,
            amount: analysis.data.amount,
            txType: analysis.data.classification === 'ignore' ? undefined : analysis.data.classification,
            reason: analysis.data.reason,
          });
        }

        saveOfflineNotificationQueue(remainingQueue);
        notifQueueRef.current = remainingQueue;
        setNotifOfflineQueue(remainingQueue);
        setNotifLogs(nextLogs);

        if (recordedCount > 0 || mergedCount > 0) {
          stateRef.current = workingState;
          setState(workingState);
          setAutoSyncTick((n) => n + 1);
          const parts: string[] = [];
          if (recordedCount > 0) parts.push(`${recordedCount} dicatat`);
          if (mergedCount > 0) parts.push(`${mergedCount} transfer digabung`);
          if (ignoredCount > 0) parts.push(`${ignoredCount} promo/OTP diabaikan`);
          if (remainingQueue.length > 0) parts.push(`${remainingQueue.length} tetap di antrean offline`);
          showToast(`Notifikasi AI: ${parts.join(', ')}.`);
        } else if (manualTrigger) {
          if (ignoredCount > 0 && remainingQueue.length === 0) {
            showToast(`${ignoredCount} notifikasi diabaikan (promo/non-transaksi).`);
          } else if (remainingQueue.length > 0) {
            showToast(`${remainingQueue.length} notifikasi masih menunggu koneksi AI.`);
          }
        }
      } finally {
        notifDrainInFlightRef.current = false;
        setNotifProcessing(false);
      }
    },
    [showToast]
  );

  useEffect(() => {
    if (!state.preferences.isLoggedIn) return;
    const ep = resolveEffectiveEndpoint(state.syncConfig);
    void syncNotificationConfigToNative(notifSettings, {
      webAppUrl: ep.isConfigured ? ep.webAppUrl : '',
      secretPin: ep.isConfigured ? ep.secretPin : '',
      categories: state.categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
    });
  }, [state.preferences.isLoggedIn, notifSettings, state.syncConfig, state.categories]);

  useEffect(() => {
    if (!state.preferences.isLoggedIn) return;
    void drainWidgetBridge();
    void drainNotificationBridge(false);

    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        backgroundedAtRef.current = Date.now();
        return;
      }
      if (document.visibilityState === 'visible') {
        const bgAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        const pinOk = /^\d{4,6}$/.test((stateRef.current.preferences.pinCode || '').trim());
        const lockActive =
          pinOk &&
          Boolean(
            stateRef.current.preferences.pinEnabled || stateRef.current.preferences.biometricEnabled
          );
        if (lockActive && bgAt !== null && Date.now() - bgAt >= 30_000) {
          setIsUnlocked(false);
        }
        void drainWidgetBridge();
        void drainNotificationBridge(false);
      }
    };
    const onFocus = () => {
      void drainWidgetBridge();
      void drainNotificationBridge(false);
    };
    const onOnline = () => {
      void drainNotificationBridge(false);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
    };
  }, [state.preferences.isLoggedIn, drainWidgetBridge, drainNotificationBridge]);

  const addUpdateLog = useCallback(
    (entry: Omit<UpdateLogEntry, 'id' | 'timestamp'>) => {
      const item: UpdateLogEntry = {
        ...entry,
        id: generateId('ul'),
        timestamp: new Date().toISOString(),
      };
      setState((prev) => ({
        ...prev,
        updateLogs: [item, ...prev.updateLogs].slice(0, 40),
      }));
    },
    []
  );

  const checkGitHubUpdates = useCallback(
    async (overrideRepo?: string, silent = false) => {
      const latestConfig = stateRef.current.updateConfig;
      const targetRepo = (overrideRepo ?? latestConfig.githubRepo).trim();
      const installedVersion = latestConfig.currentVersion;
      const res = await checkGitHubLatestRelease(targetRepo);
      const nowIso = new Date().toISOString();

      if (res.ok && res.release) {
        const release = res.release;
        const newer = isNewerVersion(release.version, installedVersion);
        setState((prev) => {
          const alreadyLoggedAvailable = prev.updateLogs.some(
            (l) => l.kind === 'available' && l.toVersion === release.version
          );
          const nextLogs: UpdateLogEntry[] = newer
            ? alreadyLoggedAvailable
              ? prev.updateLogs
              : [
                  {
                    id: generateId('ul'),
                    timestamp: nowIso,
                    fromVersion: prev.updateConfig.currentVersion,
                    toVersion: release.version,
                    releaseTitle: release.name,
                    notes: release.body,
                    kind: 'available' as const,
                  },
                  ...prev.updateLogs,
                ].slice(0, 40)
            : silent
              ? prev.updateLogs
              : [
                  {
                    id: generateId('ul'),
                    timestamp: nowIso,
                    fromVersion: prev.updateConfig.currentVersion,
                    toVersion: prev.updateConfig.currentVersion,
                    releaseTitle: release.name,
                    notes: `Tidak ada versi lebih baru (terpasang v${prev.updateConfig.currentVersion}).`,
                    kind: 'check' as const,
                  },
                  ...prev.updateLogs,
                ].slice(0, 40);

          return {
            ...prev,
            updateConfig: {
              ...prev.updateConfig,
              githubRepo: targetRepo,
              lastCheckedAt: nowIso,
              latestRelease: release,
            },
            updateLogs: nextLogs,
          };
        });

        return {
          ok: true,
          isNewer: newer,
          message: newer
            ? `Pembaruan ${release.name} (v${release.version}) tersedia di GitHub Releases!`
            : `Aplikasi sudah versi terbaru (v${installedVersion}).`,
        };
      }

      setState((prev) => ({
        ...prev,
        updateConfig: {
          ...prev.updateConfig,
          githubRepo: targetRepo,
          lastCheckedAt: nowIso,
        },
        updateLogs: silent
          ? prev.updateLogs
          : [
              {
                id: generateId('ul'),
                timestamp: nowIso,
                fromVersion: prev.updateConfig.currentVersion,
                toVersion: prev.updateConfig.currentVersion,
                releaseTitle: targetRepo || 'GitHub',
                notes: res.error || 'Gagal memeriksa rilis GitHub.',
                kind: 'error' as const,
              },
              ...prev.updateLogs,
            ].slice(0, 40),
      }));

      return {
        ok: false,
        message: res.error || 'Gagal memeriksa pembaruan.',
      };
    },
    []
  );

  const runAutoUpdateCheck = useCallback(
    async (forceRetry = false) => {
      const { autoCheckOnLaunch, githubRepo } = stateRef.current.updateConfig;
      if (!autoCheckOnLaunch || !githubRepo.trim()) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (autoCheckInFlightRef.current) return;

      const elapsed = Date.now() - lastAutoCheckAtRef.current;
      const minInterval = lastAutoCheckOkRef.current ? 45_000 : 8_000;
      if (!forceRetry && lastAutoCheckAtRef.current > 0 && elapsed < minInterval) {
        return;
      }

      autoCheckInFlightRef.current = true;
      lastAutoCheckAtRef.current = Date.now();
      try {
        const res = await checkGitHubUpdates(githubRepo, true);
        lastAutoCheckOkRef.current = Boolean(res.ok);
        if (res.ok && res.isNewer) {
          showToast(res.message);
        }
      } finally {
        autoCheckInFlightRef.current = false;
      }
    },
    [checkGitHubUpdates, showToast]
  );

  // Auto-check GitHub release on launch, when returning to app, on unlock, or when internet returns
  useEffect(() => {
    void runAutoUpdateCheck(true);

    const onFocusOrVisible = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void runAutoUpdateCheck(false);
      }
    };
    const onOnline = () => {
      void runAutoUpdateCheck(!lastAutoCheckOkRef.current);
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', onFocusOrVisible);
      window.addEventListener('online', onOnline);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onFocusOrVisible);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', onFocusOrVisible);
        window.removeEventListener('online', onOnline);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onFocusOrVisible);
      }
    };
  }, [runAutoUpdateCheck]);

  useEffect(() => {
    if (isUnlocked && state.preferences.isLoggedIn) {
      void runAutoUpdateCheck(!lastAutoCheckOkRef.current);
    }
  }, [isUnlocked, state.preferences.isLoggedIn, runAutoUpdateCheck]);

  const hasUpdateAvailable = useMemo(() => {
    if (!state.updateConfig.latestRelease) return false;
    return isNewerVersion(
      state.updateConfig.latestRelease.version,
      state.updateConfig.currentVersion
    );
  }, [state.updateConfig]);

  const handlePushSync = useCallback(
    async (overrideState?: FinanceState) => {
      const targetState = overrideState || stateRef.current;
      if (!resolveEffectiveEndpoint(targetState.syncConfig).isConfigured) {
        if (!overrideState) {
          navigateTo('sync_center');
          showToast('Atur koneksi Google Sheets terlebih dahulu.');
        }
        return;
      }

      if (isSyncingRef.current) {
        pendingResyncRef.current = true;
        return;
      }

      isSyncingRef.current = true;
      setIsSyncing(true);
      const res = await pushFinanceSnapshot(targetState.syncConfig, targetState);
      isSyncingRef.current = false;
      if (!pendingResyncRef.current) {
        setIsSyncing(false);
      }

      const nowIso = new Date().toISOString();
      if (res.ok) {
        const pushedIds = new Set(targetState.transactions.map((t) => t.id));
        const willResync = pendingResyncRef.current;
        setState((prev) => ({
          ...prev,
          transactions: prev.transactions.map((t) =>
            pushedIds.has(t.id) ? { ...t, syncStatus: 'synced' } : t
          ),
          syncQueue: willResync ? prev.syncQueue : [],
          syncConfig: {
            ...prev.syncConfig,
            connectionVerified: true,
            lastSyncAt: nowIso,
            spreadsheetUrl: res.spreadsheetUrl || prev.syncConfig.spreadsheetUrl,
            spreadsheetName: res.spreadsheetName || prev.syncConfig.spreadsheetName,
          },
          syncLogs: [
            {
              id: generateId('sl'),
              timestamp: nowIso,
              direction: 'push' as const,
              status: 'success' as const,
              message: res.message || 'Data berhasil dikirim ke Google Spreadsheet.',
            },
            ...prev.syncLogs,
          ].slice(0, 30),
        }));
      } else {
        setState((prev) => ({
          ...prev,
          syncLogs: [
            {
              id: generateId('sl'),
              timestamp: nowIso,
              direction: 'push' as const,
              status: 'error' as const,
              message: res.error || 'Gagal mengirim ke Google Spreadsheet.',
            },
            ...prev.syncLogs,
          ].slice(0, 30),
        }));
        if (!overrideState) {
          showToast(res.error || 'Sinkronisasi gagal, data tetap aman di antrean.');
        }
      }

      if (pendingResyncRef.current) {
        pendingResyncRef.current = false;
        void handlePushSync(stateRef.current);
      }
    },
    [navigateTo, showToast]
  );

  // Trigger Google Sheets push right after React commits any transaction/wallet mutation
  useEffect(() => {
    if (autoSyncTick === 0) return;
    const current = stateRef.current;
    if (
      !current.syncConfig.autoSyncOnSave ||
      !resolveEffectiveEndpoint(current.syncConfig).isConfigured ||
      (typeof navigator !== 'undefined' && !navigator.onLine)
    ) {
      return;
    }
    void handlePushSync(current);
  }, [autoSyncTick, handlePushSync]);

  // Auto-flush pending queue on startup, when internet returns, or when returning to app
  useEffect(() => {
    const flushIfReady = () => {
      const current = stateRef.current;
      if (
        current.syncConfig.autoSyncOnSave &&
        resolveEffectiveEndpoint(current.syncConfig).isConfigured &&
        current.syncQueue.length > 0 &&
        (typeof navigator === 'undefined' || navigator.onLine)
      ) {
        void handlePushSync(current);
      }
    };

    flushIfReady();

    const onOnline = () => flushIfReady();
    const onVisibility = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        flushIfReady();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', onOnline);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', onVisibility);
    }
    return () => {
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', onOnline);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', onVisibility);
      }
    };
  }, [handlePushSync]);

  const handlePullSync = useCallback(
    async (overrideConfig?: SyncConfig, overridePrefs?: AppPreferences) => {
      const current = stateRef.current;
      const targetConfig = overrideConfig || current.syncConfig;
      const targetPrefs = overridePrefs || current.preferences;

      if (!resolveEffectiveEndpoint(targetConfig).isConfigured) {
        navigateTo('sync_center');
        return;
      }
      setIsSyncing(true);
      const res = await pullFinanceSnapshot(targetConfig, targetPrefs);
      setIsSyncing(false);

      const nowIso = new Date().toISOString();
      if (res.ok && res.data) {
        setState((prev) => ({
          ...prev,
          wallets: res.data?.wallets?.length ? res.data.wallets : prev.wallets,
          categories: res.data?.categories?.length ? res.data.categories : prev.categories,
          transactions: res.data?.transactions || prev.transactions,
          goals: res.data?.goals || prev.goals,
          budgets: res.data?.budgets || prev.budgets,
          recurring: res.data?.recurring || prev.recurring,
          debts: res.data?.debts || prev.debts,
          wishlist: Array.isArray(res.data?.wishlist) ? res.data.wishlist : prev.wishlist || [],
          syncQueue: [],
          syncConfig: {
            ...prev.syncConfig,
            connectionVerified: true,
            lastSyncAt: nowIso,
            spreadsheetUrl: res.spreadsheetUrl || prev.syncConfig.spreadsheetUrl,
            spreadsheetName: res.spreadsheetName || prev.syncConfig.spreadsheetName,
          },
          syncLogs: [
            {
              id: generateId('sl'),
              timestamp: nowIso,
              direction: 'pull' as const,
              status: 'success' as const,
              message: 'Data terbaru berhasil ditarik dari Google Spreadsheet.',
            },
            ...prev.syncLogs,
          ].slice(0, 30),
        }));
        showToast('Data berhasil ditarik dari Google Spreadsheet.');
      } else {
        setState((prev) => ({
          ...prev,
          syncLogs: [
            {
              id: generateId('sl'),
              timestamp: nowIso,
              direction: 'pull' as const,
              status: 'error' as const,
              message: res.error || 'Gagal menarik data dari Spreadsheet.',
            },
            ...prev.syncLogs,
          ].slice(0, 30),
        }));
        showToast(res.error || 'Gagal menarik data dari Spreadsheet.');
      }
    },
    [navigateTo, showToast]
  );

  const handleExportExcel = useCallback(async () => {
    try {
      const res = await exportFinanceToExcel(stateRef.current);
      showToast(res.message);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Gagal membuat file Excel (.xlsx).');
    }
  }, [showToast]);

  const handleSaveTransaction = (data: {
    id?: string;
    type: TransactionType;
    amount: number;
    title?: string;
    paymentMethod?: string;
    categoryId: string;
    walletId: string;
    toWalletId?: string;
    date: string;
    time: string;
    note: string;
    items?: ReceiptLineItem[];
  }) => {
    const nowIso = new Date().toISOString();
    const isEdit = Boolean(data.id);
    const txId = data.id || generateId('tx');

    const newTx: Transaction = {
      id: txId,
      type: data.type,
      amount: data.amount,
      title: data.title,
      paymentMethod: data.paymentMethod,
      categoryId: data.categoryId,
      walletId: data.walletId,
      toWalletId: data.toWalletId,
      date: data.date,
      time: data.time,
      note: data.note,
      items: data.items,
      syncStatus: 'pending',
      updatedAt: nowIso,
    };

    const catName =
      data.title ||
      state.categories.find((c) => c.id === data.categoryId)?.name ||
      (data.type === 'transfer' ? 'Pindah Saldo' : 'Catatan');

    setState((prev) => {
      const nextTransactions = isEdit
        ? prev.transactions.map((t) => (t.id === txId ? newTx : t))
        : [newTx, ...prev.transactions];

      const queueItem = {
        id: generateId('sq'),
        action: 'upsert_transaction' as const,
        entityId: txId,
        label: `${data.type === 'income' ? 'Pemasukan' : data.type === 'expense' ? 'Pengeluaran' : 'Pindah Saldo'}: ${catName} (${formatIDR(data.amount)})`,
        createdAt: nowIso,
      };

      return {
        ...prev,
        transactions: nextTransactions,
        syncQueue: [queueItem, ...prev.syncQueue.filter((q) => q.entityId !== txId)],
      };
    });

    setAutoSyncTick((n) => n + 1);
  };

  const handleQuickCommandSave = (
    parsed: ParsedQuickCommand,
    overrideWalletId?: string,
    overrideToWalletId?: string,
    extra?: {
      personName?: string;
      goalName?: string;
      updateWallet?: boolean;
      entryDate?: string;
    }
  ) => {
    let customEntryDate: Date | undefined;
    if (extra?.entryDate && /^\d{4}-\d{2}-\d{2}$/.test(extra.entryDate)) {
      const now = new Date();
      const [y, m, d] = extra.entryDate.split('-').map(Number);
      const localChosen = new Date(y, m - 1, d, now.getHours(), now.getMinutes());
      if (!Number.isNaN(localChosen.getTime())) {
        customEntryDate = localChosen;
      }
    }

    const execRes = executeQuickCommand(parsed, stateRef.current, {
      entryDate: customEntryDate,
      overrideWalletId,
      overrideToWalletId,
      overridePersonName: extra?.personName,
      overrideGoalName: extra?.goalName,
      overrideUpdateWallet: extra?.updateWallet,
      sourceLabel: 'Catat Cepat',
    });

    if (!execRes.ok) {
      showToast(execRes.message);
      return;
    }

    stateRef.current = execRes.nextState;
    setState(execRes.nextState);
    if (execRes.shouldSync) {
      setAutoSyncTick((n) => n + 1);
    }
    showToast(execRes.message);
  };

  const handleDeleteTransaction = (id: string) => {
    const nowIso = new Date().toISOString();
    const target = state.transactions.find((t) => t.id === id);
    setState((prev) => ({
      ...prev,
      transactions: prev.transactions.filter((t) => t.id !== id),
      syncQueue: [
        {
          id: generateId('sq'),
          action: 'delete_transaction',
          entityId: id,
          label: `Hapus catatan (${target ? formatIDR(target.amount) : id})`,
          createdAt: nowIso,
        },
        ...prev.syncQueue.filter((q) => q.entityId !== id),
      ],
    }));
    setAutoSyncTick((n) => n + 1);
    showToast('Catatan dihapus.');
  };

  const handleGoalTransaction = (params: {
    goalId: string;
    kind: 'deposit' | 'withdraw';
    amount: number;
    fromOrToWalletId: string;
    note: string;
  }) => {
    const goal = state.goals.find((g) => g.id === params.goalId);
    if (!goal) return;

    if (!Number.isFinite(params.amount) || params.amount <= 0) {
      showToast('Jumlah uang tidak boleh minus atau nol. Catatan tidak berubah.');
      return;
    }

    if (params.kind === 'withdraw' && params.amount > goal.currentAmount) {
      showToast(
        `Jumlah pengambilan melebihi sisa tabungan (${formatIDR(goal.currentAmount)}). Catatan tidak berubah.`
      );
      return;
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const txId = generateId('tx');

    const sourceWalletId =
      params.kind === 'deposit' ? params.fromOrToWalletId : goal.walletId;
    const destWalletId =
      params.kind === 'deposit' ? goal.walletId : params.fromOrToWalletId;

    const tx: Transaction = {
      id: txId,
      type: 'transfer',
      amount: params.amount,
      categoryId: 'transfer',
      walletId: sourceWalletId,
      toWalletId: destWalletId,
      goalId: goal.id,
      date: toISODate(now),
      time: toHHMM(now),
      note: params.note,
      syncStatus: 'pending',
      updatedAt: nowIso,
    };

    setState((prev) => ({
      ...prev,
      transactions: [tx, ...prev.transactions],
      goals: prev.goals.map((g) => {
        if (g.id !== goal.id) return g;
        const nextCurrent =
          params.kind === 'deposit'
            ? g.currentAmount + params.amount
            : g.currentAmount - params.amount;
        return {
          ...g,
          currentAmount: nextCurrent,
          deposits: [
            {
              id: generateId('dep'),
              date: toISODate(now),
              amount: params.amount,
              walletId: params.fromOrToWalletId,
              kind: params.kind,
              note: params.note,
            },
            ...g.deposits,
          ],
        };
      }),
      syncQueue: [
        {
          id: generateId('sq'),
          action: 'upsert_transaction',
          entityId: txId,
          label: `${params.kind === 'deposit' ? 'Catat Tambah' : 'Catat Pakai'} Tabungan: ${goal.name} (${formatIDR(params.amount)})`,
          createdAt: nowIso,
        },
        ...prev.syncQueue,
      ],
    }));
    setAutoSyncTick((n) => n + 1);
    showToast(
      params.kind === 'deposit'
        ? `Penambahan tabungan ${goal.name} dicatat.`
        : `Penggunaan tabungan ${goal.name} dicatat.`
    );
  };

  const handleAdjustWalletBalance = (walletId: string, actualBalance: number) => {
    const wallet = state.wallets.find((w) => w.id === walletId);
    if (!wallet) return;
    const current = computeWalletBalance(wallet, state.transactions);
    const diff = actualBalance - current;
    if (diff === 0) {
      showToast('Saldo catatan sudah sesuai, tidak ada selisih.');
      return;
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const isIncome = diff > 0;
    const catId = isIncome
      ? state.categories.find((c) => c.type === 'income')?.id || 'cat_bonus'
      : state.categories.find((c) => c.type === 'expense')?.id || 'cat_belanja';

    const txId = generateId('tx');
    const adjTx: Transaction = {
      id: txId,
      type: isIncome ? 'income' : 'expense',
      amount: Math.abs(diff),
      categoryId: catId,
      walletId,
      date: toISODate(now),
      time: toHHMM(now),
      note: `Penyesuaian saldo ${wallet.name}`,
      syncStatus: 'pending',
      updatedAt: nowIso,
    };

    setState((prev) => ({
      ...prev,
      transactions: [adjTx, ...prev.transactions],
      syncQueue: [
        {
          id: generateId('sq'),
          action: 'upsert_transaction',
          entityId: txId,
          label: `Koreksi saldo ${wallet.name} (${formatIDR(Math.abs(diff))})`,
          createdAt: nowIso,
        },
        ...prev.syncQueue,
      ],
    }));
    setAutoSyncTick((n) => n + 1);
    showToast(`Catatan saldo ${wallet.name} disesuaikan.`);
  };

  const handleUpdateWallet = (params: {
    id: string;
    name: string;
    type: WalletType;
    color: string;
    initialBalance: number;
    adjustViaTransaction?: { actualBalance: number };
  }) => {
    const existing = state.wallets.find((w) => w.id === params.id);
    if (!existing) return;

    const now = new Date();
    const nowIso = now.toISOString();
    let extraTx: Transaction | null = null;

    if (params.adjustViaTransaction) {
      const current = computeWalletBalance(existing, state.transactions);
      const diff = params.adjustViaTransaction.actualBalance - current;
      if (diff !== 0) {
        const isIncome = diff > 0;
        const catId = isIncome
          ? state.categories.find((c) => c.type === 'income')?.id || 'cat_bonus'
          : state.categories.find((c) => c.type === 'expense')?.id || 'cat_belanja';
        extraTx = {
          id: generateId('tx'),
          type: isIncome ? 'income' : 'expense',
          amount: Math.abs(diff),
          categoryId: catId,
          walletId: params.id,
          date: toISODate(now),
          time: toHHMM(now),
          note: `Koreksi saldo ${params.name}`,
          syncStatus: 'pending',
          updatedAt: nowIso,
        };
      }
    }

    setState((prev) => ({
      ...prev,
      wallets: prev.wallets.map((w) =>
        w.id === params.id
          ? {
              ...w,
              name: params.name,
              type: params.type,
              color: params.color,
              initialBalance: params.adjustViaTransaction
                ? w.initialBalance
                : params.initialBalance,
            }
          : w
      ),
      transactions: extraTx ? [extraTx, ...prev.transactions] : prev.transactions,
      syncQueue: extraTx
        ? [
            {
              id: generateId('sq'),
              action: 'upsert_transaction' as const,
              entityId: extraTx.id,
              label: `Koreksi saldo ${params.name} (${formatIDR(extraTx.amount)})`,
              createdAt: nowIso,
            },
            ...prev.syncQueue,
          ]
        : prev.syncQueue,
    }));
    setAutoSyncTick((n) => n + 1);
    showToast(`Dompet ${params.name} berhasil diperbarui.`);
  };

  const handleQuickTransfer = (params: {
    fromWalletId: string;
    toWalletId: string;
    amount: number;
    adminFee?: number;
    note?: string;
  }) => {
    if (!params.fromWalletId || !params.toWalletId || params.fromWalletId === params.toWalletId) {
      showToast('Pilih dua dompet yang berbeda untuk transfer.');
      return;
    }
    if (!Number.isFinite(params.amount) || params.amount <= 0) return;

    const fromW = state.wallets.find((w) => w.id === params.fromWalletId);
    const toW = state.wallets.find((w) => w.id === params.toWalletId);
    const now = new Date();
    const nowIso = now.toISOString();
    const txId = generateId('tx');

    const transferTx: Transaction = {
      id: txId,
      type: 'transfer',
      amount: params.amount,
      title: `Transfer ${fromW?.name || 'Asal'} → ${toW?.name || 'Tujuan'}`,
      paymentMethod: `${fromW?.name || 'Asal'} → ${toW?.name || 'Tujuan'}`,
      categoryId: 'transfer',
      walletId: params.fromWalletId,
      toWalletId: params.toWalletId,
      date: toISODate(now),
      time: toHHMM(now),
      note: params.note || `Pindah saldo ke ${toW?.name || 'dompet tujuan'}`,
      syncStatus: 'pending',
      updatedAt: nowIso,
    };

    const extraTxs: Transaction[] = [transferTx];
    const extraQueue = [
      {
        id: generateId('sq'),
        action: 'upsert_transaction' as const,
        entityId: txId,
        label: `Transfer ${fromW?.name || ''} → ${toW?.name || ''} (${formatIDR(params.amount)})`,
        createdAt: nowIso,
      },
    ];

    if (params.adminFee && params.adminFee > 0) {
      const feeId = generateId('tx');
      const feeCatId =
        state.categories.find((c) => c.id === 'cat_tagihan')?.id ||
        state.categories.find((c) => c.type === 'expense')?.id ||
        'cat_lainnya';
      extraTxs.unshift({
        id: feeId,
        type: 'expense',
        amount: params.adminFee,
        title: `Biaya Admin Transfer (${fromW?.name || ''})`,
        categoryId: feeCatId,
        walletId: params.fromWalletId,
        date: toISODate(now),
        time: toHHMM(now),
        note: `Admin transfer ke ${toW?.name || ''}`,
        syncStatus: 'pending',
        updatedAt: nowIso,
      });
      extraQueue.unshift({
        id: generateId('sq'),
        action: 'upsert_transaction' as const,
        entityId: feeId,
        label: `Biaya admin transfer (${formatIDR(params.adminFee)})`,
        createdAt: nowIso,
      });
    }

    setState((prev) => ({
      ...prev,
      transactions: [...extraTxs, ...prev.transactions],
      syncQueue: [...extraQueue, ...prev.syncQueue],
    }));
    setAutoSyncTick((n) => n + 1);
    showToast(
      `Berhasil pindah ${formatIDR(params.amount)} dari ${fromW?.name || 'Asal'} ke ${toW?.name || 'Tujuan'}.`
    );
  };

  const handleLogRecurringNow = (item: RecurringItem) => {
    const now = new Date();
    const nowIso = now.toISOString();
    const periodKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const txId = generateId('tx');
    const newTx: Transaction = {
      id: txId,
      type: item.type,
      amount: item.amount,
      title: item.title,
      categoryId: item.categoryId,
      walletId: item.walletId,
      date: toISODate(now),
      time: toHHMM(now),
      note: `${item.title} (Rutin)`,
      syncStatus: 'pending',
      updatedAt: nowIso,
    };

    setState((prev) => ({
      ...prev,
      transactions: [newTx, ...prev.transactions],
      recurring: prev.recurring.map((r) =>
        r.id === item.id ? { ...r, lastLoggedPeriod: periodKey } : r
      ),
      syncQueue: [
        {
          id: generateId('sq'),
          action: 'upsert_transaction',
          entityId: txId,
          label: `Rutin: ${item.title} (${formatIDR(item.amount)})`,
          createdAt: nowIso,
        },
        ...prev.syncQueue,
      ],
    }));
    setAutoSyncTick((n) => n + 1);
    showToast(`${item.title} berhasil dicatat.`);
  };

  const handleRecordDebtPayment = (params: {
    debtId: string;
    amount: number;
    walletId: string;
    updateWallet: boolean;
    note: string;
  }) => {
    const debt = state.debts.find((d) => d.id === params.debtId);
    if (!debt) return;
    const now = new Date();
    const nowIso = now.toISOString();

    let extraTx: Transaction | null = null;
    if (params.updateWallet && params.walletId) {
      const isReceivable = debt.kind === 'receivable';
      const catId = isReceivable
        ? state.categories.find((c) => c.type === 'income')?.id || 'cat_bonus'
        : state.categories.find((c) => c.type === 'expense')?.id || 'cat_tagihan';
      extraTx = {
        id: generateId('tx'),
        type: isReceivable ? 'income' : 'expense',
        amount: params.amount,
        categoryId: catId,
        walletId: params.walletId,
        debtId: debt.id,
        date: toISODate(now),
        time: toHHMM(now),
        note: params.note,
        syncStatus: 'pending',
        updatedAt: nowIso,
      };
    }

    setState((prev) => ({
      ...prev,
      transactions: extraTx ? [extraTx, ...prev.transactions] : prev.transactions,
      debts: prev.debts.map((d) =>
        d.id === debt.id
          ? {
              ...d,
              paidAmount: Math.min(d.totalAmount, d.paidAmount + params.amount),
              payments: [
                {
                  id: generateId('dp'),
                  date: toISODate(now),
                  amount: params.amount,
                  walletId: params.walletId,
                  note: params.note,
                },
                ...d.payments,
              ],
            }
          : d
      ),
      syncQueue: extraTx
        ? [
            {
              id: generateId('sq'),
              action: 'upsert_transaction',
              entityId: extraTx.id,
              label: `Pembayaran ${debt.personName} (${formatIDR(params.amount)})`,
              createdAt: nowIso,
            },
            ...prev.syncQueue,
          ]
        : prev.syncQueue,
    }));
    if (extraTx) {
      setAutoSyncTick((n) => n + 1);
    }
    showToast('Catatan pembayaran disimpan.');
  };

  if (!state.preferences.isLoggedIn) {
    return (
      <div className="min-h-screen flex flex-col bg-[#ECEEF1] dark:bg-[#111318]">
        {import.meta.env.VITE_BUILD_TARGET !== 'apk' && (
          <PreviewZipTopBar onNotify={showToast} />
        )}
        <div className="flex-1 flex flex-col">
          <AuthGateScreen
            masterWebAppUrl={state.syncConfig.masterWebAppUrl}
            onAuthenticated={(payload: AuthResultPayload) => {
              const nextPrefs: AppPreferences = {
                ...state.preferences,
                userName: payload.userName,
                userEmail: payload.userEmail,
                username: payload.username,
                authHash: payload.authHash,
                isLoggedIn: true,
              };
              const nextSyncConfig: SyncConfig = {
                ...state.syncConfig,
                spreadsheetUrl: payload.spreadsheetUrl || state.syncConfig.spreadsheetUrl,
                spreadsheetName: payload.spreadsheetName || state.syncConfig.spreadsheetName,
                connectionVerified:
                  payload.spreadsheetUrl ? true : state.syncConfig.connectionVerified,
              };
              setState((prev) => {
                const merged = mergeDefaultWalletsAndCategories(prev.wallets, prev.categories);
                try {
                  localStorage.setItem(DEFAULTS_SEEDED_KEY, '1');
                } catch {
                  // ignore
                }
                return {
                  ...prev,
                  wallets: merged.wallets,
                  categories: merged.categories,
                  syncConfig: {
                    ...prev.syncConfig,
                    spreadsheetUrl: payload.spreadsheetUrl || prev.syncConfig.spreadsheetUrl,
                    spreadsheetName: payload.spreadsheetName || prev.syncConfig.spreadsheetName,
                    connectionVerified:
                      payload.spreadsheetUrl ? true : prev.syncConfig.connectionVerified,
                  },
                  preferences: {
                    ...prev.preferences,
                    userName: payload.userName,
                    userEmail: payload.userEmail,
                    username: payload.username,
                    authHash: payload.authHash,
                    isLoggedIn: true,
                  },
                };
              });
              setIsUnlocked(true);
              const isOnlineNow = typeof navigator === 'undefined' || navigator.onLine;
              const looksLikeDemo =
                state.transactions.some((t) => t.id === 'tx_1' || t.id === 'tx_2') &&
                state.wallets.some((w) => w.id === 'w_bca' || w.id === 'w_cash');
              if (
                payload.fromCloudLogin &&
                isOnlineNow &&
                resolveEffectiveEndpoint(nextSyncConfig).isConfigured &&
                (state.syncQueue.length === 0 || looksLikeDemo)
              ) {
                showToast(`Selamat datang kembali, ${payload.userName}! Mengambil data dari Spreadsheet...`);
                void handlePullSync(nextSyncConfig, nextPrefs);
                return;
              }
              const needsWalletSetup =
                state.wallets.length <= 1 &&
                state.wallets.every((w) => w.initialBalance === 0) &&
                state.transactions.length === 0;
              showToast(
                needsWalletSetup
                  ? `Selamat datang, ${payload.userName}! Silakan atur Dompet & Rekening Anda terlebih dahulu.`
                  : `Selamat datang, ${payload.userName}!`
              );
            }}
          />
        </div>
      </div>
    );
  }

  if (isLockConfigured && !isUnlocked) {
    return (
      <PinLockScreen
        expectedPin={state.preferences.pinCode}
        pinEnabled={state.preferences.pinEnabled}
        biometricEnabled={Boolean(state.preferences.biometricEnabled)}
        userName={state.preferences.userName}
        onUnlock={() => setIsUnlocked(true)}
      />
    );
  }

  const desktopNavGroups: {
    title: string;
    items: { id: MenuId; label: string; Icon: React.FC<{ className?: string }> }[];
  }[] = [
    {
      title: 'Utama',
      items: [
        { id: 'dashboard', label: 'Beranda', Icon: Home },
        { id: 'transactions', label: 'Catatan Keuangan', Icon: ListOrdered },
        { id: 'savings', label: 'Target Tabungan', Icon: Target },
        { id: 'reports', label: 'Laporan Keuangan', Icon: BarChart3 },
      ],
    },
    {
      title: 'Atur Uang',
      items: [
        { id: 'wallets', label: 'Dompet & Rekening', Icon: WalletIcon },
        { id: 'calendar', label: 'Kalender Keuangan', Icon: CalendarDays },
        { id: 'wishlist', label: 'Rencana Belanja', Icon: ShoppingBag },
        { id: 'budgeting', label: 'Batas Pengeluaran', Icon: PieChart },
        { id: 'recurring', label: 'Tagihan & Gaji Rutin', Icon: CalendarClock },
        { id: 'debts', label: 'Utang & Piutang', Icon: HandCoins },
        { id: 'categories', label: 'Daftar Kategori', Icon: Tags },
      ],
    },
    {
      title: 'Cadangan & Pengaturan',
      items: [
        { id: 'notification_sync', label: 'Baca Notifikasi', Icon: Bell },
        { id: 'sync_center', label: 'Google Sheets', Icon: FileSpreadsheet },
        { id: 'preferences', label: 'Pengaturan & PIN', Icon: ShieldCheck },
      ],
    },
  ];

  const isSubMenu = SUB_MENUS.includes(activeMenu);
  const { isLoggedIn, userName } = state.preferences;

  const renderUserChip = () => (
    <button
      type="button"
      onClick={() => setProfileModalOpen(true)}
      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800/90 border border-zinc-200/90 dark:border-zinc-700/80 hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors whitespace-nowrap shrink-0 shadow-2xs"
      aria-label="Profil pengguna login"
    >
      <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
      </span>
      <span className="text-[11px] font-semibold text-zinc-900 dark:text-zinc-100 truncate max-w-[110px]">
        {isLoggedIn ? userName : 'Masuk Akun'}
      </span>
    </button>
  );

  return (
    <div className="min-h-dvh flex flex-col bg-[#ECEEF1] dark:bg-[#111215] text-zinc-900 dark:text-zinc-100">
      {import.meta.env.VITE_BUILD_TARGET !== 'apk' && (
        <PreviewZipTopBar onNotify={showToast} />
      )}
      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        {/* Desktop Frosted Finder Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-zinc-100/80 dark:bg-zinc-900/80 backdrop-blur-md border-r border-zinc-200/80 dark:border-zinc-800 sticky top-0 h-dvh select-none">
        <div className="px-3.5 pt-3 pb-1 flex items-center justify-between">
          <FinderTrafficLights syncing={isSyncing} />
        </div>
        <div className="p-3 pt-2">
          <button
            type="button"
            onClick={() => setQuickModal({ open: true, editing: null })}
            className="w-full h-9 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" />
            Catat Transaksi
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 pb-6 space-y-4" aria-label="Menu Utama">
          {desktopNavGroups.map((group) => (
            <div key={group.title} className="space-y-0.5">
              <p className="px-2.5 mb-1 text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                {group.title}
              </p>
              {group.items.map(({ id, label, Icon }) => {
                const active = activeMenu === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => navigateTo(id)}
                    className={`w-full min-h-[34px] px-2.5 py-1 rounded-lg text-xs flex items-center justify-between gap-2 transition-all duration-200 active:scale-[0.98] ${
                      active
                        ? 'bg-blue-600 text-white font-semibold shadow-sm shadow-blue-600/25 translate-x-0.5'
                        : 'text-zinc-700 dark:text-zinc-300 font-medium hover:bg-zinc-200/70 dark:hover:bg-zinc-800/80'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 transition-transform duration-200 ${active ? 'scale-110' : ''}`} />
                      <span className="truncate">{label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>
      </aside>

      {/* Main Column (supports swipe-right to go back from sub-menus) */}
      <div
        className="flex-1 flex flex-col min-w-0"
        onTouchStart={(e) => {
          if (e.touches.length !== 1) return;
          const touchX = e.touches[0].clientX;
          const target = e.target as HTMLElement | null;
          const isEdgeSwipe =
            typeof window !== 'undefined' &&
            (touchX < 28 || touchX > window.innerWidth - 28);
          const ignored =
            isEdgeSwipe ||
            Boolean(
              target?.closest('input, textarea, select, [data-no-swipe="true"], .overflow-x-auto')
            );
          swipeRef.current = {
            x: touchX,
            y: e.touches[0].clientY,
            time: Date.now(),
            ignored,
          };
        }}
        onTouchEnd={(e) => {
          if (!swipeRef.current || swipeRef.current.ignored || !isSubMenu) {
            swipeRef.current = null;
            return;
          }
          const touch = e.changedTouches[0];
          const dx = touch.clientX - swipeRef.current.x;
          const dy = touch.clientY - swipeRef.current.y;
          const dt = Date.now() - swipeRef.current.time;
          swipeRef.current = null;

          if (dx > 65 && Math.abs(dx) > Math.abs(dy) * 1.4 && dt < 700) {
            goBackFromSubMenu();
          }
        }}
      >
        {/* Compact Mobile Top Bar (Traffic lights on top-left + clicked menu title only, User chip on top-right) */}
        <header className="lg:hidden sticky top-0 z-30 bg-zinc-100/90 dark:bg-zinc-900/90 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800 px-3 h-10 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <FinderTrafficLights compact syncing={isSyncing} />
            {isSubMenu && (
              <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 leading-tight truncate">
                {MENU_TITLES[activeMenu]}
              </p>
            )}
          </div>

          {/* Right Zone: Lock + User Name Box */}
          <div className="flex items-center gap-1 shrink-0">
            {isLockConfigured && (
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                aria-label="Kunci aplikasi"
                className="w-7 h-7 flex items-center justify-center rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-800"
              >
                <Lock className="w-3.5 h-3.5" />
              </button>
            )}
            {renderUserChip()}
          </div>
        </header>

        {/* Compact Desktop Top Bar */}
        <header className="hidden lg:flex items-center justify-between gap-6 px-5 h-10 bg-zinc-100/80 dark:bg-zinc-900/80 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800 sticky top-0 z-20">
          <div className="text-xs font-bold text-zinc-900 dark:text-zinc-100 whitespace-nowrap shrink-0">
            {activeMenu === 'dashboard' ? '' : MENU_TITLES[activeMenu]}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {isLockConfigured && (
              <button
                type="button"
                onClick={() => setIsUnlocked(false)}
                className="px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 flex items-center gap-1 whitespace-nowrap"
              >
                <Lock className="w-3 h-3" />
                Kunci
              </button>
            )}

            {renderUserChip()}
          </div>
        </header>

        {/* Content Viewport */}
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-6 pb-24 lg:py-6 lg:pb-8 space-y-4">
          {/* Auto-detected GitHub APK Update Popup Banner */}
          {hasUpdateAvailable &&
            state.updateConfig.latestRelease &&
            dismissedBannerVersion !== state.updateConfig.latestRelease.version && (
              <div
                role="region"
                aria-label="Pembaruan aplikasi tersedia"
                className="sticky top-12 z-20 rounded-2xl bg-blue-600 text-white px-4 py-3 space-y-2.5 shadow-lg border border-blue-500/70"
              >
                <div className="flex flex-wrap items-center justify-between gap-2.5">
                  <div className="min-w-0">
                    <p className="text-xs font-bold truncate">
                      Pembaruan Tersedia: {state.updateConfig.latestRelease.name}
                    </p>
                    <p className="text-[11px] text-blue-100 truncate">
                      Versi v{state.updateConfig.latestRelease.version} siap dipasang (terpasang v
                      {state.updateConfig.currentVersion})
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {state.updateConfig.latestRelease.apkUrl && (
                      <button
                        type="button"
                        disabled={bannerInstalling}
                        onClick={async () => {
                          const rel = state.updateConfig.latestRelease;
                          if (!rel?.apkUrl) return;
                          setBannerInstalling(true);
                          setBannerProgress(1);
                          try {
                            const res = await downloadAndInstallApk({
                              apkUrl: rel.apkUrl,
                              version: rel.version,
                              onProgress: (pct) => setBannerProgress(pct),
                            });
                            addUpdateLog({
                              fromVersion: state.updateConfig.currentVersion,
                              toVersion: rel.version,
                              releaseTitle: rel.name,
                              notes: res.message,
                              kind: 'download',
                            });
                            showToast(res.message);
                          } catch (err) {
                            const msg = err instanceof Error ? err.message : 'Gagal mengunduh APK.';
                            showToast(msg);
                          } finally {
                            setBannerInstalling(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 disabled:opacity-90 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap tabular-nums"
                      >
                        {bannerInstalling ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        {bannerInstalling ? `Mengunduh ${bannerProgress}%` : 'Install Update'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setShowUpdateDetail((v) => !v)}
                      className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold whitespace-nowrap"
                    >
                      {showUpdateDetail ? 'Tutup Detail' : 'Detail'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setShowUpdateDetail(false);
                        setDismissedBannerVersion(
                          state.updateConfig.latestRelease?.version || null
                        );
                      }}
                      className="px-2 py-1 text-xs text-blue-100 hover:text-white"
                      aria-label="Tutup banner update"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {bannerInstalling && (
                  <div className="w-full space-y-1 pt-0.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-blue-100 tabular-nums">
                      <span>Mengunduh file APK...</span>
                      <span>{bannerProgress}%</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-white/25 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-white transition-all duration-200"
                        style={{ width: `${Math.max(2, bannerProgress)}%` }}
                      />
                    </div>
                  </div>
                )}

                {showUpdateDetail && (
                  <div className="p-2.5 rounded-xl bg-blue-950/35 border border-white/15 text-[11px] text-blue-50 whitespace-pre-line leading-relaxed max-h-36 overflow-y-auto">
                    {formatCleanReleaseNotes(state.updateConfig.latestRelease.body)}
                  </div>
                )}
              </div>
            )}

          <div
            key={activeMenu}
            className={
              navTransition === 'right'
                ? 'fq-page-right'
                : navTransition === 'left'
                  ? 'fq-page-left'
                  : navTransition === 'up'
                    ? 'fq-page-up'
                    : ''
            }
          >
          {activeMenu === 'dashboard' && (
            <DashboardView
              wallets={state.wallets}
              categories={state.categories}
              transactions={state.transactions}
              goals={state.goals}
              budgets={state.budgets}
              paydayStartDay={state.preferences.paydayStartDay}
              hideBalances={state.preferences.hideBalances}
              syncConfig={state.syncConfig}
              showNewUserWalletNotice={
                !walletOnboardingDismissed &&
                state.wallets.length <= 1 &&
                state.wallets.every((w) => w.initialBalance === 0) &&
                state.transactions.length === 0
              }
              onDismissNewUserWalletNotice={() => {
                setWalletOnboardingDismissed(true);
                try {
                  localStorage.setItem('fq_wallet_setup_dismissed_v1', '1');
                } catch {
                  // ignore
                }
              }}
              onToggleHideBalances={() =>
                setState((prev) => ({
                  ...prev,
                  preferences: {
                    ...prev.preferences,
                    hideBalances: !prev.preferences.hideBalances,
                  },
                }))
              }
              onNavigate={navigateTo}
              onQuickAdd={() => setQuickModal({ open: true, editing: null })}
              onQuickCommandSave={handleQuickCommandSave}
              onEditTransaction={(tx) => setQuickModal({ open: true, editing: tx })}
            />
          )}

          {activeMenu === 'transactions' && (
            <TransactionsView
              transactions={state.transactions}
              categories={state.categories}
              wallets={state.wallets}
              hideBalances={state.preferences.hideBalances}
              onAddNew={() => setQuickModal({ open: true, editing: null })}
              onEdit={(tx) => setQuickModal({ open: true, editing: tx })}
              onDelete={handleDeleteTransaction}
            />
          )}

          {activeMenu === 'savings' && (
            <SavingsGoalsView
              goals={state.goals}
              wallets={state.wallets}
              hideBalances={state.preferences.hideBalances}
              onAlert={(msg) => showToast(msg)}
              onAddGoal={(goalData: Omit<SavingsGoal, 'id' | 'deposits'>) => {
                setState((prev) => ({
                  ...prev,
                  goals: [
                    ...prev.goals,
                    { ...goalData, id: generateId('goal'), deposits: [] },
                  ],
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Target tabungan baru ditambahkan.');
              }}
              onGoalTransaction={handleGoalTransaction}
              onDeleteGoal={(id) => {
                setState((prev) => ({
                  ...prev,
                  goals: prev.goals.filter((g) => g.id !== id),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Target tabungan dihapus.');
              }}
            />
          )}

          {activeMenu === 'reports' && (
            <ReportsView
              transactions={state.transactions}
              categories={state.categories}
              wallets={state.wallets}
              hideBalances={state.preferences.hideBalances}
              onExportExcel={() => void handleExportExcel()}
            />
          )}

          {activeMenu === 'more' && (
            <MoreMenuView
              currentVersion={state.updateConfig.currentVersion}
              notifOfflineCount={notifOfflineQueue.length}
              onNavigate={navigateTo}
            />
          )}

          {activeMenu === 'wallets' && (
            <WalletsView
              wallets={state.wallets}
              transactions={state.transactions}
              hideBalances={state.preferences.hideBalances}
              onAddWallet={(w: Omit<Wallet, 'id'>) => {
                setState((prev) => ({
                  ...prev,
                  wallets: [...prev.wallets, { ...w, id: generateId('w') }],
                }));
                setAutoSyncTick((n) => n + 1);
                showToast(`Dompet ${w.name} ditambahkan.`);
              }}
              onUpdateWallet={handleUpdateWallet}
              onQuickTransfer={handleQuickTransfer}
              onToggleExclude={(id) => {
                setState((prev) => ({
                  ...prev,
                  wallets: prev.wallets.map((w) =>
                    w.id === id
                      ? { ...w, excludeFromSpendable: !w.excludeFromSpendable }
                      : w
                  ),
                }));
                setAutoSyncTick((n) => n + 1);
              }}
              onAdjustBalance={handleAdjustWalletBalance}
              onDeleteWallet={(id) => {
                setState((prev) => ({
                  ...prev,
                  wallets: prev.wallets.filter((w) => w.id !== id),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Dompet dihapus.');
              }}
            />
          )}

          {activeMenu === 'calendar' && (
            <CalendarView
              transactions={state.transactions}
              categories={state.categories}
              wallets={state.wallets}
              recurring={state.recurring}
              debts={state.debts}
              paydayStartDay={state.preferences.paydayStartDay}
              hideBalances={state.preferences.hideBalances}
              onEditTransaction={(tx) => setQuickModal({ open: true, editing: tx })}
              onQuickAdd={() => setQuickModal({ open: true, editing: null })}
              onLogRecurringNow={handleLogRecurringNow}
            />
          )}

          {activeMenu === 'wishlist' && (
            <WishlistView
              items={state.wishlist || []}
              wallets={state.wallets}
              transactions={state.transactions}
              categories={state.categories}
              hideBalances={state.preferences.hideBalances}
              onAddItem={(item) => {
                const newItem: WishlistItem = {
                  ...item,
                  id: generateId('wish'),
                  status: 'planned',
                  createdAt: new Date().toISOString(),
                };
                setState((prev) => ({
                  ...prev,
                  wishlist: [newItem, ...(prev.wishlist || [])],
                }));
                setAutoSyncTick((n) => n + 1);
                showToast(`Rencana "${item.name}" ditambahkan.`);
              }}
              onUpdateItem={(updated) => {
                setState((prev) => ({
                  ...prev,
                  wishlist: (prev.wishlist || []).map((w) =>
                    w.id === updated.id ? updated : w
                  ),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast(`Rencana "${updated.name}" diperbarui.`);
              }}
              onMarkBought={({ item, walletId, recordTransaction }) => {
                const now = new Date();
                const nowIso = now.toISOString();
                let newTx: Transaction | null = null;
                if (recordTransaction && walletId) {
                  const catId =
                    item.categoryId ||
                    state.categories.find((c) => c.type === 'expense')?.id ||
                    'cat_belanja';
                  newTx = {
                    id: generateId('tx'),
                    type: 'expense',
                    amount: item.targetPrice,
                    title: item.name,
                    categoryId: catId,
                    walletId,
                    date: toISODate(now),
                    time: toHHMM(now),
                    note: item.note ? `Wishlist: ${item.note}` : 'Dibeli dari Rencana Belanja',
                    syncStatus: 'pending',
                    updatedAt: nowIso,
                  };
                }
                setState((prev) => ({
                  ...prev,
                  transactions: newTx ? [newTx, ...prev.transactions] : prev.transactions,
                  wishlist: (prev.wishlist || []).map((w) =>
                    w.id === item.id
                      ? { ...w, status: 'bought', resolvedAt: nowIso }
                      : w
                  ),
                  syncQueue: newTx
                    ? [
                        {
                          id: generateId('sq'),
                          action: 'upsert_transaction' as const,
                          entityId: newTx.id,
                          label: `Beli Wishlist: ${item.name} (${formatIDR(item.targetPrice)})`,
                          createdAt: nowIso,
                        },
                        ...prev.syncQueue,
                      ]
                    : prev.syncQueue,
                }));
                setAutoSyncTick((n) => n + 1);
                showToast(
                  recordTransaction
                    ? `"${item.name}" ditandai terbeli & dicatat ke pengeluaran.`
                    : `"${item.name}" ditandai sudah dibeli.`
                );
              }}
              onChangeStatus={(id, status) => {
                const nowIso = new Date().toISOString();
                setState((prev) => ({
                  ...prev,
                  wishlist: (prev.wishlist || []).map((w) =>
                    w.id === id
                      ? {
                          ...w,
                          status,
                          resolvedAt: status === 'planned' ? undefined : nowIso,
                        }
                      : w
                  ),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast(
                  status === 'cancelled'
                    ? 'Rencana dibatalkan — lumayan makin hemat!'
                    : status === 'planned'
                      ? 'Rencana dikembalikan ke daftar aktif.'
                      : 'Status rencana diperbarui.'
                );
              }}
              onDeleteItem={(id) => {
                setState((prev) => ({
                  ...prev,
                  wishlist: (prev.wishlist || []).filter((w) => w.id !== id),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Rencana belanja dihapus.');
              }}
            />
          )}

          {activeMenu === 'budgeting' && (
            <BudgetingView
              budgets={state.budgets}
              categories={state.categories}
              transactions={state.transactions}
              paydayStartDay={state.preferences.paydayStartDay}
              hideBalances={state.preferences.hideBalances}
              onSaveBudget={(categoryId, limitAmount) => {
                setState((prev) => {
                  const exists = prev.budgets.find((b) => b.categoryId === categoryId);
                  if (exists) {
                    return {
                      ...prev,
                      budgets: prev.budgets.map((b) =>
                        b.categoryId === categoryId ? { ...b, limitAmount } : b
                      ),
                    };
                  }
                  return {
                    ...prev,
                    budgets: [
                      ...prev.budgets,
                      { id: generateId('b'), categoryId, limitAmount },
                    ],
                  };
                });
                setAutoSyncTick((n) => n + 1);
                showToast('Batas anggaran disimpan.');
              }}
              onDeleteBudget={(id) => {
                setState((prev) => ({
                  ...prev,
                  budgets: prev.budgets.filter((b) => b.id !== id),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Anggaran dihapus.');
              }}
            />
          )}

          {activeMenu === 'recurring' && (
            <RecurringView
              items={state.recurring}
              categories={state.categories}
              wallets={state.wallets}
              hideBalances={state.preferences.hideBalances}
              onAddItem={(item) => {
                setState((prev) => ({
                  ...prev,
                  recurring: [...prev.recurring, { ...item, id: generateId('rec') }],
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Jadwal rutin ditambahkan.');
              }}
              onUpdateItem={(updated) => {
                setState((prev) => ({
                  ...prev,
                  recurring: prev.recurring.map((r) =>
                    r.id === updated.id ? updated : r
                  ),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Jadwal rutin diperbarui.');
              }}
              onMarkPeriodDone={(id, periodKey) => {
                setState((prev) => ({
                  ...prev,
                  recurring: prev.recurring.map((r) =>
                    r.id === id ? { ...r, lastLoggedPeriod: periodKey } : r
                  ),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Ditandai selesai bulan ini tanpa mencatat ulang saldo.');
              }}
              onLogNow={handleLogRecurringNow}
              onDeleteItem={(id) => {
                setState((prev) => ({
                  ...prev,
                  recurring: prev.recurring.filter((r) => r.id !== id),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Jadwal rutin dihapus.');
              }}
            />
          )}

          {activeMenu === 'debts' && (
            <DebtsView
              debts={state.debts}
              wallets={state.wallets}
              hideBalances={state.preferences.hideBalances}
              onAddDebt={(d: Omit<DebtRecord, 'id' | 'payments' | 'paidAmount'>) => {
                setState((prev) => ({
                  ...prev,
                  debts: [
                    ...prev.debts,
                    { ...d, id: generateId('debt'), paidAmount: 0, payments: [] },
                  ],
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Catatan utang/piutang disimpan.');
              }}
              onRecordPayment={handleRecordDebtPayment}
              onDeleteDebt={(id) => {
                setState((prev) => ({
                  ...prev,
                  debts: prev.debts.filter((d) => d.id !== id),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Catatan utang/piutang dihapus.');
              }}
            />
          )}

          {activeMenu === 'categories' && (
            <CategoriesView
              categories={state.categories}
              onAddCategory={(cat: Omit<Category, 'id'>) => {
                setState((prev) => ({
                  ...prev,
                  categories: [...prev.categories, { ...cat, id: generateId('cat') }],
                }));
                setAutoSyncTick((n) => n + 1);
                showToast(`Kategori ${cat.name} ditambahkan.`);
              }}
              onDeleteCategory={(id) => {
                setState((prev) => ({
                  ...prev,
                  categories: prev.categories.filter((c) => c.id !== id),
                }));
                setAutoSyncTick((n) => n + 1);
                showToast('Kategori dihapus.');
              }}
            />
          )}

          {(activeMenu === 'sync_center' || activeMenu === 'spreadsheet_setup') && (
            <SyncCenterView
              syncConfig={state.syncConfig}
              preferences={state.preferences}
              syncQueue={state.syncQueue}
              isSyncing={isSyncing}
              onPushNow={() => handlePushSync()}
              onPullNow={() => void handlePullSync()}
              onExportExcel={() => void handleExportExcel()}
              onNotify={showToast}
              onSaveConfig={(next: SyncConfig) => {
                setState((prev) => ({ ...prev, syncConfig: next }));
                if (next.autoSyncOnSave && resolveEffectiveEndpoint(next).isConfigured) {
                  setAutoSyncTick((n) => n + 1);
                }
              }}
            />
          )}

          {activeMenu === 'notification_sync' && (
            <NotificationAutoView
              wallets={state.wallets}
              categories={state.categories}
              syncConfig={state.syncConfig}
              settings={notifSettings}
              offlineQueue={notifOfflineQueue}
              decisionLogs={notifLogs}
              processingQueue={notifProcessing}
              onUpdateSettings={(next) => {
                setNotifSettings(next);
                saveNotificationSettings(next);
              }}
              onProcessOfflineQueue={() => drainNotificationBridge(true)}
              onRemoveQueueItem={(id) => {
                const next = notifQueueRef.current.filter((q) => q.id !== id);
                saveOfflineNotificationQueue(next);
                notifQueueRef.current = next;
                setNotifOfflineQueue(next);
              }}
              onClearOfflineQueue={() => {
                saveOfflineNotificationQueue([]);
                notifQueueRef.current = [];
                setNotifOfflineQueue([]);
                showToast('Antrean offline notifikasi dikosongkan.');
              }}
              onClearLogs={() => setNotifLogs([])}
              onNotify={showToast}
            />
          )}

          {activeMenu === 'preferences' && (
            <PreferencesSecurityView
              state={state}
              hasSafetyBackup={hasSafetyBackup}
              onRestoreSafetyBackup={() => {
                try {
                  const raw = localStorage.getItem('fq_safety_backup_v1');
                  if (!raw) return;
                  const parsed = JSON.parse(raw) as FinanceState;
                  if (Array.isArray(parsed.wallets) && Array.isArray(parsed.transactions)) {
                    setState(parsed);
                  }
                } catch {
                  // Abaikan jika gagal membaca backup
                }
              }}
              onUpdatePreferences={(prefs: AppPreferences) =>
                setState((prev) => ({ ...prev, preferences: prefs }))
              }
              onRestoreJson={(nextState) => setState(nextState)}
              onResetEmpty={() =>
                setState((prev) => {
                  try {
                    localStorage.setItem('fq_safety_backup_v1', JSON.stringify(prev));
                    setHasSafetyBackup(true);
                  } catch {
                    // Abaikan jika storage penuh
                  }
                  return {
                    ...CLEAN_INITIAL_STATE,
                    syncConfig: prev.syncConfig,
                    preferences: {
                      ...CLEAN_INITIAL_STATE.preferences,
                      userName: prev.preferences.userName,
                      userEmail: prev.preferences.userEmail,
                      username: prev.preferences.username,
                      authHash: prev.preferences.authHash,
                      isLoggedIn: prev.preferences.isLoggedIn,
                      theme: prev.preferences.theme,
                      pinCode: prev.preferences.pinCode,
                      pinEnabled: prev.preferences.pinEnabled,
                      biometricEnabled: prev.preferences.biometricEnabled,
                    },
                  };
                })
              }
              onLoadDemo={() =>
                setState((prev) => {
                  try {
                    localStorage.setItem('fq_safety_backup_v1', JSON.stringify(prev));
                    setHasSafetyBackup(true);
                  } catch {
                    // Abaikan jika storage penuh
                  }
                  return {
                    ...DEMO_FINANCE_STATE,
                    syncConfig: prev.syncConfig,
                    preferences: prev.preferences,
                  };
                })
              }
            />
          )}
          </div>
        </main>
      </div>

      {/* Mobile Fixed Bottom Bar (Finder Frosted Chrome + Raised Blue + Button) */}
      <nav
        aria-label="Navigasi Mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-zinc-100/95 dark:bg-zinc-900/95 backdrop-blur-md border-t border-zinc-200 dark:border-zinc-800 grid grid-cols-5 items-center px-1"
      >
        <button
          type="button"
          onClick={() => navigateTo('dashboard')}
          className={`group h-full flex flex-col items-center justify-center gap-0.5 text-[10px] transition-all duration-200 active:scale-90 ${
            activeMenu === 'dashboard'
              ? 'text-blue-600 dark:text-blue-400 font-bold'
              : 'text-zinc-500 dark:text-zinc-400 font-semibold'
          }`}
        >
          <span
            className={`w-11 h-7 rounded-full flex items-center justify-center transition-all duration-250 ${
              activeMenu === 'dashboard'
                ? 'bg-blue-600/15 dark:bg-blue-500/20 shadow-xs ring-1 ring-blue-500/25 fq-nav-pop'
                : 'group-hover:bg-zinc-200/60 dark:group-hover:bg-zinc-800/60'
            }`}
          >
            <Home className="w-[18px] h-[18px]" />
          </span>
          <span>Beranda</span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('transactions')}
          className={`group h-full flex flex-col items-center justify-center gap-0.5 text-[10px] transition-all duration-200 active:scale-90 ${
            activeMenu === 'transactions'
              ? 'text-blue-600 dark:text-blue-400 font-bold'
              : 'text-zinc-500 dark:text-zinc-400 font-semibold'
          }`}
        >
          <span
            className={`w-11 h-7 rounded-full flex items-center justify-center transition-all duration-250 ${
              activeMenu === 'transactions'
                ? 'bg-blue-600/15 dark:bg-blue-500/20 shadow-xs ring-1 ring-blue-500/25 fq-nav-pop'
                : 'group-hover:bg-zinc-200/60 dark:group-hover:bg-zinc-800/60'
            }`}
          >
            <ListOrdered className="w-[18px] h-[18px]" />
          </span>
          <span>Transaksi</span>
        </button>

        {/* Center Raised + Button */}
        <div className="flex items-center justify-center">
          <button
            key={fabPulse}
            type="button"
            onClick={() => {
              setFabPulse((n) => n + 1);
              setQuickModal({ open: true, editing: null });
            }}
            aria-label="Catat Transaksi Cepat"
            className={`-mt-6 w-13 h-13 rounded-full bg-blue-600 hover:bg-blue-700 text-white shadow-lg shadow-blue-600/35 flex items-center justify-center active:scale-90 hover:scale-105 transition-all duration-200 border-4 border-[#ECEEF1] dark:border-[#111215] ${
              fabPulse > 0 ? 'fq-fab-pop' : ''
            }`}
          >
            <Plus
              className={`w-6 h-6 stroke-[2.5] transition-transform duration-300 ${
                quickModal.open ? 'rotate-45' : 'rotate-0'
              }`}
            />
          </button>
        </div>

        <button
          type="button"
          onClick={() => navigateTo('reports')}
          className={`group h-full flex flex-col items-center justify-center gap-0.5 text-[10px] transition-all duration-200 active:scale-90 ${
            activeMenu === 'reports'
              ? 'text-blue-600 dark:text-blue-400 font-bold'
              : 'text-zinc-500 dark:text-zinc-400 font-semibold'
          }`}
        >
          <span
            className={`w-11 h-7 rounded-full flex items-center justify-center transition-all duration-250 ${
              activeMenu === 'reports'
                ? 'bg-blue-600/15 dark:bg-blue-500/20 shadow-xs ring-1 ring-blue-500/25 fq-nav-pop'
                : 'group-hover:bg-zinc-200/60 dark:group-hover:bg-zinc-800/60'
            }`}
          >
            <BarChart3 className="w-[18px] h-[18px]" />
          </span>
          <span>Laporan</span>
        </button>

        <button
          type="button"
          onClick={() => navigateTo('more')}
          className={`group h-full flex flex-col items-center justify-center gap-0.5 text-[10px] transition-all duration-200 active:scale-90 ${
            activeMenu === 'more' || isSubMenu
              ? 'text-blue-600 dark:text-blue-400 font-bold'
              : 'text-zinc-500 dark:text-zinc-400 font-semibold'
          }`}
        >
          <span
            className={`w-11 h-7 rounded-full flex items-center justify-center transition-all duration-250 ${
              activeMenu === 'more' || isSubMenu
                ? 'bg-blue-600/15 dark:bg-blue-500/20 shadow-xs ring-1 ring-blue-500/25 fq-nav-pop'
                : 'group-hover:bg-zinc-200/60 dark:group-hover:bg-zinc-800/60'
            }`}
          >
            <LayoutGrid className="w-[18px] h-[18px]" />
          </span>
          <span>Menu</span>
        </button>
      </nav>

      {/* Quick Entry Modal */}
      <QuickEntryModal
        open={quickModal.open}
        editing={quickModal.editing}
        categories={state.categories}
        wallets={state.wallets}
        syncConfig={state.syncConfig}
        onOpenWallets={() => navigateTo('wallets')}
        onOpenCategories={() => navigateTo('categories')}
        onClose={() => setQuickModal({ open: false, editing: null })}
        onSave={handleSaveTransaction}
      />

      {/* User Login / Profile Modal */}
      <UserProfileModal
        open={profileModalOpen}
        preferences={state.preferences}
        onClose={() => setProfileModalOpen(false)}
        onSaveProfile={(name, email) => {
          setState((prev) => ({
            ...prev,
            preferences: {
              ...prev.preferences,
              userName: name,
              userEmail: email,
              isLoggedIn: true,
            },
          }));
          showToast(`Masuk sebagai ${name}.`);
        }}
        onLogout={() => {
          setState((prev) => ({
            ...prev,
            preferences: {
              ...prev.preferences,
              userName: 'Belum Login',
              userEmail: '',
              username: '',
              authHash: '',
              isLoggedIn: false,
            },
          }));
          showToast('Anda keluar dari profil pengguna.');
        }}
      />

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2.5 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold shadow-lg flex items-center gap-2 whitespace-nowrap"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 dark:text-emerald-600 shrink-0" />
          <span>{toast}</span>
        </div>
      )}
      </div>
    </div>
  );
}

export default App;

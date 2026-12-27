export type MenuId =
  | 'dashboard'
  | 'transactions'
  | 'savings'
  | 'reports'
  | 'more'
  | 'wallets'
  | 'budgeting'
  | 'recurring'
  | 'debts'
  | 'categories'
  | 'calendar'
  | 'wishlist'
  | 'sync_center'
  | 'spreadsheet_setup'
  | 'notification_sync'
  | 'preferences';

export type TransactionType = 'expense' | 'income' | 'transfer';
export type WalletType = 'cash' | 'bank' | 'ewallet' | 'savings' | 'investment';
export type SyncStatus = 'synced' | 'pending';

export type CategoryIconName =
  | 'utensils'
  | 'car'
  | 'shopping-bag'
  | 'receipt'
  | 'gamepad'
  | 'heart-pulse'
  | 'graduation-cap'
  | 'home'
  | 'gift'
  | 'briefcase'
  | 'trending-up'
  | 'coins'
  | 'coffee'
  | 'smartphone'
  | 'plane'
  | 'wrench';

export interface Wallet {
  id: string;
  name: string;
  type: WalletType;
  initialBalance: number;
  excludeFromSpendable: boolean;
  color: string;
  note?: string;
}

export interface Category {
  id: string;
  name: string;
  type: 'expense' | 'income';
  icon: CategoryIconName;
  color: string;
}

export interface ReceiptLineItem {
  id: string;
  name: string;
  qty: number;
  price: number;
}

export interface Transaction {
  id: string;
  type: TransactionType;
  amount: number;
  title?: string;
  paymentMethod?: string;
  categoryId: string;
  walletId: string;
  toWalletId?: string;
  goalId?: string;
  debtId?: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  note: string;
  items?: ReceiptLineItem[];
  syncStatus: SyncStatus;
  updatedAt: string;
}

export interface GoalDeposit {
  id: string;
  date: string;
  amount: number;
  walletId: string;
  kind: 'deposit' | 'withdraw';
  note: string;
}

export interface SavingsGoal {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  deadline: string; // YYYY-MM-DD
  walletId: string;
  color: string;
  note?: string;
  deposits: GoalDeposit[];
}

export interface BudgetItem {
  id: string;
  categoryId: string;
  limitAmount: number;
}

export interface RecurringItem {
  id: string;
  title: string;
  type: 'expense' | 'income';
  amount: number;
  categoryId: string;
  walletId: string;
  frequency: 'monthly' | 'weekly' | 'yearly';
  dueDay: number;
  lastLoggedPeriod: string; // YYYY-MM
  note?: string;
}

export interface DebtPayment {
  id: string;
  date: string;
  amount: number;
  walletId: string;
  note: string;
}

export interface DebtRecord {
  id: string;
  kind: 'debt' | 'receivable';
  personName: string;
  totalAmount: number;
  paidAmount: number;
  dueDate: string; // YYYY-MM-DD
  walletId: string;
  note?: string;
  payments: DebtPayment[];
}

export type WishlistPriority = 'high' | 'medium' | 'low';
export type WishlistStatus = 'planned' | 'bought' | 'cancelled';

export interface WishlistItem {
  id: string;
  name: string;
  targetPrice: number;
  priority: WishlistPriority;
  categoryId: string;
  walletId?: string;
  targetDate?: string; // YYYY-MM-DD
  status: WishlistStatus;
  note?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface SyncQueueItem {
  id: string;
  action: 'upsert_transaction' | 'delete_transaction' | 'sync_snapshot';
  entityId: string;
  label: string;
  createdAt: string;
  payload?: unknown;
}

export interface SyncLogEntry {
  id: string;
  timestamp: string;
  direction: 'push' | 'pull' | 'test';
  status: 'success' | 'error';
  message: string;
}

export type SheetsSyncMode = 'default_master' | 'custom';

export interface SyncConfig {
  mode?: SheetsSyncMode;
  masterWebAppUrl?: string;
  webAppUrl: string;
  secretPin: string;
  spreadsheetUrl: string;
  spreadsheetName?: string;
  connectionVerified?: boolean;
  lastSyncAt: string | null;
  autoSyncOnSave: boolean;
}

export interface GitHubReleaseInfo {
  version: string;
  name: string;
  body: string;
  publishedAt: string;
  htmlUrl: string;
  apkUrl: string | null;
}

export interface UpdateLogEntry {
  id: string;
  timestamp: string;
  fromVersion: string;
  toVersion: string;
  releaseTitle: string;
  notes: string;
  kind: 'check' | 'available' | 'download' | 'updated' | 'error';
}

export interface UpdateConfig {
  currentVersion: string;
  lastInstalledVersion?: string;
  githubRepo: string;
  autoCheckOnLaunch: boolean;
  lastCheckedAt: string | null;
  latestRelease: GitHubReleaseInfo | null;
}

export interface AppPreferences {
  userName: string;
  userEmail: string;
  username?: string;
  authHash?: string;
  isLoggedIn: boolean;
  paydayStartDay: number;
  theme: 'light' | 'dark' | 'system';
  pinEnabled: boolean;
  biometricEnabled?: boolean;
  pinCode: string;
  hideBalances: boolean;
}

export interface FinanceState {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  goals: SavingsGoal[];
  budgets: BudgetItem[];
  recurring: RecurringItem[];
  debts: DebtRecord[];
  wishlist?: WishlistItem[];
  syncQueue: SyncQueueItem[];
  syncLogs: SyncLogEntry[];
  updateLogs: UpdateLogEntry[];
  syncConfig: SyncConfig;
  updateConfig: UpdateConfig;
  preferences: AppPreferences;
}

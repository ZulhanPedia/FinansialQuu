import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Loader2,
  Plus,
  Sparkles,
  Target,
  Wallet as WalletIcon,
  Zap,
} from 'lucide-react';
import { parseQuickCommandWithGemini } from '../services/geminiQuickParser';
import {
  ParsedQuickCommand,
  parseQuickCommand,
  QuickCommandKind,
} from '../services/quickCommandParser';
import {
  BudgetItem,
  Category,
  MenuId,
  SavingsGoal,
  SyncConfig,
  Transaction,
  TransactionType,
  Wallet,
} from '../types/finance';
import {
  computeWalletBalance,
  formatIDR,
  formatShortDate,
  getCycleRange,
  toISODate,
} from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { DonutChart, DonutSlice } from './Charts';

interface DashboardViewProps {
  wallets: Wallet[];
  categories: Category[];
  transactions: Transaction[];
  goals: SavingsGoal[];
  budgets: BudgetItem[];
  paydayStartDay: number;
  hideBalances: boolean;
  syncConfig?: SyncConfig;
  showNewUserWalletNotice?: boolean;
  onDismissNewUserWalletNotice?: () => void;
  onToggleHideBalances: () => void;
  onNavigate: (menu: MenuId) => void;
  onQuickAdd: () => void;
  onQuickCommandSave: (
    parsed: ParsedQuickCommand,
    overrideWalletId?: string,
    overrideToWalletId?: string,
    extra?: {
      personName?: string;
      goalName?: string;
      updateWallet?: boolean;
      entryDate?: string;
    }
  ) => void;
  onEditTransaction: (tx: Transaction) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  wallets,
  categories,
  transactions,
  goals,
  budgets,
  paydayStartDay,
  hideBalances,
  syncConfig,
  showNewUserWalletNotice = false,
  onDismissNewUserWalletNotice,
  onToggleHideBalances,
  onNavigate,
  onQuickAdd,
  onQuickCommandSave,
  onEditTransaction,
}) => {
  const [heroChartMode, setHeroChartMode] = useState<'expense' | 'income'>('expense');
  const [quickOpen, setQuickOpen] = useState(false);
  const [quickInput, setQuickInput] = useState('');
  const quickInputRef = useRef<HTMLInputElement>(null);
  const [forcedType, setForcedType] = useState<TransactionType | undefined>(undefined);
  const [forcedKind, setForcedKind] = useState<QuickCommandKind | undefined>(undefined);
  const [selectedWalletId, setSelectedWalletId] = useState<string>('');
  const [selectedToWalletId, setSelectedToWalletId] = useState<string>('');
  const [personNameOverride, setPersonNameOverride] = useState<string>('');
  const [goalNameOverride, setGoalNameOverride] = useState<string>('');
  const [debtUpdateWallet, setDebtUpdateWallet] = useState<boolean>(false);
  const [debtDateOverride, setDebtDateOverride] = useState<string>(() => toISODate(new Date()));
  const [quickFeedback, setQuickFeedback] = useState<string | null>(null);
  const [aiParsedOverride, setAiParsedOverride] = useState<{
    input: string;
    result: ParsedQuickCommand;
    modelUsed?: string;
  } | null>(null);
  const [isAiParsing, setIsAiParsing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  const localParsedCommand = useMemo(
    () => parseQuickCommand(quickInput, wallets, categories, forcedType, forcedKind),
    [quickInput, wallets, categories, forcedType, forcedKind]
  );

  const parsedCommand = useMemo(() => {
    if (aiParsedOverride && aiParsedOverride.input === quickInput.trim()) {
      if (forcedKind && forcedKind !== aiParsedOverride.result.kind) {
        return localParsedCommand;
      }
      if (forcedType && aiParsedOverride.result.kind === 'transaction') {
        const nextTitle =
          forcedType === 'transfer' && aiParsedOverride.result.type !== 'transfer'
            ? aiParsedOverride.result.title || 'Pindah Saldo'
            : aiParsedOverride.result.title;
        return { ...aiParsedOverride.result, type: forcedType, title: nextTitle };
      }
      return aiParsedOverride.result;
    }
    return localParsedCommand;
  }, [aiParsedOverride, quickInput, forcedType, forcedKind, localParsedCommand]);

  const isUsingGeminiResult = Boolean(
    aiParsedOverride && aiParsedOverride.input === quickInput.trim() && !forcedKind
  );

  useEffect(() => {
    setPersonNameOverride(parsedCommand.personName || '');
  }, [parsedCommand.personName, parsedCommand.kind]);

  useEffect(() => {
    setGoalNameOverride(parsedCommand.goalName || '');
  }, [parsedCommand.goalName, parsedCommand.kind]);

  useEffect(() => {
    if (parsedCommand.kind === 'debt' || parsedCommand.kind === 'debt_payment') {
      setDebtUpdateWallet(Boolean(parsedCommand.updateWallet));
    }
  }, [parsedCommand.kind, parsedCommand.updateWallet]);

  useEffect(() => {
    if (parsedCommand.kind === 'debt' || parsedCommand.kind === 'debt_payment') {
      setDebtDateOverride(parsedCommand.entryDate || toISODate(new Date()));
    }
  }, [parsedCommand.kind, parsedCommand.entryDate]);

  // Keep selected wallet synced with parser's smart match unless user manually picked one
  useEffect(() => {
    if (parsedCommand.matchedWalletId) {
      setSelectedWalletId(parsedCommand.matchedWalletId);
    } else if (parsedCommand.suggestedWallet) {
      setSelectedWalletId('');
    } else if (wallets[0]?.id) {
      setSelectedWalletId(wallets[0].id);
    } else {
      setSelectedWalletId('');
    }
  }, [parsedCommand.matchedWalletId, parsedCommand.suggestedWallet, wallets]);

  useEffect(() => {
    if (parsedCommand.type !== 'transfer') {
      setSelectedToWalletId('');
      return;
    }
    if (parsedCommand.toWalletId) {
      setSelectedToWalletId(parsedCommand.toWalletId);
    } else if (parsedCommand.suggestedToWallet) {
      setSelectedToWalletId('');
    } else {
      const fromId = parsedCommand.matchedWalletId || wallets[0]?.id || '';
      const other = wallets.find((w) => w.id !== fromId) || wallets[0];
      setSelectedToWalletId(other?.id || '');
    }
  }, [
    parsedCommand.type,
    parsedCommand.toWalletId,
    parsedCommand.suggestedToWallet,
    parsedCommand.matchedWalletId,
    wallets,
  ]);

  const handleAnalyzeWithAi = async () => {
    const trimmed = quickInput.trim();
    if (!trimmed || isAiParsing) return;
    setIsAiParsing(true);
    setAiError(null);
    const res = await parseQuickCommandWithGemini(
      trimmed,
      wallets,
      categories,
      forcedType,
      syncConfig
    );
    setIsAiParsing(false);
    if (res.ok && res.source === 'gemini') {
      setAiParsedOverride({ input: trimmed, result: res.parsed, modelUsed: res.modelUsed });
      setForcedType(undefined);
      setForcedKind(undefined);
    } else if (res.ok && res.source === 'local') {
      setAiError('Mode offline memakai pembaca otomatis lokal di perangkat.');
    } else {
      setAiError(res.error || 'Gagal menganalisa perintah dengan Gemini AI.');
    }
  };

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!parsedCommand.valid) return;
    const fromId = selectedWalletId || parsedCommand.matchedWalletId;
    const toId = selectedToWalletId || parsedCommand.toWalletId;
    if (
      parsedCommand.kind === 'transaction' &&
      parsedCommand.type === 'transfer' &&
      fromId &&
      toId &&
      fromId === toId
    ) {
      setAiError('Dompet asal dan tujuan harus berbeda untuk pindah saldo.');
      return;
    }
    onQuickCommandSave(parsedCommand, fromId, toId, {
      personName: personNameOverride.trim() || undefined,
      goalName: goalNameOverride.trim() || undefined,
      updateWallet: debtUpdateWallet,
      entryDate:
        parsedCommand.kind === 'debt' || parsedCommand.kind === 'debt_payment'
          ? debtDateOverride || toISODate(new Date())
          : undefined,
    });
    const summaryMsg =
      parsedCommand.kind === 'initial_balance'
        ? `${parsedCommand.title} diatur ke ${formatIDR(parsedCommand.amount)}.`
        : parsedCommand.kind === 'debt'
          ? `${parsedCommand.debtKind === 'receivable' ? 'Piutang' : 'Hutang'} ${personNameOverride.trim() || ''} (${formatIDR(parsedCommand.amount)}) tersimpan.`.replace(/\s+/g, ' ')
          : parsedCommand.kind === 'debt_payment'
            ? `Pembayaran ${personNameOverride.trim() || ''} (${formatIDR(parsedCommand.amount)}) dicatat.`.replace(/\s+/g, ' ')
            : parsedCommand.kind === 'savings'
              ? `${parsedCommand.savingsAction === 'withdraw' ? 'Tarik' : 'Nabung'} ${goalNameOverride.trim() || parsedCommand.goalName || ''} (${formatIDR(parsedCommand.amount)}) dicatat.`.replace(/\s+/g, ' ')
              : parsedCommand.kind === 'wishlist'
                ? `Wishlist "${parsedCommand.title}" ditambahkan.`
                : parsedCommand.kind === 'recurring'
                  ? `Jadwal rutin "${parsedCommand.title}" ditambahkan.`
                  : parsedCommand.kind === 'budget'
                    ? `${parsedCommand.title} (${formatIDR(parsedCommand.amount)}) disimpan.`
                    : parsedCommand.type === 'transfer'
                      ? `Saldo ${formatIDR(parsedCommand.amount)} dipindahkan.`
                      : `${parsedCommand.title} (${formatIDR(parsedCommand.amount)}) tercatat.`;
    setQuickFeedback(summaryMsg);
    setQuickInput('');
    setForcedType(undefined);
    setForcedKind(undefined);
    setPersonNameOverride('');
    setGoalNameOverride('');
    setDebtUpdateWallet(false);
    setDebtDateOverride(toISODate(new Date()));
    setAiParsedOverride(null);
    setAiError(null);
    quickInputRef.current?.blur();
    setQuickOpen(false);
    setTimeout(() => setQuickFeedback(null), 2800);
  };

  const cycle = useMemo(() => getCycleRange(new Date(), paydayStartDay), [paydayStartDay]);

  const spendableBalance = useMemo(() => {
    return wallets
      .filter((w) => !w.excludeFromSpendable)
      .reduce((sum, w) => sum + computeWalletBalance(w, transactions), 0);
  }, [wallets, transactions]);

  const totalSavingsBalance = useMemo(() => {
    return wallets
      .filter((w) => w.excludeFromSpendable || w.type === 'savings' || w.type === 'investment')
      .reduce((sum, w) => sum + computeWalletBalance(w, transactions), 0);
  }, [wallets, transactions]);

  const cycleTransactions = useMemo(
    () => transactions.filter((t) => t.date >= cycle.start && t.date <= cycle.end),
    [transactions, cycle]
  );

  const cycleIncome = useMemo(
    () => cycleTransactions.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    [cycleTransactions]
  );

  const cycleExpense = useMemo(
    () => cycleTransactions.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    [cycleTransactions]
  );

  const incomeCount = useMemo(
    () => cycleTransactions.filter((t) => t.type === 'income').length,
    [cycleTransactions]
  );

  const expenseCount = useMemo(
    () => cycleTransactions.filter((t) => t.type === 'expense').length,
    [cycleTransactions]
  );

  const donutSlices: DonutSlice[] = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of cycleTransactions) {
      if (tx.type !== heroChartMode) continue;
      map.set(tx.categoryId, (map.get(tx.categoryId) || 0) + tx.amount);
    }
    const result: DonutSlice[] = [];
    map.forEach((value, catId) => {
      const cat = categories.find((c) => c.id === catId);
      result.push({
        id: catId,
        label: cat ? cat.name : 'Lainnya',
        value,
        color: cat ? cat.color : '#64748B',
      });
    });
    return result.sort((a, b) => b.value - a.value);
  }, [cycleTransactions, heroChartMode, categories]);

  const budgetAlerts = useMemo(() => {
    return budgets
      .map((b) => {
        const spent = cycleTransactions
          .filter((t) => t.type === 'expense' && t.categoryId === b.categoryId)
          .reduce((s, t) => s + t.amount, 0);
        const cat = categories.find((c) => c.id === b.categoryId);
        const ratio = b.limitAmount > 0 ? spent / b.limitAmount : 0;
        return { ...b, spent, category: cat, ratio };
      })
      .sort((a, b) => b.ratio - a.ratio)
      .slice(0, 3);
  }, [budgets, cycleTransactions, categories]);

  const recentTransactions = useMemo(() => {
    return [...transactions]
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`))
      .slice(0, 5);
  }, [transactions]);

  const topGoal = goals[0];
  const topGoalPct = topGoal
    ? Math.min(100, Math.round((topGoal.currentAmount / Math.max(1, topGoal.targetAmount)) * 100))
    : 0;

  const matchedCatObj = categories.find((c) => c.id === parsedCommand.matchedCategoryId);

  return (
    <div className="space-y-5">
      {/* Panduan Pengguna Baru: Atur Dompet & Rekening Terlebih Dahulu */}
      {showNewUserWalletNotice && (
        <section
          role="region"
          aria-label="Panduan pengguna baru"
          className="rounded-2xl bg-blue-50 dark:bg-blue-950/35 border border-blue-200 dark:border-blue-800/80 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5"
        >
          <div className="flex items-start gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0">
              <WalletIcon className="w-5 h-5" />
            </span>
            <div className="space-y-1 min-w-0">
              <h2 className="text-sm font-bold text-blue-950 dark:text-blue-100">
                Pengguna Baru? Atur Dompet &amp; Rekening Anda Dahulu
              </h2>
              <p className="text-xs text-blue-900/85 dark:text-blue-200/90 leading-relaxed">
                Tambahkan dompet digital (GoPay, SeaBank, Blu, DANA, ShopeePay) dan rekening bank (BRI, BNI, BTN, Livin&apos;) beserta saldo awalnya agar setiap catatan keluar-masuk terhitung akurat.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            {onDismissNewUserWalletNotice && (
              <button
                type="button"
                onClick={onDismissNewUserWalletNotice}
                className="px-3 py-2 rounded-xl text-xs font-semibold text-blue-700 dark:text-blue-300 hover:bg-blue-100/80 dark:hover:bg-blue-900/40 whitespace-nowrap"
              >
                Nanti Saja
              </button>
            )}
            <button
              type="button"
              onClick={() => onNavigate('wallets')}
              className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              Atur Dompet &amp; Rekening
            </button>
          </div>
        </section>
      )}

      {/* Catat Cepat Collapsible Dropdown Card */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs overflow-hidden transition-shadow duration-300">
        <button
          type="button"
          onClick={() => {
            const next = !quickOpen;
            setQuickOpen(next);
            if (next) {
              setTimeout(() => quickInputRef.current?.focus(), 180);
            } else {
              quickInputRef.current?.blur();
            }
          }}
          aria-expanded={quickOpen}
          className="w-full px-4 py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-50/80 dark:hover:bg-zinc-800/40 active:scale-[0.995] transition-all duration-200"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 ${
                quickOpen
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/30 scale-105'
                  : 'bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400'
              }`}
            >
              <Zap className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 leading-tight">
                  Catat Cepat
                </h2>
                {isUsingGeminiResult && quickOpen && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-semibold">
                    <Sparkles className="w-3 h-3" />
                    AI
                  </span>
                )}
              </div>
              <p className="text-[11px] truncate mt-0.5">
                {quickFeedback ? (
                  <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                    ✓ {quickFeedback}
                  </span>
                ) : (
                  <span className="text-zinc-500 dark:text-zinc-400">
                    {quickOpen
                      ? 'Ketik transaksi bebas lalu tekan Catat'
                      : 'Ketuk panah untuk buka kolom catat cepat'}
                  </span>
                )}
              </p>
            </div>
          </div>

          <span
            className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-300 ${
              quickOpen
                ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400'
            }`}
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                quickOpen ? 'rotate-180' : 'rotate-0'
              }`}
            />
          </span>
        </button>

        {/* Smooth Top-Down Expandable Drawer */}
        <div
          className={`grid transition-[grid-template-rows,opacity] duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
            quickOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div
              className={`px-4 pb-4 pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-3 transition-transform duration-350 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                quickOpen ? 'translate-y-0' : '-translate-y-3'
              }`}
            >
              <form onSubmit={handleQuickSubmit} className="space-y-2.5">
                <div className="flex items-center gap-2">
                  <input
                    ref={quickInputRef}
                    type="text"
                    value={quickInput}
                    onChange={(e) => {
                      setQuickInput(e.target.value);
                      setAiError(null);
                      if (aiParsedOverride && e.target.value.trim() !== aiParsedOverride.input) {
                        setAiParsedOverride(null);
                      }
                      if (!e.target.value.trim()) {
                        setForcedType(undefined);
                        setForcedKind(undefined);
                      }
                    }}
                    placeholder="kopi 5rb / hutang 10k dari fais / nabung 50k laptop"
                    aria-label="Kolom Catat Cepat"
                    className="flex-1 min-w-0 h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-sm text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:bg-white dark:focus:bg-zinc-900 transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={!parsedCommand.valid}
                    className="h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:scale-95 disabled:opacity-40 disabled:hover:bg-blue-600 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 shadow-xs transition-all"
                  >
                    <Check className="w-4 h-4" />
                    Catat
                  </button>
                </div>

                {quickInput.trim().length > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Pratinjau otomatis aktif
                    </span>
                    <button
                      type="button"
                      onClick={handleAnalyzeWithAi}
                      disabled={isAiParsing}
                      className="px-2.5 py-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-blue-50 dark:hover:bg-blue-950/50 text-[11px] font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
                    >
                      {isAiParsing ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Sparkles className="w-3 h-3" />
                      )}
                      {isAiParsing ? 'Menganalisa...' : 'Analisa AI'}
                    </button>
                  </div>
                )}
              </form>

              {aiError && (
                <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400">
                  {aiError}
                </p>
              )}

        {/* Live Parser Preview */}
        {quickInput.trim().length > 0 && (
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/80 dark:border-zinc-700/70 p-3 space-y-2.5">
            {parsedCommand.amount > 0 ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-zinc-200/60 dark:border-zinc-700/60">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                      Tujuan:
                    </span>
                    <select
                      value={
                        parsedCommand.kind === 'debt'
                          ? parsedCommand.debtKind === 'receivable'
                            ? 'receivable'
                            : 'debt'
                          : parsedCommand.kind
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        setAiParsedOverride(null);
                        if (v === 'receivable') {
                          setForcedKind('debt');
                          setForcedType('expense');
                        } else if (v === 'debt') {
                          setForcedKind('debt');
                          setForcedType('income');
                        } else if (v === 'transaction') {
                          setForcedKind('transaction');
                          setForcedType(undefined);
                        } else {
                          setForcedKind(v as QuickCommandKind);
                          setForcedType(undefined);
                        }
                      }}
                      aria-label="Pilih menu tujuan Catat Cepat"
                      className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-[11px] font-bold text-zinc-800 dark:text-zinc-100"
                    >
                      <option value="transaction">Transaksi / Saldo</option>
                      <option value="debt">Utang (Saya Pinjam)</option>
                      <option value="receivable">Piutang (Dipinjam Orang)</option>
                      <option value="debt_payment">Bayar / Terima Utang</option>
                      <option value="savings">Tabungan &amp; Target</option>
                      <option value="wishlist">Rencana Belanja (Wishlist)</option>
                      <option value="recurring">Tagihan &amp; Gaji Rutin</option>
                      <option value="budget">Batas Pengeluaran (Budget)</option>
                    </select>
                  </div>
                  <span className="text-sm font-extrabold tabular-nums text-zinc-900 dark:text-zinc-100">
                    {formatIDR(parsedCommand.amount)}
                  </span>
                </div>

              {parsedCommand.kind === 'initial_balance' ? (
                <>
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300">
                      Atur Saldo Awal
                    </span>
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      {parsedCommand.title}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Dompet:{' '}
                    <strong className="text-zinc-800 dark:text-zinc-200">
                      {parsedCommand.matchedWalletId
                        ? wallets.find((w) => w.id === parsedCommand.matchedWalletId)?.name
                        : `${parsedCommand.suggestedWallet?.name || parsedCommand.paymentMethod} (otomatis dibuat)`}
                    </strong>{' '}
                    · Nanti setiap belanja pakai dompet ini otomatis memotong saldo.
                  </p>
                </>
              ) : parsedCommand.kind === 'debt' || parsedCommand.kind === 'debt_payment' ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        parsedCommand.kind === 'debt_payment'
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                          : parsedCommand.debtKind === 'receivable'
                            ? 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                            : 'bg-violet-100 dark:bg-violet-950/70 text-violet-700 dark:text-violet-300'
                      }`}
                    >
                      {parsedCommand.kind === 'debt_payment'
                        ? parsedCommand.debtKind === 'receivable'
                          ? 'Terima Piutang'
                          : 'Bayar Utang'
                        : parsedCommand.debtKind === 'receivable'
                          ? 'Piutang Baru'
                          : 'Utang Baru'}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      {parsedCommand.kind === 'debt'
                        ? parsedCommand.debtKind === 'receivable'
                          ? 'Masuk ke daftar Piutang'
                          : 'Masuk ke daftar Utang'
                        : 'Otomatis potong sisa catatan'}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label className="flex items-center gap-1.5 flex-1 min-w-[130px]">
                      <span className="text-[11px] text-zinc-500 whitespace-nowrap">Nama:</span>
                      <input
                        type="text"
                        value={personNameOverride}
                        onChange={(e) => setPersonNameOverride(e.target.value)}
                        placeholder="Misal: Udin"
                        className="flex-1 min-w-0 h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-100"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="text-[11px] text-zinc-500">Tanggal:</span>
                      <input
                        type="date"
                        value={debtDateOverride}
                        onChange={(e) => setDebtDateOverride(e.target.value || toISODate(new Date()))}
                        aria-label="Tanggal hutang atau piutang"
                        className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-100"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="text-[11px] text-zinc-500">Dompet:</span>
                      <select
                        value={selectedWalletId}
                        onChange={(e) => setSelectedWalletId(e.target.value)}
                        className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        {parsedCommand.suggestedWallet && !parsedCommand.matchedWalletId && (
                          <option value="">
                            {parsedCommand.suggestedWallet.name} (otomatis dibuat)
                          </option>
                        )}
                        {wallets.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                  <label className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-300 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={debtUpdateWallet}
                      onChange={(e) => setDebtUpdateWallet(e.target.checked)}
                      className="rounded border-zinc-300 text-blue-600 focus:ring-blue-500"
                    />
                    Sekalian ubah saldo dompet ({parsedCommand.type === 'income' ? '+' : '-'}
                    {formatIDR(parsedCommand.amount)})
                    <span className="text-[10px] text-zinc-400">
                      · Pintas: &ldquo;hutang saldo 40k seabank ke udin&rdquo;
                    </span>
                  </label>
                </div>
              ) : parsedCommand.kind === 'savings' ? (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300">
                      {parsedCommand.savingsAction === 'withdraw' ? 'Tarik Tabungan' : 'Setor Tabungan'}
                    </span>
                    <span className="text-xs text-zinc-500 dark:text-zinc-400">
                      Otomatis masuk menu Tabungan &amp; Target
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <label className="flex items-center gap-1.5 flex-1 min-w-[140px]">
                      <span className="text-[11px] text-zinc-500 whitespace-nowrap">Target:</span>
                      <input
                        type="text"
                        value={goalNameOverride}
                        onChange={(e) => setGoalNameOverride(e.target.value)}
                        placeholder="Misal: Laptop"
                        className="flex-1 min-w-0 h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-100"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="text-[11px] text-zinc-500">Dompet:</span>
                      <select
                        value={selectedWalletId}
                        onChange={(e) => setSelectedWalletId(e.target.value)}
                        className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        {parsedCommand.suggestedWallet && !parsedCommand.matchedWalletId && (
                          <option value="">
                            {parsedCommand.suggestedWallet.name} (otomatis dibuat)
                          </option>
                        )}
                        {wallets.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.name}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>
                </div>
              ) : parsedCommand.kind === 'wishlist' ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-pink-100 dark:bg-pink-950/70 text-pink-700 dark:text-pink-300">
                      Wishlist
                    </span>
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {parsedCommand.title}
                    </span>
                  </div>
                  <span>
                    Prioritas:{' '}
                    <strong className="text-zinc-800 dark:text-zinc-200">
                      {parsedCommand.wishlistPriority === 'high'
                        ? 'Tinggi'
                        : parsedCommand.wishlistPriority === 'low'
                          ? 'Rendah'
                          : 'Sedang'}
                    </strong>{' '}
                    · Tidak memotong saldo
                  </span>
                </div>
              ) : parsedCommand.kind === 'recurring' ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                        parsedCommand.recurringType === 'income'
                          ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-100 dark:bg-amber-950/70 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {parsedCommand.recurringType === 'income' ? 'Gaji/Masuk Rutin' : 'Tagihan Rutin'}
                    </span>
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {parsedCommand.title}
                    </span>
                  </div>
                  <span>
                    {parsedCommand.frequency === 'weekly'
                      ? 'Mingguan'
                      : parsedCommand.frequency === 'yearly'
                        ? 'Tahunan'
                        : `Tiap tgl ${parsedCommand.dueDay || 1}`}
                  </span>
                </div>
              ) : parsedCommand.kind === 'budget' ? (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-100 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300">
                      Batas Anggaran
                    </span>
                    <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {matchedCatObj?.name || parsedCommand.suggestedCategory.name}
                    </span>
                  </div>
                  <span>Maksimal {formatIDR(parsedCommand.amount)} / bulan</span>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      <button
                        type="button"
                        onClick={() =>
                          setForcedType(
                            parsedCommand.type === 'expense'
                              ? 'income'
                              : parsedCommand.type === 'income'
                                ? 'transfer'
                                : 'expense'
                          )
                        }
                        title="Ketuk untuk ubah Pengeluaran / Pemasukan / Pindah Saldo"
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors ${
                          parsedCommand.type === 'income'
                            ? 'bg-emerald-100 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300'
                            : parsedCommand.type === 'transfer'
                              ? 'bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300'
                              : 'bg-red-100 dark:bg-red-950/70 text-red-700 dark:text-red-300'
                        }`}
                      >
                        {parsedCommand.type === 'income'
                          ? 'Pemasukan'
                          : parsedCommand.type === 'transfer'
                            ? 'Pindah Saldo'
                            : 'Pengeluaran'}{' '}
                        ⇄
                      </button>

                      <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {parsedCommand.title || 'Tanpa Judul'}
                      </span>

                      {parsedCommand.paymentMethod && parsedCommand.type !== 'transfer' && (
                        <span className="px-2 py-0.5 rounded-md bg-blue-100 dark:bg-blue-950/70 text-blue-700 dark:text-blue-300 text-[11px] font-semibold">
                          Metode: {parsedCommand.paymentMethod}
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-sm font-extrabold tabular-nums ${
                        parsedCommand.type === 'income'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : parsedCommand.type === 'transfer'
                            ? 'text-blue-600 dark:text-blue-400'
                            : 'text-red-600 dark:text-red-400'
                      }`}
                    >
                      {parsedCommand.type === 'income'
                        ? '+'
                        : parsedCommand.type === 'expense'
                          ? '-'
                          : ''}
                      {formatIDR(parsedCommand.amount)}
                    </span>
                  </div>

                  {parsedCommand.type === 'transfer' ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                      <div className="flex flex-wrap items-center gap-2">
                        <label className="flex items-center gap-1.5">
                          <span className="text-[11px] text-zinc-500">Dari:</span>
                          <select
                            value={selectedWalletId}
                            onChange={(e) => setSelectedWalletId(e.target.value)}
                            aria-label="Pilih dompet asal untuk Pindah Saldo"
                            className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                          >
                            {parsedCommand.suggestedWallet && !parsedCommand.matchedWalletId && (
                              <option value="">
                                {parsedCommand.suggestedWallet.name} (otomatis dibuat)
                              </option>
                            )}
                            {wallets.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name}
                              </option>
                            ))}
                          </select>
                        </label>
                        <span className="text-zinc-400" aria-hidden="true">
                          →
                        </span>
                        <label className="flex items-center gap-1.5">
                          <span className="text-[11px] text-zinc-500">Ke:</span>
                          <select
                            value={selectedToWalletId}
                            onChange={(e) => setSelectedToWalletId(e.target.value)}
                            aria-label="Pilih dompet tujuan untuk Pindah Saldo"
                            className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                          >
                            {parsedCommand.suggestedToWallet && !parsedCommand.toWalletId && (
                              <option value="">
                                {parsedCommand.suggestedToWallet.name} (otomatis dibuat)
                              </option>
                            )}
                            {wallets.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      {parsedCommand.note && (
                        <span>
                          Catatan:{' '}
                          <strong className="text-zinc-800 dark:text-zinc-200">
                            {parsedCommand.note}
                          </strong>
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-600 dark:text-zinc-400">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                        <span>
                          Kategori:{' '}
                          <strong className="text-zinc-800 dark:text-zinc-200">
                            {matchedCatObj?.name || `${parsedCommand.suggestedCategory.name} (otomatis)`}
                          </strong>
                        </span>
                        {parsedCommand.note && (
                          <span>
                            Catatan:{' '}
                            <strong className="text-zinc-800 dark:text-zinc-200">
                              {parsedCommand.note}
                            </strong>
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-zinc-500">Dompet:</span>
                        {wallets.length > 0 || parsedCommand.suggestedWallet ? (
                          <select
                            value={selectedWalletId}
                            onChange={(e) => setSelectedWalletId(e.target.value)}
                            aria-label="Pilih dompet untuk Catat Cepat"
                            className="h-7 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-medium text-zinc-800 dark:text-zinc-200"
                          >
                            {parsedCommand.suggestedWallet && !parsedCommand.matchedWalletId && (
                              <option value="">
                                {parsedCommand.suggestedWallet.name} (otomatis dibuat)
                              </option>
                            )}
                            {wallets.map((w) => (
                              <option key={w.id} value={w.id}>
                                {w.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                            Tunai (otomatis dibuat)
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </>
              )}
              </>
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Ketik jumlah uang (contoh <code className="font-mono">5000</code>,{' '}
                <code className="font-mono">10rb</code>, atau <code className="font-mono">1.5jt</code>) agar langsung terbaca otomatis.
              </p>
            )}
          </div>
        )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Grid: Hero Card + Summary Column */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hero Card (7 cols on lg) */}
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs text-zinc-500 dark:text-zinc-400">
                <span>Total Uang Anda</span>
                <span aria-hidden="true">·</span>
                <span>{cycle.label}</span>
              </div>
              <div className="mt-1 flex items-center gap-2.5">
                <p className="text-2xl sm:text-3xl font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums">
                  {hideBalances ? 'Rp ••••••••' : formatIDR(spendableBalance)}
                </p>
                <button
                  type="button"
                  onClick={onToggleHideBalances}
                  aria-label={hideBalances ? 'Tampilkan nominal' : 'Sembunyikan nominal'}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                >
                  {hideBalances ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
              <button
                type="button"
                onClick={() => setHeroChartMode('expense')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  heroChartMode === 'expense'
                    ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Pengeluaran
              </button>
              <button
                type="button"
                onClick={() => setHeroChartMode('income')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  heroChartMode === 'income'
                    ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                Pemasukan
              </button>
            </div>
          </div>

          <DonutChart
            slices={donutSlices}
            centerLabel={heroChartMode === 'expense' ? 'Total Keluar' : 'Total Masuk'}
            centerValue={formatIDR(heroChartMode === 'expense' ? cycleExpense : cycleIncome, true)}
            hideBalances={hideBalances}
          />
        </section>

        {/* Right Side KPI Cards (5 cols on lg) */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-left rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 hover:border-blue-300 dark:hover:border-blue-800 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Pemasukan
                </span>
                <span className="w-7 h-7 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <ArrowUpRight className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-2 text-base sm:text-lg font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums truncate">
                {hideBalances ? 'Rp •••••' : formatIDR(cycleIncome)}
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {incomeCount} catatan periode ini
              </p>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-left rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 hover:border-red-300 dark:hover:border-red-900 transition-colors"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                  Pengeluaran
                </span>
                <span className="w-7 h-7 rounded-lg bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center">
                  <ArrowDownRight className="w-4 h-4" />
                </span>
              </div>
              <p className="mt-2 text-base sm:text-lg font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums truncate">
                {hideBalances ? 'Rp •••••' : formatIDR(cycleExpense)}
              </p>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
                {expenseCount} catatan periode ini
              </p>
            </button>
          </div>

          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 flex-1 flex flex-col justify-between gap-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                  <Target className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Tabungan
                  </p>
                  <p className="text-base font-bold text-zinc-900 dark:text-zinc-100 tabular-nums truncate">
                    {hideBalances ? 'Rp •••••••' : formatIDR(totalSavingsBalance)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('savings')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-0.5 whitespace-nowrap shrink-0 hover:underline"
              >
                Target <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {topGoal ? (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-zinc-700 dark:text-zinc-300 truncate">
                    {topGoal.name}
                  </span>
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums shrink-0">
                    {topGoalPct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-blue-600"
                    style={{ width: `${topGoalPct}%` }}
                  />
                </div>
              </div>
            ) : (
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Belum ada target tabungan. Buka menu Target untuk mulai mencatat tujuan menabung Anda.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Grid: Recent Transactions + Budget Monitoring */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-7 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              Catatan Terbaru
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('transactions')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-0.5 hover:underline whitespace-nowrap shrink-0"
            >
              Lihat Semua <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {recentTransactions.length === 0 ? (
            <div className="py-8 text-center space-y-3">
              <p className="text-sm font-medium text-zinc-700 dark:text-zinc-300">
                Belum ada catatan keuangan
              </p>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Gunakan kolom Catat Cepat di atas atau tombol di bawah untuk mulai mencatat.
              </p>
              <button
                type="button"
                onClick={onQuickAdd}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Catat Transaksi Pertama
              </button>
            </div>
          ) : (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {recentTransactions.map((tx) => {
                const cat = categories.find((c) => c.id === tx.categoryId);
                const wallet = wallets.find((w) => w.id === tx.walletId);
                const toWallet = tx.toWalletId
                  ? wallets.find((w) => w.id === tx.toWalletId)
                  : undefined;

                const title =
                  tx.type === 'transfer'
                    ? `Pindah Saldo ke ${toWallet?.name || 'Tabungan'}`
                    : tx.title || cat?.name || 'Catatan';

                return (
                  <button
                    key={tx.id}
                    type="button"
                    onClick={() => onEditTransaction(tx)}
                    className="w-full py-3 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/40 rounded-xl px-2 -mx-2 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor:
                            tx.type === 'transfer'
                              ? '#2563EB18'
                              : `${cat?.color || '#64748B'}18`,
                          color:
                            tx.type === 'transfer' ? '#2563EB' : cat?.color || '#64748B',
                        }}
                      >
                        <CategoryIcon
                          name={tx.type === 'transfer' ? 'transfer' : cat?.icon || 'coins'}
                          className="w-5 h-5"
                        />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                            {title}
                          </p>
                          {Array.isArray(tx.items) && tx.items.length > 0 && (
                            <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[10px] font-semibold shrink-0">
                              {tx.items.length} barang
                            </span>
                          )}
                          {tx.paymentMethod && (
                            <span className="px-1.5 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[10px] font-semibold shrink-0">
                              {tx.paymentMethod}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                          {tx.type === 'transfer' && toWallet
                            ? `${wallet?.name || '-'} → ${toWallet.name}`
                            : `${tx.title && cat ? `${cat.name} · ` : ''}${wallet?.name || '-'}`}
                          {' · '}
                          {formatShortDate(tx.date)}
                          {tx.note ? ` · ${tx.note}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <p
                        className={`text-sm font-bold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : tx.type === 'expense'
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-blue-600 dark:text-blue-400'
                        }`}
                      >
                        {hideBalances
                          ? '••••••'
                          : `${tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}${formatIDR(tx.amount)}`}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Budget & Wallet Snapshots */}
        <section className="lg:col-span-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              Batas Pengeluaran
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('budgeting')}
              className="text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-0.5 hover:underline whitespace-nowrap shrink-0"
            >
              Atur Batas <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {budgetAlerts.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400 py-3">
              Belum ada batas belanja bulanan. Ketuk Atur Batas jika ingin membatasi pengeluaran kategori tertentu.
            </p>
          ) : (
            <div className="space-y-3.5">
              {budgetAlerts.map((b) => {
                const pct = Math.min(100, Math.round(b.ratio * 100));
                const isOver = b.ratio > 1;
                const isWarn = b.ratio >= 0.75 && b.ratio <= 1;
                return (
                  <div key={b.id} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs gap-2">
                      <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                        {b.category?.name || 'Kategori'}
                      </span>
                      <span className="text-zinc-500 dark:text-zinc-400 tabular-nums shrink-0">
                        {hideBalances ? '••••' : formatIDR(b.spent, true)} /{' '}
                        {hideBalances ? '••••' : formatIDR(b.limitAmount, true)}
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isOver
                            ? 'bg-red-600'
                            : isWarn
                              ? 'bg-amber-500'
                              : 'bg-blue-600'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800">
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Uang di Dompet
              </span>
              <button
                type="button"
                onClick={() => onNavigate('wallets')}
                className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Kelola
              </button>
            </div>
            {wallets.length === 0 ? (
              <p className="text-xs text-zinc-500 dark:text-zinc-400 py-1">
                Belum ada dompet tercatat. Tekan Kelola untuk menambahkan dompet, atau langsung pakai Catat Cepat di atas.
              </p>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                {wallets.map((w) => {
                  const bal = computeWalletBalance(w, transactions);
                  return (
                    <div
                      key={w.id}
                      className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/60 dark:border-zinc-800"
                    >
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {w.name}
                      </p>
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5 truncate">
                        {hideBalances ? 'Rp •••••' : formatIDR(bal)}
                      </p>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};

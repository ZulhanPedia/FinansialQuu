import React, { useMemo, useState } from 'react';
import { Banknote, FileSpreadsheet, Landmark, Pencil, Receipt, Smartphone, TrendingDown, TrendingUp } from 'lucide-react';
import { Category, Transaction, Wallet } from '../types/finance';
import { computeWalletBalance, formatIDR, formatShortDate } from '../utils/format';
import {
  DonutChart,
  DonutSlice,
  MiniSparkline,
  MonthlyBarTrendChart,
  MonthlyTrendPoint,
} from './Charts';

interface ReportsViewProps {
  transactions: Transaction[];
  categories: Category[];
  wallets: Wallet[];
  hideBalances: boolean;
  onExportExcel?: () => void;
  onEditTransaction?: (tx: Transaction) => void;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function buildRecentSixMonthKeys(): string[] {
  const now = new Date();
  const keys: string[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    keys.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
  }
  return keys;
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  transactions,
  categories,
  wallets,
  hideBalances,
  onExportExcel,
  onEditTransaction,
}) => {
  const recentKeys = useMemo(() => buildRecentSixMonthKeys(), []);
  const [breakdownType, setBreakdownType] = useState<'expense' | 'income'>('expense');
  const [selectedMonth, setSelectedMonth] = useState(recentKeys[recentKeys.length - 1]);

  const spendableWallets = useMemo(
    () => wallets.filter((w) => !w.excludeFromSpendable),
    [wallets]
  );

  const monthlyTrend: MonthlyTrendPoint[] = useMemo(() => {
    const savingsWalletIds = new Set(
      wallets.filter((w) => w.excludeFromSpendable || w.type === 'savings').map((w) => w.id)
    );

    return recentKeys.map((key) => {
      const mIdx = parseInt(key.split('-')[1], 10) - 1;
      const monthTx = transactions.filter((t) => t.date.startsWith(key));
      const txUpToMonth = transactions.filter((t) => t.date.slice(0, 7) <= key);
      const income = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const savings = monthTx
        .filter((t) => t.type === 'transfer' && t.toWalletId && savingsWalletIds.has(t.toWalletId))
        .reduce((s, t) => s + t.amount, 0);
      const remainingBalance = spendableWallets.reduce(
        (sum, w) => sum + computeWalletBalance(w, txUpToMonth),
        0
      );

      return {
        monthKey: key,
        label: MONTH_NAMES[mIdx] || key,
        income,
        expense,
        savings,
        remainingBalance,
      };
    });
  }, [transactions, wallets, spendableWallets, recentKeys]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>(recentKeys);
    transactions.forEach((t) => set.add(t.date.slice(0, 7)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions, recentKeys]);

  const selectedMonthTx = useMemo(
    () => transactions.filter((t) => t.date.startsWith(selectedMonth)),
    [transactions, selectedMonth]
  );

  const txBeforeSelectedMonth = useMemo(
    () => transactions.filter((t) => t.date.slice(0, 7) < selectedMonth),
    [transactions, selectedMonth]
  );

  const txUpToSelectedMonth = useMemo(
    () => transactions.filter((t) => t.date.slice(0, 7) <= selectedMonth),
    [transactions, selectedMonth]
  );

  const startingSpendableBalance = useMemo(
    () =>
      spendableWallets.reduce(
        (sum, w) => sum + computeWalletBalance(w, txBeforeSelectedMonth),
        0
      ),
    [spendableWallets, txBeforeSelectedMonth]
  );

  const remainingSpendableBalance = useMemo(
    () =>
      spendableWallets.reduce(
        (sum, w) => sum + computeWalletBalance(w, txUpToSelectedMonth),
        0
      ),
    [spendableWallets, txUpToSelectedMonth]
  );

  const walletGroupTotals = useMemo(() => {
    const calc = (filterFn: (w: Wallet) => boolean) => {
      const matched = wallets.filter(filterFn);
      const total = matched.reduce(
        (sum, w) => sum + computeWalletBalance(w, txUpToSelectedMonth),
        0
      );
      return { count: matched.length, total };
    };
    return {
      cash: calc((w) => w.type === 'cash' && !w.excludeFromSpendable),
      bank: calc((w) => w.type === 'bank' && !w.excludeFromSpendable),
      ewallet: calc((w) => w.type === 'ewallet' && !w.excludeFromSpendable),
      otherSpendable: calc(
        (w) => !w.excludeFromSpendable && w.type !== 'cash' && w.type !== 'bank' && w.type !== 'ewallet'
      ),
      savingsTotal: calc((w) => w.excludeFromSpendable || w.type === 'savings' || w.type === 'investment'),
    };
  }, [wallets, txUpToSelectedMonth]);

  const selectedIncome = useMemo(
    () => selectedMonthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
    [selectedMonthTx]
  );

  const selectedExpense = useMemo(
    () => selectedMonthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
    [selectedMonthTx]
  );

  const selectedSavings = useMemo(() => {
    const savingsWalletIds = new Set(
      wallets.filter((w) => w.excludeFromSpendable || w.type === 'savings').map((w) => w.id)
    );
    return selectedMonthTx
      .filter((t) => t.type === 'transfer' && t.toWalletId && savingsWalletIds.has(t.toWalletId))
      .reduce((s, t) => s + t.amount, 0);
  }, [selectedMonthTx, wallets]);

  const savingsRateDenominator = selectedIncome > 0 ? selectedIncome : Math.max(0, startingSpendableBalance);
  const savingsRate =
    savingsRateDenominator > 0
      ? Math.min(
          100,
          Math.round(
            ((selectedSavings +
              (selectedIncome > 0
                ? Math.max(0, selectedIncome - selectedExpense - selectedSavings)
                : 0)) /
              savingsRateDenominator) *
              100
          )
        )
      : 0;

  const prevMonthExpense = useMemo(() => {
    const [y, m] = selectedMonth.split('-').map(Number);
    if (!y || !m) return 0;
    const prevDate = new Date(y, m - 2, 1);
    const prevKey = `${prevDate.getFullYear()}-${String(prevDate.getMonth() + 1).padStart(2, '0')}`;
    return transactions
      .filter((t) => t.date.startsWith(prevKey) && t.type === 'expense')
      .reduce((s, t) => s + t.amount, 0);
  }, [transactions, selectedMonth]);

  const expenseDeltaPct =
    prevMonthExpense > 0
      ? Math.round(((selectedExpense - prevMonthExpense) / prevMonthExpense) * 100)
      : 0;

  const categorySlices: DonutSlice[] = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of selectedMonthTx) {
      if (tx.type !== breakdownType) continue;
      map.set(tx.categoryId, (map.get(tx.categoryId) || 0) + tx.amount);
    }
    const items: DonutSlice[] = [];
    map.forEach((value, id) => {
      const cat = categories.find((c) => c.id === id);
      items.push({
        id,
        label: cat ? cat.name : 'Lainnya',
        value,
        color: cat ? cat.color : '#64748B',
      });
    });
    return items.sort((a, b) => b.value - a.value);
  }, [selectedMonthTx, breakdownType, categories]);

  const sparkValues = monthlyTrend.map((m) =>
    Math.max(0, typeof m.remainingBalance === 'number' ? m.remainingBalance : m.income - m.expense)
  );

  const receiptTransactions = useMemo(
    () =>
      selectedMonthTx
        .filter((t) => Array.isArray(t.items) && t.items.length > 0)
        .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`)),
    [selectedMonthTx]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Laporan Keuangan
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Menghitung total saldo dompet, bank, pemasukan, &amp; pengeluaran Anda
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onExportExcel && (
            <button
              type="button"
              onClick={onExportExcel}
              className="h-10 px-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-[#1B8A4B] dark:text-emerald-400 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Unduh Excel (.xlsx)
            </button>
          )}

          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-800 dark:text-zinc-200 tabular-nums"
          >
            {monthOptions.map((m) => (
              <option key={m} value={m}>
                Bulan {m}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Top KPI Cards with Sparkline */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Sisa Uang Bulan ({selectedMonth})
            </p>
            <p
              className={`text-lg font-extrabold tabular-nums mt-1 ${
                remainingSpendableBalance < 0
                  ? 'text-red-600 dark:text-red-400'
                  : 'text-zinc-900 dark:text-zinc-100'
              }`}
            >
              {hideBalances ? 'Rp •••••••' : formatIDR(remainingSpendableBalance)}
            </p>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5 leading-snug">
              {hideBalances
                ? 'Saldo awal dompet + Masuk − Keluar'
                : `Dompet awal ${formatIDR(startingSpendableBalance, true)} + Masuk ${formatIDR(selectedIncome, true)} − Keluar ${formatIDR(selectedExpense, true)}`}
            </p>
          </div>
          <MiniSparkline values={sparkValues} color="#2563EB" />
        </div>

        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Bagian yang Ditabung</p>
          <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
            {savingsRate}% {selectedIncome > 0 ? 'dari pemasukan' : 'dari saldo awal'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
            Setor bulan ini: {hideBalances ? '••••' : formatIDR(selectedSavings)} · Total tabungan:{' '}
            {hideBalances ? '••••' : formatIDR(walletGroupTotals.savingsTotal.total, true)}
          </p>
        </div>

        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Belanja Bulan Ini</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums">
              {hideBalances ? 'Rp •••••' : formatIDR(selectedExpense)}
            </span>
            {prevMonthExpense > 0 && (
              <span
                className={`text-xs font-semibold flex items-center gap-0.5 ${
                  expenseDeltaPct > 0
                    ? 'text-red-600 dark:text-red-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {expenseDeltaPct > 0 ? (
                  <TrendingUp className="w-3.5 h-3.5" />
                ) : (
                  <TrendingDown className="w-3.5 h-3.5" />
                )}
                {Math.abs(expenseDeltaPct)}%
              </span>
            )}
          </div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
            {prevMonthExpense > 0
              ? `${expenseDeltaPct > 0 ? 'Lebih boros' : 'Lebih hemat'} dari bulan lalu`
              : 'Belum ada data bulan lalu'}
          </p>
        </div>
      </div>

      {/* Ringkasan Gabungan Semua Bank, Dompet Digital, dan Tunai */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Total Saldo Semua Sumber Dana ({selectedMonth})
            </h2>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
              Menggabungkan seluruh saldo rekening bank, dompet digital, dan uang tunai Anda
            </p>
          </div>
          <span className="text-sm font-extrabold text-blue-600 dark:text-blue-400 tabular-nums">
            {hideBalances ? 'Rp •••••••' : formatIDR(remainingSpendableBalance)}
          </span>
        </div>

        <div
          className={`grid grid-cols-1 gap-2.5 ${
            walletGroupTotals.otherSpendable.count > 0
              ? 'sm:grid-cols-2 lg:grid-cols-4'
              : 'sm:grid-cols-3'
          }`}
        >
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Banknote className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                  Tunai ({walletGroupTotals.cash.count})
                </p>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400">Uang fisik</p>
              </div>
            </div>
            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 tabular-nums shrink-0">
              {hideBalances ? '••••' : formatIDR(walletGroupTotals.cash.total)}
            </span>
          </div>

          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center shrink-0">
                <Landmark className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                  Rekening Bank ({walletGroupTotals.bank.count})
                </p>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400">BRI, BNI, BCA, dll</p>
              </div>
            </div>
            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 tabular-nums shrink-0">
              {hideBalances ? '••••' : formatIDR(walletGroupTotals.bank.total)}
            </span>
          </div>

          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-cyan-100 dark:bg-cyan-950/60 text-cyan-700 dark:text-cyan-400 flex items-center justify-center shrink-0">
                <Smartphone className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                  Dompet Digital ({walletGroupTotals.ewallet.count})
                </p>
                <p className="text-[10px] text-zinc-500 dark:text-zinc-400">GoPay, SeaBank, DANA</p>
              </div>
            </div>
            <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 tabular-nums shrink-0">
              {hideBalances ? '••••' : formatIDR(walletGroupTotals.ewallet.total)}
            </span>
          </div>

          {walletGroupTotals.otherSpendable.count > 0 && (
            <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-800 px-3 py-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-8 h-8 rounded-lg bg-violet-100 dark:bg-violet-950/60 text-violet-700 dark:text-violet-400 flex items-center justify-center shrink-0">
                  <Landmark className="w-4 h-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate">
                    Lainnya ({walletGroupTotals.otherSpendable.count})
                  </p>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400">Simpanan aktif</p>
                </div>
              </div>
              <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 tabular-nums shrink-0">
                {hideBalances ? '••••' : formatIDR(walletGroupTotals.otherSpendable.total)}
              </span>
            </div>
          )}
        </div>
      </section>

      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-3">
        <div>
          <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
            Grafik Pemasukan & Pengeluaran 6 Bulan
          </h2>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Ketuk batang bulan untuk melihat rinciannya
          </p>
        </div>
        <MonthlyBarTrendChart data={monthlyTrend} hideBalances={hideBalances} />
      </section>

      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
            Rincian Kategori ({selectedMonth})
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
            <button
              type="button"
              onClick={() => setBreakdownType('expense')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                breakdownType === 'expense'
                  ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => setBreakdownType('income')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                breakdownType === 'income'
                  ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-xs'
                  : 'text-zinc-500 dark:text-zinc-400'
              }`}
            >
              Pemasukan
            </button>
          </div>
        </div>

        <DonutChart
          slices={categorySlices}
          centerLabel={breakdownType === 'expense' ? 'Total Keluar' : 'Total Masuk'}
          centerValue={formatIDR(
            breakdownType === 'expense' ? selectedExpense : selectedIncome,
            true
          )}
          hideBalances={hideBalances}
        />
      </section>

      {receiptTransactions.length > 0 && (
        <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                Rincian Belanja Struk ({selectedMonth})
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                Barang belanjaan pada setiap struk dipecah di bawah ini, namun tetap terhitung sebagai 1 transaksi pada total laporan.
              </p>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-semibold whitespace-nowrap shrink-0">
              {receiptTransactions.length} struk
            </span>
          </div>

          <div className="space-y-3">
            {receiptTransactions.map((tx) => {
              const cat = categories.find((c) => c.id === tx.categoryId);
              const wallet = wallets.find((w) => w.id === tx.walletId);
              const items = tx.items || [];
              return (
                <div
                  key={tx.id}
                  className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {tx.title || cat?.name || 'Belanja Struk'}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {formatShortDate(tx.date)} · {tx.time} · {cat?.name || '-'} ·{' '}
                        {wallet?.name || '-'} · 1 transaksi ({items.length} barang)
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="text-sm font-extrabold text-red-600 dark:text-red-400 tabular-nums">
                        {hideBalances ? '••••••' : formatIDR(tx.amount)}
                      </span>
                      {onEditTransaction && (
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          aria-label="Edit hasil scan struk"
                          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/60 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200/70 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800">
                    {items.map((it, idx) => (
                      <div
                        key={it.id}
                        className="px-3 py-2 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex items-center gap-2">
                          <span className="text-[11px] text-zinc-400 tabular-nums w-4 shrink-0">
                            {idx + 1}.
                          </span>
                          <span className="font-medium text-zinc-800 dark:text-zinc-200 truncate">
                            {it.name}
                          </span>
                          {it.qty > 1 && (
                            <span className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 shrink-0 tabular-nums">
                              x{it.qty}
                            </span>
                          )}
                        </div>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300 tabular-nums shrink-0">
                          {hideBalances ? '••••' : formatIDR(it.price)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};

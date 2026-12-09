import React, { useMemo, useState } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Category, Transaction, Wallet } from '../types/finance';
import { formatIDR } from '../utils/format';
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
}) => {
  const recentKeys = useMemo(() => buildRecentSixMonthKeys(), []);
  const [breakdownType, setBreakdownType] = useState<'expense' | 'income'>('expense');
  const [selectedMonth, setSelectedMonth] = useState(recentKeys[recentKeys.length - 1]);

  const monthlyTrend: MonthlyTrendPoint[] = useMemo(() => {
    const savingsWalletIds = new Set(
      wallets.filter((w) => w.excludeFromSpendable || w.type === 'savings').map((w) => w.id)
    );

    return recentKeys.map((key) => {
      const mIdx = parseInt(key.split('-')[1], 10) - 1;
      const monthTx = transactions.filter((t) => t.date.startsWith(key));
      const income = monthTx.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0);
      const expense = monthTx.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
      const savings = monthTx
        .filter((t) => t.type === 'transfer' && t.toWalletId && savingsWalletIds.has(t.toWalletId))
        .reduce((s, t) => s + t.amount, 0);

      return {
        monthKey: key,
        label: MONTH_NAMES[mIdx] || key,
        income,
        expense,
        savings,
      };
    });
  }, [transactions, wallets, recentKeys]);

  const monthOptions = useMemo(() => {
    const set = new Set<string>(recentKeys);
    transactions.forEach((t) => set.add(t.date.slice(0, 7)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions, recentKeys]);

  const selectedMonthTx = useMemo(
    () => transactions.filter((t) => t.date.startsWith(selectedMonth)),
    [transactions, selectedMonth]
  );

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

  const savingsRate =
    selectedIncome > 0
      ? Math.round(
          ((selectedSavings + Math.max(0, selectedIncome - selectedExpense - selectedSavings)) /
            selectedIncome) *
            100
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

  const sparkValues = monthlyTrend.map((m) => Math.max(0, m.income - m.expense));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Laporan Keuangan
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Lihat pemasukan, pengeluaran, dan kebiasaan belanja Anda setiap bulan
          </p>
        </div>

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

      {/* Top KPI Cards with Sparkline */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 flex items-center justify-between gap-3">
          <div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Sisa Uang Bulan ({selectedMonth})</p>
            <p className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums mt-1">
              {hideBalances ? 'Rp •••••••' : formatIDR(selectedIncome - selectedExpense)}
            </p>
            <p className="text-[11px] text-blue-600 dark:text-blue-400 font-medium mt-0.5">
              Perkembangan 6 bulan terakhir
            </p>
          </div>
          <MiniSparkline values={sparkValues} color="#2563EB" />
        </div>

        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Bagian yang Ditabung</p>
          <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
            {savingsRate}% dari pemasukan
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums mt-0.5">
            Uang ditabung: {hideBalances ? '••••' : formatIDR(selectedSavings)}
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
    </div>
  );
};

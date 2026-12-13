import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  HandCoins,
  Plus,
  Sparkles,
} from 'lucide-react';
import {
  Category,
  DebtRecord,
  RecurringItem,
  Transaction,
  Wallet,
} from '../types/finance';
import { formatIDR, formatShortDate, toISODate } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';

interface CalendarViewProps {
  transactions: Transaction[];
  categories: Category[];
  wallets: Wallet[];
  recurring: RecurringItem[];
  debts: DebtRecord[];
  paydayStartDay: number;
  hideBalances: boolean;
  onEditTransaction: (tx: Transaction) => void;
  onQuickAdd: () => void;
  onLogRecurringNow?: (item: RecurringItem) => void;
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const WEEKDAY_SHORT = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export const CalendarView: React.FC<CalendarViewProps> = ({
  transactions,
  categories,
  wallets,
  recurring,
  debts,
  paydayStartDay,
  hideBalances,
  onEditTransaction,
  onQuickAdd,
  onLogRecurringNow,
}) => {
  const today = useMemo(() => new Date(), []);
  const todayIso = toISODate(today);

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth()); // 0-indexed
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const monthPrefix = `${viewYear}-${pad2(viewMonth + 1)}`;

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const walletMap = useMemo(
    () => new Map(wallets.map((w) => [w.id, w])),
    [wallets]
  );

  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const firstWeekday = new Date(viewYear, viewMonth, 1).getDay();

  // Group transactions by YYYY-MM-DD for this month
  const dailyMap = useMemo(() => {
    const map = new Map<
      string,
      { income: number; expense: number; txs: Transaction[] }
    >();
    for (const tx of transactions) {
      if (!tx.date.startsWith(monthPrefix)) continue;
      let bucket = map.get(tx.date);
      if (!bucket) {
        bucket = { income: 0, expense: 0, txs: [] };
        map.set(tx.date, bucket);
      }
      if (tx.type === 'income') bucket.income += tx.amount;
      else if (tx.type === 'expense') bucket.expense += tx.amount;
      bucket.txs.push(tx);
    }
    return map;
  }, [transactions, monthPrefix]);

  const monthTotals = useMemo(() => {
    let income = 0;
    let expense = 0;
    let activeDays = 0;
    for (const entry of dailyMap.values()) {
      income += entry.income;
      expense += entry.expense;
      if (entry.txs.length > 0) activeDays += 1;
    }
    return { income, expense, net: income - expense, activeDays };
  }, [dailyMap]);

  // Recurring & Debts mapped to day-of-month / ISO date
  const recurringByDay = useMemo(() => {
    const map = new Map<number, RecurringItem[]>();
    for (const item of recurring) {
      const clampedDay = Math.min(Math.max(1, item.dueDay || 1), daysInMonth);
      const arr = map.get(clampedDay) || [];
      arr.push(item);
      map.set(clampedDay, arr);
    }
    return map;
  }, [recurring, daysInMonth]);

  const debtsByDate = useMemo(() => {
    const map = new Map<string, DebtRecord[]>();
    for (const d of debts) {
      if (!d.dueDate || d.paidAmount >= d.totalAmount) continue;
      if (!d.dueDate.startsWith(monthPrefix)) continue;
      const arr = map.get(d.dueDate) || [];
      arr.push(d);
      map.set(d.dueDate, arr);
    }
    return map;
  }, [debts, monthPrefix]);

  const clampedPayday = Math.min(Math.max(1, paydayStartDay || 1), daysInMonth);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
      setSelectedDate(`${viewYear - 1}-12-01`);
    } else {
      const nm = viewMonth - 1;
      setViewMonth(nm);
      setSelectedDate(`${viewYear}-${pad2(nm + 1)}-01`);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
      setSelectedDate(`${viewYear + 1}-01-01`);
    } else {
      const nm = viewMonth + 1;
      setViewMonth(nm);
      setSelectedDate(`${viewYear}-${pad2(nm + 1)}-01`);
    }
  };

  const handleGoToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(todayIso);
  };

  const selectedDayNum = useMemo(() => {
    if (!selectedDate.startsWith(monthPrefix)) return 1;
    return parseInt(selectedDate.slice(8, 10), 10) || 1;
  }, [selectedDate, monthPrefix]);

  const selectedBucket = dailyMap.get(selectedDate) || {
    income: 0,
    expense: 0,
    txs: [],
  };
  const selectedTxsSorted = useMemo(
    () => [...selectedBucket.txs].sort((a, b) => b.time.localeCompare(a.time)),
    [selectedBucket.txs]
  );
  const selectedRecurring = selectedDate.startsWith(monthPrefix)
    ? recurringByDay.get(selectedDayNum) || []
    : [];
  const selectedDebts = debtsByDate.get(selectedDate) || [];
  const isSelectedPayday =
    selectedDate.startsWith(monthPrefix) && selectedDayNum === clampedPayday;

  const calendarCells = useMemo(() => {
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstWeekday; i += 1) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push(d);
    }
    while (cells.length % 7 !== 0) {
      cells.push(null);
    }
    return cells;
  }, [firstWeekday, daysInMonth]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Kalender Keuangan
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Pantau arus kas harian, jadwal gajian, tagihan rutin &amp; jatuh tempo
          </p>
        </div>
        <button
          type="button"
          onClick={onQuickAdd}
          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Catat Transaksi
        </button>
      </div>

      {/* Month Switcher + Summary */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <CalendarDays className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {MONTH_NAMES_ID[viewMonth]} {viewYear}
              </h2>
              <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                {monthTotals.activeDays} hari aktif bertransaksi
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleGoToday}
              className="px-2.5 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[11px] font-semibold text-zinc-700 dark:text-zinc-300"
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Bulan sebelumnya"
              className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-700 dark:text-zinc-300"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Bulan berikutnya"
              className="w-8 h-8 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 flex items-center justify-center text-zinc-700 dark:text-zinc-300"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 px-3 py-2">
            <p className="text-[10px] font-medium text-emerald-700 dark:text-emerald-300">
              Pemasukan
            </p>
            <p className="text-xs sm:text-sm font-bold text-emerald-700 dark:text-emerald-400 tabular-nums truncate mt-0.5">
              {hideBalances ? '••••' : formatIDR(monthTotals.income, true)}
            </p>
          </div>
          <div className="rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/50 px-3 py-2">
            <p className="text-[10px] font-medium text-red-700 dark:text-red-300">
              Pengeluaran
            </p>
            <p className="text-xs sm:text-sm font-bold text-red-600 dark:text-red-400 tabular-nums truncate mt-0.5">
              {hideBalances ? '••••' : formatIDR(monthTotals.expense, true)}
            </p>
          </div>
          <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200/80 dark:border-zinc-700/70 px-3 py-2">
            <p className="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
              Selisih Bersih
            </p>
            <p
              className={`text-xs sm:text-sm font-bold tabular-nums truncate mt-0.5 ${
                monthTotals.net >= 0
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {hideBalances
                ? '••••'
                : `${monthTotals.net >= 0 ? '+' : '-'}${formatIDR(Math.abs(monthTotals.net), true)}`}
            </p>
          </div>
        </div>

        {/* Calendar Grid */}
        <div>
          <div className="grid grid-cols-7 gap-1 mb-1">
            {WEEKDAY_SHORT.map((day, idx) => (
              <div
                key={day}
                className={`text-center text-[10px] font-bold py-1 ${
                  idx === 0
                    ? 'text-red-500 dark:text-red-400'
                    : 'text-zinc-500 dark:text-zinc-400'
                }`}
              >
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {calendarCells.map((dayNum, idx) => {
              if (dayNum === null) {
                return <div key={`empty-${idx}`} className="h-14 sm:h-16 rounded-xl" />;
              }

              const dateIso = `${monthPrefix}-${pad2(dayNum)}`;
              const bucket = dailyMap.get(dateIso);
              const isToday = dateIso === todayIso;
              const isSelected = dateIso === selectedDate;
              const isPayday = dayNum === clampedPayday;
              const hasRec = (recurringByDay.get(dayNum)?.length || 0) > 0;
              const hasDebt = (debtsByDate.get(dateIso)?.length || 0) > 0;

              return (
                <button
                  key={dateIso}
                  type="button"
                  onClick={() => setSelectedDate(dateIso)}
                  className={`relative h-14 sm:h-16 rounded-xl p-1 sm:p-1.5 flex flex-col justify-between text-left transition-all active:scale-95 border ${
                    isSelected
                      ? 'bg-blue-600/10 dark:bg-blue-500/20 border-blue-600 dark:border-blue-400 ring-1 ring-blue-500/30 shadow-2xs'
                      : isToday
                        ? 'bg-zinc-100 dark:bg-zinc-800 border-zinc-300 dark:border-zinc-600'
                        : 'bg-zinc-50/70 dark:bg-zinc-800/35 border-zinc-200/60 dark:border-zinc-800 hover:bg-zinc-100/80 dark:hover:bg-zinc-800/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-0.5 w-full">
                    <span
                      className={`text-[11px] font-bold tabular-nums leading-none ${
                        isSelected
                          ? 'text-blue-700 dark:text-blue-300'
                          : isToday
                            ? 'text-zinc-900 dark:text-white'
                            : idx % 7 === 0
                              ? 'text-red-500 dark:text-red-400'
                              : 'text-zinc-700 dark:text-zinc-300'
                      }`}
                    >
                      {dayNum}
                    </span>

                    <div className="flex items-center gap-0.5">
                      {isPayday && (
                        <span
                          title="Tanggal Gajian"
                          className="w-1.5 h-1.5 rounded-full bg-blue-500"
                        />
                      )}
                      {hasRec && (
                        <span
                          title="Jadwal Rutin"
                          className="w-1.5 h-1.5 rounded-full bg-amber-500"
                        />
                      )}
                      {hasDebt && (
                        <span
                          title="Jatuh Tempo Utang/Piutang"
                          className="w-1.5 h-1.5 rounded-full bg-purple-500"
                        />
                      )}
                    </div>
                  </div>

                  {bucket ? (
                    <div className="w-full space-y-0.5 overflow-hidden">
                      {bucket.income > 0 && (
                        <p className="text-[9px] sm:text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums truncate leading-tight">
                          +{hideBalances ? '••' : formatIDR(bucket.income, true).replace('Rp ', '')}
                        </p>
                      )}
                      {bucket.expense > 0 && (
                        <p className="text-[9px] sm:text-[10px] font-semibold text-red-600 dark:text-red-400 tabular-nums truncate leading-tight">
                          -{hideBalances ? '••' : formatIDR(bucket.expense, true).replace('Rp ', '')}
                        </p>
                      )}
                      {bucket.income === 0 && bucket.expense === 0 && bucket.txs.length > 0 && (
                        <p className="text-[9px] font-semibold text-blue-600 dark:text-blue-400 truncate leading-tight">
                          Transfer
                        </p>
                      )}
                    </div>
                  ) : (
                    <span className="h-2" />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2.5 text-[10px] text-zinc-500 dark:text-zinc-400">
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500" /> Tanggal Gajian (Tgl {clampedPayday})
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-500" /> Jadwal Rutin
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-purple-500" /> Jatuh Tempo Utang/Piutang
            </span>
          </div>
        </div>
      </section>

      {/* Selected Day Detail */}
      <section className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-zinc-100 dark:border-zinc-800">
          <div>
            <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              {formatShortDate(selectedDate)}
            </h3>
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
              Masuk:{' '}
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                {hideBalances ? '••••' : formatIDR(selectedBucket.income)}
              </span>{' '}
              · Keluar:{' '}
              <span className="text-red-600 dark:text-red-400 font-semibold">
                {hideBalances ? '••••' : formatIDR(selectedBucket.expense)}
              </span>
            </p>
          </div>
          {isSelectedPayday && (
            <span className="px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-[11px] font-semibold inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              Awal Siklus Gajian
            </span>
          )}
        </div>

        {/* Scheduled recurring or debts on this day */}
        {(selectedRecurring.length > 0 || selectedDebts.length > 0) && (
          <div className="space-y-2">
            {selectedRecurring.map((rec) => (
              <div
                key={rec.id}
                className="rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-200/70 dark:border-amber-900/50 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <Clock className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      Jadwal Rutin: {rec.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      {rec.type === 'income' ? 'Pemasukan' : 'Tagihan'} ·{' '}
                      {hideBalances ? '••••' : formatIDR(rec.amount)}
                    </p>
                  </div>
                </div>
                {onLogRecurringNow && (
                  <button
                    type="button"
                    onClick={() => onLogRecurringNow(rec)}
                    className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-semibold shrink-0"
                  >
                    Catat
                  </button>
                )}
              </div>
            ))}

            {selectedDebts.map((debt) => (
              <div
                key={debt.id}
                className="rounded-xl bg-purple-50/70 dark:bg-purple-950/25 border border-purple-200/70 dark:border-purple-900/50 px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <HandCoins className="w-4 h-4 text-purple-600 dark:text-purple-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      Jatuh Tempo {debt.kind === 'receivable' ? 'Piutang' : 'Utang'}:{' '}
                      {debt.personName}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Sisa: {hideBalances ? '••••' : formatIDR(Math.max(0, debt.totalAmount - debt.paidAmount))}
                    </p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Transactions on selected day */}
        {selectedTxsSorted.length === 0 ? (
          <p className="text-xs text-zinc-400 dark:text-zinc-500 py-4 text-center">
            Tidak ada catatan transaksi pada tanggal ini.
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {selectedTxsSorted.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              const wal = walletMap.get(tx.walletId);
              const toWal = tx.toWalletId ? walletMap.get(tx.toWalletId) : null;
              return (
                <button
                  key={tx.id}
                  type="button"
                  onClick={() => onEditTransaction(tx)}
                  className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/40 rounded-lg px-1.5 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor:
                          tx.type === 'transfer' ? '#3B82F618' : `${cat?.color || '#64748B'}18`,
                        color: tx.type === 'transfer' ? '#2563EB' : cat?.color || '#64748B',
                      }}
                    >
                      {tx.type === 'transfer' ? (
                        <ArrowLeftRight className="w-4 h-4" />
                      ) : (
                        <CategoryIcon name={cat?.icon || 'coins'} className="w-4 h-4" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                        {tx.title ||
                          (tx.type === 'transfer'
                            ? `Pindah Saldo ${wal?.name || ''} → ${toWal?.name || ''}`
                            : cat?.name || 'Transaksi')}
                      </p>
                      <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                        {tx.time} · {wal?.name || 'Dompet'}
                        {tx.note ? ` · ${tx.note}` : ''}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      tx.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : tx.type === 'transfer'
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    {hideBalances
                      ? '••••'
                      : `${tx.type === 'income' ? '+' : tx.type === 'expense' ? '-' : ''}${formatIDR(tx.amount)}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

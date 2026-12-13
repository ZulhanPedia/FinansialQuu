import React, { useMemo, useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { BudgetItem, Category, Transaction } from '../types/finance';
import { formatIDR, getCycleRange } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmModal } from './ConfirmModal';
import { ModalOverlay } from './ModalOverlay';
import { RupiahInput } from './RupiahInput';

interface BudgetingViewProps {
  budgets: BudgetItem[];
  categories: Category[];
  transactions: Transaction[];
  paydayStartDay: number;
  hideBalances: boolean;
  onSaveBudget: (categoryId: string, limitAmount: number) => void;
  onDeleteBudget: (id: string) => void;
}

export const BudgetingView: React.FC<BudgetingViewProps> = ({
  budgets,
  categories,
  transactions,
  paydayStartDay,
  hideBalances,
  onSaveBudget,
  onDeleteBudget,
}) => {
  const [showModal, setShowModal] = useState(false);
  const [categoryId, setCategoryId] = useState(
    categories.find((c) => c.type === 'expense')?.id || ''
  );
  const [limitAmount, setLimitAmount] = useState('1000000');
  const [deleteTarget, setDeleteTarget] = useState<BudgetItem | null>(null);

  useModalBackHandler(showModal, () => setShowModal(false));

  const cycle = useMemo(() => getCycleRange(new Date(), paydayStartDay), [paydayStartDay]);
  const expenseCategories = categories.filter((c) => c.type === 'expense');

  const budgetRows = useMemo(() => {
    return budgets.map((b) => {
      const cat = categories.find((c) => c.id === b.categoryId);
      const spent = transactions
        .filter(
          (t) =>
            t.type === 'expense' &&
            t.categoryId === b.categoryId &&
            t.date >= cycle.start &&
            t.date <= cycle.end
        )
        .reduce((s, t) => s + t.amount, 0);
      const pct = b.limitAmount > 0 ? Math.round((spent / b.limitAmount) * 100) : 0;
      return { ...b, category: cat, spent, pct };
    });
  }, [budgets, categories, transactions, cycle]);

  const totalLimit = budgetRows.reduce((s, r) => s + r.limitAmount, 0);
  const totalSpent = budgetRows.reduce((s, r) => s + r.spent, 0);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseInt(limitAmount.replace(/\D/g, ''), 10) || 0;
    if (!categoryId || val <= 0) return;
    onSaveBudget(categoryId, val);
    setShowModal(false);
  };

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Anggaran Bulanan
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Periode aktif: {cycle.label}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="px-3.5 py-2 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Atur Anggaran
        </button>
      </div>

      {/* Summary */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Total Batas Anggaran</p>
          <p className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums mt-1">
            {hideBalances ? 'Rp •••••' : formatIDR(totalLimit)}
          </p>
        </div>
        <div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Sudah Terpakai</p>
          <p className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums mt-1">
            {hideBalances ? 'Rp •••••' : formatIDR(totalSpent)}
          </p>
        </div>
        <div>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Sisa Anggaran</p>
          <p
            className={`text-lg font-extrabold tabular-nums mt-1 ${
              totalLimit - totalSpent < 0
                ? 'text-red-600 dark:text-red-400'
                : 'text-[#1B8A4B] dark:text-emerald-400'
            }`}
          >
            {hideBalances ? 'Rp •••••' : formatIDR(totalLimit - totalSpent)}
          </p>
        </div>
      </div>

      {/* List */}
      <div className="space-y-3">
        {budgetRows.map((row) => {
          const isOver = row.spent > row.limitAmount;
          const isWarn = !isOver && row.pct >= 75;
          const statusText = isOver
            ? 'Melebihi Batas'
            : isWarn
              ? 'Mendekati Batas'
              : 'Aman';

          return (
            <div
              key={row.id}
              className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
                    style={{
                      backgroundColor: `${row.category?.color || '#64748B'}18`,
                      color: row.category?.color || '#64748B',
                    }}
                  >
                    <CategoryIcon name={row.category?.icon || 'coins'} className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      {row.category?.name || 'Kategori'}
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        isOver
                          ? 'text-red-600 dark:text-red-400'
                          : isWarn
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-[#1B8A4B] dark:text-emerald-400'
                      }`}
                    >
                      {statusText} · {row.pct}% terpakai
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="text-right tabular-nums">
                    <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {hideBalances ? '••••' : formatIDR(row.spent)}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      dari {hideBalances ? '••••' : formatIDR(row.limitAmount)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(row)}
                    aria-label="Hapus anggaran"
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="h-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${
                    isOver ? 'bg-red-600' : isWarn ? 'bg-amber-500' : 'bg-[#1B8A4B]'
                  }`}
                  style={{ width: `${Math.min(100, row.pct)}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      {showModal && (
        <ModalOverlay ariaLabel="Atur Batas Anggaran">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md max-h-[86dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-2xl fq-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Atur Batas Anggaran
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Kategori Pengeluaran
              </label>
              {expenseCategories.length === 0 ? (
                <p className="text-xs text-amber-700 dark:text-amber-400 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40">
                  Belum ada kategori pengeluaran. Buat kategori terlebih dahulu di menu Kelola Kategori.
                </p>
              ) : (
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                >
                  {expenseCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Batas Maksimal per Bulan (Rp)
              </label>
              <RupiahInput
                required
                value={limitAmount}
                onChangeValue={setLimitAmount}
                placeholder="1.000.000"
                className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base font-bold tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-sm font-semibold"
            >
              Simpan Anggaran
            </button>
          </form>
        </ModalOverlay>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Anggaran?"
        description="Batas anggaran kategori ini akan dihapus. Data transaksi Anda tidak berubah."
        confirmLabel="Hapus"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteBudget(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  CheckCircle2,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { Category, RecurringItem, Wallet } from '../types/finance';
import { formatIDR } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { ConfirmModal } from './ConfirmModal';
import { RupiahInput } from './RupiahInput';

interface RecurringViewProps {
  items: RecurringItem[];
  categories: Category[];
  wallets: Wallet[];
  hideBalances: boolean;
  onAddItem: (item: Omit<RecurringItem, 'id'>) => void;
  onUpdateItem: (item: RecurringItem) => void;
  onMarkPeriodDone: (id: string, periodKey: string) => void;
  onLogNow: (item: RecurringItem) => void;
  onDeleteItem: (id: string) => void;
}

const INCOME_TITLE_RE =
  /\b(gaji|gajian|upah|honor|bonus|thr|pemasukan|masuk|dividen|komisi|insentif|omzet|usaha|pendapatan|uang\s+saku)\b/i;

const EXPENSE_TITLE_RE =
  /\b(tagihan|cicil|cicilan|kos|kost|sewa|kontrakan|wifi|internet|listrik|pln|pdam|air|bpjs|asuransi|pulsa|kuota|langganan|netflix|spotify)\b/i;

function getCurrentPeriodKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

export const RecurringView: React.FC<RecurringViewProps> = ({
  items,
  categories,
  wallets,
  hideBalances,
  onAddItem,
  onUpdateItem,
  onMarkPeriodDone,
  onLogNow,
  onDeleteItem,
}) => {
  const currentPeriod = useMemo(() => getCurrentPeriodKey(), []);
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<RecurringItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RecurringItem | null>(null);

  useModalBackHandler(showModal, () => setShowModal(false));

  const [title, setTitle] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [manualTypePicked, setManualTypePicked] = useState(false);
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(
    categories.find((c) => c.type === 'expense')?.id || ''
  );
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [dueDay, setDueDay] = useState('15');
  const [note, setNote] = useState('');
  const [alreadyDoneThisMonth, setAlreadyDoneThisMonth] = useState(false);

  const openAddModal = () => {
    setEditingItem(null);
    setTitle('');
    setType('expense');
    setManualTypePicked(false);
    setAmount('');
    setCategoryId(categories.find((c) => c.type === 'expense')?.id || '');
    setWalletId(wallets[0]?.id || '');
    setDueDay('1');
    setNote('');
    setAlreadyDoneThisMonth(false);
    setShowModal(true);
  };

  const openEditModal = (item: RecurringItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setType(item.type);
    setManualTypePicked(true);
    setAmount(String(item.amount || 0));
    setCategoryId(
      item.categoryId ||
        categories.find((c) => c.type === item.type)?.id ||
        ''
    );
    setWalletId(item.walletId || wallets[0]?.id || '');
    setDueDay(String(item.dueDay || 1));
    setNote(item.note || '');
    setAlreadyDoneThisMonth(item.lastLoggedPeriod === currentPeriod);
    setShowModal(true);
  };

  const pickDefaultCategoryForType = (targetType: 'expense' | 'income', titleHint: string) => {
    const sameType = categories.filter((c) => c.type === targetType);
    if (targetType === 'income' && /\b(gaji|gajian|upah)\b/i.test(titleHint)) {
      return (
        sameType.find((c) => c.name.toLowerCase().includes('gaji'))?.id ||
        sameType[0]?.id ||
        ''
      );
    }
    return sameType[0]?.id || '';
  };

  const handleTitleChange = (val: string) => {
    setTitle(val);
    if (!manualTypePicked && !editingItem) {
      if (INCOME_TITLE_RE.test(val)) {
        setType('income');
        setCategoryId(pickDefaultCategoryForType('income', val));
      } else if (EXPENSE_TITLE_RE.test(val)) {
        setType('expense');
        setCategoryId(pickDefaultCategoryForType('expense', val));
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(amount.replace(/\D/g, ''), 10) || 0;
    if (!title.trim() || num <= 0) return;

    const safeCatId =
      categories.find((c) => c.id === categoryId && c.type === type)?.id ||
      pickDefaultCategoryForType(type, title);
    const safeWalletId = walletId || wallets[0]?.id || '';
    const clampedDay = Math.min(28, Math.max(1, parseInt(dueDay, 10) || 1));
    const loggedPeriod = alreadyDoneThisMonth
      ? currentPeriod
      : editingItem && editingItem.lastLoggedPeriod !== currentPeriod
        ? editingItem.lastLoggedPeriod
        : '';

    if (editingItem) {
      onUpdateItem({
        ...editingItem,
        title: title.trim(),
        type,
        amount: num,
        categoryId: safeCatId,
        walletId: safeWalletId,
        dueDay: clampedDay,
        lastLoggedPeriod: loggedPeriod,
        note: note.trim(),
      });
    } else {
      onAddItem({
        title: title.trim(),
        type,
        amount: num,
        categoryId: safeCatId,
        walletId: safeWalletId,
        frequency: 'monthly',
        dueDay: clampedDay,
        lastLoggedPeriod: loggedPeriod,
        note: note.trim(),
      });
    }

    setShowModal(false);
  };

  const summary = useMemo(() => {
    const totalIncome = items
      .filter((i) => i.type === 'income')
      .reduce((s, i) => s + i.amount, 0);
    const totalExpense = items
      .filter((i) => i.type === 'expense')
      .reduce((s, i) => s + i.amount, 0);
    return { totalIncome, totalExpense };
  }, [items]);

  return (
    <div className="pt-2 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Transaksi Rutin &amp; Tagihan
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Jadwal gaji bulanan (+), kos, WiFi, atau cicilan rutin (-)
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="px-3.5 py-2 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Jadwal
        </button>
      </div>

      {items.length > 0 && (
        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 p-3.5">
            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              Pemasukan Rutin (+)
            </p>
            <p className="text-base sm:text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
              {hideBalances ? 'Rp •••••' : formatIDR(summary.totalIncome)}
            </p>
          </div>
          <div className="rounded-2xl bg-red-50/70 dark:bg-red-950/30 border border-red-200/70 dark:border-red-900/50 p-3.5">
            <p className="text-[11px] font-medium text-red-700 dark:text-red-300">
              Tagihan Rutin (-)
            </p>
            <p className="text-base sm:text-lg font-extrabold text-red-600 dark:text-red-400 tabular-nums mt-0.5">
              {hideBalances ? 'Rp •••••' : formatIDR(summary.totalExpense)}
            </p>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        {items.length === 0 && (
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-6 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Belum ada jadwal transaksi rutin. Tambahkan pengingat tagihan atau pemasukan gaji bulanan Anda.
          </div>
        )}
        {items.map((item) => {
          const isLogged = item.lastLoggedPeriod === currentPeriod;
          const cat = categories.find((c) => c.id === item.categoryId);
          const wal = wallets.find((w) => w.id === item.walletId);

          return (
            <div
              key={item.id}
              className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span
                  className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                    item.type === 'income'
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400'
                      : 'bg-red-50 dark:bg-red-950/60 text-red-600 dark:text-red-400'
                  }`}
                >
                  <CalendarClock className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      {item.title}
                    </p>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold ${
                        item.type === 'income'
                          ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300'
                          : 'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300'
                      }`}
                    >
                      {item.type === 'income' ? 'Pemasukan' : 'Pengeluaran'}
                    </span>
                  </div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Tiap tanggal {item.dueDay} · {cat?.name || 'Umum'} · {wal?.name || 'Dompet'}
                  </p>
                  {item.note && (
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5 truncate">
                      {item.note}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2.5 shrink-0">
                <div className="text-left sm:text-right tabular-nums mr-1">
                  <p
                    className={`text-sm font-bold ${
                      item.type === 'income'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-red-600 dark:text-red-400'
                    }`}
                  >
                    {hideBalances
                      ? 'Rp •••••'
                      : `${item.type === 'income' ? '+' : '-'}${formatIDR(item.amount)}`}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {isLogged ? 'Sudah dicatat bulan ini' : 'Belum dicatat bulan ini'}
                  </p>
                </div>

                {isLogged ? (
                  <span className="px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#1B8A4B] dark:text-emerald-400 text-xs font-semibold flex items-center gap-1 whitespace-nowrap">
                    <CheckCircle2 className="w-4 h-4" />
                    Selesai
                  </span>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onLogNow(item)}
                      className="px-3 py-2 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold whitespace-nowrap"
                    >
                      Catat Sekarang
                    </button>
                    <button
                      type="button"
                      onClick={() => onMarkPeriodDone(item.id, currentPeriod)}
                      title="Tandai sudah diterima/dibayar bulan ini tanpa mencatat transaksi baru"
                      className="px-2.5 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-semibold flex items-center gap-1 whitespace-nowrap"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Sudah
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    aria-label="Edit jadwal rutin"
                    className="p-2 rounded-lg text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label="Hapus jadwal rutin"
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 pt-14 pb-3 px-3 sm:p-4 overscroll-none fq-backdrop-enter">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md max-h-[82dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 space-y-3.5 shadow-xl fq-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                {editingItem ? 'Edit Jadwal Rutin' : 'Tambah Jadwal Rutin'}
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
              {(['expense', 'income'] as const).map((t) => {
                const active = type === t;
                return (
                  <button
                    key={t}
                    type="button"
                    onClick={() => {
                      setType(t);
                      setManualTypePicked(true);
                      setCategoryId(pickDefaultCategoryForType(t, title));
                    }}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
                      active
                        ? t === 'income'
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-red-600 text-white shadow-xs'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {t === 'expense' ? 'Pengeluaran (-)' : 'Pemasukan / Gaji (+)'}
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Nama Tagihan / Pemasukan
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => handleTitleChange(e.target.value)}
                  placeholder="Contoh: Gaji Bulanan, WiFi Rumah, Kos"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Nominal (Rp)
                  </label>
                  <RupiahInput
                    required
                    value={amount}
                    onChangeValue={setAmount}
                    placeholder="250.000"
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Tanggal Tiap Bulan
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={28}
                    value={dueDay}
                    onChange={(e) => setDueDay(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Kategori
                  </label>
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    {categories
                      .filter((c) => c.type === type)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Dompet
                  </label>
                  <select
                    value={walletId}
                    onChange={(e) => setWalletId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <label className="flex items-start gap-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-700/70 p-3 text-xs text-zinc-700 dark:text-zinc-300">
                <input
                  type="checkbox"
                  checked={alreadyDoneThisMonth}
                  onChange={(e) => setAlreadyDoneThisMonth(e.target.checked)}
                  className="w-4 h-4 mt-0.5 accent-[#1B8A4B]"
                />
                <span>
                  Sudah diterima / dibayar bulan ini (tandai <strong>Selesai</strong> agar saldo tidak tercatat ganda)
                </span>
              </label>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-sm font-semibold"
            >
              {editingItem ? 'Simpan Perubahan' : 'Simpan Jadwal'}
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Jadwal Rutin?"
        description="Jadwal pengingat ini akan dihapus dari daftar rutin."
        confirmLabel="Hapus"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteItem(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

import React, { useState } from 'react';
import { CalendarClock, CheckCircle2, Plus, Trash2, X } from 'lucide-react';
import { Category, RecurringItem, Wallet } from '../types/finance';
import { formatIDR } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { ConfirmModal } from './ConfirmModal';

interface RecurringViewProps {
  items: RecurringItem[];
  categories: Category[];
  wallets: Wallet[];
  hideBalances: boolean;
  onAddItem: (item: Omit<RecurringItem, 'id'>) => void;
  onLogNow: (item: RecurringItem) => void;
  onDeleteItem: (id: string) => void;
}

export const RecurringView: React.FC<RecurringViewProps> = ({
  items,
  categories,
  wallets,
  hideBalances,
  onAddItem,
  onLogNow,
  onDeleteItem,
}) => {
  const currentPeriod = '2026-12';
  const [showModal, setShowModal] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<RecurringItem | null>(null);

  useModalBackHandler(showModal, () => setShowModal(false));

  const [title, setTitle] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(
    categories.find((c) => c.type === 'expense')?.id || ''
  );
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [dueDay, setDueDay] = useState('15');
  const [note, setNote] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(amount.replace(/\D/g, ''), 10) || 0;
    if (!title.trim() || num <= 0) return;

    onAddItem({
      title: title.trim(),
      type,
      amount: num,
      categoryId,
      walletId,
      frequency: 'monthly',
      dueDay: Math.min(28, Math.max(1, parseInt(dueDay, 10) || 1)),
      lastLoggedPeriod: '',
      note: note.trim(),
    });
    setTitle('');
    setAmount('');
    setNote('');
    setShowModal(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Transaksi Rutin & Tagihan
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Jadwal gaji, kos, WiFi, atau cicilan rutin agar tidak lupa dicatat
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowModal(true)}
          className="px-4 py-2.5 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Jadwal
        </button>
      </div>

      <div className="space-y-3">
        {items.length === 0 && (
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-8 text-center text-xs text-zinc-500 dark:text-zinc-400">
            Belum ada jadwal transaksi rutin. Tambahkan pengingat tagihan atau pemasukan bulanan Anda secara manual.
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
                <span className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-[#1B8A4B] dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <CalendarClock className="w-5 h-5" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                    {item.title}
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Tiap tanggal {item.dueDay} · {cat?.name || '-'} · {wal?.name || '-'}
                  </p>
                  {item.note && (
                    <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-0.5 truncate">
                      {item.note}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                <div className="text-left sm:text-right tabular-nums">
                  <p
                    className={`text-sm font-bold ${
                      item.type === 'income'
                        ? 'text-emerald-700 dark:text-emerald-400'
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
                  <button
                    type="button"
                    onClick={() => onLogNow(item)}
                    className="px-3.5 py-2 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Catat Sekarang
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  aria-label="Hapus jadwal rutin"
                  className="p-2 rounded-lg text-zinc-400 hover:text-red-600"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Tambah Jadwal Rutin
              </h3>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
              {(['expense', 'income'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setType(t);
                    setCategoryId(categories.find((c) => c.type === t)?.id || '');
                  }}
                  className={`py-2 rounded-lg text-xs font-semibold ${
                    type === t
                      ? 'bg-white dark:bg-zinc-900 text-[#1B8A4B] shadow-xs'
                      : 'text-zinc-500'
                  }`}
                >
                  {t === 'expense' ? 'Pengeluaran Rutin' : 'Pemasukan Rutin'}
                </button>
              ))}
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
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Cicilan Motor, WiFi Rumah"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Nominal (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={amount}
                    onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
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
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-sm font-semibold"
            >
              Simpan Jadwal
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

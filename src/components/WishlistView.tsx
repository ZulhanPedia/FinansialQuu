import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Pencil,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  Undo2,
  X,
  XCircle,
} from 'lucide-react';
import {
  Category,
  Transaction,
  Wallet,
  WishlistItem,
  WishlistPriority,
  WishlistStatus,
} from '../types/finance';
import { computeWalletBalance, formatIDR, formatShortDate } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { ConfirmModal } from './ConfirmModal';
import { RupiahInput } from './RupiahInput';

interface WishlistViewProps {
  items: WishlistItem[];
  wallets: Wallet[];
  transactions: Transaction[];
  categories: Category[];
  hideBalances: boolean;
  onAddItem: (
    item: Omit<WishlistItem, 'id' | 'status' | 'createdAt' | 'resolvedAt'>
  ) => void;
  onUpdateItem: (item: WishlistItem) => void;
  onMarkBought: (params: {
    item: WishlistItem;
    walletId: string;
    recordTransaction: boolean;
  }) => void;
  onChangeStatus: (id: string, status: WishlistStatus) => void;
  onDeleteItem: (id: string) => void;
}

const PRIORITY_META: Record<
  WishlistPriority,
  { label: string; badgeClass: string }
> = {
  high: {
    label: 'Prioritas Tinggi',
    badgeClass:
      'bg-red-50 dark:bg-red-950/50 text-red-700 dark:text-red-300 border-red-200/80 dark:border-red-900/60',
  },
  medium: {
    label: 'Prioritas Sedang',
    badgeClass:
      'bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-900/60',
  },
  low: {
    label: 'Santai / Nanti',
    badgeClass:
      'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border-zinc-200/80 dark:border-zinc-700',
  },
};

export const WishlistView: React.FC<WishlistViewProps> = ({
  items,
  wallets,
  transactions,
  categories,
  hideBalances,
  onAddItem,
  onUpdateItem,
  onMarkBought,
  onChangeStatus,
  onDeleteItem,
}) => {
  const [tab, setTab] = useState<WishlistStatus>('planned');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<WishlistItem | null>(null);
  const [buyTarget, setBuyTarget] = useState<WishlistItem | null>(null);
  const [buyWalletId, setBuyWalletId] = useState('');
  const [recordAsTx, setRecordAsTx] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<WishlistItem | null>(null);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  // Form state
  const [name, setName] = useState('');
  const [priceStr, setPriceStr] = useState('0');
  const [priority, setPriority] = useState<WishlistPriority>('medium');
  const [categoryId, setCategoryId] = useState(
    expenseCategories.find((c) => c.id === 'cat_belanja')?.id ||
      expenseCategories[0]?.id ||
      ''
  );
  const [walletId, setWalletId] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [note, setNote] = useState('');

  useModalBackHandler(formOpen, () => setFormOpen(false));
  useModalBackHandler(Boolean(buyTarget), () => setBuyTarget(null));

  const walletBalances = useMemo(() => {
    const map = new Map<string, number>();
    for (const w of wallets) {
      map.set(w.id, computeWalletBalance(w, transactions));
    }
    return map;
  }, [wallets, transactions]);

  const spendableBalance = useMemo(
    () =>
      wallets
        .filter((w) => !w.excludeFromSpendable)
        .reduce((s, w) => s + (walletBalances.get(w.id) || 0), 0),
    [wallets, walletBalances]
  );

  const summary = useMemo(() => {
    const planned = items.filter((i) => i.status === 'planned');
    const bought = items.filter((i) => i.status === 'bought');
    const cancelled = items.filter((i) => i.status === 'cancelled');
    return {
      plannedCount: planned.length,
      plannedTotal: planned.reduce((s, i) => s + i.targetPrice, 0),
      boughtCount: bought.length,
      cancelledCount: cancelled.length,
      savedByCancelling: cancelled.reduce((s, i) => s + i.targetPrice, 0),
    };
  }, [items]);

  const filteredItems = useMemo(() => {
    const priorityRank: Record<WishlistPriority, number> = {
      high: 0,
      medium: 1,
      low: 2,
    };
    return items
      .filter((i) => i.status === tab)
      .sort((a, b) => {
        if (tab === 'planned') {
          const pDiff = priorityRank[a.priority] - priorityRank[b.priority];
          if (pDiff !== 0) return pDiff;
        }
        return b.createdAt.localeCompare(a.createdAt);
      });
  }, [items, tab]);

  const openAdd = () => {
    setEditing(null);
    setName('');
    setPriceStr('0');
    setPriority('medium');
    setCategoryId(
      expenseCategories.find((c) => c.id === 'cat_belanja')?.id ||
        expenseCategories[0]?.id ||
        ''
    );
    setWalletId('');
    setTargetDate('');
    setNote('');
    setFormOpen(true);
  };

  const openEdit = (item: WishlistItem) => {
    setEditing(item);
    setName(item.name);
    setPriceStr(String(item.targetPrice));
    setPriority(item.priority);
    setCategoryId(item.categoryId || expenseCategories[0]?.id || '');
    setWalletId(item.walletId || '');
    setTargetDate(item.targetDate || '');
    setNote(item.note || '');
    setFormOpen(true);
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const targetPrice = parseInt(priceStr.replace(/\D/g, ''), 10) || 0;
    if (!cleanName || targetPrice <= 0) return;

    if (editing) {
      onUpdateItem({
        ...editing,
        name: cleanName,
        targetPrice,
        priority,
        categoryId,
        walletId: walletId || undefined,
        targetDate: targetDate || undefined,
        note: note.trim() || undefined,
      });
    } else {
      onAddItem({
        name: cleanName,
        targetPrice,
        priority,
        categoryId,
        walletId: walletId || undefined,
        targetDate: targetDate || undefined,
        note: note.trim() || undefined,
      });
    }
    setFormOpen(false);
  };

  const openBuyConfirm = (item: WishlistItem) => {
    const defaultWallet =
      (item.walletId && wallets.find((w) => w.id === item.walletId)?.id) ||
      wallets.find((w) => !w.excludeFromSpendable)?.id ||
      wallets[0]?.id ||
      '';
    setBuyTarget(item);
    setBuyWalletId(defaultWallet);
    setRecordAsTx(true);
  };

  const handleConfirmBuy = (e: React.FormEvent) => {
    e.preventDefault();
    if (!buyTarget) return;
    onMarkBought({
      item: buyTarget,
      walletId: buyWalletId || wallets[0]?.id || '',
      recordTransaction: recordAsTx,
    });
    setBuyTarget(null);
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Rencana Belanja (Wishlist)
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Cek kecukupan saldo sebelum membeli &amp; tahan belanja impulsif
          </p>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Tambah Rencana
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-3.5">
          <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Total Rencana Aktif ({summary.plannedCount})
          </p>
          <p className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
            {hideBalances ? 'Rp •••••••' : formatIDR(summary.plannedTotal)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-3.5">
          <p className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
            Uang Siap Pakai Saat Ini
          </p>
          <p className="text-lg font-extrabold text-blue-600 dark:text-blue-400 tabular-nums mt-0.5">
            {hideBalances ? 'Rp •••••••' : formatIDR(spendableBalance)}
          </p>
        </div>
        <div className="rounded-2xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 p-3.5">
          <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5" />
            Berhasil Hemat ({summary.cancelledCount})
          </p>
          <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-0.5">
            {hideBalances ? 'Rp •••••••' : formatIDR(summary.savedByCancelling)}
          </p>
        </div>
      </div>

      {/* Status Filter Tabs */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-zinc-200/70 dark:bg-zinc-800/80">
        {(
          [
            { id: 'planned', label: `Rencana (${summary.plannedCount})` },
            { id: 'bought', label: `Terbeli (${summary.boughtCount})` },
            { id: 'cancelled', label: `Batal (${summary.cancelledCount})` },
          ] as { id: WishlistStatus; label: string }[]
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-2 px-2 rounded-xl text-xs font-semibold transition-all ${
              tab === t.id
                ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Items List */}
      {filteredItems.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-7 text-center space-y-2.5">
          <div className="w-11 h-11 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 flex items-center justify-center mx-auto">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
            {tab === 'planned'
              ? 'Belum ada daftar rencana belanja'
              : tab === 'bought'
                ? 'Belum ada barang yang dibeli dari wishlist'
                : 'Belum ada rencana yang dibatalkan'}
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
            {tab === 'planned'
              ? 'Catat barang yang ingin Anda beli di sini agar aplikasi membantu mengecek apakah saldo Anda sudah cukup atau lebih baik ditunda.'
              : 'Daftar item pada tab ini akan muncul otomatis setelah Anda memperbarui status rencana belanja.'}
          </p>
          {tab === 'planned' && (
            <button
              type="button"
              onClick={openAdd}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Buat Rencana Pertama
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredItems.map((item) => {
            const cat = categories.find((c) => c.id === item.categoryId);
            const targetWal = item.walletId
              ? wallets.find((w) => w.id === item.walletId)
              : undefined;
            const referenceBalance = targetWal
              ? walletBalances.get(targetWal.id) || 0
              : spendableBalance;
            const enough = referenceBalance >= item.targetPrice;
            const pct = Math.min(
              100,
              Math.max(
                0,
                Math.round((referenceBalance / Math.max(1, item.targetPrice)) * 100)
              )
            );
            const gap = item.targetPrice - referenceBalance;
            const pMeta = PRIORITY_META[item.priority];

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[10px] font-semibold ${pMeta.badgeClass}`}
                      >
                        {pMeta.label}
                      </span>
                      {cat && (
                        <span className="px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[10px] font-medium text-zinc-600 dark:text-zinc-300">
                          {cat.name}
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      {item.name}
                    </h3>
                    <p className="text-xl font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums">
                      {hideBalances ? 'Rp •••••••' : formatIDR(item.targetPrice)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {item.status === 'planned' && (
                      <button
                        type="button"
                        onClick={() => openEdit(item)}
                        aria-label={`Edit rencana ${item.name}`}
                        className="p-2 rounded-lg text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(item)}
                      aria-label={`Hapus rencana ${item.name}`}
                      className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {item.status === 'planned' && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-zinc-500 dark:text-zinc-400">
                        Cek saldo {targetWal ? `(${targetWal.name})` : '(Siap Pakai)'}
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          enough
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {enough
                          ? `Cukup (sisa ${hideBalances ? '••••' : formatIDR(referenceBalance - item.targetPrice)})`
                          : `Kurang ${hideBalances ? '••••' : formatIDR(gap)}`}
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          enough ? 'bg-emerald-500' : 'bg-amber-500'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}

                {(item.targetDate || item.note) && (
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                    {item.targetDate ? `Target: ${formatShortDate(item.targetDate)}` : ''}
                    {item.targetDate && item.note ? ' · ' : ''}
                    {item.note || ''}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  {item.status === 'planned' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openBuyConfirm(item)}
                        className="px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Sudah Dibeli
                      </button>
                      <button
                        type="button"
                        onClick={() => onChangeStatus(item.id, 'cancelled')}
                        className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Tunda / Batalkan
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onChangeStatus(item.id, 'planned')}
                      className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 transition-colors"
                    >
                      <Undo2 className="w-3.5 h-3.5" />
                      Kembalikan ke Rencana
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none fq-backdrop-enter">
          <form
            onSubmit={handleSubmitForm}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl fq-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                {editing ? 'Edit Rencana Belanja' : 'Tambah Rencana Belanja'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Nama Barang / Rencana
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: Helm Baru, Sepatu, Meja Kerja"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Perkiraan Harga (Rp)
                  </label>
                  <RupiahInput
                    value={priceStr}
                    onChangeValue={setPriceStr}
                    placeholder="250.000"
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Prioritas
                  </label>
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value as WishlistPriority)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    <option value="high">Tinggi</option>
                    <option value="medium">Sedang</option>
                    <option value="low">Santai / Nanti</option>
                  </select>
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
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Sumber Dana Cek
                  </label>
                  <select
                    value={walletId}
                    onChange={(e) => setWalletId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    <option value="">Semua Saldo Siap Pakai</option>
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Target Tanggal Beli (Opsional)
                </label>
                <input
                  type="date"
                  value={targetDate}
                  onChange={(e) => setTargetDate(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Catatan (Opsional)
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Contoh: Tunggu gajian atau diskon"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={!name.trim() || (parseInt(priceStr.replace(/\D/g, ''), 10) || 0) <= 0}
              className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm font-semibold"
            >
              {editing ? 'Simpan Perubahan' : 'Simpan Rencana'}
            </button>
          </form>
        </div>
      )}

      {/* Mark Bought Modal */}
      {buyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none fq-backdrop-enter">
          <form
            onSubmit={handleConfirmBuy}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl fq-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Konfirmasi Pembelian
              </h3>
              <button
                type="button"
                onClick={() => setBuyTarget(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-800 p-3">
              <p className="text-xs text-zinc-500 dark:text-zinc-400">Item Rencana</p>
              <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                {buyTarget.name}
              </p>
              <p className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums mt-0.5">
                {formatIDR(buyTarget.targetPrice)}
              </p>
            </div>

            <label className="flex items-start gap-2.5 text-xs text-zinc-700 dark:text-zinc-300">
              <input
                type="checkbox"
                checked={recordAsTx}
                onChange={(e) => setRecordAsTx(e.target.checked)}
                className="w-4 h-4 mt-0.5 accent-emerald-600"
              />
              <span>Sekalian catat sebagai Pengeluaran di Transaksi &amp; potong saldo dompet</span>
            </label>

            {recordAsTx && (
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Bayar Menggunakan Dompet
                </label>
                <select
                  value={buyWalletId}
                  onChange={(e) => setBuyWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name} ({formatIDR(walletBalances.get(w.id) || 0)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold"
            >
              Tandai Sudah Dibeli
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Rencana Belanja?"
        description={
          deleteTarget
            ? `"${deleteTarget.name}" akan dihapus dari daftar rencana belanja Anda.`
            : ''
        }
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

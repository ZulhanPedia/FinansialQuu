import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Minus,
  Plus,
  Receipt,
  Store,
  Trash2,
  X,
} from 'lucide-react';
import { Category, ReceiptLineItem, Transaction, Wallet } from '../types/finance';
import { formatIDR, generateId, toHHMM, toISODate } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmModal } from './ConfirmModal';
import { ModalOverlay } from './ModalOverlay';
import { RupiahInput } from './RupiahInput';

interface ReceiptEditModalProps {
  transaction: Transaction | null;
  categories: Category[];
  wallets: Wallet[];
  onOpenWallets?: () => void;
  onOpenCategories?: () => void;
  onClose: () => void;
  onSave: (data: {
    id: string;
    type: 'expense';
    amount: number;
    title?: string;
    paymentMethod?: string;
    categoryId: string;
    walletId: string;
    date: string;
    time: string;
    note: string;
    items?: ReceiptLineItem[];
    isReceipt: true;
  }) => void;
  onDelete?: (id: string) => void;
}

export const ReceiptEditModal: React.FC<ReceiptEditModalProps> = ({
  transaction,
  categories,
  wallets,
  onOpenWallets,
  onOpenCategories,
  onClose,
  onSave,
  onDelete,
}) => {
  const open = Boolean(transaction);

  const [amountStr, setAmountStr] = useState('0');
  const [title, setTitle] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [date, setDate] = useState(toISODate(new Date()));
  const [time, setTime] = useState(toHHMM(new Date()));
  const [note, setNote] = useState('');
  const [receiptItems, setReceiptItems] = useState<ReceiptLineItem[]>([]);
  const [error, setError] = useState('');
  const [savedBanner, setSavedBanner] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);

  const closeTimerRef = useRef<number | null>(null);

  useModalBackHandler(open && !confirmDeleteOpen, onClose);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!transaction) return;
    setSavedBanner(false);
    setConfirmDeleteOpen(false);
    setError('');
    setAmountStr(String(transaction.amount));
    setTitle(transaction.title || '');
    setPaymentMethod(transaction.paymentMethod || '');
    const expenseCategories = categories.filter((c) => c.type === 'expense');
    const validCat = expenseCategories.some((c) => c.id === transaction.categoryId);
    setCategoryId(
      validCat ? transaction.categoryId : expenseCategories[0]?.id || transaction.categoryId || ''
    );
    setWalletId(transaction.walletId || wallets[0]?.id || '');
    setDate(transaction.date || toISODate(new Date()));
    setTime(transaction.time || toHHMM(new Date()));
    setNote(transaction.note || '');
    setReceiptItems(
      Array.isArray(transaction.items)
        ? transaction.items.map((it) => ({
            id: it.id || generateId('ri'),
            name: it.name || '',
            qty: Math.max(1, Math.round(it.qty || 1)),
            price: Math.max(0, Math.round(it.price || 0)),
          }))
        : []
    );
  }, [transaction, categories, wallets]);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === 'expense'),
    [categories]
  );

  const itemsTotal = useMemo(
    () => receiptItems.reduce((sum, it) => sum + Math.max(0, Math.round(it.price || 0)), 0),
    [receiptItems]
  );

  if (!transaction) return null;

  const numericAmount = parseInt(amountStr.replace(/\D/g, ''), 10) || 0;
  const selectedCategory = expenseCategories.find((c) => c.id === categoryId);
  const diffAmount = numericAmount - itemsTotal;

  const updateItemsAndMaybeSyncTotal = (
    nextItems: ReceiptLineItem[],
    shouldCheckPriceSync: boolean
  ) => {
    const prevSum = itemsTotal;
    const nextSum = nextItems.reduce(
      (sum, it) => sum + Math.max(0, Math.round(it.price || 0)),
      0
    );
    setReceiptItems(nextItems);
    if (shouldCheckPriceSync && (numericAmount === prevSum || numericAmount === 0) && nextSum > 0) {
      setAmountStr(String(nextSum));
    }
  };

  const handleUpdateItem = (
    id: string,
    patch: Partial<Pick<ReceiptLineItem, 'name' | 'qty' | 'price'>>
  ) => {
    const next = receiptItems.map((it) => (it.id === id ? { ...it, ...patch } : it));
    updateItemsAndMaybeSyncTotal(next, 'price' in patch);
  };

  const handleAddItem = () => {
    setReceiptItems((prev) => [
      ...prev,
      { id: generateId('ri'), name: '', qty: 1, price: 0 },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    const next = receiptItems.filter((it) => it.id !== id);
    updateItemsAndMaybeSyncTotal(next, true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      setError('Masukkan total belanja struk lebih dari Rp 0.');
      return;
    }
    if (!walletId) {
      setError('Pilih dompet atau rekening pembayaran.');
      return;
    }
    if (!categoryId) {
      setError('Pilih kategori pengeluaran.');
      return;
    }

    const cleanItems = receiptItems
      .map((it) => ({
        id: it.id || generateId('ri'),
        name: it.name.trim(),
        qty: Math.max(1, Math.round(it.qty || 1)),
        price: Math.max(0, Math.round(it.price || 0)),
      }))
      .filter((it) => Boolean(it.name));

    onSave({
      id: transaction.id,
      type: 'expense',
      amount: numericAmount,
      title: title.trim() || undefined,
      paymentMethod: paymentMethod.trim() || undefined,
      categoryId,
      walletId,
      date,
      time,
      note: note.trim(),
      items: cleanItems.length > 0 ? cleanItems : undefined,
      isReceipt: true,
    });

    setSavedBanner(true);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 850);
  };

  return (
    <ModalOverlay align="bottom-sm-center" ariaLabel="Edit Hasil Scan Struk">
      <div className="relative w-full sm:max-w-lg max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800 fq-sheet-enter">
        {/* Dedicated Receipt Edit Header */}
        <div className="bg-zinc-100/95 dark:bg-zinc-800/90 border-b border-zinc-200 dark:border-zinc-800 px-5 pt-4 pb-4 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={onClose}
              aria-label="Kembali"
              className="min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/60 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-emerald-600/15 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Receipt className="w-4 h-4" />
              </span>
              <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                Edit Hasil Scan Struk
              </h2>
            </div>

            <div className="flex items-center gap-1 -mr-2 shrink-0">
              {onDelete && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteOpen(true)}
                  aria-label="Hapus struk"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-500 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Tutup"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/60 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div className="mt-3 space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="receipt-edit-total"
                className="text-xs font-medium text-zinc-500 dark:text-zinc-400"
              >
                Total Belanja Struk (Rp)
              </label>
              <span className="text-[11px] font-medium text-zinc-500 dark:text-zinc-400 tabular-nums">
                {receiptItems.length} item tercatat
              </span>
            </div>

            <input
              id="receipt-edit-total"
              type="text"
              inputMode="numeric"
              value={numericAmount === 0 ? '' : numericAmount.toLocaleString('id-ID')}
              onFocus={() => {
                if (numericAmount === 0) setAmountStr('');
              }}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '');
                setAmountStr(digits || '0');
                setError('');
              }}
              placeholder="Rp 0"
              className="w-full bg-transparent text-3xl font-extrabold text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none tabular-nums"
            />

            {receiptItems.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px]">
                <span className="text-zinc-600 dark:text-zinc-300 tabular-nums">
                  Total rincian barang:{' '}
                  <strong className="text-zinc-900 dark:text-zinc-100">
                    {formatIDR(itemsTotal)}
                  </strong>
                  {diffAmount !== 0 && itemsTotal > 0 && (
                    <span className="text-amber-700 dark:text-amber-400">
                      {' '}
                      · Selisih {diffAmount > 0 ? `+${formatIDR(diffAmount)}` : formatIDR(diffAmount)}
                    </span>
                  )}
                </span>
                {itemsTotal > 0 && itemsTotal !== numericAmount && (
                  <button
                    type="button"
                    onClick={() => {
                      setAmountStr(String(itemsTotal));
                      setError('');
                    }}
                    className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition-colors whitespace-nowrap"
                  >
                    Samakan Total
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Success overlay */}
        {savedBanner && (
          <div className="absolute inset-0 z-20 bg-white/95 dark:bg-zinc-900/95 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
              Perubahan Struk Disimpan
            </p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
              {formatIDR(numericAmount)} · {receiptItems.filter((i) => i.name.trim()).length} barang
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
          {/* Merchant & Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Nama Toko / Merchant
              </label>
              <div className="relative">
                <Store className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Indomaret, Alfamart"
                  className="w-full h-11 pl-9 pr-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Metode Bayar (Opsional)
              </label>
              <input
                type="text"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                placeholder="Contoh: QRIS, Tunai, Debit"
                className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              />
            </div>
          </div>

          {/* Receipt Line Items List */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-zinc-800 dark:text-zinc-200">
                  Rincian Barang Struk ({receiptItems.length})
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Ubah nama barang, jumlah (qty), atau harga masing-masing item
                </p>
              </div>
              <button
                type="button"
                onClick={handleAddItem}
                className="min-h-[36px] px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                Tambah Barang
              </button>
            </div>

            {receiptItems.length === 0 ? (
              <div className="p-4 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/30 text-center space-y-1.5">
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Belum ada rincian barang di struk ini
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Tekan <strong>+ Tambah Barang</strong> di atas untuk mencatat rincian item belanjaan.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {receiptItems.map((item, idx) => {
                  const unitPrice =
                    item.qty > 1 && item.price > 0 ? Math.round(item.price / item.qty) : 0;
                  return (
                    <div
                      key={item.id}
                      className="p-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 space-y-2.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-zinc-200/80 dark:bg-zinc-700/70 text-[11px] font-bold text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0 tabular-nums">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={item.name}
                          onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                          placeholder="Nama barang belanjaan..."
                          className="flex-1 h-10 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-900 dark:text-zinc-100"
                        />
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.id)}
                          aria-label={`Hapus barang ${item.name || idx + 1}`}
                          className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 shrink-0 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-2.5 pl-8">
                        <div className="flex items-center rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 overflow-hidden shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateItem(item.id, { qty: Math.max(1, item.qty - 1) })
                            }
                            aria-label="Kurangi jumlah"
                            className="w-9 h-9 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            min={1}
                            value={item.qty}
                            onChange={(e) =>
                              handleUpdateItem(item.id, {
                                qty: Math.max(1, parseInt(e.target.value, 10) || 1),
                              })
                            }
                            aria-label="Jumlah barang"
                            className="w-10 h-9 text-center text-xs font-bold tabular-nums bg-transparent text-zinc-900 dark:text-zinc-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleUpdateItem(item.id, { qty: item.qty + 1 })}
                            aria-label="Tambah jumlah"
                            className="w-9 h-9 flex items-center justify-center text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-[11px] font-medium text-zinc-500 shrink-0">
                              Rp
                            </span>
                            <RupiahInput
                              value={String(item.price)}
                              onChangeValue={(raw) =>
                                handleUpdateItem(item.id, {
                                  price: parseInt(raw.replace(/\D/g, ''), 10) || 0,
                                })
                              }
                              placeholder="0"
                              className="w-full h-9 px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs font-bold text-right tabular-nums text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                          {unitPrice > 0 && (
                            <p className="text-[10px] text-zinc-500 dark:text-zinc-400 text-right mt-0.5 tabular-nums">
                              @ {formatIDR(unitPrice)} / pcs
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Category & Wallet */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Kategori Pengeluaran
              </label>
              {expenseCategories.length === 0 ? (
                <div className="h-11 px-3 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-500 truncate">Belum ada kategori</span>
                  {onOpenCategories && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCategories();
                      }}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap"
                    >
                      + Buat
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  {selectedCategory && (
                    <span
                      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                      style={{
                        backgroundColor: `${selectedCategory.color}18`,
                        color: selectedCategory.color,
                      }}
                    >
                      <CategoryIcon name={selectedCategory.icon} className="w-5 h-5" />
                    </span>
                  )}
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="flex-1 min-w-0 h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    {expenseCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Dompet / Rekening
              </label>
              {wallets.length === 0 ? (
                <div className="h-11 px-3 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 flex items-center justify-between gap-2">
                  <span className="text-xs text-zinc-500 truncate">Belum ada dompet</span>
                  {onOpenWallets && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenWallets();
                      }}
                      className="text-xs font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap"
                    >
                      + Buat
                    </button>
                  )}
                </div>
              ) : (
                <select
                  value={walletId}
                  onChange={(e) => setWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Tanggal
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Jam
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 tabular-nums"
              />
            </div>
          </div>

          {/* Note */}
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Catatan
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Catatan tambahan belanja struk..."
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
          )}

          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm transition-transform active:scale-[0.99]"
          >
            Simpan Perubahan Struk
          </button>
        </form>
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Hapus Transaksi Struk?"
        description={`Catatan ${title || 'belanja struk'} senilai ${formatIDR(numericAmount)} akan dihapus permanen.`}
        confirmLabel="Ya, Hapus"
        destructive
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={() => {
          setConfirmDeleteOpen(false);
          onDelete?.(transaction.id);
          onClose();
        }}
      />
    </ModalOverlay>
  );
};

import React, { useMemo, useState } from 'react';
import { ChevronDown, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { Category, Transaction, TransactionType, Wallet } from '../types/finance';
import { formatDayGroupLabel, formatIDR } from '../utils/format';
import { CategoryIcon } from './CategoryIcon';
import { ConfirmModal } from './ConfirmModal';

interface TransactionsViewProps {
  transactions: Transaction[];
  categories: Category[];
  wallets: Wallet[];
  hideBalances: boolean;
  onAddNew: () => void;
  onEdit: (tx: Transaction) => void;
  onDelete: (id: string) => void;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  categories,
  wallets,
  hideBalances,
  onAddNew,
  onEdit,
  onDelete,
}) => {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [walletFilter, setWalletFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [deleteTarget, setDeleteTarget] = useState<Transaction | null>(null);
  const [expandedTxIds, setExpandedTxIds] = useState<Record<string, boolean>>({});

  const monthOptions = useMemo(() => {
    const set = new Set<string>();
    transactions.forEach((t) => set.add(t.date.slice(0, 7)));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return transactions
      .filter((t) => {
        if (typeFilter !== 'all' && t.type !== typeFilter) return false;
        if (walletFilter !== 'all' && t.walletId !== walletFilter && t.toWalletId !== walletFilter)
          return false;
        if (monthFilter !== 'all' && !t.date.startsWith(monthFilter)) return false;
        if (!q) return true;
        const cat = categories.find((c) => c.id === t.categoryId)?.name.toLowerCase() || '';
        const wal = wallets.find((w) => w.id === t.walletId)?.name.toLowerCase() || '';
        const toWal = t.toWalletId
          ? wallets.find((w) => w.id === t.toWalletId)?.name.toLowerCase() || ''
          : '';
        const itemsText = (t.items || []).map((i) => i.name.toLowerCase()).join(' ');
        return (
          (t.title || '').toLowerCase().includes(q) ||
          (t.paymentMethod || '').toLowerCase().includes(q) ||
          t.note.toLowerCase().includes(q) ||
          cat.includes(q) ||
          wal.includes(q) ||
          toWal.includes(q) ||
          itemsText.includes(q)
        );
      })
      .sort((a, b) => `${b.date} ${b.time}`.localeCompare(`${a.date} ${a.time}`));
  }, [transactions, typeFilter, walletFilter, monthFilter, query, categories, wallets]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Transaction[]>();
    for (const tx of filtered) {
      const list = map.get(tx.date) || [];
      list.push(tx);
      map.set(tx.date, list);
    }
    return Array.from(map.entries());
  }, [filtered]);

  const summary = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of filtered) {
      if (tx.type === 'income') inc += tx.amount;
      if (tx.type === 'expense') exp += tx.amount;
    }
    return { inc, exp };
  }, [filtered]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Riwayat Transaksi
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            {filtered.length} catatan · Masuk {hideBalances ? '••••' : formatIDR(summary.inc, true)} · Keluar{' '}
            {hideBalances ? '••••' : formatIDR(summary.exp, true)}
          </p>
        </div>
        <button
          type="button"
          onClick={onAddNew}
          className="px-4 py-2.5 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Catat Transaksi
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari catatan, kategori, atau nama dompet..."
            className="w-full h-10 pl-10 pr-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-zinc-100"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 overflow-x-auto no-scrollbar">
            {([
              { id: 'all', label: 'Semua' },
              { id: 'expense', label: 'Pengeluaran' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'transfer', label: 'Transfer' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                  typeFilter === tab.id
                    ? 'bg-white dark:bg-zinc-900 text-[#1B8A4B] dark:text-emerald-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={walletFilter}
              onChange={(e) => setWalletFilter(e.target.value)}
              className="h-9 px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-300"
            >
              <option value="all">Semua Dompet</option>
              {wallets.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
            </select>

            <select
              value={monthFilter}
              onChange={(e) => setMonthFilter(e.target.value)}
              className="h-9 px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-zinc-700 dark:text-zinc-300 tabular-nums"
            >
              <option value="all">Semua Bulan</option>
              {monthOptions.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Grouped List */}
      {groupedByDate.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-8 text-center space-y-2">
          <p className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
            Tidak ada transaksi yang cocok
          </p>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Ubah filter pencarian atau catat transaksi baru.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {groupedByDate.map(([dateStr, items]) => {
            const dailyNet = items.reduce((s, tx) => {
              if (tx.type === 'income') return s + tx.amount;
              if (tx.type === 'expense') return s - tx.amount;
              return s;
            }, 0);

            return (
              <div
                key={dateStr}
                className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 overflow-hidden"
              >
                <div className="px-4 py-2.5 bg-zinc-50 dark:bg-zinc-800/50 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                  <span className="font-bold text-zinc-800 dark:text-zinc-200">
                    {formatDayGroupLabel(dateStr, new Date('2026-12-09T12:00:00'))}
                  </span>
                  <span className="font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                    Selisih: {hideBalances ? '••••' : `${dailyNet > 0 ? '+' : ''}${formatIDR(dailyNet)}`}
                  </span>
                </div>

                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {items.map((tx) => {
                    const cat = categories.find((c) => c.id === tx.categoryId);
                    const wallet = wallets.find((w) => w.id === tx.walletId);
                    const toWallet = tx.toWalletId
                      ? wallets.find((w) => w.id === tx.toWalletId)
                      : undefined;
                    const title =
                      tx.type === 'transfer'
                        ? `Transfer ke ${toWallet?.name || 'Tabungan'}`
                        : tx.title || cat?.name || 'Transaksi';

                    const hasItems = Array.isArray(tx.items) && tx.items.length > 0;
                    const isExpanded = Boolean(expandedTxIds[tx.id]);

                    return (
                      <div key={tx.id} className="px-4 py-3 space-y-2">
                        <div className="flex items-center justify-between gap-3">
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
                                {hasItems && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setExpandedTxIds((prev) => ({
                                        ...prev,
                                        [tx.id]: !prev[tx.id],
                                      }))
                                    }
                                    className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[10px] font-semibold inline-flex items-center gap-0.5 shrink-0"
                                  >
                                    {tx.items!.length} barang
                                    <ChevronDown
                                      className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                                    />
                                  </button>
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
                                {tx.time}
                                {tx.note ? ` · ${tx.note}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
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
                              <p className="text-[11px] text-zinc-400">
                                {tx.syncStatus === 'synced' ? 'Tersinkron' : 'Antre sync'}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => onEdit(tx)}
                              aria-label="Edit transaksi"
                              className="p-2 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(tx)}
                              aria-label="Hapus transaksi"
                              className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>

                        {hasItems && isExpanded && (
                          <div className="ml-13 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/70 dark:border-zinc-800 divide-y divide-zinc-200/60 dark:divide-zinc-700/60">
                            {tx.items!.map((it, idx) => (
                              <div
                                key={it.id}
                                className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                              >
                                <span className="text-zinc-700 dark:text-zinc-300 truncate">
                                  {idx + 1}. {it.qty > 1 ? `${it.qty}x ` : ''}
                                  {it.name}
                                </span>
                                <span className="font-semibold text-zinc-900 dark:text-zinc-100 tabular-nums shrink-0">
                                  {hideBalances ? '••••' : formatIDR(it.price)}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Transaksi?"
        description={
          deleteTarget
            ? `Transaksi senilai ${formatIDR(deleteTarget.amount)} (${deleteTarget.note || 'Tanpa catatan'}) akan dihapus dari perangkat dan masuk antrean pembaruan Spreadsheet.`
            : ''
        }
        confirmLabel="Hapus Transaksi"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

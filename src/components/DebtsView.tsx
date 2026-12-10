import React, { useState } from 'react';
import { CheckCircle2, HandCoins, Plus, Trash2, X } from 'lucide-react';
import { DebtRecord, Wallet } from '../types/finance';
import { formatIDR, formatShortDate } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { ConfirmModal } from './ConfirmModal';

interface DebtsViewProps {
  debts: DebtRecord[];
  wallets: Wallet[];
  hideBalances: boolean;
  onAddDebt: (d: Omit<DebtRecord, 'id' | 'payments' | 'paidAmount'>) => void;
  onRecordPayment: (params: {
    debtId: string;
    amount: number;
    walletId: string;
    updateWallet: boolean;
    note: string;
  }) => void;
  onDeleteDebt: (id: string) => void;
}

export const DebtsView: React.FC<DebtsViewProps> = ({
  debts,
  wallets,
  hideBalances,
  onAddDebt,
  onRecordPayment,
  onDeleteDebt,
}) => {
  const [tab, setTab] = useState<'debt' | 'receivable'>('debt');
  const [showAdd, setShowAdd] = useState(false);
  const [payModal, setPayModal] = useState<DebtRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DebtRecord | null>(null);

  useModalBackHandler(showAdd, () => setShowAdd(false));
  useModalBackHandler(Boolean(payModal), () => setPayModal(null));

  const [personName, setPersonName] = useState('');
  const [totalAmount, setTotalAmount] = useState('');
  const [dueDate, setDueDate] = useState('2027-01-31');
  const [walletId, setWalletId] = useState(wallets[0]?.id || '');
  const [note, setNote] = useState('');

  const [payAmount, setPayAmount] = useState('');
  const [payWalletId, setPayWalletId] = useState(wallets[0]?.id || '');
  const [updateWallet, setUpdateWallet] = useState(true);
  const [payNote, setPayNote] = useState('');

  const totalDebtRemaining = debts
    .filter((d) => d.kind === 'debt')
    .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);
  const totalReceivableRemaining = debts
    .filter((d) => d.kind === 'receivable')
    .reduce((s, d) => s + Math.max(0, d.totalAmount - d.paidAmount), 0);

  const visibleDebts = debts.filter((d) => d.kind === tab);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseInt(totalAmount.replace(/\D/g, ''), 10) || 0;
    if (!personName.trim() || amt <= 0) return;

    onAddDebt({
      kind: tab,
      personName: personName.trim(),
      totalAmount: amt,
      dueDate,
      walletId,
      note: note.trim(),
    });
    setPersonName('');
    setTotalAmount('');
    setNote('');
    setShowAdd(false);
  };

  const handlePaySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModal) return;
    const amt = parseInt(payAmount.replace(/\D/g, ''), 10) || 0;
    if (amt <= 0) return;

    onRecordPayment({
      debtId: payModal.id,
      amount: amt,
      walletId: payWalletId,
      updateWallet: wallets.length > 0 && updateWallet,
      note: payNote.trim() || `Pembayaran ${payModal.personName}`,
    });
    setPayAmount('');
    setPayNote('');
    setPayModal(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Catatan Utang & Piutang
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400">
            Pantau cicilan dan pinjaman agar tidak ada yang terlewat
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="px-4 py-2.5 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Catat Baru
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Sisa Utang Saya</p>
          <p className="text-xl font-extrabold text-red-600 dark:text-red-400 tabular-nums mt-1">
            {hideBalances ? 'Rp •••••' : formatIDR(totalDebtRemaining)}
          </p>
        </div>
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4">
          <p className="text-xs text-zinc-500 dark:text-zinc-400">Sisa Piutang (Hak Saya)</p>
          <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-400 tabular-nums mt-1">
            {hideBalances ? 'Rp •••••' : formatIDR(totalReceivableRemaining)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800 max-w-sm">
        <button
          type="button"
          onClick={() => setTab('debt')}
          className={`py-2 rounded-lg text-xs font-semibold ${
            tab === 'debt'
              ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
              : 'text-zinc-500'
          }`}
        >
          Utang Saya
        </button>
        <button
          type="button"
          onClick={() => setTab('receivable')}
          className={`py-2 rounded-lg text-xs font-semibold ${
            tab === 'receivable'
              ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
              : 'text-zinc-500'
          }`}
        >
          Piutang (Dipinjam Orang)
        </button>
      </div>

      {/* List */}
      <div className="space-y-3">
        {visibleDebts.length === 0 ? (
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-8 text-center text-sm text-zinc-500">
            Belum ada catatan pada kategori ini.
          </div>
        ) : (
          visibleDebts.map((item) => {
            const remaining = Math.max(0, item.totalAmount - item.paidAmount);
            const pct = Math.min(
              100,
              Math.round((item.paidAmount / Math.max(1, item.totalAmount)) * 100)
            );
            const settled = remaining === 0;

            return (
              <div
                key={item.id}
                className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 flex items-center justify-center shrink-0">
                      <HandCoins className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {item.personName}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        Jatuh tempo {formatShortDate(item.dueDate)}
                        {item.note ? ` · ${item.note}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label="Hapus catatan utang"
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs tabular-nums">
                    <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                      {settled
                        ? 'Lunas 100%'
                        : `Sisa ${hideBalances ? '••••' : formatIDR(remaining)}`}
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      Terbayar {hideBalances ? '••••' : formatIDR(item.paidAmount)} /{' '}
                      {hideBalances ? '••••' : formatIDR(item.totalAmount)}
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-[#1B8A4B]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {!settled ? (
                  <button
                    type="button"
                    onClick={() => {
                      setPayModal(item);
                      setPayAmount(String(remaining));
                    }}
                    className="px-3.5 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#1B8A4B] dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-100"
                  >
                    Catat Cicilan / Pelunasan
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#1B8A4B] dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" /> Lunas
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Add Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Catat {tab === 'debt' ? 'Utang Baru' : 'Piutang Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Nama Pihak / Lembaga
                </label>
                <input
                  type="text"
                  required
                  value={personName}
                  onChange={(e) => setPersonName(e.target.value)}
                  placeholder="Contoh: Budi, Koperasi, Kartu Kredit"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Total Nominal (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={totalAmount}
                    onChange={(e) => setTotalAmount(e.target.value.replace(/\D/g, ''))}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Jatuh Tempo
                  </label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Catatan
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Keterangan pinjaman..."
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-sm font-semibold"
            >
              Simpan Catatan
            </button>
          </form>
        </div>
      )}

      {/* Payment Modal */}
      {payModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none">
          <form
            onSubmit={handlePaySubmit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Pembayaran {payModal.personName}
              </h3>
              <button
                type="button"
                onClick={() => setPayModal(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Nominal Dibayar / Diterima (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={payAmount}
                  onChange={(e) => setPayAmount(e.target.value.replace(/\D/g, ''))}
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base font-bold tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Dompet Terkait
                </label>
                {wallets.length === 0 ? (
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 py-2">
                    Belum ada dompet tercatat (pembayaran hanya memperbarui sisa utang/piutang).
                  </p>
                ) : (
                  <select
                    value={payWalletId}
                    onChange={(e) => setPayWalletId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    {wallets.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.name}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {wallets.length > 0 && (
                <label className="flex items-center gap-2 text-xs text-zinc-700 dark:text-zinc-300">
                  <input
                    type="checkbox"
                    checked={updateWallet}
                    onChange={(e) => setUpdateWallet(e.target.checked)}
                    className="w-4 h-4 accent-[#1B8A4B]"
                  />
                  Catat juga ke Riwayat Transaksi & perbarui saldo dompet
                </label>
              )}
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-sm font-semibold"
            >
              Simpan Pembayaran
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Catatan Utang/Piutang?"
        description="Catatan ini akan dihapus dari daftar Utang & Piutang."
        confirmLabel="Hapus"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteDebt(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

import React, { useState } from 'react';
import { AlertCircle, MinusCircle, Plus, PlusCircle, Target, Trash2, X } from 'lucide-react';
import { SavingsGoal, Wallet } from '../types/finance';
import { formatIDR, formatShortDate, monthsRemaining } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { ConfirmModal } from './ConfirmModal';

interface SavingsGoalsViewProps {
  goals: SavingsGoal[];
  wallets: Wallet[];
  hideBalances: boolean;
  onAddGoal: (goal: Omit<SavingsGoal, 'id' | 'deposits'>) => void;
  onGoalTransaction: (params: {
    goalId: string;
    kind: 'deposit' | 'withdraw';
    amount: number;
    fromOrToWalletId: string;
    note: string;
  }) => void;
  onDeleteGoal: (id: string) => void;
  onAlert?: (message: string) => void;
}

export const SavingsGoalsView: React.FC<SavingsGoalsViewProps> = ({
  goals,
  wallets,
  hideBalances,
  onAddGoal,
  onGoalTransaction,
  onDeleteGoal,
  onAlert,
}) => {
  const [showAddModal, setShowAddModal] = useState(false);
  const [txModal, setTxModal] = useState<{
    goal: SavingsGoal;
    kind: 'deposit' | 'withdraw';
  } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SavingsGoal | null>(null);

  useModalBackHandler(showAddModal, () => setShowAddModal(false));
  useModalBackHandler(Boolean(txModal), () => {
    setTxError(null);
    setTxModal(null);
  });

  // Add goal form
  const [name, setName] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('0');
  const [deadline, setDeadline] = useState('2027-06-30');
  const [walletId, setWalletId] = useState(
    wallets.find((w) => w.type === 'savings')?.id || wallets[0]?.id || ''
  );
  const [note, setNote] = useState('');
  const [addError, setAddError] = useState<string | null>(null);

  // Record savings change form
  const [txAmount, setTxAmount] = useState('');
  const [txWalletId, setTxWalletId] = useState(
    wallets.find((w) => !w.excludeFromSpendable)?.id || wallets[0]?.id || ''
  );
  const [txNote, setTxNote] = useState('');
  const [txError, setTxError] = useState<string | null>(null);

  const openAddModal = () => {
    setAddError(null);
    setShowAddModal(true);
  };

  const openTxModal = (goal: SavingsGoal, kind: 'deposit' | 'withdraw') => {
    setTxError(null);
    setTxAmount('');
    setTxNote('');
    setTxModal({ goal, kind });
  };

  const parseSignedNumber = (raw: string): number => {
    const cleaned = raw.trim().replace(/[.,\s]/g, '');
    if (!cleaned || cleaned === '-') return NaN;
    return Number(cleaned);
  };

  const handleCreateGoal = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);
    const target = parseSignedNumber(targetAmount);
    const current = currentAmount.trim() === '' ? 0 : parseSignedNumber(currentAmount);

    if (!name.trim()) {
      const msg = 'Nama target tabungan harus diisi.';
      setAddError(msg);
      onAlert?.(msg);
      return;
    }

    if (!Number.isFinite(target) || target <= 0) {
      const msg = 'Jumlah target harus lebih dari 0 dan tidak boleh minus.';
      setAddError(msg);
      onAlert?.(msg);
      return;
    }

    if (!Number.isFinite(current) || current < 0) {
      const msg = 'Tabungan awal tidak boleh minus. Catatan tidak diubah.';
      setAddError(msg);
      onAlert?.(msg);
      return;
    }

    onAddGoal({
      name: name.trim(),
      targetAmount: Math.round(target),
      currentAmount: Math.round(current),
      deadline,
      walletId,
      color: '#2563EB',
      note: note.trim(),
    });
    setName('');
    setTargetAmount('');
    setCurrentAmount('0');
    setNote('');
    setAddError(null);
    setShowAddModal(false);
  };

  const handleConfirmGoalTx = (e: React.FormEvent) => {
    e.preventDefault();
    if (!txModal) return;
    setTxError(null);

    const rawTrimmed = txAmount.trim();
    const amt = parseSignedNumber(rawTrimmed);

    if (rawTrimmed.includes('-') || !Number.isFinite(amt) || amt <= 0) {
      const msg = 'Jumlah uang tidak boleh minus atau nol. Catatan tabungan tidak berubah.';
      setTxError(msg);
      onAlert?.(msg);
      return;
    }

    const roundedAmt = Math.round(amt);
    if (txModal.kind === 'withdraw' && roundedAmt > txModal.goal.currentAmount) {
      const msg = `Jumlah yang diambil (${formatIDR(roundedAmt)}) melebihi sisa tabungan (${formatIDR(txModal.goal.currentAmount)}). Catatan tidak berubah.`;
      setTxError(msg);
      onAlert?.(msg);
      return;
    }

    onGoalTransaction({
      goalId: txModal.goal.id,
      kind: txModal.kind,
      amount: roundedAmt,
      fromOrToWalletId: txWalletId,
      note:
        txNote.trim() ||
        (txModal.kind === 'deposit'
          ? `Tambah tabungan ${txModal.goal.name}`
          : `Ambil tabungan ${txModal.goal.name}`),
    });
    setTxAmount('');
    setTxNote('');
    setTxError(null);
    setTxModal(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
          Catatan Tabungan & Target
        </h1>
      </div>

      {/* Empty State or Goal Cards */}
      {goals.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 flex items-center justify-center mx-auto">
            <Target className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Belum ada target tabungan
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Buat target tabungan seperti Dana Darurat atau Beli Barang agar Anda mudah memantau perkembangannya setiap bulan.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Buat Target Pertama
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {goals.map((goal) => {
              const pct = Math.min(
                100,
                Math.round((goal.currentAmount / Math.max(1, goal.targetAmount)) * 100)
              );
              const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
              const monthsLeft = monthsRemaining(goal.deadline, new Date());
              const perMonth = remaining > 0 ? Math.ceil(remaining / monthsLeft) : 0;
              const destWallet = wallets.find((w) => w.id === goal.walletId);

              return (
                <div
                  key={goal.id}
                  className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                          {goal.name}
                        </h3>
                        <p className="text-xs text-zinc-500 dark:text-zinc-400">
                          Simpan di: {destWallet?.name || 'Tabungan'} · Target{' '}
                          {formatShortDate(goal.deadline)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(goal)}
                        aria-label={`Hapus target ${goal.name}`}
                        className="p-2 rounded-lg text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    <div>
                      <div className="flex items-baseline justify-between gap-2 mb-1.5">
                        <span className="text-lg font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums">
                          {hideBalances ? 'Rp •••••' : formatIDR(goal.currentAmount)}
                        </span>
                        <span className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 tabular-nums">
                          dari {hideBalances ? 'Rp •••••' : formatIDR(goal.targetAmount)} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{ width: `${pct}%`, backgroundColor: goal.color || '#2563EB' }}
                        />
                      </div>
                    </div>

                    <p className="text-xs text-zinc-600 dark:text-zinc-400 tabular-nums">
                      {remaining === 0
                        ? 'Selamat! Target tabungan ini sudah tercapai.'
                        : `Kurang ${hideBalances ? '••••' : formatIDR(remaining)} lagi · Perkiraan nabung ${
                            hideBalances ? '••••' : formatIDR(perMonth)
                          }/bulan (${monthsLeft} bulan)`}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => openTxModal(goal, 'deposit')}
                      className="h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-100 dark:hover:bg-emerald-950 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <PlusCircle className="w-4 h-4" />
                      Tambah Tabungan
                    </button>
                    <button
                      type="button"
                      onClick={() => openTxModal(goal, 'withdraw')}
                      className="h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                    >
                      <MinusCircle className="w-4 h-4" />
                      Ambil Tabungan
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={openAddModal}
              className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <Plus className="w-4 h-4" />
              Tambah Target Baru
            </button>
          </div>
        </div>
      )}

      {/* Add Goal Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none">
          <form
            onSubmit={handleCreateGoal}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Buat Target Tabungan Baru
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {addError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-300 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{addError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Nama Target
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (addError) setAddError(null);
                  }}
                  placeholder="Contoh: Dana Pendidikan Anak"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Jumlah Target (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    required
                    value={targetAmount}
                    onChange={(e) => {
                      setTargetAmount(e.target.value.replace(/[^0-9-]/g, ''));
                      if (addError) setAddError(null);
                    }}
                    placeholder="10000000"
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Tabungan Awal (Rp)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={currentAmount}
                    onChange={(e) => {
                      setCurrentAmount(e.target.value.replace(/[^0-9-]/g, ''));
                      if (addError) setAddError(null);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Simpan di Dompet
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
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Target Waktu
                  </label>
                  <input
                    type="date"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Simpan Target
            </button>
          </form>
        </div>
      )}

      {/* Record Savings Add / Use Modal */}
      {txModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none">
          <form
            onSubmit={handleConfirmGoalTx}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                {txModal.kind === 'deposit'
                  ? 'Tambah Uang ke Tabungan'
                  : 'Ambil Uang dari Tabungan'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setTxError(null);
                  setTxModal(null);
                }}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Target: <strong className="text-zinc-800 dark:text-zinc-200">{txModal.goal.name}</strong>
              {' · '}Tersedia sekarang:{' '}
              <strong className="text-zinc-800 dark:text-zinc-200 tabular-nums">
                {hideBalances ? 'Rp •••••' : formatIDR(txModal.goal.currentAmount)}
              </strong>
            </p>

            {txError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-300 flex items-start gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{txError}</span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Jumlah Uang (Rp)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  value={txAmount}
                  onChange={(e) => {
                    setTxAmount(e.target.value.replace(/[^0-9-]/g, ''));
                    if (txError) setTxError(null);
                  }}
                  placeholder="500000"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base font-bold tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  {txModal.kind === 'deposit' ? 'Ambil dari Dompet' : 'Masukkan ke Dompet'}
                </label>
                <select
                  value={txWalletId}
                  onChange={(e) => setTxWalletId(e.target.value)}
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                >
                  {wallets.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Keterangan
                </label>
                <input
                  type="text"
                  value={txNote}
                  onChange={(e) => setTxNote(e.target.value)}
                  placeholder="Contoh: Sisihan gajian bulan ini"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              {txModal.kind === 'deposit' ? 'Simpan Tambah Tabungan' : 'Simpan Ambil Tabungan'}
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Target Tabungan?"
        description={
          deleteTarget
            ? `Target "${deleteTarget.name}" akan dihapus dari daftar. Riwayat catatan lama Anda tetap aman.`
            : ''
        }
        confirmLabel="Hapus Target"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteGoal(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

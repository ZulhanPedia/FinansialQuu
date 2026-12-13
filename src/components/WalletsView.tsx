import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Eye,
  EyeOff,
  Info,
  Pencil,
  Plus,
  Scale,
  Trash2,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { inferWalletMeta } from '../services/quickCommandParser';
import { Transaction, Wallet, WalletType } from '../types/finance';
import { computeWalletBalance, formatIDR } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { ConfirmModal } from './ConfirmModal';
import { RupiahInput } from './RupiahInput';

interface WalletsViewProps {
  wallets: Wallet[];
  transactions: Transaction[];
  hideBalances: boolean;
  onAddWallet: (w: Omit<Wallet, 'id'>) => void;
  onUpdateWallet: (params: {
    id: string;
    name: string;
    type: WalletType;
    color: string;
    initialBalance: number;
    adjustViaTransaction?: {
      actualBalance: number;
    };
  }) => void;
  onQuickTransfer: (params: {
    fromWalletId: string;
    toWalletId: string;
    amount: number;
    adminFee?: number;
    note?: string;
  }) => void;
  onToggleExclude: (id: string) => void;
  onAdjustBalance: (walletId: string, actualBalance: number) => void;
  onDeleteWallet: (id: string) => void;
}

const WALLET_TYPE_LABELS: Record<WalletType, string> = {
  cash: 'Uang Tunai',
  bank: 'Rekening Bank',
  ewallet: 'Dompet Digital',
  savings: 'Tabungan',
  investment: 'Investasi',
};

const COLOR_SWATCHES = ['#16A34A', '#2563EB', '#06B6D4', '#8B5CF6', '#F59E0B', '#EF4444'];

const WALLET_PRESETS: { name: string; type: WalletType; color: string; note: string }[] = [
  { name: 'GoPay', type: 'ewallet', color: '#06B6D4', note: 'Dompet digital GoPay' },
  { name: 'SeaBank', type: 'ewallet', color: '#F59E0B', note: 'Dompet digital SeaBank' },
  { name: 'Blu', type: 'ewallet', color: '#06B6D4', note: 'Dompet digital Blu' },
  { name: 'DANA', type: 'ewallet', color: '#06B6D4', note: 'Dompet digital DANA' },
  { name: 'ShopeePay', type: 'ewallet', color: '#F59E0B', note: 'Dompet digital ShopeePay' },
  { name: 'OVO', type: 'ewallet', color: '#8B5CF6', note: 'Dompet digital OVO' },
  { name: 'Jago', type: 'ewallet', color: '#F59E0B', note: 'Dompet digital Jago' },
  { name: 'BRI', type: 'bank', color: '#2563EB', note: 'Rekening Bank BRI' },
  { name: 'BNI', type: 'bank', color: '#F59E0B', note: 'Rekening Bank BNI' },
  { name: 'BTN', type: 'bank', color: '#2563EB', note: 'Rekening Bank BTN' },
  { name: "Livin' Mandiri", type: 'bank', color: '#2563EB', note: "Rekening Bank Livin' Mandiri" },
  { name: 'BCA', type: 'bank', color: '#2563EB', note: 'Rekening Bank BCA' },
];

const KNOWN_EWALLET_HINT_RE =
  /\b(?:seabank|sea\s*bank|gopay|go-pay|dana|ovo|shopeepay|shopee\s*pay|spay|blu(?:\s*bca)?|blubca|linkaja|link\s*aja|bank\s*jago|jago|allo(?:\s*bank)?|bank\s*neo|neobank|bnc|superbank|jenius|isaku|i\.saku|sakuku|doku|astrapay|flip)\b/i;

const KNOWN_BANK_HINT_RE =
  /\b(?:bri|brimo|bni|wondr|btn|bale|livin'?|mandiri|bca|bsi|cimb|permata|danamon|bank\s+jatim|jatim|bank\s+jateng|jateng|rekening|bank)\b/i;

function detectWalletFromInput(rawName: string): {
  type: WalletType;
  color: string;
  label: string;
} | null {
  const trimmed = rawName.trim();
  if (!trimmed) return null;

  if (KNOWN_EWALLET_HINT_RE.test(trimmed)) {
    const meta = inferWalletMeta(trimmed, 'ewallet');
    return { type: 'ewallet', color: meta.color, label: 'Dompet Digital' };
  }
  if (/\b(?:tunai|cash|dompet\s+tunai)\b/i.test(trimmed)) {
    return { type: 'cash', color: '#16A34A', label: 'Uang Tunai' };
  }
  if (/\b(?:tabungan|savings|celengan|deposito)\b/i.test(trimmed)) {
    return { type: 'savings', color: '#8B5CF6', label: 'Tabungan' };
  }
  if (/\b(?:invest|saham|reksadana|obligasi|emas|bibit|ajaib)\b/i.test(trimmed)) {
    return { type: 'investment', color: '#16A34A', label: 'Investasi' };
  }
  if (KNOWN_BANK_HINT_RE.test(trimmed)) {
    const meta = inferWalletMeta(trimmed, 'bank');
    return { type: meta.type, color: meta.color, label: WALLET_TYPE_LABELS[meta.type] };
  }
  return null;
}

export const WalletsView: React.FC<WalletsViewProps> = ({
  wallets,
  transactions,
  hideBalances,
  onAddWallet,
  onUpdateWallet,
  onQuickTransfer,
  onToggleExclude,
  onAdjustBalance,
  onDeleteWallet,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [editTarget, setEditTarget] = useState<Wallet | null>(null);
  const [editName, setEditName] = useState('');
  const [editType, setEditType] = useState<WalletType>('ewallet');
  const [editColor, setEditColor] = useState('#2563EB');
  const [editBalanceMode, setEditBalanceMode] = useState<'initial' | 'current'>('initial');
  const [editInitialAmount, setEditInitialAmount] = useState('0');
  const [editCurrentAmount, setEditCurrentAmount] = useState('0');
  const [recordDiffAsTx, setRecordDiffAsTx] = useState(false);

  const [transferSource, setTransferSource] = useState<Wallet | null>(null);
  const [transferDestId, setTransferDestId] = useState('');
  const [transferAmount, setTransferAmount] = useState('0');
  const [transferAdminFee, setTransferAdminFee] = useState('0');
  const [transferNote, setTransferNote] = useState('');

  const [adjustTarget, setAdjustTarget] = useState<Wallet | null>(null);
  const [actualAmount, setActualAmount] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Wallet | null>(null);

  useModalBackHandler(Boolean(editTarget), () => setEditTarget(null));
  useModalBackHandler(Boolean(transferSource), () => setTransferSource(null));
  useModalBackHandler(showAdd, () => setShowAdd(false));
  useModalBackHandler(Boolean(adjustTarget), () => setAdjustTarget(null));

  // Add wallet form state
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [initialBalance, setInitialBalance] = useState('0');
  const [excludeFromSpendable, setExcludeFromSpendable] = useState(false);
  const [color, setColor] = useState('#2563EB');
  const [note, setNote] = useState('');
  const [manualTypePicked, setManualTypePicked] = useState(false);
  const [manualColorPicked, setManualColorPicked] = useState(false);

  const detectedAddMeta = useMemo(() => detectWalletFromInput(name), [name]);
  const detectedEditMeta = useMemo(() => detectWalletFromInput(editName), [editName]);

  const totalAll = wallets.reduce((s, w) => s + computeWalletBalance(w, transactions), 0);
  const totalSpendable = wallets
    .filter((w) => !w.excludeFromSpendable)
    .reduce((s, w) => s + computeWalletBalance(w, transactions), 0);

  const walletStats = useMemo(() => {
    const map = new Map<string, { inflow: number; outflow: number }>();
    for (const w of wallets) {
      map.set(w.id, { inflow: 0, outflow: 0 });
    }
    for (const tx of transactions) {
      if (tx.type === 'income') {
        const s = map.get(tx.walletId);
        if (s) s.inflow += tx.amount;
      } else if (tx.type === 'expense') {
        const s = map.get(tx.walletId);
        if (s) s.outflow += tx.amount;
      } else if (tx.type === 'transfer') {
        const fromS = map.get(tx.walletId);
        if (fromS) fromS.outflow += tx.amount;
        if (tx.toWalletId) {
          const toS = map.get(tx.toWalletId);
          if (toS) toS.inflow += tx.amount;
        }
      }
    }
    return map;
  }, [wallets, transactions]);

  const openAddModal = () => {
    setName('');
    setType('bank');
    setInitialBalance('0');
    setExcludeFromSpendable(false);
    setColor('#2563EB');
    setNote('');
    setManualTypePicked(false);
    setManualColorPicked(false);
    setShowAdd(true);
  };

  const openEditModal = (w: Wallet, currentBalance: number) => {
    setEditTarget(w);
    setEditName(w.name);
    setEditType(w.type);
    setEditColor(w.color || '#2563EB');
    setEditBalanceMode('initial');
    setEditInitialAmount(String(w.initialBalance || 0));
    setEditCurrentAmount(String(currentBalance));
    setRecordDiffAsTx(false);
  };

  const openTransferModal = (w: Wallet) => {
    const others = wallets.filter((other) => other.id !== w.id);
    setTransferSource(w);
    setTransferDestId(others[0]?.id || '');
    setTransferAmount('0');
    setTransferAdminFee('0');
    setTransferNote('');
  };

  const handleEditSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget) return;
    const cleanName = editName.trim();
    if (!cleanName) return;

    const currentBal = computeWalletBalance(editTarget, transactions);
    const netFlow = currentBal - editTarget.initialBalance;

    if (editBalanceMode === 'current') {
      const targetCurrentVal = parseInt(editCurrentAmount.replace(/\D/g, ''), 10) || 0;
      if (recordDiffAsTx) {
        onUpdateWallet({
          id: editTarget.id,
          name: cleanName,
          type: editType,
          color: editColor,
          initialBalance: editTarget.initialBalance,
          adjustViaTransaction: { actualBalance: targetCurrentVal },
        });
      } else {
        onUpdateWallet({
          id: editTarget.id,
          name: cleanName,
          type: editType,
          color: editColor,
          initialBalance: targetCurrentVal - netFlow,
        });
      }
    } else {
      const nextInitial = parseInt(editInitialAmount.replace(/\D/g, ''), 10) || 0;
      onUpdateWallet({
        id: editTarget.id,
        name: cleanName,
        type: editType,
        color: editColor,
        initialBalance: nextInitial,
      });
    }

    setEditTarget(null);
  };

  const handleQuickTransferSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferSource || !transferDestId) return;
    const amt = parseInt(transferAmount.replace(/\D/g, ''), 10) || 0;
    const fee = parseInt(transferAdminFee.replace(/\D/g, ''), 10) || 0;
    if (amt <= 0) return;

    onQuickTransfer({
      fromWalletId: transferSource.id,
      toWalletId: transferDestId,
      amount: amt,
      adminFee: fee > 0 ? fee : undefined,
      note: transferNote.trim() || undefined,
    });
    setTransferSource(null);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onAddWallet({
      name: name.trim(),
      type,
      initialBalance: parseInt(initialBalance.replace(/\D/g, ''), 10) || 0,
      excludeFromSpendable,
      color,
      note: note.trim(),
    });
    setName('');
    setInitialBalance('0');
    setNote('');
    setExcludeFromSpendable(false);
    setManualTypePicked(false);
    setManualColorPicked(false);
    setShowAdd(false);
  };

  const handleSubmitAdjust = (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustTarget) return;
    const val = parseInt(actualAmount.replace(/\D/g, ''), 10) || 0;
    onAdjustBalance(adjustTarget.id, val);
    setAdjustTarget(null);
    setActualAmount('');
  };

  const editPreviewCurrent = useMemo(() => {
    if (!editTarget) return 0;
    const currentBal = computeWalletBalance(editTarget, transactions);
    const netFlow = currentBal - editTarget.initialBalance;
    if (editBalanceMode === 'initial') {
      const nextInitial = parseInt(editInitialAmount.replace(/\D/g, ''), 10) || 0;
      return nextInitial + netFlow;
    }
    return parseInt(editCurrentAmount.replace(/\D/g, ''), 10) || 0;
  }, [editTarget, transactions, editBalanceMode, editInitialAmount, editCurrentAmount]);

  const editDiff = useMemo(() => {
    if (!editTarget) return 0;
    const currentBal = computeWalletBalance(editTarget, transactions);
    const targetCur = parseInt(editCurrentAmount.replace(/\D/g, ''), 10) || 0;
    return targetCur - currentBal;
  }, [editTarget, transactions, editCurrentAmount]);

  return (
    <div className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div>
          <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
            Dompet &amp; Rekening
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            Uang siap dipakai: {hideBalances ? '••••' : formatIDR(totalSpendable)} · Total semua:{' '}
            {hideBalances ? '••••' : formatIDR(totalAll)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddModal}
            className="px-3.5 py-2 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Dompet
          </button>
        </div>
      </div>

      {/* Plain-language helper explaining how wallets work */}
      <div className="rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 p-3 flex items-start gap-2 text-xs text-blue-900 dark:text-blue-200">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <p className="leading-snug">
          Atur <strong>Dompet Digital</strong> (GoPay, SeaBank, DANA, dll) dan{' '}
          <strong>Rekening Bank</strong> (BRI, BCA, BNI, dll). Gunakan ikon{' '}
          <strong>Pensil</strong> untuk edit nama, jenis, atau koreksi saldo.
        </p>
      </div>

      {wallets.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-6 text-center space-y-2.5">
          <div className="w-11 h-11 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 flex items-center justify-center mx-auto">
            <WalletIcon className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              Belum ada dompet atau rekening
            </p>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Tambahkan dompet seperti GoPay, SeaBank, BRI, atau Tunai untuk melacak sisa uang Anda.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddModal}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Tambah Dompet Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {wallets.map((w) => {
            const current = computeWalletBalance(w, transactions);
            const stat = walletStats.get(w.id) || { inflow: 0, outflow: 0 };
            return (
              <div
                key={w.id}
                className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0"
                      style={{ backgroundColor: `${w.color}18`, color: w.color }}
                    >
                      <WalletIcon className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {w.name}
                      </h3>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {WALLET_TYPE_LABELS[w.type]}
                        {w.excludeFromSpendable ? ' · Dipisah sebagai tabungan' : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(w, current)}
                      aria-label={`Edit dompet ${w.name}`}
                      className="p-2 rounded-lg text-zinc-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/50 transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(w)}
                      aria-label={`Hapus dompet ${w.name}`}
                      className="p-2 rounded-lg text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">Saldo Saat Ini</p>
                  <p className="text-2xl font-extrabold text-zinc-900 dark:text-zinc-100 tabular-nums mt-0.5">
                    {hideBalances ? 'Rp •••••••' : formatIDR(current)}
                  </p>
                  <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1 tabular-nums">
                    Saldo awal: {hideBalances ? '••••' : formatIDR(w.initialBalance)} · Masuk:{' '}
                    <span className="text-emerald-600 dark:text-emerald-400">
                      +{hideBalances ? '••••' : formatIDR(stat.inflow)}
                    </span>{' '}
                    · Keluar:{' '}
                    <span className="text-red-600 dark:text-red-400">
                      -{hideBalances ? '••••' : formatIDR(stat.outflow)}
                    </span>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                  <button
                    type="button"
                    onClick={() => openTransferModal(w)}
                    className="px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-950 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5 transition-colors"
                  >
                    <ArrowLeftRight className="w-3.5 h-3.5" />
                    Transfer Cepat
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustTarget(w);
                      setActualAmount(String(Math.max(0, current)));
                    }}
                    className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5 transition-colors"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    Samakan Saldo
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleExclude(w.id)}
                    className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5 transition-colors"
                  >
                    {w.excludeFromSpendable ? (
                      <>
                        <Eye className="w-3.5 h-3.5" /> Tampilkan di Saldo Utama
                      </>
                    ) : (
                      <>
                        <EyeOff className="w-3.5 h-3.5" /> Pisahkan sebagai Tabungan
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Edit Wallet Modal (Pencil) */}
      {editTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none fq-backdrop-enter">
          <form
            onSubmit={handleEditSubmit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl fq-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Edit Dompet / Bank
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Ubah nama, jenis, warna, atau perbaiki saldo jika ada kesalahan
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Nama Dompet / Bank
                </label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setEditName(nextVal);
                    const detected = detectWalletFromInput(nextVal);
                    if (detected && editType !== detected.type) {
                      setEditType(detected.type);
                    }
                  }}
                  placeholder="Contoh: SeaBank, GoPay, BRI"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
                {detectedEditMeta && (
                  <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-1">
                    Terdeteksi sebagai: <strong>{detectedEditMeta.label}</strong>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Jenis
                  </label>
                  <select
                    value={editType}
                    onChange={(e) => setEditType(e.target.value as WalletType)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    <option value="cash">Uang Tunai</option>
                    <option value="bank">Rekening Bank</option>
                    <option value="ewallet">Dompet Digital</option>
                    <option value="savings">Tabungan</option>
                    <option value="investment">Investasi</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Warna Penanda
                  </label>
                  <div className="flex items-center gap-1.5 h-11">
                    {COLOR_SWATCHES.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setEditColor(c)}
                        className={`w-7 h-7 rounded-lg border-2 transition-transform ${
                          editColor === c
                            ? 'border-zinc-900 dark:border-white scale-110'
                            : 'border-transparent'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Balance correction selector */}
              <div className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 p-3 space-y-3">
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-zinc-200/70 dark:bg-zinc-800">
                  <button
                    type="button"
                    onClick={() => setEditBalanceMode('initial')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
                      editBalanceMode === 'initial'
                        ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Edit Saldo Awal
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditBalanceMode('current')}
                    className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all ${
                      editBalanceMode === 'current'
                        ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-2xs'
                        : 'text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    Edit Saldo Saat Ini
                  </button>
                </div>

                {editBalanceMode === 'initial' ? (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                      Nominal Saldo Awal (Rp)
                    </label>
                    <RupiahInput
                      value={editInitialAmount}
                      onChangeValue={setEditInitialAmount}
                      placeholder="0"
                      className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base font-bold tabular-nums"
                    />
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Saldo saat ini akan menjadi:{' '}
                      <strong className="text-zinc-800 dark:text-zinc-200">
                        {formatIDR(editPreviewCurrent)}
                      </strong>
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                      Saldo Saat Ini Seharusnya (Rp)
                    </label>
                    <RupiahInput
                      value={editCurrentAmount}
                      onChangeValue={setEditCurrentAmount}
                      placeholder="0"
                      className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base font-bold tabular-nums"
                    />
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">
                      Selisih dari saldo tercatat:{' '}
                      <strong
                        className={
                          editDiff > 0
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : editDiff < 0
                              ? 'text-red-600 dark:text-red-400'
                              : 'text-zinc-700 dark:text-zinc-300'
                        }
                      >
                        {editDiff > 0 ? `+${formatIDR(editDiff)}` : formatIDR(editDiff)}
                      </strong>
                    </p>
                    <label className="flex items-start gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 pt-0.5">
                      <input
                        type="checkbox"
                        checked={recordDiffAsTx}
                        onChange={(e) => setRecordDiffAsTx(e.target.checked)}
                        className="w-3.5 h-3.5 mt-0.5 accent-blue-600"
                      />
                      <span>
                        Catat selisih sebagai transaksi penyesuaian (jika tidak dicentang, saldo awal disesuaikan otomatis agar riwayat laporan tetap bersih).
                      </span>
                    </label>
                  </div>
                )}
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              Simpan Perubahan Dompet
            </button>
          </form>
        </div>
      )}

      {/* Quick Transfer Modal (Menu 5) */}
      {transferSource && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none fq-backdrop-enter">
          <form
            onSubmit={handleQuickTransferSubmit}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl fq-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Transfer Cepat
                </h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Pindahkan saldo dari {transferSource.name} ke dompet lain
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTransferSource(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {wallets.filter((other) => other.id !== transferSource.id).length === 0 ? (
              <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/60 p-4 space-y-3 text-center">
                <p className="text-xs text-amber-800 dark:text-amber-300">
                  Anda baru memiliki 1 dompet. Tambahkan minimal 1 dompet atau rekening lagi untuk memindahkan saldo.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setTransferSource(null);
                    openAddModal();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Dompet Baru
                </button>
              </div>
            ) : (
              <>
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/70 dark:border-zinc-800 p-3 flex items-center justify-between">
                  <div>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Dari Dompet</p>
                    <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                      {transferSource.name}
                    </p>
                  </div>
                  <p className="text-xs font-bold text-zinc-700 dark:text-zinc-300 tabular-nums">
                    Saldo:{' '}
                    {hideBalances
                      ? '••••'
                      : formatIDR(computeWalletBalance(transferSource, transactions))}
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Ke Dompet Tujuan
                  </label>
                  <select
                    value={transferDestId}
                    onChange={(e) => setTransferDestId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    {wallets
                      .filter((other) => other.id !== transferSource.id)
                      .map((other) => (
                        <option key={other.id} value={other.id}>
                          {other.name} ({WALLET_TYPE_LABELS[other.type]})
                        </option>
                      ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                      Nominal Transfer (Rp)
                    </label>
                    <RupiahInput
                      value={transferAmount}
                      onChangeValue={setTransferAmount}
                      placeholder="100.000"
                      className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-bold tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                      Biaya Admin (Opsional)
                    </label>
                    <RupiahInput
                      value={transferAdminFee}
                      onChangeValue={setTransferAdminFee}
                      placeholder="0"
                      className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Catatan (Opsional)
                  </label>
                  <input
                    type="text"
                    value={transferNote}
                    onChange={(e) => setTransferNote(e.target.value)}
                    placeholder="Contoh: Topup jajan mingguan"
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={(parseInt(transferAmount.replace(/\D/g, ''), 10) || 0) <= 0}
                  className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white text-sm font-semibold transition-colors"
                >
                  Pindahkan Saldo Sekarang
                </button>
              </>
            )}
          </form>
        </div>
      )}

      {/* Add Wallet Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none fq-backdrop-enter">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl fq-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Tambah Dompet / Rekening
              </h3>
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-1.5">
              <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                Pilihan Cepat:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {WALLET_PRESETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    onClick={() => {
                      setName(preset.name);
                      setType(preset.type);
                      setColor(preset.color);
                      setNote(preset.note);
                      setManualTypePicked(false);
                      setManualColorPicked(false);
                    }}
                    className="px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:border-blue-500 text-xs font-semibold text-zinc-700 dark:text-zinc-200"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Nama Dompet / Rekening
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setName(nextVal);
                    const detected = detectWalletFromInput(nextVal);
                    if (detected) {
                      if (!manualTypePicked) setType(detected.type);
                      if (!manualColorPicked) setColor(detected.color);
                    }
                  }}
                  placeholder="Contoh: GoPay, SeaBank, BRI"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
                {detectedAddMeta && (
                  <p className="text-[11px] text-blue-600 dark:text-blue-400 mt-1">
                    Deteksi otomatis: <strong>{detectedAddMeta.label}</strong>
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Jenis
                  </label>
                  <select
                    value={type}
                    onChange={(e) => {
                      setType(e.target.value as WalletType);
                      setManualTypePicked(true);
                    }}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                  >
                    <option value="cash">Uang Tunai</option>
                    <option value="bank">Rekening Bank</option>
                    <option value="ewallet">Dompet Digital</option>
                    <option value="savings">Tabungan</option>
                    <option value="investment">Investasi</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Saldo Awal (Rp)
                  </label>
                  <RupiahInput
                    value={initialBalance}
                    onChangeValue={setInitialBalance}
                    placeholder="100.000"
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Warna Penanda
                </label>
                <div className="flex items-center gap-2">
                  {COLOR_SWATCHES.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setColor(c);
                        setManualColorPicked(true);
                      }}
                      className={`w-8 h-8 rounded-lg border-2 transition-transform ${
                        color === c ? 'border-zinc-900 dark:border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-zinc-700 dark:text-zinc-300 pt-1">
                <input
                  type="checkbox"
                  checked={excludeFromSpendable}
                  onChange={(e) => setExcludeFromSpendable(e.target.checked)}
                  className="w-4 h-4 accent-[#1B8A4B]"
                />
                Pisahkan dari hitungan uang harian (khusus tabungan)
              </label>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-sm font-semibold"
            >
              Simpan Dompet
            </button>
          </form>
        </div>
      )}

      {/* Adjust Balance Modal */}
      {adjustTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none fq-backdrop-enter">
          <form
            onSubmit={handleSubmitAdjust}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl fq-sheet-enter"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Samakan Saldo {adjustTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setAdjustTarget(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Masukkan jumlah uang asli di {adjustTarget.name} sekarang. Aplikasi akan mencatat selisihnya otomatis.
            </p>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Jumlah Uang Asli Sekarang (Rp)
              </label>
              <RupiahInput
                value={actualAmount}
                onChangeValue={setActualAmount}
                placeholder="0"
                className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base font-bold tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-sm font-semibold"
            >
              Simpan Perubahan Saldo
            </button>
          </form>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Dompet?"
        description={
          deleteTarget
            ? `Dompet "${deleteTarget.name}" akan dihapus dari daftar dompet Anda.`
            : ''
        }
        confirmLabel="Hapus Dompet"
        destructive
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteWallet(deleteTarget.id);
          setDeleteTarget(null);
        }}
      />
    </div>
  );
};

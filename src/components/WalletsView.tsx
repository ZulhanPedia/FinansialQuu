import React, { useMemo, useState } from 'react';
import {
  Coins,
  Eye,
  EyeOff,
  Info,
  Plus,
  Scale,
  Trash2,
  Wallet as WalletIcon,
  X,
} from 'lucide-react';
import { Transaction, Wallet, WalletType } from '../types/finance';
import { computeWalletBalance, formatIDR } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { ConfirmModal } from './ConfirmModal';

interface WalletsViewProps {
  wallets: Wallet[];
  transactions: Transaction[];
  hideBalances: boolean;
  onAddWallet: (w: Omit<Wallet, 'id'>) => void;
  onSaveInitialBalances: (
    updates: { id: string; initialBalance: number }[],
    newWallets?: Omit<Wallet, 'id'>[]
  ) => void;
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
  { name: 'BRI', type: 'bank', color: '#2563EB', note: 'Rekening Bank BRI' },
  { name: 'BNI', type: 'bank', color: '#F59E0B', note: 'Rekening Bank BNI' },
  { name: 'BTN', type: 'bank', color: '#2563EB', note: 'Rekening Bank BTN' },
  { name: "Livin' Mandiri", type: 'bank', color: '#2563EB', note: "Rekening Bank Livin' Mandiri" },
  { name: 'BCA', type: 'bank', color: '#2563EB', note: 'Rekening Bank BCA' },
];

export const WalletsView: React.FC<WalletsViewProps> = ({
  wallets,
  transactions,
  hideBalances,
  onAddWallet,
  onSaveInitialBalances,
  onToggleExclude,
  onAdjustBalance,
  onDeleteWallet,
}) => {
  const [showAdd, setShowAdd] = useState(false);
  const [singleInitialTarget, setSingleInitialTarget] = useState<Wallet | null>(null);
  const [singleInitialAmount, setSingleInitialAmount] = useState('0');
  const [adjustTarget, setAdjustTarget] = useState<Wallet | null>(null);
  const [actualAmount, setActualAmount] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Wallet | null>(null);

  useModalBackHandler(Boolean(singleInitialTarget), () => setSingleInitialTarget(null));
  useModalBackHandler(showAdd, () => setShowAdd(false));
  useModalBackHandler(Boolean(adjustTarget), () => setAdjustTarget(null));

  // Add wallet form state
  const [name, setName] = useState('');
  const [type, setType] = useState<WalletType>('bank');
  const [initialBalance, setInitialBalance] = useState('0');
  const [excludeFromSpendable, setExcludeFromSpendable] = useState(false);
  const [color, setColor] = useState('#2563EB');
  const [note, setNote] = useState('');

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

  const handleSaveSingleInitial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleInitialTarget) return;
    const val = parseInt(singleInitialAmount.replace(/\D/g, ''), 10) || 0;
    onSaveInitialBalances([{ id: singleInitialTarget.id, initialBalance: val }]);
    setSingleInitialTarget(null);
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

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">
            Dompet & Rekening
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 tabular-nums">
            Uang siap dipakai: {hideBalances ? '••••' : formatIDR(totalSpendable)} · Total semua:{' '}
            {hideBalances ? '••••' : formatIDR(totalAll)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowAdd(true)}
            className="px-3.5 py-2.5 rounded-xl bg-[#1B8A4B] hover:bg-[#15733E] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Tambah Dompet
          </button>
        </div>
      </div>

      {/* Plain-language helper explaining how wallets work */}
      <div className="rounded-2xl bg-blue-50/80 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 p-3.5 flex items-start gap-2.5 text-xs text-blue-900 dark:text-blue-200">
        <Info className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          Atur <strong>Dompet Digital</strong> (contoh: <strong>GoPay</strong>, <strong>SeaBank</strong>, <strong>Blu</strong>, <strong>DANA</strong>, <strong>ShopeePay</strong>) maupun <strong>Rekening Bank</strong> (contoh: <strong>BRI</strong>, <strong>BNI</strong>, <strong>BTN</strong>, <strong>Livin&apos;</strong>, <strong>BCA</strong>) beserta saldo awalnya. Saldo otomatis berkurang saat mencatat pengeluaran dan bertambah saat mencatat pemasukan.
        </p>
      </div>

      {wallets.length === 0 ? (
        <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 text-zinc-500 flex items-center justify-center mx-auto">
            <WalletIcon className="w-6 h-6" />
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
            onClick={() => setShowAdd(true)}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            Tambah Dompet Pertama
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {wallets.map((w) => {
            const current = computeWalletBalance(w, transactions);
            const stat = walletStats.get(w.id) || { inflow: 0, outflow: 0 };
            return (
              <div
                key={w.id}
                className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-5 space-y-4"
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

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(w)}
                    aria-label={`Hapus dompet ${w.name}`}
                    className="p-2 rounded-lg text-zinc-400 hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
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
                    onClick={() => {
                      setSingleInitialTarget(w);
                      setSingleInitialAmount(String(w.initialBalance || 0));
                    }}
                    className="px-3 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-950 text-xs font-semibold text-blue-700 dark:text-blue-300 flex items-center gap-1.5"
                  >
                    <Coins className="w-3.5 h-3.5" />
                    Ubah Saldo Awal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAdjustTarget(w);
                      setActualAmount(String(Math.max(0, current)));
                    }}
                    className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5"
                  >
                    <Scale className="w-3.5 h-3.5" />
                    Samakan Saldo
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleExclude(w.id)}
                    className="px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-700 dark:text-zinc-300 flex items-center gap-1.5"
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

      {/* Single Wallet Initial Balance Modal */}
      {singleInitialTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none">
          <form
            onSubmit={handleSaveSingleInitial}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Ubah Saldo Awal {singleInitialTarget.name}
              </h3>
              <button
                type="button"
                onClick={() => setSingleInitialTarget(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Saldo saat ini akan dihitung otomatis dari Saldo Awal + Pemasukan - Pengeluaran pada dompet ini.
            </p>
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                Saldo Awal (Rp)
              </label>
              <input
                type="text"
                inputMode="numeric"
                required
                value={singleInitialAmount}
                onChange={(e) => setSingleInitialAmount(e.target.value.replace(/\D/g, ''))}
                className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-base font-bold tabular-nums"
              />
            </div>
            <button
              type="submit"
              className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold"
            >
              Simpan Saldo Awal
            </button>
          </form>
        </div>
      )}

      {/* Add Wallet Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none">
          <form
            onSubmit={handleCreate}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl"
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
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Contoh: GoPay, SeaBank, BRI"
                  className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                    Jenis
                  </label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as WalletType)}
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
                  <input
                    type="text"
                    inputMode="numeric"
                    value={initialBalance}
                    onChange={(e) => setInitialBalance(e.target.value.replace(/\D/g, ''))}
                    placeholder="100000"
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
                      onClick={() => setColor(c)}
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overscroll-none">
          <form
            onSubmit={handleSubmitAdjust}
            className="w-full max-w-md max-h-[90dvh] overflow-y-auto overscroll-contain rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-6 space-y-4 shadow-xl"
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
              <input
                type="text"
                inputMode="numeric"
                required
                value={actualAmount}
                onChange={(e) => setActualAmount(e.target.value.replace(/\D/g, ''))}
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

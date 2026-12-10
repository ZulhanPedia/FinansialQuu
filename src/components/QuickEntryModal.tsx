import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Delete,
  ImagePlus,
  Keyboard,
  Loader2,
  ScanLine,
  X,
} from 'lucide-react';
import { ReceiptScanOutput, scanReceiptOffline } from '../services/receiptScanner';
import {
  Category,
  Transaction,
  TransactionType,
  Wallet,
} from '../types/finance';
import { formatIDR, toHHMM, toISODate } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { CategoryIcon } from './CategoryIcon';

interface QuickEntryModalProps {
  open: boolean;
  editing: Transaction | null;
  categories: Category[];
  wallets: Wallet[];
  onOpenWallets?: () => void;
  onOpenCategories?: () => void;
  onClose: () => void;
  onSave: (data: {
    id?: string;
    type: TransactionType;
    amount: number;
    title?: string;
    paymentMethod?: string;
    categoryId: string;
    walletId: string;
    toWalletId?: string;
    date: string;
    time: string;
    note: string;
  }) => void;
}

const QUICK_AMOUNTS = [15_000, 25_000, 50_000, 100_000, 250_000, 500_000];

export const QuickEntryModal: React.FC<QuickEntryModalProps> = ({
  open,
  editing,
  categories,
  wallets,
  onOpenWallets,
  onOpenCategories,
  onClose,
  onSave,
}) => {
  const [type, setType] = useState<TransactionType>('expense');
  const [amountStr, setAmountStr] = useState('0');
  const [title, setTitle] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [date, setDate] = useState(toISODate(new Date()));
  const [time, setTime] = useState(toHHMM(new Date()));
  const [note, setNote] = useState('');
  const [showKeypad, setShowKeypad] = useState(false);
  const [error, setError] = useState('');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Receipt scanning state (Offline OCR)
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ReceiptScanOutput | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);
  const closeTimerRef = useRef<number | null>(null);

  useModalBackHandler(open, onClose);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    setSavedBanner(null);
    setError('');
    setIsScanning(false);
    setScanStatus('');
    setReceiptPreview(null);
    setScanResult(null);
    setScanError(null);

    if (editing) {
      setType(editing.type);
      setAmountStr(String(editing.amount));
      setTitle(editing.title || '');
      setPaymentMethod(editing.paymentMethod || '');
      setCategoryId(editing.categoryId);
      setWalletId(editing.walletId);
      setToWalletId(editing.toWalletId || wallets.find((w) => w.id !== editing.walletId)?.id || '');
      setDate(editing.date);
      setTime(editing.time);
      setNote(editing.note);
      setShowKeypad(false);
    } else {
      const now = new Date();
      setType('expense');
      setAmountStr('0');
      setTitle('');
      setPaymentMethod('');
      const firstExp = categories.find((c) => c.type === 'expense')?.id || '';
      setCategoryId(firstExp);
      const firstWallet = wallets[0]?.id || '';
      setWalletId(firstWallet);
      setToWalletId(wallets.find((w) => w.id !== firstWallet)?.id || firstWallet);
      setDate(toISODate(now));
      setTime(toHHMM(now));
      setNote('');
      setShowKeypad(false);
    }
  }, [open, editing, categories, wallets]);

  if (!open) return null;

  const filteredCategories = categories.filter((c) => c.type === (type === 'income' ? 'income' : 'expense'));
  const numericAmount = parseInt(amountStr.replace(/\D/g, ''), 10) || 0;

  const handleSwitchType = (nextType: TransactionType) => {
    setType(nextType);
    setError('');
    if (nextType !== 'transfer') {
      const firstMatch = categories.find((c) => c.type === nextType)?.id || '';
      setCategoryId(firstMatch);
    } else {
      setCategoryId('transfer');
    }
  };

  const handleKeypadPress = (key: string) => {
    setError('');
    if (key === 'C') {
      setAmountStr('0');
      return;
    }
    if (key === 'DEL') {
      setAmountStr((prev) => (prev.length <= 1 ? '0' : prev.slice(0, -1)));
      return;
    }
    if (key === '000') {
      setAmountStr((prev) => (prev === '0' ? '0' : prev + '000'));
      return;
    }
    setAmountStr((prev) => (prev === '0' ? key : prev + key));
  };

  const runReceiptScan = async (file: File) => {
    setIsScanning(true);
    setScanError(null);
    setScanResult(null);
    setError('');

    try {
      const { result, previewUrl } = await scanReceiptOffline(
        file,
        categories,
        (msg) => setScanStatus(msg)
      );
      setReceiptPreview(previewUrl);
      setScanResult(result);

      // Auto-fill form fields from scanned receipt
      const nextType: TransactionType =
        result.transactionType === 'income' ? 'income' : 'expense';
      setType(nextType);
      if (result.amount > 0) {
        setAmountStr(String(result.amount));
      }
      if (result.suggestedCategoryId) {
        const matchedCat = categories.find((c) => c.id === result.suggestedCategoryId);
        if (matchedCat) {
          setCategoryId(matchedCat.id);
        }
      }
      if (result.date) {
        setDate(result.date);
      }
      if (result.time) {
        setTime(result.time);
      }
      if (result.note) {
        setNote(result.note);
      }
    } catch (err) {
      setScanError(
        err instanceof Error ? err.message : 'Gagal membaca foto struk.'
      );
    } finally {
      setIsScanning(false);
      setScanStatus('');
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    void runReceiptScan(file);
  };

  const handleOpenCamera = async () => {
    const cap = (
      window as unknown as {
        Capacitor?: {
          isNativePlatform?: () => boolean;
          Plugins?: {
            ReceiptCamera?: {
              capturePhoto: () => Promise<{ cancelled?: boolean; dataUrl?: string }>;
            };
          };
        };
      }
    ).Capacitor;

    if (cap?.isNativePlatform?.() && cap.Plugins?.ReceiptCamera?.capturePhoto) {
      setScanError(null);
      try {
        const res = await cap.Plugins.ReceiptCamera.capturePhoto();
        if (res?.cancelled || !res?.dataUrl) return;
        const blob = await fetch(res.dataUrl).then((r) => r.blob());
        const file = new File([blob], 'struk-kamera.jpg', { type: 'image/jpeg' });
        await runReceiptScan(file);
      } catch (err) {
        setScanError(
          err instanceof Error ? err.message : 'Gagal mengambil foto dari kamera.'
        );
      }
      return;
    }

    cameraInputRef.current?.click();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (numericAmount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    if (!walletId) {
      setError('Pilih dompet catatan terlebih dahulu.');
      return;
    }
    if (type === 'transfer') {
      if (!toWalletId || toWalletId === walletId) {
        setError('Pilih dompet tujuan yang berbeda dari dompet asal.');
        return;
      }
    } else if (!categoryId) {
      setError('Pilih kategori catatan.');
      return;
    }

    onSave({
      id: editing?.id,
      type,
      amount: numericAmount,
      title: title.trim() || undefined,
      paymentMethod: paymentMethod.trim() || undefined,
      categoryId: type === 'transfer' ? 'transfer' : categoryId,
      walletId,
      toWalletId: type === 'transfer' ? toWalletId : undefined,
      date,
      time,
      note: note.trim(),
    });

    const label =
      type === 'expense'
        ? 'Catatan Pengeluaran Disimpan'
        : type === 'income'
          ? 'Catatan Pemasukan Disimpan'
          : 'Catatan Pindah Saldo Disimpan';
    setSavedBanner(label);
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
    }
    closeTimerRef.current = window.setTimeout(() => {
      closeTimerRef.current = null;
      onClose();
    }, 850);
  };

  const engineLabel = 'OCR Offline (Lokal di Perangkat)';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Catat Transaksi"
    >
      <div className="relative w-full sm:max-w-lg max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800">
        {/* Finder Frosted Sheet Header */}
        <div className="bg-zinc-100/90 dark:bg-zinc-800/80 border-b border-zinc-200 dark:border-zinc-800 px-5 pt-4 pb-5 shrink-0">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={onClose}
              aria-label="Kembali"
              className="min-w-[40px] min-h-[40px] -ml-2 flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/60 transition-colors"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <h2 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
              {editing ? 'Edit Catatan' : 'Tambah Catatan'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup"
              className="min-w-[40px] min-h-[40px] -mr-2 flex items-center justify-center rounded-xl text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/70 dark:hover:bg-zinc-700/60 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-3">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">Nominal Catatan (Rp)</p>
            <div className="mt-1 flex items-center justify-between gap-2">
              <input
                type="text"
                inputMode="numeric"
                value={numericAmount === 0 ? '' : numericAmount.toLocaleString('id-ID')}
                onChange={(e) => {
                  const digits = e.target.value.replace(/\D/g, '');
                  setAmountStr(digits || '0');
                  setError('');
                }}
                placeholder="Rp 0"
                className="w-full bg-transparent text-3xl font-extrabold text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none tabular-nums"
              />
              <button
                type="button"
                onClick={() => setShowKeypad((v) => !v)}
                className="px-3 py-1.5 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-200 flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Keyboard className="w-4 h-4" />
                {showKeypad ? 'Tutup Keypad' : 'Keypad'}
              </button>
            </div>
          </div>
        </div>

        {/* Success overlay */}
        {savedBanner && (
          <div className="absolute inset-0 z-20 bg-white/95 dark:bg-zinc-900/95 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <div className="w-16 h-16 rounded-full bg-emerald-100 dark:bg-emerald-950 flex items-center justify-center text-emerald-600">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <p className="text-lg font-bold text-zinc-900 dark:text-zinc-100">{savedBanner}</p>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 tabular-nums">
              {formatIDR(numericAmount)} · Tersimpan di perangkat
            </p>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Segmented Tabs: Pengeluaran | Pemasukan | Pindah Saldo */}
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
            {([
              { id: 'expense', label: 'Pengeluaran' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'transfer', label: 'Pindah Saldo' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchType(tab.id)}
                className={`py-2 px-2 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                  type === tab.id
                    ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Scan Struk Offline Card */}
          {type !== 'transfer' && (
            <div className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-800/40 p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <ScanLine className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      Scan Struk Offline (OCR Lokal)
                    </p>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                      Baca nominal, tanggal, &amp; toko langsung di perangkat
                    </p>
                  </div>
                </div>
              </div>

              {/* Camera & Gallery Inputs */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => void handleOpenCamera()}
                  className="h-10 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  Foto Kamera
                </button>
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => galleryInputRef.current?.click()}
                  className="h-10 px-3 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-60 text-zinc-800 dark:text-zinc-200 text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <ImagePlus className="w-4 h-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  Pilih Galeri
                </button>
              </div>

              <input
                ref={cameraInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={handleFileChange}
                className="hidden"
              />
              <input
                ref={galleryInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />

              {/* Scanning Progress */}
              {isScanning && (
                <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-xs text-blue-700 dark:text-blue-300">
                  <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                  <span className="font-medium truncate">
                    {scanStatus || 'Memproses foto struk...'}
                  </span>
                </div>
              )}

              {/* Scan Error */}
              {scanError && !isScanning && (
                <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 space-y-1">
                  <p className="text-xs text-red-700 dark:text-red-300 leading-relaxed">
                    {scanError}
                  </p>
                </div>
              )}

              {/* Scan Result Preview & Summary */}
              {scanResult && !isScanning && (
                <div className="flex items-start gap-3 p-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-emerald-200 dark:border-emerald-900/70">
                  {receiptPreview && (
                    <img
                      src={receiptPreview}
                      alt="Pratinjau struk"
                      className="w-12 h-16 rounded-lg object-cover border border-zinc-200 dark:border-zinc-700 shrink-0"
                    />
                  )}
                  <div className="flex-1 min-w-0 space-y-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 truncate">
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                        {engineLabel}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setScanResult(null);
                          setReceiptPreview(null);
                        }}
                        aria-label="Hapus pratinjau struk"
                        className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-700 dark:text-zinc-300 truncate">
                      {scanResult.merchant ? `Toko: ${scanResult.merchant}` : 'Struk terdeteksi'}
                      {scanResult.amount > 0 ? ` · ${formatIDR(scanResult.amount)}` : ' · Nominal belum terbaca'}
                    </p>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      Periksa kolom di bawah sebelum menyimpan.
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          {type === 'transfer' && (
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 px-1">
              Hanya mencatat perpindahan uang Anda antar dompet pribadi (bukan pengiriman uang sungguhan).
            </p>
          )}

          {/* Quick Nominal Chips */}
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {QUICK_AMOUNTS.map((val) => (
              <button
                key={val}
                type="button"
                onClick={() => {
                  setAmountStr(String(numericAmount + val));
                  setError('');
                }}
                className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-blue-50 hover:border-blue-300 dark:hover:bg-blue-950/50 whitespace-nowrap shrink-0 tabular-nums"
              >
                +{formatIDR(val, true)}
              </button>
            ))}
          </div>

          {/* Optional On-screen Keypad */}
          {showKeypad && (
            <div className="grid grid-cols-3 gap-2 p-2.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/70 border border-zinc-200 dark:border-zinc-700">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '000', '0', 'DEL'].map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => handleKeypadPress(k)}
                  className="h-11 rounded-xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-700 text-sm font-bold text-zinc-900 dark:text-zinc-100 active:scale-95 flex items-center justify-center tabular-nums"
                >
                  {k === 'DEL' ? <Delete className="w-4 h-4" /> : k}
                </button>
              ))}
            </div>
          )}

          {/* Category Grid (hidden on Pindah Saldo) */}
          {type !== 'transfer' ? (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Pilih Kategori
              </label>
              {filteredCategories.length === 0 ? (
                <div className="p-3.5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/40 flex items-center justify-between gap-3">
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Belum ada kategori {type === 'income' ? 'pemasukan' : 'pengeluaran'}.
                  </p>
                  {onOpenCategories && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenCategories();
                      }}
                      className="px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold whitespace-nowrap shrink-0"
                    >
                      + Tambah Kategori
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {filteredCategories.map((cat) => {
                    const selected = categoryId === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => {
                          setCategoryId(cat.id);
                          setError('');
                        }}
                        className={`flex flex-col items-center justify-center gap-1.5 p-2.5 rounded-xl border text-center transition-all min-h-[72px] ${
                          selected
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                            : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                        }`}
                      >
                        <span
                          className="w-8 h-8 rounded-lg flex items-center justify-center"
                          style={{
                            backgroundColor: `${cat.color}18`,
                            color: cat.color,
                          }}
                        >
                          <CategoryIcon name={cat.icon} className="w-4 h-4" />
                        </span>
                        <span className="text-[11px] font-medium leading-tight line-clamp-2">
                          {cat.name}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Catat Masuk ke Dompet Tujuan
              </label>
              <select
                value={toWalletId}
                onChange={(e) => setToWalletId(e.target.value)}
                className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
              >
                {wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Wallet & Date/Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                {type === 'transfer' ? 'Dari Catatan Dompet' : 'Dompet / Rekening'}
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
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Tanggal
                </label>
                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full h-11 px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 tabular-nums"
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
                  className="w-full h-11 px-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs text-zinc-900 dark:text-zinc-100 tabular-nums"
                />
              </div>
            </div>
          </div>

          {/* Title & Payment Method */}
          {type !== 'transfer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Judul (Opsional)
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Minum kopi"
                  className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Metode Bayar (Opsional)
                </label>
                <input
                  type="text"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  placeholder="Contoh: QRIS, Tunai, Transfer"
                  className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                />
              </div>
            </div>
          )}

          {/* Note */}
          <div>
            <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
              Catatan
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Contoh: bersama ridwan, atau hasil scan struk..."
              className="w-full h-11 px-3.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
            />
          </div>

          {error && (
            <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
          )}

          <button
            type="submit"
            className="w-full h-12 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm transition-transform active:scale-[0.99]"
          >
            {editing ? 'Simpan Perubahan' : 'Simpan Catatan'}
          </button>
        </form>
      </div>
    </div>
  );
};

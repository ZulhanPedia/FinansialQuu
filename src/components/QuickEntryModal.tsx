import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Loader2,
  Plus,
  PlugZap,
  ScanLine,
  Trash2,
  X,
} from 'lucide-react';
import {
  ReceiptScanOutput,
  scanReceiptHybrid,
  testReceiptGeminiConnection,
} from '../services/receiptScanner';
import {
  Category,
  ReceiptLineItem,
  SyncConfig,
  Transaction,
  TransactionType,
  Wallet,
} from '../types/finance';
import { formatIDR, generateId, toHHMM, toISODate } from '../utils/format';
import { useModalBackHandler } from '../utils/useModalBackHandler';
import { CategoryIcon } from './CategoryIcon';
import { RupiahInput } from './RupiahInput';

type QuickEntryTab = 'expense' | 'income' | 'transfer' | 'receipt';

interface QuickEntryModalProps {
  open: boolean;
  editing: Transaction | null;
  categories: Category[];
  wallets: Wallet[];
  syncConfig?: SyncConfig;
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
    items?: ReceiptLineItem[];
  }) => void;
}

const QUICK_AMOUNTS = [15_000, 25_000, 50_000, 100_000, 250_000, 500_000];

export const QuickEntryModal: React.FC<QuickEntryModalProps> = ({
  open,
  editing,
  categories,
  wallets,
  syncConfig,
  onOpenWallets,
  onOpenCategories,
  onClose,
  onSave,
}) => {
  const [activeTab, setActiveTab] = useState<QuickEntryTab>('expense');
  const [amountStr, setAmountStr] = useState('0');
  const [title, setTitle] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [walletId, setWalletId] = useState('');
  const [toWalletId, setToWalletId] = useState('');
  const [date, setDate] = useState(toISODate(new Date()));
  const [time, setTime] = useState(toHHMM(new Date()));
  const [note, setNote] = useState('');
  const [receiptItems, setReceiptItems] = useState<ReceiptLineItem[]>([]);
  const [error, setError] = useState('');
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  // Receipt scanning state (Hybrid AI + Offline OCR)
  const hasSheetsBridge = Boolean(
    syncConfig?.webAppUrl?.trim().startsWith('https://script.google.com/')
  );
  const [lockGeminiAi, setLockGeminiAi] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('fq_lock_gemini_scan');
      if (saved === '1') return true;
      if (saved === '0') return false;
    } catch {
      // ignore storage errors
    }
    return hasSheetsBridge;
  });
  const [testingApi, setTestingApi] = useState(false);
  const [apiTestResult, setApiTestResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [receiptPreview, setReceiptPreview] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<ReceiptScanOutput | null>(null);
  const [scanError, setScanError] = useState<string | null>(null);

  const cameraInputRef = useRef<HTMLInputElement>(null);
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
    setTestingApi(false);
    setApiTestResult(null);
    setScanStatus('');
    setReceiptPreview(null);
    setScanResult(null);
    setScanError(null);
    try {
      const savedLock = localStorage.getItem('fq_lock_gemini_scan');
      if (savedLock === null) {
        setLockGeminiAi(hasSheetsBridge);
      }
    } catch {
      // ignore storage errors
    }

    if (editing) {
      const hasItems = Array.isArray(editing.items) && editing.items.length > 0;
      const initialTab: QuickEntryTab = hasItems ? 'receipt' : editing.type;
      setActiveTab(initialTab);
      setAmountStr(String(editing.amount));
      setTitle(editing.title || '');
      setPaymentMethod(editing.paymentMethod || '');
      setCategoryId(editing.categoryId);
      setWalletId(editing.walletId);
      setToWalletId(editing.toWalletId || wallets.find((w) => w.id !== editing.walletId)?.id || '');
      setDate(editing.date);
      setTime(editing.time);
      setNote(editing.note);
      setReceiptItems(hasItems ? editing.items!.map((it) => ({ ...it })) : []);
    } else {
      const now = new Date();
      setActiveTab('expense');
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
      setReceiptItems([]);
    }
  }, [open, editing, categories, wallets]);

  const txType: TransactionType =
    activeTab === 'income' ? 'income' : activeTab === 'transfer' ? 'transfer' : 'expense';

  const itemsTotal = useMemo(
    () => receiptItems.reduce((sum, it) => sum + Math.max(0, Math.round(it.price || 0)), 0),
    [receiptItems]
  );

  if (!open) return null;

  const filteredCategories = categories.filter(
    (c) => c.type === (txType === 'income' ? 'income' : 'expense')
  );
  const numericAmount = parseInt(amountStr.replace(/\D/g, ''), 10) || 0;

  const handleSwitchTab = (nextTab: QuickEntryTab) => {
    setActiveTab(nextTab);
    setError('');
    if (nextTab === 'transfer') {
      setCategoryId('transfer');
    } else {
      const targetCatType = nextTab === 'income' ? 'income' : 'expense';
      const currentValid = categories.some(
        (c) => c.id === categoryId && c.type === targetCatType
      );
      if (!currentValid) {
        const firstMatch = categories.find((c) => c.type === targetCatType)?.id || '';
        setCategoryId(firstMatch);
      }
    }
  };

  const syncAmountFromItems = (nextItems: ReceiptLineItem[]) => {
    const sum = nextItems.reduce((acc, it) => acc + Math.max(0, Math.round(it.price || 0)), 0);
    if (sum > 0) {
      setAmountStr(String(sum));
    }
  };

  const handleUpdateItem = (
    id: string,
    patch: Partial<Pick<ReceiptLineItem, 'name' | 'qty' | 'price'>>
  ) => {
    const next = receiptItems.map((it) => (it.id === id ? { ...it, ...patch } : it));
    setReceiptItems(next);
    if ('price' in patch) {
      syncAmountFromItems(next);
    }
  };

  const handleAddItem = () => {
    setReceiptItems((prev) => [
      ...prev,
      { id: generateId('ri'), name: '', qty: 1, price: 0 },
    ]);
  };

  const handleRemoveItem = (id: string) => {
    const next = receiptItems.filter((it) => it.id !== id);
    setReceiptItems(next);
    if (next.length > 0) {
      syncAmountFromItems(next);
    }
  };

  const runReceiptScan = async (file: File) => {
    setIsScanning(true);
    setScanError(null);
    setScanResult(null);
    setApiTestResult(null);
    setError('');

    try {
      const { result, previewUrl } = await scanReceiptHybrid(
        file,
        categories,
        syncConfig,
        (msg) => setScanStatus(msg),
        { lockGeminiAi }
      );
      setReceiptPreview(previewUrl);
      setScanResult(result);

      if (result.items && result.items.length > 0) {
        setReceiptItems(result.items);
      }
      if (result.amount > 0) {
        setAmountStr(String(result.amount));
      } else if (result.items && result.items.length > 0) {
        const sum = result.items.reduce((s, it) => s + it.price, 0);
        if (sum > 0) setAmountStr(String(sum));
      }
      if (result.merchant && !title.trim()) {
        setTitle(`Belanja ${result.merchant}`);
      }
      if (result.paymentMethod && !paymentMethod.trim()) {
        setPaymentMethod(result.paymentMethod);
      }
      if (result.suggestedCategoryId) {
        const matchedCat = categories.find(
          (c) => c.id === result.suggestedCategoryId && c.type === 'expense'
        );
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
      setScanError(err instanceof Error ? err.message : 'Gagal membaca foto struk.');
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
    if (txType === 'transfer') {
      if (!toWalletId || toWalletId === walletId) {
        setError('Pilih dompet tujuan yang berbeda dari dompet asal.');
        return;
      }
    } else if (!categoryId) {
      setError('Pilih kategori catatan.');
      return;
    }

    const cleanItems =
      activeTab === 'receipt'
        ? receiptItems
            .map((it) => ({
              ...it,
              name: it.name.trim(),
              qty: Math.max(1, Math.round(it.qty || 1)),
              price: Math.max(0, Math.round(it.price || 0)),
            }))
            .filter((it) => Boolean(it.name))
        : undefined;

    const autoReceiptNote =
      activeTab === 'receipt' && cleanItems && cleanItems.length > 0 && !note.trim()
        ? cleanItems.map((it) => `${it.qty > 1 ? `${it.qty}x ` : ''}${it.name}`).join(', ')
        : note.trim();

    onSave({
      id: editing?.id,
      type: txType,
      amount: numericAmount,
      title:
        title.trim() ||
        (activeTab === 'receipt' && scanResult?.merchant
          ? `Belanja ${scanResult.merchant}`
          : undefined),
      paymentMethod: paymentMethod.trim() || undefined,
      categoryId: txType === 'transfer' ? 'transfer' : categoryId,
      walletId,
      toWalletId: txType === 'transfer' ? toWalletId : undefined,
      date,
      time,
      note: autoReceiptNote,
      items: cleanItems && cleanItems.length > 0 ? cleanItems : undefined,
    });

    const label =
      activeTab === 'receipt'
        ? 'Catatan Struk Disimpan (1 Transaksi)'
        : txType === 'expense'
          ? 'Catatan Pengeluaran Disimpan'
          : txType === 'income'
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

  const handleTestReceiptApi = async () => {
    setTestingApi(true);
    setApiTestResult(null);
    setScanError(null);
    const res = await testReceiptGeminiConnection(syncConfig);
    setTestingApi(false);
    setApiTestResult({ ok: res.ok, message: res.message });
  };

  const engineLabel =
    scanResult?.engine === 'gemini_ai'
      ? `Gemini AI (${scanResult.modelUsed || 'gemini-3.5-flash-lite'}${
          scanResult.keyMode ? ` · ${scanResult.keyMode}` : ''
        })`
      : 'OCR Offline (Lokal di Perangkat)';

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs sm:p-4 overscroll-none"
      role="dialog"
      aria-modal="true"
      aria-label="Catat Transaksi"
    >
      <div className="relative w-full sm:max-w-lg max-h-[94dvh] flex flex-col rounded-t-3xl sm:rounded-3xl bg-white dark:bg-zinc-900 overflow-hidden shadow-2xl border border-zinc-200 dark:border-zinc-800">
        {/* Header */}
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
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              {activeTab === 'receipt' ? 'Total Belanja Struk (Rp)' : 'Nominal Catatan (Rp)'}
            </p>
            <div className="mt-1">
              <input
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

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto overscroll-contain p-5 space-y-4">
          {/* Segmented Tabs: Pengeluaran | Pemasukan | Pindah Saldo | Scan Struk */}
          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800">
            {([
              { id: 'expense', label: 'Pengeluaran' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'transfer', label: 'Pindah Saldo' },
              { id: 'receipt', label: 'Scan Struk' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleSwitchTab(tab.id)}
                className={`py-2 px-1.5 rounded-lg text-[11px] sm:text-xs font-semibold transition-all whitespace-nowrap ${
                  activeTab === tab.id
                    ? 'bg-white dark:bg-zinc-900 text-blue-600 dark:text-blue-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Dedicated Scan Struk Tab */}
          {activeTab === 'receipt' && (
            <>
              <div className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-zinc-50/80 dark:bg-zinc-800/40 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-blue-600/10 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <ScanLine className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        Foto Struk Belanja
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                        {hasSheetsBridge
                          ? 'Gemini AI + Fallback Otomatis (Google Sheets)'
                          : 'Baca barang, toko, & total belanja'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={testingApi || isScanning}
                    onClick={() => void handleTestReceiptApi()}
                    className="px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-50 text-[11px] font-semibold text-zinc-700 dark:text-zinc-200 flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    {testingApi ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <PlugZap className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    )}
                    {testingApi ? 'Menguji...' : 'Tes API AI'}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => void handleOpenCamera()}
                  className="w-full h-11 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-2"
                >
                  <Camera className="w-4 h-4 shrink-0" />
                  {scanResult ? 'Foto Ulang Struk' : 'Foto Kamera'}
                </button>

                <label className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={lockGeminiAi}
                    onChange={(e) => {
                      const next = e.target.checked;
                      setLockGeminiAi(next);
                      try {
                        localStorage.setItem('fq_lock_gemini_scan', next ? '1' : '0');
                      } catch {
                        // ignore storage errors
                      }
                    }}
                    className="w-3.5 h-3.5 accent-blue-600"
                  />
                  Kunci scan ke Gemini AI (nonaktifkan OCR acak jika AI gagal)
                </label>

                <input
                  ref={cameraInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {apiTestResult && !isScanning && (
                  <div
                    className={`p-2.5 rounded-xl border text-[11px] leading-snug break-words [overflow-wrap:anywhere] ${
                      apiTestResult.ok
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300 font-semibold'
                        : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {apiTestResult.message}
                  </div>
                )}

                {isScanning && (
                  <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200 dark:border-blue-900 text-xs text-blue-700 dark:text-blue-300">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span className="font-medium truncate">
                      {scanStatus || 'Memproses foto struk...'}
                    </span>
                  </div>
                )}

                {scanError && !isScanning && (
                  <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900">
                    <p className="text-xs text-red-700 dark:text-red-300 leading-relaxed break-words [overflow-wrap:anywhere]">
                      {scanError}
                    </p>
                  </div>
                )}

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
                        {scanResult.amount > 0
                          ? ` · ${formatIDR(scanResult.amount)}`
                          : ' · Periksa total di atas'}
                      </p>
                      <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                        {receiptItems.length > 0
                          ? `${receiptItems.length} barang terbaca — edit di bawah jika ada harga kurang pas.`
                          : 'Tambahkan rincian barang di bawah bila perlu.'}
                      </p>
                      {scanResult.engine === 'offline_ocr' && scanResult.aiFallbackReason && (
                        <p className="text-[10px] text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/50 border border-amber-200 dark:border-amber-900 rounded-lg px-2 py-1 mt-1 leading-snug break-words [overflow-wrap:anywhere]">
                          Info AI: {scanResult.aiFallbackReason}
                        </p>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Receipt Scanned Items List (replaces the large Category Icon Grid) */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                      Daftar Barang Belanjaan ({receiptItems.length})
                    </label>
                    <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                      Tetap tersimpan sebagai 1 catatan di laporan dengan rincian barang ini
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddItem}
                    className="px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-950/60 hover:bg-blue-100 text-blue-700 dark:text-blue-300 text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Barang
                  </button>
                </div>

                {receiptItems.length === 0 ? (
                  <div className="p-4 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/30 text-center space-y-1">
                    <p className="text-xs font-medium text-zinc-600 dark:text-zinc-300">
                      Belum ada barang dari struk
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Ketuk <strong>Foto Kamera</strong> di atas untuk scan struk, atau tekan <strong>+ Tambah Barang</strong> secara manual.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {receiptItems.map((item, idx) => (
                      <div
                        key={item.id}
                        className="p-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-bold text-zinc-400 w-5 text-center shrink-0 tabular-nums">
                            {idx + 1}.
                          </span>
                          <input
                            type="text"
                            value={item.name}
                            onChange={(e) => handleUpdateItem(item.id, { name: e.target.value })}
                            placeholder="Nama barang..."
                            className="flex-1 h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-xs font-medium text-zinc-900 dark:text-zinc-100"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(item.id)}
                            aria-label={`Hapus barang ${item.name || idx + 1}`}
                            className="p-1.5 rounded-lg text-zinc-400 hover:text-red-600 shrink-0"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>

                        <div className="flex items-center gap-2 pl-7">
                          <div className="flex items-center gap-1 shrink-0">
                            <span className="text-[11px] text-zinc-500">Qty</span>
                            <input
                              type="number"
                              min={1}
                              value={item.qty}
                              onChange={(e) =>
                                handleUpdateItem(item.id, {
                                  qty: Math.max(1, parseInt(e.target.value, 10) || 1),
                                })
                              }
                              className="w-14 h-9 px-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-xs font-semibold text-center tabular-nums text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                          <div className="flex-1 flex items-center gap-1.5 min-w-0">
                            <span className="text-[11px] text-zinc-500 shrink-0">Rp</span>
                            <RupiahInput
                              value={String(item.price)}
                              onChangeValue={(raw) =>
                                handleUpdateItem(item.id, {
                                  price: parseInt(raw.replace(/\D/g, ''), 10) || 0,
                                })
                              }
                              placeholder="0"
                              className="w-full h-9 px-2.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-xs font-bold text-right tabular-nums text-zinc-900 dark:text-zinc-100"
                            />
                          </div>
                        </div>
                      </div>
                    ))}

                    <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-zinc-100/80 dark:bg-zinc-800/70 text-xs">
                      <span className="text-zinc-600 dark:text-zinc-400">
                        Total rincian barang:
                      </span>
                      <div className="flex items-center gap-2">
                        <strong className="text-zinc-900 dark:text-zinc-100 tabular-nums">
                          {formatIDR(itemsTotal)}
                        </strong>
                        {itemsTotal > 0 && itemsTotal !== numericAmount && (
                          <button
                            type="button"
                            onClick={() => setAmountStr(String(itemsTotal))}
                            className="px-2 py-0.5 rounded-md bg-blue-600 text-white text-[10px] font-semibold"
                          >
                            Pakai
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </>
          )}

          {activeTab === 'transfer' && (
            <p className="text-[11px] text-zinc-500 dark:text-zinc-400 px-1">
              Hanya mencatat perpindahan uang Anda antar dompet pribadi (bukan pengiriman uang sungguhan).
            </p>
          )}

          {/* Quick Nominal Chips (for expense / income / transfer) */}
          {activeTab !== 'receipt' && (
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
          )}

          {/* Category Grid (ONLY on Pengeluaran & Pemasukan tabs) */}
          {(activeTab === 'expense' || activeTab === 'income') && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400">
                Pilih Kategori
              </label>
              {filteredCategories.length === 0 ? (
                <div className="p-3.5 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/40 flex items-center justify-between gap-3">
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    Belum ada kategori {txType === 'income' ? 'pemasukan' : 'pengeluaran'}.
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
          )}

          {/* Transfer Destination Wallet */}
          {activeTab === 'transfer' && (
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

          {/* Compact Category Select in Scan Struk Mode */}
          {activeTab === 'receipt' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  Kategori Pengeluaran
                </label>
                {filteredCategories.length === 0 ? (
                  <p className="text-xs text-zinc-500 py-2">Belum ada kategori</p>
                ) : (
                  <select
                    value={categoryId}
                    onChange={(e) => setCategoryId(e.target.value)}
                    className="w-full h-11 px-3 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm text-zinc-900 dark:text-zinc-100"
                  >
                    {filteredCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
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
          )}

          {/* Wallet & Date/Time (standard for Pengeluaran / Pemasukan / Transfer; date/time only for receipt) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {activeTab !== 'receipt' && (
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  {activeTab === 'transfer' ? 'Dari Catatan Dompet' : 'Dompet / Rekening'}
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
            )}
            <div className={`grid grid-cols-2 gap-2 ${activeTab === 'receipt' ? 'sm:col-span-2' : ''}`}>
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
          {activeTab !== 'transfer' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-zinc-600 dark:text-zinc-400 mb-1">
                  {activeTab === 'receipt' ? 'Toko / Judul (Opsional)' : 'Judul (Opsional)'}
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={activeTab === 'receipt' ? 'Contoh: Indomaret, Alfamart' : 'Contoh: Minum kopi'}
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
              placeholder={
                activeTab === 'receipt'
                  ? 'Catatan tambahan belanja...'
                  : 'Contoh: bersama ridwan, atau keterangan lain...'
              }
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

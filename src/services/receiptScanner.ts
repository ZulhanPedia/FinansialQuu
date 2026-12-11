import { createWorker } from 'tesseract.js';
import { Category, ReceiptLineItem, SyncConfig } from '../types/finance';
import { generateId, toHHMM, toISODate } from '../utils/format';

export interface ReceiptScanOutput {
  engine: 'gemini_ai' | 'offline_ocr';
  modelUsed?: string;
  keyMode?: string;
  aiFallbackReason?: string;
  amount: number;
  transactionType: 'expense' | 'income';
  date: string;
  time: string;
  merchant: string;
  paymentMethod?: string;
  items: ReceiptLineItem[];
  itemsSummary: string;
  suggestedCategoryId: string;
  note: string;
  confidence: number;
  rawText?: string;
}

interface PreparedReceiptImages {
  previewUrl: string;
  aiImageBase64: string;
  ocrCanvas: HTMLCanvasElement;
}

function isNativeCapacitorRuntime(): boolean {
  if (typeof window === 'undefined') return false;
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  if (cap?.isNativePlatform?.()) return true;
  return window.location.protocol === 'capacitor:' || window.location.protocol === 'file:';
}

async function prepareReceiptImages(file: File): Promise<PreparedReceiptImages> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat gambar struk.'));
      el.src = objectUrl;
    });

    const origW = Math.max(1, img.width || 1);
    const origH = Math.max(1, img.height || 1);

    // Preserve vertical resolution on tall grocery receipts (width ~1100-1400px, height up to 3200px)
    const widthScale = Math.min(1.5, Math.max(1100 / origW, 1));
    let ocrW = Math.round(origW * widthScale);
    let ocrH = Math.round(origH * widthScale);
    if (ocrW > 1450) {
      const f = 1450 / ocrW;
      ocrW = 1450;
      ocrH = Math.round(ocrH * f);
    }
    if (ocrH > 3200) {
      const f = 3200 / ocrH;
      ocrH = 3200;
      ocrW = Math.round(ocrW * f);
    }

    // Compressed JPEG for Gemini Vision (preserve readable width even on tall receipts)
    const aiScale = Math.min(1, 1200 / origW, 3600 / origH);
    const aiW = Math.max(1, Math.round(origW * aiScale));
    const aiH = Math.max(1, Math.round(origH * aiScale));

    const aiCanvas = document.createElement('canvas');
    aiCanvas.width = aiW;
    aiCanvas.height = aiH;
    const aiCtx = aiCanvas.getContext('2d');
    if (!aiCtx) throw new Error('Kanvas gambar tidak tersedia.');
    aiCtx.drawImage(img, 0, 0, aiW, aiH);
    const previewUrl = aiCanvas.toDataURL('image/jpeg', 0.82);
    const aiImageBase64 = previewUrl.replace(/^data:image\/jpeg;base64,/, '');

    // Local adaptive luminance thresholding for sharper offline thermal receipt text under uneven lighting
    const ocrCanvas = document.createElement('canvas');
    ocrCanvas.width = Math.max(1, ocrW);
    ocrCanvas.height = Math.max(1, ocrH);
    const ocrCtx = ocrCanvas.getContext('2d');
    if (ocrCtx) {
      ocrCtx.drawImage(img, 0, 0, ocrCanvas.width, ocrCanvas.height);
      const imageData = ocrCtx.getImageData(0, 0, ocrCanvas.width, ocrCanvas.height);
      const data = imageData.data;
      const w = ocrCanvas.width;
      const h = ocrCanvas.height;
      const gridCols = 16;
      const gridRows = 24;
      const cellW = Math.max(1, Math.ceil(w / gridCols));
      const cellH = Math.max(1, Math.ceil(h / gridRows));
      const cellSums = new Float32Array(gridCols * gridRows);
      const cellCounts = new Uint32Array(gridCols * gridRows);

      for (let y = 0; y < h; y++) {
        const gy = Math.min(gridRows - 1, Math.floor(y / cellH));
        for (let x = 0; x < w; x++) {
          const gx = Math.min(gridCols - 1, Math.floor(x / cellW));
          const p = (y * w + x) * 4;
          const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
          const idx = gy * gridCols + gx;
          cellSums[idx] += lum;
          cellCounts[idx] += 1;
        }
      }

      for (let y = 0; y < h; y++) {
        const gy = Math.min(gridRows - 1, Math.floor(y / cellH));
        for (let x = 0; x < w; x++) {
          const gx = Math.min(gridCols - 1, Math.floor(x / cellW));
          const p = (y * w + x) * 4;
          const lum = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
          const idx = gy * gridCols + gx;
          const localMean = cellSums[idx] / Math.max(1, cellCounts[idx]);
          const cutoff = Math.max(80, Math.min(185, localMean * 0.87));
          const enhanced =
            lum < cutoff ? Math.max(0, lum * 0.35) : Math.min(255, lum + (255 - lum) * 0.72);
          data[p] = enhanced;
          data[p + 1] = enhanced;
          data[p + 2] = enhanced;
        }
      }
      ocrCtx.putImageData(imageData, 0, 0);
    }

    return { previewUrl, aiImageBase64, ocrCanvas };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export function parseIndonesianAmountToken(token: string): number {
  let cleaned = token.replace(/[^\d.,]/g, '');
  if (!cleaned) return 0;

  cleaned = cleaned.replace(/([.,]00)$/, '');
  if (/[.,]\d{2}$/.test(cleaned) && !/[.,]\d{3}$/.test(cleaned)) {
    cleaned = cleaned.slice(0, -3);
  }

  // Filter obvious barcodes / invoice IDs (>= 10 digits or unseparated 7+ digits starting with 0/899)
  const rawDigits = cleaned.replace(/\D/g, '');
  if (!rawDigits || rawDigits.length >= 10) return 0;
  if (/^899\d{5,}$/.test(rawDigits)) return 0;

  const val = parseInt(rawDigits, 10);
  if (!Number.isFinite(val) || val < 100 || val > 200_000_000) return 0;
  return val;
}

function extractNumbersFromLine(line: string): number[] {
  const matches =
    line.match(/(?:rp\.?\s*)?\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{2})?|\b\d{4,7}\b/gi) || [];
  const results: number[] = [];
  for (const m of matches) {
    const parsed = parseIndonesianAmountToken(m);
    if (parsed >= 500) results.push(parsed);
  }
  return results;
}

function parseDateFromText(text: string): string {
  const now = new Date();
  const isoMatch = text.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const mm = Number(m);
    const dd = Number(d);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }

  const dmyMatch = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})\b/);
  if (dmyMatch) {
    const [, d, m, rawY] = dmyMatch;
    const dd = Number(d);
    const mm = Number(m);
    const yyyy = rawY.length === 2 ? `20${rawY}` : rawY;
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31 && Number(yyyy) >= 2000 && Number(yyyy) <= 2099) {
      return `${yyyy}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    }
  }

  const months: Record<string, string> = {
    jan: '01',
    feb: '02',
    mar: '03',
    apr: '04',
    mei: '05',
    may: '05',
    jun: '06',
    jul: '07',
    agu: '08',
    ags: '08',
    aug: '08',
    sep: '09',
    okt: '10',
    oct: '10',
    nov: '11',
    des: '12',
    dec: '12',
  };
  const namedMatch = text.match(
    /\b(\d{1,2})\s+(jan|feb|mar|apr|mei|may|jun|jul|agu|ags|aug|sep|okt|oct|nov|des|dec)[a-z]*\s+(20\d{2})\b/i
  );
  if (namedMatch) {
    const [, d, mon, y] = namedMatch;
    const mm = months[mon.toLowerCase()];
    if (mm) {
      return `${y}-${mm}-${String(Number(d)).padStart(2, '0')}`;
    }
  }

  return toISODate(now);
}

function parseTimeFromText(text: string): string {
  const timeMatch = text.match(/\b([01]?\d|2[0-3])[:.]([0-5]\d)(?:[:.][0-5]\d)?\b/);
  if (timeMatch) {
    return `${String(Number(timeMatch[1])).padStart(2, '0')}:${timeMatch[2]}`;
  }
  return toHHMM(new Date());
}

function guessCategoryFromText(text: string, categories: Category[]): string {
  const lower = text.toLowerCase();
  const expenseCats = categories.filter((c) => c.type === 'expense');

  const findCat = (keywords: string[]): string => {
    for (const kw of keywords) {
      const matched = expenseCats.find(
        (c) => c.name.toLowerCase().includes(kw) || c.id.includes(kw)
      );
      if (matched) return matched.id;
    }
    return expenseCats[0]?.id || '';
  };

  if (
    /(pertamina|spbu|shell|vivo|bp|bensin|pertalite|pertamax|solar|parkir|tol|gojek|grab|maxim|kereta|kai|tiket)/.test(
      lower
    )
  ) {
    return findCat(['transport', 'bensin']);
  }
  if (
    /(kopi|coffee|starbucks|kenangan|fore|tuku|janji jiwa|chatime|mixue|cinema|xxi|cgv|karaoke)/.test(
      lower
    )
  ) {
    return findCat(['kopi', 'hiburan']);
  }
  if (
    /(indomaret|alfamart|alfamidi|superindo|hypermart|lottemart|transmart|yogya|minimarket|mart|swalayan|sabun|beras|minyak)/.test(
      lower
    )
  ) {
    return findCat(['belanja', 'harian']);
  }
  if (/(pln|listrik|pdam|air|tagihan|internet|indihome|biznet|myrepublic|wifi|bpjs|pajak)/.test(lower)) {
    return findCat(['tagihan', 'listrik']);
  }
  if (/(pulsa|paket data|telkomsel|indosat|xl|tri|smartfren|axis)/.test(lower)) {
    return findCat(['tagihan', 'pulsa', 'internet']);
  }
  if (/(apotek|kimia farma|k24|guardian|watson|klinik|rumah sakit|rs|dokter|obat|vitamin)/.test(lower)) {
    return findCat(['kesehatan', 'obat']);
  }
  if (
    /(resto|warung|warteg|bakso|soto|mie|ayam|geprek|nasi|kfc|mcd|hokben|solaria|pizza|sate|makan|minum|cafe|kafe)/.test(
      lower
    )
  ) {
    return findCat(['makan', 'minum']);
  }

  return expenseCats[0]?.id || '';
}

function buildItemsSummary(items: ReceiptLineItem[], merchant: string): string {
  const itemText = items
    .filter((it) => it.name.trim())
    .slice(0, 8)
    .map((it) => `${it.qty > 1 ? `${it.qty}x ` : ''}${it.name.trim()}`)
    .join(', ');
  if (merchant && itemText) {
    return `Struk ${merchant}: ${itemText}${items.length > 8 ? ` (+${items.length - 8} item)` : ''}`;
  }
  if (itemText) return itemText;
  return merchant ? `Struk ${merchant}` : 'Hasil scan struk';
}

export function parseIndonesianReceiptText(
  rawText: string,
  categories: Category[]
): Omit<ReceiptScanOutput, 'engine'> {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  let amount = 0;
  let bestScore = -1;
  const parsedItems: ReceiptLineItem[] = [];
  let pendingItemName = '';

  for (const line of lines) {
    const lower = line.toLowerCase();
    const nums = extractNumbersFromLine(line);

    if (
      /(telp|hp|wa|npwp|no\.|struk|nota|inv|kasir|tgl|tanggal|member|poin|point|layanan|konsumen|terima\s*kasih)/.test(
        lower
      ) &&
      !/total|bayar|jumlah/.test(lower)
    ) {
      pendingItemName = '';
      continue;
    }

    if (nums.length === 0) {
      // Potential line 1 of a 2-line minimarket receipt item (e.g. "INDOMIE GORENG 85G")
      const candidateName = line.replace(/[^a-zA-Z0-9\s.,/&()-]/g, '').trim();
      if (
        candidateName.length >= 3 &&
        !/^(pt|cv|jl|jalan|subtotal|t?otal\s*item|total|tunai|tunal|bayar|kemb[a-z\s]*ian|kerbal\s*ian|diskon|hemat|ppn|tax|qris|debit)/i.test(
          candidateName
        ) &&
        !/^\d+$/.test(candidateName)
      ) {
        pendingItemName = candidateName;
      }
      continue;
    }

    const lineMax = nums[nums.length - 1];
    let score = 0;

    if (/grand\s*total|total\s*bayar|total\s*belanja|total\s*tagihan|jumlah\s*bayar|harus\s*dibayar/.test(lower)) {
      score = 100;
    } else if (/\btotal\b/.test(lower) && !/sub\s*total|subtotal|t?otal\s*item|total\s*qty|total\s*hemat|total\s*diskon/.test(lower)) {
      score = 85;
    } else if (/sub\s*total|subtotal/.test(lower)) {
      score = 55;
    } else if (/t?otal\s*item|totai\s*item|jml\s*item|jumlah\s*item|total\s*qty|total\s*barang/.test(lower)) {
      score = 5;
    } else if (/\b(qris|debit|kredit|gopay|ovo|dana|shopeepay)\b/.test(lower)) {
      score = 45;
    } else if (/bayar|dibayar|tunai|tunal|cash/.test(lower)) {
      score = 25;
    } else if (/kemb[a-z\s]*ian|kerbal\s*ian|kembali|change|hemat|diskon|disc|potongan|ppn|dpp|pajak/.test(lower)) {
      score = 5;
    }

    if (score > bestScore || (score === bestScore && score >= 50)) {
      // Prefer LAST matching high-priority TOTAL line (avoid taking subtotal or cash tendered instead)
      bestScore = score;
      amount = lineMax;
      pendingItemName = '';
    } else if (score === 0) {
      // 2-line item detail: e.g. "2 x 3.100   6.200" or "2 PC x 3.100 = 6.200"
      const twoLineQtyMatch = line.match(
        /^\s*(\d+)\s*(?:pc|pcs|bh|btl|kg|gr|pack|box|x)?\s*[xX*@]\s*(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,7}).*?(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{4,7})\s*$/i
      );
      if (twoLineQtyMatch && pendingItemName) {
        const itemQty = Math.max(1, parseInt(twoLineQtyMatch[1], 10) || 1);
        const itemPrice = parseIndonesianAmountToken(twoLineQtyMatch[3]);
        if (itemPrice >= 500) {
          parsedItems.push({
            id: generateId('ri'),
            name: pendingItemName.slice(0, 48),
            qty: itemQty,
            price: itemPrice,
          });
        }
        pendingItemName = '';
        continue;
      }

      // Single-line item with qty & unit price: e.g. "AVIVA AIR1.6L 2 6,500 13.000" or "INDOMIE 2 x 3.100 6.200"
      const multiColMatch = line.match(
        /^(.+?)\s+(\d{1,3})\s*(?:[xX*@]\s*)?(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{3,7})\s+(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{4,7})\s*$/i
      );
      if (multiColMatch) {
        const rawName = multiColMatch[1].replace(/[^a-zA-Z0-9\s.,/&()-]/g, '').trim();
        const itemQty = Math.max(1, parseInt(multiColMatch[2], 10) || 1);
        const itemPrice = parseIndonesianAmountToken(multiColMatch[4]);
        const looksLikeDiscount = /-\s*\d/.test(line) || /\b(disc|diskon|hemat|potongan)\b/i.test(rawName);
        if (
          !looksLikeDiscount &&
          rawName.length >= 3 &&
          !/^(subtotal|t?otal\s*item|total|tunai|tunal|bayar|kemb[a-z\s]*ian|kerbal\s*ian|diskon|hemat|ppn|tax)/i.test(
            rawName
          ) &&
          itemPrice >= 500
        ) {
          parsedItems.push({
            id: generateId('ri'),
            name: rawName.slice(0, 48),
            qty: itemQty,
            price: itemPrice,
          });
          pendingItemName = '';
          continue;
        }
      }

      // Single-line item: e.g. "INDOMIE GORENG 2 x 3.100 6.200" or "KOPI KENANGAN 18.000"
      const priceMatch = line.match(
        /^(.+?)\s+(?:(\d+)\s*[xX*]\s*)?(?:rp\.?\s*)?(\d{1,3}(?:[.,]\d{3})+|\d{4,7})\s*$/i
      );
      if (priceMatch) {
        const rawName = priceMatch[1].replace(/[^a-zA-Z0-9\s.,/&()-]/g, '').trim();
        const itemQty = priceMatch[2] ? Math.max(1, parseInt(priceMatch[2], 10) || 1) : 1;
        const itemPrice = parseIndonesianAmountToken(priceMatch[3]);
        const looksLikeDiscount = /-\s*\d/.test(line) || /\b(disc|diskon|hemat|potongan)\b/i.test(rawName);
        if (
          !looksLikeDiscount &&
          rawName.length >= 3 &&
          !/^\d+(\s*[xX*]\s*\d+)?$/.test(rawName) &&
          !/^(subtotal|t?otal\s*item|total|tunai|tunal|bayar|kemb[a-z\s]*ian|kerbal\s*ian|diskon|hemat|ppn|tax)/i.test(
            rawName
          ) &&
          itemPrice >= 500
        ) {
          parsedItems.push({
            id: generateId('ri'),
            name: rawName.slice(0, 48),
            qty: itemQty,
            price: itemPrice,
          });
        }
      }
      pendingItemName = '';
    } else {
      pendingItemName = '';
    }
  }

  if (amount === 0 && parsedItems.length > 0) {
    amount = parsedItems.reduce((s, it) => s + it.price, 0);
  }

  const knownMerchantMatch = rawText.match(
    /(indomaret|alfamart|alfamidi|superindo|hypermart|pertamina|shell|starbucks|kopi kenangan|fore coffee|janji jiwa|mixue|hokben|solaria|kfc|mcdonald|pizza hut|apotek k24|kimia farma)/i
  );
  let merchant = knownMerchantMatch ? knownMerchantMatch[0].trim() : '';

  if (!merchant) {
    for (const line of lines.slice(0, 5)) {
      const cleaned = line.replace(/[^a-zA-Z0-9\s.&'-]/g, '').trim();
      if (
        cleaned.length >= 3 &&
        !/^(pt|cv|jl|jalan|no|telp|npwp|struk|nota|selamat|terima kasih)/i.test(cleaned) &&
        !/^\d+$/.test(cleaned)
      ) {
        merchant = cleaned.slice(0, 45);
        break;
      }
    }
  }

  const date = parseDateFromText(rawText);
  const time = parseTimeFromText(rawText);
  const suggestedCategoryId = guessCategoryFromText(rawText, categories);
  const itemsSummary = buildItemsSummary(parsedItems, merchant);

  return {
    amount,
    transactionType: 'expense',
    date,
    time,
    merchant,
    items: parsedItems,
    itemsSummary,
    suggestedCategoryId,
    note: itemsSummary,
    confidence: amount > 0 ? 75 : 35,
    rawText,
  };
}

interface RawGeminiReceiptResponse {
  ok?: boolean;
  noKey?: boolean;
  modelUsed?: string;
  keyMode?: string;
  error?: string;
  data?: {
    merchant?: string;
    date?: string;
    time?: string;
    amount?: number;
    paymentMethod?: string;
    suggestedCategoryId?: string;
    items?: { name?: string; qty?: number; price?: number }[];
  };
}

function normalizeGeminiReceipt(
  raw: NonNullable<RawGeminiReceiptResponse['data']>,
  categories: Category[],
  modelUsed?: string,
  keyMode?: string
): ReceiptScanOutput {
  const merchant = (raw.merchant || '').trim();
  const normalizedItems: ReceiptLineItem[] = (Array.isArray(raw.items) ? raw.items : [])
    .map((it) => {
      const name = (it?.name || '').trim();
      const qty = Math.max(1, Math.round(Number(it?.qty) || 1));
      const price = Math.max(0, Math.round(Number(it?.price) || 0));
      return { id: generateId('ri'), name, qty, price };
    })
    .filter((it) => Boolean(it.name));

  const itemsSum = normalizedItems.reduce((s, it) => s + it.price, 0);
  const rawAmt = Math.round(Number(raw.amount) || 0);
  const amount = rawAmt > 0 ? rawAmt : itemsSum;

  const validDate =
    raw.date && /^\d{4}-\d{2}-\d{2}$/.test(raw.date.trim())
      ? raw.date.trim()
      : toISODate(new Date());
  const validTime =
    raw.time && /^([01]\d|2[0-3]):[0-5]\d$/.test(raw.time.trim())
      ? raw.time.trim()
      : toHHMM(new Date());

  const expenseCats = categories.filter((c) => c.type === 'expense');
  const catValid = expenseCats.some((c) => c.id === raw.suggestedCategoryId);
  const suggestedCategoryId = catValid
    ? raw.suggestedCategoryId!
    : guessCategoryFromText(
        `${merchant} ${normalizedItems.map((i) => i.name).join(' ')}`,
        categories
      );

  const itemsSummary = buildItemsSummary(normalizedItems, merchant);

  return {
    engine: 'gemini_ai',
    modelUsed,
    keyMode,
    amount,
    transactionType: 'expense',
    date: validDate,
    time: validTime,
    merchant,
    paymentMethod: (raw.paymentMethod || '').trim() || undefined,
    items: normalizedItems,
    itemsSummary,
    suggestedCategoryId,
    note: itemsSummary,
    confidence: amount > 0 ? 95 : 55,
  };
}

async function tryServerGeminiReceipt(
  aiImageBase64: string,
  categories: Category[]
): Promise<{ ok: true; result: ReceiptScanOutput } | { ok: false; shouldTryBridge: boolean }> {
  if (isNativeCapacitorRuntime()) {
    return { ok: false, shouldTryBridge: true };
  }

  try {
    const res = await fetch('/api/gemini/scan-receipt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: aiImageBase64,
        mimeType: 'image/jpeg',
        categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
      }),
    });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: false, shouldTryBridge: true };
    }
    const payload = (await res.json()) as RawGeminiReceiptResponse;
    if (res.ok && payload.ok && payload.data) {
      return {
        ok: true,
        result: normalizeGeminiReceipt(payload.data, categories, payload.modelUsed, payload.keyMode),
      };
    }
    return { ok: false, shouldTryBridge: true };
  } catch {
    return { ok: false, shouldTryBridge: true };
  }
}

const RECEIPT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-4-hydrogen',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
];

function isTransientGeminiBusyError(msg: string): boolean {
  return /\b(503|500|502|504|429)\b|high demand|unavailable|overloaded|temporarily|try again/i.test(
    msg
  );
}

function waitMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callAppsScriptReceiptOnce(
  aiImageBase64: string,
  categories: Category[],
  syncConfig: SyncConfig,
  models: string[]
): Promise<{ ok: true; result: ReceiptScanOutput } | { ok: false; reason: string; retryable: boolean }> {
  const webAppUrl = syncConfig.webAppUrl.trim();
  try {
    const res = await fetch(webAppUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'gemini_scan_receipt',
        pin: syncConfig.secretPin.trim() || '',
        imageBase64: aiImageBase64,
        mimeType: 'image/jpeg',
        categories: categories.map((c) => ({ id: c.id, name: c.name, type: c.type })),
        models,
      }),
    });
    const text = await res.text();
    let payload: RawGeminiReceiptResponse;
    try {
      payload = JSON.parse(text) as RawGeminiReceiptResponse;
    } catch {
      return {
        ok: false,
        retryable: false,
        reason: 'Respons Apps Script tidak valid (pastikan akses Web App diatur ke "Siapa saja").',
      };
    }

    if (payload.ok && payload.data) {
      return {
        ok: true,
        result: normalizeGeminiReceipt(payload.data, categories, payload.modelUsed, payload.keyMode),
      };
    }

    const rawErr = payload.error || '';
    if (/aksi post tidak dikenal/i.test(rawErr)) {
      return {
        ok: false,
        retryable: false,
        reason:
          'Kode Apps Script di Google Spreadsheet masih versi lama. Salin kode terbaru dari menu Google Sheets lalu buat Deployment Baru.',
      };
    }
    if (payload.noKey) {
      return {
        ok: false,
        retryable: false,
        reason:
          'GEMINI_API_KEY belum terbaca di Properti Skrip Google Apps Script (Project Settings -> Script Properties).',
      };
    }
    return {
      ok: false,
      retryable: isTransientGeminiBusyError(rawErr),
      reason: rawErr || 'Gagal memanggil Gemini AI lewat Google Apps Script.',
    };
  } catch {
    return {
      ok: false,
      retryable: true,
      reason: 'Gagal terhubung ke Google Apps Script (periksa koneksi internet atau URL Web App).',
    };
  }
}

async function tryAppsScriptGeminiReceipt(
  aiImageBase64: string,
  categories: Category[],
  syncConfig?: SyncConfig,
  onProgress?: (statusText: string) => void
): Promise<{ ok: true; result: ReceiptScanOutput } | { ok: false; reason: string }> {
  const webAppUrl = syncConfig?.webAppUrl?.trim() || '';
  if (!webAppUrl || !webAppUrl.startsWith('https://script.google.com/') || !syncConfig) {
    return {
      ok: false,
      reason: 'URL Google Apps Script belum diatur di menu Google Sheets.',
    };
  }

  const firstAttempt = await callAppsScriptReceiptOnce(
    aiImageBase64,
    categories,
    syncConfig,
    RECEIPT_GEMINI_MODELS
  );
  if (firstAttempt.ok) {
    return firstAttempt;
  }

  if (firstAttempt.retryable) {
    onProgress?.('Server Gemini 3.5 sedang padat, beralih ke Gemini 4 Hydrogen...');
    await waitMs(1400);
    const rotatedModels = [
      'gemini-4-hydrogen',
      'gemini-2.5-flash-lite',
      'gemini-2.5-flash',
      'gemini-3.5-flash-lite',
    ];
    const secondAttempt = await callAppsScriptReceiptOnce(
      aiImageBase64,
      categories,
      syncConfig,
      rotatedModels
    );
    if (secondAttempt.ok) {
      return secondAttempt;
    }
    if (/503|high demand/i.test(secondAttempt.reason)) {
      return {
        ok: false,
        reason: `${secondAttempt.reason} Tips: Salin ulang Kode Script (.gs) terbaru di menu Google Sheets lalu Terapkan -> Deployment Baru agar otomatis pindah ke model cadangan saat sibuk.`,
      };
    }
    return { ok: false, reason: secondAttempt.reason };
  }

  return { ok: false, reason: firstAttempt.reason };
}

export async function testReceiptGeminiConnection(syncConfig?: SyncConfig): Promise<{
  ok: boolean;
  modelUsed?: string;
  keyMode?: string;
  message: string;
}> {
  const webAppUrl = syncConfig?.webAppUrl?.trim() || '';
  if (webAppUrl && webAppUrl.startsWith('https://script.google.com/')) {
    const runSinglePing = async (): Promise<{
      ok: boolean;
      modelUsed?: string;
      keyMode?: string;
      message: string;
      retryable?: boolean;
    }> => {
      try {
        const url = `${webAppUrl}?action=test_gemini&pin=${encodeURIComponent(
          syncConfig?.secretPin.trim() || ''
        )}`;
        const res = await fetch(url, { method: 'GET' });
        const text = await res.text();
        let payload: RawGeminiReceiptResponse;
        try {
          payload = JSON.parse(text) as RawGeminiReceiptResponse;
        } catch {
          return {
            ok: false,
            message: 'Respons Apps Script tidak valid. Pastikan Deployment Web App sudah versi terbaru.',
          };
        }

        if (payload.ok) {
          return {
            ok: true,
            modelUsed: payload.modelUsed,
            keyMode: payload.keyMode,
            message: `API Gemini aktif: ${payload.modelUsed || 'gemini-3.5-flash-lite'}${
              payload.keyMode ? ` (${payload.keyMode})` : ''
            }.`,
          };
        }
        if (/aksi get tidak dikenal/i.test(payload.error || '')) {
          return {
            ok: false,
            message: 'Kode Apps Script masih versi lama. Salin kode terbaru di menu Google Sheets & Deploy ulang.',
          };
        }
        if (payload.noKey) {
          return {
            ok: false,
            message: 'GEMINI_API_KEY belum diisi di Script Properties Apps Script Anda.',
          };
        }
        const errMsg = payload.error || 'Gagal menguji API Gemini lewat Google Sheets.';
        return {
          ok: false,
          retryable: isTransientGeminiBusyError(errMsg),
          message: errMsg,
        };
      } catch {
        return {
          ok: false,
          retryable: true,
          message: 'Gagal terhubung ke Google Apps Script. Periksa internet atau URL Web App.',
        };
      }
    };

    const first = await runSinglePing();
    if (first.ok || !first.retryable) return first;
    await waitMs(1200);
    return runSinglePing();
  }

  if (!isNativeCapacitorRuntime()) {
    try {
      const res = await fetch('/api/gemini/test', { method: 'POST' });
      const payload = (await res.json()) as {
        ok?: boolean;
        modelUsed?: string;
        error?: string;
      };
      if (res.ok && payload.ok) {
        return {
          ok: true,
          modelUsed: payload.modelUsed,
          message: `API Gemini server aktif (${payload.modelUsed || 'gemini-3.5-flash-lite'}).`,
        };
      }
      return {
        ok: false,
        message: payload.error || 'API Gemini server belum aktif.',
      };
    } catch {
      return {
        ok: false,
        message: 'Hubungkan Google Sheets dengan GEMINI_API_KEY untuk menguji API.',
      };
    }
  }

  return {
    ok: false,
    message: 'Hubungkan Google Sheets terlebih dahulu di menu Google Sheets.',
  };
}

export async function scanReceiptOffline(
  file: File,
  categories: Category[],
  onProgress?: (statusText: string) => void,
  prepared?: PreparedReceiptImages,
  aiFallbackReason?: string
): Promise<{ result: ReceiptScanOutput; previewUrl: string }> {
  const images = prepared || (await prepareReceiptImages(file));

  onProgress?.('Membaca struk secara offline di perangkat...');
  let worker: Awaited<ReturnType<typeof createWorker>> | null = null;
  try {
    try {
      worker = await createWorker('ind+eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            onProgress?.(`Membaca teks struk (${Math.round((m.progress || 0) * 100)}%)...`);
          }
        },
      });
    } catch {
      worker = await createWorker('eng', 1, {
        logger: (m) => {
          if (m.status === 'recognizing text') {
            onProgress?.(`Membaca teks struk (${Math.round((m.progress || 0) * 100)}%)...`);
          }
        },
      });
    }

    const { data } = await worker.recognize(images.ocrCanvas);
    const parsed = parseIndonesianReceiptText(data.text || '', categories);

    return {
      previewUrl: images.previewUrl,
      result: {
        engine: 'offline_ocr',
        aiFallbackReason,
        ...parsed,
      },
    };
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}

export async function scanReceiptHybrid(
  file: File,
  categories: Category[],
  syncConfig?: SyncConfig,
  onProgress?: (statusText: string) => void,
  options?: { lockGeminiAi?: boolean }
): Promise<{ result: ReceiptScanOutput; previewUrl: string }> {
  onProgress?.('Menyiapkan foto struk...');
  const prepared = await prepareReceiptImages(file);

  let aiFallbackReason: string | undefined;
  const isOnline = typeof navigator === 'undefined' || navigator.onLine;
  const hasAppsScriptUrl = Boolean(
    syncConfig?.webAppUrl?.trim().startsWith('https://script.google.com/')
  );

  if (!isOnline) {
    aiFallbackReason = 'Perangkat sedang offline — menggunakan OCR lokal.';
  } else if (hasAppsScriptUrl) {
    onProgress?.('Menganalisa struk dengan Gemini AI (Google Sheets)...');
    const bridgeAttempt = await tryAppsScriptGeminiReceipt(
      prepared.aiImageBase64,
      categories,
      syncConfig,
      onProgress
    );
    if (bridgeAttempt.ok) {
      return { previewUrl: prepared.previewUrl, result: bridgeAttempt.result };
    }
    aiFallbackReason = bridgeAttempt.reason;
  } else {
    onProgress?.('Menganalisa daftar barang & total struk dengan Gemini AI...');
    const serverAttempt = await tryServerGeminiReceipt(prepared.aiImageBase64, categories);
    if (serverAttempt.ok) {
      return { previewUrl: prepared.previewUrl, result: serverAttempt.result };
    }
    aiFallbackReason =
      'Google Sheets belum terhubung. Atur URL Apps Script & GEMINI_API_KEY untuk pakai Gemini AI.';
  }

  if (options?.lockGeminiAi) {
    throw new Error(aiFallbackReason || 'Gagal memanggil Gemini AI untuk membaca struk.');
  }

  return scanReceiptOffline(file, categories, onProgress, prepared, aiFallbackReason);
}

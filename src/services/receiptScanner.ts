import { createWorker } from 'tesseract.js';
import { Category } from '../types/finance';
import { toHHMM, toISODate } from '../utils/format';

export interface ReceiptScanOutput {
  engine: 'offline_ocr';
  amount: number;
  transactionType: 'expense' | 'income';
  date: string;
  time: string;
  merchant: string;
  itemsSummary: string;
  suggestedCategoryId: string;
  note: string;
  confidence: number;
  rawText?: string;
}

async function prepareReceiptImages(file: File): Promise<{
  previewUrl: string;
  ocrCanvas: HTMLCanvasElement;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal memuat gambar struk.'));
      el.src = objectUrl;
    });

    const maxDim = 1500;
    const scale = Math.min(1.5, maxDim / Math.max(img.width || 1, img.height || 1));
    const targetW = Math.max(1, Math.round(img.width * scale));
    const targetH = Math.max(1, Math.round(img.height * scale));

    const colorCanvas = document.createElement('canvas');
    colorCanvas.width = targetW;
    colorCanvas.height = targetH;
    const colorCtx = colorCanvas.getContext('2d');
    if (!colorCtx) throw new Error('Kanvas gambar tidak tersedia.');
    colorCtx.drawImage(img, 0, 0, targetW, targetH);
    const previewUrl = colorCanvas.toDataURL('image/jpeg', 0.85);

    // High-contrast luminance thresholding for sharper thermal receipt text
    const ocrCanvas = document.createElement('canvas');
    ocrCanvas.width = targetW;
    ocrCanvas.height = targetH;
    const ocrCtx = ocrCanvas.getContext('2d');
    if (ocrCtx) {
      ocrCtx.drawImage(img, 0, 0, targetW, targetH);
      const imageData = ocrCtx.getImageData(0, 0, targetW, targetH);
      const data = imageData.data;

      // Compute average luminance for adaptive contrast midpoint
      let sumLum = 0;
      const totalPixels = targetW * targetH;
      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        sumLum += lum;
      }
      const avgLum = sumLum / Math.max(totalPixels, 1);
      const cutoff = Math.max(95, Math.min(175, avgLum * 0.86));

      for (let i = 0; i < data.length; i += 4) {
        const lum = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
        // Soft S-curve enhancement instead of harsh pure binary to keep thin strokes readable
        const enhanced = lum < cutoff ? Math.max(0, lum * 0.45) : Math.min(255, lum + (255 - lum) * 0.65);
        data[i] = enhanced;
        data[i + 1] = enhanced;
        data[i + 2] = enhanced;
      }
      ocrCtx.putImageData(imageData, 0, 0);
    }

    return { previewUrl, ocrCanvas };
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

  const digits = cleaned.replace(/\D/g, '');
  const val = parseInt(digits, 10);
  if (!Number.isFinite(val) || val < 500 || val > 500_000_000) return 0;
  return val;
}

function extractNumbersFromLine(line: string): number[] {
  const matches = line.match(/(?:rp\.?\s*)?\d{1,3}(?:[.,\s]\d{3})+(?:[.,]\d{2})?|\d{4,9}/gi) || [];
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
    jan: '01', feb: '02', mar: '03', apr: '04', mei: '05', may: '05',
    jun: '06', jul: '07', agu: '08', ags: '08', aug: '08', sep: '09',
    okt: '10', oct: '10', nov: '11', des: '12', dec: '12',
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
      const matched = expenseCats.find((c) => c.name.toLowerCase().includes(kw) || c.id.includes(kw));
      if (matched) return matched.id;
    }
    return expenseCats[0]?.id || '';
  };

  if (/(pertamina|spbu|shell|vivo|bp|bensin|pertalite|pertamax|solar|parkir|tol|gojek|grab|maxim|kereta|kai|tiket)/.test(lower)) {
    return findCat(['transport', 'bensin']);
  }
  if (/(kopi|coffee|starbucks|kenangan|fore|tuku|janji jiwa|chatime|mixue|cinema|xxi|cgv|karaoke)/.test(lower)) {
    return findCat(['hiburan', 'kopi']);
  }
  if (/(indomaret|alfamart|alfamidi|superindo|hypermart|lottemart|transmart|yogya|minimarket|mart|swalayan|sabun|beras|minyak)/.test(lower)) {
    return findCat(['belanja', 'harian']);
  }
  if (/(pln|listrik|pdam|air|tagihan|internet|indihome|biznet|myrepublic|wifi|bpjs|pajak)/.test(lower)) {
    return findCat(['tagihan', 'listrik']);
  }
  if (/(pulsa|paket data|telkomsel|indosat|xl|tri|smartfren|axis)/.test(lower)) {
    return findCat(['pulsa', 'internet']);
  }
  if (/(apotek|kimia farma|k24|guardian|watson|klinik|rumah sakit|rs|dokter|obat|vitamin)/.test(lower)) {
    return findCat(['kesehatan', 'obat']);
  }
  if (/(resto|warung|warteg|bakso|soto|mie|ayam|geprek|nasi|kfc|mcd|hokben|solaria|pizza|sate|makan|minum|cafe|kafe)/.test(lower)) {
    return findCat(['makan', 'minum']);
  }

  return expenseCats[0]?.id || '';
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

  for (const line of lines) {
    const lower = line.toLowerCase();
    const nums = extractNumbersFromLine(line);
    if (nums.length === 0) continue;

    if (/(telp|hp|wa|npwp|no\.|struk|nota|inv|kasir|tgl|tanggal|item|qty)/.test(lower) && !/total|bayar|jumlah/.test(lower)) {
      continue;
    }

    const lineMax = Math.max(...nums);
    let score = 1;

    if (/grand\s*total|total\s*bayar|total\s*belanja|total\s*tagihan|jumlah\s*bayar|harus\s*dibayar/.test(lower)) {
      score = 100;
    } else if (/\btotal\b/.test(lower) && !/sub\s*total|subtotal/.test(lower)) {
      score = 80;
    } else if (/qris|debit|kredit|gopay|ovo|dana|shopeepay|bca|mandiri|bri|bni/.test(lower)) {
      score = 65;
    } else if (/sub\s*total|subtotal/.test(lower)) {
      score = 50;
    } else if (/bayar|tunai|cash/.test(lower)) {
      score = 35;
    } else if (/kembali|change|hemat|diskon|ppn|pajak/.test(lower)) {
      score = 5;
    }

    if (score > bestScore || (score === bestScore && lineMax > amount)) {
      bestScore = score;
      amount = lineMax;
    }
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

  const note = merchant
    ? `Struk ${merchant}`
    : 'Hasil scan struk (OCR Offline)';

  return {
    amount,
    transactionType: 'expense',
    date,
    time,
    merchant,
    itemsSummary: '',
    suggestedCategoryId,
    note,
    confidence: amount > 0 ? 75 : 35,
    rawText,
  };
}

export async function scanReceiptOffline(
  file: File,
  categories: Category[],
  onProgress?: (statusText: string) => void
): Promise<{ result: ReceiptScanOutput; previewUrl: string }> {
  onProgress?.('Mengoptimalkan kontras struk...');
  const { previewUrl, ocrCanvas } = await prepareReceiptImages(file);

  onProgress?.('Memuat mesin OCR lokal di perangkat...');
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

    const { data } = await worker.recognize(ocrCanvas);
    const parsed = parseIndonesianReceiptText(data.text || '', categories);

    return {
      previewUrl,
      result: {
        engine: 'offline_ocr',
        ...parsed,
      },
    };
  } finally {
    if (worker) {
      await worker.terminate().catch(() => {});
    }
  }
}

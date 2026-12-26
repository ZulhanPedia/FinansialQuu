import { Category, CategoryIconName, TransactionType, Wallet } from '../types/finance';

export type QuickCommandKind =
  | 'transaction'
  | 'initial_balance'
  | 'debt'
  | 'debt_payment'
  | 'savings'
  | 'wishlist'
  | 'recurring'
  | 'budget';

export interface ParsedQuickCommand {
  kind: QuickCommandKind;
  valid: boolean;
  type: TransactionType;
  amount: number;
  title: string;
  note: string;
  paymentMethod: string;
  matchedWalletId: string;
  suggestedWallet?: {
    name: string;
    type: Wallet['type'];
    color: string;
  };
  toWalletId?: string;
  suggestedToWallet?: {
    name: string;
    type: Wallet['type'];
    color: string;
  };
  matchedCategoryId: string;
  suggestedCategory: {
    name: string;
    icon: CategoryIconName;
    color: string;
  };
  // Multi-menu fields
  debtKind?: 'debt' | 'receivable';
  personName?: string;
  updateWallet?: boolean;
  entryDate?: string; // YYYY-MM-DD (optional override, defaults to today)
  goalName?: string;
  savingsAction?: 'deposit' | 'withdraw';
  recurringType?: 'expense' | 'income';
  dueDay?: number;
  frequency?: 'monthly' | 'weekly' | 'yearly';
  wishlistPriority?: 'high' | 'medium' | 'low';
}

interface PaymentRule {
  pattern: RegExp;
  label: string;
  walletHints: string[];
  walletType?: Wallet['type'];
  color?: string;
  specificBrand?: boolean;
}

const PAYMENT_RULES: PaymentRule[] = [
  {
    pattern: /\b(?:qris|qr\s*code|qr)\b/i,
    label: 'QRIS',
    walletHints: ['qris', 'qr', 'gopay', 'ovo', 'dana', 'shopeepay', 'seabank', 'jago'],
    walletType: 'ewallet',
  },
  {
    pattern: /\b(?:uang\s+cash|uang\s+tunai|cash|tunai)\b/i,
    label: 'Tunai',
    walletHints: ['tunai', 'cash', 'dompet'],
    walletType: 'cash',
  },
  {
    pattern: /\b(?:gopay|go-pay)\b/i,
    label: 'GoPay',
    walletHints: ['gopay'],
    walletType: 'ewallet',
    color: '#06B6D4',
    specificBrand: true,
  },
  {
    pattern: /\b(?:seabank|sea\s*bank)\b/i,
    label: 'SeaBank',
    walletHints: ['seabank'],
    walletType: 'ewallet',
    color: '#F59E0B',
    specificBrand: true,
  },
  {
    pattern: /\b(?:blu(?:\s*bca)?|blubca)\b/i,
    label: 'Blu',
    walletHints: ['blu', 'blubca'],
    walletType: 'ewallet',
    color: '#06B6D4',
    specificBrand: true,
  },
  {
    pattern: /\bdana\b/i,
    label: 'DANA',
    walletHints: ['dana'],
    walletType: 'ewallet',
    color: '#06B6D4',
    specificBrand: true,
  },
  {
    pattern: /\b(?:shopeepay|shopee\s*pay|spay)\b/i,
    label: 'ShopeePay',
    walletHints: ['shopeepay', 'spay'],
    walletType: 'ewallet',
    color: '#F59E0B',
    specificBrand: true,
  },
  {
    pattern: /\bovo\b/i,
    label: 'OVO',
    walletHints: ['ovo'],
    walletType: 'ewallet',
    color: '#8B5CF6',
    specificBrand: true,
  },
  {
    pattern: /\b(?:linkaja|link\s*aja)\b/i,
    label: 'LinkAja',
    walletHints: ['linkaja'],
    walletType: 'ewallet',
    color: '#EF4444',
    specificBrand: true,
  },
  {
    pattern: /\b(?:bank\s*jago|jago)\b/i,
    label: 'Jago',
    walletHints: ['jago'],
    walletType: 'ewallet',
    color: '#F59E0B',
    specificBrand: true,
  },
  {
    pattern: /\b(?:allo\s*bank|allo)\b/i,
    label: 'Allo Bank',
    walletHints: ['allo'],
    walletType: 'ewallet',
    color: '#8B5CF6',
    specificBrand: true,
  },
  {
    pattern: /\b(?:bank\s*neo|neobank|bnc)\b/i,
    label: 'Bank Neo',
    walletHints: ['neo', 'bnc'],
    walletType: 'ewallet',
    color: '#F59E0B',
    specificBrand: true,
  },
  {
    pattern: /\bsuperbank\b/i,
    label: 'Superbank',
    walletHints: ['superbank'],
    walletType: 'ewallet',
    color: '#16A34A',
    specificBrand: true,
  },
  {
    pattern: /\bjenius\b/i,
    label: 'Jenius',
    walletHints: ['jenius'],
    walletType: 'ewallet',
    color: '#06B6D4',
    specificBrand: true,
  },
  {
    pattern: /\b(?:isaku|i\.saku)\b/i,
    label: 'i.saku',
    walletHints: ['isaku', 'i.saku'],
    walletType: 'ewallet',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\bsakuku\b/i,
    label: 'Sakuku',
    walletHints: ['sakuku'],
    walletType: 'ewallet',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\bdoku\b/i,
    label: 'DOKU',
    walletHints: ['doku'],
    walletType: 'ewallet',
    color: '#EF4444',
    specificBrand: true,
  },
  {
    pattern: /\bastrapay\b/i,
    label: 'AstraPay',
    walletHints: ['astrapay'],
    walletType: 'ewallet',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\bflip\b/i,
    label: 'Flip',
    walletHints: ['flip'],
    walletType: 'ewallet',
    color: '#F59E0B',
    specificBrand: true,
  },
  {
    pattern: /\b(?:kartu\s+kredit|kredit|cc)\b/i,
    label: 'Kartu Kredit',
    walletHints: ['kredit', 'kartu', 'bca', 'mandiri', 'bni', 'bri'],
    walletType: 'bank',
    color: '#64748B',
  },
  {
    pattern: /\b(?:kartu\s+debit|debit|atm)\b/i,
    label: 'Debit',
    walletHints: ['debit', 'bank', 'bca', 'mandiri', 'bni', 'bri', 'btn'],
    walletType: 'bank',
    color: '#2563EB',
  },
  {
    pattern: /\b(?:bri|brimo)\b/i,
    label: 'BRI',
    walletHints: ['bri', 'brimo'],
    walletType: 'bank',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\b(?:bni|wondr)\b/i,
    label: 'BNI',
    walletHints: ['bni', 'wondr'],
    walletType: 'bank',
    color: '#F59E0B',
    specificBrand: true,
  },
  {
    pattern: /\b(?:btn|bale)\b/i,
    label: 'BTN',
    walletHints: ['btn', 'bale'],
    walletType: 'bank',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\blivin'?\b/i,
    label: "Livin' Mandiri",
    walletHints: ['livin', 'mandiri'],
    walletType: 'bank',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\bmandiri\b/i,
    label: 'Mandiri',
    walletHints: ['mandiri', 'livin'],
    walletType: 'bank',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\b(?:bca|mybca)\b/i,
    label: 'BCA',
    walletHints: ['bca', 'mybca'],
    walletType: 'bank',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\b(?:bsi|byond)\b/i,
    label: 'BSI',
    walletHints: ['bsi', 'byond'],
    walletType: 'bank',
    color: '#16A34A',
    specificBrand: true,
  },
  {
    pattern: /\b(?:cimb|niaga|octo)\b/i,
    label: 'CIMB Niaga',
    walletHints: ['cimb', 'niaga', 'octo'],
    walletType: 'bank',
    color: '#EF4444',
    specificBrand: true,
  },
  {
    pattern: /\bpermata(?:\s*bank)?\b/i,
    label: 'Permata',
    walletHints: ['permata'],
    walletType: 'bank',
    color: '#16A34A',
    specificBrand: true,
  },
  {
    pattern: /\bdanamon\b/i,
    label: 'Danamon',
    walletHints: ['danamon'],
    walletType: 'bank',
    color: '#F59E0B',
    specificBrand: true,
  },
  {
    pattern: /\bocbc\b/i,
    label: 'OCBC',
    walletHints: ['ocbc'],
    walletType: 'bank',
    color: '#EF4444',
    specificBrand: true,
  },
  {
    pattern: /\bmaybank\b/i,
    label: 'Maybank',
    walletHints: ['maybank'],
    walletType: 'bank',
    color: '#F59E0B',
    specificBrand: true,
  },
  {
    pattern: /\b(?:bank\s+mega|mega)\b/i,
    label: 'Bank Mega',
    walletHints: ['mega'],
    walletType: 'bank',
    color: '#F59E0B',
    specificBrand: true,
  },
  {
    pattern: /\bpanin\b/i,
    label: 'Panin',
    walletHints: ['panin'],
    walletType: 'bank',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\bbjb\b/i,
    label: 'BJB',
    walletHints: ['bjb'],
    walletType: 'bank',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\b(?:bank\s+dki|jakone)\b/i,
    label: 'Bank DKI',
    walletHints: ['dki', 'jakone'],
    walletType: 'bank',
    color: '#EF4444',
    specificBrand: true,
  },
  {
    pattern: /\b(?:bank\s+jatim|jatim)\b/i,
    label: 'Bank Jatim',
    walletHints: ['jatim'],
    walletType: 'bank',
    color: '#EF4444',
    specificBrand: true,
  },
  {
    pattern: /\b(?:bank\s+jateng|jateng)\b/i,
    label: 'Bank Jateng',
    walletHints: ['jateng'],
    walletType: 'bank',
    color: '#2563EB',
    specificBrand: true,
  },
  {
    pattern: /\b(?:transfer|tf|rekening|bank)\b/i,
    label: 'Transfer',
    walletHints: ['bank', 'bri', 'bni', 'btn', 'livin', 'mandiri', 'bca', 'bsi'],
    walletType: 'bank',
    color: '#2563EB',
  },
];

export function inferWalletMeta(
  rawName: string,
  fallbackType?: Wallet['type']
): { name: string; type: Wallet['type']; color: string } {
  const clean = cleanSpaces(rawName);
  const matchedRule = PAYMENT_RULES.find((r) => r.specificBrand && r.pattern.test(clean));
  if (matchedRule) {
    return {
      name: clean || matchedRule.label,
      type: matchedRule.walletType || 'ewallet',
      color: matchedRule.color || '#2563EB',
    };
  }
  if (/\b(?:tunai|cash)\b/i.test(clean)) {
    return { name: clean || 'Tunai', type: 'cash', color: '#16A34A' };
  }
  if (/\b(?:tabungan|savings|celengan|deposito)\b/i.test(clean)) {
    return { name: clean || 'Tabungan', type: 'savings', color: '#8B5CF6' };
  }
  if (/\b(?:invest|saham|reksadana|obligasi|emas|bibit|ajaib)\b/i.test(clean)) {
    return { name: clean || 'Investasi', type: 'investment', color: '#10B981' };
  }
  if (/\b(?:bank|rekening|rek|atm|kredit|debit)\b/i.test(clean)) {
    return { name: clean || 'Rekening Bank', type: 'bank', color: '#2563EB' };
  }
  return {
    name: clean || 'Dompet Digital',
    type: fallbackType || 'ewallet',
    color: '#06B6D4',
  };
}

const INCOME_KEYWORDS_RE =
  /\b(gaji|gajian|terima|diterima|dapat|dapet|dibayar|bonus|thr|pemasukan|masuk|jual|terjual|penjualan|refund|cashback|komisi|untung|laba|profit|kiriman|dikirim|uang\s+saku|dividen|bunga|hibah|hadiah|honor|fee|upah)\b/i;

const EXPENSE_KEYWORDS_RE =
  /\b(beli|bayar|makan|minum|ngopi|kopi|jajan|bensin|parkir|tol|ongkir|belanja|topup|top\s*up|tagihan|listrik|pulsa|kuota|nonton|obat|laundry|sewa|kos|cicil|cicilan|servis|cuci)\b/i;

function capitalizeFirst(str: string): string {
  const trimmed = str.trim();
  if (!trimmed) return '';
  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
}

function cleanSpaces(str: string): string {
  return str.replace(/\s+/g, ' ').replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, '').trim();
}

function parseAmountToken(rawNum: string, unit?: string): number {
  let numStr = rawNum.trim();
  const unitLower = (unit || '').toLowerCase();

  if (unitLower) {
    // Allow decimal separators like 1.5jt or 2,5rb
    if (/^\d{1,3}([.,]\d{1,2})$/.test(numStr)) {
      numStr = numStr.replace(',', '.');
    } else {
      numStr = numStr.replace(/[.,]/g, '');
    }
    const base = parseFloat(numStr);
    if (!Number.isFinite(base) || base <= 0) return 0;
    if (unitLower === 'k' || unitLower === 'rb' || unitLower === 'ribu') {
      return Math.round(base * 1_000);
    }
    if (unitLower === 'jt' || unitLower === 'juta' || unitLower === 'm') {
      return Math.round(base * 1_000_000);
    }
  }

  // Plain numbers: handle 5.000, 10,000, 5000
  const stripped = numStr.replace(/[.,]/g, '');
  const parsed = parseInt(stripped, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 0;
  return parsed;
}

function detectPaymentMethod(
  input: string,
  wallets: Wallet[]
): {
  paymentMethod: string;
  matchedWalletId: string;
  suggestedWallet?: { name: string; type: Wallet['type']; color: string };
  cleanedText: string;
} {
  let working = ` ${input} `;
  let detectedLabel = '';
  let matchedRule: PaymentRule | null = null;

  // 1. Prioritize explicit prepositions: "pakai/pake/via/lewat/dengan/menggunakan/metode <method>"
  const explicitRegex =
    /\b(?:bayar\s+)?(?:pakai|pake|via|lewat|menggunakan|dengan|metode)\s+([a-z0-9&-]+(?:\s+[a-z0-9&-]+)?)/gi;
  let explicitMatch: RegExpExecArray | null;
  while ((explicitMatch = explicitRegex.exec(working)) !== null) {
    const candidatePhrase = explicitMatch[1];
    for (const rule of PAYMENT_RULES) {
      if (rule.pattern.test(candidatePhrase)) {
        const innerMatch = candidatePhrase.match(rule.pattern);
        const matchedWordsCount = innerMatch ? innerMatch[0].trim().split(/\s+/).length : 1;
        const fullPrefix = explicitMatch[0];
        const prepMatch = fullPrefix.match(
          /^(?:bayar\s+)?(?:pakai|pake|via|lewat|menggunakan|dengan|metode)\s+/i
        );
        const prepLen = prepMatch ? prepMatch[0].length : 0;
        const afterPrepTokens = fullPrefix.slice(prepLen).trim().split(/\s+/);
        const consumedMethod = afterPrepTokens.slice(0, matchedWordsCount).join(' ');
        const toRemove = `${prepMatch ? prepMatch[0] : ''}${consumedMethod}`;

        detectedLabel = rule.label;
        matchedRule = rule;
        working = working.replace(toRemove, ' ');
        break;
      }
    }
    if (matchedRule) break;

    // Also match custom wallet names directly after "pakai/via/..."
    if (!matchedRule) {
      const lowerCand = candidatePhrase.toLowerCase();
      const matchedWallet = wallets.find((w) => {
        const wLower = w.name.toLowerCase();
        return (
          lowerCand.startsWith(wLower) ||
          wLower.split(/\s+/).some((part) => part.length >= 3 && lowerCand.startsWith(part))
        );
      });
      if (matchedWallet) {
        const prepMatch = explicitMatch[0].match(
          /^(?:bayar\s+)?(?:pakai|pake|via|lewat|menggunakan|dengan|metode)\s+/i
        );
        const walletFirstWord = candidatePhrase.split(/\s+/)[0];
        const toRemove = `${prepMatch ? prepMatch[0] : ''}${
          lowerCand.startsWith(matchedWallet.name.toLowerCase())
            ? matchedWallet.name
            : walletFirstWord
        }`;
        detectedLabel = matchedWallet.name;
        working = working.replace(new RegExp(toRemove.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' ');
        return {
          paymentMethod: detectedLabel,
          matchedWalletId: matchedWallet.id,
          cleanedText: cleanSpaces(working),
        };
      }
    }
  }

  // 2. Fallback: standalone clear payment keywords at end OR specific brand anywhere (e.g. "topup saldo gopay 50rb")
  if (!matchedRule) {
    for (const rule of PAYMENT_RULES) {
      const isAmbiguousWord =
        rule.label === 'DANA' &&
        (/\bdana\s+(darurat|pensiun|simpanan|tabungan|sekolah|usaha)\b/i.test(working) ||
          /\b(?:memindahkan|pindahkan|pindah|transfer|tf|kirim|tarik|ambil|setor|geser|mutasi)\s+dana\b/i.test(
            working
          ));
      const isTransferAction =
        rule.label === 'Transfer' && /^\s*(?:transfer|tf)\b/i.test(working);
      if (isAmbiguousWord || isTransferAction) continue;

      const trailingOrClearRe = new RegExp(
        `(?:\\b(?:pakai|pake|via|lewat|secara)\\s+)?(${rule.pattern.source})\\s*$`,
        'i'
      );
      if (trailingOrClearRe.test(working.trim())) {
        detectedLabel = rule.label;
        matchedRule = rule;
        working = working.replace(
          new RegExp(`\\b(?:pakai|pake|via|lewat|secara)?\\s*${rule.pattern.source}\\b`, 'i'),
          ' '
        );
        break;
      }

      if (rule.specificBrand && rule.pattern.test(working)) {
        detectedLabel = rule.label;
        matchedRule = rule;
        // Keep brand in title if it's part of topup/isi saldo; only strip preposition if any
        break;
      }
    }
  }

  // 3. Resolve matching wallet ID from existing wallets
  let matchedWalletId = wallets[0]?.id || '';
  let suggestedWallet: { name: string; type: Wallet['type']; color: string } | undefined;

  if (matchedRule) {
    const byName = wallets.find((w) => {
      const wName = w.name.toLowerCase();
      return matchedRule!.walletHints.some((hint) => wName.includes(hint));
    });
    if (byName) {
      matchedWalletId = byName.id;
    } else if (matchedRule.specificBrand) {
      // Specific brand (e.g. GoPay, SeaBank, BRI) not yet registered -> auto-create instead of deducting QRIS/Tunai
      matchedWalletId = '';
      suggestedWallet = {
        name: matchedRule.label,
        type: matchedRule.walletType || 'ewallet',
        color: matchedRule.color || '#2563EB',
      };
    } else if (matchedRule.walletType) {
      const byType = wallets.find((w) => w.type === matchedRule!.walletType);
      if (byType) {
        matchedWalletId = byType.id;
      }
    }
  }

  return {
    paymentMethod: detectedLabel,
    matchedWalletId,
    suggestedWallet,
    cleanedText: cleanSpaces(working),
  };
}

function suggestCategory(
  fullText: string,
  txType: 'expense' | 'income',
  categories: Category[]
): {
  matchedCategoryId: string;
  suggestedCategory: { name: string; icon: CategoryIconName; color: string };
} {
  const lower = fullText.toLowerCase();
  const sameTypeCats = categories.filter((c) => c.type === txType);
  const fallbackIncome =
    sameTypeCats.find((c) => c.id === 'cat_pemasukan_lain' || c.name.toLowerCase().includes('lain')) ||
    sameTypeCats[0];
  const fallbackExpense =
    sameTypeCats.find((c) => c.id === 'cat_lainnya' || c.name.toLowerCase().includes('lain')) ||
    sameTypeCats[0];

  if (txType === 'income') {
    const incomeSpecs: { re: RegExp; hints: string[]; name: string; icon: CategoryIconName; color: string }[] = [
      {
        re: /\b(gaji|gajian|upah|honor)\b/i,
        hints: ['gaji', 'salary'],
        name: 'Gaji',
        icon: 'briefcase',
        color: '#16A34A',
      },
      {
        re: /\b(bonus|thr|komisi|hadiah|insentif)\b/i,
        hints: ['bonus', 'hadiah', 'thr'],
        name: 'Bonus & Hadiah',
        icon: 'gift',
        color: '#0EA5E9',
      },
      {
        re: /\b(jual|terjual|penjualan|dagang|usaha|laba|untung|profit)\b/i,
        hints: ['usaha', 'jualan', 'bisnis', 'dagang'],
        name: 'Hasil Usaha',
        icon: 'trending-up',
        color: '#8B5CF6',
      },
      {
        re: /\b(investasi|dividen|bunga|saham|reksadana)\b/i,
        hints: ['investasi', 'dividen'],
        name: 'Investasi & Dividen',
        icon: 'coins',
        color: '#10B981',
      },
    ];

    for (const spec of incomeSpecs) {
      if (spec.re.test(lower)) {
        const found = sameTypeCats.find((c) =>
          spec.hints.some((h) => c.name.toLowerCase().includes(h))
        );
        return {
          matchedCategoryId: found?.id || fallbackIncome?.id || '',
          suggestedCategory: { name: spec.name, icon: spec.icon, color: spec.color },
        };
      }
    }

    return {
      matchedCategoryId: fallbackIncome?.id || '',
      suggestedCategory: { name: 'Pemasukan Lainnya', icon: 'coins', color: '#14B8A6' },
    };
  }

  const expenseSpecs: { re: RegExp; hints: string[]; name: string; icon: CategoryIconName; color: string }[] = [
    {
      re: /\b(kopi|ngopi|coffee|teh|boba|minum|cafe|kafe|latte|matcha|eskrim|es\s+krim)\b/i,
      hints: ['kopi', 'minum', 'kafe', 'jajan'],
      name: 'Kopi & Jajan',
      icon: 'coffee',
      color: '#D97706',
    },
    {
      re: /\b(makan|sarapan|siang|malam|nasi|bakso|soto|mie|ayam|sate|warteg|resto|jajan|snack|roti)\b/i,
      hints: ['makan', 'minum', 'kuliner', 'jajan'],
      name: 'Makan & Minum',
      icon: 'utensils',
      color: '#EA580C',
    },
    {
      re: /\b(bensin|pertalite|pertamax|solar|spbu|parkir|tol|gojek|grab|maxim|ojol|kereta|tiket|bus|angkot|transport)\b/i,
      hints: ['transport', 'bensin', 'kendaraan', 'perjalanan'],
      name: 'Transportasi',
      icon: 'car',
      color: '#2563EB',
    },
    {
      re: /\b(belanja|indomaret|alfamart|superindo|sabun|beras|minyak|dapur|baju|sepatu|shopee|tokopedia|lazada)\b/i,
      hints: ['belanja', 'kebutuhan', 'harian'],
      name: 'Belanja',
      icon: 'shopping-bag',
      color: '#9333EA',
    },
    {
      re: /\b(listrik|token|pln|pdam|air|wifi|internet|indihome|pulsa|kuota|paket\s+data|tagihan|topup|top\s*up)\b/i,
      hints: ['tagihan', 'listrik', 'pulsa', 'utilitas'],
      name: 'Tagihan & Pulsa',
      icon: 'receipt',
      color: '#DC2626',
    },
    {
      re: /\b(sewa|kos|kontrakan|hunian)\b/i,
      hints: ['hunian', 'sewa'],
      name: 'Hunian & Sewa',
      icon: 'home',
      color: '#0D9488',
    },
    {
      re: /\b(obat|apotek|dokter|klinik|rumah\s+sakit|vitamin|sehat|kesehatan)\b/i,
      hints: ['kesehatan', 'obat', 'medis'],
      name: 'Kesehatan',
      icon: 'heart-pulse',
      color: '#E11D48',
    },
    {
      re: /\b(nonton|bioskop|xxi|cgv|game|hiburan|netflix|spotify|karaoke)\b/i,
      hints: ['hiburan', 'game', 'santai'],
      name: 'Hiburan',
      icon: 'gamepad',
      color: '#06B6D4',
    },
  ];

  for (const spec of expenseSpecs) {
    if (spec.re.test(lower)) {
      const found = sameTypeCats.find((c) =>
        spec.hints.some((h) => c.name.toLowerCase().includes(h))
      );
      return {
        matchedCategoryId: found?.id || fallbackExpense?.id || '',
        suggestedCategory: { name: spec.name, icon: spec.icon, color: spec.color },
      };
    }
  }

  return {
    matchedCategoryId: fallbackExpense?.id || '',
    suggestedCategory: { name: 'Pengeluaran Lainnya', icon: 'wrench', color: '#64748B' },
  };
}

interface ResolvedWalletRef {
  walletId: string;
  displayName: string;
  suggested?: {
    name: string;
    type: Wallet['type'];
    color: string;
  };
}

function resolveWalletReference(
  rawSegment: string,
  wallets: Wallet[]
): ResolvedWalletRef | null {
  const cleaned = cleanSpaces(
    rawSegment.replace(
      /^(?:dari|ke|menuju|kepada|pakai|pake|via|lewat|dengan|menggunakan|rekening|dompet|saldo|akun|uang)\s+/gi,
      ''
    )
  )
    .replace(/\b(?:saya|aku|ku)\b/gi, '')
    .trim();

  if (!cleaned) return null;
  const lower = cleaned.toLowerCase();

  // 1. Check exact / close match in user's existing wallets first
  const exactExisting = wallets.find((w) => w.name.trim().toLowerCase() === lower);
  if (exactExisting) {
    return { walletId: exactExisting.id, displayName: exactExisting.name };
  }

  // 2. Match known payment / bank / e-wallet brand rules
  const matchedRule = PAYMENT_RULES.find(
    (r) =>
      r.label !== 'Transfer' &&
      r.label !== 'QRIS' &&
      !(r.label === 'DANA' && /\bdana\s+(darurat|pensiun|simpanan|tabungan|sekolah|usaha)\b/i.test(cleaned)) &&
      r.pattern.test(cleaned)
  );

  if (matchedRule) {
    const existingByRule = wallets.find((w) => {
      const wLower = w.name.toLowerCase();
      return matchedRule.walletHints.some((hint) => wLower.includes(hint));
    });
    if (existingByRule) {
      return { walletId: existingByRule.id, displayName: existingByRule.name };
    }
    return {
      walletId: '',
      displayName: matchedRule.label,
      suggested: {
        name: matchedRule.label,
        type: matchedRule.walletType || 'ewallet',
        color: matchedRule.color || '#2563EB',
      },
    };
  }

  // 3. Partial match on user's custom wallet names
  const partialExisting = wallets.find((w) => {
    const wLower = w.name.trim().toLowerCase();
    return (
      wLower.includes(lower) ||
      (wLower.length >= 3 && lower.includes(wLower))
    );
  });
  if (partialExisting) {
    return { walletId: partialExisting.id, displayName: partialExisting.name };
  }

  return null;
}

function splitTrailingNote(segment: string): { target: string; note: string } {
  const m = segment.match(/^(.+?)\s+((?:untuk|buat|karena|catatan|note)\s+.+)$/i);
  if (m) {
    return { target: cleanSpaces(m[1]), note: cleanSpaces(m[2]) };
  }
  return { target: cleanSpaces(segment), note: '' };
}

function detectTransferCommand(
  input: string,
  wallets: Wallet[]
): ParsedQuickCommand | null {
  const amountRegex =
    /(?:^|\s)([+-]?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta|m)?)\b/i;
  const amountMatch = amountRegex.exec(input);
  const amount = amountMatch ? parseAmountToken(amountMatch[2], amountMatch[3]) : 0;

  const textWithoutAmount = cleanSpaces(
    amountMatch
      ? `${input.slice(0, amountMatch.index)} ${input.slice(amountMatch.index + amountMatch[0].length)}`
      : input
  );

  let rawFrom = '';
  let rawTo = '';
  let extraNote = '';

  // Pattern A: explicit "dari <src> ke/menuju/-> <dst>"
  const dariKeMatch = textWithoutAmount.match(
    /\bdari\s+(.+?)\s+(?:ke|menuju|kepada|->|→)\s+(.+)$/i
  );
  // Pattern B: transfer verb + "<src> ke/-> <dst>" (without "dari")
  const verbKeMatch = !dariKeMatch
    ? textWithoutAmount.match(
        /^(?:memindahkan|pindahkan|pindah|transfer|tf|mutasi|kirim|geser|overbook)(?:\s+(?:saldo|uang|dana))?\s+(.+?)\s+(?:ke|menuju|kepada|->|→)\s+(.+)$/i
      )
    : null;
  // Pattern C: "<src> -> <dst>" arrow syntax
  const arrowMatch = !dariKeMatch && !verbKeMatch
    ? textWithoutAmount.match(/^(.+?)\s*(?:->|→)\s*(.+)$/)
    : null;
  // Pattern D: "tarik tunai dari <src>" / "tarik tunai <src>"
  const tarikTunaiMatch =
    !dariKeMatch && !verbKeMatch && !arrowMatch
      ? textWithoutAmount.match(
          /^(?:tarik|ambil)\s+(?:uang\s+)?tunai\s+(?:dari\s+|di\s+|lewat\s+|via\s+)?(.+)$/i
        )
      : null;
  // Pattern E: "setor tunai ke <dst>" / "setor tunai <dst>"
  const setorTunaiMatch =
    !dariKeMatch && !verbKeMatch && !arrowMatch && !tarikTunaiMatch
      ? textWithoutAmount.match(/^setor\s+(?:uang\s+)?tunai\s+(?:ke\s+|masuk\s+|ke\s+rekening\s+)?(.+)$/i)
      : null;
  // Pattern F: "topup/isi saldo <dst> dari/pakai/via/lewat <src>"
  const topupFromWalletMatch =
    !dariKeMatch && !verbKeMatch && !arrowMatch && !tarikTunaiMatch && !setorTunaiMatch
      ? textWithoutAmount.match(
          /^(?:top\s*up|isi(?:\s+ulang)?\s+saldo)\s+([a-z0-9.'\s-]+?)\s+(?:dari|pakai|pake|via|lewat|dengan|menggunakan)\s+(.+)$/i
        )
      : null;

  if (dariKeMatch) {
    rawFrom = dariKeMatch[1];
    const split = splitTrailingNote(dariKeMatch[2]);
    rawTo = split.target;
    extraNote = split.note;
  } else if (verbKeMatch) {
    rawFrom = verbKeMatch[1];
    const split = splitTrailingNote(verbKeMatch[2]);
    rawTo = split.target;
    extraNote = split.note;
  } else if (arrowMatch) {
    rawFrom = arrowMatch[1];
    const split = splitTrailingNote(arrowMatch[2]);
    rawTo = split.target;
    extraNote = split.note;
  } else if (tarikTunaiMatch) {
    const split = splitTrailingNote(tarikTunaiMatch[1]);
    rawFrom = split.target;
    rawTo = 'tunai';
    extraNote = split.note;
  } else if (setorTunaiMatch) {
    const split = splitTrailingNote(setorTunaiMatch[1]);
    rawFrom = 'tunai';
    rawTo = split.target;
    extraNote = split.note;
  } else if (topupFromWalletMatch) {
    rawTo = topupFromWalletMatch[1];
    const split = splitTrailingNote(topupFromWalletMatch[2]);
    rawFrom = split.target;
    extraNote = split.note;
  } else {
    return null;
  }

  const fromRef = resolveWalletReference(rawFrom, wallets);
  const toRef = resolveWalletReference(rawTo, wallets);
  if (!fromRef || !toRef) return null;

  const isSameWallet =
    (fromRef.walletId && toRef.walletId && fromRef.walletId === toRef.walletId) ||
    fromRef.displayName.trim().toLowerCase() === toRef.displayName.trim().toLowerCase();
  if (isSameWallet) return null;

  return {
    kind: 'transaction',
    valid: amount > 0,
    type: 'transfer',
    amount,
    title: `Pindah Saldo ${fromRef.displayName} → ${toRef.displayName}`,
    note: extraNote,
    paymentMethod: `${fromRef.displayName} → ${toRef.displayName}`,
    matchedWalletId: fromRef.walletId,
    suggestedWallet: fromRef.suggested,
    toWalletId: toRef.walletId,
    suggestedToWallet: toRef.suggested,
    matchedCategoryId: 'transfer',
    suggestedCategory: { name: 'Pindah Saldo', icon: 'coins', color: '#2563EB' },
  };
}

const MULTI_AMOUNT_RE =
  /(?:^|\s)([+-]?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta|m)?)\b/i;

function extractFirstAmount(text: string): {
  amount: number;
  cleaned: string;
} {
  // Remove "tgl/tanggal XX" temporarily so day numbers are never mistaken for Rupiah amounts
  const withoutDueDay = text.replace(/\b(?:tiap\s+|setiap\s+)?(?:tgl|tanggal)\.?\s*\d{1,2}\b/gi, ' ');
  const m = MULTI_AMOUNT_RE.exec(withoutDueDay);
  if (!m) {
    return { amount: 0, cleaned: cleanSpaces(text) };
  }
  const amount = parseAmountToken(m[2], m[3]);
  const full = m[1];
  const start = m.index + (m[0].length - full.length);
  const end = m.index + m[0].length;
  const cleaned = cleanSpaces(`${withoutDueDay.slice(0, start)} ${withoutDueDay.slice(end)}`);
  return { amount, cleaned };
}

function extractDueDay(text: string): number | undefined {
  const m = text.match(/\b(?:tgl|tanggal)\.?\s*(\d{1,2})\b/i);
  if (!m) return undefined;
  const d = Number(m[1]);
  if (!Number.isFinite(d) || d < 1 || d > 31) return undefined;
  return Math.min(28, d);
}

function detectUpdateWalletFlag(input: string): boolean {
  if (
    /\b(?:tanpa\s+saldo|catat\s+saja|hanya\s+catat|tidak\s+ubah\s+saldo|jangan\s+ubah\s+saldo|no\s+saldo|non\s*saldo)\b/i.test(
      input
    )
  ) {
    return false;
  }
  if (
    /\b(?:tambah\s+saldo|potong\s+saldo|ubah\s+saldo|masuk\s+saldo|keluar\s+saldo|hutang\s+saldo|utang\s+saldo|piutang\s+saldo|pinjam\s+saldo)\b/i.test(
      input
    )
  ) {
    return true;
  }
  return false;
}

function detectRelativeEntryDate(input: string): string | undefined {
  if (/\bkemarin\b/i.test(input)) {
    const d = new Date();
    d.setDate(d.getDate() - 1);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  return undefined;
}

function cleanPersonLabel(raw: string): string {
  const cleaned = cleanSpaces(
    raw
      .replace(/\b(?:saldo|uang|dana|tanpa|catat|saja|hanya|tambah|potong|ubah|masuk|keluar|kemarin|hari\s+ini|sebesar|senilai|buat|untuk|catatan|note|dengan|pakai|pake|via|lewat|ke|dari|di|ya|dong|nya)\b/gi, ' ')
      .replace(/[.,;:!?-]+$/g, '')
  );
  if (!cleaned) return '';
  return cleaned
    .split(' ')
    .slice(0, 3)
    .map((w) => capitalizeFirst(w))
    .join(' ');
}

function detectBudgetCommand(
  input: string,
  wallets: Wallet[],
  categories: Category[],
  forced = false
): ParsedQuickCommand | null {
  if (!forced && !/\b(?:budget|anggaran|batas\s+(?:pengeluaran|belanja|jajan)|limit\s+(?:pengeluaran|belanja|jajan|makan|transport|kopi|kebutuhan))\b/i.test(input)) {
    return null;
  }

  const { amount, cleaned } = extractFirstAmount(input);
  let target = cleanSpaces(
    cleaned.replace(
      /\b(?:set|atur|buat|ubah|ganti|tambah)?\s*(?:budget|anggaran|batas\s+pengeluaran|batas|limit)\s*(?:bulanan|per\s*bulan|sebulan)?\b/gi,
      ' '
    )
  );
  target = cleanSpaces(target.replace(/^(?:untuk|buat|kategori)\s+/i, ''));
  const label = capitalizeFirst(target || 'Pengeluaran');
  const { matchedCategoryId, suggestedCategory } = suggestCategory(label, 'expense', categories);

  return {
    kind: 'budget',
    valid: amount > 0 && Boolean(label),
    type: 'expense',
    amount,
    title: `Batas ${label}`,
    note: 'Batas pengeluaran bulanan',
    paymentMethod: '',
    matchedWalletId: wallets[0]?.id || '',
    matchedCategoryId,
    suggestedCategory,
  };
}

function detectRecurringCommand(
  input: string,
  wallets: Wallet[],
  categories: Category[],
  forced = false
): ParsedQuickCommand | null {
  const hasStrongRecurring =
    /\b(?:rutin|berulang|langganan|tiap\s+(?:bulan|minggu|tahun|tgl|tanggal)|setiap\s+(?:bulan|minggu|tahun|tgl|tanggal)|bulanan|mingguan|tahunan|per\s*bulan|per\s*minggu|per\s*tahun)\b/i.test(
      input
    );
  if (!forced && !hasStrongRecurring) {
    return null;
  }
  // Do not steal explicit savings/wishlist/debt commands unless forced
  if (!forced && /\b(?:nabung|tabung|tabungan|wishlist|mau\s+beli|ingin\s+beli|pengen\s+beli|hutang|utang|piutang)\b/i.test(input)) {
    return null;
  }

  const dueDay = extractDueDay(input);
  const frequency: 'monthly' | 'weekly' | 'yearly' = /\b(?:mingguan|tiap\s+minggu|setiap\s+minggu|per\s*minggu)\b/i.test(input)
    ? 'weekly'
    : /\b(?:tahunan|tiap\s+tahun|setiap\s+tahun|per\s*tahun)\b/i.test(input)
      ? 'yearly'
      : 'monthly';

  const { paymentMethod, matchedWalletId, suggestedWallet, cleanedText } = detectPaymentMethod(
    input,
    wallets
  );
  const { amount, cleaned } = extractFirstAmount(cleanedText);

  let title = cleanSpaces(
    cleaned.replace(
      /\b(?:rutin|berulang|bulanan|mingguan|tahunan|per\s*bulan|per\s*minggu|per\s*tahun|tiap\s+(?:bulan|minggu|tahun)|setiap\s+(?:bulan|minggu|tahun)|tiap|setiap|sebesar|senilai)\b/gi,
      ' '
    )
  );
  title = capitalizeFirst(title || 'Jadwal Rutin');

  const isIncome =
    /\b(?:gaji|gajian|upah|honor|tunjangan|beasiswa|uang\s+saku|komisi|dividen|sewa\s+masuk|pemasukan)\b/i.test(
      input
    ) && !/\b(?:bayar|tagihan|listrik|wifi|internet|kos|kontrakan|cicilan|langganan|netflix|spotify|bpjs|iuran)\b/i.test(input);

  const recurringType: 'expense' | 'income' = isIncome ? 'income' : 'expense';
  const { matchedCategoryId, suggestedCategory } = suggestCategory(title, recurringType, categories);

  return {
    kind: 'recurring',
    valid: amount > 0 && Boolean(title),
    type: recurringType,
    recurringType,
    amount,
    title,
    note:
      frequency === 'weekly'
        ? 'Jadwal mingguan'
        : frequency === 'yearly'
          ? 'Jadwal tahunan'
          : `Tiap tanggal ${dueDay || new Date().getDate()}`,
    paymentMethod,
    matchedWalletId: matchedWalletId || (suggestedWallet ? '' : wallets[0]?.id || ''),
    suggestedWallet,
    matchedCategoryId,
    suggestedCategory,
    dueDay: dueDay || Math.min(28, new Date().getDate()),
    frequency,
  };
}

function detectWishlistCommand(
  input: string,
  wallets: Wallet[],
  categories: Category[],
  forced = false
): ParsedQuickCommand | null {
  const hasWishlist =
    /\b(?:wishlist|wish\s*list|rencana\s+beli|mau\s+beli|ingin\s+beli|pengen\s+beli|pingin\s+beli|pengin\s+beli|target\s+beli|daftar\s+beli)\b/i.test(
      input
    );
  if (!forced && !hasWishlist) {
    return null;
  }

  const wishlistPriority: 'high' | 'medium' | 'low' =
    /\b(?:penting|urgent|prioritas\s+tinggi|mendesak|harus|butuh\s+cepat)\b/i.test(input)
      ? 'high'
      : /\b(?:santai|nanti|kapan\s*-?\s*kapan|prioritas\s+rendah|opsional)\b/i.test(input)
        ? 'low'
        : 'medium';

  const { paymentMethod, matchedWalletId, suggestedWallet, cleanedText } = detectPaymentMethod(
    input,
    wallets
  );
  const { amount, cleaned } = extractFirstAmount(cleanedText);

  let title = cleanSpaces(
    cleaned.replace(
      /\b(?:wishlist|wish\s*list|rencana\s+beli|mau\s+beli|ingin\s+beli|pengen\s+beli|pingin\s+beli|pengin\s+beli|target\s+beli|daftar\s+beli|tambah|catat|simpan|masukin|prioritas\s+(?:tinggi|sedang|rendah)|penting|urgent|mendesak|santai|seharga|harga|sebesar|senilai|estimasi)\b/gi,
      ' '
    )
  );
  title = capitalizeFirst(title || 'Barang Rencana');
  const { matchedCategoryId, suggestedCategory } = suggestCategory(title, 'expense', categories);

  return {
    kind: 'wishlist',
    valid: amount > 0 && Boolean(title),
    type: 'expense',
    amount,
    title,
    note:
      wishlistPriority === 'high'
        ? 'Prioritas tinggi'
        : wishlistPriority === 'low'
          ? 'Prioritas rendah'
          : 'Rencana belanja',
    paymentMethod,
    matchedWalletId: matchedWalletId || '',
    suggestedWallet,
    matchedCategoryId,
    suggestedCategory,
    wishlistPriority,
  };
}

function detectSavingsCommand(
  input: string,
  wallets: Wallet[],
  forced = false
): ParsedQuickCommand | null {
  const isWithdraw = /\b(?:tarik|ambil|cairkan|keluar(?:kan)?)\s+(?:dari\s+)?(?:tabungan|target\s+tabungan|celengan)\b/i.test(
    input
  );
  const isDeposit = /\b(?:nabung|menabung|tabung|setor\s+(?:ke\s+)?tabungan|isi\s+tabungan|tambah\s+tabungan|masuk\s+tabungan|celengan|tabungan)\b/i.test(
    input
  );
  if (!forced && !isWithdraw && !isDeposit) {
    return null;
  }
  // Avoid hijacking "tarik tunai dari tabungan" if no goal phrase? Still fine if forced.
  if (!forced && /\btarik\s+tunai\b/i.test(input) && !/\btabungan|celengan\b/i.test(input)) {
    return null;
  }

  // Protect "dana darurat" from being stripped as e-wallet DANA
  const protectedInput = input.replace(/\bdana\s+darurat\b/gi, '__DANA_DARURAT__');
  const { paymentMethod, matchedWalletId, suggestedWallet, cleanedText } = detectPaymentMethod(
    protectedInput,
    wallets
  );
  const restoredText = cleanedText.replace(/__DANA_DARURAT__/g, 'Dana Darurat');
  const { amount, cleaned } = extractFirstAmount(restoredText);

  let goalRaw = cleanSpaces(
    cleaned.replace(
      /\b(?:nabung|menabung|tabung|setor|isi|tambah|masuk|tarik|ambil|cairkan|keluarkan|keluar|tabungan|target\s+tabungan|celengan|target|untuk|buat|ke|dari|di|uang|sebesar|senilai)\b/gi,
      ' '
    )
  );
  goalRaw = capitalizeFirst(goalRaw || 'Tabungan Umum');

  const savingsAction: 'deposit' | 'withdraw' = isWithdraw ? 'withdraw' : 'deposit';

  return {
    kind: 'savings',
    valid: amount > 0 && Boolean(goalRaw),
    type: 'transfer',
    amount,
    title: `${savingsAction === 'withdraw' ? 'Tarik' : 'Nabung'} ${goalRaw}`,
    goalName: goalRaw,
    savingsAction,
    note: savingsAction === 'withdraw' ? `Tarik dari tabungan ${goalRaw}` : `Setor ke tabungan ${goalRaw}`,
    paymentMethod,
    matchedWalletId: matchedWalletId || (suggestedWallet ? '' : wallets[0]?.id || ''),
    suggestedWallet,
    matchedCategoryId: 'transfer',
    suggestedCategory: { name: 'Tabungan', icon: 'coins', color: '#16A34A' },
  };
}

function detectDebtPaymentCommand(
  input: string,
  wallets: Wallet[],
  forced = false
): ParsedQuickCommand | null {
  const isPayDebt =
    /\b(?:bayar|nyicil|cicil|lunasi|lunas|balikin|kembalikan|angsur|angsuran)\s+(?:hutang|utang|pinjaman|piutang)\b/i.test(
      input
    );
  const isPersonPaid =
    /\b([a-z][a-z0-9.'_-]{1,20})\s+(?:bayar|nyicil|cicil|lunasi|lunas|balikin|kembalikan)(?:\s+(?:hutang|utang|pinjaman|piutang))?\b/i.test(
      input
    );
  const isReceiveReceivable =
    /\b(?:terima|dapat)\s+(?:bayar(?:an)?|pelunasan|cicilan)\s+(?:hutang|utang|piutang)\b/i.test(
      input
    );

  if (!forced && !isPayDebt && !isReceiveReceivable && !(isPersonPaid && /\b(?:hutang|utang|piutang|lunas|cicil|balikin|kembalikan)\b/i.test(input))) {
    return null;
  }

  // Filter out false positive like "bayar makan" when forced
  const { paymentMethod, matchedWalletId, suggestedWallet, cleanedText } = detectPaymentMethod(
    input,
    wallets
  );
  const { amount, cleaned } = extractFirstAmount(cleanedText);

  let debtKind: 'debt' | 'receivable' = 'debt';
  if (
    isReceiveReceivable ||
    /\bpiutang\b/i.test(input) ||
    (!/\b(?:bayar|nyicil|cicil|lunasi|balikin|kembalikan)\s+(?:hutang|utang|pinjaman)\b/i.test(cleaned) &&
      /^[a-z][a-z0-9.'_-]{1,20}\s+(?:bayar|nyicil|cicil|lunasi|lunas|balikin|kembalikan)\b/i.test(
        cleaned
      ) &&
      !/^(?:saya|aku|gw|gue|ku)\b/i.test(cleaned))
  ) {
    debtKind = 'receivable';
  }

  const personRaw = cleanSpaces(
    cleaned.replace(
      /\b(?:saya|aku|gw|gue|terima|dapat|bayar|bayaran|nyicil|cicil|cicilan|lunasi|pelunasan|lunas|balikin|kembalikan|angsur|angsuran|hutang|utang|pinjaman|piutang|ke|kepada|dari|untuk|buat|sama|saldo|uang|dana|tanpa|catat|saja|hanya|tambah|potong|ubah|masuk|keluar|kemarin|sebesar|senilai)\b/gi,
      ' '
    )
  );
  const personName = cleanPersonLabel(personRaw);
  const shouldUpdateWallet = detectUpdateWalletFlag(input);
  const entryDate = detectRelativeEntryDate(input);

  return {
    kind: 'debt_payment',
    valid: amount > 0,
    type: debtKind === 'receivable' ? 'income' : 'expense',
    debtKind,
    personName,
    updateWallet: shouldUpdateWallet,
    entryDate,
    amount,
    title:
      debtKind === 'receivable'
        ? `Terima Piutang${personName ? ` ${personName}` : ''}`
        : `Bayar Hutang${personName ? ` ${personName}` : ''}`,
    note:
      debtKind === 'receivable'
        ? `Pembayaran piutang dari ${personName || 'pihak terkait'}`
        : `Pembayaran hutang ke ${personName || 'pihak terkait'}`,
    paymentMethod,
    matchedWalletId: matchedWalletId || (suggestedWallet ? '' : wallets[0]?.id || ''),
    suggestedWallet,
    matchedCategoryId: '',
    suggestedCategory:
      debtKind === 'receivable'
        ? { name: 'Piutang', icon: 'coins', color: '#16A34A' }
        : { name: 'Bayar Hutang', icon: 'receipt', color: '#DC2626' },
  };
}

function detectDebtCommand(
  input: string,
  wallets: Wallet[],
  forced = false,
  forcedDebtKind?: 'debt' | 'receivable'
): ParsedQuickCommand | null {
  const hasDebtWord =
    /\b(?:hutang|utang|ngutang|berhutang|berutang|pinjam|minjem|piutang|pinjamin|pinjemin|minjemin|meminjamkan|kasih\s+pinjam|kasih\s+utang|kasih\s+hutang|dipinjam)\b/i.test(
      input
    );
  if (!forced && !hasDebtWord) {
    return null;
  }

  const dueDay = extractDueDay(input);
  const { paymentMethod, matchedWalletId, suggestedWallet, cleanedText } = detectPaymentMethod(
    input,
    wallets
  );
  const { amount, cleaned } = extractFirstAmount(cleanedText);

  // Determine debt (I owe someone -> cash IN) vs receivable (someone owes me -> cash OUT)
  let debtKind: 'debt' | 'receivable' = forcedDebtKind || 'debt';
  if (!forcedDebtKind) {
    const isReceivablePhrase =
      /\b(?:piutang|pinjamin|pinjemin|minjemin|meminjamkan|kasih\s+pinjam|kasih\s+utang|kasih\s+hutang|dipinjam)\b/i.test(
        input
      ) ||
      /^(?!saya\b|aku\b|gw\b|gue\b|hutang\b|utang\b|ngutang\b|pinjam\b|minjem\b)[a-z][a-z0-9.'_-]{1,20}\s+(?:hutang|utang|ngutang|pinjam|minjem)\b/i.test(
        cleaned
      );
    const isExplicitMyDebt =
      /\b(?:hutang|utang|ngutang|pinjam|minjem)\b.*\b(?:dari|sama|ke)\b/i.test(cleaned) ||
      /^(?:saya|aku|gw|gue)\s+(?:hutang|utang|ngutang|pinjam|minjem)\b/i.test(cleaned);

    if (isReceivablePhrase && !/\b(?:hutang|utang|pinjam)\s+dari\b/i.test(cleaned)) {
      debtKind = 'receivable';
    } else if (isExplicitMyDebt) {
      debtKind = 'debt';
    }
  }

  // Extract person name: look first after "dari / ke / sama / kepada", else strip keywords
  let personName = '';
  const cleanedWithoutWallet = paymentMethod
    ? cleanSpaces(
        cleaned.replace(
          new RegExp(`\\b${paymentMethod.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'gi'),
          ' '
        )
      )
    : cleaned;
  const prepMatch = cleanedWithoutWallet.match(
    /\b(?:dari|sama|kepada|ke|oleh|untuk|buat)\s+([a-z][a-z0-9.'_-]*(?:\s+[a-z][a-z0-9.'_-]*)?)/i
  );
  if (prepMatch) {
    personName = cleanPersonLabel(prepMatch[1]);
  }
  if (!personName) {
    const stripped = cleanSpaces(
      cleanedWithoutWallet.replace(
        /\b(?:saya|aku|gw|gue|kasih|meminjamkan|pinjamin|pinjemin|minjemin|dipinjam|hutang|utang|ngutang|berhutang|berutang|pinjam|minjem|piutang|pinjaman|saldo|uang|dana|tanpa|catat|saja|hanya|tambah|potong|ubah|masuk|keluar|kemarin|dari|ke|kepada|sama|oleh|untuk|buat|sebesar|senilai|catatan|note)\b/gi,
        ' '
      )
    );
    personName = cleanPersonLabel(stripped);
  }

  const labelKind = debtKind === 'receivable' ? 'Piutang' : 'Hutang';
  const shouldUpdateWallet = detectUpdateWalletFlag(input);
  const entryDate = detectRelativeEntryDate(input);

  return {
    kind: 'debt',
    valid: amount > 0,
    type: debtKind === 'receivable' ? 'expense' : 'income',
    debtKind,
    personName,
    updateWallet: shouldUpdateWallet,
    entryDate,
    dueDay,
    amount,
    title: personName ? `${labelKind} ${debtKind === 'receivable' ? 'ke' : 'dari'} ${personName}` : `${labelKind} Baru`,
    note:
      debtKind === 'receivable'
        ? `Piutang ${personName || 'pihak terkait'}${paymentMethod ? ` via ${paymentMethod}` : ''}`
        : `Hutang ${personName || 'pihak terkait'}${paymentMethod ? ` (${paymentMethod})` : ''}`,
    paymentMethod,
    matchedWalletId: matchedWalletId || (suggestedWallet ? '' : wallets[0]?.id || ''),
    suggestedWallet,
    matchedCategoryId: '',
    suggestedCategory:
      debtKind === 'receivable'
        ? { name: 'Piutang', icon: 'coins', color: '#F59E0B' }
        : { name: 'Hutang', icon: 'coins', color: '#8B5CF6' },
  };
}

/**
 * Local rule-based Indonesian command parser (100% offline, zero AI / API key).
 * Supports: transaction, transfer, initial_balance, debt, receivable, debt_payment,
 * savings, wishlist, recurring, and budget.
 */
export function parseQuickCommand(
  rawInput: string,
  wallets: Wallet[],
  categories: Category[],
  forcedType?: TransactionType,
  forcedKind?: QuickCommandKind
): ParsedQuickCommand {
  const input = cleanSpaces(rawInput);
  if (!input) {
    return {
      kind: 'transaction',
      valid: false,
      type: forcedType || 'expense',
      amount: 0,
      title: '',
      note: '',
      paymentMethod: '',
      matchedWalletId: wallets[0]?.id || '',
      matchedCategoryId: '',
      suggestedCategory: { name: 'Belanja Harian', icon: 'shopping-bag', color: '#2563EB' },
    };
  }

  // Explicit kind override from preview dropdown
  if (forcedKind && forcedKind !== 'transaction') {
    if (forcedKind === 'budget') return detectBudgetCommand(input, wallets, categories, true)!;
    if (forcedKind === 'recurring') return detectRecurringCommand(input, wallets, categories, true)!;
    if (forcedKind === 'wishlist') return detectWishlistCommand(input, wallets, categories, true)!;
    if (forcedKind === 'savings') return detectSavingsCommand(input, wallets, true)!;
    if (forcedKind === 'debt_payment') return detectDebtPaymentCommand(input, wallets, true)!;
    if (forcedKind === 'debt') {
      return detectDebtCommand(
        input,
        wallets,
        true,
        forcedType === 'expense' ? 'receivable' : 'debt'
      )!;
    }
  }

  // -1. Multi-menu smart routing (when no forcedKind="transaction" and no forcedType)
  if (!forcedKind && !forcedType) {
    const budgetParsed = detectBudgetCommand(input, wallets, categories);
    if (budgetParsed) return budgetParsed;

    const wishlistParsed = detectWishlistCommand(input, wallets, categories);
    if (wishlistParsed) return wishlistParsed;

    const savingsParsed = detectSavingsCommand(input, wallets);
    if (savingsParsed) return savingsParsed;

    const debtPaymentParsed = detectDebtPaymentCommand(input, wallets);
    if (debtPaymentParsed) return debtPaymentParsed;

    const debtParsed = detectDebtCommand(input, wallets);
    if (debtParsed) return debtParsed;

    const recurringParsed = detectRecurringCommand(input, wallets, categories);
    if (recurringParsed) return recurringParsed;
  }

  // 0. Check for "saldo awal <dompet> <nominal>", "saldo <dompet> <nominal>", or "tambah/buat dompet baru <dompet> [saldo] <nominal>"
  const saldoAwalMatch = input.match(/^(?:(?:atur|set)\s+)?saldo\s+(?:awal\s+)?(.+)$/i);
  const newWalletMatch =
    !saldoAwalMatch
      ? input.match(
          /^(?:(?:tambah|tambahkan|buat|bikin|daftar|add)\s+)?(?:dompet|rekening|wallet|akun|e-?wallet)(?:\s+baru)?\s+(.+)$/i
        )
      : null;
  const walletInitBody = saldoAwalMatch?.[1] || newWalletMatch?.[1] || '';
  if (
    walletInitBody &&
    forcedKind !== 'transaction' &&
    !/\b(?:beli|bayar|makan|minum|jajan|belanja|transfer|tf|kirim|keluar|pindah|memindahkan|pindahkan|mutasi|geser|hutang|utang|piutang|pinjam|nabung|tabung|hapus|ganti)\b/i.test(
      walletInitBody
    ) &&
    !/\bdari\s+.+?\s+ke\b/i.test(walletInitBody)
  ) {
    const amtRe = /(?:^|\s)([+-]?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta|m)?)\b/i;
    const mAmt = amtRe.exec(walletInitBody);
    const amount = mAmt ? parseAmountToken(mAmt[2], mAmt[3]) : 0;
    const rawWalletName = cleanSpaces(
      (mAmt
        ? `${walletInitBody.slice(0, mAmt.index)} ${walletInitBody.slice(mAmt.index + mAmt[0].length)}`
        : walletInitBody
      ).replace(
        /\b(?:dengan|pake|pakai|saldo|awal|baru|sebesar|senilai|nominal|isi|sejumlah|senilai|rp\.?)\b/gi,
        ' '
      )
    );

    const matchedRule = PAYMENT_RULES.find((r) => r.pattern.test(rawWalletName));
    const existingWallet = wallets.find((w) => {
      const wLower = w.name.toLowerCase();
      if (rawWalletName && wLower.includes(rawWalletName.toLowerCase())) return true;
      return matchedRule ? matchedRule.walletHints.some((h) => wLower.includes(h)) : false;
    });

    const displayWalletName =
      existingWallet?.name || matchedRule?.label || capitalizeFirst(rawWalletName);
    const inferred = inferWalletMeta(displayWalletName, matchedRule?.walletType || 'ewallet');

    return {
      kind: 'initial_balance',
      valid: amount > 0 && Boolean(displayWalletName),
      type: 'income',
      amount,
      title: displayWalletName
        ? newWalletMatch && !existingWallet
          ? `Dompet Baru ${displayWalletName}`
          : `Saldo Awal ${displayWalletName}`
        : 'Saldo Awal',
      note:
        newWalletMatch && !existingWallet
          ? 'Tambah dompet baru & saldo awal'
          : 'Pengaturan saldo awal dompet',
      paymentMethod: displayWalletName,
      matchedWalletId: existingWallet?.id || '',
      suggestedWallet: existingWallet
        ? undefined
        : displayWalletName
          ? {
              name: displayWalletName,
              type: inferred.type,
              color: inferred.color,
            }
          : undefined,
      matchedCategoryId: '',
      suggestedCategory: { name: 'Saldo Awal', icon: 'coins', color: '#2563EB' },
    };
  }

  // 0.5 Check for inter-wallet transfer ("pindah dana dari seabank ke tunai 100.000", "tarik tunai seabank 100rb", etc.)
  if (!forcedType || forcedType === 'transfer') {
    const transferParsed = detectTransferCommand(input, wallets);
    if (transferParsed) {
      return transferParsed;
    }
  }

  // 1. Detect payment method & strip its phrase cleanly
  const { paymentMethod, matchedWalletId, suggestedWallet, cleanedText } = detectPaymentMethod(
    input,
    wallets
  );

  // 2. Detect explicit '+' prefix signaling income
  const hasPlusPrefix = /(?:^|\s)\+(?:rp\.?\s*)?\d/i.test(cleanedText);

  // 3. Extract first valid amount token
  const amountRegex =
    /(?:^|\s)([+-]?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta|m)?)\b/i;
  const amountMatch = amountRegex.exec(cleanedText);

  let amount = 0;
  let beforeAmount = cleanedText;
  let afterAmount = '';

  if (amountMatch) {
    const fullMatched = amountMatch[1];
    const numPart = amountMatch[2];
    const unitPart = amountMatch[3];
    amount = parseAmountToken(numPart, unitPart);

    const matchStart = amountMatch.index + (amountMatch[0].length - fullMatched.length);
    const matchEnd = amountMatch.index + amountMatch[0].length;
    beforeAmount = cleanSpaces(cleanedText.slice(0, matchStart));
    afterAmount = cleanSpaces(cleanedText.slice(matchEnd));
  }

  // 4. Determine Income vs Expense vs Forced Transfer
  let detectedType: TransactionType = 'expense';
  if (forcedType === 'income' || forcedType === 'expense' || forcedType === 'transfer') {
    detectedType = forcedType;
  } else if (hasPlusPrefix) {
    detectedType = 'income';
  } else if (
    /\b(?:top\s*up|isi\s+saldo)\b/i.test(input) &&
    suggestedWallet?.type !== 'cash' &&
    !/\b(pulsa|kuota|paket\s*data|token|listrik|pln|game|diamond|ff|ml|voucher)\b/i.test(input)
  ) {
    detectedType = 'income';
  } else if (INCOME_KEYWORDS_RE.test(input) && !EXPENSE_KEYWORDS_RE.test(input)) {
    detectedType = 'income';
  } else if (
    /\b(gaji|bonus|thr|pemasukan|refund|cashback|komisi|terima\s+uang|dapat\s+uang|terima\s+gaji)\b/i.test(
      input
    )
  ) {
    detectedType = 'income';
  }

  // 5. Option B: Split into Title and Note
  let title = '';
  let note = '';

  if (beforeAmount && afterAmount) {
    title = capitalizeFirst(beforeAmount);
    note = afterAmount;
  } else if (beforeAmount) {
    const contextSplit = beforeAmount.match(
      /^(.+?)\s+((?:bersama|dengan|sama|bareng|buat|untuk)\s+.+)$/i
    );
    if (contextSplit) {
      title = capitalizeFirst(contextSplit[1]);
      note = contextSplit[2].trim();
    } else {
      title = capitalizeFirst(beforeAmount);
    }
  } else if (afterAmount) {
    const contextSplit = afterAmount.match(
      /^(.+?)\s+((?:bersama|dengan|sama|bareng|di|ke|dari|buat|untuk)\s+.+)$/i
    );
    if (contextSplit) {
      title = capitalizeFirst(contextSplit[1]);
      note = contextSplit[2].trim();
    } else {
      title = capitalizeFirst(afterAmount);
    }
  }

  title = cleanSpaces(title.replace(/\b(sebesar|senilai|seharga|harga|total)\s*$/i, ''));
  title = capitalizeFirst(title);

  if (detectedType === 'transfer') {
    const sourceId = matchedWalletId || (suggestedWallet ? '' : wallets[0]?.id || '');
    const destWallet = wallets.find((w) => w.id !== sourceId) || wallets[0];
    return {
      kind: 'transaction',
      valid: amount > 0,
      type: 'transfer',
      amount,
      title: title || 'Pindah Saldo',
      note,
      paymentMethod,
      matchedWalletId: sourceId,
      suggestedWallet,
      toWalletId: destWallet?.id || '',
      matchedCategoryId: 'transfer',
      suggestedCategory: { name: 'Pindah Saldo', icon: 'coins', color: '#2563EB' },
    };
  }

  // 6. Match category
  const { matchedCategoryId, suggestedCategory } = suggestCategory(
    `${title} ${note}`,
    detectedType,
    categories
  );

  return {
    kind: 'transaction',
    valid: amount > 0 && Boolean(title),
    type: detectedType,
    amount,
    title,
    note,
    paymentMethod,
    matchedWalletId: matchedWalletId || (suggestedWallet ? '' : wallets[0]?.id || ''),
    suggestedWallet,
    matchedCategoryId,
    suggestedCategory,
  };
}

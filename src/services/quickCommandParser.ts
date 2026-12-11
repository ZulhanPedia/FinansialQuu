import { Category, CategoryIconName, TransactionType, Wallet } from '../types/finance';

export interface ParsedQuickCommand {
  kind: 'transaction' | 'initial_balance';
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

/**
 * Local rule-based Indonesian command parser (100% offline, zero AI / API key).
 * Examples:
 * - "minum kopi 5000 bersama ridwan" -> expense, 5000, title: "Minum kopi", note: "bersama ridwan"
 * - "andi beli kopi 10000 pakai qr" -> expense, 10000, title: "Andi beli kopi", paymentMethod: "QRIS", note: ""
 * - "terima gaji 5jt bulan desember" -> income, 5000000, title: "Terima gaji", note: "bulan desember"
 * - "memindahkan dana dari seabank ke tunai 100.000" -> transfer, 100000, from: SeaBank, to: Tunai
 */
export function parseQuickCommand(
  rawInput: string,
  wallets: Wallet[],
  categories: Category[],
  forcedType?: TransactionType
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

  // 0. Check for "saldo awal <dompet> <nominal>" or "saldo <dompet> <nominal>" shortcut
  const saldoAwalMatch = input.match(/^(?:(?:atur|set)\s+)?saldo\s+(?:awal\s+)?(.+)$/i);
  if (
    saldoAwalMatch &&
    !/\b(?:beli|bayar|makan|minum|jajan|belanja|transfer|tf|kirim|keluar|pindah|memindahkan|pindahkan|mutasi|geser)\b/i.test(
      saldoAwalMatch[1]
    ) &&
    !/\bdari\s+.+?\s+ke\b/i.test(saldoAwalMatch[1])
  ) {
    const body = saldoAwalMatch[1];
    const amtRe = /(?:^|\s)([+-]?\s*(?:rp\.?\s*)?(\d+(?:[.,]\d+)*)\s*(rb|ribu|k|jt|juta|m)?)\b/i;
    const mAmt = amtRe.exec(body);
    const amount = mAmt ? parseAmountToken(mAmt[2], mAmt[3]) : 0;
    const rawWalletName = cleanSpaces(
      mAmt ? `${body.slice(0, mAmt.index)} ${body.slice(mAmt.index + mAmt[0].length)}` : body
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
      title: displayWalletName ? `Saldo Awal ${displayWalletName}` : 'Saldo Awal',
      note: 'Pengaturan saldo awal dompet',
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

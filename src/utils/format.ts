import { Transaction, Wallet } from '../types/finance';

function formatExactCompactUnit(
  abs: number,
  unitValue: number,
  unitSuffix: string,
  prefix: string
): string {
  const whole = Math.floor(abs / unitValue);
  const rem = abs % unitValue;
  if (rem === 0) {
    return `${prefix}Rp ${whole.toLocaleString('id-ID')} ${unitSuffix}`;
  }
  const decDigits = Math.round(Math.log10(unitValue));
  const frac = String(rem).padStart(decDigits, '0').replace(/0+$/, '');
  return `${prefix}Rp ${whole.toLocaleString('id-ID')},${frac} ${unitSuffix}`;
}

export function formatIDR(amount: number, compact = false): string {
  const abs = Math.abs(Math.round(amount));
  const prefix = amount < 0 ? '-' : '';
  if (compact && abs >= 1_000_000_000) {
    return formatExactCompactUnit(abs, 1_000_000_000, 'M', prefix);
  }
  if (compact && abs >= 1_000_000) {
    return formatExactCompactUnit(abs, 1_000_000, 'jt', prefix);
  }
  if (compact && abs >= 1_000) {
    return formatExactCompactUnit(abs, 1_000, 'rb', prefix);
  }
  return `${prefix}Rp ${abs.toLocaleString('id-ID')}`;
}

export function formatShortDate(dateStr: string): string {
  if (!dateStr) return '-';
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${d} ${months[m - 1]} ${y}`;
}

export function formatDayGroupLabel(dateStr: string, referenceDate?: Date): string {
  const now = referenceDate || new Date();
  const todayStr = toISODate(now);
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const yesterdayStr = toISODate(yesterday);

  if (dateStr === todayStr) return 'Hari Ini';
  if (dateStr === yesterdayStr) return 'Kemarin';
  return formatShortDate(dateStr);
}

export function toISODate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function toHHMM(d: Date): string {
  const h = String(d.getHours()).padStart(2, '0');
  const m = String(d.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

export function getCycleRange(referenceDate: Date, paydayStartDay: number): {
  start: string;
  end: string;
  label: string;
  periodKey: string;
} {
  const day = Math.min(Math.max(paydayStartDay, 1), 28);
  const y = referenceDate.getFullYear();
  const m = referenceDate.getMonth();
  const currentDay = referenceDate.getDate();

  let startDate: Date;
  let endDate: Date;

  if (day === 1) {
    startDate = new Date(y, m, 1);
    endDate = new Date(y, m + 1, 0);
  } else if (currentDay >= day) {
    startDate = new Date(y, m, day);
    endDate = new Date(y, m + 1, day - 1);
  } else {
    startDate = new Date(y, m - 1, day);
    endDate = new Date(y, m, day - 1);
  }

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const label = `${startDate.getDate()} ${months[startDate.getMonth()]} – ${endDate.getDate()} ${months[endDate.getMonth()]} ${endDate.getFullYear()}`;
  const periodKey = `${endDate.getFullYear()}-${String(endDate.getMonth() + 1).padStart(2, '0')}`;

  return {
    start: toISODate(startDate),
    end: toISODate(endDate),
    label,
    periodKey,
  };
}

export function computeWalletBalance(wallet: Wallet, transactions: Transaction[]): number {
  let balance = wallet.initialBalance;
  for (const tx of transactions) {
    if (tx.type === 'income' && tx.walletId === wallet.id) {
      balance += tx.amount;
    } else if (tx.type === 'expense' && tx.walletId === wallet.id) {
      balance -= tx.amount;
    } else if (tx.type === 'transfer') {
      if (tx.walletId === wallet.id) {
        balance -= tx.amount;
      }
      if (tx.toWalletId === wallet.id) {
        balance += tx.amount;
      }
    }
  }
  return balance;
}

export function generateId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function monthsRemaining(deadlineStr: string, fromDate = new Date()): number {
  const [y, m, d] = deadlineStr.split('-').map(Number);
  if (!y || !m || !d) return 1;
  const target = new Date(y, m - 1, d);
  const diffMonths = (target.getFullYear() - fromDate.getFullYear()) * 12 + (target.getMonth() - fromDate.getMonth());
  return Math.max(1, diffMonths);
}

export function sanitizeRupiahDigits(raw: string, allowNegative = false): string {
  const trimmed = raw.trim();
  const isNeg = allowNegative && trimmed.startsWith('-');
  let digits = trimmed.replace(/\D/g, '');
  if (digits.length > 1) {
    digits = digits.replace(/^0+/, '') || '0';
  }
  if (!digits && isNeg) return '-';
  return `${isNeg ? '-' : ''}${digits}`;
}

export function formatRupiahInput(rawDigits: string, allowNegative = false): string {
  if (!rawDigits) return '';
  if (rawDigits === '-' && allowNegative) return '-';
  const isNeg = allowNegative && rawDigits.startsWith('-');
  const digits = rawDigits.replace(/\D/g, '');
  if (!digits) return '';
  const num = parseInt(digits, 10);
  if (!Number.isFinite(num)) return '';
  return `${isNeg ? '-' : ''}${num.toLocaleString('id-ID')}`;
}


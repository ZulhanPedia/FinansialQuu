import React from 'react';
import {
  Bell,
  CalendarClock,
  CalendarDays,
  ChevronRight,
  FileSpreadsheet,
  HandCoins,
  PieChart,
  ShieldCheck,
  ShoppingBag,
  Tags,
  Target,
  Wallet,
} from 'lucide-react';
import { MenuId } from '../types/finance';

interface MoreMenuViewProps {
  currentVersion: string;
  notifOfflineCount?: number;
  onNavigate: (menu: MenuId) => void;
}

export const MoreMenuView: React.FC<MoreMenuViewProps> = ({
  currentVersion,
  notifOfflineCount = 0,
  onNavigate,
}) => {
  const sections: {
    title: string;
    items: {
      id: MenuId;
      label: string;
      subtitle: string;
      Icon: React.FC<{ className?: string }>;
      meta?: string;
    }[];
  }[] = [
    {
      title: 'Atur Keuangan',
      items: [
        {
          id: 'wallets',
          label: 'Dompet & Rekening',
          subtitle: 'Bank, dompet digital & transfer cepat',
          Icon: Wallet,
        },
        {
          id: 'calendar',
          label: 'Kalender Keuangan',
          subtitle: 'Arus kas harian, gajian & jatuh tempo',
          Icon: CalendarDays,
        },
        {
          id: 'wishlist',
          label: 'Rencana Belanja',
          subtitle: 'Wishlist & cek kecukupan saldo',
          Icon: ShoppingBag,
        },
        {
          id: 'savings',
          label: 'Tabungan & Target',
          subtitle: 'Pantau target tabungan',
          Icon: Target,
        },
        {
          id: 'budgeting',
          label: 'Batas Pengeluaran',
          subtitle: 'Anggaran belanja bulanan',
          Icon: PieChart,
        },
        {
          id: 'recurring',
          label: 'Tagihan & Gaji Rutin',
          subtitle: 'Jadwal pemasukan & tagihan',
          Icon: CalendarClock,
        },
        {
          id: 'debts',
          label: 'Utang & Piutang',
          subtitle: 'Catat pinjaman & cicilan',
          Icon: HandCoins,
        },
        {
          id: 'categories',
          label: 'Daftar Kategori',
          subtitle: 'Atur kategori transaksi',
          Icon: Tags,
        },
      ],
    },
    {
      title: 'Google Sheets & Pengaturan',
      items: [
        {
          id: 'notification_sync',
          label: 'Baca Notifikasi Otomatis',
          subtitle: 'Auto-catat transfer & cashback via AI',
          Icon: Bell,
          meta: notifOfflineCount > 0 ? `${notifOfflineCount} offline` : undefined,
        },
        {
          id: 'sync_center',
          label: 'Google Sheets',
          subtitle: 'Cadangkan, ambil data & ekspor Excel',
          Icon: FileSpreadsheet,
        },
        {
          id: 'preferences',
          label: 'Pengaturan & PIN',
          subtitle: 'PIN, tema, & backup data',
          Icon: ShieldCheck,
        },
      ],
    },
  ];

  return (
    <div className="space-y-3.5">
      <div>
        <h1 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">Semua Menu</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Kelola dompet, anggaran, Google Sheets &amp; pengaturan
        </p>
      </div>

      {sections.map((section) => (
        <section key={section.title} className="space-y-1.5">
          <h2 className="text-[11px] font-bold text-zinc-500 dark:text-zinc-400 px-1 uppercase tracking-wide">
            {section.title}
          </h2>
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
            {section.items.map(({ id, label, subtitle, Icon, meta }) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className="w-full px-3.5 py-2.5 flex items-center justify-between gap-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {label}
                    </p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate">
                      {subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {meta && (
                    <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
                      {meta}
                    </span>
                  )}
                  <ChevronRight className="w-4 h-4 text-zinc-400" />
                </div>
              </button>
            ))}
          </div>
        </section>
      ))}

      <p className="text-center text-[11px] text-zinc-400 dark:text-zinc-500 pt-1 tabular-nums">
        FinansialQuu v{currentVersion}
      </p>
    </div>
  );
};

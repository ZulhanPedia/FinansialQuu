import React from 'react';
import {
  CalendarClock,
  ChevronRight,
  FileSpreadsheet,
  GitBranch,
  HandCoins,
  PieChart,
  RefreshCw,
  ShieldCheck,
  Tags,
  Target,
  Wallet,
} from 'lucide-react';
import { MenuId } from '../types/finance';

interface MoreMenuViewProps {
  pendingSyncCount: number;
  currentVersion: string;
  hasUpdateAvailable: boolean;
  onNavigate: (menu: MenuId) => void;
}

export const MoreMenuView: React.FC<MoreMenuViewProps> = ({
  pendingSyncCount,
  currentVersion,
  hasUpdateAvailable,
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
      title: 'Atur Keuangan Anda',
      items: [
        {
          id: 'savings',
          label: 'Catatan Tabungan & Target',
          subtitle: 'Catat target tabungan dan pantau perkembangannya',
          Icon: Target,
        },
        {
          id: 'wallets',
          label: 'Dompet & Rekening',
          subtitle: 'Atur saldo awal GoPay, SeaBank, BRI, dan Tunai',
          Icon: Wallet,
        },
        {
          id: 'budgeting',
          label: 'Batas Pengeluaran',
          subtitle: 'Batasi belanja bulanan per kategori supaya tidak boros',
          Icon: PieChart,
        },
        {
          id: 'recurring',
          label: 'Tagihan & Gaji Rutin',
          subtitle: 'Pengingat gaji, kos, WiFi & tagihan bulanan',
          Icon: CalendarClock,
        },
        {
          id: 'debts',
          label: 'Utang & Piutang',
          subtitle: 'Catat pinjaman dan pembayaran cicilan',
          Icon: HandCoins,
        },
        {
          id: 'categories',
          label: 'Daftar Kategori',
          subtitle: 'Tambah atau atur kategori belanja dan pemasukan',
          Icon: Tags,
        },
      ],
    },
    {
      title: 'Cadangan, Keamanan & Update',
      items: [
        {
          id: 'sync_center',
          label: 'Simpan ke Google Sheets',
          subtitle: 'Kirim atau ambil catatan keuangan dari Google Sheets',
          Icon: RefreshCw,
          meta: pendingSyncCount > 0 ? `${pendingSyncCount} belum dikirim` : 'Aman',
        },
        {
          id: 'spreadsheet_setup',
          label: 'Hubungkan Google Sheets',
          subtitle: 'Cara menyambungkan aplikasi ke Google Sheets pribadi',
          Icon: FileSpreadsheet,
        },
        {
          id: 'preferences',
          label: 'Pengaturan & PIN',
          subtitle: 'Kunci PIN, tanggal awal bulan, tampilan & simpan cadangan',
          Icon: ShieldCheck,
        },
        {
          id: 'app_update',
          label: 'Update Aplikasi',
          subtitle: 'Cek versi terbaru, lihat catatan & pasang pembaruan',
          Icon: GitBranch,
          meta: hasUpdateAvailable ? 'Update tersedia' : `v${currentVersion}`,
        },
      ],
    },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">Semua Menu</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Pilih fitur untuk mencatat keuangan, menyimpan cadangan, atau memperbarui aplikasi
        </p>
      </div>

      {sections.map((section) => (
        <section key={section.title} className="space-y-2">
          <h2 className="text-xs font-bold text-zinc-500 dark:text-zinc-400 px-1">
            {section.title}
          </h2>
          <div className="rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 divide-y divide-zinc-100 dark:divide-zinc-800 overflow-hidden">
            {section.items.map(({ id, label, subtitle, Icon, meta }) => (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                className="w-full px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-zinc-50 dark:hover:bg-zinc-800/50 transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                    <Icon className="w-5 h-5" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      {label}
                    </p>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                      {subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {meta && (
                    <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 tabular-nums">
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
    </div>
  );
};

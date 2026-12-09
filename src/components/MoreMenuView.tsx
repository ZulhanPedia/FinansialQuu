import React, { useState } from 'react';
import {
  CalendarClock,
  ChevronRight,
  Download,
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
import { isPreviewWebEnvironment } from '../services/githubUpdater';
import { MenuId } from '../types/finance';

interface MoreMenuViewProps {
  pendingSyncCount: number;
  currentVersion: string;
  hasUpdateAvailable: boolean;
  onNavigate: (menu: MenuId) => void;
  onDownloadZip?: () => Promise<void> | void;
}

export const MoreMenuView: React.FC<MoreMenuViewProps> = ({
  pendingSyncCount,
  currentVersion,
  hasUpdateAvailable,
  onNavigate,
  onDownloadZip,
}) => {
  const [downloadingZip, setDownloadingZip] = useState(false);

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

  const showZipCard = isPreviewWebEnvironment() && Boolean(onDownloadZip);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-100">Semua Menu</h1>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Pilih fitur untuk mencatat keuangan, menyimpan cadangan, atau memperbarui aplikasi
        </p>
      </div>

      {showZipCard && onDownloadZip && (
        <div className="rounded-2xl bg-blue-50/90 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-900/60 p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
              File ZIP Proyek (Push ke GitHub)
            </p>
            <p className="text-xs text-zinc-600 dark:text-zinc-300 mt-0.5">
              Unduh seluruh kode aplikasi siap push ke GitHub ZulhanPedia/FinansialQuu untuk build APK Android 10+.
            </p>
          </div>
          <button
            type="button"
            disabled={downloadingZip}
            onClick={async () => {
              setDownloadingZip(true);
              try {
                await onDownloadZip();
              } finally {
                setDownloadingZip(false);
              }
            }}
            className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            {downloadingZip ? 'Menyiapkan ZIP...' : 'Unduh File ZIP'}
          </button>
        </div>
      )}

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

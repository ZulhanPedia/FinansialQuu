import React, { useState } from 'react';
import { Download, FolderArchive } from 'lucide-react';
import { isPreviewWebEnvironment } from '../services/githubUpdater';

interface PreviewZipTopBarProps {
  onNotify?: (message: string) => void;
}

export const PreviewZipTopBar: React.FC<PreviewZipTopBarProps> = ({ onNotify }) => {
  const [downloading, setDownloading] = useState(false);

  if (import.meta.env.VITE_BUILD_TARGET === 'apk' || !isPreviewWebEnvironment()) {
    return null;
  }

  const handleDownload = async () => {
    if (import.meta.env.VITE_BUILD_TARGET === 'apk') return;
    setDownloading(true);
    try {
      const { downloadTermuxGitHubBundle } = await import('../services/apkPackageExporter');
      await downloadTermuxGitHubBundle();
      onNotify?.('File ZIP proyek berhasil diunduh!');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Gagal membuat file ZIP.');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="w-full bg-blue-600 text-white border-b border-blue-700/80 px-4 py-2 flex flex-wrap items-center justify-between gap-2 z-50">
      <div className="flex items-center gap-2 min-w-0">
        <FolderArchive className="w-4 h-4 text-blue-100 shrink-0" />
        <p className="text-xs font-medium truncate">
          Mode Preview Web — Unduh paket ZIP proyek untuk push ke GitHub Actions (APK Android 10+)
        </p>
      </div>
      <button
        type="button"
        disabled={downloading}
        onClick={handleDownload}
        className="px-3 py-1.5 rounded-lg bg-white text-blue-700 hover:bg-blue-50 disabled:opacity-60 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 shadow-2xs"
      >
        <Download className="w-3.5 h-3.5" />
        {downloading ? 'Menyiapkan ZIP...' : 'Unduh File ZIP'}
      </button>
    </div>
  );
};

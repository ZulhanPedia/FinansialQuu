import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const isApkBuild = process.env.VITE_BUILD_TARGET === 'apk';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    ...(!isApkBuild
      ? [
          VitePWA({
            registerType: 'autoUpdate',
            includeAssets: ['icon.svg', 'apple-touch-icon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
            manifest: {
              id: '/',
              name: 'FinansialQuu — Catatan Keuangan & Tabungan',
              short_name: 'FinansialQuu',
              description: 'Aplikasi pencatat keuangan pribadi, scan struk offline, dan sinkronisasi Google Spreadsheet di perangkat Anda.',
              theme_color: '#2563EB',
              background_color: '#ECEEF1',
              display: 'standalone',
              start_url: '/',
              scope: '/',
              icons: [
                { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
                { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
              ]
            },
            workbox: {
              maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
              globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}']
            }
          })
        ]
      : []),
    {
      name: 'copy-unbundled-src-assets',
      apply: 'build',
      closeBundle(error) {
        if (error) return;
        const distDir = path.resolve(__dirname, 'dist');
        const srcAssets = path.resolve(__dirname, 'src/assets');
        const distAssets = path.resolve(distDir, 'src/assets');
        if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
          fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
        }
        if (isApkBuild && fs.existsSync(distDir)) {
          const cleanupSw = [
            'self.addEventListener("install", () => self.skipWaiting());',
            'self.addEventListener("activate", (event) => {',
            '  event.waitUntil(',
            '    caches.keys()',
            '      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))',
            '      .then(() => self.registration.unregister())',
            '      .then(() => self.clients.matchAll())',
            '      .then((clients) => clients.forEach((c) => c.navigate(c.url)))',
            '  );',
            '});'
          ].join('\n') + '\n';
          fs.writeFileSync(path.join(distDir, 'sw.js'), cleanupSw, 'utf8');
        }
      }
    }
  ],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.')
    }
  }
});

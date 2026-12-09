import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { isPreviewWebEnvironment } from './services/githubUpdater';

// Ensure native Capacitor APK WebView never stays stuck on stale PWA Service Worker caches across APK updates
if (typeof window !== 'undefined' && !isPreviewWebEnvironment()) {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((regs) => Promise.all(regs.map((r) => r.unregister())))
      .catch(() => {});
  }
  if ('caches' in window) {
    caches
      .keys()
      .then((keys) => Promise.all(keys.map((k) => caches.delete(k))))
      .catch(() => {});
  }
}

createRoot(document.getElementById('root')!).render(<App />);

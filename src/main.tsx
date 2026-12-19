import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { LanguageProvider } from './i18n/LanguageContext';

const isNativeApkWebView =
  typeof window !== 'undefined' &&
  (Boolean((window as unknown as { AuraNativeAndroid?: unknown }).AuraNativeAndroid) ||
    Boolean(
      (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor?.isNativePlatform?.()
    ) ||
    (window.location.hostname === 'localhost' && /; wv\)/i.test(navigator.userAgent)));

const isElectronApp =
  typeof window !== 'undefined' &&
  (Boolean(window.AuraWinNative?.isWindowsExe) || window.location.protocol === 'app:');

// Inside Capacitor Android APK or Electron, never cache local bundle with a PWA Service Worker
// (otherwise in-place APK updates keep serving the previous APK's cached index.html).
if (typeof window !== 'undefined') {
  if (isNativeApkWebView || isElectronApp) {
    if ('serviceWorker' in navigator) {
      const hadController = Boolean(navigator.serviceWorker.controller);
      navigator.serviceWorker
        .getRegistrations()
        .then(async (regs) => {
          if (regs.length > 0) {
            await Promise.all(regs.map((reg) => reg.unregister()));
          }
          if ('caches' in window) {
            const keys = await caches.keys();
            await Promise.all(keys.map((key) => caches.delete(key)));
          }
          if (hadController && !sessionStorage.getItem('aura_apk_sw_cleared')) {
            sessionStorage.setItem('aura_apk_sw_cleared', '1');
            window.location.reload();
          }
        })
        .catch(() => {});
    }
  } else if (import.meta.env.PROD) {
    // Register PWA service worker for production web & WebAPK builds only
    registerSW({ immediate: true });
  }
}

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>
);

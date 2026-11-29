import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { registerSW } from 'virtual:pwa-register';
import { LanguageProvider } from './i18n/LanguageContext';

// Register PWA service worker for web & WebAPK (skip inside Electron desktop app://)
if (
  typeof window !== 'undefined' &&
  !window.AuraWinNative?.isWindowsExe &&
  window.location.protocol !== 'app:'
) {
  registerSW({ immediate: true });
}

createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>
);

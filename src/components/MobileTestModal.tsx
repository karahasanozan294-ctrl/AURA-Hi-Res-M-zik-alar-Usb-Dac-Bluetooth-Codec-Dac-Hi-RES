import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  Globe,
  KeyRound,
  MoreVertical,
  Package,
  PlaySquare,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Terminal,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface MobileTestModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const MobileTestModal: React.FC<MobileTestModalProps> = ({
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'playstore_apk' | 'webapk' | 'native_cli'>('playstore_apk');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [sha256Input, setSha256Input] = useState<string>('');
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const publicSharedUrl = 'https://ais-pre-p2mj6ujiauv62ctqrhicfj-978613712952.europe-west2.run.app';
  const manifestUrl = `${publicSharedUrl}/manifest.webmanifest`;
  const privacyPolicyUrl = `${publicSharedUrl}/privacy.html`;
  const pwabuilderLaunchUrl = `https://www.pwabuilder.com/reportcard?site=${encodeURIComponent(publicSharedUrl)}`;
  const playConsoleUrl = 'https://play.google.com/console';
  const internalAppSharingUrl = 'https://play.google.com/console/internal-app-sharing';
  const testerEmail = 'karahasanozan294@gmail.com';

  useEffect(() => {
    if (!isOpen) return;

    QRCode.toDataURL(publicSharedUrl, {
      width: 280,
      margin: 1.5,
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error('QR code generation error:', err));
  }, [isOpen]);

  if (!isOpen) return null;

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2200);
    } catch {
      // Fallback ignored
    }
  };

  const bubblewrapCommands = `npm i -g @bubblewrap/cli
bubblewrap init --manifest=${manifestUrl}
bubblewrap build`;

  const capacitorCommands = `npm install
npm run build
npm install @capacitor/core @capacitor/cli @capacitor/android
npx cap init "AURA Hi RES Müzik Çalar" "app.aurasub.hiresplayer" --web-dir=dist
npx cap add android
npx cap sync android
cd android && ./gradlew assembleDebug bundleRelease`;

  const windowsExeCommands = `npm install
ELECTRON_BUILD=true npm run build
npm install --no-save electron electron-builder png-to-ico
npx electron-builder --win --x64 --config electron-builder.yml`;

  const cleanFingerprint = sha256Input.trim() || 'PLAY_CONSOLE_SHA256_PARMAK_IZINI_BURAYA_YAPISTIRIN';

  const assetLinksJson = JSON.stringify(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: 'app.aurasub.hiresplayer',
          sha256_cert_fingerprints: [cleanFingerprint],
        },
      },
    ],
    null,
    2
  );

  const handleDownloadJson = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDownloadTwaManifest = () => {
    const manifestObj = {
      packageId: 'app.aurasub.hiresplayer',
      host: 'ais-pre-p2mj6ujiauv62ctqrhicfj-978613712952.europe-west2.run.app',
      name: 'AURA Hi RES Müzik Çalar',
      launcherName: 'AURA Hi RES',
      display: 'standalone',
      themeColor: '#111113',
      backgroundColor: '#111113',
      enableNotifications: true,
      startUrl: '/',
      iconUrl: `${publicSharedUrl}/pwa-512x512.png`,
      maskableIconUrl: `${publicSharedUrl}/pwa-maskable-512x512.png`,
      appVersionName: '1.0.0',
      appVersionCode: 1,
      webManifestUrl: manifestUrl,
      minSdkVersion: 21,
      orientation: 'portrait',
    };
    handleDownloadJson('twa-manifest.json', JSON.stringify(manifestObj, null, 2));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="bg-neutral-900 border border-neutral-800 rounded-3xl max-w-2xl w-full p-5 sm:p-7 shadow-2xl relative flex flex-col gap-5 max-h-[92vh] overflow-y-auto text-neutral-100">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute right-5 top-5 p-2 rounded-xl text-neutral-400 hover:text-neutral-100 hover:bg-neutral-800 transition-colors"
          aria-label="Kapat"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Title */}
        <div className="flex items-center gap-3 pr-8">
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0">
            <PlaySquare className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-neutral-100">
              Google Play Store & Android APK Oluşturucu
            </h2>
            <p className="text-xs text-neutral-400">
              Play Console için imzalı .AAB / .APK paketi üretin, Asset Links ve Gizlilik Politikası bilgilerini alın
            </p>
          </div>
        </div>

        {/* Tab Selection */}
        <div className="flex flex-col sm:flex-row p-1 bg-neutral-950 rounded-xl border border-neutral-800 text-xs font-semibold gap-1">
          <button
            onClick={() => setActiveTab('playstore_apk')}
            className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'playstore_apk'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <PlaySquare className="w-3.5 h-3.5" />
            <span>1. Play Store (.AAB & .APK)</span>
          </button>
          <button
            onClick={() => setActiveTab('webapk')}
            className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'webapk'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>2. Telefona Anında Kur (QR)</span>
          </button>
          <button
            onClick={() => setActiveTab('native_cli')}
            className={`flex-1 py-2 px-3 rounded-lg transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'native_cli'
                ? 'bg-amber-400 text-neutral-950 font-bold shadow-sm'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>3. APK &amp; Windows .EXE Derle</span>
          </button>
        </div>

        {/* ============================================================ */}
        {/* TAB 1: GOOGLE PLAY STORE AAB & APK WORKFLOW                  */}
        {/* ============================================================ */}
        {activeTab === 'playstore_apk' && (
          <div className="flex flex-col gap-4 text-xs">
            {/* Hero Launcher */}
            <div className="bg-gradient-to-br from-emerald-500/15 via-neutral-950 to-neutral-950 border border-emerald-500/40 p-4 sm:p-5 rounded-2xl flex flex-col gap-3.5">
              <div className="flex items-start gap-3">
                <ShieldCheck className="w-6 h-6 text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-sm font-bold text-neutral-100">
                    Play Store'dan İnceleme Beklemeden Doğrudan Telefonda Test Edin
                  </h3>
                  <p className="text-neutral-300 text-[11px] leading-relaxed mt-1">
                    <strong>PWABuilder</strong> ile 1 dakikada hem Play Console için <strong>.AAB</strong> hem de telefonunuza doğrudan kurabileceğiniz imzalı <strong>.APK</strong> üretin. Google Play Console'un <strong>Dahili Uygulama Paylaşımı (Internal App Sharing)</strong> veya <strong>Dahili Test</strong> özelliğiyle hiçbir Google onay süresi beklemeden Play Store üzerinden APK'nızı telefonunuza indirebilirsiniz.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <a
                  href={pwabuilderLaunchUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-[11px] flex items-center justify-center gap-1.5 transition-all shadow-lg shadow-amber-500/20"
                >
                  <Download className="w-3.5 h-3.5 shrink-0" />
                  <span>1. .AAB & .APK Üret</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>

                <a
                  href={internalAppSharingUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 font-bold text-[11px] flex items-center justify-center gap-1.5 border border-emerald-500/40 transition-colors"
                >
                  <PlaySquare className="w-3.5 h-3.5 shrink-0" />
                  <span>2. Anında Test Paylaşımı</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>

                <a
                  href={playConsoleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2.5 px-3 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-100 font-semibold text-[11px] flex items-center justify-center gap-1.5 border border-neutral-700 transition-colors"
                >
                  <PlaySquare className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>3. Play Console</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              </div>
            </div>

            {/* Play Console Mandatory URLs & Metadata */}
            <div className="bg-neutral-950/80 border border-neutral-800 p-4 rounded-2xl flex flex-col gap-3">
              <span className="font-bold text-neutral-200 text-xs uppercase tracking-wider">
                Play Console & Test Bilgileri (Tek Tıkla Kopyala):
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-[11px]">
                <div className="bg-neutral-900/90 p-2.5 rounded-xl border border-neutral-800 flex items-center justify-between gap-2">
                  <div className="overflow-hidden">
                    <span className="text-neutral-500 block text-[10px]">Paket Kimliği (Package ID)</span>
                    <code className="text-amber-300 font-mono truncate block">app.aurasub.hiresplayer</code>
                  </div>
                  <button
                    onClick={() => handleCopy('app.aurasub.hiresplayer', 'pkg')}
                    className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 shrink-0"
                    title="Kopyala"
                  >
                    {copiedKey === 'pkg' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="bg-neutral-900/90 p-2.5 rounded-xl border border-neutral-800 flex items-center justify-between gap-2">
                  <div className="overflow-hidden">
                    <span className="text-neutral-500 block text-[10px]">Test Kullanıcı E-postası</span>
                    <code className="text-cyan-300 font-mono truncate block">{testerEmail}</code>
                  </div>
                  <button
                    onClick={() => handleCopy(testerEmail, 'email')}
                    className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 shrink-0"
                    title="E-postayı Kopyala"
                  >
                    {copiedKey === 'email' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>

                <div className="bg-neutral-900/90 p-2.5 rounded-xl border border-neutral-800 flex items-center justify-between gap-2">
                  <div className="overflow-hidden">
                    <span className="text-neutral-500 block text-[10px]">Gizlilik Politikası URL</span>
                    <code className="text-emerald-300 font-mono truncate block">{privacyPolicyUrl}</code>
                  </div>
                  <button
                    onClick={() => handleCopy(privacyPolicyUrl, 'privacy')}
                    className="p-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-300 shrink-0"
                    title="Gizlilik Politikası Linkini Kopyala"
                  >
                    {copiedKey === 'privacy' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </div>
            </div>

            {/* Step-by-Step Direct Phone Testing via Play Store */}
            <div className="bg-neutral-950/80 border border-neutral-800 p-4 rounded-2xl flex flex-col gap-3">
              <span className="font-bold text-neutral-200 text-xs uppercase tracking-wider">
                Adım Adım Play Store Üzerinden Telefonunuzda Anında Test:
              </span>
              <ol className="list-decimal list-inside space-y-2 text-[11px] text-neutral-300 leading-relaxed">
                <li>
                  <strong>Paket Oluşturma:</strong> Yukarıdaki <strong>"1. .AAB & .APK Üret"</strong> butonuna tıklayın &rarr; <strong>Package for stores &rarr; Android &rarr; Generate</strong> deyin ve zip'i indirin.
                </li>
                <li>
                  <strong>En Hızlı Yol (Dahili Uygulama Paylaşımı — Form Gerektirmez):</strong> <strong>"2. Anında Test Paylaşımı"</strong> linkine girin, zip içinden çıkan <code>.aab</code> dosyasını sürükleyip bırakın ve test kullanıcısı olarak <code>{testerEmail}</code> adresini ekleyin. Play Store size anında telefonda açılabilir bir indirme linki verir!
                </li>
                <li>
                  <strong>Telefonunuzda Play Store Geliştirici Modunu Açın:</strong> Telefonunuzda Google Play Store uygulamasını açın &rarr; Sağ üst profil simgesi &rarr; <strong>Ayarlar &gt; Hakkında</strong> &rarr; <em>"Play Store sürümü"</em> yazısına 7 kez dokunun &rarr; <strong>Dahili uygulama paylaşımı</strong> seçeneğini aktif edin, ardından Play Console'un verdiği linke tıklayıp doğrudan Play Store'dan kurun.
                </li>
                <li>
                  <strong>Alternatif (Dahili Test / Internal Testing):</strong> Play Console'da uygulamanızı oluşturup <strong>Test Etme &gt; Dahili Test</strong> kanalına <code>.aab</code> dosyasını yükleyip kendi Gmail'inizi eklerseniz yine Google onayı beklemeden 1–2 dakikada Play Store üzerinden test edebilirsiniz.
                </li>
              </ol>
            </div>

            {/* SHA-256 Digital Asset Links Generator */}
            <div className="bg-neutral-950/90 border border-neutral-800 p-4 rounded-2xl flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-neutral-100 text-xs flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-amber-400" />
                  <span>Play Store Tarayıcı Çubuğunu Kaldırma (assetlinks.json)</span>
                </span>
                <button
                  onClick={handleDownloadTwaManifest}
                  className="px-2.5 py-1 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 flex items-center gap-1 text-[10px] font-semibold"
                >
                  <FileCode2 className="w-3 h-3 text-amber-400" />
                  <span>twa-manifest.json</span>
                </button>
              </div>
              <p className="text-[11px] text-neutral-400 leading-relaxed">
                Play Console &rarr; <strong>Kurulum &gt; Uygulama İmzalama (App Integrity)</strong> sayfasındaki <strong>SHA-256 sertifika parmak izini</strong> aşağıya girerek tam ekran doğrulama (<code>/.well-known/assetlinks.json</code>) dosyasını oluşturabilirsiniz:
              </p>
              <input
                type="text"
                value={sha256Input}
                onChange={(e) => setSha256Input(e.target.value)}
                placeholder="Örn: 14:6D:E9:83:C5:73:06:50:D8:EE:B9:95:2F:34:FC:64..."
                className="w-full bg-neutral-900 border border-neutral-700 rounded-xl px-3 py-2 text-[11px] font-mono text-amber-300 placeholder:text-neutral-600 focus:outline-none focus:border-amber-400"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => handleCopy(assetLinksJson, 'assetlinks')}
                  className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-[11px] font-semibold flex items-center gap-1.5"
                >
                  {copiedKey === 'assetlinks' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-amber-400" />}
                  <span>{copiedKey === 'assetlinks' ? 'assetlinks.json Kopyalandı' : 'assetlinks.json Kopyala'}</span>
                </button>
                <button
                  onClick={() => handleDownloadJson('assetlinks.json', assetLinksJson)}
                  className="px-3 py-1.5 rounded-lg bg-amber-400/15 hover:bg-amber-400/25 text-amber-300 border border-amber-400/30 text-[11px] font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>assetlinks.json İndir</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 2: INSTANT PHONE INSTALL (WebAPK + QR + iOS)             */}
        {/* ============================================================ */}
        {activeTab === 'webapk' && (
          <div className="flex flex-col gap-4 text-xs">
            {isInstalled ? (
              <div className="bg-emerald-500/15 border border-emerald-500/40 p-4 rounded-2xl flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-400 shrink-0" />
                <div>
                  <div className="font-bold text-emerald-300 text-sm">
                    AURA Hi RES Müzik Çalar Zaten Uygulama Olarak Kurulu!
                  </div>
                  <p className="text-[11px] text-emerald-200/80 mt-0.5">
                    Şu anda bağımsız tam ekran (Standalone) modunda çalışıyorsunuz.
                  </p>
                </div>
              </div>
            ) : isInstallable ? (
              <div className="bg-gradient-to-r from-amber-500/20 via-amber-500/10 to-transparent p-4 rounded-2xl border border-amber-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Sparkles className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <div className="text-xs font-bold text-neutral-100">
                      Cihazınız Anında WebAPK Kurulumuna Hazır
                    </div>
                    <div className="text-[11px] text-neutral-400">
                      Zip indirmeden tek dokunuşla Android sistemine APK olarak yükleyin.
                    </div>
                  </div>
                </div>
                <button
                  onClick={install}
                  className="px-4 py-2.5 text-xs font-bold bg-amber-400 hover:bg-amber-300 text-neutral-950 rounded-xl shrink-0 transition-colors shadow-md shadow-amber-500/20"
                >
                  📲 Şimdi Telefona Yükle
                </button>
              </div>
            ) : isIOS ? (
              <div className="bg-neutral-950 border border-amber-500/30 p-4 rounded-2xl flex flex-col gap-2">
                <span className="font-bold text-amber-400 text-xs">
                  iPhone / iPad (iOS Safari) Kurulumu:
                </span>
                <p className="text-[11px] text-neutral-300 leading-relaxed">
                  1. Safari alt çubuğundaki <strong>Paylaş (Share)</strong> simgesine dokunun.<br />
                  2. Aşağı kaydırıp <strong>"Ana Ekrana Ekle" (Add to Home Screen)</strong> seçeneğine dokunun.
                </p>
              </div>
            ) : null}

            {/* QR Code + Direct Link */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 bg-neutral-950/80 border border-neutral-800 p-4 rounded-2xl items-center">
              <div className="sm:col-span-5 flex flex-col items-center gap-2">
                <div className="bg-white p-2.5 rounded-xl shadow-lg">
                  {qrDataUrl ? (
                    <img src={qrDataUrl} alt="AURA Hi RES Müzik Çalar QR Kod" className="w-36 h-36 block rounded-lg" />
                  ) : (
                    <div className="w-36 h-36 flex items-center justify-center text-neutral-800 text-xs font-mono">
                      Hazırlanıyor...
                    </div>
                  )}
                </div>
                <span className="text-[10px] text-neutral-400 text-center">
                  Kamera ile okutun ve Chrome'da açın
                </span>
              </div>

              <div className="sm:col-span-7 flex flex-col gap-2.5">
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-900 border border-neutral-800">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    1
                  </span>
                  <p className="text-[11px] text-neutral-300">
                    QR kodu telefonunuzda okutun veya linki <strong>Google Chrome</strong> ile açın.
                  </p>
                </div>
                <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-neutral-900 border border-neutral-800">
                  <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-400 font-bold flex items-center justify-center shrink-0 text-[11px]">
                    2
                  </span>
                  <p className="text-[11px] text-neutral-300">
                    Sağ üstteki <MoreVertical className="w-3 h-3 inline text-amber-400" /> menüden <strong>"Uygulamayı Yükle"</strong> seçeneğine basın. Android otomatik WebAPK oluşturup kurar.
                  </p>
                </div>

                <div className="flex items-center gap-2 bg-neutral-900 border border-neutral-800 rounded-xl p-1.5 pl-3 mt-1">
                  <input
                    type="text"
                    readOnly
                    value={publicSharedUrl}
                    className="bg-transparent text-[11px] font-mono text-neutral-300 w-full outline-none select-all"
                  />
                  <button
                    onClick={() => handleCopy(publicSharedUrl, 'link2')}
                    className="px-2.5 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-neutral-950 font-bold text-[11px] shrink-0"
                  >
                    {copiedKey === 'link2' ? 'Kopyalandı' : 'Kopyala'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================ */}
        {/* TAB 3: GITHUB CLOUD APK BUILDER & LOCAL CLI                  */}
        {/* ============================================================ */}
        {activeTab === 'native_cli' && (
          <div className="flex flex-col gap-4 text-xs">
            {/* GitHub Actions Ready Banner */}
            <div className="bg-emerald-500/10 border border-emerald-500/30 p-4 rounded-2xl flex flex-col gap-3">
              <div className="flex items-start gap-3">
                <Globe className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                <div className="leading-relaxed">
                  <span className="font-bold text-emerald-300 block text-sm">
                    GitHub ile Bilgisayarsız Doğrudan .APK &amp; Windows .EXE Üretimi Hazır!
                  </span>
                  <p className="text-emerald-200/80 text-[11px] mt-1">
                    Projenizde hem Android için <code>.github/workflows/build-apk.yml</code> hem de Windows PC (10/11 64-Bit) için <code>.github/workflows/build-windows-exe.yml</code> tanımlıdır. GitHub'a aktardığınızda bulut sunucular hem <strong><code>AURA-Hi-RES-Muzik-Calar.apk</code></strong> hem de Windows için <strong><code>AURA-Hi-RES-Muzik-Calar-Setup.exe</code></strong> ve <strong><code>AURA-Hi-RES-Muzik-Calar-Portable.exe</code></strong> dosyalarını otomatik derler.
                  </p>
                </div>
              </div>

              <div className="bg-neutral-950/70 border border-emerald-500/20 rounded-xl p-3 text-[11px] text-neutral-300 space-y-1.5">
                <div className="font-bold text-neutral-100">GitHub Releases'dan İndirme Adımları:</div>
                <ol className="list-decimal list-inside space-y-1">
                  <li>AI Studio sağ üst menüden projeyi <strong>GitHub'a Aktar (Push to GitHub)</strong> veya ZIP olarak yükleyin.</li>
                  <li>GitHub'da <strong>Actions</strong> sekmesinde Android APK (~2 dk) ve Windows EXE (~3 dk) işlerinin tamamlanmasını bekleyin.</li>
                  <li><strong>Releases</strong> sayfasından Android için <code>.apk</code>, Windows bilgisayarınız için <code>AURA-Hi-RES-Muzik-Calar-Setup.exe</code> (kurulumlu) veya <code>Portable.exe</code> (kurulumsuz) dosyasını indirip çalıştırın. Sonraki tüm yeni sürümler veri kaybı olmadan doğrudan üzerine güncellenir.</li>
                </ol>
              </div>
            </div>

            {/* Option W: Windows EXE Electron Desktop Build */}
            <div className="bg-neutral-950/80 border border-neutral-800 p-4 rounded-2xl flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-neutral-100 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  Windows PC (.EXE Setup &amp; Portable) Yerel Derleme
                </span>
                <button
                  onClick={() => handleCopy(windowsExeCommands, 'winexe')}
                  className="flex items-center gap-1 text-[10px] text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded border border-emerald-500/30 hover:bg-emerald-500/20"
                >
                  {copiedKey === 'winexe' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'winexe' ? 'Kopyalandı' : 'Komutları Kopyala'}</span>
                </button>
              </div>
              <pre className="bg-neutral-900 p-3 rounded-xl font-mono text-[10px] text-neutral-300 overflow-x-auto border border-neutral-800 leading-relaxed">
                {windowsExeCommands}
              </pre>
            </div>

            {/* Option A: Standalone Offline Capacitor APK & AAB */}
            <div className="bg-neutral-950/80 border border-neutral-800 p-4 rounded-2xl flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-neutral-100 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-cyan-400" />
                  Capacitor ile Native Offline .APK & Play Store .AAB Derleme
                </span>
                <button
                  onClick={() => handleCopy(capacitorCommands, 'cap')}
                  className="flex items-center gap-1 text-[10px] text-cyan-400 bg-cyan-500/10 px-2.5 py-1 rounded border border-cyan-500/30 hover:bg-cyan-500/20"
                >
                  {copiedKey === 'cap' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'cap' ? 'Kopyalandı' : 'Komutları Kopyala'}</span>
                </button>
              </div>
              <pre className="bg-neutral-900 p-3 rounded-xl font-mono text-[10px] text-neutral-300 overflow-x-auto border border-neutral-800 leading-relaxed">
                {capacitorCommands}
              </pre>
            </div>

            {/* Option B: Bubblewrap TWA CLI */}
            <div className="bg-neutral-950/80 border border-neutral-800 p-4 rounded-2xl flex flex-col gap-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-neutral-100 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-amber-400" />
                  Google Resmi Bubblewrap CLI (.AAB / .APK)
                </span>
                <button
                  onClick={() => handleCopy(bubblewrapCommands, 'bw')}
                  className="flex items-center gap-1 text-[10px] text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded border border-amber-500/30 hover:bg-amber-500/20"
                >
                  {copiedKey === 'bw' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedKey === 'bw' ? 'Kopyalandı' : 'Komutları Kopyala'}</span>
                </button>
              </div>
              <pre className="bg-neutral-900 p-3 rounded-xl font-mono text-[10px] text-neutral-300 overflow-x-auto border border-neutral-800 leading-relaxed">
                {bubblewrapCommands}
              </pre>
            </div>
          </div>
        )}

        <button
          onClick={onClose}
          className="w-full py-2.5 rounded-xl bg-neutral-800 hover:bg-neutral-700 text-neutral-200 text-xs font-semibold transition-colors"
        >
          Kapat
        </button>
      </div>
    </div>
  );
};

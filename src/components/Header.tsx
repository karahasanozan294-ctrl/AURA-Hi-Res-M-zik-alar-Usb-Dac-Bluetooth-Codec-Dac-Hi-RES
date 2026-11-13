import React, { useRef, useState } from 'react';
import {
  Check,
  Disc3,
  FolderPlus,
  FolderSearch,
  HelpCircle,
  Maximize,
  Minimize,
  Settings,
  Share2,
  Smartphone,
  WifiOff,
} from 'lucide-react';

interface HeaderProps {
  onAddFiles: (files: FileList) => void;
  activeSection: string;
  onNavigate: (section: string) => void;
  onOpenHelp: () => void;
  onOpenMobileTest: () => void;
  onOpenScanner: () => void;
  onOpenSettings: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isOffline: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onAddFiles,
  activeSection,
  onNavigate,
  onOpenHelp,
  onOpenMobileTest,
  onOpenScanner,
  onOpenSettings,
  isFullscreen,
  onToggleFullscreen,
  isOffline,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleShareClick = async () => {
    const shareUrl = 'https://ais-pre-p2mj6ujiauv62ctqrhicfj-978613712952.europe-west2.run.app';
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(shareUrl);
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      } catch {}
    }
    onOpenMobileTest();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onAddFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <header className="flex items-center justify-between gap-2 sm:gap-6 px-3 sm:px-6 py-2 sm:py-3 border-b-2 border-[#f2efeb]/20 bg-[#111113]/95 sticky top-0 z-40 backdrop-blur-md w-full max-w-full overflow-hidden">
      {/* Zone 1: Industrial Brand Wordmark */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        <a href="/" className="flex flex-col group">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div className="w-3.5 h-3.5 sm:w-4 sm:h-4 bg-amber-400 text-[#111113] flex items-center justify-center font-syne font-black text-[8px] sm:text-[9px] leading-none">
              ■
            </div>
            <h1 className="font-syne text-base sm:text-lg font-extrabold tracking-tight text-[#f2efeb] group-hover:text-amber-400 transition-colors">
              AURASUB
            </h1>
          </div>
          <span className="label-industrial text-[8px] sm:text-[9px] tracking-[0.15em] sm:tracking-[0.2em] mt-0.5">
            HI-RES DAC SYSTEM
          </span>
        </a>
        {isOffline && (
          <span className="flex items-center gap-1 font-mono-numbers text-[9px] sm:text-[10px] text-amber-400 bg-amber-500/10 px-1.5 py-0.5 border border-amber-500/30">
            <WifiOff className="w-2.5 h-2.5" />
            <span>OFFLINE</span>
          </span>
        )}
      </div>

      {/* Zone 2: Navigation Links (Clean, Uncluttered: Player, Playlist, Settings) */}
      <nav className="hidden md:flex items-center gap-6 text-xs font-medium">
        <button
          onClick={() => onNavigate('player')}
          className={`label-industrial transition-colors cursor-pointer ${
            activeSection === 'player' ? 'text-amber-400 font-bold !text-amber-400' : 'hover:text-[#f2efeb]'
          }`}
        >
          Ana Oynatıcı
        </button>
        <button
          onClick={() => onNavigate('playlist')}
          className={`label-industrial transition-colors cursor-pointer ${
            activeSection === 'playlist' ? 'text-amber-400 font-bold !text-amber-400' : 'hover:text-[#f2efeb]'
          }`}
        >
          Çalma Listesi
        </button>
        <button
          onClick={onOpenSettings}
          className="label-industrial text-[#f2efeb]/70 hover:text-amber-400 transition-colors cursor-pointer flex items-center gap-1.5"
        >
          <Settings className="w-3.5 h-3.5 text-amber-400" />
          <span>Tüm Ayarlar</span>
        </button>
      </nav>

      {/* Zone 3: Industrial Action Controls (Mobile Fluid) */}
      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        <input
          ref={fileInputRef}
          type="file"
          accept=".flac,.alac,.mp3,.mp4,.wav,.m4a,.aac,.ogg,audio/*,video/mp4"
          multiple
          onChange={handleFileChange}
          className="hidden"
          id="audio-file-input"
        />

        {/* Share Link Button */}
        <button
          onClick={handleShareClick}
          className="btn-industrial-outline px-2 sm:px-3 py-1.5 text-[10px] sm:text-[11px] rounded-none active:scale-95"
          title="Herkese açık paylaşılabilir linki kopyala ve QR kodu aç"
        >
          {copiedLink ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400 hidden sm:inline">Kopyalandı!</span>
            </>
          ) : (
            <>
              <Share2 className="w-3.5 h-3.5 text-amber-400" />
              <span className="hidden sm:inline">Paylaş</span>
            </>
          )}
        </button>

        {/* APK Builder & Phone Install Button */}
        <button
          onClick={onOpenMobileTest}
          className="btn-industrial-outline px-2 sm:px-3 py-1.5 text-[10px] sm:text-[11px] rounded-none active:scale-95 border-amber-400/50 text-amber-400 hover:bg-amber-400/10"
          title="Android APK Oluştur ve Telefona Kur"
        >
          <Smartphone className="w-3.5 h-3.5 text-amber-400" />
          <span>APK</span>
        </button>

        {/* Automatic Folder Scanner Button */}
        <button
          onClick={onOpenScanner}
          className="btn-industrial-outline px-2 sm:px-3 py-1.5 text-[10px] sm:text-[11px] rounded-none active:scale-95 hidden md:inline-flex"
          title="Telefon veya bilgisayarınızdaki müzik klasörünü otomatik tarayın"
        >
          <FolderSearch className="w-3.5 h-3.5 text-amber-400" />
          <span>Tara</span>
        </button>

        {/* Settings Button */}
        <button
          onClick={onOpenSettings}
          className="btn-industrial-outline px-2 sm:px-3 py-1.5 text-[10px] sm:text-[11px] rounded-none active:scale-95"
          title="Uygulama Ayarları, Tema, Bas ve Çıkışlar"
        >
          <Settings className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">Ayarlar</span>
        </button>

        {/* Fullscreen Button */}
        <button
          onClick={onToggleFullscreen}
          className="p-1.5 text-[#f2efeb]/60 hover:text-[#f2efeb] hover:bg-[#f2efeb]/10 transition-colors hidden sm:block"
          title={isFullscreen ? 'Tam Ekrandan Çık' : 'Tam Ekran Modu'}
        >
          {isFullscreen ? (
            <Minimize className="w-4 h-4 text-amber-400" />
          ) : (
            <Maximize className="w-4 h-4 text-[#f2efeb]/60" />
          )}
        </button>

        <button
          onClick={onOpenHelp}
          className="p-1.5 text-[#f2efeb]/60 hover:text-[#f2efeb] hover:bg-[#f2efeb]/10 transition-colors hidden sm:block"
          title="Format ve Ses Bilgisi"
        >
          <HelpCircle className="w-4 h-4" />
        </button>

        {/* Primary Action Button */}
        <button
          onClick={() => fileInputRef.current?.click()}
          className="btn-industrial px-2.5 sm:px-3.5 py-1.5 text-[10px] sm:text-[11px] bg-[#f2efeb] text-[#111113] hover:bg-amber-400 active:scale-95 whitespace-nowrap"
          title="Müzik Dosyası Ekle"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span className="hidden xs:inline sm:inline">Dosya Ekle</span>
        </button>
      </div>
    </header>
  );
};

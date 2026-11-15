import React, { useRef, useState } from 'react';
import {
  Check,
  FolderPlus,
  Moon,
  Settings,
  Share2,
  Smartphone,
  Sun,
} from 'lucide-react';
import { ColorMode } from '../types/audio';

interface HeaderProps {
  onAddFiles: (files: FileList) => void;
  activeView: 'player' | 'library';
  onSelectView: (view: 'player' | 'library') => void;
  onOpenMobileTest: () => void;
  onOpenSettings: () => void;
  colorMode: ColorMode;
  onToggleColorMode: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onAddFiles,
  activeView,
  onSelectView,
  onOpenMobileTest,
  onOpenSettings,
  colorMode,
  onToggleColorMode,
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
    <header className="flex items-center justify-between gap-4 px-3 sm:px-6 h-12 sm:h-14 border-b border-white/10 bg-[#111113]/95 sticky top-0 z-40 backdrop-blur-md w-full max-w-full overflow-hidden shrink-0">
      {/* Zone 1: Clean Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectView('player')}
        className="font-syne text-base sm:text-lg font-extrabold tracking-tight text-[#f2efeb] hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        AURASUB
      </button>

      {/* Zone 2: Clean Typography Navigation Links */}
      <nav className="hidden md:flex items-center gap-6 text-xs font-semibold">
        <button
          type="button"
          onClick={() => onSelectView('player')}
          className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
            activeView === 'player'
              ? 'text-amber-400 border-b-2 border-amber-400'
              : 'text-[#f2efeb]/65 hover:text-[#f2efeb]'
          }`}
        >
          Çalar
        </button>
        <button
          type="button"
          onClick={() => onSelectView('library')}
          className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
            activeView === 'library'
              ? 'text-amber-400 border-b-2 border-amber-400'
              : 'text-[#f2efeb]/65 hover:text-[#f2efeb]'
          }`}
        >
          Kitaplık
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="text-[#f2efeb]/65 hover:text-[#f2efeb] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          Ayarlar
        </button>
      </nav>

      {/* Zone 3: Quick Utility & Primary Action */}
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

        <button
          type="button"
          onClick={onToggleColorMode}
          className="min-w-[36px] min-h-[36px] px-2 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-amber-400/40 flex items-center justify-center transition-colors cursor-pointer"
          title={colorMode === 'dark' ? 'Aydınlık Temaya Geç' : 'Karanlık Temaya Geç'}
          aria-label={colorMode === 'dark' ? 'Aydınlık Temaya Geç' : 'Karanlık Temaya Geç'}
        >
          {colorMode === 'dark' ? (
            <Sun className="w-4 h-4 text-amber-400" />
          ) : (
            <Moon className="w-4 h-4 text-amber-400" />
          )}
        </button>

        <button
          type="button"
          onClick={handleShareClick}
          className="min-w-[36px] min-h-[36px] px-2.5 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-amber-400/40 text-xs font-semibold text-neutral-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          title="Paylaş & Android APK"
        >
          {copiedLink ? (
            <Check className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Smartphone className="w-3.5 h-3.5 text-amber-400" />
          )}
          <span className="hidden sm:inline">APK</span>
        </button>

        <button
          type="button"
          onClick={onOpenSettings}
          className="min-w-[36px] min-h-[36px] px-2.5 rounded-xl bg-neutral-900 border border-neutral-800 hover:border-amber-400/40 text-xs font-semibold text-neutral-200 flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
          title="Ses & Uygulama Ayarları"
        >
          <Settings className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">Ayarlar</span>
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="min-h-[36px] px-3 py-1.5 rounded-xl bg-[#f2efeb] text-[#111113] hover:bg-amber-400 text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          title="Müzik Dosyası Ekle"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          <span>Ekle</span>
        </button>
      </div>
    </header>
  );
};

import React from 'react';
import { LayoutGrid, Sliders, Search, Menu } from 'lucide-react';
import { SettingsTabId } from './SettingsModal';

interface PowerampBottomDockProps {
  onOpenPlaylist: () => void;
  onOpenAudioSettings: (tab: SettingsTabId) => void;
  onOpenScanner: () => void;
  onOpenMenu: () => void;
  activeSection?: string;
}

export const PowerampBottomDock: React.FC<PowerampBottomDockProps> = ({
  onOpenPlaylist,
  onOpenAudioSettings,
  onOpenScanner,
  onOpenMenu,
  activeSection = 'player',
}) => {
  return (
    <div className="fixed bottom-4 inset-x-0 z-40 flex items-center justify-center px-4 pointer-events-none">
      <div className="pointer-events-auto bg-[#17171a]/90 backdrop-blur-xl border border-white/15 px-6 py-2.5 rounded-full shadow-2xl flex items-center justify-between gap-8 sm:gap-12 text-white/70">
        {/* 1. Library / Playlist */}
        <button
          onClick={onOpenPlaylist}
          className="p-1 hover:text-white transition-colors active:scale-90"
          title="Müzik Kütüphanesi & Çalma Listesi"
        >
          <LayoutGrid className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        {/* 2. Equalizer & Subwoofer Audio FX */}
        <button
          onClick={() => onOpenAudioSettings('subwoofer')}
          className="p-1 hover:text-amber-400 transition-colors active:scale-90"
          title="Subwoofer, Dinamik Bas & Ekolayzer"
        >
          <Sliders className="w-5 h-5 sm:w-6 sm:h-6 text-amber-400" />
        </button>

        {/* 3. Search / Folder Scanner */}
        <button
          onClick={onOpenScanner}
          className="p-1 hover:text-white transition-colors active:scale-90"
          title="Müzik Klasörünü Tara"
        >
          <Search className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>

        {/* 4. Menu / System Settings */}
        <button
          onClick={onOpenMenu}
          className="p-1 hover:text-white transition-colors active:scale-90"
          title="AuraSub Menü & Ayarlar"
        >
          <Menu className="w-5 h-5 sm:w-6 sm:h-6" />
        </button>
      </div>
    </div>
  );
};

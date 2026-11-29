import React from 'react';
import { Disc3, Film, LayoutGrid, Search, Settings } from 'lucide-react';
import { SettingsTabId } from './SettingsModal';
import { useLanguage } from '../i18n/LanguageContext';

interface PowerampBottomDockProps {
  activeView: 'player' | 'library' | 'video';
  onSelectView: (view: 'player' | 'library' | 'video') => void;
  onOpenAudioSettings: (tab: SettingsTabId) => void;
  onOpenScanner: () => void;
}

export const PowerampBottomDock: React.FC<PowerampBottomDockProps> = ({
  activeView,
  onSelectView,
  onOpenAudioSettings,
  onOpenScanner,
}) => {
  const { t } = useLanguage();

  return (
    <nav
      aria-label="Navigation"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#111113]/95 backdrop-blur-xl border-t border-white/10 px-2 pt-0.5 pb-[calc(0.25rem+env(safe-area-inset-bottom))]"
    >
      <div className="max-w-lg mx-auto grid grid-cols-5 items-center">
        {/* 1. Library */}
        <button
          type="button"
          onClick={() => onSelectView('library')}
          className={`min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            activeView === 'library'
              ? 'text-amber-400 font-bold'
              : 'text-white/60 hover:text-white'
          }`}
          title={t.dockLibrary}
        >
          <LayoutGrid className="w-5 h-5" />
          <span className="text-[10px] tracking-tight truncate max-w-full px-1">
            {t.dockLibrary}
          </span>
        </button>

        {/* 2. Music Player */}
        <button
          type="button"
          onClick={() => onSelectView('player')}
          className={`min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            activeView === 'player'
              ? 'text-amber-400 font-bold'
              : 'text-white/60 hover:text-white'
          }`}
          title={t.dockPlayer}
        >
          <Disc3 className="w-5 h-5" />
          <span className="text-[10px] tracking-tight truncate max-w-full px-1">
            {t.dockPlayer}
          </span>
        </button>

        {/* 3. Dedicated 8K Video Player */}
        <button
          type="button"
          onClick={() => onSelectView('video')}
          className={`min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            activeView === 'video'
              ? 'text-amber-400 font-bold'
              : 'text-white/60 hover:text-white'
          }`}
          title={t.navVideo}
        >
          <Film className="w-5 h-5" />
          <span className="text-[10px] tracking-tight truncate max-w-full px-1">
            {t.dockVideo}
          </span>
        </button>

        {/* 4. Settings */}
        <button
          type="button"
          onClick={() => onOpenAudioSettings('subwoofer')}
          className="min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-white/60 hover:text-amber-400 transition-colors cursor-pointer"
          title={t.navSettings}
        >
          <Settings className="w-5 h-5" />
          <span className="text-[10px] tracking-tight truncate max-w-full px-1">
            {t.navSettings}
          </span>
        </button>

        {/* 5. Scan */}
        <button
          type="button"
          onClick={onOpenScanner}
          className="min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-white/60 hover:text-white transition-colors cursor-pointer"
          title={t.scanFolder}
        >
          <Search className="w-5 h-5" />
          <span className="text-[10px] tracking-tight truncate max-w-full px-1">
            {t.dockScan}
          </span>
        </button>
      </div>
    </nav>
  );
};

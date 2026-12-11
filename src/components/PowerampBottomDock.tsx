import React from 'react';
import { Disc3, Film, LayoutGrid, Search, Settings } from 'lucide-react';
import { SettingsTabId } from './SettingsModal';
import { DesignSkinId } from '../types/audio';
import { useLanguage } from '../i18n/LanguageContext';

interface PowerampBottomDockProps {
  activeView: 'player' | 'library' | 'video';
  onSelectView: (view: 'player' | 'library' | 'video') => void;
  onOpenAudioSettings: (tab: SettingsTabId) => void;
  onOpenScanner: () => void;
  designSkin?: DesignSkinId;
}

export const PowerampBottomDock: React.FC<PowerampBottomDockProps> = ({
  activeView,
  onSelectView,
  onOpenAudioSettings,
  onOpenScanner,
  designSkin = 'obsidian_studio',
}) => {
  const { t } = useLanguage();

  const isFloatingGlass = designSkin === 'liquid_glass';
  const isFloatingBento = designSkin === 'bento_spatial';
  const isDetached = isFloatingGlass || isFloatingBento;
  const isWalkman = designSkin === 'walkman_reference';
  const isVinyl = designSkin === 'vinyl_hi_fi';
  const isPrism = designSkin === 'cyber_prism';
  const isPureOled = designSkin === 'pure_oled';

  const navContainerClass = isFloatingGlass
    ? 'fixed bottom-[calc(0.5rem+env(safe-area-inset-bottom))] inset-x-3 mx-auto max-w-md z-40 aura-chrome border border-white/25 rounded-full px-2 py-0.5 shadow-[0_18px_42px_rgba(0,0,0,0.45)] transition-all'
    : isFloatingBento
      ? 'fixed bottom-[calc(0.5rem+env(safe-area-inset-bottom))] inset-x-3 mx-auto max-w-md z-40 aura-deck-surface backdrop-blur-xl border rounded-2xl px-1.5 py-0.5 shadow-2xl transition-all'
      : isWalkman
        ? 'fixed bottom-0 inset-x-0 z-40 aura-chrome border-t border-amber-400/25 px-2 pt-0.5 pb-[calc(0.25rem+env(safe-area-inset-bottom))] transition-all'
        : isVinyl
          ? 'fixed bottom-0 inset-x-0 z-40 aura-chrome border-t border-amber-300/20 px-2 pt-0.5 pb-[calc(0.25rem+env(safe-area-inset-bottom))] transition-all'
          : isPrism
            ? 'fixed bottom-0 inset-x-0 z-40 aura-chrome border-t border-sky-400/20 px-2 pt-0.5 pb-[calc(0.25rem+env(safe-area-inset-bottom))] transition-all'
            : 'fixed bottom-0 inset-x-0 z-40 aura-chrome border-t border-white/10 px-2 pt-0.5 pb-[calc(0.25rem+env(safe-area-inset-bottom))] transition-all';

  const getTabButtonClass = (isActive: boolean) => {
    const shape = isFloatingGlass
      ? 'rounded-full'
      : isPrism
        ? 'rounded-lg'
        : 'rounded-xl';

    if (isActive) {
      if (isFloatingGlass) {
        return `relative min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 ${shape} bg-white/15 text-amber-400 font-bold transition-all cursor-pointer`;
      }
      if (isFloatingBento) {
        return `relative min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 ${shape} bg-amber-400/15 text-amber-400 font-bold transition-all cursor-pointer`;
      }
      if (isWalkman) {
        return `relative min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 ${shape} bg-amber-400/10 border border-amber-400/25 text-amber-300 font-bold transition-all cursor-pointer`;
      }
      if (isVinyl) {
        return `relative min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 ${shape} bg-amber-400/10 text-amber-300 font-bold transition-all cursor-pointer`;
      }
      if (isPureOled) {
        return `relative min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 ${shape} text-amber-400 font-bold transition-all cursor-pointer`;
      }
      return `relative min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 ${shape} text-amber-400 font-bold transition-all cursor-pointer`;
    }

    return `relative min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 ${shape} text-white/60 hover:text-white transition-all cursor-pointer`;
  };

  const renderActiveTopMarker = (isActive: boolean) => {
    if (!isActive || (!isPrism && !isPureOled && !isWalkman)) return null;
    return (
      <span
        aria-hidden="true"
        className={`absolute top-0.5 h-[2px] rounded-full bg-amber-400 ${
          isPrism ? 'w-6' : 'w-4'
        }`}
      />
    );
  };

  return (
    <nav aria-label="Navigation" className={navContainerClass}>
      <div className={`${isDetached ? 'w-full' : 'max-w-lg mx-auto'} grid grid-cols-5 items-center gap-0.5`}>
        {/* 1. Library */}
        <button
          type="button"
          onClick={() => onSelectView('library')}
          className={getTabButtonClass(activeView === 'library')}
          title={t.dockLibrary}
        >
          {renderActiveTopMarker(activeView === 'library')}
          <LayoutGrid className="w-5 h-5" />
          <span className="text-[10px] tracking-tight truncate max-w-full px-1">
            {t.dockLibrary}
          </span>
        </button>

        {/* 2. Music Player */}
        <button
          type="button"
          onClick={() => onSelectView('player')}
          className={getTabButtonClass(activeView === 'player')}
          title={t.dockPlayer}
        >
          {renderActiveTopMarker(activeView === 'player')}
          <Disc3 className="w-5 h-5" />
          <span className="text-[10px] tracking-tight truncate max-w-full px-1">
            {t.dockPlayer}
          </span>
        </button>

        {/* 3. Dedicated 8K Video Player */}
        <button
          type="button"
          onClick={() => onSelectView('video')}
          className={getTabButtonClass(activeView === 'video')}
          title={t.navVideo}
        >
          {renderActiveTopMarker(activeView === 'video')}
          <Film className="w-5 h-5" />
          <span className="text-[10px] tracking-tight truncate max-w-full px-1">
            {t.dockVideo}
          </span>
        </button>

        {/* 4. Settings */}
        <button
          type="button"
          onClick={() => onOpenAudioSettings('subwoofer')}
          className={`${getTabButtonClass(false)} hover:text-amber-400`}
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
          className={getTabButtonClass(false)}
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

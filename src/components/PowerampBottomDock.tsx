import React from 'react';
import { Disc3, LayoutGrid, Search, Sliders } from 'lucide-react';
import { SettingsTabId } from './SettingsModal';

interface PowerampBottomDockProps {
  activeView: 'player' | 'library';
  onSelectView: (view: 'player' | 'library') => void;
  onOpenAudioSettings: (tab: SettingsTabId) => void;
  onOpenScanner: () => void;
}

export const PowerampBottomDock: React.FC<PowerampBottomDockProps> = ({
  activeView,
  onSelectView,
  onOpenAudioSettings,
  onOpenScanner,
}) => {
  return (
    <nav
      aria-label="Alt gezinti çubuğu"
      className="fixed bottom-0 inset-x-0 z-40 bg-[#111113]/95 backdrop-blur-xl border-t border-white/10 px-2 pt-0.5 pb-[calc(0.25rem+env(safe-area-inset-bottom))]"
    >
      <div className="max-w-lg mx-auto grid grid-cols-4 items-center">
        {/* 1. Kitaplık (Library) */}
        <button
          type="button"
          onClick={() => onSelectView('library')}
          className={`min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            activeView === 'library'
              ? 'text-amber-400 font-bold'
              : 'text-white/60 hover:text-white'
          }`}
          title="Müzik Kitaplığı"
        >
          <LayoutGrid className="w-5 h-5" />
          <span className="text-[10px] tracking-tight">Kitaplık</span>
        </button>

        {/* 2. Çalar (Player Stage) */}
        <button
          type="button"
          onClick={() => onSelectView('player')}
          className={`min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 rounded-xl transition-colors cursor-pointer ${
            activeView === 'player'
              ? 'text-amber-400 font-bold'
              : 'text-white/60 hover:text-white'
          }`}
          title="Oynatıcı Ekranı"
        >
          <Disc3 className="w-5 h-5" />
          <span className="text-[10px] tracking-tight">Çalar</span>
        </button>

        {/* 3. Subwoofer & EQ */}
        <button
          type="button"
          onClick={() => onOpenAudioSettings('subwoofer')}
          className="min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-white/60 hover:text-amber-400 transition-colors cursor-pointer"
          title="Subwoofer & Ekolayzer"
        >
          <Sliders className="w-5 h-5" />
          <span className="text-[10px] tracking-tight">Sub & EQ</span>
        </button>

        {/* 4. Klasör Tara / Ara */}
        <button
          type="button"
          onClick={onOpenScanner}
          className="min-h-[44px] py-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-white/60 hover:text-white transition-colors cursor-pointer"
          title="Müzik Klasörünü Tara"
        >
          <Search className="w-5 h-5" />
          <span className="text-[10px] tracking-tight">Tara</span>
        </button>
      </div>
    </nav>
  );
};

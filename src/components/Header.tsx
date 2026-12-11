import React, { useState } from 'react';
import {
  Check,
  Globe,
  Moon,
  Palette,
  Search,
  Sun,
  X,
} from 'lucide-react';
import { ColorMode, DesignSkinId } from '../types/audio';
import { SUPPORTED_LANGUAGES, useLanguage } from '../i18n/LanguageContext';

interface HeaderProps {
  activeView: 'player' | 'library' | 'video';
  onSelectView: (view: 'player' | 'library' | 'video') => void;
  onOpenSettings: () => void;
  onOpenDesignStudio: () => void;
  colorMode: ColorMode;
  onToggleColorMode: () => void;
  designSkin?: DesignSkinId;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onSelectView,
  onOpenSettings,
  onOpenDesignStudio,
  colorMode,
  onToggleColorMode,
  designSkin = 'obsidian_studio',
}) => {
  const [isLangMenuOpen, setIsLangMenuOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const { language, languageInfo, setLanguage, t } = useLanguage();

  const filteredLanguages = SUPPORTED_LANGUAGES.filter((l) => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.nativeName.toLowerCase().includes(q) ||
      l.englishName.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q)
    );
  });

  const isLiquidGlass = designSkin === 'liquid_glass';
  const isWalkman = designSkin === 'walkman_reference';
  const isVinyl = designSkin === 'vinyl_hi_fi';
  const isPrism = designSkin === 'cyber_prism';
  const isPureOled = designSkin === 'pure_oled';

  const headerBorderClass = isWalkman
    ? 'border-b border-amber-400/25'
    : isVinyl
      ? 'border-b border-amber-300/20'
      : isPrism
        ? 'border-b border-sky-400/20'
        : 'border-b border-white/10';

  const ctrlBtnShape =
    isLiquidGlass || isWalkman
      ? 'rounded-full'
      : isPrism
        ? 'rounded-lg'
        : 'rounded-xl';

  const ctrlBtnSurface = isPureOled
    ? 'bg-transparent border border-white/15 hover:border-amber-400/40'
    : isLiquidGlass
      ? 'bg-white/10 backdrop-blur-md border border-white/20 hover:border-amber-400/45'
      : 'bg-neutral-900 border border-neutral-800 hover:border-amber-400/40';

  return (
    <>
      <header className={`flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 h-12 sm:h-14 ${headerBorderClass} aura-chrome sticky top-0 z-40 w-full max-w-full overflow-hidden shrink-0 transition-colors`}>
        {/* Zone 1: Clean Brand Wordmark + Melody App Icon */}
        <button
          type="button"
          onClick={() => onSelectView('player')}
          className="flex items-center gap-2 font-syne text-sm sm:text-base font-extrabold tracking-tight text-[#f2efeb] hover:text-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <img
            src="/pwa-192x192.png"
            alt="AURA Hi RES"
            referrerPolicy="no-referrer"
            className="w-7 h-7 rounded-lg object-cover shadow-md shadow-amber-500/15 shrink-0"
          />
          <span>
            {t.brandShort}{' '}
            <span className="hidden md:inline text-amber-400/90 font-bold">
              {t.brandSuffix}
            </span>
          </span>
        </button>

        {/* Zone 2: Clean Desktop Navigation Links */}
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
            {t.navPlayer}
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
            {t.navLibrary}
          </button>
          <button
            type="button"
            onClick={() => onSelectView('video')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
              activeView === 'video'
                ? 'text-amber-400 border-b-2 border-amber-400'
                : 'text-[#f2efeb]/65 hover:text-[#f2efeb]'
            }`}
          >
            {t.navVideo}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="text-[#f2efeb]/65 hover:text-[#f2efeb] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t.navSettings}
          </button>
        </nav>

        {/* Zone 3: Language, Design Studio & Theme Toggle Buttons */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenDesignStudio}
            className={`min-w-[38px] min-h-[36px] px-2.5 ${ctrlBtnShape} ${ctrlBtnSurface} border-amber-400/25 flex items-center justify-center gap-1.5 text-[11px] font-bold text-neutral-200 transition-colors cursor-pointer whitespace-nowrap`}
            title={t.designButtonTitle}
            aria-label={t.designButtonTitle}
          >
            <Palette className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="hidden sm:inline">{t.designButton}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLangSearch('');
              setIsLangMenuOpen((o) => !o);
            }}
            className={`min-w-[40px] min-h-[36px] px-2.5 ${ctrlBtnShape} ${ctrlBtnSurface} text-[11px] font-bold text-neutral-200 flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap`}
            title={t.languageTitle}
            aria-label={t.languageTitle}
          >
            <Globe className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span className="uppercase font-mono">{languageInfo.code}</span>
          </button>

          <button
            type="button"
            onClick={onToggleColorMode}
            className={`min-w-[38px] min-h-[36px] px-2.5 ${ctrlBtnShape} ${ctrlBtnSurface} flex items-center justify-center transition-colors cursor-pointer`}
            title={colorMode === 'dark' ? t.themeLightTitle : t.themeDarkTitle}
            aria-label={colorMode === 'dark' ? t.themeLightTitle : t.themeDarkTitle}
          >
            {colorMode === 'dark' ? (
              <Sun className="w-4 h-4 text-amber-400" />
            ) : (
              <Moon className="w-4 h-4 text-amber-400" />
            )}
          </button>
        </div>
      </header>

      {/* Quick Language Picker Popover Overlay */}
      {isLangMenuOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex justify-end items-start pt-14 px-2 sm:px-6"
          onClick={() => setIsLangMenuOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xs sm:max-w-sm bg-[#17171a] border border-white/15 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh] animate-in fade-in duration-150"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold text-[#f2efeb]">{t.languageTitle}</span>
              </div>
              <button
                type="button"
                onClick={() => setIsLangMenuOpen(false)}
                className="p-1 rounded-lg text-neutral-400 hover:text-white hover:bg-white/10 cursor-pointer"
                aria-label={t.close}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-2.5 border-b border-white/10">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={langSearch}
                  onChange={(e) => setLangSearch(e.target.value)}
                  placeholder="Türkçe, English, Deutsch, العربية..."
                  className="w-full bg-neutral-950 border border-neutral-800 rounded-xl pl-8 pr-3 py-1.5 text-xs text-neutral-100 placeholder:text-neutral-500 focus:outline-none focus:border-amber-400/60"
                />
              </div>
            </div>

            <div className="overflow-y-auto p-2 grid grid-cols-1 gap-1">
              {filteredLanguages.map((lang) => {
                const isSelected = language === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    onClick={() => {
                      setLanguage(lang.code);
                      setIsLangMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-amber-400 text-neutral-950 font-bold'
                        : 'hover:bg-white/10 text-neutral-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="text-base leading-none shrink-0">{lang.flag}</span>
                      <div className="flex flex-col min-w-0">
                        <span className="text-xs font-semibold truncate">{lang.nativeName}</span>
                        <span
                          className={`text-[10px] truncate ${
                            isSelected ? 'text-neutral-900/75' : 'text-neutral-400'
                          }`}
                        >
                          {lang.englishName} · {lang.code.toUpperCase()}
                        </span>
                      </div>
                    </div>
                    {isSelected && <Check className="w-4 h-4 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

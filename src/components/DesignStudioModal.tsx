import React from 'react';
import { Check, Disc3, Moon, Palette, Sparkles, Sun, X } from 'lucide-react';
import { ColorMode, DesignSkinId, ThemeId } from '../types/audio';
import {
  APP_DESIGN_PRESETS,
  APP_THEMES,
  getLocalizedDesignPreset,
  getLocalizedThemeName,
} from '../utils/appDesigns';
import { useLanguage } from '../i18n/LanguageContext';

interface DesignStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  designSkin: DesignSkinId;
  onSelectDesignSkin: (skin: DesignSkinId, applyRecommendedTheme?: boolean) => void;
  currentTheme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  colorMode: ColorMode;
  onChangeColorMode: (mode: ColorMode) => void;
  coverAuraSync: boolean;
  onToggleCoverAuraSync: (enabled: boolean) => void;
  cdSpinEnabled: boolean;
  onToggleCdSpin: (enabled: boolean) => void;
  onOpenFullThemeSettings?: () => void;
}

export const DesignStudioModal: React.FC<DesignStudioModalProps> = ({
  isOpen,
  onClose,
  designSkin,
  onSelectDesignSkin,
  currentTheme,
  onSelectTheme,
  colorMode,
  onChangeColorMode,
  coverAuraSync,
  onToggleCoverAuraSync,
  cdSpinEnabled,
  onToggleCdSpin,
  onOpenFullThemeSettings,
}) => {
  const { t } = useLanguage();

  if (!isOpen) return null;

  const isDark = colorMode === 'dark';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl max-h-[88dvh] aura-panel bg-[#17171a] border border-white/15 rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col"
      >
        {/* Mobile Sheet Handle */}
        <div className="sm:hidden w-10 h-1 bg-white/20 rounded-full mx-auto mt-2.5 mb-1 shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div
              className="w-9 h-9 rounded-xl flex items-center justify-center border"
              style={{
                backgroundColor: 'var(--accent-soft)',
                borderColor: 'var(--accent-border)',
                color: 'var(--accent-light-text)',
              }}
            >
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-extrabold text-[#f2efeb] tracking-tight">
                {t.designStudioTitle}
              </h2>
              <p className="text-[11px] text-neutral-400">
                {t.designStudioSubtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="min-w-[40px] min-h-[40px] rounded-xl text-neutral-400 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer"
            aria-label={t.close}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Studio Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 flex flex-col gap-5">
          {/* 1. Dark / Light Appearance Segmented Control */}
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
              {t.appearanceModeShort}
            </span>
            <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-950 border border-white/10">
              <button
                type="button"
                onClick={() => onChangeColorMode('dark')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  isDark
                    ? 'bg-neutral-800 text-white shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Moon className="w-3.5 h-3.5" style={isDark ? { color: 'var(--accent-light-text)' } : undefined} />
                <span>{t.darkShort}</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeColorMode('light')}
                className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                  !isDark
                    ? 'bg-white text-neutral-950 shadow-sm'
                    : 'text-neutral-400 hover:text-neutral-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5" style={!isDark ? { color: 'var(--accent-light-text)' } : undefined} />
                <span>{t.lightShort}</span>
              </button>
            </div>
          </div>

          {/* 2. 7 Curated Visual Design Skins with Live Layout Miniature Previews */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                {t.designStyleTitle}
              </span>
              <span className="text-[11px] font-mono text-neutral-400">
                {t.fiveCustomSkinsBadge}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {APP_DESIGN_PRESETS.map((preset) => {
                const isSelected = designSkin === preset.id;
                const bg = isDark ? preset.previewDarkBg : preset.previewLightBg;
                const card = isDark ? preset.previewDarkCard : preset.previewLightCard;
                const accent = preset.previewAccent;
                const localized = getLocalizedDesignPreset(preset.id, t);

                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => onSelectDesignSkin(preset.id, true)}
                    className={`p-3 rounded-2xl border text-left transition-all flex items-center gap-3.5 cursor-pointer group ${
                      isSelected
                        ? 'bg-neutral-900/90 shadow-lg'
                        : 'bg-neutral-950/70 border-white/10 hover:border-white/25'
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: 'var(--accent-color)',
                            boxShadow: '0 0 0 1px var(--accent-border), 0 12px 28px rgba(0,0,0,0.28)',
                          }
                        : undefined
                    }
                  >
                    {/* Live Miniature Design Skin Preview Card */}
                    <div
                      className="w-16 h-22 rounded-xl shrink-0 border border-white/15 p-1.5 flex flex-col justify-between relative overflow-hidden"
                      style={{ background: bg }}
                    >
                      {/* Top mini chrome bar */}
                      <div className="flex items-center justify-between px-0.5">
                        <span className="w-4 h-1 rounded-full" style={{ backgroundColor: accent }} />
                        <span className="w-1.5 h-1.5 rounded-full bg-white/30" />
                      </div>

                      {/* Mini circular disc */}
                      <div className="relative mx-auto flex items-center justify-center">
                        <div
                          className={`w-7 h-7 rounded-full flex items-center justify-center border ${
                            preset.id === 'walkman_reference' || preset.id === 'vinyl_hi_fi'
                              ? 'border-amber-300/60'
                              : 'border-white/25'
                          }`}
                          style={{ background: card }}
                        >
                          <Disc3 className="w-3.5 h-3.5" style={{ color: accent }} />
                        </div>
                        {preset.id === 'vinyl_hi_fi' && (
                          <span className="w-0.5 h-5 bg-amber-300/80 rounded-full rotate-12 absolute -right-1 top-0" />
                        )}
                      </div>

                      {/* Skin-specific miniature control deck + dock */}
                      {preset.id === 'bento_spatial' ? (
                        <div className="flex flex-col gap-0.5">
                          <div className="h-2.5 rounded-[4px] bg-white/10 border border-white/15 px-1 flex items-center">
                            <span className="w-5 h-0.5 rounded-full bg-white/60" />
                          </div>
                          <div className="h-3 rounded-[4px] bg-white/10 border border-white/15 flex items-center justify-center">
                            <span className="w-4 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
                          </div>
                        </div>
                      ) : preset.id === 'pure_oled' ? (
                        <div className="flex flex-col gap-1 px-0.5">
                          <span className="w-7 h-0.5 rounded-full bg-white/70" />
                          <span className="w-full h-[1.5px] rounded-full" style={{ backgroundColor: accent }} />
                          <div className="flex items-center justify-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-white/40" />
                            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: accent }} />
                            <span className="w-1.5 h-1.5 rounded-full bg-white/40" />
                          </div>
                        </div>
                      ) : preset.id === 'liquid_glass' ? (
                        <div className="flex flex-col gap-1">
                          <div className="rounded-lg bg-white/12 border border-white/25 p-1 flex flex-col gap-1">
                            <span className="w-full h-1 rounded-full" style={{ backgroundColor: accent }} />
                            <div className="flex items-center justify-center gap-1">
                              <span className="w-2 h-2 rounded-full bg-white/30" />
                              <span className="w-3 h-3 rounded-full" style={{ backgroundColor: accent }} />
                              <span className="w-2 h-2 rounded-full bg-white/30" />
                            </div>
                          </div>
                          <div className="mx-1 h-1.5 rounded-full bg-white/25 border border-white/30" />
                        </div>
                      ) : preset.id === 'vinyl_hi_fi' ? (
                        <div className="rounded-md bg-black/35 border border-amber-300/30 p-1 flex flex-col gap-1">
                          <span className="w-full h-[2px] bg-amber-300/75" />
                          <div className="flex items-center justify-center gap-1">
                            <span className="w-2.5 h-2.5 rounded-[3px] bg-white/15 border border-amber-300/30" />
                            <span className="w-3 h-3 rounded-[4px]" style={{ backgroundColor: accent }} />
                            <span className="w-2.5 h-2.5 rounded-[3px] bg-white/15 border border-amber-300/30" />
                          </div>
                        </div>
                      ) : preset.id === 'walkman_reference' ? (
                        <div className="rounded-lg bg-black/45 border border-amber-400/35 p-1 flex flex-col gap-1">
                          <span className="w-8 h-[2px] mx-auto bg-amber-300/80 rounded-full" />
                          <div className="flex items-center justify-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-white/20" />
                            <span className="w-3.5 h-3.5 rounded-full ring-1 ring-amber-300" style={{ backgroundColor: accent }} />
                            <span className="w-2 h-2 rounded-full bg-white/20" />
                          </div>
                        </div>
                      ) : preset.id === 'cyber_prism' ? (
                        <div className="rounded-md bg-black/40 border border-sky-400/30 p-1 flex flex-col gap-1">
                          <div className="flex items-center justify-between gap-[1px]">
                            <span className="flex-1 h-1.5 rounded-[1px]" style={{ backgroundColor: accent }} />
                            <span className="flex-1 h-2 rounded-[1px]" style={{ backgroundColor: accent }} />
                            <span className="flex-1 h-1 rounded-[1px] bg-white/25" />
                          </div>
                          <div className="flex items-center justify-center gap-1">
                            <span className="w-2 h-2 rounded-[3px] bg-white/20" />
                            <span className="w-3 h-3 rounded-md" style={{ backgroundColor: accent }} />
                            <span className="w-2 h-2 rounded-[3px] bg-white/20" />
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-1 px-0.5">
                          <div className="flex items-center justify-between gap-[1px]">
                            <span className="flex-1 h-1.5 rounded-full" style={{ backgroundColor: accent }} />
                            <span className="flex-1 h-2 rounded-full" style={{ backgroundColor: accent }} />
                            <span className="flex-1 h-1 rounded-full bg-white/25" />
                          </div>
                          <div className="flex items-center justify-center gap-1">
                            <span className="w-2 h-0.5 rounded-full bg-white/30" />
                            <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: accent }} />
                            <span className="w-2 h-0.5 rounded-full bg-white/30" />
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Preset Name & Description */}
                    <div className="flex-1 min-w-0 flex flex-col gap-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-[#f2efeb] truncate">
                          {localized.name}
                        </span>
                        {isSelected ? (
                          <span
                            className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                            style={{
                              backgroundColor: 'var(--accent-color)',
                              color: 'var(--accent-on)',
                            }}
                          >
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono text-neutral-400 shrink-0">
                            {localized.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-neutral-400 leading-snug line-clamp-2">
                        {localized.subtitle}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. Accent Color Palette Grid (Applies Across Whole App) */}
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-300">
                {t.accentColorPalette}
              </span>
              <span className="text-[11px] font-mono" style={{ color: 'var(--accent-light-text)' }}>
                {getLocalizedThemeName(currentTheme, t)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {APP_THEMES.map((theme) => {
                const isSelected = currentTheme === theme.id;
                return (
                  <button
                    key={theme.id}
                    type="button"
                    onClick={() => onSelectTheme(theme.id)}
                    className={`min-h-[44px] px-3 py-2 rounded-xl border text-left transition-all flex items-center gap-2.5 cursor-pointer ${
                      isSelected
                        ? 'bg-neutral-900 font-bold shadow-md'
                        : 'bg-neutral-950/60 border-white/10 hover:border-white/25'
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: theme.primaryColor,
                            boxShadow: `0 0 0 1px ${theme.primaryColor}55`,
                          }
                        : undefined
                    }
                  >
                    <span
                      className="w-4 h-4 rounded-full shrink-0 border border-white/25"
                      style={{ backgroundColor: theme.primaryColor }}
                    />
                    <span className="text-xs text-[#f2efeb] truncate flex-1">
                      {getLocalizedThemeName(theme.id, t)}
                    </span>
                    {isSelected && (
                      <Check className="w-3.5 h-3.5 shrink-0" style={{ color: theme.primaryColor }} />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Cover Art Ambient Aura Sync */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-neutral-950/60 border border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <Sparkles
                className="w-4 h-4 shrink-0"
                style={{ color: 'var(--accent-light-text)' }}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#f2efeb] truncate">
                  {t.coverAuraSyncTitle}
                </div>
                <div className="text-[11px] text-neutral-400 truncate">
                  {t.coverAuraSyncDesc}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleCoverAuraSync(!coverAuraSync)}
              aria-pressed={coverAuraSync}
              className="min-w-[52px] min-h-[28px] rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center"
              style={{
                backgroundColor: coverAuraSync ? 'var(--accent-color)' : 'rgba(255,255,255,0.14)',
                justifyContent: coverAuraSync ? 'flex-end' : 'flex-start',
              }}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
            </button>
          </div>

          {/* 5. Spinning CD Album Cover Toggle */}
          <div className="flex items-center justify-between gap-3 p-3.5 rounded-2xl bg-neutral-950/60 border border-white/10">
            <div className="flex items-center gap-2.5 min-w-0">
              <Disc3
                className={`w-4 h-4 shrink-0 ${cdSpinEnabled ? 'animate-spin [animation-duration:6s]' : ''}`}
                style={{ color: 'var(--accent-light-text)' }}
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#f2efeb] truncate">
                  {t.cdSpinTitle}
                </div>
                <div className="text-[11px] text-neutral-400 truncate">
                  {t.cdSpinDesc}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onToggleCdSpin(!cdSpinEnabled)}
              aria-pressed={cdSpinEnabled}
              className="min-w-[52px] min-h-[28px] rounded-full p-1 transition-colors cursor-pointer shrink-0 flex items-center"
              style={{
                backgroundColor: cdSpinEnabled ? 'var(--accent-color)' : 'rgba(255,255,255,0.14)',
                justifyContent: cdSpinEnabled ? 'flex-end' : 'flex-start',
              }}
            >
              <span className="w-5 h-5 rounded-full bg-white shadow-sm block" />
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-white/10 flex items-center justify-between gap-3 shrink-0">
          {onOpenFullThemeSettings ? (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenFullThemeSettings();
              }}
              className="text-xs font-semibold text-neutral-400 hover:text-[#f2efeb] transition-colors cursor-pointer"
            >
              {t.allAppearanceLangSettings}
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-5 py-2 rounded-xl text-xs font-bold transition-transform active:scale-95 cursor-pointer"
            style={{
              backgroundColor: 'var(--accent-color)',
              color: 'var(--accent-on)',
            }}
          >
            {t.doneBtn}
          </button>
        </div>
      </div>
    </div>
  );
};

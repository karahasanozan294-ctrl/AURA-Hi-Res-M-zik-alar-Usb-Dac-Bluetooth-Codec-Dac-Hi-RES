import { AppDesignPreset, AppTheme, DesignSkinId, ThemeId } from '../types/audio';
import { TranslationDict } from '../i18n/types';

export const APP_THEMES: AppTheme[] = [
  {
    id: 'amber',
    name: 'Altın Kehribar',
    primaryColor: '#f59e0b',
    primaryClass: 'text-amber-400',
    bgClass: 'bg-amber-400',
    borderClass: 'border-amber-500/40',
    glowClass: 'shadow-amber-500/20',
    accentHex: '#f59e0b',
  },
  {
    id: 'cyan',
    name: 'Siber Cyan',
    primaryColor: '#06b6d4',
    primaryClass: 'text-cyan-400',
    bgClass: 'bg-cyan-400',
    borderClass: 'border-cyan-500/40',
    glowClass: 'shadow-cyan-500/20',
    accentHex: '#06b6d4',
  },
  {
    id: 'emerald',
    name: 'Zümrüt Yeşil',
    primaryColor: '#10b981',
    primaryClass: 'text-emerald-400',
    bgClass: 'bg-emerald-400',
    borderClass: 'border-emerald-500/40',
    glowClass: 'shadow-emerald-500/20',
    accentHex: '#10b981',
  },
  {
    id: 'sapphire',
    name: 'Safir Mavi',
    primaryColor: '#3b82f6',
    primaryClass: 'text-blue-400',
    bgClass: 'bg-blue-400',
    borderClass: 'border-blue-500/40',
    glowClass: 'shadow-blue-500/20',
    accentHex: '#3b82f6',
  },
  {
    id: 'purple',
    name: 'Derin Ametist',
    primaryColor: '#a855f7',
    primaryClass: 'text-purple-400',
    bgClass: 'bg-purple-400',
    borderClass: 'border-purple-500/40',
    glowClass: 'shadow-purple-500/20',
    accentHex: '#a855f7',
  },
  {
    id: 'rosegold',
    name: 'Gül Altını',
    primaryColor: '#f472b6',
    primaryClass: 'text-pink-400',
    bgClass: 'bg-pink-400',
    borderClass: 'border-pink-500/40',
    glowClass: 'shadow-pink-500/20',
    accentHex: '#f472b6',
  },
  {
    id: 'crimson',
    name: 'Kızıl Kor',
    primaryColor: '#ef4444',
    primaryClass: 'text-red-400',
    bgClass: 'bg-red-400',
    borderClass: 'border-red-500/40',
    glowClass: 'shadow-red-500/20',
    accentHex: '#ef4444',
  },
  {
    id: 'oled',
    name: 'Saf Titanyum',
    primaryColor: '#e5e5e5',
    primaryClass: 'text-neutral-100',
    bgClass: 'bg-neutral-100',
    borderClass: 'border-neutral-500/40',
    glowClass: 'shadow-neutral-500/20',
    accentHex: '#e5e5e5',
  },
];

export const APP_DESIGN_PRESETS: AppDesignPreset[] = [
  {
    id: 'obsidian_studio',
    name: 'Obsidian Stüdyo',
    subtitle: 'Hassas nokta ızgara doku, net çerçeveli stüdyo konsolu',
    badge: 'Klasik',
    recommendedTheme: 'amber',
    previewDarkBg: '#111113',
    previewDarkCard: '#1b1b1f',
    previewLightBg: '#f3f4f6',
    previewLightCard: '#ffffff',
    previewAccent: '#f59e0b',
    cardRadiusClass: 'rounded-[26px]',
  },
  {
    id: 'liquid_glass',
    name: 'Liquid Glass',
    subtitle: 'Buzlu yarı saydam cam paneller ve derin atmosferik ışık halesi',
    badge: 'Cam',
    recommendedTheme: 'cyan',
    previewDarkBg: '#0b101b',
    previewDarkCard: 'rgba(30, 41, 66, 0.58)',
    previewLightBg: '#eef2f8',
    previewLightCard: 'rgba(255, 255, 255, 0.72)',
    previewAccent: '#06b6d4',
    cardRadiusClass: 'rounded-[32px]',
  },
  {
    id: 'vinyl_hi_fi',
    name: 'Vinil & Lambalı Hi-Fi',
    subtitle: 'Dönen pikap plağı efektli sıcak analog stüdyo ve pirinç dokunuş',
    badge: 'Plak',
    recommendedTheme: 'amber',
    previewDarkBg: '#15120f',
    previewDarkCard: '#221c17',
    previewLightBg: '#f6f2ea',
    previewLightCard: '#fffdf9',
    previewAccent: '#f59e0b',
    cardRadiusClass: 'rounded-[22px]',
  },
  {
    id: 'pure_oled',
    name: 'Pure OLED Minimal',
    subtitle: 'AMOLED ekranlar için sıfır gürültülü saf siyah & ince çizgi tasarım',
    badge: 'Saf Siyah',
    recommendedTheme: 'oled',
    previewDarkBg: '#000000',
    previewDarkCard: '#080809',
    previewLightBg: '#ffffff',
    previewLightCard: '#f8fafc',
    previewAccent: '#ffffff',
    cardRadiusClass: 'rounded-2xl',
  },
  {
    id: 'cyber_prism',
    name: 'Prizma Akustik',
    subtitle: 'Derin karbon-safir zemin, keskin geometrik hatlar ve canlı parlaklık',
    badge: 'Modern',
    recommendedTheme: 'sapphire',
    previewDarkBg: '#090d16',
    previewDarkCard: '#111829',
    previewLightBg: '#edf2fb',
    previewLightCard: '#ffffff',
    previewAccent: '#3b82f6',
    cardRadiusClass: 'rounded-2xl',
  },
  {
    id: 'walkman_reference',
    name: 'Walkman Altın Seri',
    subtitle: 'Fırçalanmış titanyum & altın Hi-Res DAP konsolu ve çift raylı hassas çubuk',
    badge: 'Flagship',
    recommendedTheme: 'amber',
    previewDarkBg: '#0e0e11',
    previewDarkCard: '#1e1c21',
    previewLightBg: '#f4f1ea',
    previewLightCard: '#ffffff',
    previewAccent: '#f59e0b',
    cardRadiusClass: 'rounded-[22px]',
  },
  {
    id: 'bento_spatial',
    name: 'Bento Modüler Stüdyo',
    subtitle: 'Modern modüler kart düzeni, geniş oynat kapsülü ve yüzen alt bar',
    badge: 'Bento',
    recommendedTheme: 'emerald',
    previewDarkBg: '#121418',
    previewDarkCard: '#1d2128',
    previewLightBg: '#f3f5f8',
    previewLightCard: '#ffffff',
    previewAccent: '#10b981',
    cardRadiusClass: 'rounded-2xl',
  },
];



export function getLocalizedThemeName(id: ThemeId, t: TranslationDict): string {
  switch (id) {
    case 'amber': return t.themeAmber;
    case 'cyan': return t.themeCyan;
    case 'emerald': return t.themeEmerald;
    case 'sapphire': return t.themeSapphire;
    case 'purple': return t.themePurple;
    case 'rosegold': return t.themeRosegold;
    case 'crimson': return t.themeCrimson;
    case 'oled': return t.themeOled;
    default: return t.themeAmber;
  }
}

export function getLocalizedDesignPreset(
  id: DesignSkinId,
  t: TranslationDict
): { name: string; subtitle: string; badge: string } {
  switch (id) {
    case 'liquid_glass':
      return { name: t.skinLiquidName, subtitle: t.skinLiquidDesc, badge: t.skinLiquidBadge };
    case 'vinyl_hi_fi':
      return { name: t.skinVinylName, subtitle: t.skinVinylDesc, badge: t.skinVinylBadge };
    case 'pure_oled':
      return { name: t.skinOledName, subtitle: t.skinOledDesc, badge: t.skinOledBadge };
    case 'cyber_prism':
      return { name: t.skinPrismName, subtitle: t.skinPrismDesc, badge: t.skinPrismBadge };
    case 'walkman_reference':
      return { name: t.skinWalkmanName, subtitle: t.skinWalkmanDesc, badge: t.skinWalkmanBadge };
    case 'bento_spatial':
      return { name: t.skinBentoName, subtitle: t.skinBentoDesc, badge: t.skinBentoBadge };
    case 'obsidian_studio':
    default:
      return { name: t.skinObsidianName, subtitle: t.skinObsidianDesc, badge: t.skinObsidianBadge };
  }
}

export function getDesignPreset(id?: string | null): AppDesignPreset {
  return APP_DESIGN_PRESETS.find((d) => d.id === id) || APP_DESIGN_PRESETS[0];
}

export function getThemePreset(id?: string | null): AppTheme {
  return APP_THEMES.find((t) => t.id === id) || APP_THEMES[0];
}

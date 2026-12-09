export {
  type AppLanguage,
  type LanguageOption,
  type TranslationDict,
  SUPPORTED_LANGUAGES,
} from './types';

import { AppLanguage, TranslationDict } from './types';
import { en, tr } from './packs/packEnTr';
import { az, de } from './packs/packAzDe';
import { fr, es } from './packs/packFrEs';
import { it, pt } from './packs/packItPt';
import { ru, uk } from './packs/packRuUk';
import { ar, fa } from './packs/packArFa';
import { zh, ja, ko } from './packs/packZhJaKo';
import { nl, pl, el } from './packs/packNlPlEl';
import { sv, ro, hi } from './packs/packSvRoHi';
import { id, vi, th } from './packs/packIdViTh';

export const TRANSLATIONS: Record<AppLanguage, TranslationDict> = {
  tr,
  en,
  az,
  de,
  fr,
  es,
  it,
  pt,
  ru,
  uk,
  ar,
  fa,
  zh,
  ja,
  ko,
  nl,
  pl,
  el,
  sv,
  ro,
  hi,
  id,
  vi,
  th,
};

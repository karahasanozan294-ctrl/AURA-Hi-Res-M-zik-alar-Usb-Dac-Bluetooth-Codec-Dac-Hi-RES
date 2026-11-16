import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AppLanguage,
  LanguageOption,
  SUPPORTED_LANGUAGES,
  TRANSLATIONS,
  TranslationDict,
} from './translations';

const STORAGE_KEY = 'aurasub_language';

interface LanguageContextValue {
  language: AppLanguage;
  languageInfo: LanguageOption;
  setLanguage: (lang: AppLanguage) => void;
  t: TranslationDict;
}

const LanguageContext = createContext<LanguageContextValue>({
  language: 'tr',
  languageInfo: SUPPORTED_LANGUAGES[0],
  setLanguage: () => {},
  t: TRANSLATIONS.tr,
});

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(STORAGE_KEY) as AppLanguage | null;
      if (saved && saved in TRANSLATIONS) {
        return saved;
      }
    }
    return 'tr';
  });

  const languageInfo =
    SUPPORTED_LANGUAGES.find((l) => l.code === language) || SUPPORTED_LANGUAGES[0];

  const setLanguage = (lang: AppLanguage) => {
    if (!(lang in TRANSLATIONS)) return;
    setLanguageState(lang);
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {}
  };

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = language;
      document.documentElement.setAttribute('data-lang', language);
    }
  }, [language]);

  return (
    <LanguageContext.Provider
      value={{
        language,
        languageInfo,
        setLanguage,
        t: TRANSLATIONS[language] || TRANSLATIONS.tr,
      }}
    >
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export { SUPPORTED_LANGUAGES };
export type { AppLanguage, LanguageOption, TranslationDict };

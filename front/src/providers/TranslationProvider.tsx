import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { TranslationContext, type TranslationContextValue } from '../context/translationContext';
import { translations, type Language, type TranslationKey } from '../i18n/translations';

const STORAGE_KEY = 'language';

const getInitialLanguage = (): Language => {
  const storedLanguage = localStorage.getItem(STORAGE_KEY);
  if (storedLanguage === 'ar') {
    return 'ar';
  }

  if (storedLanguage === 'fr') {
    return 'fr';
  }

  return 'en';
};

export const TranslationProvider = ({ children }: { children: ReactNode }) => {
  const [language, setLanguageState] = useState<Language>(getInitialLanguage);

  const setLanguage = useCallback((nextLanguage: Language) => {
    setLanguageState(nextLanguage);
    localStorage.setItem(STORAGE_KEY, nextLanguage);
  }, []);

  const toggleLanguage = useCallback(() => {
    setLanguageState((prevLanguage) => {
      const nextLanguage = prevLanguage === 'en' ? 'fr' : prevLanguage === 'fr' ? 'ar' : 'en';
      localStorage.setItem(STORAGE_KEY, nextLanguage);
      return nextLanguage;
    });
  }, []);

  const dir: 'ltr' | 'rtl' = language === 'ar' ? 'rtl' : 'ltr';

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = dir;
  }, [language, dir]);

  const t = useCallback(
    (key: TranslationKey) => translations[language][key],
    [language],
  );

  const value = useMemo<TranslationContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage,
      dir,
      t,
    }),
    [language, setLanguage, toggleLanguage, dir, t],
  );

  return <TranslationContext.Provider value={value}>{children}</TranslationContext.Provider>;
};
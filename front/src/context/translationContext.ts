import { createContext } from 'react';
import type { Language, TranslationKey } from '../i18n/translations';

export interface TranslationContextValue {
  language: Language;
  setLanguage: (nextLanguage: Language) => void;
  toggleLanguage: () => void;
  dir: 'ltr' | 'rtl';
  t: (key: TranslationKey) => string;
}

export const TranslationContext = createContext<TranslationContextValue | undefined>(undefined);
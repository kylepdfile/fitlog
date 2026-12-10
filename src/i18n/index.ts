// Sets up translations. To add a language: copy en.ts to e.g. af.ts, translate it, and add it to LANGUAGES below.
import 'intl-pluralrules'; // adds plural rules on phones whose JavaScript engine lacks them

import i18n from 'i18next';
import { getLocales } from 'expo-localization';
import { initReactI18next } from 'react-i18next';

import en, { type Translation } from './en';

export const LANGUAGES: { code: string; name: string; resources: Translation }[] = [{ code: 'en', name: 'English', resources: en }];

export function deviceLanguage() {
  const code = getLocales()[0]?.languageCode ?? 'en';
  return LANGUAGES.some(l => l.code === code) ? code : 'en';
}

/** The locale used for dates and numbers, e.g. 'en-ZA'. */
export const deviceLocale = () => getLocales()[0]?.languageTag ?? 'en';

i18n.use(initReactI18next).init({
  resources: Object.fromEntries(LANGUAGES.map(l => [l.code, { translation: l.resources }])),
  lng: deviceLanguage(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false }, // React already protects against injected HTML
  returnNull: false,
});

export function applyLanguage(setting: string) {
  const lng = setting === 'auto' ? deviceLanguage() : setting;
  if (i18n.language !== lng) i18n.changeLanguage(lng);
}

declare module 'i18next' {
  interface CustomTypeOptions {
    resources: { translation: Translation };
  }
}

export default i18n;

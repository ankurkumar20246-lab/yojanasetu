/** i18next setup: English is always bundled; Hindi and Tamil load lazily; other languages fall back to English. */

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./locales/en.json";

type LocaleResource = Record<string, unknown>;

const LAZY_LOADERS: Readonly<Record<string, () => Promise<{ default: LocaleResource }>>> = {
  hi: () => import("./locales/hi.json"),
  ta: () => import("./locales/ta.json"),
};

export const BUNDLED_LOCALES: readonly string[] = ["en", "hi", "ta"];

const loadedLocales = new Set<string>(["en"]);
let initialized = false;

export function initI18n(): void {
  if (initialized) return;
  initialized = true;
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en } },
    lng: "en",
    fallbackLng: "en",
    supportedLngs: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    react: { useSuspense: false },
  });
}

initI18n();

export function hasLocaleBundle(code: string): boolean {
  return BUNDLED_LOCALES.includes(code);
}

export function isLocaleLoaded(code: string): boolean {
  return loadedLocales.has(code);
}

/**
 * Switch i18next to the requested language. Bundled locales load on demand;
 * languages without a locale file switch to English while the document keeps
 * the chosen language code (and direction) from application state.
 */
export async function setI18nLanguage(code: string): Promise<boolean> {
  initI18n();
  let available = loadedLocales.has(code);
  if (!available) {
    const loader = LAZY_LOADERS[code];
    if (loader) {
      const module = await loader();
      i18n.addResourceBundle(code, "translation", module.default, true, true);
      loadedLocales.add(code);
      available = true;
    }
  }
  await i18n.changeLanguage(available ? code : "en");
  return available;
}

export { i18n };

/** Validated, typed access to the generated scheme snapshot and language registry. */

import rawLanguages from "../generated/languages.json";
import rawSchemes from "../generated/schemes.json";
import type { LanguageEntry, LanguageRegistry, LocalizedText, Scheme } from "../types/scheme";

export const schemes: readonly Scheme[] = rawSchemes as readonly Scheme[];
export const languageRegistry: LanguageRegistry = rawLanguages as LanguageRegistry;

export const CORE_LANGUAGE_ORDER = ["en", "hi", "ta"] as const;

function sortByRegistryOrder(entries: readonly LanguageEntry[]): LanguageEntry[] {
  return [...entries].sort((left, right) => {
    const leftCore = CORE_LANGUAGE_ORDER.indexOf(left.code as (typeof CORE_LANGUAGE_ORDER)[number]);
    const rightCore = CORE_LANGUAGE_ORDER.indexOf(right.code as (typeof CORE_LANGUAGE_ORDER)[number]);
    if (leftCore !== -1 || rightCore !== -1) {
      if (leftCore === -1) return 1;
      if (rightCore === -1) return -1;
      return leftCore - rightCore;
    }
    return left.english_name.localeCompare(right.english_name);
  });
}

const orderedLanguages = sortByRegistryOrder(languageRegistry.languages);

export const coreLanguages: readonly LanguageEntry[] = orderedLanguages.filter((entry) =>
  (CORE_LANGUAGE_ORDER as readonly string[]).includes(entry.code),
);

export const otherLanguages: readonly LanguageEntry[] = orderedLanguages.filter(
  (entry) => !(CORE_LANGUAGE_ORDER as readonly string[]).includes(entry.code),
);

export const allLanguages: readonly LanguageEntry[] = orderedLanguages;

/** True when at least one bundled scheme lacks copy in the requested language. */
export function schemeCopyNeedsEnglishFallback(lang: string): boolean {
  return schemes.some((scheme) => typeof scheme.title[lang] !== "string");
}

const languageMap = new Map(languageRegistry.languages.map((entry) => [entry.code, entry]));

export function getLanguage(code: string): LanguageEntry | undefined {
  return languageMap.get(code);
}

export function isSupportedLanguage(code: string): boolean {
  return languageMap.has(code);
}

export function isRtlLanguage(code: string): boolean {
  return languageMap.get(code)?.rtl === true;
}

export function languageName(code: string): string {
  return languageMap.get(code)?.native_name ?? code;
}

export function findSchemeBySlug(slug: string | undefined): Scheme | undefined {
  if (!slug) return undefined;
  return schemes.find((scheme) => scheme.slug === slug);
}

export function findSchemeById(id: string): Scheme | undefined {
  return schemes.find((scheme) => scheme.id === id);
}

/** Resolve localized scheme copy, falling back to English when a translation is absent. */
export function localized(text: LocalizedText, lang: string): string {
  return text[lang] ?? text.en;
}

export function documentText(value: { name_en: string; name_hi: string }, lang: string): string {
  return lang === "hi" ? value.name_hi : value.name_en;
}

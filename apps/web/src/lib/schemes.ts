/** Bundled scheme snapshot and localization helpers, loaded on demand by lazy routes. */

import rawSchemes from "../generated/schemes.json";
import type { LocalizedText, Scheme } from "../types/scheme";

export const schemes: readonly Scheme[] = rawSchemes as readonly Scheme[];

/** True when at least one bundled scheme lacks copy in the requested language. */
export function schemeCopyNeedsEnglishFallback(lang: string): boolean {
  return schemes.some((scheme) => typeof scheme.title[lang] !== "string");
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

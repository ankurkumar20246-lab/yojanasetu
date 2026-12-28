/** Versioned localStorage persistence for the in-memory app state (Dexie upgrade lands in Phase 4). */

import { isSupportedLanguage } from "../lib/data";
import { sanitizeProfile, type Profile } from "../lib/profileFields";

export const APP_STORAGE_KEY = "yojanasetu:v1";

export type FontScale = "normal" | "large" | "xlarge";

export interface AppState {
  readonly language: string;
  readonly profile: Profile;
  readonly lowLiteracyMode: boolean;
  readonly lowBandwidthMode: boolean;
  readonly fontScale: FontScale;
  readonly consentAccepted: boolean;
}

export const DEFAULT_APP_STATE: AppState = {
  language: "en",
  profile: {},
  lowLiteracyMode: false,
  lowBandwidthMode: false,
  fontScale: "normal",
  consentAccepted: false,
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFontScale(value: unknown): value is FontScale {
  return value === "normal" || value === "large" || value === "xlarge";
}

export function readAppState(): AppState {
  try {
    const raw = localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_STATE };
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) return { ...DEFAULT_APP_STATE };
    return {
      language:
        typeof parsed.language === "string" && isSupportedLanguage(parsed.language)
          ? parsed.language
          : "en",
      profile: sanitizeProfile(parsed.profile),
      lowLiteracyMode: parsed.lowLiteracyMode === true,
      lowBandwidthMode: parsed.lowBandwidthMode === true,
      fontScale: isFontScale(parsed.fontScale) ? parsed.fontScale : "normal",
      consentAccepted: parsed.consentAccepted === true,
    };
  } catch {
    return { ...DEFAULT_APP_STATE };
  }
}

export function writeAppState(state: AppState): void {
  try {
    localStorage.setItem(
      APP_STORAGE_KEY,
      JSON.stringify({
        language: state.language,
        profile: state.profile,
        lowLiteracyMode: state.lowLiteracyMode,
        lowBandwidthMode: state.lowBandwidthMode,
        fontScale: state.fontScale,
        consentAccepted: state.consentAccepted,
      }),
    );
  } catch {
    // Private browsing or full storage: keep working in memory.
  }
}

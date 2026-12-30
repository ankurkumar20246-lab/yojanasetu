/**
 * App state shape and validation helpers. Phase 4 persists this state encrypted
 * in Dexie (`src/storage/appState.ts`); the legacy localStorage reader remains
 * only as a one-time migration source and synchronous first-paint seed.
 */

import { isSupportedLanguage } from "../lib/data";
import { sanitizeProfile, type Profile } from "../lib/profileFields";
import { APP_STORAGE_KEY } from "../storage/keys";

export { APP_STORAGE_KEY };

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

/** Validate any untrusted object (legacy localStorage or decrypted Dexie value) into AppState. */
export function sanitizeAppState(candidate: unknown): AppState {
  if (!isRecord(candidate)) return { ...DEFAULT_APP_STATE };
  return {
    language:
      typeof candidate.language === "string" && isSupportedLanguage(candidate.language)
        ? candidate.language
        : "en",
    profile: sanitizeProfile(candidate.profile),
    lowLiteracyMode: candidate.lowLiteracyMode === true,
    lowBandwidthMode: candidate.lowBandwidthMode === true,
    fontScale: isFontScale(candidate.fontScale) ? candidate.fontScale : "normal",
    consentAccepted: candidate.consentAccepted === true,
  };
}

/** Synchronous seed from the Phase 3 localStorage key, if present. */
export function readAppState(): AppState {
  try {
    const raw = localStorage.getItem(APP_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_APP_STATE };
    const parsed: unknown = JSON.parse(raw);
    return sanitizeAppState(parsed);
  } catch {
    return { ...DEFAULT_APP_STATE };
  }
}

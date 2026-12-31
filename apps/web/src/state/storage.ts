/**
 * App state shape and validation helpers. Phase 5 persists profile, family
 * members, and preferences encrypted in Dexie (`src/storage/appState.ts`).
 * Assisted Mode keeps all citizen data in React memory only.
 */

import { isSupportedLanguage } from "../lib/languages";
import {
  createSelfMember,
  resolveActiveMemberId,
  sanitizeFamilyMembers,
  SELF_MEMBER_ID,
  type FamilyMember,
} from "../lib/family";
import { sanitizeProfile, type Profile } from "../lib/profileFields";
import { APP_STORAGE_KEY } from "../storage/keys";

export { APP_STORAGE_KEY };

export type FontScale = "normal" | "large" | "xlarge";

export interface AppState {
  readonly language: string;
  /** Primary ("self") citizen profile. The active member may be different. */
  readonly profile: Profile;
  readonly familyMembers: readonly FamilyMember[];
  readonly activeMemberId: string;
  readonly assistedMode: boolean;
  readonly lowLiteracyMode: boolean;
  readonly lowBandwidthMode: boolean;
  readonly fontScale: FontScale;
  readonly consentAccepted: boolean;
}

export const DEFAULT_APP_STATE: AppState = {
  language: "en",
  profile: {},
  familyMembers: [createSelfMember({})],
  activeMemberId: SELF_MEMBER_ID,
  assistedMode: false,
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
  const profile = sanitizeProfile(candidate.profile);
  const familyMembers = sanitizeFamilyMembers(candidate.familyMembers, profile);
  return {
    language:
      typeof candidate.language === "string" && isSupportedLanguage(candidate.language)
        ? candidate.language
        : "en",
    profile,
    familyMembers,
    activeMemberId: resolveActiveMemberId(familyMembers, candidate.activeMemberId),
    assistedMode: candidate.assistedMode === true,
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

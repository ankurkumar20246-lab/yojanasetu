/**
 * Encrypted Dexie persistence for application state, one-time migration from
 * the Phase 3 localStorage keys, and full data deletion. Assisted Mode is
 * memory-only and never calls the write path.
 */

import {
  FEEDBACK_ISSUE_TYPES,
  type FeedbackIssueType,
} from "../services/api";
import type { NewFeedbackItem } from "../services/feedbackQueue";
import { isSupportedLanguage } from "../lib/languages";
import {
  getActiveMember,
  resolveActiveMemberId,
  sanitizeFamilyMembers,
} from "../lib/family";
import { sanitizeProfile } from "../lib/profileFields";
import {
  DEFAULT_APP_STATE,
  sanitizeAppState,
  type AppState,
  type FontScale,
} from "../state/storage";
import {
  clearAllTables,
  db,
  loadEncryptedState,
  MIGRATION_MARKER_ID,
  saveEncryptedState,
  setMetaValue,
} from "./db";
import { APP_STORAGE_KEY, LEGACY_FEEDBACK_QUEUE_KEY, STORAGE_CLEARED_EVENT } from "./keys";

export interface StoredPreferences {
  readonly language: string;
  readonly lowLiteracyMode: boolean;
  readonly lowBandwidthMode: boolean;
  readonly fontScale: FontScale;
  readonly consentAccepted: boolean;
}

export function preferencesFromState(state: AppState): StoredPreferences {
  return {
    language: state.language,
    lowLiteracyMode: state.lowLiteracyMode,
    lowBandwidthMode: state.lowBandwidthMode,
    fontScale: state.fontScale,
    consentAccepted: state.consentAccepted,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isIssueType(value: unknown): value is FeedbackIssueType {
  return typeof value === "string" && (FEEDBACK_ISSUE_TYPES as readonly string[]).includes(value);
}

export function stateFromStored(
  profile: unknown,
  preferences: unknown,
  familyMembers?: unknown,
  activeMemberId?: unknown,
): AppState {
  const primaryProfile = sanitizeProfile(profile);
  const prefs = isRecord(preferences) ? preferences : {};
  const language =
    typeof prefs.language === "string" && isSupportedLanguage(prefs.language)
      ? prefs.language
      : "en";
  const members = sanitizeFamilyMembers(familyMembers, primaryProfile);
  return sanitizeAppState({
    ...prefs,
    language,
    profile: primaryProfile,
    familyMembers: members,
    activeMemberId: resolveActiveMemberId(members, activeMemberId),
    assistedMode: false,
  });
}

let writeChain: Promise<void> = Promise.resolve();

async function writeState(state: AppState): Promise<void> {
  if (state.assistedMode) return;
  const primaryProfile = sanitizeProfile(state.profile);
  const familyMembers = sanitizeFamilyMembers(state.familyMembers, primaryProfile);
  const activeMemberId = resolveActiveMemberId(familyMembers, state.activeMemberId);
  const activeProfile = getActiveMember(familyMembers, activeMemberId).profile;
  await saveEncryptedState("profile", primaryProfile);
  await saveEncryptedState("preferences", preferencesFromState(state));
  await saveEncryptedState("familyMembers", familyMembers);
  await saveEncryptedState("activeMemberId", activeMemberId);
  // Load the rules engine and scheme catalogue on demand so the entry chunk
  // stays lean; the snapshot is still persisted encrypted like every other slice.
  const { evaluateProfile } = await import("../lib/evaluation");
  await saveEncryptedState(
    "lastEvaluationSnapshot",
    evaluateProfile(activeProfile, state.language),
  );
}

/** Queue an encrypted write of profile, family, preferences, and the latest evaluation snapshot. */
export function persistAppState(state: AppState): Promise<void> {
  if (state.assistedMode) return Promise.resolve();
  const snapshot = state;
  writeChain = writeChain
    .catch(() => undefined)
    .then(() => writeState(snapshot));
  return writeChain;
}

/** Load the decrypted state from Dexie, or null when nothing has been stored yet. */
export async function loadStoredAppState(): Promise<AppState | null> {
  const [profile, preferences, familyMembers, activeMemberId] = await Promise.all([
    loadEncryptedState("profile"),
    loadEncryptedState("preferences"),
    loadEncryptedState("familyMembers"),
    loadEncryptedState("activeMemberId"),
  ]);
  if (
    profile === null &&
    preferences === null &&
    familyMembers === null &&
    activeMemberId === null
  ) {
    return null;
  }
  return stateFromStored(profile, preferences, familyMembers, activeMemberId);
}

function parseLegacyAppState(raw: string): AppState {
  try {
    const parsed: unknown = JSON.parse(raw);
    return sanitizeAppState(parsed);
  } catch {
    return { ...DEFAULT_APP_STATE };
  }
}

function parseLegacyQueue(raw: string): NewFeedbackItem[] {
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const items: NewFeedbackItem[] = [];
    for (const entry of parsed) {
      if (!isRecord(entry)) continue;
      if (
        typeof entry.client_report_id === "string" &&
        entry.client_report_id.length > 0 &&
        typeof entry.scheme_id === "string" &&
        isIssueType(entry.issue_type) &&
        typeof entry.description === "string" &&
        typeof entry.language === "string"
      ) {
        items.push({
          client_report_id: entry.client_report_id,
          scheme_id: entry.scheme_id,
          issue_type: entry.issue_type,
          description: entry.description,
          language: entry.language,
        });
      }
    }
    return items;
  } catch {
    return [];
  }
}

/**
 * Move Phase 3 plaintext localStorage state and queued reports into encrypted
 * Dexie rows, then remove the legacy keys. Returns true when legacy data existed.
 * Queued on the same write chain as persistence so a data wipe started during
 * boot cannot race a migration write. Assisted Mode legacy state is discarded
 * without writing citizen data to Dexie.
 */
export function migrateLegacyLocalStorage(): Promise<boolean> {
  const run = writeChain
    .catch(() => undefined)
    .then(() => migrateLegacyNow());
  writeChain = run.then(
    () => undefined,
    () => undefined,
  );
  return run;
}

async function migrateLegacyNow(): Promise<boolean> {
  let rawState: string | null = null;
  let rawQueue: string | null = null;
  try {
    rawState = localStorage.getItem(APP_STORAGE_KEY);
    rawQueue = localStorage.getItem(LEGACY_FEEDBACK_QUEUE_KEY);
  } catch {
    return false;
  }
  if (rawState === null && rawQueue === null) return false;

  const legacy = rawState !== null ? parseLegacyAppState(rawState) : null;
  if (legacy?.assistedMode === true) {
    try {
      localStorage.removeItem(APP_STORAGE_KEY);
      localStorage.removeItem(LEGACY_FEEDBACK_QUEUE_KEY);
    } catch {
      // Ignore read-only storage; nothing was written to Dexie.
    }
    return true;
  }

  if (legacy !== null) {
    await writeState(legacy);
  }

  if (rawQueue !== null) {
    const queued = parseLegacyQueue(rawQueue);
    const migratedAt = new Date().toISOString();
    for (const item of queued) {
      const existing = await db.feedbackQueue.get(item.client_report_id);
      if (existing) continue;
      await db.feedbackQueue.put({
        clientReportId: item.client_report_id,
        schemeId: item.scheme_id,
        issueType: item.issue_type,
        description: item.description,
        language: item.language,
        status: "pending",
        createdAt: migratedAt,
        syncedAt: null,
      });
    }
  }

  try {
    localStorage.removeItem(APP_STORAGE_KEY);
    localStorage.removeItem(LEGACY_FEEDBACK_QUEUE_KEY);
  } catch {
    // Storage may be read-only; the migrated rows already exist in Dexie.
  }
  await setMetaValue(MIGRATION_MARKER_ID, {
    migratedAt: new Date().toISOString(),
    source: "localStorage",
  });
  return true;
}

/**
 * Wipe every Dexie table (including the device key and reminders), then clear
 * localStorage and sessionStorage. Pending queued writes finish before the wipe.
 */
export async function clearPersistedAppState(): Promise<void> {
  writeChain = writeChain
    .catch(() => undefined)
    .then(() => clearAllTables());
  try {
    await writeChain;
  } catch {
    // IndexedDB may be unavailable; still clear web storage and in-memory state.
  }
  try {
    localStorage.clear();
    sessionStorage.clear();
  } catch {
    // Ignore unavailable storage.
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(STORAGE_CLEARED_EVENT));
  }
}

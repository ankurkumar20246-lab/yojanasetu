/**
 * Dexie database for encrypted app state, checklist ticks, and the offline
 * feedback queue. The device encryption key is a non-extractable AES-GCM
 * CryptoKey stored in the `meta` table; clearing data deletes it too.
 */

import Dexie, { type Table } from "dexie";
import type { FeedbackIssueType } from "../services/api";
import {
  decodeFallback,
  decryptJson,
  encodeFallback,
  encryptJson,
  generateDeviceKey,
  isDeviceKey,
  isWebCryptoAvailable,
  type CipherText,
  type EncryptionMode,
} from "./crypto";
import { DB_NAME } from "./keys";

export type EncryptedStateId =
  | "profile"
  | "preferences"
  | "familyMembers"
  | "activeMemberId"
  | "lastEvaluationSnapshot";
export type FeedbackQueueStatus = "pending" | "synced" | "failed";

export interface MetaRecord {
  readonly id: string;
  readonly value: unknown;
  readonly updatedAt: string;
}

export interface EncryptedStateRecord extends CipherText {
  readonly id: EncryptedStateId;
  readonly updatedAt: string;
}

export interface ChecklistRecord {
  readonly docId: string;
  readonly checked: boolean;
  readonly updatedAt: string;
}

export interface FeedbackQueueRecord {
  readonly clientReportId: string;
  readonly schemeId: string;
  readonly issueType: FeedbackIssueType;
  readonly description: string;
  readonly language: string;
  readonly status: FeedbackQueueStatus;
  readonly createdAt: string;
  readonly syncedAt: string | null;
}

export interface ReminderRecord {
  readonly id: string;
  readonly schemeSlug: string;
  readonly schemeTitle: string;
  readonly dueDate: string;
  readonly note: string;
  readonly enabled: boolean;
  readonly lastNotifiedAt: string | null;
  readonly createdAt: string;
}

export class YojanaSetuDB extends Dexie {
  meta!: Table<MetaRecord, string>;
  encryptedState!: Table<EncryptedStateRecord, EncryptedStateId>;
  checklistState!: Table<ChecklistRecord, string>;
  feedbackQueue!: Table<FeedbackQueueRecord, string>;
  reminders!: Table<ReminderRecord, string>;

  constructor() {
    super(DB_NAME);
    this.version(1).stores({
      meta: "id",
      encryptedState: "id, updatedAt",
      checklistState: "docId, updatedAt",
      feedbackQueue: "clientReportId, status, createdAt",
    });
    // v2 adds the non-PII reminders table; existing Phase 4 tables are preserved.
    this.version(2).stores({
      meta: "id",
      encryptedState: "id, updatedAt",
      checklistState: "docId, updatedAt",
      feedbackQueue: "clientReportId, status, createdAt",
      reminders: "id, dueDate, enabled, schemeSlug, createdAt",
    });
  }
}

export const db = new YojanaSetuDB();

export const DEVICE_KEY_ID = "device-encryption-key";
export const CRYPTO_STATUS_ID = "crypto-status";
export const MIGRATION_MARKER_ID = "legacy-localstorage-migration";

let cachedKey: CryptoKey | null = null;

function nowIso(): string {
  return new Date().toISOString();
}

async function loadExistingDeviceKey(): Promise<CryptoKey | null> {
  if (!isWebCryptoAvailable()) return null;
  if (cachedKey) return cachedKey;
  const existing = await db.meta.get(DEVICE_KEY_ID);
  if (existing && isDeviceKey(existing.value)) {
    cachedKey = existing.value;
    return cachedKey;
  }
  return null;
}

async function loadOrCreateDeviceKey(): Promise<CryptoKey | null> {
  if (!isWebCryptoAvailable()) return null;
  const existingKey = await loadExistingDeviceKey();
  if (existingKey) return existingKey;
  const key = await generateDeviceKey();
  await db.meta.put({ id: DEVICE_KEY_ID, value: key, updatedAt: nowIso() });
  cachedKey = key;
  return key;
}

/** Current at-rest encryption mode, for diagnostics and tests. */
export async function getEncryptionMode(): Promise<EncryptionMode> {
  const key = await loadOrCreateDeviceKey();
  return key ? "aes-gcm-256" : "unavailable";
}

/** Encrypt and upsert one state slice. Falls back to flagged plaintext only without Web Crypto. */
export async function saveEncryptedState(id: EncryptedStateId, value: unknown): Promise<void> {
  const key = await loadOrCreateDeviceKey();
  let cipher: CipherText;
  if (key) {
    cipher = await encryptJson(value, key);
    await db.meta.put({
      id: CRYPTO_STATUS_ID,
      value: { mode: "aes-gcm-256", fallback: false },
      updatedAt: nowIso(),
    });
  } else {
    cipher = encodeFallback(value);
    await db.meta.put({
      id: CRYPTO_STATUS_ID,
      value: { mode: "unavailable", fallback: true, reason: "web-crypto-unavailable" },
      updatedAt: nowIso(),
    });
  }
  await db.encryptedState.put({ id, ...cipher, updatedAt: nowIso() });
}

/** Read and decrypt one state slice. Returns null when absent or undecryptable. */
export async function loadEncryptedState(id: EncryptedStateId): Promise<unknown | null> {
  const record = await db.encryptedState.get(id);
  if (!record) return null;
  if (record.algorithm === "none") {
    return decodeFallback(record.ciphertext);
  }
  // Reading must never create a fresh key: if the key was cleared while a
  // read was in flight, the record is no longer decryptable.
  const key = await loadExistingDeviceKey();
  if (!key) return null;
  try {
    return await decryptJson(record, key);
  } catch {
    return null;
  }
}

/** Read a raw record without decrypting; used by tests to prove ciphertext at rest. */
export async function readRawEncryptedRecord(
  id: EncryptedStateId,
): Promise<EncryptedStateRecord | undefined> {
  return db.encryptedState.get(id);
}

export async function setMetaValue(id: string, value: unknown): Promise<void> {
  await db.meta.put({ id, value, updatedAt: nowIso() });
}

export async function getMetaValue(id: string): Promise<unknown> {
  const record = await db.meta.get(id);
  return record ? record.value : undefined;
}

export async function loadChecklistMap(): Promise<Record<string, boolean>> {
  const rows = await db.checklistState.toArray();
  const map: Record<string, boolean> = {};
  for (const row of rows) {
    map[row.docId] = row.checked;
  }
  return map;
}

export async function setChecklistChecked(docId: string, checked: boolean): Promise<void> {
  await db.checklistState.put({ docId, checked, updatedAt: nowIso() });
}

/** Clear every table and forget the cached device key. */
export async function clearAllTables(): Promise<void> {
  cachedKey = null;
  await db.transaction(
    "rw",
    db.meta,
    db.encryptedState,
    db.checklistState,
    db.feedbackQueue,
    db.reminders,
    async () => {
      await Promise.all([
        db.meta.clear(),
        db.encryptedState.clear(),
        db.checklistState.clear(),
        db.feedbackQueue.clear(),
        db.reminders.clear(),
      ]);
    },
  );
}

/** Delete the whole IndexedDB database and key cache. Used on data deletion and in tests. */
export async function resetLocalDatabase(): Promise<void> {
  cachedKey = null;
  try {
    db.close();
    await db.delete();
  } catch {
    // The database may not exist yet.
  }
}

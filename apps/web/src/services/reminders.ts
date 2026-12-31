/**
 * Local-only deadline reminders: Dexie persistence (non-PII), due-soon date
 * helpers, RFC 5545 calendar export, and strictly opt-in browser notifications.
 */

import { containsSensitiveIdentifier } from "../lib/privacy";
import type { ReminderRecord } from "../storage/db";

export type { ReminderRecord };

export const REMINDER_TITLE_MAX = 160;
export const REMINDER_NOTE_MAX = 240;
export const REMINDER_SLUG_MAX = 100;
export const DUE_SOON_DAYS = 3;

export interface ReminderInput {
  readonly schemeSlug: string;
  readonly schemeTitle: string;
  readonly dueDate: string;
  readonly note?: string;
  readonly enabled?: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function pad2(value: number): string {
  return String(value).padStart(2, "0");
}

/** Local calendar date as YYYY-MM-DD (never UTC-shifted). */
export function localDateKey(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function isValidDateKey(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [yearText, monthText, dayText] = value.split("-");
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return false;
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day
  );
}

export function parseDateKey(dateKey: string): Date {
  const [yearText, monthText, dayText] = dateKey.split("-");
  return new Date(Number(yearText), Number(monthText) - 1, Number(dayText));
}

export function addDaysToDateKey(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + days);
  return localDateKey(date);
}

export function sanitizeReminderTitle(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, REMINDER_TITLE_MAX);
}

export function sanitizeReminderSlug(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.trim().toLowerCase().replace(/[^a-z0-9-]/g, "").slice(0, REMINDER_SLUG_MAX);
}

export function sanitizeReminderNote(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim().slice(0, REMINDER_NOTE_MAX);
}

export function reminderNoteHasSensitiveIdentifier(note: string): boolean {
  return containsSensitiveIdentifier(note);
}

export function createReminderId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return `reminder-${cryptoApi.randomUUID()}`;
  }
  return `reminder-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/** Validate and normalise a new reminder; returns null when a required field is invalid. */
export function buildReminderRecord(
  input: ReminderInput,
  now: Date = new Date(),
): ReminderRecord | null {
  const schemeSlug = sanitizeReminderSlug(input.schemeSlug);
  const schemeTitle = sanitizeReminderTitle(input.schemeTitle);
  const note = sanitizeReminderNote(input.note);
  if (schemeSlug === "" || schemeTitle === "" || !isValidDateKey(input.dueDate)) return null;
  if (reminderNoteHasSensitiveIdentifier(note)) return null;
  return {
    id: createReminderId(),
    schemeSlug,
    schemeTitle,
    dueDate: input.dueDate,
    note,
    enabled: input.enabled !== false,
    lastNotifiedAt: null,
    createdAt: now.toISOString(),
  };
}

export function sortReminders(reminders: readonly ReminderRecord[]): ReminderRecord[] {
  return [...reminders].sort((left, right) => {
    if (left.dueDate !== right.dueDate) return left.dueDate < right.dueDate ? -1 : 1;
    if (left.createdAt !== right.createdAt) return left.createdAt < right.createdAt ? -1 : 1;
    return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
  });
}

export function sanitizeReminderRecord(candidate: unknown): ReminderRecord | null {
  if (!isRecord(candidate)) return null;
  const built = buildReminderRecord(
    {
      schemeSlug: typeof candidate.schemeSlug === "string" ? candidate.schemeSlug : "",
      schemeTitle: typeof candidate.schemeTitle === "string" ? candidate.schemeTitle : "",
      dueDate: typeof candidate.dueDate === "string" ? candidate.dueDate : "",
      note: typeof candidate.note === "string" ? candidate.note : "",
      enabled: candidate.enabled !== false,
    },
    typeof candidate.createdAt === "string" ? new Date(candidate.createdAt) : new Date(),
  );
  if (!built) return null;
  return {
    ...built,
    id: typeof candidate.id === "string" && candidate.id.length > 0 ? candidate.id : built.id,
    lastNotifiedAt:
      typeof candidate.lastNotifiedAt === "string" ? candidate.lastNotifiedAt : null,
  };
}

/** Reminders due today, overdue, or within the next 3 days. */
export function dueSoonReminders(
  reminders: readonly ReminderRecord[],
  now: Date = new Date(),
): ReminderRecord[] {
  const today = localDateKey(now);
  const windowEnd = addDaysToDateKey(today, DUE_SOON_DAYS);
  return sortReminders(
    reminders.filter((reminder) => reminder.enabled && reminder.dueDate <= windowEnd),
  );
}

export function wasNotifiedOn(reminder: ReminderRecord, dateKey: string): boolean {
  if (!reminder.lastNotifiedAt) return false;
  const parsed = new Date(reminder.lastNotifiedAt);
  if (Number.isNaN(parsed.getTime())) return false;
  return localDateKey(parsed) === dateKey;
}

export function remindersToNotify(
  reminders: readonly ReminderRecord[],
  now: Date = new Date(),
): ReminderRecord[] {
  const today = localDateKey(now);
  return dueSoonReminders(reminders, now).filter((reminder) => !wasNotifiedOn(reminder, today));
}

// ---------- Dexie persistence (normal mode only; Assisted Mode uses React memory) ----------

async function remindersTable() {
  // Dexie is loaded on demand so the main entry chunk stays lean.
  const { db } = await import("../storage/db");
  return db.reminders;
}

export async function listReminders(): Promise<ReminderRecord[]> {
  const table = await remindersTable();
  const rows = await table.toArray();
  return sortReminders(rows);
}

export async function createReminder(input: ReminderInput): Promise<ReminderRecord | null> {
  const record = buildReminderRecord(input);
  if (!record) return null;
  const table = await remindersTable();
  await table.put(record);
  return record;
}

export async function markReminderDoneInDb(
  id: string,
  done: boolean = true,
): Promise<ReminderRecord | null> {
  const table = await remindersTable();
  const existing = await table.get(id);
  if (!existing) return null;
  const updated: ReminderRecord = { ...existing, enabled: !done };
  await table.put(updated);
  return updated;
}

export async function deleteReminderFromDb(id: string): Promise<void> {
  const table = await remindersTable();
  await table.delete(id);
}

export async function markReminderNotifiedInDb(
  id: string,
  notifiedAt: string = new Date().toISOString(),
): Promise<ReminderRecord | null> {
  const table = await remindersTable();
  const existing = await table.get(id);
  if (!existing) return null;
  const updated: ReminderRecord = { ...existing, lastNotifiedAt: notifiedAt };
  await table.put(updated);
  return updated;
}

// ---------- RFC 5545 calendar export ----------

export function icsEscapeText(value: string): string {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r?\n/g, "\\n")
    .replace(/;/g, "\\;")
    .replace(/,/g, "\\,");
}

function utf8Length(text: string): number {
  return new TextEncoder().encode(text).length;
}

/** Fold content lines at 75 octets as required by RFC 5545. */
export function foldIcsLine(line: string): string {
  if (utf8Length(line) <= 75) return line;
  const parts: string[] = [];
  let current = "";
  let currentBytes = 0;
  for (const char of line) {
    const charBytes = utf8Length(char);
    const limit = parts.length === 0 ? 75 : 74;
    if (currentBytes + charBytes > limit) {
      parts.push(current);
      current = char;
      currentBytes = charBytes;
    } else {
      current += char;
      currentBytes += charBytes;
    }
  }
  if (current !== "") parts.push(current);
  return parts.map((part, index) => (index === 0 ? part : ` ${part}`)).join("\r\n");
}

function icsUtcStamp(date: Date): string {
  return date
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d{3}Z$/, "Z");
}

function icsDateValue(dateKey: string): string {
  return dateKey.replace(/-/g, "");
}

/** Build a valid single-event RFC 5545 calendar for one deadline reminder. */
export function buildReminderIcs(
  reminder: Pick<ReminderRecord, "id" | "schemeTitle" | "dueDate" | "note">,
  now: Date = new Date(),
  disclaimer: string = "",
): string {
  const start = icsDateValue(reminder.dueDate);
  const end = icsDateValue(addDaysToDateKey(reminder.dueDate, 1));
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//YojanaSetu//Deadline Reminders//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${reminder.id}@yojanasetu.local`,
    `DTSTAMP:${icsUtcStamp(now)}`,
    `DTSTART;VALUE=DATE:${start}`,
    `DTEND;VALUE=DATE:${end}`,
    `SUMMARY:${icsEscapeText(reminder.schemeTitle)}`,
  ];
  const description = [reminder.note, disclaimer]
    .filter((part) => part.trim() !== "")
    .join("\n");
  lines.push(`DESCRIPTION:${icsEscapeText(description)}`);
  lines.push("TRANSP:OPAQUE");
  lines.push("END:VEVENT");
  lines.push("END:VCALENDAR");
  return `${lines.map(foldIcsLine).join("\r\n")}\r\n`;
}

export function reminderIcsFilename(reminder: Pick<ReminderRecord, "schemeSlug" | "dueDate">): string {
  const slug = sanitizeReminderSlug(reminder.schemeSlug) || "reminder";
  return `yojanasetu-${slug}-${reminder.dueDate}.ics`;
}

// ---------- Opt-in browser notifications ----------

export type BrowserNotificationState =
  | "unsupported"
  | "default"
  | "granted"
  | "denied";

export function browserNotificationState(): BrowserNotificationState {
  if (typeof Notification === "undefined") return "unsupported";
  const permission = Notification.permission;
  if (permission === "granted" || permission === "denied") return permission;
  return "default";
}

/** Call only from an explicit user action such as the Enable button. */
export async function requestBrowserNotificationPermission(): Promise<BrowserNotificationState> {
  if (typeof Notification === "undefined") return "unsupported";
  if (Notification.permission === "granted" || Notification.permission === "denied") {
    return Notification.permission;
  }
  try {
    if (typeof Notification.requestPermission !== "function") return "unsupported";
    const result = await Notification.requestPermission();
    return result === "granted" || result === "denied" ? result : "default";
  } catch {
    return "default";
  }
}

/** Fire one native notification; never throws when unsupported or blocked. */
export function showReminderNotification(reminder: ReminderRecord): boolean {
  if (browserNotificationState() !== "granted") return false;
  try {
    const body = [reminder.dueDate, reminder.note].filter((part) => part !== "").join(" - ");
    new Notification(reminder.schemeTitle, { body, tag: `yojanasetu-${reminder.id}` });
    return true;
  } catch {
    return false;
  }
}

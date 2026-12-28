/** Offline feedback queue stored in localStorage until connectivity returns. */

import type { FeedbackCreateRequest, FeedbackIssueType } from "./api";
import { FEEDBACK_ISSUE_TYPES } from "./api";

export const FEEDBACK_QUEUE_KEY = "yojanasetu:feedback-queue:v1";

export interface QueuedFeedback extends FeedbackCreateRequest {
  readonly client_report_id: string;
  readonly queued_at: string;
}

function isIssueType(value: unknown): value is FeedbackIssueType {
  return typeof value === "string" && (FEEDBACK_ISSUE_TYPES as readonly string[]).includes(value);
}

function isQueuedFeedback(value: unknown): value is QueuedFeedback {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const record = value as Record<string, unknown>;
  return (
    typeof record.client_report_id === "string" &&
    typeof record.scheme_id === "string" &&
    isIssueType(record.issue_type) &&
    typeof record.description === "string" &&
    typeof record.language === "string" &&
    typeof record.queued_at === "string"
  );
}

export function readFeedbackQueue(): QueuedFeedback[] {
  try {
    const raw = localStorage.getItem(FEEDBACK_QUEUE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isQueuedFeedback);
  } catch {
    return [];
  }
}

export function enqueueFeedback(item: QueuedFeedback): QueuedFeedback[] {
  const existing = readFeedbackQueue().filter(
    (queued) => queued.client_report_id !== item.client_report_id,
  );
  const next = [...existing, item];
  try {
    localStorage.setItem(FEEDBACK_QUEUE_KEY, JSON.stringify(next));
  } catch {
    // Storage may be unavailable; the caller still informs the user.
  }
  return next;
}

export function clearFeedbackQueue(): void {
  try {
    localStorage.removeItem(FEEDBACK_QUEUE_KEY);
  } catch {
    // Ignore unavailable storage.
  }
}

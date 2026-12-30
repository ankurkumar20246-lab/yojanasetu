/**
 * Dexie-backed offline feedback queue. Reports carry a client-generated
 * `clientReportId` so retries are idempotent against POST /api/v1/feedback.
 */

import { db, type FeedbackQueueRecord, type FeedbackQueueStatus } from "../storage/db";
import { LEGACY_FEEDBACK_QUEUE_KEY } from "../storage/keys";
import type { FeedbackCreateRequest } from "./api";

/** Legacy localStorage key, kept for migration and compatibility. */
export const FEEDBACK_QUEUE_KEY = LEGACY_FEEDBACK_QUEUE_KEY;

export type { FeedbackQueueRecord, FeedbackQueueStatus };

export interface NewFeedbackItem extends FeedbackCreateRequest {
  readonly client_report_id: string;
}

export async function enqueueFeedback(item: NewFeedbackItem): Promise<FeedbackQueueRecord> {
  const record: FeedbackQueueRecord = {
    clientReportId: item.client_report_id,
    schemeId: item.scheme_id,
    issueType: item.issue_type,
    description: item.description,
    language: item.language,
    status: "pending",
    createdAt: new Date().toISOString(),
    syncedAt: null,
  };
  await db.feedbackQueue.put(record);
  return record;
}

/** All queued reports in creation order. */
export async function readFeedbackQueue(): Promise<FeedbackQueueRecord[]> {
  return db.feedbackQueue.orderBy("createdAt").toArray();
}

export async function listPendingFeedback(): Promise<FeedbackQueueRecord[]> {
  return db.feedbackQueue.where("status").equals("pending").sortBy("createdAt");
}

export async function pendingFeedbackCount(): Promise<number> {
  return db.feedbackQueue.where("status").equals("pending").count();
}

export async function markFeedbackSynced(
  clientReportId: string,
  syncedAt: string = new Date().toISOString(),
): Promise<void> {
  await db.feedbackQueue.update(clientReportId, { status: "synced", syncedAt });
}

export async function markFeedbackFailed(clientReportId: string): Promise<void> {
  await db.feedbackQueue.update(clientReportId, { status: "failed" });
}

export async function clearFeedbackQueue(): Promise<void> {
  await db.feedbackQueue.clear();
}

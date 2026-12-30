/**
 * Offline feedback submission and replay. New reports are sent immediately
 * when online; network failures are stored in Dexie and replayed on boot, on
 * the window `online` event, or from the top bar "Sync now" button.
 */

import {
  ApiValidationError,
  submitFeedback,
  type FeedbackCreateRequest,
} from "./api";
import {
  enqueueFeedback,
  listPendingFeedback,
  markFeedbackFailed,
  markFeedbackSynced,
  pendingFeedbackCount,
  type NewFeedbackItem,
} from "./feedbackQueue";

export interface SyncResult {
  readonly synced: number;
  readonly failed: number;
  readonly pending: number;
}

function browserIsOffline(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

/**
 * Submit feedback now when online, otherwise queue it. A 422 validation error
 * from the server is re-thrown so the dialog can show an error instead of
 * queueing a payload the server already refused.
 */
export async function submitOrQueueFeedback(
  payload: NewFeedbackItem,
): Promise<"success" | "queued"> {
  if (browserIsOffline()) {
    await enqueueFeedback(payload);
    return "queued";
  }
  try {
    await submitFeedback(payload);
    return "success";
  } catch (error) {
    if (error instanceof ApiValidationError) throw error;
    await enqueueFeedback(payload);
    return "queued";
  }
}

/**
 * Replay every pending report once. 200, 201, and 409 (idempotent duplicate
 * client_report_id) mark a report synced; permanent 422 rejections are marked
 * failed; network errors stop the pass and leave reports pending.
 */
export async function syncPendingFeedback(): Promise<SyncResult> {
  if (browserIsOffline()) {
    return { synced: 0, failed: 0, pending: await pendingFeedbackCount() };
  }
  const pendingItems = await listPendingFeedback();
  let synced = 0;
  let failed = 0;
  for (const item of pendingItems) {
    const payload: FeedbackCreateRequest = {
      client_report_id: item.clientReportId,
      scheme_id: item.schemeId,
      issue_type: item.issueType,
      description: item.description,
      language: item.language,
    };
    try {
      await submitFeedback(payload);
      await markFeedbackSynced(item.clientReportId);
      synced += 1;
    } catch (error) {
      if (error instanceof ApiValidationError) {
        await markFeedbackFailed(item.clientReportId);
        failed += 1;
        continue;
      }
      break;
    }
  }
  return { synced, failed, pending: await pendingFeedbackCount() };
}

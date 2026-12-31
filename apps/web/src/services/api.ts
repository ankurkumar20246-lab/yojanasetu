/** Optional FastAPI client matching docs/openapi.json. Every call degrades silently to local evaluation. */

import type { EvaluationResult, EvaluationStatus } from "@yojanasetu/rules-engine";
import type { ProfileValue } from "../lib/profileFields";
import type { HelpCenterListResponse } from "../types/help";

export const REQUEST_TIMEOUT_MS = 4000;

function resolveApiBaseUrl(): string {
  const configured: unknown = import.meta.env.VITE_API_BASE_URL;
  if (typeof configured === "string" && configured.trim() !== "") {
    return configured.trim().replace(/\/+$/, "");
  }
  return "http://127.0.0.1:8000";
}

export const API_BASE_URL = resolveApiBaseUrl();

export class ApiUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ApiUnavailableError";
  }
}

export class ApiValidationError extends Error {
  readonly status: number;

  constructor(message: string, status = 422) {
    super(message);
    this.name = "ApiValidationError";
    this.status = status;
  }
}

/** HTTP 409 means a feedback report with the same client_report_id already exists. */
export class ApiConflictError extends Error {
  readonly status = 409;

  constructor(message = "This report was already received.") {
    super(message);
    this.name = "ApiConflictError";
  }
}

/** HTTP 401 from the token-guarded admin endpoints. */
export class ApiAuthError extends Error {
  readonly status = 401;

  constructor(message = "Admin token required") {
    super(message);
    this.name = "ApiAuthError";
  }
}

/** HTTP 404 for a missing scheme, submission, version, or change task. */
export class ApiNotFoundError extends Error {
  readonly status: number;

  constructor(message = "Not found", status = 404) {
    super(message);
    this.name = "ApiNotFoundError";
    this.status = status;
  }
}

export interface IntakeQuestionOption {
  readonly value: string;
  readonly label: string;
}

export interface IntakeQuestion {
  readonly field: string;
  readonly question: string;
  readonly input_type: string;
  readonly options: readonly IntakeQuestionOption[];
  readonly allow_skip: boolean;
  readonly skip_label: string;
}

export interface IntakeExtractRequest {
  readonly text: string;
  readonly current_profile: Readonly<Record<string, ProfileValue>>;
  readonly lang: string;
}

export interface IntakeExtractResponse {
  readonly extracted_fields: Readonly<Record<string, ProfileValue>>;
  readonly merged_profile: Readonly<Record<string, ProfileValue>>;
  readonly next_question: IntakeQuestion | null;
  readonly missing_fields: readonly string[];
  readonly progress_percent: number;
  readonly degraded: boolean;
  readonly follow_up_question?: string | null;
}

export interface ExplainRequest {
  readonly evaluation_result: EvaluationResult;
  readonly lang: string;
}

export interface ExplainResponse {
  readonly scheme_id: string;
  readonly scheme_title: string;
  readonly status: EvaluationStatus;
  readonly explanation: string;
  readonly degraded: boolean;
}

export type FeedbackIssueType =
  | "wrong_amount"
  | "wrong_eligibility"
  | "broken_link"
  | "outdated_deadline"
  | "translation_error"
  | "other";

export const FEEDBACK_ISSUE_TYPES: readonly FeedbackIssueType[] = [
  "wrong_amount",
  "wrong_eligibility",
  "broken_link",
  "outdated_deadline",
  "translation_error",
  "other",
];

export interface FeedbackCreateRequest {
  readonly client_report_id?: string | null;
  readonly scheme_id: string;
  readonly issue_type: FeedbackIssueType;
  readonly description: string;
  readonly language: string;
}

export interface FeedbackResponse {
  readonly id: string;
  readonly client_report_id: string | null;
  readonly scheme_id: string;
  readonly issue_type: FeedbackIssueType;
  readonly description: string;
  readonly language: string;
  readonly status: "pending" | "reviewed" | "resolved" | "dismissed";
  readonly created_at: string;
}

interface JsonResult<T> {
  readonly status: number;
  readonly data: T;
}

async function readValidationMessage(response: Response): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "detail" in body) {
      const detail = body.detail;
      if (typeof detail === "string") return detail;
    }
  } catch {
    // Ignore malformed error bodies.
  }
  return "The request was not accepted.";
}

export async function requestJson<T>(
  path: string,
  init: RequestInit,
  timeoutMs: number = REQUEST_TIMEOUT_MS,
): Promise<JsonResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...(init.body ? { "Content-Type": "application/json" } : {}),
        ...init.headers,
      },
    });
  } catch {
    throw new ApiUnavailableError("The optional service is not reachable.");
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 422) {
    throw new ApiValidationError(await readValidationMessage(response), 422);
  }
  if (response.status === 409) {
    throw new ApiConflictError();
  }
  if (response.status === 401) {
    throw new ApiAuthError(await readValidationMessage(response));
  }
  if (response.status === 404) {
    throw new ApiNotFoundError(await readValidationMessage(response));
  }
  if (!response.ok) {
    throw new ApiUnavailableError(`The optional service returned ${response.status}.`);
  }
  try {
    const data = (await response.json()) as T;
    return { status: response.status, data };
  } catch {
    throw new ApiUnavailableError("The optional service returned an invalid response.");
  }
}

/** POST /api/v1/intake/extract */
export async function extractIntake(payload: IntakeExtractRequest): Promise<IntakeExtractResponse> {
  const result = await requestJson<IntakeExtractResponse>("/api/v1/intake/extract", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return result.data;
}

/** POST /api/v1/explain */
export async function explainResult(payload: ExplainRequest): Promise<ExplainResponse> {
  const result = await requestJson<ExplainResponse>("/api/v1/explain", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return result.data;
}

/**
 * POST /api/v1/feedback. 201 creates a report, 200 is an idempotent replay,
 * and 409 is treated as an idempotent success by the offline sync queue.
 */
export async function submitFeedback(
  payload: FeedbackCreateRequest,
): Promise<{ status: number; report: FeedbackResponse | null }> {
  try {
    const result = await requestJson<FeedbackResponse>("/api/v1/feedback", {
      method: "POST",
      body: JSON.stringify(payload),
    });
    return { status: result.status, report: result.data };
  } catch (error) {
    if (error instanceof ApiConflictError) {
      return { status: 409, report: null };
    }
    throw error;
  }
}

/** GET /api/v1/help-centers (optional; offline pages use the bundled mirror). */
export async function fetchHelpCenters(): Promise<HelpCenterListResponse> {
  const result = await requestJson<HelpCenterListResponse>("/api/v1/help-centers", {
    method: "GET",
  });
  return result.data;
}

export interface TtsRequest {
  readonly text: string;
  readonly target_lang: string;
}

export interface TtsResponse {
  readonly audio_base64: string;
  readonly audio_mime_type: string;
  readonly language: string;
  readonly degraded: boolean;
  readonly fallback_mode?: string | null;
}

export interface AsrRequest {
  readonly audio_base64: string;
  readonly source_lang: string;
}

export interface AsrResponse {
  readonly text: string;
  readonly language: string;
  readonly degraded: boolean;
  readonly fallback_mode?: string | null;
}

/** Optional BHASHINI-mode adapter: POST /api/v1/voice/tts. */
export async function synthesizeSpeech(payload: TtsRequest): Promise<TtsResponse> {
  const result = await requestJson<TtsResponse>("/api/v1/voice/tts", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return result.data;
}

/** Optional BHASHINI-mode adapter: POST /api/v1/voice/asr. */
export async function recognizeSpeech(payload: AsrRequest): Promise<AsrResponse> {
  const result = await requestJson<AsrResponse>("/api/v1/voice/asr", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return result.data;
}

export interface QARequest {
  readonly question: string;
  readonly lang: string;
  readonly scheme_slug?: string;
}

export interface QACitation {
  readonly scheme_id: string;
  readonly slug: string;
  readonly title: string;
  readonly section: string;
  readonly source_url: string;
  readonly excerpt: string;
}

export interface QAResponse {
  readonly answer: string;
  readonly grounded: boolean;
  readonly citations: readonly QACitation[];
  readonly disclaimer: string;
}

/** POST /api/v1/qa — strictly grounded Q&A over loaded scheme records. */
export async function askQuestion(payload: QARequest): Promise<QAResponse> {
  const result = await requestJson<QAResponse>("/api/v1/qa", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return result.data;
}

export function generateClientReportId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }
  return `report-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

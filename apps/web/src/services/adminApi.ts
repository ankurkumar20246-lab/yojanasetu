/**
 * Optional token-guarded admin rule portal client.
 * The token is only passed in the X-Admin-Token header from component memory.
 */

import {
  ApiAuthError,
  ApiConflictError,
  ApiNotFoundError,
  ApiUnavailableError,
  ApiValidationError,
  requestJson,
} from "./api";

const ADMIN_TIMEOUT_MS = 15000;

export interface RuleSubmission {
  readonly id: string;
  readonly scheme_id: string;
  readonly scheme_slug: string;
  readonly base_version: string | null;
  readonly proposed_yaml: string;
  readonly diff: string;
  readonly status: "pending" | "approved" | "rejected";
  readonly submitted_by: string;
  readonly review_note: string | null;
  readonly created_at: string;
  readonly reviewed_at: string | null;
}

export interface RuleSubmissionCreateResponse {
  readonly submission: RuleSubmission;
  readonly cases_checked: number;
}

export interface RulePreviewResponse {
  readonly valid: boolean;
  readonly cases_checked: number;
  readonly diff: string;
  readonly detail: string | null;
  readonly scheme_slug: string | null;
}

export interface RuleCurrentYamlResponse {
  readonly slug: string;
  readonly yaml_content: string;
  readonly version: string | null;
}

export interface RuleSubmissionListResponse {
  readonly submissions: readonly RuleSubmission[];
  readonly total: number;
}

export interface RuleVersion {
  readonly id: string;
  readonly scheme_id: string;
  readonly scheme_slug: string;
  readonly version_number: number;
  readonly yaml_content: string;
  readonly diff: string;
  readonly submission_id: string | null;
  readonly change_note: string | null;
  readonly created_at: string;
}

export interface RuleSubmissionApproveResponse {
  readonly submission: RuleSubmission;
  readonly version: RuleVersion;
}

export interface RuleVersionListResponse {
  readonly versions: readonly RuleVersion[];
  readonly total: number;
}

export interface ChangeMonitorRunResponse {
  readonly checked: number;
  readonly changed: number;
  readonly baseline_created: number;
  readonly tasks_created: number;
  readonly failures: readonly string[];
}

export interface ChangeTask {
  readonly id: string;
  readonly scheme_id: string;
  readonly scheme_slug: string;
  readonly source_url: string;
  readonly old_hash: string | null;
  readonly new_hash: string;
  readonly status: "open" | "resolved" | "dismissed";
  readonly detected_at: string;
  readonly resolved_at: string | null;
  readonly resolution_note: string | null;
}

export interface ChangeTaskListResponse {
  readonly tasks: readonly ChangeTask[];
  readonly total: number;
}

function adminHeaders(token: string, hasBody: boolean): Record<string, string> {
  return {
    "X-Admin-Token": token,
    ...(hasBody ? { "Content-Type": "application/json" } : {}),
  };
}

async function adminRequest<T>(
  path: string,
  token: string,
  init: RequestInit = { method: "GET" },
): Promise<T> {
  const hasBody = init.body !== undefined && init.body !== null;
  const result = await requestJson<T>(
    path,
    { ...init, headers: { ...adminHeaders(token, hasBody), ...init.headers } },
    ADMIN_TIMEOUT_MS,
  );
  return result.data;
}

export async function fetchAdminSchemeYaml(
  slug: string,
  token: string,
): Promise<RuleCurrentYamlResponse> {
  return adminRequest<RuleCurrentYamlResponse>(
    `/api/v1/admin/schemes/${encodeURIComponent(slug)}/yaml`,
    token,
  );
}

export async function previewAdminRuleChange(
  proposedYaml: string,
  token: string,
): Promise<RulePreviewResponse> {
  return adminRequest<RulePreviewResponse>("/api/v1/admin/preview", token, {
    method: "POST",
    body: JSON.stringify({ proposed_yaml: proposedYaml }),
  });
}

export async function submitAdminRuleChange(
  payload: { proposed_yaml: string; submitted_by?: string; review_note?: string | null },
  token: string,
): Promise<RuleSubmissionCreateResponse> {
  return adminRequest<RuleSubmissionCreateResponse>("/api/v1/admin/submissions", token, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function listAdminSubmissions(
  token: string,
  status?: RuleSubmission["status"],
): Promise<RuleSubmissionListResponse> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return adminRequest<RuleSubmissionListResponse>(
    `/api/v1/admin/submissions${query}`,
    token,
  );
}

export async function approveAdminSubmission(
  submissionId: string,
  token: string,
): Promise<RuleSubmissionApproveResponse> {
  return adminRequest<RuleSubmissionApproveResponse>(
    `/api/v1/admin/submissions/${encodeURIComponent(submissionId)}/approve`,
    token,
    { method: "POST" },
  );
}

export async function rejectAdminSubmission(
  submissionId: string,
  reviewNote: string | null,
  token: string,
): Promise<RuleSubmission> {
  return adminRequest<RuleSubmission>(
    `/api/v1/admin/submissions/${encodeURIComponent(submissionId)}/reject`,
    token,
    { method: "POST", body: JSON.stringify({ review_note: reviewNote }) },
  );
}

export async function listAdminVersions(
  slug: string,
  token: string,
): Promise<RuleVersionListResponse> {
  return adminRequest<RuleVersionListResponse>(
    `/api/v1/admin/schemes/${encodeURIComponent(slug)}/versions`,
    token,
  );
}

export async function rollbackAdminScheme(
  slug: string,
  versionNumber: number,
  token: string,
): Promise<RuleVersion> {
  return adminRequest<RuleVersion>(
    `/api/v1/admin/schemes/${encodeURIComponent(slug)}/rollback/${versionNumber}`,
    token,
    { method: "POST" },
  );
}

export async function runAdminChangeMonitor(
  token: string,
): Promise<ChangeMonitorRunResponse> {
  return adminRequest<ChangeMonitorRunResponse>("/api/v1/admin/change-monitor/run", token, {
    method: "POST",
  });
}

export async function listAdminChangeTasks(
  token: string,
  status?: ChangeTask["status"],
): Promise<ChangeTaskListResponse> {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return adminRequest<ChangeTaskListResponse>(`/api/v1/admin/change-tasks${query}`, token);
}

export async function resolveAdminChangeTask(
  taskId: string,
  payload: { resolution_note?: string | null; dismiss?: boolean },
  token: string,
): Promise<ChangeTask> {
  return adminRequest<ChangeTask>(
    `/api/v1/admin/change-tasks/${encodeURIComponent(taskId)}/resolve`,
    token,
    { method: "POST", body: JSON.stringify(payload) },
  );
}

export type AdminErrorKind = "offline" | "auth" | "validation" | "not_found" | "error";

export interface ClassifiedAdminError {
  readonly kind: AdminErrorKind;
  readonly detail: string | null;
}

export function classifyAdminError(error: unknown): ClassifiedAdminError {
  if (error instanceof ApiAuthError) return { kind: "auth", detail: error.message };
  if (error instanceof ApiValidationError) return { kind: "validation", detail: error.message };
  if (error instanceof ApiNotFoundError) return { kind: "not_found", detail: error.message };
  if (error instanceof ApiConflictError) return { kind: "error", detail: error.message };
  if (error instanceof ApiUnavailableError) return { kind: "offline", detail: error.message };
  return { kind: "error", detail: error instanceof Error ? error.message : null };
}

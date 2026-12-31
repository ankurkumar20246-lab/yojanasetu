import type { TFunction } from "i18next";
import { classifyAdminError } from "../../services/adminApi";

export type AdminFeedbackKind = "offline" | "auth" | "error" | "success";

export interface AdminFeedback {
  readonly kind: AdminFeedbackKind;
  readonly message: string;
}

export type OnAdminFeedback = (feedback: AdminFeedback) => void;

/** Map a caught admin client error to a translated, user-facing notice. */
export function feedbackFromError(error: unknown, t: TFunction): AdminFeedback {
  const classified = classifyAdminError(error);
  switch (classified.kind) {
    case "offline":
      return { kind: "offline", message: t("admin.feedback.offline") };
    case "auth":
      return { kind: "auth", message: t("admin.feedback.auth") };
    case "validation":
      return {
        kind: "error",
        message: t("admin.feedback.validation", { detail: classified.detail ?? "" }),
      };
    case "not_found":
      return {
        kind: "error",
        message: t("admin.feedback.notFound", { detail: classified.detail ?? "" }),
      };
    default:
      return { kind: "error", message: t("admin.feedback.error") };
  }
}

export function tokenRequiredFeedback(t: TFunction): AdminFeedback {
  return { kind: "auth", message: t("admin.feedback.tokenRequired") };
}

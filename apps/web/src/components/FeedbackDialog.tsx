import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { containsSensitiveIdentifier } from "../lib/privacy";
import {
  ApiValidationError,
  FEEDBACK_ISSUE_TYPES,
  generateClientReportId,
  submitFeedback,
  type FeedbackCreateRequest,
  type FeedbackIssueType,
} from "../services/api";
import { enqueueFeedback } from "../services/feedbackQueue";
import { Dialog } from "./Dialog";

const DESCRIPTION_MAX = 1000;

interface FeedbackDialogProps {
  readonly schemeId: string;
  readonly language: string;
  readonly onClose: () => void;
  readonly onSubmitted: (outcome: "success" | "queued") => void;
}

type FeedbackError = "required" | "pii" | "failed";

const ERROR_KEYS: Readonly<Record<FeedbackError, string>> = {
  required: "detail.feedbackRequired",
  pii: "detail.feedbackPiiWarning",
  failed: "detail.feedbackError",
};

/**
 * "Is this wrong?" report form. Posts to the optional feedback endpoint with a
 * client-generated id so retries are idempotent. When the endpoint cannot be
 * reached, the report is queued in localStorage for later and the user is told.
 */
export function FeedbackDialog({
  schemeId,
  language,
  onClose,
  onSubmitted,
}: FeedbackDialogProps) {
  const { t } = useTranslation();
  const issueId = useId();
  const descriptionId = useId();
  const counterId = useId();
  const [clientReportId] = useState<string>(() => generateClientReportId());
  const [issueType, setIssueType] = useState<FeedbackIssueType | "">("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<FeedbackError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;
    const trimmed = description.trim();
    if (issueType === "" || trimmed === "") {
      setError("required");
      return;
    }
    if (containsSensitiveIdentifier(trimmed)) {
      setError("pii");
      return;
    }
    setError(null);
    setSubmitting(true);

    const payload: FeedbackCreateRequest = {
      client_report_id: clientReportId,
      scheme_id: schemeId,
      issue_type: issueType,
      description: trimmed,
      language,
    };

    try {
      await submitFeedback(payload);
      onSubmitted("success");
    } catch (caught) {
      if (caught instanceof ApiValidationError) {
        setError("failed");
        setSubmitting(false);
        return;
      }
      enqueueFeedback({ ...payload, client_report_id: clientReportId, queued_at: new Date().toISOString() });
      onSubmitted("queued");
    }
  }

  return (
    <Dialog title={t("detail.feedbackTitle")} onClose={onClose}>
      <p className="muted">{t("detail.feedbackIntro")}</p>
      <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="form-field">
          <label htmlFor={issueId} className="field-label">
            {t("detail.feedbackIssueLabel")}
          </label>
          <select
            id={issueId}
            className="field-input"
            value={issueType}
            required
            data-autofocus
            aria-invalid={error === "required" ? true : undefined}
            onChange={(event) => {
              const chosen = FEEDBACK_ISSUE_TYPES.find((item) => item === event.target.value) ?? "";
              setIssueType(chosen);
              if (error === "required") setError(null);
            }}
          >
            <option value="">{t("detail.feedbackIssuePlaceholder")}</option>
            {FEEDBACK_ISSUE_TYPES.map((type) => (
              <option key={type} value={type}>
                {t(`detail.issueTypes.${type}`)}
              </option>
            ))}
          </select>
        </div>

        <div className="form-field">
          <label htmlFor={descriptionId} className="field-label">
            {t("detail.feedbackDescriptionLabel")}
          </label>
          <textarea
            id={descriptionId}
            className="field-input field-textarea"
            rows={5}
            maxLength={DESCRIPTION_MAX}
            value={description}
            required
            placeholder={t("detail.feedbackDescriptionPlaceholder")}
            aria-describedby={counterId}
            aria-invalid={error === "pii" || error === "required" ? true : undefined}
            onChange={(event) => {
              setDescription(event.target.value);
              if (error === "pii" || error === "required") setError(null);
            }}
          />
          <p id={counterId} className="muted field-counter">
            {t("detail.feedbackCounter", {
              count: description.length,
              max: DESCRIPTION_MAX,
            })}
          </p>
        </div>

        {error ? (
          <p role="alert" className="form-error">
            {t(ERROR_KEYS[error])}
          </p>
        ) : null}

        <div className="form-actions">
          <button type="button" className="btn" onClick={onClose} disabled={submitting}>
            {t("detail.feedbackCancel")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? t("detail.feedbackSending") : t("detail.feedbackSubmit")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}

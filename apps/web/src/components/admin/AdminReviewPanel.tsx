import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  approveAdminSubmission,
  listAdminSubmissions,
  rejectAdminSubmission,
  type RuleSubmission,
} from "../../services/adminApi";
import { feedbackFromError, tokenRequiredFeedback, type OnAdminFeedback } from "./feedback";

interface AdminReviewPanelProps {
  readonly token: string;
  readonly onFeedback: OnAdminFeedback;
}

const STATUS_LABEL_KEYS: Readonly<Record<RuleSubmission["status"], string>> = {
  pending: "admin.review.statusPending",
  approved: "admin.review.statusApproved",
  rejected: "admin.review.statusRejected",
};

export function AdminReviewPanel({ token, onFeedback }: AdminReviewPanelProps) {
  const { t } = useTranslation();
  const [submissions, setSubmissions] = useState<readonly RuleSubmission[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Readonly<Record<string, string>>>({});

  async function loadSubmissions() {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    setLoading(true);
    try {
      const response = await listAdminSubmissions(token);
      setSubmissions(response.submissions);
      setLoaded(true);
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token.trim() !== "") {
      void loadSubmissions();
    }
    // Load once when the review panel opens with a token already in memory.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function replaceSubmission(updated: RuleSubmission) {
    setSubmissions((current) =>
      current.map((item) => (item.id === updated.id ? updated : item)),
    );
  }

  async function handleApprove(submission: RuleSubmission) {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    setBusyId(submission.id);
    try {
      const response = await approveAdminSubmission(submission.id, token);
      replaceSubmission(response.submission);
      onFeedback({
        kind: "success",
        message: t("admin.review.approveSuccess", {
          version: response.version.version_number,
          slug: response.version.scheme_slug,
        }),
      });
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setBusyId(null);
    }
  }

  async function handleReject(submission: RuleSubmission) {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    setBusyId(submission.id);
    try {
      const note = notes[submission.id]?.trim() ?? "";
      const updated = await rejectAdminSubmission(
        submission.id,
        note === "" ? null : note,
        token,
      );
      replaceSubmission(updated);
      onFeedback({
        kind: "success",
        message: t("admin.review.rejectSuccess", { slug: submission.scheme_slug }),
      });
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="card section-card" aria-labelledby="admin-review-heading">
      <div className="admin-panel-head">
        <h2 id="admin-review-heading" className="section-title">
          {t("admin.review.heading")}
        </h2>
        <button
          type="button"
          className="btn btn-compact"
          disabled={loading}
          onClick={() => void loadSubmissions()}
        >
          {t("admin.review.refresh")}
        </button>
      </div>
      <p className="muted section-help">{t("admin.review.help")}</p>

      {loading ? (
        <p className="muted" role="status">
          {t("admin.review.loading")}
        </p>
      ) : null}

      {!loading && loaded && submissions.length === 0 ? (
        <p className="muted">{t("admin.review.empty")}</p>
      ) : null}

      {!loaded && !loading ? (
        <p className="muted">{t("admin.review.empty")}</p>
      ) : null}

      <div className="admin-submission-list">
        {submissions.map((submission) => {
          const noteId = `admin-review-note-${submission.id}`;
          const headingId = `admin-submission-${submission.id}`;
          const isBusy = busyId === submission.id;
          return (
            <article
              key={submission.id}
              className="admin-submission-card"
              aria-labelledby={headingId}
            >
              <div className="admin-card-head">
                <h3 id={headingId} className="admin-card-title">
                  {submission.scheme_slug}
                </h3>
                <span
                  className={`tag ${
                    submission.status === "approved"
                      ? "tag-pass"
                      : submission.status === "rejected"
                        ? "tag-danger"
                        : "tag-warn"
                  }`}
                >
                  {t(STATUS_LABEL_KEYS[submission.status])}
                </span>
              </div>
              <dl className="admin-meta-grid">
                <div>
                  <dt>{t("admin.review.baseVersion")}</dt>
                  <dd>{submission.base_version ?? t("admin.review.notAvailable")}</dd>
                </div>
                <div>
                  <dt>{t("admin.review.submittedBy")}</dt>
                  <dd>{submission.submitted_by}</dd>
                </div>
                <div>
                  <dt>{t("admin.review.createdAt")}</dt>
                  <dd>
                    <time dateTime={submission.created_at}>{submission.created_at}</time>
                  </dd>
                </div>
              </dl>
              {submission.diff.trim() !== "" ? (
                <details className="admin-diff-details">
                  <summary>{t("admin.review.diffToggle")}</summary>
                  <pre className="admin-diff" tabIndex={0}>
                    {submission.diff}
                  </pre>
                </details>
              ) : null}
              {submission.review_note ? (
                <p className="muted">{submission.review_note}</p>
              ) : null}
              {submission.status === "pending" ? (
                <>
                  <div className="form-field">
                    <label htmlFor={noteId} className="field-label">
                      {t("admin.review.noteLabel")}
                    </label>
                    <textarea
                      id={noteId}
                      className="field-input field-textarea"
                      rows={2}
                      maxLength={1000}
                      placeholder={t("admin.review.notePlaceholder")}
                      value={notes[submission.id] ?? ""}
                      onChange={(event) =>
                        setNotes((current) => ({
                          ...current,
                          [submission.id]: event.target.value,
                        }))
                      }
                    />
                  </div>
                  <div className="form-actions">
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={isBusy}
                      onClick={() => void handleApprove(submission)}
                    >
                      {isBusy ? t("admin.review.approving") : t("admin.review.approve")}
                    </button>
                    <button
                      type="button"
                      className="btn btn-danger"
                      disabled={isBusy}
                      onClick={() => void handleReject(submission)}
                    >
                      {isBusy ? t("admin.review.rejecting") : t("admin.review.reject")}
                    </button>
                  </div>
                </>
              ) : null}
            </article>
          );
        })}
      </div>
    </section>
  );
}

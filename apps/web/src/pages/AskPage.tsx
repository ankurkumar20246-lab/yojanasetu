import { useId, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { Link, useSearchParams } from "react-router-dom";
import { BookOpen, ExternalLink, Search } from "lucide-react";
import { findBundledScheme, answerLocally } from "../lib/localQa";
import { containsSensitiveIdentifier } from "../lib/privacy";
import { localized, schemes } from "../lib/schemes";
import { askQuestion, type QAResponse } from "../services/api";
import { useApp } from "../state/AppContext";
import { useSyncStatus } from "../state/SyncContext";

type AnswerMode = "online" | "local";

type AskState =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | {
      readonly status: "ready";
      readonly result: QAResponse;
      readonly mode: AnswerMode;
      readonly fellBack: boolean;
    };

/**
 * Grounded Q&A page. Uses POST /api/v1/qa when the optional local service is
 * reachable and falls back to on-device BM25 search over bundled schemes.json.
 */
export function AskPage() {
  const { t } = useTranslation();
  const app = useApp();
  const sync = useSyncStatus();
  const [searchParams] = useSearchParams();
  const questionId = useId();
  const questionHelpId = useId();
  const errorId = useId();

  const requestedScheme = searchParams.get("scheme") ?? "";
  const [schemeSlug, setSchemeSlug] = useState(
    findBundledScheme(requestedScheme) ? requestedScheme : "",
  );
  const [question, setQuestion] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [state, setState] = useState<AskState>({ status: "idle" });

  const selectedScheme = findBundledScheme(schemeSlug);

  function runLocal(trimmed: string) {
    const result = answerLocally(trimmed, {
      lang: app.language,
      schemeSlug: schemeSlug === "" ? undefined : schemeSlug,
    });
    setState({ status: "ready", result, mode: "local", fellBack: sync.online });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = question.trim();
    if (trimmed === "") {
      setValidationError(t("ask.questionRequired"));
      setState({ status: "idle" });
      return;
    }
    if (containsSensitiveIdentifier(trimmed)) {
      setValidationError(t("ask.piiWarning"));
      setState({ status: "idle" });
      return;
    }
    setValidationError(null);
    if (!sync.online) {
      runLocal(trimmed);
      return;
    }
    setState({ status: "loading" });
    try {
      const result = await askQuestion({
        question: trimmed,
        lang: app.language,
        ...(schemeSlug === "" ? {} : { scheme_slug: schemeSlug }),
      });
      setState({ status: "ready", result, mode: "online", fellBack: false });
    } catch {
      runLocal(trimmed);
    }
  }

  return (
    <div className="page ask-page">
      <header className="page-intro">
        <p className="eyebrow">{t("ask.eyebrow")}</p>
        <h1 className="page-title">{t("ask.title")}</h1>
        <p className="lede">{t("ask.subtitle")}</p>
      </header>

      <p className="notice notice-warn" role="note">
        {t("ask.disclaimer")}
      </p>

      <section className="card section-card" aria-labelledby="ask-form-heading">
        <h2 id="ask-form-heading" className="section-title">
          {t("ask.formHeading")}
        </h2>
        <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
          <div className="form-field">
            <label htmlFor="ask-scheme" className="field-label">
              {t("ask.schemeLabel")}
            </label>
            <select
              id="ask-scheme"
              className="field-input"
              value={schemeSlug}
              onChange={(event) => {
                setSchemeSlug(event.target.value);
                setValidationError(null);
              }}
            >
              <option value="">{t("ask.allSchemes")}</option>
              {schemes.map((scheme) => (
                <option key={scheme.slug} value={scheme.slug}>
                  {localized(scheme.title, app.language)}
                </option>
              ))}
            </select>
            {selectedScheme ? (
              <p className="muted field-counter">
                {t("ask.schemeScoped", {
                  scheme: localized(selectedScheme.title, app.language),
                })}
              </p>
            ) : null}
          </div>

          <div className="form-field">
            <label htmlFor={questionId} className="field-label">
              {t("ask.questionLabel")}
            </label>
            <textarea
              id={questionId}
              className="field-input field-textarea"
              rows={3}
              maxLength={1000}
              placeholder={t("ask.questionPlaceholder")}
              value={question}
              aria-describedby={`${questionHelpId}${validationError ? ` ${errorId}` : ""}`}
              aria-invalid={validationError ? true : undefined}
              onChange={(event) => {
                setQuestion(event.target.value);
                if (validationError) setValidationError(null);
              }}
            />
            <p id={questionHelpId} className="muted field-counter">
              {t("ask.privacyNote")}
            </p>
          </div>

          {validationError ? (
            <p id={errorId} role="alert" className="form-error">
              {validationError}
            </p>
          ) : null}

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={state.status === "loading"}
            >
              <Search size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{state.status === "loading" ? t("ask.asking") : t("ask.askButton")}</span>
            </button>
          </div>
        </form>
      </section>

      {state.status === "ready" ? (
        <section className="card section-card ask-result" aria-labelledby="ask-answer-heading">
          <div className="ask-result-head">
            <h2 id="ask-answer-heading" className="section-title">
              {t("ask.resultHeading")}
            </h2>
            <div className="tag-row">
              <span className="tag tag-neutral">
                {state.mode === "online" ? t("ask.onlineBadge") : t("ask.offlineBadge")}
              </span>
              <span className={`tag ${state.result.grounded ? "tag-pass" : "tag-warn"}`}>
                {state.result.grounded ? t("ask.groundedTag") : t("ask.unknownTag")}
              </span>
            </div>
          </div>

          {state.mode === "local" && (state.fellBack || !sync.online) ? (
            <p role="status" className="notice notice-warn">
              {t("ask.offlineNotice")}
            </p>
          ) : null}

          <div className="ask-answer-body">
            {state.result.answer
              .split(/\n{2,}/)
              .filter((paragraph) => paragraph.trim() !== "")
              .map((paragraph, index) => (
                <p key={`answer-${index}`}>{paragraph}</p>
              ))}
          </div>

          <p className="muted">{state.result.disclaimer}</p>

          {state.result.grounded ? (
            <>
              <h3 className="subsection-title">{t("ask.sourcesHeading")}</h3>
              <ul className="ask-citation-list">
                {state.result.citations.map((citation, index) => (
                  <li key={`${citation.slug}-${citation.section}-${index}`} className="ask-citation-card">
                    <div className="ask-citation-head">
                      <h4 className="ask-citation-title">{citation.title}</h4>
                      <span className="tag tag-neutral">
                        {t(`ask.sections.${citation.section}`, {
                          defaultValue: citation.section,
                        })}
                      </span>
                    </div>
                    <p className="ask-citation-excerpt">{citation.excerpt}</p>
                    <div className="ask-citation-actions">
                      <Link
                        to={`/schemes/${citation.slug}`}
                        className="btn btn-compact"
                      >
                        <BookOpen
                          size={18}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="decorative"
                        />
                        <span>{t("ask.openScheme")}</span>
                      </Link>
                      <a
                        className="btn btn-compact"
                        href={citation.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <ExternalLink
                          size={18}
                          strokeWidth={1.5}
                          aria-hidden="true"
                          className="decorative"
                        />
                        <span>{t("ask.officialSource")}</span>
                      </a>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="muted">{t("ask.noCitations")}</p>
          )}
        </section>
      ) : null}
    </div>
  );
}

import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useParams } from "react-router-dom";
import {
  AlertTriangle,
  ArrowLeft,
  BellPlus,
  ExternalLink,
  MessageSquareWarning,
  Phone,
  Search,
} from "lucide-react";
import { FeedbackDialog } from "../components/FeedbackDialog";
import { HelperCard } from "../components/HelperCard";
import { Reasons } from "../components/Reasons";
import { StatusBadge } from "../components/StatusBadge";
import { extractPhoneNumber } from "../lib/clipboard";
import { documentText, findSchemeBySlug, localized } from "../lib/schemes";
import { evaluateSchemeForProfile, plainLanguageSummary } from "../lib/evaluation";
import { formatINR } from "../lib/format";
import { explainResult } from "../services/api";
import { useApp } from "../state/AppContext";
import type { Scheme } from "../types/scheme";

type ExplainState =
  | { readonly status: "idle" }
  | { readonly status: "loading" }
  | { readonly status: "ready"; readonly text: string; readonly local: boolean };

function SchemeNotFound() {
  const { t } = useTranslation();
  return (
    <div className="page">
      <section className="card section-card" aria-labelledby="scheme-not-found-heading">
        <h1 id="scheme-not-found-heading" className="page-title">
          {t("detail.notFoundTitle")}
        </h1>
        <p className="muted">{t("detail.notFoundBody")}</p>
        <Link to="/" className="btn btn-primary">
          {t("detail.goHome")}
        </Link>
      </section>
    </div>
  );
}

export function SchemeDetailView({ scheme }: { readonly scheme: Scheme }) {
  const { t } = useTranslation();
  const app = useApp();
  const result = useMemo(
    () => evaluateSchemeForProfile(app.profile, scheme, app.language),
    [app.profile, scheme, app.language],
  );
  const title = localized(scheme.title, app.language);
  const dialableHelpline = extractPhoneNumber(scheme.helpline);
  const [explain, setExplain] = useState<ExplainState>({ status: "idle" });
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState<"success" | "queued" | null>(null);

  async function handleExplain() {
    setExplain({ status: "loading" });
    try {
      const response = await explainResult({ evaluation_result: result, lang: app.language });
      if (response.explanation.trim() === "") {
        setExplain({
          status: "ready",
          text: plainLanguageSummary(result, title, t),
          local: true,
        });
      } else {
        setExplain({ status: "ready", text: response.explanation, local: false });
      }
    } catch {
      setExplain({
        status: "ready",
        text: plainLanguageSummary(result, title, t),
        local: true,
      });
    }
  }

  const stateLabel =
    scheme.state === "ALL"
      ? t("detail.stateAll")
      : t(`stateValues.${scheme.state}`, { defaultValue: scheme.state });
  const levelLabel = scheme.level === "central" ? t("detail.levelCentral") : t("detail.levelState");

  return (
    <article className="page detail-page" aria-labelledby="scheme-title">
      <p className="back-row">
        <Link to="/results" className="btn btn-ghost">
          <ArrowLeft size={18} aria-hidden="true" className="decorative" />
          <span>{t("detail.back")}</span>
        </Link>
      </p>

      <header className="page-intro">
        <p className="eyebrow">{t(`categories.${scheme.category}`, { defaultValue: scheme.category })}</p>
        <h1 id="scheme-title" className="page-title">
          {title}
        </h1>
        <p className="lede">{localized(scheme.summary, app.language)}</p>
        <ul className="meta-list">
          <li>
            <span className="meta-label">{t("detail.metaLevel")}</span>
            <span>{levelLabel}</span>
          </li>
          <li>
            <span className="meta-label">{t("detail.metaState")}</span>
            <span>{stateLabel}</span>
          </li>
          <li>
            <span className="meta-label">{t("detail.metaCategory")}</span>
            <span>{t(`categories.${scheme.category}`, { defaultValue: scheme.category })}</span>
          </li>
          <li>
            <span className="meta-label">{t("detail.metaLastVerified")}</span>
            <time dateTime={scheme.last_verified}>{scheme.last_verified}</time>
          </li>
        </ul>
      </header>

      {scheme.needs_verification ? (
        <div className="notice-card notice-warn" role="note">
          <AlertTriangle size={22} aria-hidden="true" className="inline-icon decorative" />
          <p>{t("detail.draftDisclaimer")}</p>
        </div>
      ) : null}

      <section className="card section-card" aria-labelledby="eligibility-heading">
        <h2 id="eligibility-heading" className="section-title">
          {t("detail.eligibilityTitle")}
        </h2>
        <p className="muted section-help">{t("detail.eligibilityNote")}</p>
        <div className="tag-row">
          <StatusBadge status={result.status} />
          <span className="tag tag-neutral">
            {t("results.confidence", { percent: Math.round(result.confidence * 100) })}
          </span>
          {result.needs_verification ? (
            <span className="tag tag-warn">{t("results.draftTag")}</span>
          ) : null}
        </div>
        <Reasons result={result} schemeTitle={title} headingLevel={3} />
        <div className="explain-block">
          <button
            type="button"
            className="btn"
            onClick={() => void handleExplain()}
            disabled={explain.status === "loading"}
          >
            {explain.status === "loading" ? t("detail.explainWorking") : t("detail.explainButton")}
          </button>
          <div aria-live="polite" className="explain-output">
            {explain.status === "ready" ? (
              <>
                {explain.local ? <p className="muted">{t("detail.explainOffline")}</p> : null}
                <p>{explain.text}</p>
              </>
            ) : null}
          </div>
        </div>
      </section>

      <section className="card section-card" aria-labelledby="benefit-heading">
        <h2 id="benefit-heading" className="section-title">
          {t("detail.benefitTitle")}
        </h2>
        <p>{localized(scheme.benefit_summary, app.language)}</p>
        {scheme.estimated_annual_benefit_inr !== null ? (
          <p className="benefit-figure">
            {t("detail.benefitEstimate", {
              amount: formatINR(scheme.estimated_annual_benefit_inr, app.language),
            })}
          </p>
        ) : null}
      </section>

      <section className="card section-card" aria-labelledby="who-heading">
        <h2 id="who-heading" className="section-title">
          {t("detail.whoTitle")}
        </h2>
        <p>{localized(scheme.who_is_it_for, app.language)}</p>
      </section>

      <section className="card section-card" aria-labelledby="documents-heading">
        <h2 id="documents-heading" className="section-title">
          {t("detail.documentsTitle")}
        </h2>
        <ul className="doc-list">
          {scheme.required_documents.map((doc) => (
            <li key={doc.id} className="doc-item">
              <div className="doc-head">
                <span className="doc-name">{documentText(doc, app.language)}</span>
                <span className={`tag ${doc.mandatory ? "tag-accent" : "tag-neutral"}`}>
                  {doc.mandatory ? t("detail.mandatory") : t("detail.optional")}
                </span>
              </div>
              {doc.note ? <p className="muted doc-note">{doc.note}</p> : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="card section-card" aria-labelledby="steps-heading">
        <h2 id="steps-heading" className="section-title">
          {t("detail.stepsTitle")}
        </h2>
        <h3 className="subsection-title">{t("detail.onlineSteps")}</h3>
        <ol className="step-list">
          {scheme.application_steps.online.map((step, index) => (
            <li key={`online-${index}`}>{step}</li>
          ))}
        </ol>
        <h3 className="subsection-title">{t("detail.offlineSteps")}</h3>
        <ol className="step-list">
          {scheme.application_steps.offline.map((step, index) => (
            <li key={`offline-${index}`}>{step}</li>
          ))}
        </ol>
      </section>

      <section className="card section-card" aria-labelledby="official-heading">
        <h2 id="official-heading" className="section-title">
          {t("detail.officialTitle")}
        </h2>
        <p>
          <a
            className="btn btn-primary"
            href={scheme.official_url}
            target="_blank"
            rel="noopener noreferrer"
          >
            <span>{t("detail.officialLink")}</span>
            <ExternalLink size={18} aria-hidden="true" className="decorative" />
          </a>
        </p>
        <p className="muted">{t("detail.officialLinkNote")}</p>

        <h3 className="subsection-title">{t("detail.helplineTitle")}</h3>
        {dialableHelpline ? (
          <p>
            <a className="btn btn-compact" href={`tel:${dialableHelpline}`}>
              <Phone size={18} aria-hidden="true" className="decorative" />
              <span>{t("detail.callHelpline", { number: dialableHelpline })}</span>
            </a>
          </p>
        ) : null}
        <p>{scheme.helpline}</p>

        <h3 className="subsection-title">{t("detail.deadlinesTitle")}</h3>
        <p>{scheme.deadlines}</p>
        <p>
          <Link
            to={`/reminders?scheme=${encodeURIComponent(scheme.id)}&title=${encodeURIComponent(title)}`}
            className="btn btn-compact"
          >
            <BellPlus size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            <span>{t("detail.setReminder")}</span>
          </Link>
        </p>

        <h3 className="subsection-title">{t("detail.safetyTitle")}</h3>
        <p>{scheme.safety_note}</p>

        <p>
          <Link
            to={`/ask?scheme=${encodeURIComponent(scheme.slug)}`}
            className="btn btn-compact"
          >
            <Search size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            <span>{t("detail.askAboutScheme")}</span>
          </Link>
        </p>

        <dl className="meta-grid">
          <div>
            <dt>{t("detail.sourceLabel")}</dt>
            <dd>
              <a href={scheme.source_url} target="_blank" rel="noopener noreferrer">
                {scheme.source_url}
              </a>
            </dd>
          </div>
        </dl>
      </section>

      <HelperCard scheme={scheme} result={result} />

      <div className="card feedback-card">
        <p className="muted">{t("detail.feedbackIntro")}</p>
        <button
          type="button"
          className="btn"
          aria-haspopup="dialog"
          onClick={() => {
            setFeedbackNotice(null);
            setFeedbackOpen(true);
          }}
        >
          <MessageSquareWarning size={18} aria-hidden="true" className="decorative" />
          <span>{t("detail.feedbackButton")}</span>
        </button>
        {feedbackNotice ? (
          <p
            role="status"
            className={`notice ${feedbackNotice === "success" ? "notice-ok" : "notice-warn"}`}
          >
            {feedbackNotice === "success"
              ? t("detail.feedbackSuccess")
              : t("detail.feedbackQueued")}
          </p>
        ) : null}
      </div>

      {feedbackOpen ? (
        <FeedbackDialog
          schemeId={scheme.id}
          language={app.language}
          onClose={() => setFeedbackOpen(false)}
          onSubmitted={(outcome) => {
            setFeedbackOpen(false);
            setFeedbackNotice(outcome);
          }}
        />
      ) : null}
    </article>
  );
}

export function SchemeDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const scheme = findSchemeBySlug(slug);
  if (!scheme) {
    return <SchemeNotFound />;
  }
  return <SchemeDetailView scheme={scheme} />;
}

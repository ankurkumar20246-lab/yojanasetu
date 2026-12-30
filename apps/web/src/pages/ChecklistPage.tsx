import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowLeft, Check, Download, Printer } from "lucide-react";
import { ShareSheet } from "../components/share/ShareSheet";
import { downloadTextFile } from "../lib/download";
import {
  aggregateChecklist,
  buildTextSummary,
  checklistProgress,
  formatSummaryDate,
  matchedSchemes,
  profileSummaryLines,
} from "../services/checklist";
import { useApp } from "../state/AppContext";
import { useChecklist } from "../state/useChecklist";

type DownloadStatus = "none" | "ok" | "failed";

/**
 * Personalised document checklist with Dexie-persisted ticks, print CSS
 * output, a .txt export, and the zero-PII share sheet.
 */
export function ChecklistPage() {
  const { t, i18n } = useTranslation();
  const app = useApp();
  const { checked, toggle } = useChecklist();
  const [downloadStatus, setDownloadStatus] = useState<DownloadStatus>("none");

  const matched = useMemo(
    () => matchedSchemes(app.profile, app.language),
    [app.profile, app.language],
  );
  const items = useMemo(
    () => aggregateChecklist(matched, app.language),
    [matched, app.language],
  );
  const progress = checklistProgress(items, checked);
  const summaryText = t("checklist.readySummary", {
    ready: progress.ready,
    total: progress.total,
    percent: progress.percent,
  });
  const profileLines = useMemo(
    () => profileSummaryLines(app.profile, t),
    [app.profile, t, i18n.language],
  );
  const preparedDate = formatSummaryDate(app.language);

  function handlePrint() {
    if (typeof window !== "undefined" && typeof window.print === "function") {
      window.print();
    }
  }

  function handleDownload() {
    const content = buildTextSummary({
      language: app.language,
      t,
      matched,
      items,
      checked,
      profileLines,
    });
    const dateStamp = new Date().toISOString().slice(0, 10);
    const ok = downloadTextFile({
      filename: `yojanasetu-checklist-${dateStamp}.txt`,
      content,
    });
    setDownloadStatus(ok ? "ok" : "failed");
  }

  return (
    <div className="page checklist-page">
      <div className="page-intro">
        <p className="eyebrow">{t("checklist.eyebrow")}</p>
        <h1 className="page-title">{t("checklist.title")}</h1>
        <p className="lede">{t("checklist.subtitle")}</p>
      </div>

      {matched.length === 0 ? (
        <section className="card section-card checklist-empty" aria-labelledby="checklist-empty-heading">
          <h2 id="checklist-empty-heading" className="section-title">
            {t("checklist.emptyTitle")}
          </h2>
          <p className="muted">{t("checklist.emptyBody")}</p>
          <div className="cta-row">
            <Link to="/intake" className="btn btn-primary btn-large">
              {t("checklist.emptyCta")}
            </Link>
            <Link to="/results" className="btn btn-large">
              {t("checklist.backToResults")}
            </Link>
          </div>
        </section>
      ) : (
        <>
          <div className="checklist-screen no-print">
            <section className="card checklist-summary" aria-labelledby="checklist-progress-heading">
              <div className="checklist-summary-head">
                <h2
                  id="checklist-progress-heading"
                  className="section-title"
                  aria-live="polite"
                  aria-atomic="true"
                >
                  {summaryText}
                </h2>
                <span className="checklist-percent" aria-hidden="true">
                  {progress.percent}%
                </span>
              </div>
              <div
                className="progress-track"
                role="progressbar"
                aria-label={t("checklist.progressLabel")}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={progress.percent}
                aria-valuetext={summaryText}
              >
                <span
                  className="progress-fill"
                  style={{ inlineSize: `${progress.percent}%` }}
                />
              </div>

              <div className="checklist-actions">
                <button type="button" className="btn btn-primary" onClick={handlePrint}>
                  <Printer size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                  <span>{t("checklist.printButton")}</span>
                </button>
                <button type="button" className="btn" onClick={handleDownload}>
                  <Download size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                  <span>{t("checklist.downloadButton")}</span>
                </button>
                <ShareSheet checked={checked} />
              </div>
              <p role="status" className="checklist-download-status">
                {downloadStatus === "ok"
                  ? t("checklist.downloaded")
                  : downloadStatus === "failed"
                    ? t("checklist.downloadFailed")
                    : ""}
              </p>
              <p className="muted checklist-print-hint">{t("checklist.printHint")}</p>
            </section>

            <ul className="checklist-list">
              {items.map((item) => {
                const isChecked = checked[item.docId] === true;
                const checkboxId = `checklist-doc-${item.docId}`;
                return (
                  <li
                    key={item.docId}
                    className={`card checklist-item${isChecked ? " checklist-item-done" : ""}`}
                    data-doc-id={item.docId}
                  >
                    <div className="checklist-item-main">
                      <span
                        className={`checklist-mark${isChecked ? " checklist-mark-done" : ""}`}
                        aria-hidden="true"
                      >
                        {isChecked ? <Check size={22} strokeWidth={1.5} /> : null}
                      </span>
                      <div>
                        <h3 className="checklist-doc-name">{item.name}</h3>
                        <div className="tag-row">
                          <span className={`tag ${item.mandatory ? "tag-accent" : "tag-neutral"}`}>
                            {item.mandatory ? t("checklist.required") : t("checklist.optional")}
                          </span>
                          <span className="muted checklist-needed-for">
                            {t("checklist.neededFor", {
                              schemes: item.schemeTitles.join(", "),
                            })}
                          </span>
                        </div>
                      </div>
                    </div>
                    <label className="checklist-toggle" htmlFor={checkboxId}>
                      <input
                        id={checkboxId}
                        type="checkbox"
                        className="checklist-checkbox"
                        checked={isChecked}
                        aria-label={`${t("checklist.haveIt")}: ${item.name}`}
                        onChange={(event) => toggle(item.docId, event.target.checked)}
                      />
                      <span>{t("checklist.haveIt")}</span>
                    </label>
                  </li>
                );
              })}
            </ul>

            <p>
              <Link to="/results" className="btn btn-ghost">
                <ArrowLeft size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                <span>{t("checklist.backToResults")}</span>
              </Link>
            </p>
          </div>

          <article className="print-summary print-only" aria-label={t("checklist.printTitle")}>
            <h1>{t("checklist.printTitle")}</h1>
            <p>{t("checklist.printPreparedOn", { date: preparedDate })}</p>
            <p className="print-disclaimer">{t("checklist.printDisclaimer")}</p>

            {profileLines.length > 0 ? (
              <section>
                <h2>{t("checklist.printProfileHeading")}</h2>
                <ul className="print-profile-list">
                  {profileLines.map((line) => (
                    <li key={line.field}>
                      <strong>{line.label}:</strong> {line.answer}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            <section>
              <h2>{t("checklist.printSchemesHeading")}</h2>
              <ul className="print-scheme-list">
                {matched.map((entry) => (
                  <li key={entry.scheme.id}>
                    <strong>{entry.title}</strong>
                    <div>
                      <a href={entry.scheme.official_url} target="_blank" rel="noopener noreferrer">
                        {entry.scheme.official_url}
                      </a>
                    </div>
                    <div>
                      {t("detail.helplineTitle")}: {entry.scheme.helpline}
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section>
              <h2>{t("checklist.printDocumentsHeading")}</h2>
              <ul className="print-doc-list">
                {items.map((item) => {
                  const isReady = checked[item.docId] === true;
                  return (
                    <li key={item.docId}>
                      <span className="print-check" aria-hidden="true">
                        {isReady ? "[x]" : "[ ]"}
                      </span>{" "}
                      <span>
                        {item.name} ({item.mandatory ? t("checklist.required") : t("checklist.optional")}) -{" "}
                        {isReady ? t("checklist.statusReady") : t("checklist.statusNeeded")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </article>
        </>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { EvaluationResult } from "@yojanasetu/rules-engine";
import { Check, Copy, Info } from "lucide-react";
import { copyTextToClipboard } from "../lib/clipboard";
import { schemeClauseFields } from "../lib/evaluation";
import { fieldLabel, formatAnswer } from "../lib/format";
import { isAnswered } from "../lib/profileFields";
import { useApp } from "../state/AppContext";
import type { Scheme } from "../types/scheme";

interface HelperCardProps {
  readonly scheme: Scheme;
  readonly result: EvaluationResult;
}

/**
 * Read-only application helper. Shows the user's own answers for the fields
 * this scheme checks and lets them copy each answer for the official form.
 * YojanaSetu never submits anything to a government portal.
 */
export function HelperCard({ scheme, result }: HelperCardProps) {
  const { t } = useTranslation();
  const app = useApp();
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [copyFailed, setCopyFailed] = useState(false);
  const timerRef = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    [],
  );

  async function handleCopy(field: string, text: string) {
    const ok = await copyTextToClipboard(text);
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    if (!ok) {
      setCopiedField(null);
      setCopyFailed(true);
      return;
    }
    setCopyFailed(false);
    setCopiedField(field);
    timerRef.current = window.setTimeout(() => setCopiedField(null), 2500);
  }

  const fields = schemeClauseFields(scheme);
  const missingFields = new Set(result.missing_fields);

  return (
    <section className="card section-card helper-card" aria-labelledby="helper-heading">
      <h2 id="helper-heading" className="section-title">
        {t("detail.helperTitle")}
      </h2>
      <p className="helper-note">
        <Info size={18} aria-hidden="true" className="inline-icon decorative" />
        <span>{t("detail.helperNote")}</span>
      </p>

      {fields.length === 0 ? (
        <p className="muted">{t("detail.helperEmpty")}</p>
      ) : (
        <ul className="helper-list">
          {fields.map((field) => {
            const label = fieldLabel(field, t);
            const value = app.profile[field];
            const hasValue = value !== undefined && isAnswered(app.profile, field);
            const answerText =
              hasValue && value !== undefined ? formatAnswer(field, value, t) : null;
            const stillNeeded = missingFields.has(field);
            return (
              <li key={field} className="helper-row" data-field={field}>
                <div className="helper-row-text">
                  <span className="helper-label">{label}</span>
                  {answerText !== null ? (
                    <span className="helper-answer">{answerText}</span>
                  ) : (
                    <span className="helper-answer helper-answer-missing">
                      {t("detail.helperAnswerMissing")}
                    </span>
                  )}
                  {stillNeeded ? (
                    <span className="tag tag-warn">{t("detail.helperStillNeeded")}</span>
                  ) : null}
                </div>
                <div className="helper-row-actions">
                  {answerText !== null ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-compact"
                        aria-label={t("detail.copyField", { field: label })}
                        onClick={() => void handleCopy(field, answerText)}
                      >
                        {copiedField === field ? (
                          <Check size={18} aria-hidden="true" />
                        ) : (
                          <Copy size={18} aria-hidden="true" className="decorative" />
                        )}
                        <span aria-hidden="true">{t("detail.copy")}</span>
                      </button>
                      {copiedField === field ? (
                        <span role="status" className="copied-note">
                          <Check size={16} aria-hidden="true" />
                          <span>{t("detail.copied")}</span>
                        </span>
                      ) : null}
                    </>
                  ) : (
                    <Link className="btn btn-compact" to={`/intake?focus=${field}`}>
                      {t("detail.answerQuestion")}
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {copyFailed ? (
        <p role="status" className="notice notice-warn">
          {t("detail.copyFailed")}
        </p>
      ) : null}
    </section>
  );
}

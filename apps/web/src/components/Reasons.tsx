import type { EvaluationResult } from "@yojanasetu/rules-engine";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { fieldLabel } from "../lib/format";

interface ReasonsProps {
  readonly result: EvaluationResult;
  readonly schemeTitle: string;
  readonly headingLevel?: 3 | 4;
}

/** Deterministic reasons plus missing-field chips that jump to the focused intake question. */
export function Reasons({ result, schemeTitle, headingLevel = 4 }: ReasonsProps) {
  const { t } = useTranslation();
  const HeadingTag = headingLevel === 3 ? "h3" : "h4";

  return (
    <>
      {result.reasons_failed.length > 0 ? (
        <div className="reason-block">
          <HeadingTag className="reason-title">{t("results.whyFailed")}</HeadingTag>
          <ul className="reason-list reason-list-fail">
            {result.reasons_failed.map((reason, index) => (
              <li key={`fail-${index}`}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {result.reasons_passed.length > 0 ? (
        <div className="reason-block">
          <HeadingTag className="reason-title">{t("results.whyPassed")}</HeadingTag>
          <ul className="reason-list reason-list-pass">
            {result.reasons_passed.map((reason, index) => (
              <li key={`pass-${index}`}>{reason}</li>
            ))}
          </ul>
        </div>
      ) : null}
      {result.missing_fields.length > 0 ? (
        <div className="reason-block">
          <HeadingTag className="reason-title">{t("results.missingTitle")}</HeadingTag>
          <p className="muted">{t("results.missingHint")}</p>
          <ul className="chip-list">
            {result.missing_fields.map((field) => (
              <li key={field}>
                <Link className="chip" to={`/intake?focus=${field}`}>
                  <span className="sr-only">{schemeTitle}: </span>
                  {t("results.missingFieldLink", { field: fieldLabel(field, t) })}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </>
  );
}

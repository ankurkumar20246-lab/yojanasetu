import type { EvaluationResult } from "@yojanasetu/rules-engine";
import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { localized } from "../lib/schemes";
import type { Scheme } from "../types/scheme";
import { Reasons } from "./Reasons";
import { StatusBadge } from "./StatusBadge";

interface SchemeCardProps {
  readonly scheme: Scheme;
  readonly result: EvaluationResult;
  readonly language: string;
}

export function SchemeCard({ scheme, result, language }: SchemeCardProps) {
  const { t } = useTranslation();
  const titleId = useId();
  const title = localized(scheme.title, language);

  return (
    <article className="card scheme-card" aria-labelledby={titleId} data-scheme-id={scheme.id}>
      <div className="scheme-card-head">
        <h3 id={titleId} className="scheme-title">
          {title}
        </h3>
        <div className="tag-row">
          <StatusBadge status={result.status} />
          <span className="tag tag-neutral">
            {t("results.confidence", { percent: Math.round(result.confidence * 100) })}
          </span>
          {result.needs_verification ? (
            <span className="tag tag-warn">{t("results.draftTag")}</span>
          ) : null}
        </div>
      </div>
      <p className="scheme-summary">{localized(scheme.summary, language)}</p>
      <Reasons result={result} schemeTitle={title} headingLevel={4} />
      <div className="scheme-card-foot">
        <Link className="btn btn-primary" to={`/schemes/${scheme.slug}`}>
          <span>{t("results.viewDetails")}</span>
          <ArrowRight size={18} aria-hidden="true" className="decorative" />
        </Link>
      </div>
    </article>
  );
}

import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import type { EvaluationStatus } from "@yojanasetu/rules-engine";
import { AlertTriangle, ArrowRight, ClipboardList, ShieldCheck } from "lucide-react";
import { ActiveMemberPill } from "../components/ActiveMemberPill";
import { SchemeCard } from "../components/SchemeCard";
import { StepIndicator } from "../components/StepIndicator";
import { ShareSheet } from "../components/share/ShareSheet";
import { WhatIfSimulator } from "../components/WhatIfSimulator";
import { findSchemeById } from "../lib/schemes";
import { evaluateProfile } from "../lib/evaluation";
import { formatINR } from "../lib/format";
import { countAnsweredFields } from "../lib/profileFields";
import { useApp } from "../state/AppContext";

interface ResultGroupDefinition {
  readonly status: EvaluationStatus;
  readonly id: string;
  readonly titleKey: string;
  readonly emptyKey: string;
}

const RESULT_GROUPS: readonly ResultGroupDefinition[] = [
  {
    status: "ELIGIBLE",
    id: "group-eligible",
    titleKey: "results.groupEligible",
    emptyKey: "results.groupEmptyEligible",
  },
  {
    status: "LIKELY",
    id: "group-likely",
    titleKey: "results.groupLikely",
    emptyKey: "results.groupEmptyLikely",
  },
  {
    status: "NEED_MORE_INFO",
    id: "group-need-more",
    titleKey: "results.groupNeedMore",
    emptyKey: "results.groupEmptyNeedMore",
  },
  {
    status: "NOT_ELIGIBLE",
    id: "group-not-eligible",
    titleKey: "results.groupNotEligible",
    emptyKey: "results.groupEmptyNotEligible",
  },
];

export function ResultsPage() {
  const { t } = useTranslation();
  const app = useApp();

  const summary = useMemo(
    () => evaluateProfile(app.profile, app.language),
    [app.profile, app.language],
  );

  const answeredCount = countAnsweredFields(app.profile);
  const eligibleCount = summary.results.filter((r) => r.status === "ELIGIBLE").length;
  const likelyCount = summary.results.filter((r) => r.status === "LIKELY").length;
  const activeCount = eligibleCount + likelyCount;
  const hasConflict = summary.results.some((r) => r.mutually_exclusive_conflicts.length > 0);

  return (
    <div className="page results-page">
      <StepIndicator current={3} />
      <div className="page-intro">
        <h1 className="page-title">{t("results.title")}</h1>
        <p className="lede">{t("results.subtitle")}</p>
      </div>

      <ActiveMemberPill />

      {answeredCount === 0 ? (
        <section className="card section-card" aria-labelledby="results-empty-heading">
          <h2 id="results-empty-heading" className="section-title">
            {t("results.emptyTitle")}
          </h2>
          <p className="muted">{t("results.emptyBody")}</p>
          <div className="cta-row">
            <Link to="/intake" className="btn btn-primary btn-large">
              <span>{t("results.startIntake")}</span>
              <ArrowRight size={20} aria-hidden="true" className="decorative" />
            </Link>
          </div>
        </section>
      ) : (
        <>
          <section className="card summary-card" aria-labelledby="summary-heading" aria-live="polite">
            <h2 id="summary-heading" className="section-title">
              {activeCount > 0
                ? t("results.summaryActive", { count: activeCount })
                : t("results.summaryNone")}
            </h2>
            <p className="summary-breakdown">
              {t("results.activeBreakdown", { eligible: eligibleCount, likely: likelyCount })}
            </p>
            {activeCount > 0 ? (
              <div className="summary-benefit">
                <p className="summary-benefit-label">{t("results.summaryBenefitLabel")}</p>
                <p className="summary-benefit-value">
                  {formatINR(summary.total_estimated_annual_benefit_inr, app.language)}
                </p>
                <p className="muted">{t("results.summaryBenefitNote")}</p>
              </div>
            ) : null}
            <div className="summary-actions">
              <Link to="/checklist" className="btn btn-primary">
                <ClipboardList size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                <span>{t("results.viewChecklist")}</span>
              </Link>
              <ShareSheet />
              <Link to="/intake" className="btn">
                {t("results.editAnswers")}
              </Link>
            </div>
          </section>

          {hasConflict ? (
            <section className="notice-card notice-warn" aria-labelledby="conflict-heading">
              <AlertTriangle size={22} aria-hidden="true" className="inline-icon decorative" />
              <div>
                <h2 id="conflict-heading" className="subsection-title">
                  {t("results.conflictTitle")}
                </h2>
                <p>{t("results.conflictBody")}</p>
              </div>
            </section>
          ) : null}

          <WhatIfSimulator />

          <section className="card safety-card" aria-labelledby="safety-heading">
            <ShieldCheck size={24} aria-hidden="true" className="inline-icon decorative safety-icon" />
            <div>
              <h2 id="safety-heading" className="subsection-title">
                {t("results.safetyTitle")}
              </h2>
              <p>{t("results.safetyBody")}</p>
              <Link to="/help" className="btn btn-compact safety-help-link">
                <span>{t("results.openHelp")}</span>
                <ArrowRight size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              </Link>
            </div>
          </section>

          {RESULT_GROUPS.map((group) => {
            const items = summary.results.filter((result) => result.status === group.status);
            return (
              <section
                key={group.status}
                className="result-group"
                aria-labelledby={group.id}
                data-status={group.status}
              >
                <h2 id={group.id} className="section-title group-title">
                  {t(group.titleKey)}{" "}
                  <span className="group-count" aria-hidden="true">
                    ({items.length})
                  </span>
                </h2>
                {items.length === 0 ? (
                  <p className="muted group-empty">{t(group.emptyKey)}</p>
                ) : (
                  <div className="scheme-list">
                    {items.map((result) => {
                      const scheme = findSchemeById(result.scheme_id);
                      if (!scheme) return null;
                      return (
                        <SchemeCard
                          key={result.scheme_id}
                          scheme={scheme}
                          result={result}
                          language={app.language}
                        />
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </>
      )}
    </div>
  );
}

import { useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ChevronDown, Pencil, Plus, Trash2, UserPlus, Users } from "lucide-react";
import { StatusBadge } from "../components/StatusBadge";
import { findSchemeById, localized } from "../lib/schemes";
import {
  addableRelationships,
  isValidMemberLabel,
  MAX_FAMILY_MEMBERS,
  sanitizeMemberLabel,
  type FamilyMemberRelationship,
} from "../lib/family";
import { evaluateHousehold } from "../lib/household";
import { formatINR } from "../lib/format";
import { countAnsweredFields } from "../lib/profileFields";
import { useApp } from "../state/AppContext";

/**
 * Family Mode: up to 8 non-PII household members, deterministic offline
 * evaluation per member, and a de-duplicated combined household summary.
 */
export function FamilyPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const app = useApp();
  const [label, setLabel] = useState("");
  const [relationship, setRelationship] = useState<FamilyMemberRelationship>("spouse");
  const [copyShared, setCopyShared] = useState(true);
  const [formError, setFormError] = useState<"label" | "limit" | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const household = useMemo(
    () => evaluateHousehold(app.familyMembers, app.language),
    [app.familyMembers, app.language],
  );
  const atLimit = app.familyMembers.length >= MAX_FAMILY_MEMBERS;
  const options = addableRelationships();

  function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleaned = sanitizeMemberLabel(label);
    if (!isValidMemberLabel(cleaned)) {
      setFormError("label");
      return;
    }
    if (atLimit) {
      setFormError("limit");
      return;
    }
    const created = app.addFamilyMember({
      label: cleaned,
      relationship,
      copySharedFields: copyShared,
    });
    if (!created) {
      setFormError(atLimit ? "limit" : "label");
      return;
    }
    setLabel("");
    setFormError(null);
    setExpandedId(created);
  }

  function handleEditAnswers(memberId: string) {
    app.setActiveMember(memberId);
    navigate("/intake");
  }

  function memberLabel(memberId: string, fallback: string): string {
    return memberId === "self" ? t("optionValues.self") : fallback;
  }

  return (
    <div className="page family-page">
      <div className="page-intro">
        <p className="eyebrow">{t("family.eyebrow")}</p>
        <h1 className="page-title">{t("family.title")}</h1>
        <p className="lede">{t("family.subtitle")}</p>
      </div>

      <section className="card summary-card" aria-labelledby="household-summary-heading" aria-live="polite">
        <h2 id="household-summary-heading" className="section-title">
          <Users size={22} strokeWidth={1.5} aria-hidden="true" className="inline-icon decorative" />
          <span>{t("family.summaryHeading")}</span>
        </h2>
        <p className="summary-breakdown">
          {t("family.summaryCounts", {
            members: app.familyMembers.length,
            eligible: household.totalEligible,
            likely: household.totalLikely,
          })}
        </p>
        {household.totalActive > 0 ? (
          <div className="summary-benefit">
            <p className="summary-benefit-label">{t("family.combinedBenefitLabel")}</p>
            <p className="summary-benefit-value">
              {formatINR(household.combinedEstimatedAnnualBenefitInr, app.language)}
            </p>
            <p className="muted">{t("family.combinedBenefitNote")}</p>
          </div>
        ) : null}
      </section>

      <section className="card section-card" aria-labelledby="family-add-heading">
        <h2 id="family-add-heading" className="section-title">
          <UserPlus size={22} strokeWidth={1.5} aria-hidden="true" className="inline-icon decorative" />
          <span>{t("family.addHeading")}</span>
        </h2>
        <p className="muted section-help">{t("family.addHelp", { max: MAX_FAMILY_MEMBERS })}</p>
        {atLimit ? (
          <p className="notice notice-warn">{t("family.limitReached", { max: MAX_FAMILY_MEMBERS })}</p>
        ) : (
          <form className="form-stack family-add-form" onSubmit={handleAdd} noValidate>
            <div className="form-field">
              <label htmlFor="family-member-label" className="field-label">
                {t("family.labelLabel")}
              </label>
              <input
                id="family-member-label"
                type="text"
                className="field-input"
                maxLength={40}
                value={label}
                placeholder={t("family.labelPlaceholder")}
                onChange={(event) => {
                  setLabel(event.target.value);
                  setFormError(null);
                }}
              />
              <p className="field-hint">{t("family.labelHint")}</p>
            </div>
            <div className="form-field">
              <label htmlFor="family-member-relationship" className="field-label">
                {t("family.relationshipLabel")}
              </label>
              <select
                id="family-member-relationship"
                className="field-input"
                value={relationship}
                onChange={(event) => {
                  const next = event.target.value;
                  const matched = options.find((option) => option === next);
                  if (matched) setRelationship(matched);
                }}
              >
                {options.map((option) => (
                  <option key={option} value={option}>
                    {t(`optionValues.${option}`)}
                  </option>
                ))}
              </select>
            </div>
            <label className="checkline" htmlFor="family-copy-shared">
              <input
                id="family-copy-shared"
                type="checkbox"
                checked={copyShared}
                onChange={(event) => setCopyShared(event.target.checked)}
              />
              <span>{t("family.copySharedLabel")}</span>
            </label>
            {formError === "label" ? (
              <p className="notice notice-warn" role="alert">
                {t("family.labelError")}
              </p>
            ) : null}
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">
                <Plus size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                <span>{t("family.addButton")}</span>
              </button>
            </div>
          </form>
        )}
      </section>

      <section className="family-members" aria-labelledby="family-members-heading">
        <h2 id="family-members-heading" className="section-title">
          {t("family.membersHeading")}
        </h2>
        <div className="family-member-list">
          {household.members.map((item) => {
            const member = item.member;
            const displayLabel = memberLabel(member.id, member.label);
            const isActive = member.id === app.activeMemberId;
            const isExpanded = expandedId === member.id;
            const answered = countAnsweredFields(member.profile);
            const detailsId = `family-member-details-${member.id}`;
            return (
              <article
                key={member.id}
                className={`card family-member-card${isActive ? " family-member-card-active" : ""}`}
                aria-labelledby={`family-member-name-${member.id}`}
              >
                <div className="family-member-head">
                  <div>
                    <h3 id={`family-member-name-${member.id}`} className="subsection-title">
                      {displayLabel}
                    </h3>
                    <p className="muted family-member-meta">
                      {t(`optionValues.${member.relationship}`)} ·{" "}
                      {t("family.answeredCount", { count: answered })}
                      {isActive ? ` · ${t("family.activeTag")}` : ""}
                    </p>
                  </div>
                  <div className="family-member-actions">
                    {!isActive ? (
                      <button
                        type="button"
                        className="btn btn-compact"
                        onClick={() => app.setActiveMember(member.id)}
                      >
                        {t("family.makeActive")}
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => handleEditAnswers(member.id)}
                    >
                      <Pencil size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                      <span>{t("family.editAnswers")}</span>
                    </button>
                    {member.id !== "self" ? (
                      <button
                        type="button"
                        className="btn btn-compact btn-danger"
                        aria-label={t("family.removeMemberAria", { label: displayLabel })}
                        onClick={() => app.removeFamilyMember(member.id)}
                      >
                        <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                        <span>{t("family.remove")}</span>
                      </button>
                    ) : null}
                  </div>
                </div>

                <p className="family-member-counts">
                  {t("family.memberCounts", {
                    eligible: item.eligibleCount,
                    likely: item.likelyCount,
                  })}
                  {item.estimatedAnnualBenefitInr > 0
                    ? ` · ${t("family.memberBenefit", {
                        amount: formatINR(item.estimatedAnnualBenefitInr, app.language),
                      })}`
                    : ""}
                </p>

                <button
                  type="button"
                  className="btn btn-ghost family-expand-btn"
                  aria-expanded={isExpanded}
                  aria-controls={isExpanded ? detailsId : undefined}
                  onClick={() => setExpandedId(isExpanded ? null : member.id)}
                >
                  <ChevronDown
                    size={18}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="decorative"
                  />
                  <span>
                    {isExpanded ? t("family.hideResults") : t("family.showResults")}
                  </span>
                </button>

                {isExpanded ? (
                  <div id={detailsId} className="family-member-results">
                    {item.summary.results.map((result) => {
                      const scheme = findSchemeById(result.scheme_id);
                      if (!scheme) return null;
                      return (
                        <div key={result.scheme_id} className="family-result-row">
                          <span className="family-result-title">
                            {localized(scheme.title, app.language)}
                          </span>
                          <StatusBadge status={result.status} />
                        </div>
                      );
                    })}
                  </div>
                ) : null}
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}

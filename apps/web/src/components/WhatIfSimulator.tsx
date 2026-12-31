import { useId, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, RotateCcw, SlidersHorizontal } from "lucide-react";
import { findSchemeById, localized } from "../lib/schemes";
import { evaluateProfile } from "../lib/evaluation";
import { formatINR } from "../lib/format";
import {
  coerceFieldValue,
  ENUM_OPTIONS,
  NUMBER_RULES,
  sanitizeProfile,
  type Profile,
  type ProfileField,
} from "../lib/profileFields";
import { computeWhatIfDelta, type WhatIfChange } from "../lib/whatIf";
import { useApp } from "../state/AppContext";
import { StatusBadge } from "./StatusBadge";

/**
 * Non-mutating What-If Simulator. It evaluates a cloned draft profile live
 * with the deterministic rules engine and only writes to the saved profile
 * when the citizen taps "Apply to my profile".
 */
export function WhatIfSimulator() {
  const { t } = useTranslation();
  const app = useApp();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<Profile>(() => ({ ...app.profile }));
  const [applied, setApplied] = useState(false);
  const headingId = useId();
  const panelId = useId();
  const ageId = useId();
  const incomeId = useId();
  const incomeRangeId = useId();
  const landId = useId();
  const rationId = useId();
  const bankId = useId();
  const dbtId = useId();

  const baseline = useMemo(
    () => evaluateProfile(app.profile, app.language),
    [app.profile, app.language],
  );
  const simulated = useMemo(
    () => evaluateProfile(draft, app.language),
    [draft, app.language],
  );
  const delta = useMemo(() => computeWhatIfDelta(baseline, simulated), [baseline, simulated]);

  function updateField(field: ProfileField, raw: string) {
    setApplied(false);
    setDraft((previous) => {
      const next: Record<string, string | number | boolean> = { ...previous };
      if (raw === "") {
        delete next[field];
      } else {
        const coerced = coerceFieldValue(field, raw);
        if (coerced === null) return previous;
        next[field] = coerced;
      }
      return sanitizeProfile(next);
    });
  }

  function resetDraft() {
    setDraft({ ...app.profile });
    setApplied(false);
  }

  function applyDraft() {
    app.replaceProfile(draft);
    setDraft({ ...draft });
    setApplied(true);
  }

  function valueOf(field: ProfileField): string {
    const value = draft[field];
    if (value === undefined) return "";
    return String(value);
  }

  function renderNumberInput(field: ProfileField, id: string, label: string) {
    const rules = NUMBER_RULES[field];
    return (
      <div className="form-field">
        <label htmlFor={id} className="field-label">
          {label}
        </label>
        <input
          id={id}
          type="number"
          className="field-input"
          inputMode={rules?.integer ? "numeric" : "decimal"}
          min={rules?.min}
          max={rules?.max}
          step={rules?.step ?? (rules?.integer ? "1" : "any")}
          value={valueOf(field)}
          onChange={(event) => updateField(field, event.target.value)}
        />
      </div>
    );
  }

  function renderSelect(
    field: ProfileField,
    id: string,
    label: string,
    options: readonly { readonly value: string; readonly label: string }[],
  ) {
    return (
      <div className="form-field">
        <label htmlFor={id} className="field-label">
          {label}
        </label>
        <select
          id={id}
          className="field-input"
          value={valueOf(field)}
          onChange={(event) => updateField(field, event.target.value)}
        >
          <option value="">{t("whatIf.notAnswered")}</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </div>
    );
  }

  function choiceOptions(field: ProfileField) {
    return (ENUM_OPTIONS[field] ?? []).map((value) => ({
      value,
      label: t(`optionValues.${value}`, { defaultValue: value }),
    }));
  }

  function renderChangeList(changes: readonly WhatIfChange[]) {
    return (
      <ul className="whatif-change-list">
        {changes.map((change) => {
          const scheme = findSchemeById(change.schemeId);
          const title = scheme ? localized(scheme.title, app.language) : change.schemeId;
          return (
            <li key={change.schemeId} className="whatif-change-row">
              <span className="whatif-change-title">{title}</span>
              <span className="whatif-change-status">
                <StatusBadge status={change.from} />
                <span aria-hidden="true">→</span>
                <StatusBadge status={change.to} />
              </span>
            </li>
          );
        })}
      </ul>
    );
  }

  const netChange = delta.netBenefitChange;
  const netText =
    netChange === 0
      ? t("whatIf.netChangeZero")
      : `${netChange > 0 ? "+" : ""}${formatINR(netChange, app.language)}`;

  return (
    <section className="card whatif-card no-print" aria-labelledby={headingId}>
      <div className="whatif-head">
        <div>
          <h2 id={headingId} className="section-title">
            <SlidersHorizontal
              size={22}
              strokeWidth={1.5}
              aria-hidden="true"
              className="inline-icon decorative"
            />
            <span>{t("whatIf.title")}</span>
          </h2>
          <p className="muted whatif-subtitle">{t("whatIf.subtitle")}</p>
        </div>
        <button
          type="button"
          className="btn"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => setOpen((previous) => !previous)}
        >
          <span>{open ? t("whatIf.close") : t("whatIf.open")}</span>
        </button>
      </div>

      {open ? (
        <div id={panelId} className="whatif-panel">
          <p className="muted whatif-note">{t("whatIf.note")}</p>
          <div className="whatif-controls">
            {renderNumberInput("age", ageId, t("fields.age.label"))}
            {renderNumberInput(
              "annual_income_inr",
              incomeId,
              t("fields.annual_income_inr.label"),
            )}
            {renderSelect(
              "annual_income_range",
              incomeRangeId,
              t("fields.annual_income_range.label"),
              choiceOptions("annual_income_range"),
            )}
            {renderNumberInput(
              "land_holding_hectares",
              landId,
              t("fields.land_holding_hectares.label"),
            )}
            {renderSelect(
              "ration_card_type",
              rationId,
              t("fields.ration_card_type.label"),
              choiceOptions("ration_card_type"),
            )}
            {renderSelect("has_bank_account", bankId, t("fields.has_bank_account.label"), [
              { value: "true", label: t("common.yes") },
              { value: "false", label: t("common.no") },
            ])}
            {renderSelect("is_dbt_enabled", dbtId, t("fields.is_dbt_enabled.label"), [
              { value: "true", label: t("common.yes") },
              { value: "false", label: t("common.no") },
            ])}
          </div>

          <div className="whatif-delta" role="status" aria-live="polite">
            <h3 className="subsection-title">{t("whatIf.deltaHeading")}</h3>
            {delta.improved.length > 0 ? (
              <div className="whatif-delta-group whatif-improved">
                <h4 className="whatif-delta-title">{t("whatIf.improvedTitle")}</h4>
                {renderChangeList(delta.improved)}
              </div>
            ) : null}
            {delta.worsened.length > 0 ? (
              <div className="whatif-delta-group whatif-worsened">
                <h4 className="whatif-delta-title">{t("whatIf.worsenedTitle")}</h4>
                {renderChangeList(delta.worsened)}
              </div>
            ) : null}
            <div className="whatif-net">
              <span className="whatif-net-label">{t("whatIf.netChangeLabel")}</span>
              <strong
                className={`whatif-net-value${netChange > 0 ? " whatif-net-up" : netChange < 0 ? " whatif-net-down" : ""}`}
              >
                {netText}
              </strong>
            </div>
            {!delta.hasChanges && !applied ? (
              <p className="muted whatif-no-change">{t("whatIf.noChanges")}</p>
            ) : null}
            {applied ? (
              <p className="notice notice-ok" role="status">
                {t("whatIf.applied")}
              </p>
            ) : null}
          </div>

          <div className="form-actions whatif-actions">
            <button type="button" className="btn" onClick={resetDraft}>
              <RotateCcw size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("whatIf.reset")}</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={applyDraft}>
              <Check size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("whatIf.apply")}</span>
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
}

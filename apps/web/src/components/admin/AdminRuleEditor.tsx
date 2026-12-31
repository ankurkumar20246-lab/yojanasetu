import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  fetchAdminSchemeYaml,
  previewAdminRuleChange,
  submitAdminRuleChange,
  type RulePreviewResponse,
} from "../../services/adminApi";
import { localized, schemes } from "../../lib/schemes";
import {
  buildSchemeYaml,
  patchSchemeField,
  readSchemeFormValues,
  type FormFieldKey,
  type SchemeFormValues,
} from "../../lib/yamlBuilder";
import { useApp } from "../../state/AppContext";
import { feedbackFromError, tokenRequiredFeedback, type OnAdminFeedback } from "./feedback";

interface FieldSpec {
  readonly key: FormFieldKey;
  readonly formKey: keyof SchemeFormValues;
  readonly labelKey: string;
  readonly multiline?: boolean;
  readonly inputType?: "text" | "url" | "date";
}

const FIELD_SPECS: readonly FieldSpec[] = [
  { key: "version", formKey: "version", labelKey: "admin.editor.fields.version" },
  { key: "last_verified", formKey: "lastVerified", labelKey: "admin.editor.fields.lastVerified", inputType: "date" },
  { key: "title:en", formKey: "titleEn", labelKey: "admin.editor.fields.titleEn" },
  { key: "title:hi", formKey: "titleHi", labelKey: "admin.editor.fields.titleHi" },
  { key: "summary:en", formKey: "summaryEn", labelKey: "admin.editor.fields.summaryEn", multiline: true },
  { key: "summary:hi", formKey: "summaryHi", labelKey: "admin.editor.fields.summaryHi", multiline: true },
  { key: "benefit_summary:en", formKey: "benefitSummaryEn", labelKey: "admin.editor.fields.benefitSummaryEn", multiline: true },
  { key: "benefit_summary:hi", formKey: "benefitSummaryHi", labelKey: "admin.editor.fields.benefitSummaryHi", multiline: true },
  { key: "who_is_it_for:en", formKey: "whoEn", labelKey: "admin.editor.fields.whoEn", multiline: true },
  { key: "who_is_it_for:hi", formKey: "whoHi", labelKey: "admin.editor.fields.whoHi", multiline: true },
  { key: "deadlines", formKey: "deadlines", labelKey: "admin.editor.fields.deadlines", multiline: true },
  { key: "helpline", formKey: "helpline", labelKey: "admin.editor.fields.helpline" },
  { key: "official_url", formKey: "officialUrl", labelKey: "admin.editor.fields.officialUrl", inputType: "url" },
  { key: "source_url", formKey: "sourceUrl", labelKey: "admin.editor.fields.sourceUrl", inputType: "url" },
  { key: "owner", formKey: "owner", labelKey: "admin.editor.fields.owner" },
  { key: "safety_note", formKey: "safetyNote", labelKey: "admin.editor.fields.safetyNote", multiline: true },
];

interface AdminRuleEditorProps {
  readonly token: string;
  readonly onFeedback: OnAdminFeedback;
}

export function AdminRuleEditor({ token, onFeedback }: AdminRuleEditorProps) {
  const { t } = useTranslation();
  const app = useApp();
  const initialScheme = schemes.find((scheme) => scheme.slug === "pm-kisan") ?? schemes[0];
  const [schemeSlug, setSchemeSlug] = useState(initialScheme?.slug ?? "");
  const [yamlText, setYamlText] = useState(() =>
    initialScheme ? buildSchemeYaml(initialScheme) : "",
  );
  const [activeVersion, setActiveVersion] = useState<string | null>(null);
  const [preview, setPreview] = useState<RulePreviewResponse | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [loadingActive, setLoadingActive] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const formValues = readSchemeFormValues(yamlText);

  function resetFromBundled(slug: string) {
    const scheme = schemes.find((item) => item.slug === slug);
    setYamlText(scheme ? buildSchemeYaml(scheme) : "");
    setActiveVersion(null);
    setPreview(null);
  }

  function handleSchemeChange(nextSlug: string) {
    setSchemeSlug(nextSlug);
    resetFromBundled(nextSlug);
  }

  function handleFieldChange(key: FormFieldKey, value: string) {
    setYamlText((current) => patchSchemeField(current, key, value));
    setPreview(null);
  }

  async function handleLoadActive() {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    if (schemeSlug === "") return;
    setLoadingActive(true);
    try {
      const response = await fetchAdminSchemeYaml(schemeSlug, token);
      setYamlText(response.yaml_content);
      setActiveVersion(response.version);
      setPreview(null);
      onFeedback({
        kind: "success",
        message: response.version
          ? t("admin.editor.loadedActive", { version: response.version })
          : t("admin.editor.loadedActiveNoVersion"),
      });
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setLoadingActive(false);
    }
  }

  async function handlePreview() {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    setPreviewing(true);
    setPreview(null);
    try {
      const response = await previewAdminRuleChange(yamlText, token);
      setPreview(response);
      if (response.valid) {
        onFeedback({
          kind: "success",
          message: t("admin.editor.previewValid", { count: response.cases_checked }),
        });
      }
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setPreviewing(false);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    if (submitting) return;
    setSubmitting(true);
    try {
      const response = await submitAdminRuleChange(
        {
          proposed_yaml: yamlText,
          review_note: reviewNote.trim() === "" ? null : reviewNote.trim(),
        },
        token,
      );
      onFeedback({
        kind: "success",
        message: t("admin.editor.submitSuccess", {
          id: response.submission.id,
          count: response.cases_checked,
        }),
      });
      setReviewNote("");
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="card section-card" aria-labelledby="admin-editor-heading">
      <h2 id="admin-editor-heading" className="section-title">
        {t("admin.editor.heading")}
      </h2>
      <p className="muted section-help">{t("admin.editor.help")}</p>

      <div className="admin-editor-controls">
        <div className="form-field">
          <label htmlFor="admin-editor-scheme" className="field-label">
            {t("admin.editor.schemeLabel")}
          </label>
          <select
            id="admin-editor-scheme"
            className="field-input"
            value={schemeSlug}
            onChange={(event) => handleSchemeChange(event.target.value)}
          >
            {schemes.map((scheme) => (
              <option key={scheme.slug} value={scheme.slug}>
                {localized(scheme.title, app.language)}
              </option>
            ))}
          </select>
        </div>
        <div className="form-actions admin-editor-actions">
          <button
            type="button"
            className="btn"
            disabled={loadingActive}
            onClick={() => void handleLoadActive()}
          >
            {loadingActive ? t("admin.editor.loading") : t("admin.editor.loadActive")}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => resetFromBundled(schemeSlug)}
          >
            {t("admin.editor.resetBundled")}
          </button>
        </div>
      </div>
      {activeVersion ? (
        <p className="muted">
          {t("admin.editor.activeVersionTag", { version: activeVersion })}
        </p>
      ) : null}

      <form className="form-stack" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <fieldset className="admin-builder-fieldset">
          <legend className="subsection-title">{t("admin.editor.builderHeading")}</legend>
          <p className="muted section-help">{t("admin.editor.builderHelp")}</p>
          <div className="admin-form-grid">
            {FIELD_SPECS.map((spec) => {
              const inputId = `admin-field-${spec.formKey}`;
              const value = formValues[spec.formKey];
              return (
                <div
                  key={spec.key}
                  className={`form-field${spec.multiline ? " admin-field-wide" : ""}`}
                >
                  <label htmlFor={inputId} className="field-label">
                    {t(spec.labelKey)}
                  </label>
                  {spec.multiline ? (
                    <textarea
                      id={inputId}
                      className="field-input field-textarea"
                      rows={3}
                      value={value}
                      onChange={(event) => handleFieldChange(spec.key, event.target.value)}
                    />
                  ) : (
                    <input
                      id={inputId}
                      className="field-input"
                      type={spec.inputType ?? "text"}
                      value={value}
                      onChange={(event) => handleFieldChange(spec.key, event.target.value)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </fieldset>

        <div className="form-field">
          <label htmlFor="admin-editor-yaml" className="field-label">
            {t("admin.editor.yamlLabel")}
          </label>
          <textarea
            id="admin-editor-yaml"
            className="field-input field-textarea admin-yaml-editor"
            rows={16}
            spellCheck={false}
            value={yamlText}
            aria-describedby="admin-editor-yaml-help"
            onChange={(event) => {
              setYamlText(event.target.value);
              setPreview(null);
            }}
          />
          <p id="admin-editor-yaml-help" className="muted field-counter">
            {t("admin.editor.yamlHelp")}
          </p>
        </div>

        <div className="form-field">
          <label htmlFor="admin-editor-review-note" className="field-label">
            {t("admin.editor.reviewNoteLabel")}
          </label>
          <textarea
            id="admin-editor-review-note"
            className="field-input field-textarea"
            rows={2}
            maxLength={1000}
            placeholder={t("admin.editor.reviewNotePlaceholder")}
            value={reviewNote}
            onChange={(event) => setReviewNote(event.target.value)}
          />
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="btn"
            disabled={previewing}
            onClick={() => void handlePreview()}
          >
            {previewing ? t("admin.editor.previewing") : t("admin.editor.previewButton")}
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? t("admin.editor.submitting") : t("admin.editor.submitButton")}
          </button>
        </div>
      </form>

      {preview ? (
        <div className="admin-preview" aria-labelledby="admin-diff-heading">
          <h3 id="admin-diff-heading" className="subsection-title">
            {t("admin.editor.previewHeading")}
          </h3>
          {preview.valid ? (
            <p role="status" className="notice notice-ok">
              {t("admin.editor.previewValid", { count: preview.cases_checked })}
            </p>
          ) : (
            <p role="alert" className="notice notice-warn">
              {t("admin.editor.previewInvalid", { detail: preview.detail ?? "" })}
            </p>
          )}
          {preview.valid ? (
            preview.diff.trim() === "" ? (
              <p className="muted">{t("admin.editor.noChanges")}</p>
            ) : (
              <pre className="admin-diff" tabIndex={0} aria-label={t("admin.editor.diffLabel")}>
                {preview.diff}
              </pre>
            )
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  listAdminVersions,
  rollbackAdminScheme,
  type RuleVersion,
} from "../../services/adminApi";
import { localized, schemes } from "../../lib/schemes";
import { useApp } from "../../state/AppContext";
import { feedbackFromError, tokenRequiredFeedback, type OnAdminFeedback } from "./feedback";

interface AdminVersionsPanelProps {
  readonly token: string;
  readonly onFeedback: OnAdminFeedback;
}

export function AdminVersionsPanel({ token, onFeedback }: AdminVersionsPanelProps) {
  const { t } = useTranslation();
  const app = useApp();
  const initialSlug = schemes.find((scheme) => scheme.slug === "pm-kisan")?.slug ?? schemes[0]?.slug ?? "";
  const [schemeSlug, setSchemeSlug] = useState(initialSlug);
  const [versions, setVersions] = useState<readonly RuleVersion[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [rollingVersion, setRollingVersion] = useState<number | null>(null);

  async function loadVersions(slug: string = schemeSlug) {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    setLoading(true);
    try {
      const response = await listAdminVersions(slug, token);
      setVersions(response.versions);
      setLoaded(true);
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token.trim() !== "") {
      void loadVersions(initialSlug);
    }
    // Load once when the version history panel opens with a token in memory.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleRollback(versionNumber: number) {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    setRollingVersion(versionNumber);
    try {
      const recorded = await rollbackAdminScheme(schemeSlug, versionNumber, token);
      onFeedback({
        kind: "success",
        message: t("admin.versions.rollbackSuccess", {
          number: versionNumber,
          slug: recorded.scheme_slug,
        }),
      });
      await loadVersions(schemeSlug);
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setRollingVersion(null);
    }
  }

  const latestNumber = versions.reduce(
    (highest, version) => Math.max(highest, version.version_number),
    0,
  );

  return (
    <section className="card section-card" aria-labelledby="admin-versions-heading">
      <div className="admin-panel-head">
        <h2 id="admin-versions-heading" className="section-title">
          {t("admin.versions.heading")}
        </h2>
        <button
          type="button"
          className="btn btn-compact"
          disabled={loading}
          onClick={() => void loadVersions()}
        >
          {t("admin.versions.load")}
        </button>
      </div>
      <p className="muted section-help">{t("admin.versions.help")}</p>

      <div className="form-field">
        <label htmlFor="admin-versions-scheme" className="field-label">
          {t("admin.versions.schemeLabel")}
        </label>
        <select
          id="admin-versions-scheme"
          className="field-input"
          value={schemeSlug}
          onChange={(event) => {
            const next = event.target.value;
            setSchemeSlug(next);
            setVersions([]);
            setLoaded(false);
          }}
        >
          {schemes.map((scheme) => (
            <option key={scheme.slug} value={scheme.slug}>
              {localized(scheme.title, app.language)}
            </option>
          ))}
        </select>
      </div>

      {loading ? (
        <p className="muted" role="status">
          {t("admin.versions.loading")}
        </p>
      ) : null}

      {!loading && loaded && versions.length === 0 ? (
        <p className="muted">{t("admin.versions.empty")}</p>
      ) : null}

      <div className="admin-version-list">
        {[...versions]
          .sort((left, right) => right.version_number - left.version_number)
          .map((version) => {
            const headingId = `admin-version-${version.id}`;
            const isLatest = version.version_number === latestNumber;
            return (
              <article key={version.id} className="admin-version-card" aria-labelledby={headingId}>
                <div className="admin-card-head">
                  <h3 id={headingId} className="admin-card-title">
                    {t("admin.versions.versionLabel", { number: version.version_number })}
                  </h3>
                  {isLatest ? (
                    <span className="tag tag-neutral">{t("admin.versions.latestTag")}</span>
                  ) : null}
                </div>
                <dl className="admin-meta-grid">
                  <div>
                    <dt>{t("admin.versions.createdAt")}</dt>
                    <dd>
                      <time dateTime={version.created_at}>{version.created_at}</time>
                    </dd>
                  </div>
                  {version.submission_id ? (
                    <div>
                      <dt>{t("admin.versions.submissionLabel")}</dt>
                      <dd>{version.submission_id}</dd>
                    </div>
                  ) : null}
                  {version.change_note ? (
                    <div>
                      <dt>{t("admin.versions.changeNoteLabel")}</dt>
                      <dd>{version.change_note}</dd>
                    </div>
                  ) : null}
                </dl>
                {version.diff.trim() !== "" ? (
                  <details className="admin-diff-details">
                    <summary>{t("admin.versions.diffToggle")}</summary>
                    <pre className="admin-diff" tabIndex={0}>
                      {version.diff}
                    </pre>
                  </details>
                ) : null}
                <div className="form-actions">
                  <button
                    type="button"
                    className="btn btn-compact"
                    disabled={rollingVersion !== null}
                    onClick={() => void handleRollback(version.version_number)}
                  >
                    {rollingVersion === version.version_number
                      ? t("admin.versions.rollingBack")
                      : t("admin.versions.rollback")}
                  </button>
                </div>
              </article>
            );
          })}
      </div>
    </section>
  );
}

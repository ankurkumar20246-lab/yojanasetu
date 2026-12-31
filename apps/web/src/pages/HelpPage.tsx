import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ExternalLink,
  MapPin,
  Phone,
  RefreshCw,
  ShieldAlert,
} from "lucide-react";
import { findSchemeById, localized } from "../lib/schemes";
import {
  filterHelpCenters,
  loadHelpDirectory,
  type HelpDirectoryResult,
} from "../services/help";
import { readFeedbackQueue, type FeedbackQueueRecord } from "../services/feedbackQueue";
import { useSyncStatus } from "../state/SyncContext";
import {
  CYBERCRIME_HELPLINE,
  CYBERCRIME_PORTAL_URL,
  HELP_CENTER_TYPES,
  UP_CM_HELPLINE,
  UP_HELP_DISTRICTS,
  type HelpCenterType,
} from "../types/help";

/**
 * Offline-capable Nearby Help Directory with scam and safety guidance and
 * locally queued problem-report status.
 */
export function HelpPage() {
  const { t, i18n } = useTranslation();
  const sync = useSyncStatus();
  const [directory, setDirectory] = useState<HelpDirectoryResult>({
    centers: [],
    offline: true,
  });
  const [directoryLoaded, setDirectoryLoaded] = useState(false);
  const [stateFilter, setStateFilter] = useState("UP");
  const [districtFilter, setDistrictFilter] = useState("");
  const [typeFilter, setTypeFilter] = useState<HelpCenterType | "">("");
  const [reports, setReports] = useState<FeedbackQueueRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    void loadHelpDirectory(sync.online).then((result) => {
      if (cancelled) return;
      setDirectory(result);
      setDirectoryLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [sync.online]);

  async function refreshReports() {
    try {
      setReports(await readFeedbackQueue());
    } catch {
      setReports([]);
    }
  }

  useEffect(() => {
    void refreshReports();
  }, [sync.pendingCount]);

  useEffect(() => {
    let cancelled = false;
    void readFeedbackQueue()
      .then((rows) => {
        if (!cancelled) setReports(rows);
      })
      .catch(() => {
        if (!cancelled) setReports([]);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filtered = useMemo(
    () =>
      filterHelpCenters(directory.centers, {
        state: stateFilter,
        district: districtFilter,
        centerType: typeFilter,
      }),
    [directory.centers, stateFilter, districtFilter, typeFilter],
  );

  return (
    <div className="page help-page">
      <div className="page-intro">
        <p className="eyebrow">{t("help.eyebrow")}</p>
        <h1 className="page-title">{t("help.title")}</h1>
        <p className="lede">{t("help.subtitle")}</p>
      </div>

      <section className="card safety-card" aria-labelledby="scam-safety-heading">
        <ShieldAlert
          size={24}
          strokeWidth={1.5}
          aria-hidden="true"
          className="inline-icon decorative safety-icon"
        />
        <div className="scam-body">
          <h2 id="scam-safety-heading" className="section-title">
            {t("help.scamHeading")}
          </h2>
          <ul className="scam-list">
            <li>{t("help.scamOfficial")}</li>
            <li>{t("help.scamFree")}</li>
            <li>{t("help.scamOtp")}</li>
          </ul>
          <div className="cta-row scam-contacts">
            <a className="btn btn-compact" href={`tel:${CYBERCRIME_HELPLINE}`}>
              <Phone size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("help.cyberHelpline")}</span>
            </a>
            <a
              className="btn btn-compact"
              href={CYBERCRIME_PORTAL_URL}
              target="_blank"
              rel="noopener noreferrer"
            >
              <ExternalLink size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("help.cyberPortal")}</span>
            </a>
            <a className="btn btn-compact" href={`tel:${UP_CM_HELPLINE}`}>
              <Phone size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("help.upHelpline")}</span>
            </a>
          </div>
        </div>
      </section>

      <section className="card section-card" aria-labelledby="help-directory-heading">
        <div className="help-directory-head">
          <h2 id="help-directory-heading" className="section-title">
            {t("help.directoryHeading")}
          </h2>
          {directoryLoaded && directory.offline ? (
            <span className="tag tag-warn">{t("help.offlineBadge")}</span>
          ) : null}
        </div>
        <p className="muted section-help">{t("help.directoryHelp")}</p>

        <div className="help-filters">
          <div className="form-field">
            <label htmlFor="help-filter-state" className="field-label">
              {t("help.filterState")}
            </label>
            <select
              id="help-filter-state"
              className="field-input"
              value={stateFilter}
              onChange={(event) => setStateFilter(event.target.value)}
            >
              <option value="ALL">{t("help.allStates")}</option>
              <option value="UP">{t("stateValues.UP")}</option>
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="help-filter-district" className="field-label">
              {t("help.filterDistrict")}
            </label>
            <select
              id="help-filter-district"
              className="field-input"
              value={districtFilter}
              onChange={(event) => setDistrictFilter(event.target.value)}
            >
              <option value="">{t("help.allDistricts")}</option>
              {UP_HELP_DISTRICTS.map((district) => (
                <option key={district} value={district}>
                  {district}
                </option>
              ))}
            </select>
          </div>
          <div className="form-field">
            <label htmlFor="help-filter-type" className="field-label">
              {t("help.filterType")}
            </label>
            <select
              id="help-filter-type"
              className="field-input"
              value={typeFilter}
              onChange={(event) => {
                const next = event.target.value;
                if (next === "") {
                  setTypeFilter("");
                  return;
                }
                const matched = HELP_CENTER_TYPES.find((type) => type === next);
                if (matched) setTypeFilter(matched);
              }}
            >
              <option value="">{t("help.allTypes")}</option>
              {HELP_CENTER_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`help.centerTypes.${type}`)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!directoryLoaded ? (
          <p className="muted" role="status">
            {t("help.loading")}
          </p>
        ) : filtered.length === 0 ? (
          <p className="muted">{t("help.noResults")}</p>
        ) : (
          <div className="help-center-list">
            {filtered.map((center) => (
              <article key={center.id} className="help-center-card" aria-labelledby={`help-${center.id}`}>
                <div className="help-center-head">
                  <h3 id={`help-${center.id}`} className="help-center-name">
                    {center.name}
                  </h3>
                  <span className="tag tag-neutral">
                    {t(`help.centerTypes.${center.center_type}`)}
                  </span>
                </div>
                <p className="muted help-center-location">
                  <MapPin size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                  <span>
                    {[center.district, center.state].filter(Boolean).join(", ")}
                    {center.address ? ` — ${center.address}` : ""}
                  </span>
                </p>
                {center.services_note ? (
                  <p className="help-center-note">{center.services_note}</p>
                ) : null}
                {center.needs_verification ? (
                  <p className="notice notice-warn help-verify-note">
                    <AlertTriangle size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                    <span>{t("help.needsVerification")}</span>
                  </p>
                ) : null}
                <div className="cta-row help-center-actions">
                  {center.helpline ? (
                    <a className="btn btn-compact" href={`tel:${center.helpline}`}>
                      <Phone size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                      <span>{t("help.call", { number: center.helpline })}</span>
                    </a>
                  ) : null}
                  {center.maps_url ? (
                    <a
                      className="btn btn-compact"
                      href={center.maps_url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ExternalLink size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                      <span>{t("help.openMaps")}</span>
                    </a>
                  ) : null}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="card section-card" aria-labelledby="my-reports-heading">
        <div className="help-directory-head">
          <h2 id="my-reports-heading" className="section-title">
            {t("help.reportsHeading")}
          </h2>
          {sync.online ? (
            <button
              type="button"
              className="btn btn-compact"
              disabled={sync.syncing}
              onClick={() => {
                void sync.syncNow().then(refreshReports);
              }}
            >
              <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{sync.syncing ? t("sync.syncing") : t("sync.syncNow")}</span>
            </button>
          ) : null}
        </div>
        <p className="muted section-help">{t("help.reportsHelp")}</p>
        {reports.length === 0 ? (
          <p className="muted">{t("help.noReports")}</p>
        ) : (
          <ul className="report-list">
            {reports.map((report) => (
              <li key={report.clientReportId} className="report-row">
                <div>
                  <p className="report-scheme">
                    {t("help.reportForScheme", {
                      scheme: findSchemeLabel(report.schemeId, i18n.language),
                    })}
                  </p>
                  <p className="muted report-type">
                    {t(`detail.issueTypes.${report.issueType}`, {
                      defaultValue: report.issueType,
                    })}
                  </p>
                </div>
                <span
                  className={`tag ${report.status === "synced" ? "tag-accent" : report.status === "failed" ? "tag-danger" : "tag-warn"}`}
                >
                  {t(`help.reportStatus.${report.status}`)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function findSchemeLabel(schemeId: string, language: string): string {
  const scheme = findSchemeById(schemeId);
  if (!scheme) return schemeId;
  return localized(scheme.title, language);
}

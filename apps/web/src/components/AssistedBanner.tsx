import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { UserRoundCheck } from "lucide-react";
import { useApp } from "../state/AppContext";

/**
 * Persistent reminder that Assisted Mode is active. One tap clears every
 * in-memory citizen, family, and reminder answer for the next visitor.
 */
export function AssistedBanner() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const app = useApp();

  if (!app.assistedMode) return null;

  function handleNextCitizen() {
    app.instantResetCitizen();
    navigate("/intake");
  }

  return (
    <section
      className="assisted-banner no-print"
      role="status"
      aria-live="polite"
      aria-label={t("assisted.banner")}
    >
      <div className="assisted-banner-inner">
        <p className="assisted-banner-text">
          <UserRoundCheck
            size={20}
            strokeWidth={1.5}
            aria-hidden="true"
            className="inline-icon decorative"
          />
          <span>{t("assisted.banner")}</span>
        </p>
        <button type="button" className="btn btn-compact" onClick={handleNextCitizen}>
          {t("assisted.nextCitizen")}
        </button>
      </div>
    </section>
  );
}

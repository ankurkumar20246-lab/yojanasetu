import { useTranslation } from "react-i18next";
import { Info } from "lucide-react";

/** Static privacy and language notice shown under the header on home and intake. */
export function InfoBar() {
  const { t } = useTranslation();

  return (
    <div className="info-bar no-print">
      <div className="info-bar-inner">
        <span className="info-tag">
          <Info size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
          <span>{t("notice.tag")}</span>
        </span>
        <p className="info-bar-text">{t("notice.privacy")}</p>
      </div>
    </div>
  );
}

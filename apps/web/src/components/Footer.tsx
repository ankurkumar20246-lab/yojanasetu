import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";

const OFFICIAL_PORTALS = [
  { href: "https://www.india.gov.in/", labelKey: "footer.portalIndia" },
  { href: "https://www.myscheme.gov.in/", labelKey: "footer.portalMyScheme" },
  { href: "https://up.gov.in/", labelKey: "footer.portalUp" },
] as const;

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <div className="footer-grid">
          <div className="footer-brand-col">
            <p className="footer-brand-name">
              <span>{t("topbar.brandEnglish")}</span>
              <span className="footer-brand-divider" aria-hidden="true">
                |
              </span>
              <span lang="hi">{t("topbar.brandHindi")}</span>
            </p>
            <p className="footer-tagline">{t("app.tagline")}</p>
          </div>

          <nav className="footer-nav" aria-label={t("footer.navLabel")}>
            <h2 className="footer-heading">{t("footer.quickLinksHeading")}</h2>
            <ul className="footer-link-list">
              <li>
                <Link to="/">{t("footer.home")}</Link>
              </li>
              <li>
                <Link to="/intake">{t("footer.checkSchemes")}</Link>
              </li>
              <li>
                <Link to="/voice">{t("footer.voice")}</Link>
              </li>
              <li>
                <Link to="/results">{t("footer.results")}</Link>
              </li>
              <li>
                <Link to="/checklist">{t("footer.checklist")}</Link>
              </li>
              <li>
                <Link to="/family">{t("footer.family")}</Link>
              </li>
              <li>
                <Link to="/help">{t("footer.help")}</Link>
              </li>
              <li>
                <Link to="/reminders">{t("footer.reminders")}</Link>
              </li>
              <li>
                <Link to="/ask">{t("footer.ask")}</Link>
              </li>
              <li>
                <Link to="/admin">{t("footer.admin")}</Link>
              </li>
            </ul>
          </nav>

          <div className="footer-col">
            <h2 className="footer-heading">{t("footer.freshnessHeading")}</h2>
            <p>{t("footer.freshnessBody")}</p>
          </div>

          <div className="footer-col">
            <h2 className="footer-heading">{t("footer.privacyHeading")}</h2>
            <p>{t("footer.privacy")}</p>
            <p>{t("footer.offline")}</p>
          </div>
        </div>

        <div className="footer-bottom">
          <p className="footer-disclaimer">{t("footer.note")}</p>
          <div className="footer-official">
            <p className="footer-official-label">{t("footer.officialPortals")}</p>
            <ul className="footer-official-list">
              {OFFICIAL_PORTALS.map((portal) => (
                <li key={portal.href}>
                  <a href={portal.href} target="_blank" rel="noopener noreferrer">
                    <span>{t(portal.labelKey)}</span>
                    <ExternalLink
                      size={15}
                      strokeWidth={1.5}
                      aria-hidden="true"
                      className="decorative"
                    />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}

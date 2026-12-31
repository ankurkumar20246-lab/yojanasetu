import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";

export function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="site-footer">
      <div className="site-footer-inner">
        <nav className="footer-nav" aria-label={t("footer.navLabel")}>
          <Link to="/">{t("footer.home")}</Link>
          <Link to="/intake">{t("footer.checkSchemes")}</Link>
          <Link to="/voice">{t("footer.voice")}</Link>
          <Link to="/results">{t("footer.results")}</Link>
          <Link to="/checklist">{t("footer.checklist")}</Link>
          <Link to="/family">{t("footer.family")}</Link>
          <Link to="/help">{t("footer.help")}</Link>
          <Link to="/reminders">{t("footer.reminders")}</Link>
          <Link to="/ask">{t("footer.ask")}</Link>
          <Link to="/admin">{t("footer.admin")}</Link>
        </nav>
        <div className="footer-meta">
          <p>{t("footer.note")}</p>
          <p>{t("footer.privacy")}</p>
          <p>{t("footer.offline")}</p>
        </div>
        <p className="footer-brand" aria-hidden="true">
          {t("app.brand")}
        </p>
      </div>
    </footer>
  );
}

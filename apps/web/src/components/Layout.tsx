import { useTranslation } from "react-i18next";
import { Outlet } from "react-router-dom";
import { AssistedBanner } from "./AssistedBanner";
import { DueSoonBanner } from "./DueSoonBanner";
import { Footer } from "./Footer";
import { ReminderNotifier } from "./ReminderNotifier";
import { TopBar } from "./TopBar";

export function Layout() {
  const { t } = useTranslation();
  return (
    <>
      <a className="skip-link" href="#main-content">
        {t("app.skipToContent")}
      </a>
      <TopBar />
      <AssistedBanner />
      <DueSoonBanner />
      <ReminderNotifier />
      <main id="main-content" tabIndex={-1} className="site-main">
        <Outlet />
      </main>
      <Footer />
    </>
  );
}

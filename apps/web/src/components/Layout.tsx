import { Suspense } from "react";
import { useTranslation } from "react-i18next";
import { Outlet } from "react-router-dom";
import { AssistedBanner } from "./AssistedBanner";
import { DueSoonBanner } from "./DueSoonBanner";
import { Footer } from "./Footer";
import { ReminderNotifier } from "./ReminderNotifier";
import { TopBar } from "./TopBar";

function RouteLoadingFallback() {
  const { t } = useTranslation();
  return (
    <div className="page" role="status" aria-live="polite" data-testid="route-loading">
      <p className="lede">{t("app.routeLoading")}</p>
    </div>
  );
}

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
        <Suspense fallback={<RouteLoadingFallback />}>
          <Outlet />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}

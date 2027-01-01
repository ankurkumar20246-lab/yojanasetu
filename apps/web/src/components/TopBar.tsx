import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, NavLink, useLocation } from "react-router-dom";
import {
  Download,
  Languages,
  Menu,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import { hasLocaleBundle } from "../i18n";
import { allLanguages, languageName } from "../lib/languages";
import { useApp } from "../state/AppContext";
import { useSyncStatus } from "../state/SyncContext";
import type { FontScale } from "../state/storage";
import { CivicEmblem } from "./CivicEmblem";
import { Dialog } from "./Dialog";
import { ReadAloudButton } from "./voice/ReadAloudButton";

const FONT_SCALES: readonly FontScale[] = ["normal", "large", "xlarge"];

const NAV_LINKS = [
  { to: "/intake", labelKey: "footer.checkSchemes" },
  { to: "/results", labelKey: "footer.results" },
  { to: "/checklist", labelKey: "topbar.checklistLink" },
  { to: "/family", labelKey: "topbar.familyLink" },
  { to: "/help", labelKey: "topbar.helpLink" },
  { to: "/reminders", labelKey: "topbar.remindersLink" },
  { to: "/ask", labelKey: "topbar.askLink" },
] as const;

type OpenDialog = "none" | "language" | "delete";

export function TopBar() {
  const { t } = useTranslation();
  const app = useApp();
  const sync = useSyncStatus();
  const { pathname } = useLocation();
  const [openDialog, setOpenDialog] = useState<OpenDialog>("none");
  const [deletedNotice, setDeletedNotice] = useState(false);
  const [readNotice, setReadNotice] = useState<string | null>(null);
  const [needsDataFallback, setNeedsDataFallback] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const localeAvailable = hasLocaleBundle(app.language);
  const showDataFallback = localeAvailable && needsDataFallback;
  const scaleIndex = FONT_SCALES.indexOf(app.fontScale);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    let cancelled = false;
    setNeedsDataFallback(false);
    if (!localeAvailable) return;
    void import("../lib/schemes")
      .then(({ schemeCopyNeedsEnglishFallback }) => {
        if (!cancelled) setNeedsDataFallback(schemeCopyNeedsEnglishFallback(app.language));
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [app.language, localeAvailable]);

  const showSyncMessage =
    sync.syncMessage === "failed" ||
    (sync.syncMessage === "synced" && sync.pendingCount === 0);

  function stepFontScale(delta: number) {
    const nextIndex = Math.min(FONT_SCALES.length - 1, Math.max(0, scaleIndex + delta));
    const next = FONT_SCALES[nextIndex];
    if (next) app.setFontScale(next);
  }

  function confirmDelete() {
    app.clearAllData();
    setOpenDialog("none");
    setDeletedNotice(true);
    setReadNotice(null);
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  return (
    <header className="site-header">
      <div className="tricolor-bar" aria-hidden="true">
        <span className="tricolor-saffron" />
        <span className="tricolor-white" />
        <span className="tricolor-green" />
      </div>

      <div className="utility-strip">
        <div className="utility-inner">
          <div className="utility-cluster utility-cluster-left">
            <a className="skip-link" href="#main-content">
              {t("app.skipToContent")}
            </a>
            <span className="utility-divider" aria-hidden="true">
              |
            </span>

            <div className="sync-cluster" role="group" aria-label={t("sync.statusLabel")}>
              <span
                className={`sync-pill ${sync.online ? "sync-pill-online" : "sync-pill-offline"}`}
                data-online={sync.online ? "true" : "false"}
              >
                <span className="sync-dot" aria-hidden="true" />
                <span>{sync.online ? t("sync.online") : t("sync.offline")}</span>
              </span>
              {sync.pendingCount > 0 ? (
                <span className="sync-pending">
                  {t("sync.pending", { count: sync.pendingCount })}
                </span>
              ) : null}
              {sync.online && sync.pendingCount > 0 ? (
                <button
                  type="button"
                  className="btn btn-compact"
                  disabled={sync.syncing}
                  onClick={() => void sync.syncNow()}
                >
                  <RefreshCw
                    size={16}
                    strokeWidth={1.5}
                    aria-hidden="true"
                    className="decorative"
                  />
                  <span>{sync.syncing ? t("sync.syncing") : t("sync.syncNow")}</span>
                </button>
              ) : null}
              {showSyncMessage ? (
                <span
                  role="status"
                  className={`sync-message ${sync.syncMessage === "failed" ? "sync-message-fail" : ""}`}
                >
                  {sync.syncMessage === "failed" ? t("sync.syncFailed") : t("sync.synced")}
                </span>
              ) : null}
            </div>

            <span className="utility-divider" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              className="btn btn-compact toggle-btn assisted-toggle"
              aria-pressed={app.assistedMode}
              aria-label={t("assisted.modeLabel")}
              onClick={() => app.setAssistedMode(!app.assistedMode)}
            >
              <span>{t("assisted.modeLabel")}</span>
              <span className="toggle-state" aria-hidden="true">
                {app.assistedMode ? t("common.on") : t("common.off")}
              </span>
            </button>
          </div>

          <div
            className="utility-cluster utility-cluster-right"
            role="group"
            aria-label={t("topbar.controlsLabel")}
          >
            <ReadAloudButton onNotice={setReadNotice} />
            <span className="utility-divider" aria-hidden="true">
              |
            </span>

            <div className="text-size-group" role="group" aria-label={t("topbar.textSizeGroup")}>
              <button
                type="button"
                className="btn btn-compact text-size-btn"
                aria-label={t("topbar.textDecrease")}
                disabled={app.fontScale === "normal"}
                onClick={() => stepFontScale(-1)}
              >
                <span aria-hidden="true">A-</span>
              </button>
              <button
                type="button"
                className="btn btn-compact text-size-btn"
                aria-label={t("topbar.textNormal")}
                onClick={() => app.setFontScale("normal")}
              >
                <span aria-hidden="true">A</span>
              </button>
              <button
                type="button"
                className="btn btn-compact text-size-btn"
                aria-label={t("topbar.textIncrease")}
                disabled={app.fontScale === "xlarge"}
                onClick={() => stepFontScale(1)}
              >
                <span aria-hidden="true">A+</span>
              </button>
            </div>

            <span className="utility-divider" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              className="btn btn-compact toggle-btn"
              aria-pressed={app.lowLiteracyMode}
              onClick={() => app.setLowLiteracyMode(!app.lowLiteracyMode)}
            >
              <span>{t("topbar.easyRead")}</span>
              <span className="toggle-state" aria-hidden="true">
                {app.lowLiteracyMode ? t("common.on") : t("common.off")}
              </span>
            </button>
            <button
              type="button"
              className="btn btn-compact toggle-btn"
              aria-pressed={app.lowBandwidthMode}
              onClick={() => app.setLowBandwidthMode(!app.lowBandwidthMode)}
            >
              <span>{t("topbar.lowData")}</span>
              <span className="toggle-state" aria-hidden="true">
                {app.lowBandwidthMode ? t("common.on") : t("common.off")}
              </span>
            </button>

            <span className="utility-divider" aria-hidden="true">
              |
            </span>
            {sync.canInstall ? (
              <button
                type="button"
                className="btn btn-compact"
                onClick={() => void sync.promptInstall()}
              >
                <Download size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                <span>{t("sync.installApp")}</span>
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-compact language-button"
              aria-haspopup="dialog"
              aria-label={t("topbar.languageButton", { language: languageName(app.language) })}
              onClick={() => setOpenDialog("language")}
            >
              <Languages size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span className="language-current" aria-hidden="true">
                {languageName(app.language)}
              </span>
            </button>

            <span className="utility-divider" aria-hidden="true">
              |
            </span>
            <button
              type="button"
              className="btn btn-compact btn-danger delete-data-btn"
              aria-haspopup="dialog"
              aria-label={t("topbar.deleteData")}
              onClick={() => {
                setDeletedNotice(false);
                setReadNotice(null);
                setOpenDialog("delete");
              }}
            >
              <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span className="btn-label">{t("topbar.deleteData")}</span>
            </button>
          </div>

          {!localeAvailable ? (
            <p className="topbar-notice" role="status">
              {t("topbar.fallbackNotice")}
            </p>
          ) : null}
          {showDataFallback ? (
            <p className="topbar-notice" role="status">
              {t("topbar.dataFallbackNotice")}
            </p>
          ) : null}
          {deletedNotice ? (
            <p className="topbar-notice topbar-notice-ok" role="status">
              {t("topbar.deletedStatus")}
            </p>
          ) : null}
          {readNotice ? (
            <p className="topbar-notice" role="status">
              {readNotice}
            </p>
          ) : null}
        </div>
      </div>

      <div className="brand-bar">
        <div className="brand-inner">
          <Link to="/" className="brand">
            <CivicEmblem />
            <span className="brand-lockup">
              <span className="brand-name-row">
                <span className="brand-name">{t("topbar.brandEnglish")}</span>
                <span className="brand-divider" aria-hidden="true">
                  |
                </span>
                <span className="brand-hindi" lang="hi">
                  {t("topbar.brandHindi")}
                </span>
              </span>
              <span className="brand-subtitle">{t("topbar.brandSubtitle")}</span>
            </span>
          </Link>
          <p className="brand-trust">
            <ShieldCheck size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            <span>{t("topbar.trustBadge")}</span>
          </p>
        </div>
      </div>

      <nav className="primary-nav" aria-label={t("topbar.navLabel")}>
        <div className="primary-nav-inner">
          <button
            type="button"
            className="nav-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="primary-menu"
            onClick={() => setMenuOpen((previous) => !previous)}
          >
            {menuOpen ? (
              <X size={18} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Menu size={18} strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{menuOpen ? t("topbar.closeMenu") : t("topbar.menu")}</span>
          </button>
          <div id="primary-menu" className={`primary-menu${menuOpen ? " is-open" : ""}`}>
            {NAV_LINKS.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className="primary-nav-link"
                onClick={closeMenu}
              >
                {t(link.labelKey)}
              </NavLink>
            ))}
          </div>
        </div>
      </nav>

      {openDialog === "language" ? (
        <Dialog title={t("topbar.languageDialogTitle")} onClose={() => setOpenDialog("none")}>
          <div className="language-grid language-grid-dialog">
            {allLanguages.map((entry) => (
              <button
                key={entry.code}
                type="button"
                lang={entry.code}
                data-language={entry.code}
                className="language-option"
                aria-pressed={app.language === entry.code}
                onClick={() => {
                  app.setLanguage(entry.code);
                  setOpenDialog("none");
                }}
              >
                <span className="language-native">{entry.native_name}</span>
                <span className="language-english">{entry.english_name}</span>
              </button>
            ))}
          </div>
        </Dialog>
      ) : null}

      {openDialog === "delete" ? (
        <Dialog title={t("topbar.deleteDialogTitle")} onClose={() => setOpenDialog("none")}>
          <p>{t("topbar.deleteDialogBody")}</p>
          <div className="form-actions">
            <button
              type="button"
              className="btn"
              data-autofocus
              onClick={() => setOpenDialog("none")}
            >
              {t("topbar.deleteCancel")}
            </button>
            <button type="button" className="btn btn-danger-solid" onClick={confirmDelete}>
              {t("topbar.deleteConfirm")}
            </button>
          </div>
        </Dialog>
      ) : null}
    </header>
  );
}

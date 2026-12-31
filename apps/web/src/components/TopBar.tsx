import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import {
  Download,
  Languages,
  Landmark,
  RefreshCw,
  Trash2,
  Wifi,
  WifiOff,
} from "lucide-react";
import { hasLocaleBundle } from "../i18n";
import { allLanguages, languageName } from "../lib/languages";
import { useApp } from "../state/AppContext";
import { useSyncStatus } from "../state/SyncContext";
import type { FontScale } from "../state/storage";
import { Dialog } from "./Dialog";
import { ReadAloudButton } from "./voice/ReadAloudButton";

const FONT_SCALES: readonly FontScale[] = ["normal", "large", "xlarge"];

type OpenDialog = "none" | "language" | "delete";

export function TopBar() {
  const { t } = useTranslation();
  const app = useApp();
  const sync = useSyncStatus();
  const [openDialog, setOpenDialog] = useState<OpenDialog>("none");
  const [deletedNotice, setDeletedNotice] = useState(false);
  const [readNotice, setReadNotice] = useState<string | null>(null);
  const [needsDataFallback, setNeedsDataFallback] = useState(false);

  const localeAvailable = hasLocaleBundle(app.language);
  const showDataFallback = localeAvailable && needsDataFallback;
  const scaleIndex = FONT_SCALES.indexOf(app.fontScale);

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

  return (
    <header className="site-header">
      <div className="topbar">
        <div className="topbar-brand-row">
          <Link to="/" className="brand">
            <Landmark size={22} strokeWidth={1.5} aria-hidden="true" className="brand-mark decorative" />
            <span className="brand-name">{t("app.brand")}</span>
          </Link>
          <nav className="topbar-nav" aria-label={t("topbar.navLabel")}>
            <Link to="/intake" className="topbar-nav-link">
              {t("footer.checkSchemes")}
            </Link>
            <Link to="/results" className="topbar-nav-link">
              {t("footer.results")}
            </Link>
            <Link to="/checklist" className="topbar-nav-link">
              {t("topbar.checklistLink")}
            </Link>
            <Link to="/family" className="topbar-nav-link">
              {t("topbar.familyLink")}
            </Link>
            <Link to="/help" className="topbar-nav-link">
              {t("topbar.helpLink")}
            </Link>
            <Link to="/reminders" className="topbar-nav-link">
              {t("topbar.remindersLink")}
            </Link>
            <Link to="/ask" className="topbar-nav-link">
              {t("topbar.askLink")}
            </Link>
          </nav>
        </div>

        <div
          className="topbar-controls"
          role="group"
          aria-label={t("topbar.controlsLabel")}
        >
          <div className="sync-cluster" role="group" aria-label={t("sync.statusLabel")}>
            <span
              className={`sync-pill ${sync.online ? "sync-pill-online" : "sync-pill-offline"}`}
              data-online={sync.online ? "true" : "false"}
            >
              {sync.online ? (
                <Wifi size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              ) : (
                <WifiOff size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              )}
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

          <ReadAloudButton onNotice={setReadNotice} />

          {sync.canInstall ? (
            <button
              type="button"
              className="btn btn-compact"
              onClick={() => void sync.promptInstall()}
            >
              <Download size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("sync.installApp")}</span>
            </button>
          ) : null}

          <button
            type="button"
            className="btn btn-compact"
            aria-haspopup="dialog"
            aria-label={t("topbar.languageButton", { language: languageName(app.language) })}
            onClick={() => setOpenDialog("language")}
          >
            <Languages size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            <span aria-hidden="true">{languageName(app.language)}</span>
          </button>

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

          <button
            type="button"
            className="btn btn-compact btn-danger"
            aria-haspopup="dialog"
            onClick={() => {
              setDeletedNotice(false);
              setReadNotice(null);
              setOpenDialog("delete");
            }}
          >
            <Trash2 size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            <span>{t("topbar.deleteData")}</span>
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

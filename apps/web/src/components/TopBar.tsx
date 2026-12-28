import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { Languages, Landmark, Trash2 } from "lucide-react";
import { hasLocaleBundle } from "../i18n";
import { allLanguages, languageName, schemeCopyNeedsEnglishFallback } from "../lib/data";
import { useApp } from "../state/AppContext";
import type { FontScale } from "../state/storage";
import { Dialog } from "./Dialog";

const FONT_SCALES: readonly FontScale[] = ["normal", "large", "xlarge"];

type OpenDialog = "none" | "language" | "delete";

export function TopBar() {
  const { t } = useTranslation();
  const app = useApp();
  const [openDialog, setOpenDialog] = useState<OpenDialog>("none");
  const [deletedNotice, setDeletedNotice] = useState(false);

  const localeAvailable = hasLocaleBundle(app.language);
  const showDataFallback = localeAvailable && schemeCopyNeedsEnglishFallback(app.language);
  const scaleIndex = FONT_SCALES.indexOf(app.fontScale);

  function stepFontScale(delta: number) {
    const nextIndex = Math.min(FONT_SCALES.length - 1, Math.max(0, scaleIndex + delta));
    const next = FONT_SCALES[nextIndex];
    if (next) app.setFontScale(next);
  }

  function confirmDelete() {
    app.clearAllData();
    setOpenDialog("none");
    setDeletedNotice(true);
  }

  return (
    <header className="site-header">
      <div className="topbar">
        <Link to="/" className="brand">
          <Landmark size={22} aria-hidden="true" className="brand-mark decorative" />
          <span className="brand-name">{t("app.brand")}</span>
        </Link>

        <div
          className="topbar-controls"
          role="group"
          aria-label={t("topbar.controlsLabel")}
        >
          <button
            type="button"
            className="btn btn-compact"
            aria-haspopup="dialog"
            aria-label={t("topbar.languageButton", { language: languageName(app.language) })}
            onClick={() => setOpenDialog("language")}
          >
            <Languages size={18} aria-hidden="true" className="decorative" />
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
            className="btn btn-compact btn-danger"
            aria-haspopup="dialog"
            onClick={() => {
              setDeletedNotice(false);
              setOpenDialog("delete");
            }}
          >
            <Trash2 size={18} aria-hidden="true" className="decorative" />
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

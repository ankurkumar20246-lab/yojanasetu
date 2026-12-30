import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Copy, MessageCircle, QrCode, Send, Share2 } from "lucide-react";
import { copyTextToClipboard } from "../../lib/clipboard";
import {
  aggregateChecklist,
  matchedSchemes,
  type CheckedMap,
} from "../../services/checklist";
import {
  buildShareSummary,
  renderQrSvg,
  smsShareUrl,
  whatsappShareUrl,
} from "../../services/share";
import { useApp } from "../../state/AppContext";
import { useChecklist } from "../../state/useChecklist";
import { Dialog } from "../Dialog";

interface ShareSheetProps {
  readonly triggerClassName?: string;
  readonly checked?: CheckedMap;
}

type CopyStatus = "none" | "copied" | "failed";

/**
 * Zero-PII share sheet: WhatsApp, SMS, clipboard copy, and an offline inline
 * SVG QR code. Only scheme names, links, helplines, and missing documents are
 * ever included; no profile answers or identifiers are read into the summary.
 */
export function ShareSheet({ triggerClassName = "btn", checked }: ShareSheetProps) {
  const { t, i18n } = useTranslation();
  const app = useApp();
  const internalChecklist = useChecklist();
  const effectiveChecked = checked ?? internalChecklist.checked;

  const [open, setOpen] = useState(false);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>("none");
  const [qrOpen, setQrOpen] = useState(false);
  const [qrSvg, setQrSvg] = useState<string | null>(null);
  const [qrFailed, setQrFailed] = useState(false);

  const matched = useMemo(
    () => matchedSchemes(app.profile, app.language),
    [app.profile, app.language],
  );
  const items = useMemo(
    () => aggregateChecklist(matched, app.language),
    [matched, app.language],
  );
  const summary = useMemo(
    () =>
      buildShareSummary({
        t,
        matched,
        items,
        checked: effectiveChecked,
      }),
    [t, i18n.language, matched, items, effectiveChecked],
  );

  useEffect(() => {
    if (!open || !qrOpen) return;
    let active = true;
    setQrSvg(null);
    setQrFailed(false);
    void renderQrSvg(summary)
      .then((svg) => {
        if (active) setQrSvg(svg);
      })
      .catch(() => {
        if (active) setQrFailed(true);
      });
    return () => {
      active = false;
    };
  }, [open, qrOpen, summary]);

  function openSheet() {
    setCopyStatus("none");
    setQrOpen(false);
    setQrSvg(null);
    setQrFailed(false);
    setOpen(true);
  }

  async function handleCopy() {
    const ok = await copyTextToClipboard(summary);
    setCopyStatus(ok ? "copied" : "failed");
  }

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        aria-haspopup="dialog"
        onClick={openSheet}
      >
        <Share2 size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
        <span>{t("share.button")}</span>
      </button>

      {open ? (
        <Dialog title={t("share.title")} onClose={() => setOpen(false)}>
          <p className="muted">{t("share.intro")}</p>
          <pre className="share-summary" tabIndex={0} aria-label={t("share.summaryLabel")}>
            {summary}
          </pre>

          <div className="share-actions">
            <a
              className="btn"
              href={whatsappShareUrl(summary)}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("share.whatsapp")}</span>
            </a>
            <a className="btn" href={smsShareUrl(summary)}>
              <Send size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("share.sms")}</span>
            </a>
            <button type="button" className="btn" onClick={() => void handleCopy()}>
              <Copy size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("share.copy")}</span>
            </button>
            <button
              type="button"
              className="btn"
              aria-expanded={qrOpen}
              onClick={() => setQrOpen((previous) => !previous)}
            >
              <QrCode size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{qrOpen ? t("share.hideQr") : t("share.showQr")}</span>
            </button>
          </div>

          <p role="status" className="share-status">
            {copyStatus === "copied"
              ? t("share.copied")
              : copyStatus === "failed"
                ? t("share.copyFailed")
                : ""}
          </p>

          {qrOpen ? (
            <div className="qr-panel">
              {qrSvg ? (
                <div
                  className="qr-frame"
                  role="img"
                  aria-label={t("share.qrLabel")}
                  // The SVG comes from the bundled qrcode renderer for our own summary text.
                  dangerouslySetInnerHTML={{ __html: qrSvg }}
                />
              ) : null}
              {qrFailed ? (
                <p role="alert" className="form-error">
                  {t("share.qrFailed")}
                </p>
              ) : null}
              <p className="muted qr-hint">{t("share.qrHint")}</p>
            </div>
          ) : null}

          <div className="form-actions">
            <button type="button" className="btn" data-autofocus onClick={() => setOpen(false)}>
              {t("share.close")}
            </button>
          </div>
        </Dialog>
      ) : null}
    </>
  );
}

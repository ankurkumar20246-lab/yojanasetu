import { useCallback, useRef, useState, type KeyboardEvent } from "react";
import { useTranslation } from "react-i18next";
import { AdminMonitorPanel } from "../components/admin/AdminMonitorPanel";
import { AdminReviewPanel } from "../components/admin/AdminReviewPanel";
import { AdminRuleEditor } from "../components/admin/AdminRuleEditor";
import { AdminVersionsPanel } from "../components/admin/AdminVersionsPanel";
import type { AdminFeedback, OnAdminFeedback } from "../components/admin/feedback";

type AdminTab = "editor" | "review" | "versions" | "monitor";

interface TabSpec {
  readonly id: AdminTab;
  readonly labelKey: string;
}

const TABS: readonly TabSpec[] = [
  { id: "editor", labelKey: "admin.tabs.editor" },
  { id: "review", labelKey: "admin.tabs.review" },
  { id: "versions", labelKey: "admin.tabs.versions" },
  { id: "monitor", labelKey: "admin.tabs.monitor" },
];

/**
 * Local rule stewardship console. The admin token lives only in React state
 * for this open tab and is never written to storage or bundled configuration.
 */
export function AdminPage() {
  const { t } = useTranslation();
  const [token, setToken] = useState("");
  const [tab, setTab] = useState<AdminTab>("editor");
  const [feedback, setFeedback] = useState<AdminFeedback | null>(null);
  const tabRefs = useRef<Partial<Record<AdminTab, HTMLButtonElement | null>>>({});

  const handleFeedback = useCallback<OnAdminFeedback>((next) => {
    setFeedback(next);
  }, []);

  function moveTabFocus(current: AdminTab, event: KeyboardEvent<HTMLButtonElement>) {
    const currentIndex = TABS.findIndex((item) => item.id === current);
    let nextIndex = currentIndex;
    if (event.key === "ArrowRight") nextIndex = (currentIndex + 1) % TABS.length;
    else if (event.key === "ArrowLeft") nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    else if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = TABS.length - 1;
    else return;
    event.preventDefault();
    const nextTab = TABS[nextIndex]?.id;
    if (!nextTab) return;
    setTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  const feedbackRole = feedback?.kind === "success" ? "status" : "alert";
  const feedbackClass =
    feedback?.kind === "success"
      ? "notice notice-ok admin-feedback"
      : feedback?.kind === "offline"
        ? "notice notice-warn admin-feedback"
        : "notice notice-warn admin-feedback";

  return (
    <div className="page admin-page">
      <header className="page-intro">
        <p className="eyebrow">{t("admin.eyebrow")}</p>
        <h1 className="page-title">{t("admin.title")}</h1>
        <p className="lede">{t("admin.subtitle")}</p>
      </header>

      <section className="card section-card admin-token-card" aria-labelledby="admin-token-heading">
        <h2 id="admin-token-heading" className="section-title">
          {t("admin.tokenHeading")}
        </h2>
        <div className="form-field">
          <label htmlFor="admin-token" className="field-label">
            {t("admin.tokenLabel")}
          </label>
          <input
            id="admin-token"
            name="admin-token"
            type="password"
            className="field-input"
            autoComplete="off"
            spellCheck={false}
            placeholder={t("admin.tokenPlaceholder")}
            value={token}
            aria-describedby="admin-token-help"
            onChange={(event) => {
              setToken(event.target.value);
              if (feedback?.kind === "auth") setFeedback(null);
            }}
          />
          <p id="admin-token-help" className="muted field-counter">
            {t("admin.tokenHelp")}
          </p>
        </div>
      </section>

      {feedback ? (
        <p role={feedbackRole} className={feedbackClass}>
          {feedback.message}
        </p>
      ) : null}

      <div className="admin-tabs" role="tablist" aria-label={t("admin.tabsLabel")}>
        {TABS.map((item) => {
          const selected = tab === item.id;
          return (
            <button
              key={item.id}
              ref={(node) => {
                tabRefs.current[item.id] = node;
              }}
              id={`admin-tab-${item.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`admin-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              className={`btn btn-compact admin-tab${selected ? " admin-tab-active" : ""}`}
              onClick={() => setTab(item.id)}
              onKeyDown={(event) => moveTabFocus(item.id, event)}
            >
              {t(item.labelKey)}
            </button>
          );
        })}
      </div>

      {TABS.map((item) => (
        <div
          key={item.id}
          id={`admin-panel-${item.id}`}
          role="tabpanel"
          aria-labelledby={`admin-tab-${item.id}`}
          hidden={tab !== item.id}
          tabIndex={0}
          className="admin-tab-panel"
        >
          {tab === item.id ? (
            item.id === "editor" ? (
              <AdminRuleEditor token={token} onFeedback={handleFeedback} />
            ) : item.id === "review" ? (
              <AdminReviewPanel token={token} onFeedback={handleFeedback} />
            ) : item.id === "versions" ? (
              <AdminVersionsPanel token={token} onFeedback={handleFeedback} />
            ) : (
              <AdminMonitorPanel token={token} onFeedback={handleFeedback} />
            )
          ) : null}
        </div>
      ))}
    </div>
  );
}

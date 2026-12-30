import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import {
  Bell,
  BellOff,
  CalendarPlus,
  Check,
  Download,
  Trash2,
} from "lucide-react";
import { downloadTextFile } from "../lib/download";
import {
  browserNotificationState,
  dueSoonReminders,
  localDateKey,
  parseDateKey,
  reminderIcsFilename,
  buildReminderIcs,
  reminderNoteHasSensitiveIdentifier,
  requestBrowserNotificationPermission,
  type BrowserNotificationState,
} from "../services/reminders";
import { useApp } from "../state/AppContext";

/** Local-only deadline reminders with calendar export and opt-in notifications. */
export function RemindersPage() {
  const { t } = useTranslation();
  const app = useApp();
  const [searchParams] = useSearchParams();
  const [schemeSlug, setSchemeSlug] = useState(searchParams.get("scheme") ?? "");
  const [schemeTitle, setSchemeTitle] = useState(searchParams.get("title") ?? "");
  const [dueDate, setDueDate] = useState("");
  const [note, setNote] = useState("");
  const [formError, setFormError] = useState<"required" | "date" | "sensitive" | "save" | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);
  const [permission, setPermission] = useState<BrowserNotificationState>(() =>
    browserNotificationState(),
  );

  useEffect(() => {
    const paramSlug = searchParams.get("scheme") ?? "";
    const paramTitle = searchParams.get("title") ?? "";
    if (paramSlug !== "") setSchemeSlug(paramSlug);
    if (paramTitle !== "") setSchemeTitle(paramTitle);
  }, [searchParams]);

  const dueSoon = useMemo(() => dueSoonReminders(app.reminders), [app.reminders]);
  const today = localDateKey();
  const minDate = today;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSavedNotice(false);
    if (schemeSlug.trim() === "" || schemeTitle.trim() === "") {
      setFormError("required");
      return;
    }
    if (dueDate === "" || dueDate < minDate) {
      setFormError("date");
      return;
    }
    if (reminderNoteHasSensitiveIdentifier(note)) {
      setFormError("sensitive");
      return;
    }
    void app
      .addReminder({
        schemeSlug: schemeSlug.trim(),
        schemeTitle: schemeTitle.trim(),
        dueDate,
        note,
      })
      .then((record) => {
        if (!record) {
          setFormError("save");
          return;
        }
        setFormError(null);
        setSavedNotice(true);
        setDueDate("");
        setNote("");
      })
      .catch(() => setFormError("save"));
  }

  async function handleEnableNotifications() {
    const result = await requestBrowserNotificationPermission();
    setPermission(result);
  }

  function handleDownload(reminderId: string) {
    const reminder = app.reminders.find((item) => item.id === reminderId);
    if (!reminder) return;
    const saved = downloadTextFile({
      filename: reminderIcsFilename(reminder),
      content: buildReminderIcs(reminder, new Date(), t("reminders.icsDisclaimer")),
      mimeType: "text/calendar;charset=utf-8",
    });
    setDownloadNotice(saved ? t("reminders.downloaded") : t("reminders.downloadFailed"));
  }

  const notificationMessage =
    permission === "granted"
      ? t("reminders.notificationsEnabled")
      : permission === "denied"
        ? t("reminders.notificationsDenied")
        : permission === "unsupported"
          ? t("reminders.notificationsUnsupported")
          : null;

  return (
    <div className="page reminders-page">
      <div className="page-intro">
        <p className="eyebrow">{t("reminders.eyebrow")}</p>
        <h1 className="page-title">{t("reminders.title")}</h1>
        <p className="lede">{t("reminders.subtitle")}</p>
      </div>

      {app.assistedMode ? (
        <p className="notice notice-warn" role="note">
          {t("reminders.assistedClearNotice")}
        </p>
      ) : null}

      <section className="card section-card" aria-labelledby="reminder-form-heading">
        <h2 id="reminder-form-heading" className="section-title">
          <CalendarPlus size={22} strokeWidth={1.5} aria-hidden="true" className="inline-icon decorative" />
          <span>{t("reminders.formHeading")}</span>
        </h2>
        <form className="form-stack" onSubmit={handleSubmit} noValidate>
          <div className="form-field">
            <label htmlFor="reminder-scheme-slug" className="field-label">
              {t("reminders.schemeSlugLabel")}
            </label>
            <input
              id="reminder-scheme-slug"
              type="text"
              className="field-input"
              value={schemeSlug}
              placeholder={t("reminders.schemeSlugPlaceholder")}
              onChange={(event) => {
                setSchemeSlug(event.target.value);
                setFormError(null);
              }}
            />
          </div>
          <div className="form-field">
            <label htmlFor="reminder-scheme-title" className="field-label">
              {t("reminders.schemeTitleLabel")}
            </label>
            <input
              id="reminder-scheme-title"
              type="text"
              className="field-input"
              maxLength={160}
              value={schemeTitle}
              placeholder={t("reminders.schemeTitlePlaceholder")}
              onChange={(event) => {
                setSchemeTitle(event.target.value);
                setFormError(null);
              }}
            />
          </div>
          <div className="form-field">
            <label htmlFor="reminder-due-date" className="field-label">
              {t("reminders.dueDateLabel")}
            </label>
            <input
              id="reminder-due-date"
              type="date"
              className="field-input"
              min={today}
              value={dueDate}
              onChange={(event) => {
                setDueDate(event.target.value);
                setFormError(null);
              }}
            />
          </div>
          <div className="form-field">
            <label htmlFor="reminder-note" className="field-label">
              {t("reminders.noteLabel")}
            </label>
            <input
              id="reminder-note"
              type="text"
              className="field-input"
              maxLength={240}
              value={note}
              placeholder={t("reminders.notePlaceholder")}
              onChange={(event) => {
                setNote(event.target.value);
                setFormError(null);
              }}
            />
            <p className="field-hint">{t("reminders.noteHint")}</p>
          </div>
          {formError ? (
            <p className="notice notice-warn" role="alert">
              {formError === "required"
                ? t("reminders.errorRequired")
                : formError === "date"
                  ? t("reminders.errorDate")
                  : formError === "sensitive"
                    ? t("reminders.errorSensitive")
                    : t("reminders.errorSave")}
            </p>
          ) : null}
          {savedNotice ? (
            <p className="notice notice-ok" role="status">
              {t("reminders.saved")}
            </p>
          ) : null}
          <div className="form-actions">
            <button type="submit" className="btn btn-primary">
              {t("reminders.saveButton")}
            </button>
          </div>
        </form>
      </section>

      <section className="card section-card" aria-labelledby="notification-settings-heading">
        <h2 id="notification-settings-heading" className="section-title">
          {t("reminders.notificationHeading")}
        </h2>
        <p className="muted section-help">{t("reminders.notificationHelp")}</p>
        <div className="cta-row">
          <button
            type="button"
            className="btn"
            onClick={() => void handleEnableNotifications()}
            disabled={permission === "granted" || permission === "unsupported" || permission === "denied"}
          >
            {permission === "granted" ? (
              <Bell size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            ) : (
              <BellOff size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            )}
            <span>{t("reminders.enableNotifications")}</span>
          </button>
        </div>
        {notificationMessage ? (
          <p className="muted notification-status" role="status">
            {notificationMessage}
          </p>
        ) : null}
      </section>

      <section className="reminders-list-section" aria-labelledby="reminders-list-heading">
        <h2 id="reminders-list-heading" className="section-title">
          {t("reminders.listHeading")}
        </h2>
        {app.reminders.length === 0 ? (
          <p className="muted">{t("reminders.empty")}</p>
        ) : (
          <ul className="reminder-list">
            {app.reminders.map((reminder) => {
              const overdue = reminder.dueDate < today;
              const soon = dueSoon.some((item) => item.id === reminder.id);
              return (
                <li
                  key={reminder.id}
                  className={`card reminder-card${reminder.enabled ? "" : " reminder-card-done"}`}
                >
                  <div className="reminder-head">
                    <div>
                      <h3 className="subsection-title reminder-title">{reminder.schemeTitle}</h3>
                      <p className="reminder-date">
                        <time dateTime={reminder.dueDate}>
                          {parseDateKey(reminder.dueDate).toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "short",
                            day: "numeric",
                          })}
                        </time>
                        {!reminder.enabled ? (
                          <span className="tag tag-neutral">{t("reminders.doneTag")}</span>
                        ) : overdue ? (
                          <span className="tag tag-danger">{t("reminders.overdueTag")}</span>
                        ) : soon ? (
                          <span className="tag tag-warn">{t("reminders.soonTag")}</span>
                        ) : null}
                      </p>
                      {reminder.note ? <p className="muted">{reminder.note}</p> : null}
                    </div>
                  </div>
                  <div className="cta-row reminder-actions">
                    {reminder.enabled ? (
                      <button
                        type="button"
                        className="btn btn-compact"
                        onClick={() => void app.completeReminder(reminder.id)}
                      >
                        <Check size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                        <span>{t("reminders.markDone")}</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => handleDownload(reminder.id)}
                    >
                      <Download size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                      <span>{t("reminders.downloadIcs")}</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact btn-danger"
                      aria-label={t("reminders.deleteAria", { title: reminder.schemeTitle })}
                      onClick={() => void app.deleteReminder(reminder.id)}
                    >
                      <Trash2 size={16} strokeWidth={1.5} aria-hidden="true" className="decorative" />
                      <span>{t("reminders.delete")}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        {downloadNotice ? (
          <p className="notice notice-ok" role="status">
            {downloadNotice}
          </p>
        ) : null}
      </section>
    </div>
  );
}

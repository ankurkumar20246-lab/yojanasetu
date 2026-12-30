import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { Link } from "react-router-dom";
import { CalendarClock } from "lucide-react";
import { dueSoonReminders, localDateKey } from "../services/reminders";
import { useApp } from "../state/AppContext";

/** Always-visible, screen-reader friendly in-app banner for upcoming deadlines. */
export function DueSoonBanner() {
  const { t } = useTranslation();
  const app = useApp();
  const dueSoon = useMemo(() => dueSoonReminders(app.reminders), [app.reminders]);

  if (dueSoon.length === 0) return null;

  const today = localDateKey();

  return (
    <aside
      className="due-soon-banner no-print"
      role="status"
      aria-live="polite"
      aria-labelledby="due-soon-heading"
    >
      <div className="due-soon-banner-inner">
        <h2 id="due-soon-heading" className="due-soon-title">
          <CalendarClock
            size={20}
            strokeWidth={1.5}
            aria-hidden="true"
            className="inline-icon decorative"
          />
          <span>{t("reminders.dueSoonHeading")}</span>
        </h2>
        <ul className="due-soon-list">
          {dueSoon.map((reminder) => (
            <li key={reminder.id}>
              <strong>{reminder.schemeTitle}</strong>{" "}
              <span className="due-soon-date">
                {reminder.dueDate === today
                  ? t("reminders.dueSoonToday")
                  : reminder.dueDate < today
                    ? t("reminders.dueSoonOverdue")
                    : t("reminders.dueSoonDate", { date: reminder.dueDate })}
              </span>
            </li>
          ))}
        </ul>
        <Link to="/reminders" className="btn btn-compact">
          {t("reminders.viewReminders")}
        </Link>
      </div>
    </aside>
  );
}

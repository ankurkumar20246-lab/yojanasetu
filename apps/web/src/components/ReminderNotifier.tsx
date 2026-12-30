import { useEffect, useRef } from "react";
import {
  localDateKey,
  remindersToNotify,
  showReminderNotification,
} from "../services/reminders";
import { useApp } from "../state/AppContext";

/**
 * Native notification side effect. It never asks for permission; it only
 * fires when permission was already granted explicitly on /reminders, and
 * skips reminders already notified on the same local day.
 */
export function ReminderNotifier() {
  const app = useApp();
  const notifiedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const today = localDateKey();
    const due = remindersToNotify(app.reminders, new Date());
    for (const reminder of due) {
      const key = `${reminder.id}:${today}`;
      if (notifiedRef.current.has(key)) continue;
      notifiedRef.current.add(key);
      if (showReminderNotification(reminder)) {
        app.markReminderNotified(reminder.id);
      }
    }
  }, [app.reminders, app.markReminderNotified]);

  return null;
}

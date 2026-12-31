import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  listAdminChangeTasks,
  resolveAdminChangeTask,
  runAdminChangeMonitor,
  type ChangeMonitorRunResponse,
  type ChangeTask,
} from "../../services/adminApi";
import { feedbackFromError, tokenRequiredFeedback, type OnAdminFeedback } from "./feedback";

interface AdminMonitorPanelProps {
  readonly token: string;
  readonly onFeedback: OnAdminFeedback;
}

export function AdminMonitorPanel({ token, onFeedback }: AdminMonitorPanelProps) {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<readonly ChangeTask[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [loading, setLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<ChangeMonitorRunResponse | null>(null);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Readonly<Record<string, string>>>({});

  async function loadOpenTasks() {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    setLoading(true);
    try {
      const response = await listAdminChangeTasks(token, "open");
      setTasks(response.tasks);
      setLoaded(true);
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (token.trim() !== "") {
      void loadOpenTasks();
    }
    // Load once when the change monitor panel opens with a token in memory.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleRun() {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    setRunning(true);
    try {
      const result = await runAdminChangeMonitor(token);
      setLastRun(result);
      onFeedback({
        kind: "success",
        message: t("admin.monitor.runSummary", {
          checked: result.checked,
          changed: result.changed,
          created: result.tasks_created,
          failures: result.failures.length,
        }),
      });
      await loadOpenTasks();
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setRunning(false);
    }
  }

  async function handleResolve(task: ChangeTask, dismiss: boolean) {
    if (token.trim() === "") {
      onFeedback(tokenRequiredFeedback(t));
      return;
    }
    setBusyTaskId(task.id);
    try {
      const note = notes[task.id]?.trim() ?? "";
      await resolveAdminChangeTask(
        task.id,
        { resolution_note: note === "" ? null : note, dismiss },
        token,
      );
      onFeedback({
        kind: "success",
        message: t("admin.monitor.resolveSuccess", { slug: task.scheme_slug }),
      });
      await loadOpenTasks();
    } catch (error) {
      onFeedback(feedbackFromError(error, t));
    } finally {
      setBusyTaskId(null);
    }
  }

  return (
    <section className="card section-card" aria-labelledby="admin-monitor-heading">
      <div className="admin-panel-head">
        <h2 id="admin-monitor-heading" className="section-title">
          {t("admin.monitor.heading")}
        </h2>
        <button
          type="button"
          className="btn btn-compact btn-primary"
          disabled={running}
          onClick={() => void handleRun()}
        >
          {running ? t("admin.monitor.running") : t("admin.monitor.run")}
        </button>
      </div>
      <p className="muted section-help">{t("admin.monitor.help")}</p>

      {lastRun ? (
        <div className="admin-run-summary">
          <p className="notice notice-ok" role="status">
            {t("admin.monitor.runSummary", {
              checked: lastRun.checked,
              changed: lastRun.changed,
              created: lastRun.tasks_created,
              failures: lastRun.failures.length,
            })}
          </p>
          {lastRun.failures.length > 0 ? (
            <div className="notice notice-warn">
              <p>{t("admin.monitor.failuresHeading")}</p>
              <ul>
                {lastRun.failures.map((failure, index) => (
                  <li key={`${failure}-${index}`}>{failure}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="admin-panel-head admin-tasks-head">
        <h3 className="subsection-title">{t("admin.monitor.tasksHeading")}</h3>
        <button
          type="button"
          className="btn btn-compact"
          disabled={loading}
          onClick={() => void loadOpenTasks()}
        >
          {t("admin.monitor.refresh")}
        </button>
      </div>

      {loading ? (
        <p className="muted" role="status">
          {t("admin.monitor.loading")}
        </p>
      ) : null}

      {loaded && !loading && tasks.length === 0 ? (
        <p className="muted">{t("admin.monitor.empty")}</p>
      ) : null}

      <div className="admin-task-list">
        {tasks.map((task) => {
          const headingId = `admin-change-task-${task.id}`;
          const noteId = `admin-change-note-${task.id}`;
          const isBusy = busyTaskId === task.id;
          return (
            <article key={task.id} className="admin-task-card" aria-labelledby={headingId}>
              <div className="admin-card-head">
                <h3 id={headingId} className="admin-card-title">
                  {task.scheme_slug}
                </h3>
                <span className="tag tag-warn">{task.status}</span>
              </div>
              <dl className="admin-meta-grid">
                <div>
                  <dt>{t("admin.monitor.detectedAt")}</dt>
                  <dd>
                    <time dateTime={task.detected_at}>{task.detected_at}</time>
                  </dd>
                </div>
                <div>
                  <dt>{t("admin.monitor.sourceLabel")}</dt>
                  <dd>
                    <a href={task.source_url} target="_blank" rel="noopener noreferrer">
                      {task.source_url}
                    </a>
                  </dd>
                </div>
                <div>
                  <dt>{t("admin.monitor.oldHash")}</dt>
                  <dd className="admin-hash">{task.old_hash ?? t("admin.monitor.hashMissing")}</dd>
                </div>
                <div>
                  <dt>{t("admin.monitor.newHash")}</dt>
                  <dd className="admin-hash">{task.new_hash}</dd>
                </div>
              </dl>
              <div className="form-field">
                <label htmlFor={noteId} className="field-label">
                  {t("admin.monitor.noteLabel")}
                </label>
                <textarea
                  id={noteId}
                  className="field-input field-textarea"
                  rows={2}
                  maxLength={500}
                  placeholder={t("admin.monitor.notePlaceholder")}
                  value={notes[task.id] ?? ""}
                  onChange={(event) =>
                    setNotes((current) => ({ ...current, [task.id]: event.target.value }))
                  }
                />
              </div>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={isBusy}
                  onClick={() => void handleResolve(task, false)}
                >
                  {isBusy ? t("admin.monitor.resolving") : t("admin.monitor.resolve")}
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={isBusy}
                  onClick={() => void handleResolve(task, true)}
                >
                  {t("admin.monitor.dismiss")}
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

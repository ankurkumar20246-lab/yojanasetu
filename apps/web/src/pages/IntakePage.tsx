import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ArrowLeft, Send } from "lucide-react";
import { ActiveMemberPill } from "../components/ActiveMemberPill";
import { StepIndicator } from "../components/StepIndicator";
import { QuestionForm } from "../components/intake/QuestionForm";
import { VoiceMicButton } from "../components/voice/VoiceMicButton";
import {
  activeFlowFields,
  nextFlowField,
  parseFocusField,
  progressFlowFields,
} from "../lib/intakeFlow";
import { containsSensitiveIdentifier } from "../lib/privacy";
import {
  countAnsweredFields,
  sanitizeProfile,
  type Profile,
  type ProfileField,
  type ProfileValue,
} from "../lib/profileFields";
import { ApiValidationError, extractIntake } from "../services/api";
import { getReadableText } from "../services/readable";
import {
  speak,
  spokenQuestion,
  stopSpeaking,
  type VoiceCommand,
} from "../services/voice";
import { useApp } from "../state/AppContext";

interface InitialIntakeState {
  readonly field: ProfileField | null;
  readonly history: ProfileField[];
  readonly reviewMode: boolean;
}

/**
 * Decide where an intake visit starts:
 * - `?focus=<field>` opens that single question in focus mode.
 * - Otherwise the first unanswered active question, with previously answered
 *   questions available through Back.
 * - When every active question is already answered, start a sequential review
 *   from the first question so answers can still be edited.
 */
function computeInitialState(
  profile: Profile,
  focusField: ProfileField | null,
): InitialIntakeState {
  if (focusField) {
    return { field: focusField, history: [], reviewMode: false };
  }
  const active = activeFlowFields(profile);
  const firstUnsatisfied = active.find(
    (field) => !Object.prototype.hasOwnProperty.call(profile, field),
  );
  if (firstUnsatisfied) {
    const index = active.indexOf(firstUnsatisfied);
    const history = active
      .slice(0, index)
      .filter((field) => Object.prototype.hasOwnProperty.call(profile, field));
    return { field: firstUnsatisfied, history, reviewMode: false };
  }
  return { field: active[0] ?? null, history: [], reviewMode: true };
}

type FreeTextStatus =
  | { readonly kind: "none" }
  | { readonly kind: "pii" }
  | { readonly kind: "offline" }
  | { readonly kind: "nothing" }
  | { readonly kind: "degraded" }
  | { readonly kind: "added"; readonly count: number };

export function IntakePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const app = useApp();
  const focusField = parseFocusField(searchParams.get("focus"));
  const freeTextId = useId();
  const freeTextHintId = useId();

  const [initial] = useState<InitialIntakeState>(() =>
    computeInitialState(app.profile, focusField),
  );
  const [currentField, setCurrentField] = useState<ProfileField | null>(initial.field);
  const [history, setHistory] = useState<ProfileField[]>(initial.history);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(() => new Set<string>());
  const [freeText, setFreeText] = useState("");
  const [freeTextStatus, setFreeTextStatus] = useState<FreeTextStatus>({ kind: "none" });
  const [extracting, setExtracting] = useState(false);
  const reviewMode = initial.reviewMode;

  function advanceFrom(
    field: ProfileField,
    profileAfter: Profile,
    skippedAfter: ReadonlySet<string>,
  ) {
    if (focusField) {
      navigate("/results");
      return;
    }
    let next: ProfileField | null = null;
    if (reviewMode) {
      const active = activeFlowFields(profileAfter);
      const index = active.indexOf(field);
      next = index >= 0 ? (active[index + 1] ?? null) : null;
    } else {
      next = nextFlowField(profileAfter, field, skippedAfter);
    }
    if (next) {
      setHistory((previous) => [...previous, field]);
      setCurrentField(next);
    } else {
      navigate("/results");
    }
  }

  function handleAnswer(value: ProfileValue) {
    if (!currentField) return;
    const patch: Record<string, ProfileValue> = { [currentField]: value };
    const profileAfter = sanitizeProfile({ ...app.profile, ...patch });
    app.updateProfile(patch);
    setFreeTextStatus({ kind: "none" });
    advanceFrom(currentField, profileAfter, skipped);
  }

  function handleSkip() {
    if (!currentField) return;
    const nextProfile: Record<string, ProfileValue> = { ...app.profile };
    delete nextProfile[currentField];
    const profileAfter = sanitizeProfile(nextProfile);
    app.clearProfileFields([currentField]);
    const skippedAfter = new Set<string>(skipped);
    skippedAfter.add(currentField);
    setSkipped(skippedAfter);
    setFreeText("");
    setFreeTextStatus({ kind: "none" });
    advanceFrom(currentField, profileAfter, skippedAfter);
  }

  function handleBack() {
    if (focusField) {
      navigate("/results");
      return;
    }
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory(history.slice(0, -1));
    setCurrentField(previous);
    setFreeTextStatus({ kind: "none" });
  }

  async function handleAddFromWords() {
    const trimmed = freeText.trim();
    if (trimmed === "" || extracting) return;
    if (containsSensitiveIdentifier(trimmed)) {
      setFreeTextStatus({ kind: "pii" });
      return;
    }
    setExtracting(true);
    setFreeTextStatus({ kind: "none" });
    try {
      const response = await extractIntake({
        text: trimmed,
        current_profile: app.profile,
        lang: app.language,
      });
      const cleaned = sanitizeProfile(response.extracted_fields);
      const count = Object.keys(cleaned).length;
      if (count === 0) {
        setFreeTextStatus(response.degraded ? { kind: "degraded" } : { kind: "nothing" });
        return;
      }
      app.updateProfile(cleaned);
      setFreeText("");
      setFreeTextStatus({ kind: "added", count });
      if (currentField) {
        const profileAfter = sanitizeProfile({ ...app.profile, ...cleaned });
        if (Object.prototype.hasOwnProperty.call(profileAfter, currentField)) {
          advanceFrom(currentField, profileAfter, skipped);
        }
      }
    } catch (error) {
      if (error instanceof ApiValidationError) {
        setFreeTextStatus({ kind: "pii" });
      } else {
        setFreeTextStatus({ kind: "offline" });
      }
    } finally {
      setExtracting(false);
    }
  }

  function renderFreeTextNotice() {
    switch (freeTextStatus.kind) {
      case "none":
        return null;
      case "pii":
        return (
          <p role="alert" className="form-error">
            {t("intake.freeTextPiiWarning")}
          </p>
        );
      case "offline":
        return (
          <p role="status" className="notice notice-warn">
            {t("intake.freeTextOffline")}
          </p>
        );
      case "nothing":
        return (
          <p role="status" className="notice">
            {t("intake.freeTextNothing")}
          </p>
        );
      case "degraded":
        return (
          <p role="status" className="notice notice-warn">
            {t("intake.freeTextDegraded")}
          </p>
        );
      case "added":
        return (
          <p role="status" className="notice notice-ok">
            {t("intake.freeTextAdded", { count: freeTextStatus.count })}
          </p>
        );
    }
  }

  const flowFields = progressFlowFields(app.profile, focusField ?? undefined);
  const totalQuestions = flowFields.length;
  const currentIndex = currentField ? flowFields.indexOf(currentField) : -1;
  const currentNumber = currentIndex >= 0 ? currentIndex + 1 : Math.max(1, totalQuestions);
  const answeredCount = countAnsweredFields(app.profile);
  const canJump = answeredCount >= 3;

  function handleVoiceCommand(command: VoiceCommand): string | null {
    switch (command) {
      case "read": {
        const text = currentField ? spokenQuestion(t, currentField) : getReadableText();
        void speak(text, app.language);
        return null;
      }
      case "stop":
        stopSpeaking();
        return null;
      case "skip":
        if (currentField) handleSkip();
        return null;
      case "back":
        handleBack();
        return null;
      case "next": {
        const submit = document.querySelector<HTMLButtonElement>(
          ".question-card form button[type='submit']",
        );
        submit?.click();
        return null;
      }
      case "results":
        if (answeredCount >= 3) {
          navigate("/results");
          return null;
        }
        void speak(t("voice.needMoreAnswers"), app.language);
        return "voice.needMoreAnswers";
      case "checklist":
        navigate("/checklist");
        return null;
    }
  }

  if (!currentField) {
    return (
      <div className="page intake-page">
        <StepIndicator current={2} />
        <div className="page-intro">
          <h1 className="page-title">{t("intake.title")}</h1>
        </div>
        <ActiveMemberPill />
        <section className="card section-card" aria-labelledby="intake-done-heading">
          <h2 id="intake-done-heading" className="section-title">
            {t("intake.allDoneTitle")}
          </h2>
          <p>{t("intake.allDoneBody")}</p>
          <Link to="/results" className="btn btn-primary btn-large">
            {t("intake.seeResults")}
          </Link>
        </section>
      </div>
    );
  }

  return (
    <div className="page intake-page">
      <StepIndicator current={2} />
      <div className="page-intro">
        <h1 className="page-title">{t("intake.title")}</h1>
      </div>

      <ActiveMemberPill />

      {focusField ? (
        <div className="focus-banner" role="note">
          <p>{t("intake.focusBanner")}</p>
          <Link to="/results" className="btn btn-compact">
            {t("intake.focusBack")}
          </Link>
        </div>
      ) : null}

      <div className="card question-card">
        <div className="progress-row">
          <p className="progress-label">
            {t("intake.progress", { current: currentNumber, total: totalQuestions })}
          </p>
          <progress
            className="progress-bar"
            value={currentNumber}
            max={totalQuestions}
            aria-hidden="true"
          />
        </div>
        <QuestionForm
          key={currentField}
          field={currentField}
          profile={app.profile}
          onAnswer={handleAnswer}
        />
      </div>

      <div className="intake-nav">
        <button
          type="button"
          className="btn"
          onClick={handleBack}
          disabled={!focusField && history.length === 0}
        >
          <ArrowLeft size={18} aria-hidden="true" className="decorative" />
          <span>{focusField ? t("intake.focusBack") : t("intake.back")}</span>
        </button>
        <button type="button" className="btn" onClick={handleSkip}>
          <span>{t("intake.skip")}</span>
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => navigate("/results")}
          disabled={!canJump}
          aria-describedby="jump-hint"
        >
          <span>{t("intake.jumpToResults")}</span>
        </button>
      </div>
      <p id="jump-hint" className="muted intake-hint">
        {canJump
          ? t("intake.jumpReady", { count: answeredCount })
          : t("intake.jumpHint")}
      </p>
      <p className="muted intake-hint">{t("intake.skipNote")}</p>

      <VoiceMicButton
        field={currentField}
        language={app.language}
        onAnswer={handleAnswer}
        onCommand={handleVoiceCommand}
      />

      <section className="card free-text-card" aria-labelledby="free-text-heading">
        <h2 id="free-text-heading" className="section-title">
          {t("intake.freeTextHeading")}
        </h2>
        <div className="form-field">
          <label htmlFor={freeTextId} className="field-label">
            {t("intake.freeTextLabel")}
          </label>
          <textarea
            id={freeTextId}
            className="field-input field-textarea"
            rows={3}
            value={freeText}
            placeholder={t("intake.freeTextPlaceholder")}
            aria-describedby={freeTextHintId}
            aria-invalid={freeTextStatus.kind === "pii" ? true : undefined}
            onChange={(event) => {
              setFreeText(event.target.value);
              if (freeTextStatus.kind === "pii") setFreeTextStatus({ kind: "none" });
            }}
          />
          <p id={freeTextHintId} className="muted field-hint">
            {t("intake.freeTextHint")}
          </p>
          <p className="muted field-hint">{t("intake.freeTextPrivacy")}</p>
        </div>
        {renderFreeTextNotice()}
        <div className="form-actions">
          <button
            type="button"
            className="btn"
            onClick={() => void handleAddFromWords()}
            disabled={extracting || freeText.trim() === ""}
          >
            <Send size={18} aria-hidden="true" className="decorative" />
            <span>{t("intake.freeTextButton")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

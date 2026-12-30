import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  CircleCheck,
  ClipboardList,
  Headphones,
  ListChecks,
  Mic,
  SkipForward,
  Square,
} from "lucide-react";
import { voiceErrorKey } from "../components/voice/voiceErrorKey";
import { formatAnswer } from "../lib/format";
import { activeFlowFields, nextFlowField } from "../lib/intakeFlow";
import {
  countAnsweredFields,
  sanitizeProfile,
  type Profile,
  type ProfileField,
  type ProfileValue,
} from "../lib/profileFields";
import {
  matchSpokenAnswer,
  parseVoiceCommand,
  speak,
  spokenChoices,
  spokenQuestion,
  startListening,
  stopSpeaking,
  type ListeningHandle,
  type VoiceCommand,
} from "../services/voice";
import { useApp } from "../state/AppContext";

function hasField(profile: Profile, field: ProfileField): boolean {
  return Object.prototype.hasOwnProperty.call(profile, field);
}

function initialVoiceField(profile: Profile): { field: ProfileField | null; history: ProfileField[] } {
  const active = activeFlowFields(profile);
  const index = active.findIndex((field) => !hasField(profile, field));
  if (index === -1) return { field: null, history: [] };
  const field = active[index] ?? null;
  const history = active.slice(0, index).filter((item) => hasField(profile, item));
  return { field, history };
}

/**
 * Oversized, icon-led voice interview. Each question is read aloud with its
 * choices; a spoken answer is repeated back before the flow advances. Buttons
 * mirror the same Listen, Speak, Next, Skip, Back, and Results commands.
 */
export function VoiceFlowPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const app = useApp();

  const [initial] = useState(() => initialVoiceField(app.profile));
  const [currentField, setCurrentField] = useState<ProfileField | null>(initial.field);
  const [history, setHistory] = useState<ProfileField[]>(initial.history);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(() => new Set<string>());
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState("");
  const handleRef = useRef<ListeningHandle | null>(null);
  const transitionRef = useRef(0);
  const autoReadKeyRef = useRef<string | null>(null);

  const stopListening = useCallback(() => {
    handleRef.current?.stop();
    handleRef.current = null;
    setListening(false);
  }, []);

  const cancelPendingConfirmation = useCallback(() => {
    transitionRef.current += 1;
  }, []);

  useEffect(() => {
    return () => {
      transitionRef.current += 1;
      handleRef.current?.stop();
      handleRef.current = null;
      stopSpeaking();
    };
  }, []);

  useEffect(() => {
    if (!currentField) {
      autoReadKeyRef.current = null;
      return;
    }
    const key = `${currentField}:${app.language}`;
    if (autoReadKeyRef.current === key) return;
    autoReadKeyRef.current = key;
    setStatus("");
    void speak(spokenQuestion(t, currentField), app.language);
  }, [currentField, app.language, t]);

  const advanceAfter = useCallback(
    (field: ProfileField, profileAfter: Profile, skippedAfter: ReadonlySet<string>) => {
      const next = nextFlowField(profileAfter, field, skippedAfter);
      if (next) {
        setHistory((previous) => [...previous, field]);
        setCurrentField(next);
      } else {
        setCurrentField(null);
        navigate("/results");
      }
    },
    [navigate],
  );

  const handleAnswer = useCallback(
    (field: ProfileField, value: ProfileValue) => {
      const patch: Record<string, ProfileValue> = { [field]: value };
      const profileAfter = sanitizeProfile({ ...app.profile, ...patch });
      app.updateProfile(patch);
      stopListening();
      const answerLabel = formatAnswer(field, value, t);
      const confirmation = t("voice.confirmAnswer", { answer: answerLabel });
      setStatus(confirmation);
      const token = transitionRef.current + 1;
      transitionRef.current = token;
      void (async () => {
        await speak(confirmation, app.language);
        if (transitionRef.current !== token) return;
        advanceAfter(field, profileAfter, skipped);
      })();
    },
    [advanceAfter, app, skipped, stopListening, t],
  );

  function handleListen() {
    if (!currentField) return;
    stopListening();
    cancelPendingConfirmation();
    void speak(spokenQuestion(t, currentField), app.language);
  }

  function handleNext() {
    if (!currentField) return;
    stopListening();
    cancelPendingConfirmation();
    stopSpeaking();
    const nextSkipped = new Set<string>(skipped);
    if (!hasField(app.profile, currentField)) nextSkipped.add(currentField);
    setSkipped(nextSkipped);
    const field = currentField;
    advanceAfter(field, app.profile, nextSkipped);
  }

  function handleSkip() {
    if (!currentField) return;
    stopListening();
    cancelPendingConfirmation();
    stopSpeaking();
    const field = currentField;
    const nextProfile: Record<string, ProfileValue> = { ...app.profile };
    delete nextProfile[field];
    const profileAfter = sanitizeProfile(nextProfile);
    app.clearProfileFields([field]);
    const nextSkipped = new Set<string>(skipped);
    nextSkipped.add(field);
    setSkipped(nextSkipped);
    advanceAfter(field, profileAfter, nextSkipped);
  }

  function handleBack() {
    stopListening();
    cancelPendingConfirmation();
    stopSpeaking();
    const previous = history[history.length - 1];
    if (!previous) return;
    setHistory(history.slice(0, -1));
    setCurrentField(previous);
  }

  function handleResults() {
    stopListening();
    cancelPendingConfirmation();
    stopSpeaking();
    if (countAnsweredFields(app.profile) >= 3) {
      navigate("/results");
      return;
    }
    const message = t("voice.needMoreAnswers");
    setStatus(message);
    void speak(message, app.language);
  }

  function handleChecklist() {
    stopListening();
    cancelPendingConfirmation();
    stopSpeaking();
    navigate("/checklist");
  }

  function handleCommand(command: VoiceCommand, field: ProfileField): string | null {
    switch (command) {
      case "read":
        stopSpeaking();
        void speak(spokenQuestion(t, field), app.language);
        return null;
      case "stop":
        cancelPendingConfirmation();
        stopSpeaking();
        stopListening();
        return null;
      case "next":
        handleNext();
        return null;
      case "back":
        handleBack();
        return null;
      case "skip":
        handleSkip();
        return null;
      case "results":
        handleResults();
        return null;
      case "checklist":
        handleChecklist();
        return null;
    }
  }

  function processTranscript(transcript: string, field: ProfileField) {
    const command = parseVoiceCommand(transcript);
    if (command) {
      const feedback = handleCommand(command, field);
      setStatus(
        feedback ?? t("voice.commandDone", { command: t(`voice.commandLabels.${command}`) }),
      );
      return;
    }
    const value = matchSpokenAnswer(field, transcript, app.language);
    if (value === null) {
      const message = t("voice.unrecognizedVoice");
      setStatus(message);
      void speak(message, app.language);
      return;
    }
    handleAnswer(field, value);
  }

  function handleSpeakToggle() {
    if (!currentField) return;
    if (listening) {
      stopListening();
      return;
    }
    cancelPendingConfirmation();
    stopSpeaking();
    setStatus(t("voice.listening"));
    setListening(true);
    const field = currentField;
    const handle = startListening(
      app.language,
      (transcript) => {
        handleRef.current = null;
        setListening(false);
        processTranscript(transcript, field);
      },
      (code) => {
        handleRef.current = null;
        setListening(false);
        if (code === "aborted") return;
        setStatus(t(voiceErrorKey(code)));
      },
    );
    handleRef.current = handle;
  }

  const choices = useMemo(
    () => (currentField ? spokenChoices(t, currentField) : []),
    [currentField, t],
  );
  const active = currentField ? activeFlowFields(app.profile) : [];
  const currentIndex = currentField ? active.indexOf(currentField) : -1;
  const currentNumber = currentIndex >= 0 ? currentIndex + 1 : 1;
  const totalQuestions = Math.max(active.length, currentNumber);

  if (!currentField) {
    return (
      <div className="page voice-page">
        <div className="page-intro">
          <p className="eyebrow">{t("voice.pageEyebrow")}</p>
          <h1 className="page-title">{t("voice.pageTitle")}</h1>
          <p className="lede">{t("voice.pageSubtitle")}</p>
        </div>
        <section className="card section-card voice-complete-card" aria-labelledby="voice-complete-heading">
          <CircleCheck
            size={48}
            strokeWidth={1.5}
            aria-hidden="true"
            className="voice-complete-icon decorative"
          />
          <h2 id="voice-complete-heading" className="section-title">
            {t("voice.emptyTitle")}
          </h2>
          <p className="muted">{t("voice.emptyBody")}</p>
          <div className="cta-row">
            <Link to="/results" className="btn btn-primary btn-large">
              <span>{t("voice.openResults")}</span>
              <ArrowRight size={20} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            </Link>
            <Link to="/checklist" className="btn btn-large">
              <ClipboardList size={20} strokeWidth={1.5} aria-hidden="true" className="decorative" />
              <span>{t("topbar.checklistLink")}</span>
            </Link>
          </div>
        </section>
      </div>
    );
  }

  const question = t(`fields.${currentField}.question`);

  return (
    <div className="page voice-page">
      <div className="page-intro">
        <p className="eyebrow">{t("voice.pageEyebrow")}</p>
        <h1 className="page-title">{t("voice.pageTitle")}</h1>
        <p className="lede">{t("voice.pageSubtitle")}</p>
      </div>

      <section className="card voice-card" aria-labelledby="voice-question">
        <div className="progress-row">
          <p className="progress-label">
            {t("voice.progress", { current: currentNumber, total: totalQuestions })}
          </p>
          <progress
            className="progress-bar"
            value={currentNumber}
            max={totalQuestions}
            aria-hidden="true"
          />
        </div>
        <p className="muted voice-auto-hint">{t("voice.autoReadHint")}</p>
        <h2 id="voice-question" className="voice-question">
          {question}
        </h2>
        {choices.length > 0 ? (
          <ul className="voice-choice-list">
            {choices.map((choice) => (
              <li key={choice}>{choice}</li>
            ))}
          </ul>
        ) : null}

        <p className="voice-status" role="status" aria-live="assertive" aria-atomic="true">
          {status}
        </p>

        <div className="voice-actions">
          <button type="button" className="voice-action" onClick={handleListen}>
            <Headphones size={34} strokeWidth={1.5} aria-hidden="true" />
            <span>{t("voice.listen")}</span>
          </button>
          <button
            type="button"
            className={`voice-action voice-action-primary${listening ? " voice-action-listening" : ""}`}
            aria-pressed={listening}
            onClick={handleSpeakToggle}
          >
            {listening ? (
              <Square size={34} strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <Mic size={34} strokeWidth={1.5} aria-hidden="true" />
            )}
            <span>{listening ? t("voice.stop") : t("voice.speak")}</span>
          </button>
          <button type="button" className="voice-action" onClick={handleNext}>
            <ArrowRight size={34} strokeWidth={1.5} aria-hidden="true" />
            <span>{t("voice.next")}</span>
          </button>
          <button type="button" className="voice-action" onClick={handleSkip}>
            <SkipForward size={34} strokeWidth={1.5} aria-hidden="true" />
            <span>{t("voice.skip")}</span>
          </button>
          <button type="button" className="voice-action" onClick={handleResults}>
            <ListChecks size={34} strokeWidth={1.5} aria-hidden="true" />
            <span>{t("voice.results")}</span>
          </button>
          <button
            type="button"
            className="voice-action"
            onClick={handleBack}
            disabled={history.length === 0}
          >
            <ArrowLeft size={34} strokeWidth={1.5} aria-hidden="true" />
            <span>{t("voice.back")}</span>
          </button>
        </div>

        <div className="voice-secondary-actions">
          <button type="button" className="btn btn-ghost" onClick={handleChecklist}>
            <ClipboardList size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
            <span>{t("topbar.checklistLink")}</span>
          </button>
        </div>
      </section>
    </div>
  );
}

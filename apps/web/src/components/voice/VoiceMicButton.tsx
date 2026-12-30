import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Mic, Square } from "lucide-react";
import type { ProfileField, ProfileValue } from "../../lib/profileFields";
import {
  matchSpokenAnswer,
  parseVoiceCommand,
  startListening,
  type ListeningHandle,
  type VoiceCommand,
} from "../../services/voice";
import { voiceErrorKey } from "./voiceErrorKey";

type CommandFeedback = string | null;

interface VoiceMicButtonProps {
  readonly field: ProfileField | null;
  readonly language: string;
  readonly onAnswer: (value: ProfileValue) => void;
  readonly onCommand: (command: VoiceCommand) => CommandFeedback;
}

/**
 * Floating microphone for the regular intake page. Speech is matched to the
 * current question, or interpreted as a navigation command. A live region
 * announces listening state, heard transcripts, and errors.
 */
export function VoiceMicButton({
  field,
  language,
  onAnswer,
  onCommand,
}: VoiceMicButtonProps) {
  const { t } = useTranslation();
  const [listening, setListening] = useState(false);
  const [status, setStatus] = useState("");
  const handleRef = useRef<ListeningHandle | null>(null);

  useEffect(() => {
    return () => {
      handleRef.current?.stop();
      handleRef.current = null;
    };
  }, []);

  function processTranscript(transcript: string) {
    setStatus(t("voice.heard", { text: transcript }));
    const command = parseVoiceCommand(transcript);
    if (command) {
      const feedback = onCommand(command);
      if (feedback) {
        setStatus(t(feedback));
      } else {
        setStatus(t("voice.commandDone", { command: t(`voice.commandLabels.${command}`) }));
      }
      return;
    }
    if (!field) return;
    const value = matchSpokenAnswer(field, transcript, language);
    if (value === null) {
      setStatus(t("voice.unrecognized"));
      return;
    }
    onAnswer(value);
  }

  function startListeningNow() {
    setStatus(t("voice.listening"));
    setListening(true);
    const handle = startListening(
      language,
      (transcript) => {
        handleRef.current = null;
        setListening(false);
        processTranscript(transcript);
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

  function stopListeningNow() {
    handleRef.current?.stop();
    handleRef.current = null;
    setListening(false);
    setStatus("");
  }

  const label = listening ? t("voice.stopListening") : t("voice.micLabel");

  return (
    <div className="voice-mic-wrap no-print">
      <p className="voice-mic-status" role="status" aria-live="assertive" aria-atomic="true">
        {status}
      </p>
      <button
        type="button"
        className={`voice-mic${listening ? " voice-mic-listening" : ""}`}
        aria-label={label}
        aria-pressed={listening}
        onClick={() => {
          if (listening) stopListeningNow();
          else startListeningNow();
        }}
      >
        {listening ? (
          <Square size={24} strokeWidth={1.5} aria-hidden="true" />
        ) : (
          <Mic size={26} strokeWidth={1.5} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

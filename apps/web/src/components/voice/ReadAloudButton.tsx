import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Square, Volume2 } from "lucide-react";
import { getReadableText } from "../../services/readable";
import {
  isSpeaking,
  speak,
  stopSpeaking,
  subscribeSpeaking,
} from "../../services/voice";
import { useApp } from "../../state/AppContext";

interface ReadAloudButtonProps {
  readonly onNotice: (message: string | null) => void;
}

/** Persistent top-bar control that reads the active page aloud or stops speech. */
export function ReadAloudButton({ onNotice }: ReadAloudButtonProps) {
  const { t } = useTranslation();
  const app = useApp();
  const [speaking, setSpeaking] = useState<boolean>(() => isSpeaking());

  useEffect(() => subscribeSpeaking(setSpeaking), []);

  async function handleToggle() {
    onNotice(null);
    if (isSpeaking()) {
      stopSpeaking();
      return;
    }
    const text = getReadableText();
    if (text === "") {
      onNotice(t("voice.readEmpty"));
      return;
    }
    const outcome = await speak(text, app.language);
    if (outcome === "unsupported") {
      onNotice(t("voice.readUnsupported"));
    } else if (outcome === "failed") {
      onNotice(t("voice.voiceError"));
    }
  }

  const label = speaking ? t("voice.stopReading") : t("voice.readAloud");
  return (
    <button
      type="button"
      className="btn btn-compact read-aloud-btn"
      aria-label={label}
      aria-pressed={speaking}
      onClick={() => void handleToggle()}
    >
      {speaking ? (
        <Square size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
      ) : (
        <Volume2 size={18} strokeWidth={1.5} aria-hidden="true" className="decorative" />
      )}
      <span>{label}</span>
    </button>
  );
}

import type { VoiceErrorCode } from "../../services/voice";

/** i18n key for a speech-recognition failure code. */
export function voiceErrorKey(code: VoiceErrorCode): string {
  switch (code) {
    case "unsupported":
      return "voice.unsupportedAsr";
    case "offline":
      return "voice.offlineAsr";
    case "not-allowed":
      return "voice.micDenied";
    case "no-speech":
      return "voice.noSpeech";
    case "aborted":
      return "voice.voiceError";
    case "network":
    case "unknown":
      return "voice.voiceError";
  }
}

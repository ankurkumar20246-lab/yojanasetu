import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../i18n/locales/en.json";
import { API_BASE_URL } from "../services/api";
import {
  isSpeaking,
  matchSpokenAnswer,
  parseVoiceCommand,
  setVoiceBackendMode,
  speak,
  speechCodeFor,
  spokenQuestion,
  startListening,
  stopSpeaking,
  transcribeAudioWithBackend,
  type VoiceErrorCode,
} from "../services/voice";
import { i18n, setI18nLanguage } from "../i18n";
import { db } from "../storage/db";
import { renderApp } from "../test/utils";

interface FakeUtterance {
  text: string;
  lang: string;
  voice: { lang: string; name: string } | null;
  onend: (() => void) | null;
  onerror: (() => void) | null;
}

class MockUtterance implements FakeUtterance {
  text: string;
  lang = "";
  voice: { lang: string; name: string } | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;

  constructor(text: string) {
    this.text = text;
  }
}

interface SpeechSynthesisOptions {
  readonly manual?: boolean;
  readonly voices?: ReadonlyArray<{ readonly lang: string; readonly name: string }>;
}

function installSpeechSynthesis(options: SpeechSynthesisOptions = {}) {
  const utterances: FakeUtterance[] = [];
  const voices = [...(options.voices ?? [{ lang: "en-IN", name: "English India" }])];
  const cancel = vi.fn();
  const speakMock = vi.fn((utterance: FakeUtterance) => {
    utterances.push(utterance);
  });
  const synth: Record<string, unknown> = {
    cancel,
    speak: speakMock,
    getVoices: () => voices,
  };
  if (options.manual) synth.speaking = true;
  vi.stubGlobal("speechSynthesis", synth);
  vi.stubGlobal("SpeechSynthesisUtterance", MockUtterance);
  return {
    cancel,
    speakMock,
    utterances,
    finishLast() {
      const last = utterances[utterances.length - 1];
      last?.onend?.();
    },
  };
}

interface RecognitionResultEvent {
  readonly results: ArrayLike<ArrayLike<{ readonly transcript?: string }>>;
}

interface RecognitionErrorEvent {
  readonly error?: string;
}

class MockRecognition {
  lang = "";
  interimResults = false;
  continuous = false;
  maxAlternatives = 1;
  onresult: ((event: RecognitionResultEvent) => void) | null = null;
  onerror: ((event: RecognitionErrorEvent) => void) | null = null;
  onend: (() => void) | null = null;
  start = vi.fn();
  stop = vi.fn();
  abort = vi.fn();

  emit(transcript: string): void {
    this.onresult?.({ results: [[{ transcript }]] });
  }

  fail(error: string): void {
    this.onerror?.({ error });
  }
}

function installSpeechRecognition() {
  const instances: MockRecognition[] = [];
  class Ctor extends MockRecognition {
    constructor() {
      super();
      instances.push(this);
    }
  }
  vi.stubGlobal("SpeechRecognition", Ctor);
  vi.stubGlobal("webkitSpeechRecognition", undefined);
  return {
    instances,
    latest(): MockRecognition {
      const found = instances[instances.length - 1];
      if (!found) throw new Error("SpeechRecognition was not started");
      return found;
    },
  };
}

function uninstallSpeechRecognition(): void {
  vi.stubGlobal("SpeechRecognition", undefined);
  vi.stubGlobal("webkitSpeechRecognition", undefined);
}

function setNavigatorOnline(value: boolean): void {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(value);
}

afterEach(() => {
  setVoiceBackendMode("browser");
  vi.restoreAllMocks();
});

describe("Voice commands and spoken answers", () => {
  it("maps language codes for speech synthesis and recognition", () => {
    expect(speechCodeFor("hi")).toBe("hi-IN");
    expect(speechCodeFor("ta")).toBe("ta-IN");
    expect(speechCodeFor("en")).toBe("en-IN");
    expect(speechCodeFor("xx")).toBe("en-IN");
  });

  it("parses English and Hindi navigation commands and ignores ordinary answers", () => {
    expect(parseVoiceCommand("Next question")).toBe("next");
    expect(parseVoiceCommand("please go back")).toBe("back");
    expect(parseVoiceCommand("skip this")).toBe("skip");
    expect(parseVoiceCommand("show my results")).toBe("results");
    expect(parseVoiceCommand("my documents")).toBe("checklist");
    expect(parseVoiceCommand("Read aloud")).toBe("read");
    expect(parseVoiceCommand("stop reading")).toBe("stop");
    expect(parseVoiceCommand("अगला सवाल")).toBe("next");
    expect(parseVoiceCommand("कृपया पीछे जाएं")).toBe("back");
    expect(parseVoiceCommand("मेरे दस्तावेज़")).toBe("checklist");
    expect(parseVoiceCommand("परिणाम दिखाओ")).toBe("results");
    expect(parseVoiceCommand("रुको")).toBe("stop");
    expect(parseVoiceCommand("Uttar Pradesh")).toBeNull();
    expect(parseVoiceCommand("")).toBeNull();
  });

  it("matches spoken answers across booleans, states, options, and numbers", () => {
    expect(matchSpokenAnswer("has_bank_account", "ji haan", "hi")).toBe(true);
    expect(matchSpokenAnswer("has_bank_account", "नहीं", "hi")).toBe(false);
    expect(matchSpokenAnswer("is_dbt_enabled", "yes")).toBe(true);
    expect(matchSpokenAnswer("state", "उत्तर प्रदेश", "hi")).toBe("UP");
    expect(matchSpokenAnswer("state", "Bihar")).toBe("BR");
    expect(matchSpokenAnswer("occupation", "kisan")).toBe("farmer");
    expect(matchSpokenAnswer("occupation", "किसान", "hi")).toBe("farmer");
    expect(matchSpokenAnswer("gender", "महिला", "hi")).toBe("female");
    expect(matchSpokenAnswer("age", "४२", "hi")).toBe(42);
    expect(matchSpokenAnswer("land_holding_hectares", "1.5")).toBe(1.5);
    expect(matchSpokenAnswer("district", "जिला लखनऊ", "hi")).toBe("लखनऊ");
    expect(matchSpokenAnswer("state", "something unclear")).toBeNull();
    expect(matchSpokenAnswer("age", "not a number")).toBeNull();
  });

  it("builds localized spoken prompts with answer choices", async () => {
    await setI18nLanguage("en");
    const prompt = spokenQuestion(i18n.t, "has_bank_account");
    expect(prompt).toContain(en.fields.has_bank_account.question);
    expect(prompt).toContain(en.common.yes);
    expect(prompt).toContain(en.common.no);
    expect(spokenQuestion(i18n.t, "age")).toBe(en.fields.age.question);
  });
});

describe("Browser text-to-speech and adapter fallback", () => {
  it("speaks with a matching Indian-language voice and cancels previous speech", async () => {
    const speech = installSpeechSynthesis({
      voices: [
        { lang: "en-IN", name: "English India" },
        { lang: "hi-IN", name: "Hindi India" },
        { lang: "ta-IN", name: "Tamil India" },
      ],
    });

    expect(await speak("नमस्ते", "hi")).toBe("spoken");
    expect(speech.speakMock).toHaveBeenCalledTimes(1);
    const hindi = speech.utterances[0];
    expect(hindi?.text).toBe("नमस्ते");
    expect(hindi?.lang).toBe("hi-IN");
    expect(hindi?.voice?.lang).toBe("hi-IN");

    expect(await speak("வணக்கம்", "ta")).toBe("spoken");
    const tamil = speech.utterances[1];
    expect(tamil?.lang).toBe("ta-IN");
    expect(tamil?.voice?.lang).toBe("ta-IN");
    expect(speech.cancel).toHaveBeenCalled();
  });

  it("reports unsupported browsers without throwing", async () => {
    vi.stubGlobal("speechSynthesis", undefined);
    vi.stubGlobal("SpeechSynthesisUtterance", undefined);
    expect(await speak("Hello", "en")).toBe("unsupported");
    expect(() => stopSpeaking()).not.toThrow();
  });

  it("tracks speaking state and stops current speech", async () => {
    const speech = installSpeechSynthesis({ manual: true });
    const pending = speak("A long page", "en");
    expect(isSpeaking()).toBe(true);
    stopSpeaking();
    expect(isSpeaking()).toBe(false);
    expect(speech.cancel).toHaveBeenCalled();

    const next = speak("Again", "en");
    expect(speech.utterances).toHaveLength(2);
    act(() => {
      speech.finishLast();
    });
    await expect(next).resolves.toBe("spoken");
    await expect(Promise.race([pending, Promise.resolve("pending")])).resolves.toBe("pending");
  });

  it("falls back to browser speech when the BHASHINI adapter is unreachable", async () => {
    setVoiceBackendMode("bhashini");
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);
    const speech = installSpeechSynthesis();

    const outcome = await speak("नमस्ते", "hi");
    expect(outcome).toBe("spoken");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`${API_BASE_URL}/api/v1/voice/tts`);
    const requestBody: unknown = JSON.parse(String(fetchMock.mock.calls[0]?.[1]?.body ?? "{}"));
    expect(requestBody).toMatchObject({ text: "नमस्ते", target_lang: "hi" });
    expect(speech.utterances[0]?.lang).toBe("hi-IN");
  });

  it("returns null from the ASR backend hook outside BHASHINI mode and on failure", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);
    expect(await transcribeAudioWithBackend("AAAA", "hi")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    setVoiceBackendMode("bhashini");
    expect(await transcribeAudioWithBackend("AAAA", "hi")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`${API_BASE_URL}/api/v1/voice/asr`);
  });

  it("reads the active page aloud from the persistent top-bar control", async () => {
    const user = userEvent.setup();
    const speech = installSpeechSynthesis({ manual: true });
    await renderApp({ route: "/" });
    const banner = screen.getByRole("banner");
    const readButton = within(banner).getByRole("button", { name: en.voice.readAloud });
    expect(readButton).toHaveAttribute("aria-pressed", "false");

    await user.click(readButton);
    await waitFor(() => {
      expect(speech.speakMock).toHaveBeenCalledTimes(1);
    });
    const utterance = speech.utterances[0];
    expect(utterance?.text).toContain(en.onboarding.title);
    expect(utterance?.lang).toBe("en-IN");
    expect(utterance?.voice?.lang).toBe("en-IN");

    const stopButton = await within(banner).findByRole("button", {
      name: en.voice.stopReading,
    });
    expect(stopButton).toHaveAttribute("aria-pressed", "true");
    await user.click(stopButton);
    await waitFor(() => {
      expect(within(banner).getByRole("button", { name: en.voice.readAloud })).toHaveAttribute(
        "aria-pressed",
        "false",
      );
    });
    expect(speech.speakMock).toHaveBeenCalledTimes(1);
    expect(speech.cancel.mock.calls.length).toBeGreaterThanOrEqual(2);
  });

  it("shows an unsupported notice when read aloud cannot run", async () => {
    const user = userEvent.setup();
    vi.stubGlobal("speechSynthesis", undefined);
    vi.stubGlobal("SpeechSynthesisUtterance", undefined);
    await renderApp({ route: "/" });
    await user.click(screen.getByRole("button", { name: en.voice.readAloud }));
    expect(await screen.findByText(en.voice.readUnsupported)).toBeInTheDocument();
  });
});

describe("Speech recognition", () => {
  it("starts one-shot recognition in the requested language and returns a transcript", () => {
    const recognition = installSpeechRecognition();
    const onResult = vi.fn();
    const onError = vi.fn<(code: VoiceErrorCode) => void>();
    const handle = startListening("hi", onResult, onError);
    const instance = recognition.latest();
    expect(instance.lang).toBe("hi-IN");
    expect(instance.interimResults).toBe(false);
    expect(instance.continuous).toBe(false);
    expect(instance.maxAlternatives).toBe(1);
    expect(instance.start).toHaveBeenCalledTimes(1);

    instance.emit("उत्तर प्रदेश");
    expect(onResult).toHaveBeenCalledWith("उत्तर प्रदेश");
    expect(onError).not.toHaveBeenCalled();

    handle.stop();
    expect(instance.abort).toHaveBeenCalledTimes(1);
  });

  it("maps microphone permission errors and offline state to typed error codes", () => {
    const recognition = installSpeechRecognition();
    const onError = vi.fn<(code: VoiceErrorCode) => void>();
    startListening("en", vi.fn(), onError);
    recognition.latest().fail("not-allowed");
    expect(onError).toHaveBeenLastCalledWith("not-allowed");

    setNavigatorOnline(false);
    const offlineError = vi.fn<(code: VoiceErrorCode) => void>();
    startListening("en", vi.fn(), offlineError);
    expect(offlineError).toHaveBeenCalledWith("offline");
    expect(recognition.instances).toHaveLength(1);
  });

  it("reports unsupported when SpeechRecognition is absent", () => {
    uninstallSpeechRecognition();
    const onError = vi.fn<(code: VoiceErrorCode) => void>();
    startListening("en", vi.fn(), onError);
    expect(onError).toHaveBeenCalledWith("unsupported");
  });

  it("fills an intake answer from speech and executes a spoken command", async () => {
    const user = userEvent.setup();
    setNavigatorOnline(true);
    const recognition = installSpeechRecognition();
    const speech = installSpeechSynthesis({ manual: true });
    await renderApp({ route: "/intake" });

    expect(
      await screen.findByRole("heading", { level: 2, name: en.fields.state.question }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.voice.micLabel }));

    expect(await screen.findByText(en.voice.listening)).toBeInTheDocument();
    const status = document.querySelector(".voice-mic-status");
    expect(status).toHaveAttribute("role", "status");
    expect(status).toHaveAttribute("aria-live", "assertive");
    expect(recognition.latest().lang).toBe("en-IN");
    expect(screen.getByRole("button", { name: en.voice.stopListening })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    act(() => {
      recognition.latest().emit("Uttar Pradesh");
    });
    expect(
      await screen.findByRole("heading", { level: 2, name: en.fields.age.question }),
    ).toBeInTheDocument();
    expect(status).toHaveTextContent("Heard: Uttar Pradesh");

    await user.click(screen.getByRole("button", { name: en.voice.micLabel }));
    act(() => {
      recognition.latest().emit("skip");
    });
    expect(
      await screen.findByRole("heading", { level: 2, name: en.fields.gender.question }),
    ).toBeInTheDocument();
    expect(status).toHaveTextContent("Done: Skip");
    expect(speech.utterances.length).toBe(0);
  });

  it("announces unsupported voice input on the intake microphone", async () => {
    const user = userEvent.setup();
    uninstallSpeechRecognition();
    await renderApp({ route: "/intake" });
    await user.click(screen.getByRole("button", { name: en.voice.micLabel }));
    expect(await screen.findByText(en.voice.unsupportedAsr)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.voice.micLabel })).toHaveAttribute(
      "aria-pressed",
      "false",
    );
  });

  it("guides the voice flow, auto-reads choices, repeats the answer, then advances", async () => {
    const user = userEvent.setup();
    setNavigatorOnline(true);
    const recognition = installSpeechRecognition();
    const speech = installSpeechSynthesis({ manual: true });
    await renderApp({ route: "/voice" });

    expect(
      await screen.findByRole("heading", { level: 1, name: en.voice.pageTitle }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: en.fields.state.question }),
    ).toBeInTheDocument();
    await waitFor(() => {
      expect(speech.speakMock).toHaveBeenCalledTimes(1);
    });
    const autoRead = speech.utterances[0];
    expect(autoRead?.text).toContain(en.fields.state.question);
    expect(autoRead?.text).toContain("Choices:");
    expect(autoRead?.lang).toBe("en-IN");

    await user.click(screen.getByRole("button", { name: en.voice.speak }));
    const instance = recognition.latest();
    expect(instance.lang).toBe("en-IN");
    act(() => {
      instance.emit("Bihar");
    });

    await waitFor(() => {
      expect(document.querySelector(".voice-status")).toHaveTextContent(
        en.voice.confirmAnswer.replace("{{answer}}", "Bihar"),
      );
    });
    // The next question waits until the confirmation has been read out.
    expect(
      screen.getByRole("heading", { level: 2, name: en.fields.state.question }),
    ).toBeInTheDocument();
    const confirmation = speech.utterances[speech.utterances.length - 1];
    expect(confirmation?.text).toBe(en.voice.confirmAnswer.replace("{{answer}}", "Bihar"));

    act(() => {
      speech.finishLast();
    });
    expect(
      await screen.findByRole("heading", { level: 2, name: en.fields.age.question }),
    ).toBeInTheDocument();

    await waitFor(async () => {
      const profile = await db.encryptedState.get("profile");
      expect(profile).toBeDefined();
    });

    await user.click(screen.getByRole("button", { name: en.voice.skip }));
    expect(
      await screen.findByRole("heading", { level: 2, name: en.fields.gender.question }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.voice.results }));
    await waitFor(() => {
      expect(document.querySelector(".voice-status")).toHaveTextContent(
        en.voice.needMoreAnswers,
      );
    });
    expect(
      screen.getByRole("heading", { level: 2, name: en.fields.gender.question }),
    ).toBeInTheDocument();
    expect(screen.getByTestId("location")).toHaveTextContent("/voice");
  });
});

describe("Voice flow reachability", () => {
  it("links onboarding to the guided voice flow and the top bar to the checklist", async () => {
    await renderApp({ route: "/" });
    const startByVoice = screen.getByRole("link", { name: en.onboarding.startByVoice });
    expect(startByVoice).toHaveAttribute("href", "/voice");
    const checklist = screen.getByRole("link", { name: en.topbar.checklistLink });
    expect(checklist).toHaveAttribute("href", "/checklist");
  });
});

/**
 * Browser-first voice service.
 *
 * - TTS uses window.speechSynthesis with a matching Indian-language voice.
 * - ASR uses SpeechRecognition / webkitSpeechRecognition when available.
 * - An optional BHASHINI backend mode calls POST /api/v1/voice/tts and falls
 *   back to the browser voice on any error or degraded response. The ASR
 *   backend hook is exported for audio-capture callers.
 * - Everything degrades gracefully with a typed error code instead of throwing.
 */

import type { TFunction } from "i18next";
import { getLanguage } from "../lib/languages";
import {
  ENUM_OPTIONS,
  INPUT_KIND,
  STATE_OPTIONS,
  coerceFieldValue,
  type ProfileField,
  type ProfileValue,
} from "../lib/profileFields";
import { recognizeSpeech, synthesizeSpeech } from "./api";
import {
  EN_OPTION_LABELS,
  EN_STATE_LABELS,
  HINDI_OPTION_LABELS,
  HINDI_STATE_LABELS,
  NO_WORDS,
  SPOKEN_SYNONYMS,
  YES_WORDS,
} from "./voiceLexicon";

export type VoiceBackendMode = "browser" | "bhashini";
export type SpeakOutcome = "spoken" | "backend" | "unsupported" | "failed";
export type VoiceErrorCode =
  | "unsupported"
  | "offline"
  | "not-allowed"
  | "no-speech"
  | "aborted"
  | "network"
  | "unknown";

function resolveVoiceBackend(): VoiceBackendMode {
  const configured: unknown = import.meta.env.VITE_VOICE_BACKEND;
  return typeof configured === "string" && configured.toLowerCase() === "bhashini"
    ? "bhashini"
    : "browser";
}

let backendMode: VoiceBackendMode = resolveVoiceBackend();
let activeAudio: HTMLAudioElement | null = null;

export function getVoiceBackendMode(): VoiceBackendMode {
  return backendMode;
}

export function setVoiceBackendMode(mode: VoiceBackendMode): void {
  backendMode = mode;
}

export function speechCodeFor(lang: string): string {
  const code = getLanguage(lang)?.web_speech_code;
  if (code) return code;
  if (lang === "hi") return "hi-IN";
  if (lang === "ta") return "ta-IN";
  return "en-IN";
}

/* ------------------------------ speaking state ------------------------------ */

type SpeakingListener = (speaking: boolean) => void;

const speakingListeners = new Set<SpeakingListener>();
let speakingActive = false;

function setSpeaking(active: boolean): void {
  if (speakingActive === active) return;
  speakingActive = active;
  for (const listener of speakingListeners) listener(active);
}

export function isSpeaking(): boolean {
  return speakingActive;
}

export function subscribeSpeaking(listener: SpeakingListener): () => void {
  speakingListeners.add(listener);
  listener(speakingActive);
  return () => {
    speakingListeners.delete(listener);
  };
}

/* ----------------------------------- TTS ----------------------------------- */

function getSpeechSynthesis(): SpeechSynthesis | null {
  if (typeof window === "undefined") return null;
  const synthesis: unknown = Reflect.get(window, "speechSynthesis");
  if (typeof synthesis !== "object" || synthesis === null) return null;
  if (!("speak" in synthesis) || typeof synthesis.speak !== "function") return null;
  if (!("cancel" in synthesis) || typeof synthesis.cancel !== "function") return null;
  return synthesis as SpeechSynthesis;
}

function getUtteranceCtor(): typeof SpeechSynthesisUtterance | null {
  const ctor: unknown = Reflect.get(globalThis, "SpeechSynthesisUtterance");
  if (typeof ctor === "function") return ctor as typeof SpeechSynthesisUtterance;
  if (typeof window !== "undefined") {
    const windowCtor: unknown = Reflect.get(window, "SpeechSynthesisUtterance");
    if (typeof windowCtor === "function") return windowCtor as typeof SpeechSynthesisUtterance;
  }
  return null;
}

function pickVoice(synthesis: SpeechSynthesis, langCode: string): SpeechSynthesisVoice | null {
  let voices: readonly SpeechSynthesisVoice[] = [];
  try {
    voices = typeof synthesis.getVoices === "function" ? synthesis.getVoices() : [];
  } catch {
    voices = [];
  }
  const exact = voices.find((voice) => voice.lang === langCode);
  if (exact) return exact;
  const language = langCode.split("-")[0] ?? langCode;
  const prefix = voices.find((voice) => voice.lang.replace("_", "-").startsWith(language));
  return prefix ?? null;
}

function speakWithBrowser(text: string, lang: string): Promise<SpeakOutcome> {
  const synthesis = getSpeechSynthesis();
  const Utterance = getUtteranceCtor();
  if (!synthesis || !Utterance) return Promise.resolve("unsupported");

  return new Promise<SpeakOutcome>((resolve) => {
    let settled = false;
    const finish = (outcome: SpeakOutcome) => {
      if (settled) return;
      settled = true;
      setSpeaking(false);
      resolve(outcome);
    };
    try {
      synthesis.cancel();
      const utterance = new Utterance(text);
      const code = speechCodeFor(lang);
      utterance.lang = code;
      const voice = pickVoice(synthesis, code);
      if (voice) utterance.voice = voice;
      utterance.onend = () => finish("spoken");
      utterance.onerror = () => finish("failed");
      setSpeaking(true);
      // Real SpeechSynthesis objects expose a `speaking` state and fire onend.
      // Lightweight test doubles without that state resolve right after speak().
      const hasSpeakingState = "speaking" in synthesis;
      synthesis.speak(utterance);
      if (!hasSpeakingState) finish("spoken");
    } catch {
      finish("failed");
    }
  });
}

async function speakWithBackend(text: string, lang: string): Promise<SpeakOutcome | null> {
  try {
    const response = await synthesizeSpeech({ text: text.slice(0, 5000), target_lang: lang });
    if (response.degraded || response.audio_base64.trim() === "") return null;
    if (typeof Audio === "undefined") return null;
    const mime = response.audio_mime_type.trim() === "" ? "audio/mpeg" : response.audio_mime_type;
    const audio = new Audio(`data:${mime};base64,${response.audio_base64}`);
    activeAudio = audio;
    setSpeaking(true);
    return await new Promise<SpeakOutcome>((resolve) => {
      let settled = false;
      const finish = (outcome: SpeakOutcome) => {
        if (settled) return;
        settled = true;
        if (activeAudio === audio) activeAudio = null;
        setSpeaking(false);
        resolve(outcome);
      };
      audio.onended = () => finish("backend");
      audio.onerror = () => finish("failed");
      void audio.play().catch(() => finish("failed"));
    });
  } catch {
    return null;
  }
}

/** Speak text aloud. BHASHINI mode falls back to browser speech on any failure. */
export async function speak(text: string, lang = "en"): Promise<SpeakOutcome> {
  const trimmed = text.trim();
  if (trimmed === "") return "failed";
  if (backendMode === "bhashini") {
    const backendOutcome = await speakWithBackend(trimmed, lang);
    if (backendOutcome !== null) return backendOutcome;
  }
  return speakWithBrowser(trimmed, lang);
}

export function stopSpeaking(): void {
  const synthesis = getSpeechSynthesis();
  if (synthesis) {
    try {
      synthesis.cancel();
    } catch {
      // Ignore synthesis errors while stopping.
    }
  }
  if (activeAudio) {
    try {
      activeAudio.pause();
    } catch {
      // Ignore audio errors while stopping.
    }
    activeAudio = null;
  }
  setSpeaking(false);
}

/* ----------------------------------- ASR ----------------------------------- */

interface RecognitionAlternative {
  readonly transcript?: string;
}

interface RecognitionResult {
  readonly length: number;
  readonly [index: number]: RecognitionAlternative | undefined;
}

interface RecognitionEvent {
  readonly results: ArrayLike<RecognitionResult>;
}

interface RecognitionErrorEvent {
  readonly error?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  maxAlternatives: number;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: ((event: RecognitionErrorEvent) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

interface SpeechRecognitionCtor {
  new (): SpeechRecognitionLike;
}

export interface ListeningHandle {
  stop(): void;
}

function isRecognitionCtor(value: unknown): value is SpeechRecognitionCtor {
  return typeof value === "function";
}

function getRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const standard: unknown = Reflect.get(window, "SpeechRecognition");
  if (isRecognitionCtor(standard)) return standard;
  const prefixed: unknown = Reflect.get(window, "webkitSpeechRecognition");
  if (isRecognitionCtor(prefixed)) return prefixed;
  return null;
}

export function isSpeechRecognitionSupported(): boolean {
  return getRecognitionCtor() !== null;
}

export function isTextToSpeechSupported(): boolean {
  return getSpeechSynthesis() !== null && getUtteranceCtor() !== null;
}

function mapRecognitionError(code: string | undefined): VoiceErrorCode {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "not-allowed";
    case "no-speech":
      return "no-speech";
    case "aborted":
      return "aborted";
    case "network":
      return "network";
    case "audio-capture":
    case "language-not-supported":
      return "unsupported";
    default:
      return "unknown";
  }
}

/**
 * Start one-shot speech recognition. `onError` receives a typed code; callers
 * should ignore "aborted" because it is produced by `handle.stop()`.
 */
export function startListening(
  lang: string,
  onResult: (transcript: string) => void,
  onError: (code: VoiceErrorCode) => void,
  onEnd?: () => void,
): ListeningHandle {
  const inert: ListeningHandle = { stop: () => undefined };
  if (typeof navigator !== "undefined" && navigator.onLine === false) {
    onError("offline");
    return inert;
  }
  const Ctor = getRecognitionCtor();
  if (!Ctor) {
    onError("unsupported");
    return inert;
  }
  let recognition: SpeechRecognitionLike;
  try {
    recognition = new Ctor();
  } catch {
    onError("unsupported");
    return inert;
  }

  let finished = false;
  const fail = (code: VoiceErrorCode) => {
    if (finished) return;
    finished = true;
    onError(code);
  };

  recognition.lang = speechCodeFor(lang);
  recognition.interimResults = false;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (event) => {
    if (finished) return;
    let transcript = "";
    for (let index = 0; index < event.results.length; index += 1) {
      const result = event.results[index];
      if (!result) continue;
      const alternative = result[0];
      if (alternative && typeof alternative.transcript === "string") {
        transcript += alternative.transcript;
      }
    }
    const trimmed = transcript.trim();
    if (trimmed === "") {
      fail("no-speech");
      return;
    }
    finished = true;
    onResult(trimmed);
  };
  recognition.onerror = (event) => {
    fail(mapRecognitionError(event.error));
  };
  recognition.onend = () => {
    if (onEnd) onEnd();
  };
  try {
    recognition.start();
  } catch {
    fail("unsupported");
    return inert;
  }
  return {
    stop: () => {
      finished = true;
      try {
        recognition.abort();
      } catch {
        // Recognition may already have ended.
      }
    },
  };
}

/** ASR adapter hook for BHASHINI mode: POST /api/v1/voice/asr with base64 audio. */
export async function transcribeAudioWithBackend(
  audioBase64: string,
  lang: string,
): Promise<string | null> {
  if (backendMode !== "bhashini") return null;
  try {
    const response = await recognizeSpeech({ audio_base64: audioBase64, source_lang: lang });
    if (response.degraded || response.text.trim() === "") return null;
    return response.text.trim();
  } catch {
    return null;
  }
}

/* --------------------------- navigation commands --------------------------- */

export type VoiceCommand = "next" | "back" | "skip" | "results" | "checklist" | "read" | "stop";

const COMMAND_ORDER: readonly VoiceCommand[] = [
  "stop",
  "read",
  "next",
  "back",
  "skip",
  "results",
  "checklist",
];

const COMMAND_PHRASES: Readonly<Record<VoiceCommand, readonly string[]>> = {
  stop: ["stop", "stop reading", "be quiet", "रुको", "रोको", "बंद करो", "चुप"],
  read: ["read", "read aloud", "read it", "read question", "पढ़ें", "पढ़ो", "सुनाओ", "सुनाएं"],
  next: ["next", "next question", "go next", "आगे", "अगला", "अगले", "आगे बढ़ें", "आगे बढ़ो"],
  back: ["back", "go back", "previous", "पीछे", "वापस", "पिछला"],
  skip: ["skip", "skip this", "skip question", "don't know", "dont know", "छोड़ें", "छोड़ो", "छोड़", "मुझे नहीं पता"],
  results: ["results", "show results", "my results", "परिणाम", "नतीजे", "नतीजा", "परिणाम दिखाओ"],
  checklist: ["checklist", "documents", "my documents", "दस्तावेज", "दस्तावेज़", "दस्तावेज सूची", "कागज", "कागज़"],
};

export function normalizeSpeech(transcript: string): string {
  return transcript
    .toLowerCase()
    .replace(/[.,!?;:'"()।]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function containsPhrase(normalized: string, phrase: string): boolean {
  if (phrase === "") return false;
  if (normalized === phrase) return true;
  if (/^[\x20-\x7E]+$/.test(phrase)) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|\\s)${escaped}(\\s|$)`).test(normalized);
  }
  return normalized.includes(phrase);
}

export function parseVoiceCommand(transcript: string): VoiceCommand | null {
  const normalized = normalizeSpeech(transcript);
  if (normalized === "") return null;
  for (const command of COMMAND_ORDER) {
    for (const phrase of COMMAND_PHRASES[command]) {
      if (containsPhrase(normalized, phrase)) return command;
    }
  }
  return null;
}

/* ---------------------------- spoken answer parsing ---------------------------- */

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

function normalizeDigits(text: string): string {
  let result = "";
  for (const char of text) {
    const index = DEVANAGARI_DIGITS.indexOf(char);
    result += index >= 0 ? String(index) : char;
  }
  return result;
}

function matchBoolean(normalized: string): boolean | null {
  if (YES_WORDS.some((word) => containsPhrase(normalized, word))) return true;
  if (NO_WORDS.some((word) => containsPhrase(normalized, word))) return false;
  return null;
}

function optionKeys(option: string): string[] {
  const keys: string[] = [option];
  const english = EN_OPTION_LABELS[option];
  if (english) keys.push(english);
  const hindi = HINDI_OPTION_LABELS[option];
  if (hindi) keys.push(hindi);
  const synonyms = SPOKEN_SYNONYMS[option];
  if (synonyms) keys.push(...synonyms);
  return keys;
}

function matchOption(options: readonly string[], normalized: string, lang: string): string | null {
  let best: { option: string; score: number } | null = null;
  for (const option of options) {
    let score = 0;
    for (const key of optionKeys(option)) {
      const keyNormalized = normalizeSpeech(key);
      if (keyNormalized === "") continue;
      if (normalized === keyNormalized) {
        score = Math.max(score, 3);
      } else if (containsPhrase(normalized, keyNormalized)) {
        score = Math.max(score, 2);
      } else if (
        lang === "hi" &&
        keyNormalized.length >= 3 &&
        normalized.length >= 3 &&
        keyNormalized.includes(normalized)
      ) {
        score = Math.max(score, 1);
      }
    }
    if (score > 0 && (best === null || score > best.score)) {
      best = { option, score };
    }
  }
  return best ? best.option : null;
}

function matchState(normalized: string): string | null {
  let best: { code: string; score: number } | null = null;
  for (const code of STATE_OPTIONS) {
    const keys: string[] = [code];
    const english = EN_STATE_LABELS[code];
    if (english) keys.push(english);
    const hindi = HINDI_STATE_LABELS[code];
    if (hindi) keys.push(hindi);
    for (const key of keys) {
      const keyNormalized = normalizeSpeech(key);
      let score = 0;
      if (normalized === keyNormalized) score = 3;
      else if (keyNormalized.length > 2 && containsPhrase(normalized, keyNormalized)) score = 2;
      if (score > 0 && (best === null || score > best.score)) best = { code, score };
    }
  }
  return best ? best.code : null;
}

/**
 * Interpret a spoken transcript for the current question. Returns the typed
 * value or null when the speech does not answer the question.
 */
export function matchSpokenAnswer(
  field: ProfileField,
  transcript: string,
  lang = "en",
): ProfileValue | null {
  const normalized = normalizeSpeech(transcript);
  if (normalized === "") return null;
  const kind = INPUT_KIND[field];

  if (kind === "boolean") {
    return matchBoolean(normalized);
  }

  if (field === "state") {
    const state = matchState(normalized);
    return state;
  }

  if (kind === "enum") {
    const options = ENUM_OPTIONS[field] ?? [];
    return matchOption(options, normalized, lang);
  }

  if (kind === "integer" || kind === "number") {
    const digits = normalizeDigits(transcript);
    const match = digits.match(/\d+(?:\.\d+)?/);
    if (!match || match[0] === undefined) return null;
    return coerceFieldValue(field, match[0]);
  }

  if (field === "district") {
    const cleaned = transcript
      .trim()
      .replace(/^(district|zila|जिला)\s+/i, "")
      .replace(/[.।]+$/g, "")
      .trim();
    return cleaned === "" ? null : coerceFieldValue("district", cleaned);
  }

  return null;
}

/** Localized answer choices for a question when it has a fixed option set. */
export function spokenChoices(t: TFunction, field: ProfileField): string[] {
  const kind = INPUT_KIND[field];
  if (field === "state") {
    return STATE_OPTIONS.map((code) => t(`stateValues.${code}`, { defaultValue: code }));
  }
  if (kind === "boolean") {
    return [t("common.yes"), t("common.no")];
  }
  if (kind === "enum") {
    return (ENUM_OPTIONS[field] ?? []).map((value) =>
      t(`optionValues.${value}`, { defaultValue: value }),
    );
  }
  return [];
}

/** Build the spoken prompt for a question, including answer choices when relevant. */
export function spokenQuestion(t: TFunction, field: ProfileField): string {
  const question = t(`fields.${field}.question`);
  const options = spokenChoices(t, field);
  if (options.length === 0) return question;
  return `${question} ${t("voice.optionsPrefix", { choices: options.join(", ") })}`;
}

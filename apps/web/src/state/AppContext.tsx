/** In-memory application state with localStorage persistence and one-tap deletion. */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import "../i18n";
import { setI18nLanguage } from "../i18n";
import { getLanguage, isSupportedLanguage } from "../lib/data";
import { sanitizeProfile, type ProfileValue } from "../lib/profileFields";
import { clearFeedbackQueue } from "../services/feedbackQueue";
import {
  APP_STORAGE_KEY,
  readAppState,
  writeAppState,
  type AppState,
  type FontScale,
} from "./storage";

export interface AppContextValue extends AppState {
  setLanguage: (code: string) => void;
  updateProfile: (patch: Readonly<Record<string, ProfileValue>>) => void;
  clearProfileFields: (fields: readonly string[]) => void;
  setLowLiteracyMode: (value: boolean) => void;
  setLowBandwidthMode: (value: boolean) => void;
  setFontScale: (scale: FontScale) => void;
  acceptConsent: () => void;
  clearAllData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { readonly children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => readAppState());
  const { t, i18n } = useTranslation();

  useEffect(() => {
    writeAppState(state);
  }, [state]);

  useEffect(() => {
    const entry = getLanguage(state.language);
    document.documentElement.lang = state.language;
    document.documentElement.dir = entry?.rtl ? "rtl" : "ltr";
    void setI18nLanguage(state.language);
  }, [state.language]);

  useEffect(() => {
    document.documentElement.dataset.fontScale = state.fontScale;
  }, [state.fontScale]);

  useEffect(() => {
    document.documentElement.dataset.lowLiteracy = state.lowLiteracyMode ? "true" : "false";
  }, [state.lowLiteracyMode]);

  useEffect(() => {
    document.documentElement.dataset.lowBandwidth = state.lowBandwidthMode ? "true" : "false";
  }, [state.lowBandwidthMode]);

  useEffect(() => {
    document.title = t("app.documentTitle");
  }, [t, i18n.language, state.language]);

  const setLanguage = useCallback((code: string) => {
    if (!isSupportedLanguage(code)) return;
    setState((previous) => (previous.language === code ? previous : { ...previous, language: code }));
  }, []);

  const updateProfile = useCallback((patch: Readonly<Record<string, ProfileValue>>) => {
    setState((previous) => ({
      ...previous,
      profile: sanitizeProfile({ ...previous.profile, ...patch }),
    }));
  }, []);

  const clearProfileFields = useCallback((fields: readonly string[]) => {
    setState((previous) => {
      const nextProfile: Record<string, ProfileValue> = { ...previous.profile };
      for (const field of fields) {
        delete nextProfile[field];
      }
      return { ...previous, profile: sanitizeProfile(nextProfile) };
    });
  }, []);

  const setLowLiteracyMode = useCallback((value: boolean) => {
    setState((previous) => ({ ...previous, lowLiteracyMode: value }));
  }, []);

  const setLowBandwidthMode = useCallback((value: boolean) => {
    setState((previous) => ({ ...previous, lowBandwidthMode: value }));
  }, []);

  const setFontScale = useCallback((scale: FontScale) => {
    setState((previous) => ({ ...previous, fontScale: scale }));
  }, []);

  const acceptConsent = useCallback(() => {
    setState((previous) => ({ ...previous, consentAccepted: true }));
  }, []);

  const clearAllData = useCallback(() => {
    clearFeedbackQueue();
    try {
      localStorage.removeItem(APP_STORAGE_KEY);
    } catch {
      // Ignore unavailable storage.
    }
    setState((previous) => ({
      language: previous.language,
      profile: {},
      lowLiteracyMode: previous.lowLiteracyMode,
      lowBandwidthMode: previous.lowBandwidthMode,
      fontScale: previous.fontScale,
      consentAccepted: false,
    }));
  }, []);

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      setLanguage,
      updateProfile,
      clearProfileFields,
      setLowLiteracyMode,
      setLowBandwidthMode,
      setFontScale,
      acceptConsent,
      clearAllData,
    }),
    [
      state,
      setLanguage,
      updateProfile,
      clearProfileFields,
      setLowLiteracyMode,
      setLowBandwidthMode,
      setFontScale,
      acceptConsent,
      clearAllData,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error("useApp must be used inside AppProvider");
  }
  return context;
}

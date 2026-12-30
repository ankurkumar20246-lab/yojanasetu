/**
 * In-memory application state with encrypted Dexie persistence, one-time
 * migration from Phase 3 localStorage, and one-tap deletion.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import "../i18n";
import { setI18nLanguage } from "../i18n";
import { getLanguage, isSupportedLanguage } from "../lib/data";
import { sanitizeProfile, type ProfileValue } from "../lib/profileFields";
import {
  clearPersistedAppState,
  loadStoredAppState,
  migrateLegacyLocalStorage,
  persistAppState,
} from "../storage/appState";
import {
  readAppState,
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
  const [storageReady, setStorageReady] = useState(false);
  const dirtyRef = useRef(false);
  const skipPersistRef = useRef(false);
  const { t, i18n } = useTranslation();

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        await migrateLegacyLocalStorage();
        const stored = await loadStoredAppState();
        if (!cancelled && stored !== null && !dirtyRef.current) {
          setState(stored);
        }
      } catch {
        // IndexedDB or Web Crypto unavailable: keep the in-memory state working.
      } finally {
        if (!cancelled) setStorageReady(true);
      }
    }
    void boot();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    void persistAppState(state).catch(() => undefined);
  }, [state, storageReady]);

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
    dirtyRef.current = true;
    setState((previous) => (previous.language === code ? previous : { ...previous, language: code }));
  }, []);

  const updateProfile = useCallback((patch: Readonly<Record<string, ProfileValue>>) => {
    dirtyRef.current = true;
    setState((previous) => ({
      ...previous,
      profile: sanitizeProfile({ ...previous.profile, ...patch }),
    }));
  }, []);

  const clearProfileFields = useCallback((fields: readonly string[]) => {
    dirtyRef.current = true;
    setState((previous) => {
      const nextProfile: Record<string, ProfileValue> = { ...previous.profile };
      for (const field of fields) {
        delete nextProfile[field];
      }
      return { ...previous, profile: sanitizeProfile(nextProfile) };
    });
  }, []);

  const setLowLiteracyMode = useCallback((value: boolean) => {
    dirtyRef.current = true;
    setState((previous) => ({ ...previous, lowLiteracyMode: value }));
  }, []);

  const setLowBandwidthMode = useCallback((value: boolean) => {
    dirtyRef.current = true;
    setState((previous) => ({ ...previous, lowBandwidthMode: value }));
  }, []);

  const setFontScale = useCallback((scale: FontScale) => {
    dirtyRef.current = true;
    setState((previous) => ({ ...previous, fontScale: scale }));
  }, []);

  const acceptConsent = useCallback(() => {
    dirtyRef.current = true;
    setState((previous) => ({ ...previous, consentAccepted: true }));
  }, []);

  const clearAllData = useCallback(() => {
    dirtyRef.current = true;
    skipPersistRef.current = true;
    try {
      localStorage.clear();
      sessionStorage.clear();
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
    void clearPersistedAppState().catch(() => undefined);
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

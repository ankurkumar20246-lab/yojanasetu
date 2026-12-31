/**
 * In-memory application state with encrypted Dexie persistence, family
 * members, local reminders, one-time legacy migration, and a zero-persistence
 * Assisted Mode that keeps citizen data in React memory only.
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
import { getLanguage, isSupportedLanguage } from "../lib/languages";
import {
  addableRelationships,
  copiedHouseholdFields,
  createMemberId,
  createSelfMember,
  getActiveMember,
  isValidMemberLabel,
  MAX_FAMILY_MEMBERS,
  sanitizeMemberLabel,
  SELF_MEMBER_ID,
  type FamilyMember,
  type FamilyMemberRelationship,
} from "../lib/family";
import { sanitizeProfile, type Profile, type ProfileValue } from "../lib/profileFields";
import {
  buildReminderRecord,
  createReminder as createReminderInDb,
  deleteReminderFromDb,
  listReminders,
  markReminderDoneInDb,
  markReminderNotifiedInDb,
  sortReminders,
  type ReminderInput,
  type ReminderRecord,
} from "../services/reminders";
import {
  readAppState,
  type AppState,
  type FontScale,
} from "./storage";

export interface AddFamilyMemberInput {
  readonly label: string;
  readonly relationship: FamilyMemberRelationship;
  readonly copySharedFields: boolean;
}

export interface AppContextValue extends AppState {
  /** Profile of the active family member (the primary profile when `self` is active). */
  readonly profile: Profile;
  readonly reminders: readonly ReminderRecord[];
  readonly remindersLoaded: boolean;
  setLanguage: (code: string) => void;
  updateProfile: (patch: Readonly<Record<string, ProfileValue>>) => void;
  clearProfileFields: (fields: readonly string[]) => void;
  replaceProfile: (profile: Profile) => void;
  addFamilyMember: (input: AddFamilyMemberInput) => string | null;
  removeFamilyMember: (id: string) => void;
  setActiveMember: (id: string) => void;
  setAssistedMode: (value: boolean) => void;
  instantResetCitizen: () => void;
  addReminder: (input: ReminderInput) => Promise<ReminderRecord | null>;
  completeReminder: (id: string) => Promise<void>;
  deleteReminder: (id: string) => Promise<void>;
  markReminderNotified: (id: string) => void;
  setLowLiteracyMode: (value: boolean) => void;
  setLowBandwidthMode: (value: boolean) => void;
  setFontScale: (scale: FontScale) => void;
  acceptConsent: () => void;
  clearAllData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function withUpdatedActiveProfile(
  state: AppState,
  updater: (profile: Profile) => Profile,
): AppState {
  const members =
    state.familyMembers.length > 0 ? state.familyMembers : [createSelfMember(state.profile)];
  const active = getActiveMember(members, state.activeMemberId);
  const nextProfile = sanitizeProfile(updater(active.profile));
  const nextMembers = members.map((member) =>
    member.id === active.id ? { ...member, profile: nextProfile } : member,
  );
  const self = nextMembers.find((member) => member.id === SELF_MEMBER_ID);
  return {
    ...state,
    profile: self?.profile ?? state.profile,
    familyMembers: nextMembers,
  };
}

export function AppProvider({ children }: { readonly children: ReactNode }) {
  const [state, setState] = useState<AppState>(() => readAppState());
  const [reminders, setReminders] = useState<readonly ReminderRecord[]>([]);
  const [remindersLoaded, setRemindersLoaded] = useState(false);
  const [storageReady, setStorageReady] = useState(false);
  const dirtyRef = useRef(false);
  const skipPersistRef = useRef(false);
  const initialStateRef = useRef(state);
  const { t, i18n } = useTranslation();

  useEffect(() => {
    let cancelled = false;
    async function boot() {
      try {
        const storage = await import("../storage/appState");
        await storage.migrateLegacyLocalStorage();
        if (initialStateRef.current.assistedMode) {
          return;
        }
        const stored = await storage.loadStoredAppState();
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
    if (!storageReady || state.assistedMode) return;
    if (skipPersistRef.current) {
      skipPersistRef.current = false;
      return;
    }
    void import("../storage/appState")
      .then(({ persistAppState }) => persistAppState(state))
      .catch(() => undefined);
  }, [state, storageReady]);

  useEffect(() => {
    if (!storageReady || state.assistedMode) return;
    let cancelled = false;
    void listReminders()
      .then((rows) => {
        if (cancelled) return;
        setReminders(rows);
        setRemindersLoaded(true);
      })
      .catch(() => {
        if (!cancelled) setRemindersLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [storageReady, state.assistedMode]);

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
    setState((previous) =>
      withUpdatedActiveProfile(previous, (profile) => ({ ...profile, ...patch })),
    );
  }, []);

  const clearProfileFields = useCallback((fields: readonly string[]) => {
    dirtyRef.current = true;
    setState((previous) =>
      withUpdatedActiveProfile(previous, (profile) => {
        const nextProfile: Record<string, ProfileValue> = { ...profile };
        for (const field of fields) delete nextProfile[field];
        return nextProfile;
      }),
    );
  }, []);

  const replaceProfile = useCallback((profile: Profile) => {
    dirtyRef.current = true;
    setState((previous) => withUpdatedActiveProfile(previous, () => sanitizeProfile(profile)));
  }, []);

  const addFamilyMember = useCallback(
    (input: AddFamilyMemberInput): string | null => {
      const label = sanitizeMemberLabel(input.label);
      if (!isValidMemberLabel(label)) return null;
      if (!addableRelationships().includes(input.relationship)) return null;
      if (state.familyMembers.length >= MAX_FAMILY_MEMBERS) return null;
      const id = createMemberId();
      const relationship = input.relationship;
      const copied = input.copySharedFields ? copiedHouseholdFields(state.profile) : {};
      const profile = sanitizeProfile({
        ...copied,
        relationship_to_head: relationship,
      });
      const member: FamilyMember = { id, label, relationship, profile };
      dirtyRef.current = true;
      setState((previous) => {
        if (previous.familyMembers.length >= MAX_FAMILY_MEMBERS) return previous;
        return { ...previous, familyMembers: [...previous.familyMembers, member] };
      });
      return id;
    },
    [state.familyMembers.length, state.profile],
  );

  const removeFamilyMember = useCallback((id: string) => {
    if (id === SELF_MEMBER_ID) return;
    dirtyRef.current = true;
    setState((previous) => {
      const familyMembers = previous.familyMembers.filter((member) => member.id !== id);
      if (familyMembers.length === previous.familyMembers.length) return previous;
      return {
        ...previous,
        familyMembers:
          familyMembers.length > 0 ? familyMembers : [createSelfMember(previous.profile)],
        activeMemberId: previous.activeMemberId === id ? SELF_MEMBER_ID : previous.activeMemberId,
      };
    });
  }, []);

  const setActiveMember = useCallback((id: string) => {
    dirtyRef.current = true;
    setState((previous) => {
      if (id === previous.activeMemberId) return previous;
      if (!previous.familyMembers.some((member) => member.id === id)) return previous;
      return { ...previous, activeMemberId: id };
    });
  }, []);

  const setAssistedMode = useCallback((value: boolean) => {
    dirtyRef.current = true;
    if (value) {
      skipPersistRef.current = false;
      setState((previous) => ({
        ...previous,
        assistedMode: true,
        profile: {},
        familyMembers: [createSelfMember({})],
        activeMemberId: SELF_MEMBER_ID,
      }));
      setReminders([]);
      setRemindersLoaded(true);
      // Leaving normal mode removes previously saved citizen rows; Assisted Mode writes nothing.
      void import("../storage/appState")
        .then(({ clearPersistedAppState }) => clearPersistedAppState())
        .catch(() => undefined);
    } else {
      skipPersistRef.current = false;
      setState((previous) => ({ ...previous, assistedMode: false }));
    }
  }, []);

  const instantResetCitizen = useCallback(() => {
    dirtyRef.current = true;
    skipPersistRef.current = false;
    setState((previous) => ({
      ...previous,
      assistedMode: true,
      profile: {},
      familyMembers: [createSelfMember({})],
      activeMemberId: SELF_MEMBER_ID,
    }));
    setReminders([]);
    setRemindersLoaded(true);
  }, []);

  const addReminder = useCallback(
    async (input: ReminderInput): Promise<ReminderRecord | null> => {
      dirtyRef.current = true;
      if (state.assistedMode) {
        const record = buildReminderRecord(input);
        if (!record) return null;
        setReminders((previous) => sortReminders([...previous, record]));
        return record;
      }
      try {
        const saved = await createReminderInDb(input);
        if (saved) {
          setReminders((previous) =>
            sortReminders([...previous.filter((item) => item.id !== saved.id), saved]),
          );
        }
        return saved;
      } catch {
        const record = buildReminderRecord(input);
        if (!record) return null;
        setReminders((previous) => sortReminders([...previous, record]));
        return record;
      }
    },
    [state.assistedMode],
  );

  const completeReminder = useCallback(
    async (id: string) => {
      dirtyRef.current = true;
      setReminders((previous) =>
        previous.map((item) => (item.id === id ? { ...item, enabled: false } : item)),
      );
      if (state.assistedMode) return;
      try {
        await markReminderDoneInDb(id, true);
      } catch {
        // IndexedDB unavailable: the in-memory reminder is already marked done.
      }
    },
    [state.assistedMode],
  );

  const deleteReminder = useCallback(
    async (id: string) => {
      dirtyRef.current = true;
      setReminders((previous) => previous.filter((item) => item.id !== id));
      if (state.assistedMode) return;
      try {
        await deleteReminderFromDb(id);
      } catch {
        // IndexedDB unavailable: the in-memory reminder is already removed.
      }
    },
    [state.assistedMode],
  );

  const markReminderNotified = useCallback(
    (id: string) => {
      const notifiedAt = new Date().toISOString();
      setReminders((previous) =>
        previous.map((item) => (item.id === id ? { ...item, lastNotifiedAt: notifiedAt } : item)),
      );
      if (state.assistedMode) return;
      void markReminderNotifiedInDb(id, notifiedAt).catch(() => undefined);
    },
    [state.assistedMode],
  );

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
    if (!state.assistedMode) skipPersistRef.current = true;
    try {
      localStorage.clear();
      sessionStorage.clear();
    } catch {
      // Ignore unavailable storage.
    }
    setState((previous) => ({
      ...previous,
      profile: {},
      familyMembers: [createSelfMember({})],
      activeMemberId: SELF_MEMBER_ID,
      consentAccepted: false,
    }));
    setReminders([]);
    void import("../storage/appState")
      .then(({ clearPersistedAppState }) => clearPersistedAppState())
      .catch(() => undefined);
  }, [state.assistedMode]);

  const activeProfile = useMemo(
    () => getActiveMember(state.familyMembers, state.activeMemberId).profile,
    [state.familyMembers, state.activeMemberId],
  );

  const value = useMemo<AppContextValue>(
    () => ({
      ...state,
      profile: activeProfile,
      reminders,
      remindersLoaded,
      setLanguage,
      updateProfile,
      clearProfileFields,
      replaceProfile,
      addFamilyMember,
      removeFamilyMember,
      setActiveMember,
      setAssistedMode,
      instantResetCitizen,
      addReminder,
      completeReminder,
      deleteReminder,
      markReminderNotified,
      setLowLiteracyMode,
      setLowBandwidthMode,
      setFontScale,
      acceptConsent,
      clearAllData,
    }),
    [
      state,
      activeProfile,
      reminders,
      remindersLoaded,
      setLanguage,
      updateProfile,
      clearProfileFields,
      replaceProfile,
      addFamilyMember,
      removeFamilyMember,
      setActiveMember,
      setAssistedMode,
      instantResetCitizen,
      addReminder,
      completeReminder,
      deleteReminder,
      markReminderNotified,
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

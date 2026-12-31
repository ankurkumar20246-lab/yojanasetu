/**
 * Connectivity, offline feedback queue sync, and install prompt state.
 * Sync runs on boot (when online), on the window `online` event, and from the
 * top bar "Sync now" button.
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
import { STORAGE_CLEARED_EVENT } from "../storage/keys";

interface BeforeInstallPromptEvent extends Event {
  readonly prompt: () => Promise<void>;
  readonly userChoice: Promise<{ readonly outcome: "accepted" | "dismissed"; readonly platform: string }>;
}

function isInstallPromptEvent(event: Event): event is BeforeInstallPromptEvent {
  if (!("prompt" in event) || !("userChoice" in event)) return false;
  return typeof event.prompt === "function";
}

export type SyncMessage = "idle" | "synced" | "failed";

export interface SyncContextValue {
  readonly online: boolean;
  readonly pendingCount: number;
  readonly syncing: boolean;
  readonly syncMessage: SyncMessage;
  readonly canInstall: boolean;
  refreshPending: () => Promise<void>;
  syncNow: () => Promise<void>;
  promptInstall: () => Promise<void>;
}

const SyncContext = createContext<SyncContextValue | null>(null);

function initialOnlineState(): boolean {
  return typeof navigator === "undefined" ? true : navigator.onLine !== false;
}

export function SyncProvider({ children }: { readonly children: ReactNode }) {
  const [online, setOnline] = useState<boolean>(initialOnlineState);
  const [pendingCount, setPendingCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<SyncMessage>("idle");
  const [canInstall, setCanInstall] = useState(false);
  const syncingRef = useRef(false);
  const installPromptRef = useRef<BeforeInstallPromptEvent | null>(null);

  const refreshPending = useCallback(async () => {
    try {
      const { pendingFeedbackCount } = await import("../services/feedbackQueue");
      setPendingCount(await pendingFeedbackCount());
    } catch {
      setPendingCount(0);
    }
  }, []);

  const runSync = useCallback(
    async (announce: boolean) => {
      if (syncingRef.current) return;
      if (typeof navigator !== "undefined" && navigator.onLine === false) {
        setOnline(false);
        await refreshPending();
        return;
      }
      syncingRef.current = true;
      setSyncing(true);
      try {
        const { syncPendingFeedback } = await import("../services/sync");
        const result = await syncPendingFeedback();
        setPendingCount(result.pending);
        if (result.synced > 0) {
          setSyncMessage("synced");
        } else if (announce) {
          setSyncMessage(result.failed > 0 ? "failed" : "idle");
        }
      } catch {
        if (announce) setSyncMessage("failed");
      } finally {
        syncingRef.current = false;
        setSyncing(false);
      }
    },
    [refreshPending],
  );

  const syncNow = useCallback(async () => {
    setSyncMessage("idle");
    await runSync(true);
  }, [runSync]);

  const promptInstall = useCallback(async () => {
    const promptEvent = installPromptRef.current;
    if (!promptEvent) return;
    installPromptRef.current = null;
    setCanInstall(false);
    try {
      await promptEvent.prompt();
      await promptEvent.userChoice;
    } catch {
      // The browser declined to show the prompt; keep using the web app normally.
    }
  }, []);

  useEffect(() => {
    const startOnline = initialOnlineState();
    setOnline(startOnline);
    void refreshPending();
    if (startOnline) void runSync(false);

    function handleOnline() {
      setOnline(true);
      void runSync(true);
    }
    function handleOffline() {
      setOnline(false);
    }
    function handleBeforeInstallPrompt(event: Event) {
      if (!isInstallPromptEvent(event)) return;
      event.preventDefault();
      installPromptRef.current = event;
      setCanInstall(true);
    }
    function handleInstalled() {
      installPromptRef.current = null;
      setCanInstall(false);
    }
    function handleStorageCleared() {
      setPendingCount(0);
      setSyncMessage("idle");
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleInstalled);
    window.addEventListener(STORAGE_CLEARED_EVENT, handleStorageCleared);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleInstalled);
      window.removeEventListener(STORAGE_CLEARED_EVENT, handleStorageCleared);
    };
  }, [refreshPending, runSync]);

  const value = useMemo<SyncContextValue>(
    () => ({
      online,
      pendingCount,
      syncing,
      syncMessage,
      canInstall,
      refreshPending,
      syncNow,
      promptInstall,
    }),
    [online, pendingCount, syncing, syncMessage, canInstall, refreshPending, syncNow, promptInstall],
  );

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>;
}

export function useSyncStatus(): SyncContextValue {
  const context = useContext(SyncContext);
  if (!context) {
    throw new Error("useSyncStatus must be used inside SyncProvider");
  }
  return context;
}

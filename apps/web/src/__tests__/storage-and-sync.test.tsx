import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../i18n/locales/en.json";
import { API_BASE_URL, ApiValidationError } from "../services/api";
import {
  FEEDBACK_QUEUE_KEY,
  enqueueFeedback,
  pendingFeedbackCount,
  readFeedbackQueue,
} from "../services/feedbackQueue";
import { submitOrQueueFeedback, syncPendingFeedback } from "../services/sync";
import {
  DEFAULT_APP_STATE,
  type AppState,
} from "../state/storage";
import {
  clearPersistedAppState,
  loadStoredAppState,
  persistAppState,
} from "../storage/appState";
import {
  CRYPTO_STATUS_ID,
  DEVICE_KEY_ID,
  db,
  getEncryptionMode,
  loadEncryptedState,
  readRawEncryptedRecord,
  saveEncryptedState,
  setChecklistChecked,
} from "../storage/db";
import { APP_STORAGE_KEY, LEGACY_FEEDBACK_QUEUE_KEY } from "../storage/keys";
import { FARMER_PROFILE, renderApp } from "../test/utils";

const AUGMENTED_PROFILE = {
  ...FARMER_PROFILE,
  annual_income_inr: 180000,
  social_category: "OBC",
} as const;

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function feedbackBody(schemeId = "pm-kisan"): Record<string, unknown> {
  return {
    id: "fb-1",
    client_report_id: "client-1",
    scheme_id: schemeId,
    issue_type: "broken_link",
    description: "The link on the portal page does not open.",
    language: "en",
    status: "pending",
    created_at: "2026-12-28T10:00:00.000Z",
  };
}

function setNavigatorOnline(value: boolean): void {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(value);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Encrypted Dexie storage and legacy migration", () => {
  it("migrates Phase 3 localStorage state and feedback queue into encrypted Dexie rows", async () => {
    const legacyState: AppState = {
      ...DEFAULT_APP_STATE,
      language: "en",
      consentAccepted: true,
      profile: AUGMENTED_PROFILE,
    };
    localStorage.setItem(APP_STORAGE_KEY, JSON.stringify(legacyState));
    localStorage.setItem(
      LEGACY_FEEDBACK_QUEUE_KEY,
      JSON.stringify([
        {
          client_report_id: "legacy-report-1",
          scheme_id: "pm-kisan",
          issue_type: "broken_link",
          description: "The link on the portal page does not open.",
          language: "en",
        },
      ]),
    );

    await renderApp({ route: "/results" });

    await waitFor(async () => {
      expect(localStorage.getItem(APP_STORAGE_KEY)).toBeNull();
      expect(localStorage.getItem(FEEDBACK_QUEUE_KEY)).toBeNull();
      expect(await db.encryptedState.count()).toBe(5);
      expect(await db.feedbackQueue.count()).toBe(1);
    });

    const stored = await loadStoredAppState();
    expect(stored).not.toBeNull();
    expect(stored?.profile).toMatchObject({ state: "UP", annual_income_inr: 180000 });
    expect(stored?.consentAccepted).toBe(true);

    const raw = await readRawEncryptedRecord("profile");
    expect(raw).toBeDefined();
    expect(raw?.algorithm).toBe("AES-GCM");
    expect(raw?.mode).toBe("aes-gcm-256");
    expect(raw?.iv).not.toBeNull();
    const serializedRaw = JSON.stringify(await db.encryptedState.toArray());
    expect(serializedRaw).not.toContain("180000");
    expect(serializedRaw).not.toContain("farmer");
    expect(serializedRaw).not.toContain('"UP"');

    const keyRow = await db.meta.get(DEVICE_KEY_ID);
    expect(keyRow).toBeDefined();
    const key = keyRow?.value;
    expect(key).toBeInstanceOf(CryptoKey);
    if (key instanceof CryptoKey) {
      expect(key.extractable).toBe(false);
      expect(key.algorithm.name).toBe("AES-GCM");
      expect(key.usages).toEqual(expect.arrayContaining(["encrypt", "decrypt"]));
    }
    const cryptoStatus = await db.meta.get(CRYPTO_STATUS_ID);
    expect(cryptoStatus?.value).toMatchObject({ mode: "aes-gcm-256", fallback: false });
    expect(await getEncryptionMode()).toBe("aes-gcm-256");

    const queued = await readFeedbackQueue();
    expect(queued).toHaveLength(1);
    expect(queued[0]).toMatchObject({
      clientReportId: "legacy-report-1",
      schemeId: "pm-kisan",
      issueType: "broken_link",
      language: "en",
      status: "pending",
      syncedAt: null,
    });
  });

  it("persists later state changes only through encrypted Dexie storage", async () => {
    await persistAppState({ ...DEFAULT_APP_STATE, profile: AUGMENTED_PROFILE });
    expect(localStorage.getItem(APP_STORAGE_KEY)).toBeNull();
    expect(await loadEncryptedState("profile")).toMatchObject({
      state: "UP",
      annual_income_inr: 180000,
    });
    expect(await loadEncryptedState("lastEvaluationSnapshot")).not.toBeNull();
    const raw = await readRawEncryptedRecord("profile");
    expect(raw?.ciphertext).not.toContain("UP");

    await saveEncryptedState("profile", { state: "BR" });
    expect(await loadEncryptedState("profile")).toEqual({ state: "BR" });
    const updated = await readRawEncryptedRecord("profile");
    expect(updated?.ciphertext).not.toBe(raw?.ciphertext);
  });

  it("marks fallback storage plainly when Web Crypto is unavailable", async () => {
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, "crypto");
    try {
      Object.defineProperty(globalThis, "crypto", {
        configurable: true,
        value: { getRandomValues: (array: Uint8Array) => array },
      });
      await saveEncryptedState("profile", { state: "UP" });
      const raw = await readRawEncryptedRecord("profile");
      expect(raw?.algorithm).toBe("none");
      expect(raw?.mode).toBe("unavailable");
      expect(raw?.iv).toBeNull();
      const meta = await db.meta.get(CRYPTO_STATUS_ID);
      expect(meta?.value).toMatchObject({ mode: "unavailable", fallback: true });
      expect(await loadEncryptedState("profile")).toEqual({ state: "UP" });
    } finally {
      if (descriptor) {
        Object.defineProperty(globalThis, "crypto", descriptor);
      }
    }
  });

  it("wipes every Dexie table and key, clears web storage, and starts fresh on the next write", async () => {
    await persistAppState({ ...DEFAULT_APP_STATE, profile: AUGMENTED_PROFILE });
    await enqueueFeedback({
      client_report_id: "wipe-me-1",
      scheme_id: "pm-kisan",
      issue_type: "broken_link",
      description: "Should be deleted with everything else.",
      language: "en",
    });
    await setChecklistChecked("income_certificate", true);
    await db.reminders.put({
      id: "reminder-wipe-me",
      schemeSlug: "pm-kisan",
      schemeTitle: "PM-KISAN",
      dueDate: "2026-12-31",
      note: "",
      enabled: true,
      lastNotifiedAt: null,
      createdAt: "2026-12-28T10:00:00.000Z",
    });
    localStorage.setItem("unrelated-key", "remove-me");
    sessionStorage.setItem("session-key", "remove-me");
    expect(await db.meta.get(DEVICE_KEY_ID)).toBeDefined();

    await clearPersistedAppState();

    expect(await db.meta.count()).toBe(0);
    expect(await db.encryptedState.count()).toBe(0);
    expect(await db.checklistState.count()).toBe(0);
    expect(await db.feedbackQueue.count()).toBe(0);
    expect(await db.reminders.count()).toBe(0);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(await loadEncryptedState("profile")).toBeNull();

    // A later write creates a new device key and readable encrypted state.
    await saveEncryptedState("profile", { state: "UP" });
    expect(await db.meta.get(DEVICE_KEY_ID)).toBeDefined();
    expect(await loadEncryptedState("profile")).toEqual({ state: "UP" });
  });
});

describe("Offline feedback sync", () => {
  it("queues feedback immediately when the browser is offline", async () => {
    setNavigatorOnline(false);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const outcome = await submitOrQueueFeedback({
      client_report_id: "offline-1",
      scheme_id: "pm-kisan",
      issue_type: "broken_link",
      description: "The link on the portal page does not open.",
      language: "en",
    });

    expect(outcome).toBe("queued");
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await pendingFeedbackCount()).toBe(1);
  });

  it("re-throws validation failures instead of queueing a rejected report", async () => {
    setNavigatorOnline(true);
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(422, { detail: "Description is required." }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      submitOrQueueFeedback({
        client_report_id: "invalid-1",
        scheme_id: "pm-kisan",
        issue_type: "other",
        description: "Too short",
        language: "en",
      }),
    ).rejects.toBeInstanceOf(ApiValidationError);
    expect(await pendingFeedbackCount()).toBe(0);
  });

  it("marks 201 and 409 reports synced, 422 failed, and keeps network failures pending", async () => {
    await enqueueFeedback({
      client_report_id: "sync-201",
      scheme_id: "pm-kisan",
      issue_type: "broken_link",
      description: "First report",
      language: "en",
    });
    await enqueueFeedback({
      client_report_id: "sync-409",
      scheme_id: "pm-kisan",
      issue_type: "wrong_amount",
      description: "Second report",
      language: "en",
    });
    await enqueueFeedback({
      client_report_id: "sync-422",
      scheme_id: "pm-kisan",
      issue_type: "other",
      description: "Third report",
      language: "en",
    });

    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const body: unknown = JSON.parse(typeof init?.body === "string" ? init.body : "{}");
      const id =
        typeof body === "object" && body !== null && "client_report_id" in body
          ? body.client_report_id
          : null;
      if (id === "sync-201") return jsonResponse(201, feedbackBody());
      if (id === "sync-409") return jsonResponse(409, { detail: "Already exists" });
      return jsonResponse(422, { detail: "Invalid report" });
    });
    vi.stubGlobal("fetch", fetchMock);

    const result = await syncPendingFeedback();
    expect(result).toEqual({ synced: 2, failed: 1, pending: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`${API_BASE_URL}/api/v1/feedback`);

    const rows = await readFeedbackQueue();
    const byId = new Map(rows.map((row) => [row.clientReportId, row]));
    expect(byId.get("sync-201")?.status).toBe("synced");
    expect(byId.get("sync-201")?.syncedAt).not.toBeNull();
    expect(byId.get("sync-409")?.status).toBe("synced");
    expect(byId.get("sync-422")?.status).toBe("failed");

    // A network error leaves the remaining report pending for a later retry.
    await enqueueFeedback({
      client_report_id: "sync-network",
      scheme_id: "pm-kisan",
      issue_type: "translation_error",
      description: "Fourth report",
      language: "en",
    });
    const rejectFetch = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", rejectFetch);
    const networkResult = await syncPendingFeedback();
    expect(networkResult).toEqual({ synced: 0, failed: 0, pending: 1 });
    expect((await readFeedbackQueue()).find((row) => row.clientReportId === "sync-network")?.status).toBe(
      "pending",
    );

    // The next online pass retries the same report and succeeds.
    const retryFetch = vi.fn().mockResolvedValue(jsonResponse(200, feedbackBody()));
    vi.stubGlobal("fetch", retryFetch);
    const retryResult = await syncPendingFeedback();
    expect(retryResult).toEqual({ synced: 1, failed: 0, pending: 0 });
    const retriedBody: unknown = JSON.parse(String(retryFetch.mock.calls[0]?.[1]?.body ?? "{}"));
    expect(retriedBody).toMatchObject({ client_report_id: "sync-network" });
  });

  it("shows offline status, auto-syncs on the online event, and clears the pending badge", async () => {
    setNavigatorOnline(false);
    await enqueueFeedback({
      client_report_id: "online-event-1",
      scheme_id: "pm-kisan",
      issue_type: "broken_link",
      description: "Queued while offline",
      language: "en",
    });
    const fetchMock = vi.fn().mockResolvedValue(jsonResponse(201, feedbackBody()));
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/" });
    const banner = screen.getByRole("banner");
    expect(await screen.findByText(en.sync.offline)).toBeInTheDocument();
    expect(
      await screen.findByText("1 report waiting to sync"),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: en.sync.syncNow })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();

    setNavigatorOnline(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
    });

    await waitFor(() => {
      expect(screen.getByText(en.sync.online)).toBeInTheDocument();
    });
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });
    await waitFor(
      () => {
        expect(screen.getByText(en.sync.synced)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    expect(screen.queryByText("1 report waiting to sync")).toBeNull();
    expect(banner).toHaveTextContent(en.sync.online);
  });

  it("lets the user retry pending reports with Sync now", async () => {
    setNavigatorOnline(true);
    await enqueueFeedback({
      client_report_id: "manual-sync-1",
      scheme_id: "pm-kisan",
      issue_type: "outdated_deadline",
      description: "Deadline looks old",
      language: "en",
    });
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new TypeError("Failed to fetch"))
      .mockResolvedValueOnce(jsonResponse(201, feedbackBody()));
    vi.stubGlobal("fetch", fetchMock);

    const user = userEvent.setup();
    await renderApp({ route: "/" });

    const syncButton = await screen.findByRole(
      "button",
      { name: en.sync.syncNow },
      { timeout: 5000 },
    );
    expect(await screen.findByText("1 report waiting to sync", {}, { timeout: 5000 })).toBeInTheDocument();
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    await user.click(syncButton);
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(2);
    });
    await waitFor(
      () => {
        expect(screen.getByText(en.sync.synced)).toBeInTheDocument();
      },
      { timeout: 5000 },
    );
    expect(screen.queryByRole("button", { name: en.sync.syncNow })).toBeNull();
    expect(await pendingFeedbackCount()).toBe(0);
  });

  it("shows Install app when the browser fires beforeinstallprompt", async () => {
    const user = userEvent.setup();
    await renderApp({ route: "/" });
    expect(screen.queryByRole("button", { name: en.sync.installApp })).toBeNull();

    const prompt = vi.fn().mockResolvedValue(undefined);
    const installEvent = Object.assign(new Event("beforeinstallprompt", { cancelable: true }), {
      prompt,
      userChoice: Promise.resolve({ outcome: "accepted", platform: "web" }),
    });
    act(() => {
      window.dispatchEvent(installEvent);
    });

    const installButton = await screen.findByRole("button", { name: en.sync.installApp });
    expect(installEvent.defaultPrevented).toBe(true);
    await user.click(installButton);
    expect(prompt).toHaveBeenCalledTimes(1);
    await waitFor(() => {
      expect(screen.queryByRole("button", { name: en.sync.installApp })).toBeNull();
    });
  });
});

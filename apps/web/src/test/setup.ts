import "fake-indexeddb/auto";
import "@testing-library/jest-dom/vitest";
import { webcrypto } from "node:crypto";
import { cleanup, configure } from "@testing-library/react";
import * as axeMatchers from "vitest-axe/matchers";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { setI18nLanguage } from "../i18n";
import { stopSpeaking } from "../services/voice";
import { clearPersistedAppState } from "../storage/appState";

expect.extend(axeMatchers);

// Lazy routes resolve asynchronously; give findBy/waitFor enough headroom.
configure({ asyncUtilTimeout: 15000 });

function ensureWebCrypto(): void {
  const existing: unknown = globalThis.crypto;
  if (
    typeof existing === "object" &&
    existing !== null &&
    "subtle" in existing &&
    typeof existing.subtle === "object" &&
    existing.subtle !== null &&
    "encrypt" in existing.subtle &&
    typeof existing.subtle.encrypt === "function" &&
    "getRandomValues" in existing &&
    typeof existing.getRandomValues === "function"
  ) {
    return;
  }
  // jsdom can omit SubtleCrypto; Node's Web Crypto implementation is fully compatible with fake-indexeddb.
  Object.defineProperty(globalThis, "crypto", {
    value: webcrypto,
    configurable: true,
  });
}

ensureWebCrypto();

beforeEach(async () => {
  await clearPersistedAppState();
  await setI18nLanguage("en");
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";
  delete document.documentElement.dataset.fontScale;
  delete document.documentElement.dataset.lowLiteracy;
  delete document.documentElement.dataset.lowBandwidth;
  document.title = "";
});

afterEach(() => {
  stopSpeaking();
  cleanup();
  vi.unstubAllGlobals();
});

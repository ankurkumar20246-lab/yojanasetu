import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import { setI18nLanguage } from "../i18n";

beforeEach(async () => {
  localStorage.clear();
  await setI18nLanguage("en");
  document.documentElement.lang = "en";
  document.documentElement.dir = "ltr";
  delete document.documentElement.dataset.fontScale;
  delete document.documentElement.dataset.lowLiteracy;
  delete document.documentElement.dataset.lowBandwidth;
  document.title = "";
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

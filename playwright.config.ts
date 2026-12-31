import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

// Root entrypoint so `npx --prefix apps/web playwright test` works from the
// repository root. Keep these settings aligned with apps/web/playwright.config.ts,
// which is the canonical config when Playwright runs with apps/web as its cwd.
const webDir = path.resolve(__dirname, "apps/web");

export default defineConfig({
  testDir: path.resolve(webDir, "e2e"),
  outputDir: path.resolve(webDir, "test-results"),
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: process.env.CI ? 1 : undefined,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [
    ["list"],
    ["html", { open: "never", outputFolder: path.resolve(webDir, "playwright-report") }],
  ],
  use: {
    baseURL: "http://127.0.0.1:4173",
    serviceWorkers: "block",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
  webServer: {
    command: "npm run preview -- --host 127.0.0.1",
    cwd: webDir,
    url: "http://127.0.0.1:4173",
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});

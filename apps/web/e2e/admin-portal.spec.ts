import { expect, test } from "@playwright/test";
import en from "../src/i18n/locales/en.json" with { type: "json" };

test("admin portal renders and navigates all tabs with zero console or page errors", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  page.on("pageerror", (error) => {
    errors.push(`pageerror: ${error.message}`);
  });

  await page.route("http://127.0.0.1:8000/**", (route) => route.abort());
  await page.goto("/admin");
  await expect(
    page.getByRole("heading", { level: 1, name: en.admin.title, exact: true }),
  ).toBeVisible();

  const tokenInput = page.getByLabel(en.admin.tokenLabel, { exact: true });
  await expect(tokenInput).toHaveAttribute("type", "password");
  const typedToken = "admin-token-must-stay-in-memory";
  await tokenInput.fill(typedToken);
  const storageDump = await page.evaluate(() =>
    JSON.stringify({
      local: { ...localStorage },
      session: { ...sessionStorage },
    }),
  );
  expect(storageDump).not.toContain(typedToken);
  await tokenInput.fill("");

  // Rule editor is the default panel.
  await expect(
    page.getByRole("heading", { level: 2, name: en.admin.editor.heading, exact: true }),
  ).toBeVisible();

  const tabs = [
    { name: en.admin.tabs.review, panel: "admin-panel-review" },
    { name: en.admin.tabs.versions, panel: "admin-panel-versions" },
    { name: en.admin.tabs.monitor, panel: "admin-panel-monitor" },
    { name: en.admin.tabs.editor, panel: "admin-panel-editor" },
  ] as const;

  for (const tab of tabs) {
    const button = page.getByRole("tab", { name: tab.name, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-selected", "true");
    await expect(page.locator(`#${tab.panel}`)).toBeVisible();
  }

  // Clicking a panel action without a token shows accessible guidance instead of a request.
  await page.getByRole("tab", { name: en.admin.tabs.review, exact: true }).click();
  await page.getByRole("button", { name: en.admin.review.refresh, exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(en.admin.feedback.tokenRequired);

  expect(errors).toEqual([]);
});

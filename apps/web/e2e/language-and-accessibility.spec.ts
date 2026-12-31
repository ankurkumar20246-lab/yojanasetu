import { expect, test, type Page } from "@playwright/test";
import en from "../src/i18n/locales/en.json" with { type: "json" };
import hi from "../src/i18n/locales/hi.json" with { type: "json" };
import ta from "../src/i18n/locales/ta.json" with { type: "json" };

const NATIVE_NAMES = { en: "English", hi: "हिन्दी", ta: "தமிழ்" } as const;

async function switchLanguage(
  page: Page,
  current: keyof typeof NATIVE_NAMES,
  next: keyof typeof NATIVE_NAMES,
): Promise<void> {
  const label = en.topbar.languageButton.replace("{{language}}", NATIVE_NAMES[current]);
  await page.getByRole("button", { name: label, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: en.topbar.languageDialogTitle, exact: true });
  await expect(dialog).toBeVisible();
  await dialog.locator(`[data-language="${next}"]`).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("lang", next);
}

test("language switches English to Hindi to Tamil and accessibility controls update the document", async ({
  page,
}) => {
  await page.route("http://127.0.0.1:8000/**", (route) => route.abort());
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("heading", { level: 1, name: en.onboarding.title, exact: true }),
  ).toBeVisible();

  // Easy-read mode and text-size controls update live and are reflected in the DOM.
  const easyRead = page.getByRole("button", { name: en.topbar.easyRead, exact: true });
  await expect(easyRead).toHaveAttribute("aria-pressed", "false");
  await easyRead.click();
  await expect(easyRead).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("html")).toHaveAttribute("data-low-literacy", "true");
  await expect(
    page.getByRole("heading", { level: 1, name: en.onboarding.titleShort, exact: true }),
  ).toBeVisible();

  const increase = page.getByRole("button", { name: en.topbar.textIncrease, exact: true });
  const normal = page.getByRole("button", { name: en.topbar.textNormal, exact: true });
  const decrease = page.getByRole("button", { name: en.topbar.textDecrease, exact: true });
  await expect(page.locator("html")).toHaveAttribute("data-font-scale", "normal");
  await expect(decrease).toBeDisabled();
  await increase.click();
  await expect(page.locator("html")).toHaveAttribute("data-font-scale", "large");
  await increase.click();
  await expect(page.locator("html")).toHaveAttribute("data-font-scale", "xlarge");
  await expect(increase).toBeDisabled();
  await normal.click();
  await expect(page.locator("html")).toHaveAttribute("data-font-scale", "normal");

  await switchLanguage(page, "en", "hi");
  await expect(
    page.getByRole("heading", { level: 1, name: hi.onboarding.titleShort, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: hi.onboarding.cta, exact: true }),
  ).toBeVisible();

  // The language dialog title is translated for Hindi; reopen the dialog from the Hindi label.
  const hindiLabel = hi.topbar.languageButton.replace("{{language}}", NATIVE_NAMES.hi);
  await page.getByRole("button", { name: hindiLabel, exact: true }).click();
  const dialog = page.getByRole("dialog", { name: hi.topbar.languageDialogTitle, exact: true });
  await expect(dialog).toBeVisible();
  await dialog.locator('[data-language="ta"]').click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("lang", "ta");
  await expect(
    page.getByRole("heading", { level: 1, name: ta.onboarding.titleShort, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: ta.onboarding.cta, exact: true }),
  ).toBeVisible();
});

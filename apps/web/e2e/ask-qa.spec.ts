import { expect, test } from "@playwright/test";
import en from "../src/i18n/locales/en.json" with { type: "json" };

const ANSWER = "PM-Kisan provides income support of Rs 6,000 per year.";
const CITATION = {
  scheme_id: "pm-kisan",
  slug: "pm-kisan",
  title: "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
  section: "benefits",
  source_url: "https://pmkisan.gov.in/",
  excerpt: "Income support of Rs 6,000 per year in three instalments.",
};

test("asks a question online, shows grounded citations, and answers offline from bundled records", async ({
  page,
  context,
}) => {
  let submittedBody: unknown = null;
  await page.route("**/api/v1/qa", async (route) => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      await route.fulfill({
        status: 204,
        headers: {
          "Access-Control-Allow-Origin": "*",
          "Access-Control-Allow-Methods": "POST, OPTIONS",
          "Access-Control-Allow-Headers": "Content-Type",
        },
      });
      return;
    }
    submittedBody = request.postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      headers: { "Access-Control-Allow-Origin": "*" },
      body: JSON.stringify({
        answer: ANSWER,
        grounded: true,
        citations: [CITATION],
        disclaimer: "Information only - does not decide eligibility.",
      }),
    });
  });

  await page.goto("/ask");
  await expect(
    page.getByRole("heading", { level: 1, name: en.ask.title, exact: true }),
  ).toBeVisible();

  const question = "What income support does PM-Kisan give farmers?";
  await page.getByLabel(en.ask.questionLabel, { exact: true }).fill(question);
  await page.getByRole("button", { name: en.ask.askButton, exact: true }).click();

  await expect(page.getByText(ANSWER, { exact: true })).toBeVisible();
  await expect(page.getByText(en.ask.onlineBadge, { exact: true })).toBeVisible();
  await expect(page.getByText(en.ask.groundedTag, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 3, name: en.ask.sourcesHeading, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 4, name: CITATION.title, exact: true }),
  ).toBeVisible();
  await expect(page.getByText(CITATION.excerpt, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("link", { name: en.ask.openScheme, exact: true }),
  ).toHaveAttribute("href", "/schemes/pm-kisan");
  await expect(
    page.getByRole("link", { name: en.ask.officialSource, exact: true }),
  ).toHaveAttribute("href", CITATION.source_url);
  expect(submittedBody).toMatchObject({ question, lang: "en" });

  // Go offline and ask again: the on-device BM25 fallback answers with local citations.
  await context.setOffline(true);
  await expect.poll(() => page.evaluate(() => navigator.onLine)).toBe(false);
  await page.getByLabel(en.ask.questionLabel, { exact: true }).fill("PM-Kisan income support");
  await page.getByRole("button", { name: en.ask.askButton, exact: true }).click();

  await expect(page.getByText(en.ask.offlineBadge, { exact: true })).toBeVisible();
  await expect(page.getByText(en.ask.offlineNotice, { exact: true })).toBeVisible();
  await expect(page.getByText(en.ask.groundedTag, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("heading", { level: 3, name: en.ask.sourcesHeading, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: en.ask.openScheme, exact: true }).first(),
  ).toBeVisible();
});

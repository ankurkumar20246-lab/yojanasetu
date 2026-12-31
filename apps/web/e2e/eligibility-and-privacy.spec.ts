import { expect, test, type Page } from "@playwright/test";
import en from "../src/i18n/locales/en.json" with { type: "json" };

async function expectQuestion(page: Page, question: string): Promise<void> {
  await expect(page.getByRole("heading", { level: 2, name: question, exact: true })).toBeVisible();
}

async function skipQuestion(page: Page, question: string): Promise<void> {
  await expectQuestion(page, question);
  await page.getByRole("button", { name: en.intake.skip, exact: true }).click();
}

async function answerNumber(page: Page, question: string, value: string): Promise<void> {
  await expectQuestion(page, question);
  const input = page.getByRole("spinbutton", { name: question, exact: true });
  await input.fill(value);
  await page.getByRole("button", { name: en.intake.next, exact: true }).click();
}

test("home to intake to results shows eligible schemes and keeps PII out of web storage", async ({
  page,
}) => {
  await page.route("http://127.0.0.1:8000/**", (route) => route.abort());

  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: en.onboarding.title, exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: en.onboarding.cta, exact: true }).click();

  await expect(page).toHaveURL(/\/intake$/);
  await expectQuestion(page, en.fields.state.question);
  await expect(
    page.getByRole("radio", { name: en.stateValues.UP, exact: true }),
  ).toBeChecked();
  await page.getByRole("button", { name: en.intake.next, exact: true }).click();

  await answerNumber(page, en.fields.age.question, "42");
  await expectQuestion(page, en.fields.gender.question);
  await page.getByRole("radio", { name: en.optionValues.male, exact: true }).click();
  await expectQuestion(page, en.fields.occupation.question);
  await page.getByRole("radio", { name: en.optionValues.farmer, exact: true }).click();

  await skipQuestion(page, en.fields.ration_card_type.question);
  await skipQuestion(page, en.fields.annual_income_inr.question);
  await skipQuestion(page, en.fields.annual_income_range.question);
  await answerNumber(page, en.fields.land_holding_hectares.question, "1.2");

  for (const question of [
    en.fields.area_type.question,
    en.fields.family_size.question,
    en.fields.district.question,
    en.fields.social_category.question,
    en.fields.has_disability.question,
    en.fields.education_level.question,
    en.fields.is_student.question,
  ]) {
    await skipQuestion(page, question);
  }

  await expectQuestion(page, en.fields.has_bank_account.question);
  await page.getByRole("radio", { name: en.common.yes, exact: true }).click();
  await expectQuestion(page, en.fields.is_dbt_enabled.question);
  await page.getByRole("radio", { name: en.common.yes, exact: true }).click();

  await expect(page).toHaveURL(/\/results$/);
  await expect(
    page.getByRole("heading", { level: 1, name: en.results.title, exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(en.results.summaryActive.replace("{{count}}", "3"), { exact: true }),
  ).toBeVisible();

  const pmKisan = page.locator('article[data-scheme-id="pm-kisan"]');
  await expect(pmKisan).toBeVisible();
  await expect(
    pmKisan.getByRole("heading", { level: 3, name: /PM-KISAN/ }),
  ).toBeVisible();
  await expect(pmKisan.getByText(en.results.status.ELIGIBLE, { exact: true })).toBeVisible();

  const storage = await page.evaluate(() => {
    const local = Object.fromEntries(
      Array.from({ length: localStorage.length }, (_, index) => {
        const key = localStorage.key(index) ?? "";
        return [key, localStorage.getItem(key)];
      }),
    );
    const session = Object.fromEntries(
      Array.from({ length: sessionStorage.length }, (_, index) => {
        const key = sessionStorage.key(index) ?? "";
        return [key, sessionStorage.getItem(key)];
      }),
    );
    return { local, session };
  });
  const serialized = JSON.stringify(storage);

  expect(storage.local).not.toHaveProperty("yojanasetu:v1");
  expect(storage.local).not.toHaveProperty("yojanasetu:feedback-queue:v1");
  for (const rawValue of ["farmer", "land_holding_hectares", "annual_income_inr", "1.2"]) {
    expect(serialized).not.toContain(rawValue);
  }
  expect(serialized).not.toMatch(/\d{12}/);
});

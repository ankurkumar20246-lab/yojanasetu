import { screen, within } from "@testing-library/react";
import userEvent, { type UserEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import en from "../i18n/locales/en.json";
import { formatINR } from "../lib/format";
import { currentLocation, renderApp } from "../test/utils";

function schemeCard(schemeId: string): HTMLElement {
  const card = document.querySelector<HTMLElement>(`article[data-scheme-id="${schemeId}"]`);
  if (!card) throw new Error(`Scheme card ${schemeId} was not found`);
  return card;
}

async function clickSkip(user: UserEvent): Promise<void> {
  await user.click(screen.getByRole("button", { name: en.intake.skip }));
}

async function expectQuestion(question: string): Promise<void> {
  expect(await screen.findByRole("heading", { level: 2, name: question })).toBeInTheDocument();
}

/** Answer the current numeric/text question and continue. */
async function answerNumber(user: UserEvent, question: string, value: string): Promise<void> {
  const input = await screen.findByRole("spinbutton", { name: question });
  await user.clear(input);
  await user.type(input, value);
  await user.click(screen.getByRole("button", { name: en.intake.next }));
}

describe("Conversational intake and deterministic results", () => {
  it("walks a Uttar Pradesh farmer offline to an ELIGIBLE PM-KISAN result", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await renderApp({ route: "/" });

    await user.click(screen.getByRole("button", { name: en.onboarding.cta }));
    await expectQuestion(en.fields.state.question);
    expect(currentLocation()).toBe("/intake");

    // State: Uttar Pradesh is suggested and selected by default.
    expect(screen.getByText(en.intake.progress.replace("{{current}}", "1").replace("{{total}}", "16"))).toBeInTheDocument();
    const upRadio = screen.getByRole("radio", { name: en.stateValues.UP });
    expect(upRadio).toBeChecked();
    const jumpButton = screen.getByRole("button", { name: en.intake.jumpToResults });
    expect(jumpButton).toBeDisabled();
    await user.click(screen.getByRole("button", { name: en.intake.next }));

    // Age 42.
    await expectQuestion(en.fields.age.question);
    await answerNumber(user, en.fields.age.question, "42");
    expect(jumpButton).toBeDisabled();

    // Gender and occupation.
    await expectQuestion(en.fields.gender.question);
    await user.click(screen.getByRole("radio", { name: en.optionValues.male }));

    await expectQuestion(en.fields.occupation.question);
    await user.click(screen.getByRole("radio", { name: en.optionValues.farmer }));

    // Three answers are in: jumping to results is now allowed.
    await expectQuestion(en.fields.ration_card_type.question);
    expect(screen.getByRole("button", { name: en.intake.jumpToResults })).toBeEnabled();

    // Skip optional questions up to the conditional land question.
    await clickSkip(user);
    await expectQuestion(en.fields.annual_income_inr.question);
    await clickSkip(user);
    await expectQuestion(en.fields.annual_income_range.question);
    await clickSkip(user);

    // Land holding 1.2 hectares (asked because occupation is farmer).
    await expectQuestion(en.fields.land_holding_hectares.question);
    expect(screen.getByText(en.intake.progress.replace("{{current}}", "8").replace("{{total}}", "17"))).toBeInTheDocument();
    await answerNumber(user, en.fields.land_holding_hectares.question, "1.2");

    // Skip the remaining optional questions until bank details.
    for (const field of [
      en.fields.area_type.question,
      en.fields.family_size.question,
      en.fields.district.question,
      en.fields.social_category.question,
      en.fields.has_disability.question,
      en.fields.education_level.question,
      en.fields.is_student.question,
    ] as const) {
      await expectQuestion(field);
      await clickSkip(user);
    }

    await expectQuestion(en.fields.has_bank_account.question);
    await user.click(screen.getByRole("radio", { name: en.common.yes }));
    await expectQuestion(en.fields.is_dbt_enabled.question);
    await user.click(screen.getByRole("radio", { name: en.common.yes }));

    // Results are computed in the browser with no network calls.
    expect(await screen.findByRole("heading", { level: 1, name: en.results.title })).toBeInTheDocument();
    expect(currentLocation()).toBe("/results");
    expect(fetchMock).not.toHaveBeenCalled();

    // Summary: three active schemes and their estimated benefit.
    expect(screen.getByText(en.results.summaryActive.replace("{{count}}", "3"))).toBeInTheDocument();
    expect(
      screen.getByText(en.results.activeBreakdown.replace("{{eligible}}", "3").replace("{{likely}}", "0")),
    ).toBeInTheDocument();
    expect(screen.getByText(formatINR(6000, "en"))).toBeInTheDocument();

    // Prominent scam and safety notice.
    expect(screen.getByRole("heading", { level: 2, name: en.results.safetyTitle })).toBeInTheDocument();
    expect(screen.getByText(en.results.safetyBody)).toBeInTheDocument();

    // Grouped sections in the required order.
    const groupHeadings = screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent?.trim());
    const groupOrder = [
      `${en.results.groupEligible} (3)`,
      `${en.results.groupLikely} (0)`,
      `${en.results.groupNeedMore} (4)`,
      `${en.results.groupNotEligible} (13)`,
    ];
    const filteredGroupHeadings = groupHeadings.filter((text): text is string =>
      groupOrder.includes(text ?? ""),
    );
    expect(filteredGroupHeadings).toEqual(groupOrder);

    // PM-KISAN is fully eligible with deterministic reasons.
    const pmKisan = schemeCard("pm-kisan");
    expect(within(pmKisan).getByRole("heading", { level: 3, name: /PM-KISAN/ })).toBeInTheDocument();
    expect(within(pmKisan).getByText(en.results.status.ELIGIBLE)).toBeInTheDocument();
    expect(within(pmKisan).getByText(en.results.confidence.replace("{{percent}}", "100"))).toBeInTheDocument();
    expect(within(pmKisan).getByText(en.results.draftTag)).toBeInTheDocument();
    expect(within(pmKisan).getByText("Applicant is 18 years of age or older.")).toBeInTheDocument();
    expect(within(pmKisan).getByText("Applicant's occupation is recorded as farmer.")).toBeInTheDocument();
    expect(
      within(pmKisan).getByText("Applicant's recorded land holding is greater than zero hectares."),
    ).toBeInTheDocument();
    expect(
      within(pmKisan).getByText("Applicant has a bank account for direct benefit transfer."),
    ).toBeInTheDocument();
    expect(within(pmKisan).queryByText(en.results.whyFailed)).toBeNull();
    expect(within(pmKisan).queryByText(en.results.missingTitle)).toBeNull();
    expect(
      within(pmKisan).getByRole("link", { name: en.results.viewDetails }),
    ).toHaveAttribute("href", "/schemes/pm-kisan");

    // PM-JAY needs more information and links each missing field to focused intake.
    const pmJay = schemeCard("pm-jay");
    expect(within(pmJay).getByText(en.results.status.NEED_MORE_INFO)).toBeInTheDocument();
    const rationLink = within(pmJay).getByRole("link", {
      name: /Ration card: answer this question/,
    });
    expect(rationLink).toHaveAttribute("href", "/intake?focus=ration_card_type");
    expect(
      within(pmJay).getByRole("link", { name: /Area type: answer this question/ }),
    ).toHaveAttribute("href", "/intake?focus=area_type");
    expect(
      within(pmJay).getByRole("link", { name: /Household size: answer this question/ }),
    ).toHaveAttribute("href", "/intake?focus=family_size");
    expect(
      within(pmJay).getByRole("link", { name: /District: answer this question/ }),
    ).toHaveAttribute("href", "/intake?focus=district");

    // Clicking a missing-field chip opens that single question in focus mode.
    await user.click(rationLink);
    expect(currentLocation()).toBe("/intake?focus=ration_card_type");
    await expectQuestion(en.fields.ration_card_type.question);
    expect(screen.getByRole("note")).toHaveTextContent(en.intake.focusBanner);
    expect(
      screen.getByText(en.intake.progress.replace("{{current}}", "5").replace("{{total}}", "17")),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("radio", { name: en.optionValues.PHH }));

    // Answering in focus mode returns straight to the results.
    expect(await screen.findByRole("heading", { level: 1, name: en.results.title })).toBeInTheDocument();
    expect(currentLocation()).toBe("/results");
    const pmJayAfter = schemeCard("pm-jay");
    expect(within(pmJayAfter).queryByRole("link", { name: /Ration card/ })).toBeNull();
    expect(within(pmJayAfter).getByRole("link", { name: /District: answer this question/ })).toBeInTheDocument();
    const postMatric = schemeCard("up-post-matric-scholarship");
    expect(within(postMatric).getByText(en.results.status.NEED_MORE_INFO)).toBeInTheDocument();
    expect(
      within(postMatric).getByRole("link", { name: /Currently a student: answer this question/ }),
    ).toHaveAttribute("href", "/intake?focus=is_student");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("blocks 12-digit identifiers in free text and falls back gracefully offline", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (_input: string, _init: RequestInit) => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);
    await renderApp({ route: "/intake" });
    await expectQuestion(en.fields.state.question);

    const wordsBox = screen.getByLabelText(en.intake.freeTextLabel);
    const addButton = screen.getByRole("button", { name: en.intake.freeTextButton });
    expect(addButton).toBeDisabled();

    await user.type(wordsBox, "My Aadhaar number is 123456789012");
    await user.click(addButton);

    expect(screen.getByRole("alert")).toHaveTextContent(en.intake.freeTextPiiWarning);
    expect(wordsBox).toHaveAttribute("aria-invalid", "true");
    expect(fetchMock).not.toHaveBeenCalled();
    // The warning must not advance or answer the current question.
    expect(screen.getByRole("radio", { name: en.stateValues.UP })).toBeChecked();

    // A safe sentence is sent to the optional helper; when it is unreachable the
    // user gets a friendly notice and the question flow keeps working.
    await user.clear(wordsBox);
    await user.type(wordsBox, "I am 42 years old and a farmer from Uttar Pradesh");
    expect(screen.queryByRole("alert")).toBeNull();
    await user.click(addButton);

    expect(await screen.findByText(en.intake.freeTextOffline)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    expect(call).toBeDefined();
    if (!call) return;
    expect(call[0]).toMatch(/\/api\/v1\/intake\/extract$/);
    expect(call[1].method).toBe("POST");
    expect(JSON.parse(String(call[1].body))).toMatchObject({
      text: "I am 42 years old and a farmer from Uttar Pradesh",
      lang: "en",
    });
  });

  it("supports Back navigation without losing earlier answers", async () => {
    const user = userEvent.setup();
    await renderApp({ route: "/intake" });
    await expectQuestion(en.fields.state.question);
    expect(screen.getByRole("button", { name: en.intake.back })).toBeDisabled();

    await user.click(screen.getByRole("button", { name: en.intake.next }));
    await expectQuestion(en.fields.age.question);
    await answerNumber(user, en.fields.age.question, "42");
    await expectQuestion(en.fields.gender.question);

    await user.click(screen.getByRole("button", { name: en.intake.back }));
    await expectQuestion(en.fields.age.question);
    expect(screen.getByRole("spinbutton", { name: en.fields.age.question })).toHaveValue(42);

    await user.click(screen.getByRole("button", { name: en.intake.back }));
    await expectQuestion(en.fields.state.question);
    expect(screen.getByRole("radio", { name: en.stateValues.UP })).toBeChecked();
  });
});

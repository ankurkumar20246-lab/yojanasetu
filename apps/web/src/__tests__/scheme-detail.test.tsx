import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { AppProviders } from "../App";
import en from "../i18n/locales/en.json";
import { findSchemeById } from "../lib/data";
import { SchemeDetailView } from "../pages/SchemeDetailPage";
import { API_BASE_URL } from "../services/api";
import { FEEDBACK_QUEUE_KEY, readFeedbackQueue } from "../services/feedbackQueue";
import type { Scheme } from "../types/scheme";
import { FARMER_PROFILE, renderApp } from "../test/utils";

function row(helper: HTMLElement, field: string): HTMLElement {
  const found = helper.querySelector<HTMLElement>(`[data-field="${field}"]`);
  if (!found) throw new Error(`Helper row ${field} was not found`);
  return found;
}

function pmKisanScheme(): Scheme {
  const scheme = findSchemeById("pm-kisan");
  if (!scheme) throw new Error("pm-kisan fixture is missing");
  return scheme;
}

describe("Scheme detail page", () => {
  it("shows verified metadata, official links, live status, reasons, and draft disclaimer", async () => {
    await renderApp({ route: "/schemes/pm-kisan", state: { profile: FARMER_PROFILE } });

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
      }),
    ).toBeInTheDocument();

    const lastVerified = screen.getByText("2026-12-28");
    expect(lastVerified.tagName).toBe("TIME");
    expect(lastVerified).toHaveAttribute("datetime", "2026-12-28");

    const sourceLink = screen.getByRole("link", { name: "https://pmkisan.gov.in/" });
    expect(sourceLink).toHaveAttribute("href", "https://pmkisan.gov.in/");
    expect(sourceLink).toHaveAttribute("target", "_blank");
    expect(sourceLink).toHaveAttribute("rel", "noopener noreferrer");

    const officialLink = screen.getByRole("link", { name: en.detail.officialLink });
    expect(officialLink).toHaveAttribute("href", "https://pmkisan.gov.in/");
    expect(officialLink).toHaveAttribute("target", "_blank");
    expect(officialLink).toHaveAttribute("rel", "noopener noreferrer");
    expect(officialLink.getAttribute("href")).toMatch(/^https:\/\/[a-z0-9.-]+\.gov\.in\//);

    expect(screen.getByText(en.detail.draftDisclaimer)).toBeInTheDocument();
    expect(screen.getByText(en.detail.helperNote)).toBeInTheDocument();

    const eligibility = screen.getByRole("region", { name: en.detail.eligibilityTitle });
    expect(within(eligibility).getByText(en.results.status.ELIGIBLE)).toBeInTheDocument();
    expect(within(eligibility).getByText(en.results.confidence.replace("{{percent}}", "100"))).toBeInTheDocument();
    expect(within(eligibility).getByText(en.results.whyPassed)).toBeInTheDocument();
    expect(within(eligibility).getByText("Applicant is 18 years of age or older.")).toBeInTheDocument();
    expect(within(eligibility).queryByText(en.results.whyFailed)).toBeNull();

    // Draft schemes carry no verified phone number, so no misleading tel link is shown.
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
    const official = screen.getByRole("region", { name: en.detail.officialTitle });
    expect(within(official).getByText(pmKisanScheme().helpline)).toBeInTheDocument();
    expect(within(official).getByText(pmKisanScheme().deadlines)).toBeInTheDocument();
    expect(within(official).queryByRole("link", { name: /^Call / })).toBeNull();

    // Documents, online and offline steps render as readable lists.
    expect(screen.getByRole("heading", { level: 2, name: en.detail.documentsTitle })).toBeInTheDocument();
    expect(screen.getByText("Land ownership or cultivation record")).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: en.detail.onlineSteps })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 3, name: en.detail.offlineSteps })).toBeInTheDocument();
  });

  it("renders a dialable tel link when a helpline number is published", () => {
    const scheme: Scheme = { ...pmKisanScheme(), helpline: "1800-123 4567" };
    render(
      <MemoryRouter initialEntries={["/schemes/pm-kisan"]}>
        <AppProviders>
          <SchemeDetailView scheme={scheme} />
        </AppProviders>
      </MemoryRouter>,
    );
    const callLink = screen.getByRole("link", { name: "Call 18001234567" });
    expect(callLink).toHaveAttribute("href", "tel:18001234567");
  });

  it("lists read-only helper answers and copies each field with Copied! feedback", async () => {
    const user = userEvent.setup();
    await renderApp({ route: "/schemes/pm-kisan", state: { profile: FARMER_PROFILE } });

    const helper = screen.getByRole("region", { name: en.detail.helperTitle });
    expect(within(helper).getByText(en.detail.helperNote)).toBeInTheDocument();
    // Read-only: the helper card exposes no inputs, only copy buttons.
    expect(helper.querySelectorAll("input, textarea, select")).toHaveLength(0);

    const expected: ReadonlyArray<readonly [string, string, string]> = [
      ["age", "Age", "42 years"],
      ["occupation", "Occupation", "Farmer"],
      ["land_holding_hectares", "Land holding", "1.2 hectares"],
      ["has_bank_account", "Bank account", "Yes"],
      ["is_dbt_enabled", "Direct Benefit Transfer", "Yes"],
    ];

    for (const [field, label, answer] of expected) {
      const fieldRow = row(helper, field);
      expect(within(fieldRow).getByText(label)).toBeInTheDocument();
      expect(within(fieldRow).getByText(answer)).toBeInTheDocument();
      expect(within(fieldRow).queryByText(en.detail.helperStillNeeded)).toBeNull();
    }

    const ageRow = row(helper, "age");
    await user.click(within(ageRow).getByRole("button", { name: "Copy Age" }));
    expect(await within(ageRow).findByText(en.detail.copied)).toBeInTheDocument();
    expect(within(ageRow).getByRole("status")).toHaveTextContent(en.detail.copied);
    await expect(navigator.clipboard.readText()).resolves.toBe("42 years");

    const occupationRow = row(helper, "occupation");
    await user.click(within(occupationRow).getByRole("button", { name: "Copy Occupation" }));
    expect(await within(occupationRow).findByText(en.detail.copied)).toBeInTheDocument();
    await expect(navigator.clipboard.readText()).resolves.toBe("Farmer");
  });

  it("points unanswered helper rows and missing fields back to focused intake", async () => {
    await renderApp({ route: "/schemes/pm-kisan", state: { profile: {} } });

    const eligibility = screen.getByRole("region", { name: en.detail.eligibilityTitle });
    expect(within(eligibility).getByText(en.results.status.NEED_MORE_INFO)).toBeInTheDocument();
    expect(
      within(eligibility).getByRole("link", { name: /Age: answer this question/ }),
    ).toHaveAttribute("href", "/intake?focus=age");

    const helper = screen.getByRole("region", { name: en.detail.helperTitle });
    const ageRow = row(helper, "age");
    expect(within(ageRow).getByText(en.detail.helperAnswerMissing)).toBeInTheDocument();
    expect(within(ageRow).getByText(en.detail.helperStillNeeded)).toBeInTheDocument();
    expect(within(ageRow).getByRole("link", { name: en.detail.answerQuestion })).toHaveAttribute(
      "href",
      "/intake?focus=age",
    );
    expect(within(ageRow).queryByRole("button", { name: /Copy/ })).toBeNull();
  });

  it("falls back to a local plain-language explanation when the optional service is offline", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (_input: string, _init: RequestInit) => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);
    await renderApp({ route: "/schemes/pm-kisan", state: { profile: FARMER_PROFILE } });

    await user.click(screen.getByRole("button", { name: en.detail.explainButton }));

    expect(await screen.findByText(en.detail.explainOffline)).toBeInTheDocument();
    expect(
      screen.getByText(/Pradhan Mantri Kisan Samman Nidhi \(PM-KISAN\): Eligible\./),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("submits the feedback modal, treats 201 as success, and leaves the queue empty", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (_input: string, _init: RequestInit) => ({
      ok: true,
      status: 201,
      json: async () => ({
        id: "fb-1",
        client_report_id: "client-id",
        scheme_id: "pm-kisan",
        issue_type: "outdated_deadline",
        description: "The deadline shown here is out of date.",
        language: "en",
        status: "pending",
        created_at: "2026-12-28T10:00:00Z",
      }),
    }));
    vi.stubGlobal("fetch", fetchMock);
    await renderApp({ route: "/schemes/pm-kisan", state: { profile: FARMER_PROFILE } });

    await user.click(screen.getByRole("button", { name: en.detail.feedbackButton }));
    const dialog = await screen.findByRole("dialog", { name: en.detail.feedbackTitle });
    await user.selectOptions(
      within(dialog).getByLabelText(en.detail.feedbackIssueLabel),
      "outdated_deadline",
    );
    const description = "The deadline shown here is out of date.";
    await user.type(within(dialog).getByLabelText(en.detail.feedbackDescriptionLabel), description);
    expect(
      within(dialog).getByText(
        en.detail.feedbackCounter
          .replace("{{count}}", String(description.length))
          .replace("{{max}}", "1000"),
      ),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.detail.feedbackSubmit }));

    expect(await screen.findByText(en.detail.feedbackSuccess)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    expect(call).toBeDefined();
    if (!call) return;
    expect(call[0]).toBe(`${API_BASE_URL}/api/v1/feedback`);
    expect(call[1].method).toBe("POST");
    const body: unknown = JSON.parse(String(call[1].body));
    expect(body).toMatchObject({
      scheme_id: "pm-kisan",
      issue_type: "outdated_deadline",
      description: "The deadline shown here is out of date.",
      language: "en",
    });
    expect(body).toHaveProperty("client_report_id");
    expect(await readFeedbackQueue()).toEqual([]);
    expect(localStorage.getItem(FEEDBACK_QUEUE_KEY)).toBeNull();
  });

  it("queues feedback in Dexie when offline and confirms it to the user", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(async (_input: string, _init: RequestInit) => {
      throw new TypeError("Failed to fetch");
    });
    vi.stubGlobal("fetch", fetchMock);
    await renderApp({ route: "/schemes/pm-kisan", state: { profile: FARMER_PROFILE } });

    await user.click(screen.getByRole("button", { name: en.detail.feedbackButton }));
    const dialog = await screen.findByRole("dialog", { name: en.detail.feedbackTitle });
    await user.selectOptions(within(dialog).getByLabelText(en.detail.feedbackIssueLabel), "broken_link");
    await user.type(
      within(dialog).getByLabelText(en.detail.feedbackDescriptionLabel),
      "The link on the portal page does not open.",
    );
    await user.click(within(dialog).getByRole("button", { name: en.detail.feedbackSubmit }));

    expect(await screen.findByText(en.detail.feedbackQueued)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });

    await waitFor(async () => {
      expect(await readFeedbackQueue()).toHaveLength(1);
    });
    const queue = await readFeedbackQueue();
    const first = queue[0];
    expect(first).toBeDefined();
    if (!first) return;
    expect(first).toMatchObject({
      schemeId: "pm-kisan",
      issueType: "broken_link",
      description: "The link on the portal page does not open.",
      language: "en",
      status: "pending",
      syncedAt: null,
    });
    expect(typeof first.clientReportId).toBe("string");
    expect(first.clientReportId.length).toBeGreaterThan(0);
    expect(typeof first.createdAt).toBe("string");
    // The plaintext Phase 3 queue key is never written again.
    expect(localStorage.getItem(FEEDBACK_QUEUE_KEY)).toBeNull();
  });

  it("blocks personal ID numbers in feedback before any request is made", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await renderApp({ route: "/schemes/pm-kisan", state: { profile: FARMER_PROFILE } });

    await user.click(screen.getByRole("button", { name: en.detail.feedbackButton }));
    const dialog = await screen.findByRole("dialog", { name: en.detail.feedbackTitle });
    await user.selectOptions(within(dialog).getByLabelText(en.detail.feedbackIssueLabel), "other");
    await user.type(
      within(dialog).getByLabelText(en.detail.feedbackDescriptionLabel),
      "My Aadhaar is 123456789012 and the amount is wrong.",
    );
    await user.click(within(dialog).getByRole("button", { name: en.detail.feedbackSubmit }));

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(en.detail.feedbackPiiWarning);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(await readFeedbackQueue()).toEqual([]);
  });

  it("shows a clear not-found state for unknown schemes", async () => {
    await renderApp({ route: "/schemes/not-a-real-scheme" });
    expect(screen.getByRole("heading", { level: 1, name: en.detail.notFoundTitle })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: en.detail.goHome })).toHaveAttribute("href", "/");
  });
});

import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../i18n/locales/en.json";
import { answerLocally, UNKNOWN_ANSWER } from "../lib/localQa";
import { API_BASE_URL } from "../services/api";
import { renderApp } from "../test/utils";

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function setNavigatorOnline(value: boolean): void {
  vi.spyOn(window.navigator, "onLine", "get").mockReturnValue(value);
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Grounded scheme Q&A (/ask)", () => {
  it("renders an online cited answer from POST /api/v1/qa", async () => {
    setNavigatorOnline(true);
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        answer: "PM-Kisan provides income support of Rs 6,000 per year.",
        grounded: true,
        citations: [
          {
            scheme_id: "pm-kisan",
            slug: "pm-kisan",
            title: "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
            section: "benefits",
            source_url: "https://pmkisan.gov.in/",
            excerpt: "Income support of Rs 6,000 per year in three instalments.",
          },
        ],
        disclaimer: "Information only - does not decide eligibility.",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/ask" });
    await user.type(
      screen.getByLabelText(en.ask.questionLabel),
      "What income support does PM-Kisan give farmers?",
    );
    await user.click(screen.getByRole("button", { name: en.ask.askButton }));

    expect(
      await screen.findByText("PM-Kisan provides income support of Rs 6,000 per year."),
    ).toBeInTheDocument();
    expect(screen.getByText(en.ask.onlineBadge)).toBeInTheDocument();
    expect(screen.getByText(en.ask.groundedTag)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: en.ask.sourcesHeading }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 4,
        name: "Pradhan Mantri Kisan Samman Nidhi (PM-KISAN)",
      }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: en.ask.openScheme })).toHaveAttribute(
      "href",
      "/schemes/pm-kisan",
    );
    expect(screen.getByRole("link", { name: en.ask.officialSource })).toHaveAttribute(
      "href",
      "https://pmkisan.gov.in/",
    );

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`${API_BASE_URL}/api/v1/qa`);
    const request = fetchMock.mock.calls[0]?.[1];
    expect(request?.method).toBe("POST");
    const requestBody: unknown = JSON.parse(String(request?.body ?? "{}"));
    expect(requestBody).toMatchObject({
      question: "What income support does PM-Kisan give farmers?",
      lang: "en",
    });
  });

  it("shows the ungrounded response when records do not cover the question", async () => {
    setNavigatorOnline(true);
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, {
        answer: UNKNOWN_ANSWER,
        grounded: false,
        citations: [],
        disclaimer: "Information only - does not decide eligibility.",
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/ask" });
    await user.type(screen.getByLabelText(en.ask.questionLabel), "quantum flux capacitor");
    await user.click(screen.getByRole("button", { name: en.ask.askButton }));

    expect(await screen.findByText(UNKNOWN_ANSWER)).toBeInTheDocument();
    expect(screen.getByText(en.ask.unknownTag)).toBeInTheDocument();
    expect(screen.getByText(en.ask.noCitations)).toBeInTheDocument();
    expect(screen.queryByText(en.ask.sourcesHeading)).toBeNull();
  });

  it("falls back to on-device BM25 search and shows offline notice when offline", async () => {
    setNavigatorOnline(false);
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/ask" });
    await user.type(screen.getByLabelText(en.ask.questionLabel), "PM-Kisan income support");
    await user.click(screen.getByRole("button", { name: en.ask.askButton }));

    expect(
      await screen.findByRole("heading", { level: 2, name: en.ask.resultHeading }),
    ).toBeInTheDocument();
    expect(screen.getByText(en.ask.offlineBadge)).toBeInTheDocument();
    expect(screen.getByText(en.ask.offlineNotice)).toBeInTheDocument();
    expect(screen.getByText(en.ask.groundedTag)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: en.ask.sourcesHeading }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: en.ask.openScheme }).length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("falls back locally when the optional service is unreachable", async () => {
    setNavigatorOnline(true);
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockRejectedValue(new TypeError("Failed to fetch"));
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/ask" });
    await user.type(screen.getByLabelText(en.ask.questionLabel), "PM-Kisan income support");
    await user.click(screen.getByRole("button", { name: en.ask.askButton }));

    expect(await screen.findByText(en.ask.offlineNotice)).toBeInTheDocument();
    expect(screen.getByText(en.ask.offlineBadge)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("blocks questions containing identifier numbers before any lookup", async () => {
    setNavigatorOnline(true);
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/ask" });
    await user.type(
      screen.getByLabelText(en.ask.questionLabel),
      "Check my Aadhaar 1234 5678 9012 for PM-Kisan",
    );
    await user.click(screen.getByRole("button", { name: en.ask.askButton }));

    expect(await screen.findByRole("alert")).toHaveTextContent(en.ask.piiWarning);
    expect(screen.queryByRole("heading", { level: 2, name: en.ask.resultHeading })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns grounded: false for questions outside the bundled scheme records", () => {
    const result = answerLocally("quantum flux capacitor", { lang: "en" });
    expect(result.grounded).toBe(false);
    expect(result.citations).toEqual([]);
    expect(result.answer).toBe(UNKNOWN_ANSWER);
  });
});

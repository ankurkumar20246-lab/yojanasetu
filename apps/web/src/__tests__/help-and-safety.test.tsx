import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../i18n/locales/en.json";
import { API_BASE_URL } from "../services/api";
import { enqueueFeedback, markFeedbackSynced } from "../services/feedbackQueue";
import { bundledHelpCenters } from "../services/help";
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

describe("Nearby Help, Scam Safety and Reports", () => {
  it("uses the mocked online API when reachable", async () => {
    setNavigatorOnline(true);
    const remoteCenter = {
      id: "remote-csc-1",
      name: "Remote Test Common Service Centre",
      center_type: "csc",
      state: "UP",
      district: "Lucknow",
      address: "1 Test Road",
      helpline: "1800000000",
      maps_url: "https://www.google.com/maps/search/?api=1&query=test",
      services_note: "Serves test area.",
      needs_verification: false,
    };
    const fetchMock = vi.fn().mockResolvedValue(
      jsonResponse(200, { help_centers: [remoteCenter], total: 1 }),
    );
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/help" });

    expect(await screen.findByText(remoteCenter.name)).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalled();
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`${API_BASE_URL}/api/v1/help-centers`);
    expect(screen.queryByText(en.help.offlineBadge)).toBeNull();
  });

  it("falls back to the bundled offline directory when the API fails", async () => {
    setNavigatorOnline(true);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));

    await renderApp({ route: "/help" });

    expect(await screen.findByText(en.help.offlineBadge)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 3, name: "UP CM Helpline 1076" }),
    ).toBeInTheDocument();
    expect(bundledHelpCenters).toHaveLength(7);
  });

  it("filters by district and center type, and renders tel and Maps links", async () => {
    setNavigatorOnline(false);
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await renderApp({ route: "/help" });

    expect(
      await screen.findByRole("heading", { level: 3, name: "District Social Welfare Office, Lucknow" }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("District Social Welfare Office, Varanasi").length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(en.help.filterDistrict), {
      target: { value: "Varanasi" },
    });
    expect(screen.getByText("District Social Welfare Office, Varanasi")).toBeInTheDocument();
    expect(screen.queryByText("District Social Welfare Office, Lucknow")).toBeNull();

    fireEvent.change(screen.getByLabelText(en.help.filterDistrict), {
      target: { value: "" },
    });
    fireEvent.change(screen.getByLabelText(en.help.filterType), {
      target: { value: "helpline" },
    });
    expect(
      screen.getByRole("heading", { level: 3, name: "UP CM Helpline 1076" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("District Social Welfare Office, Lucknow")).toBeNull();

    const helplineCard = screen
      .getByRole("heading", { level: 3, name: "UP CM Helpline 1076" })
      .closest("article");
    expect(helplineCard).not.toBeNull();
    if (helplineCard) {
      const phoneLink = within(helplineCard).getByRole("link", {
        name: en.help.call.replace("{{number}}", "1076"),
      });
      expect(phoneLink).toHaveAttribute("href", "tel:1076");
      const mapsLink = within(helplineCard).getByRole("link", { name: en.help.openMaps });
      expect(mapsLink).toHaveAttribute("target", "_blank");
      expect(mapsLink).toHaveAttribute("rel", "noopener noreferrer");
    }
  });

  it("shows scam safety guidance, the 1930 link, and queued report statuses", async () => {
    setNavigatorOnline(false);
    await enqueueFeedback({
      client_report_id: "queued-pending",
      scheme_id: "pm-kisan",
      issue_type: "broken_link",
      description: "A portal link does not open.",
      language: "en",
    });
    await enqueueFeedback({
      client_report_id: "queued-synced",
      scheme_id: "pm-jay",
      issue_type: "wrong_amount",
      description: "The amount may have changed.",
      language: "en",
    });
    await markFeedbackSynced("queued-synced");

    await renderApp({ route: "/help" });

    expect(screen.getByRole("heading", { level: 2, name: en.help.scamHeading })).toBeInTheDocument();
    const cyberLink = screen.getByRole("link", {
      name: new RegExp(en.help.cyberHelpline),
    });
    expect(cyberLink).toHaveAttribute("href", "tel:1930");
    expect(screen.getByRole("link", { name: en.help.cyberPortal })).toHaveAttribute(
      "href",
      "https://cybercrime.gov.in/",
    );

    await waitFor(() => {
      expect(screen.getByText(en.help.reportStatus.pending)).toBeInTheDocument();
      expect(screen.getByText(en.help.reportStatus.synced)).toBeInTheDocument();
    });
  });
});

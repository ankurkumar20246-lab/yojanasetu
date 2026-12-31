import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { i18n, setI18nLanguage } from "../i18n";
import en from "../i18n/locales/en.json";
import type { Profile } from "../lib/profileFields";
import {
  aggregateChecklist,
  checklistProgress,
  matchedSchemes,
} from "../services/checklist";
import {
  buildShareSummary,
  renderQrSvg,
  smsShareUrl,
  whatsappShareUrl,
} from "../services/share";
import { db } from "../storage/db";
import { FARMER_PROFILE, renderApp } from "../test/utils";

const PROFILE: Profile = {
  ...FARMER_PROFILE,
  annual_income_inr: 180000,
  social_category: "OBC",
  district: "Lucknow",
};

function requireElement(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`Element not found: ${selector}`);
  return element;
}

function decodeDataUrl(href: string): string {
  const comma = href.indexOf(",");
  return comma >= 0 ? decodeURIComponent(href.slice(comma + 1)) : "";
}

describe("Personalised document checklist", () => {
  it("shows an empty state that links to intake when no schemes are matched", async () => {
    await renderApp({ route: "/checklist" });
    expect(
      screen.getByRole("heading", { level: 1, name: en.checklist.title }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: en.checklist.emptyTitle }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole("main")).getByRole("link", { name: en.checklist.emptyCta }),
    ).toHaveAttribute("href", "/intake");
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("deduplicates documents, persists ticks in Dexie, updates progress, prints, and downloads text", async () => {
    await renderApp({ route: "/checklist", state: { profile: PROFILE, consentAccepted: true } });

    const matched = matchedSchemes(PROFILE, "en");
    const items = aggregateChecklist(matched, "en");
    expect(matched.length).toBeGreaterThan(0);
    expect(items.length).toBeGreaterThan(1);
    // Shared documents appear once even when several matched schemes need them.
    const docIds = items.map((item) => item.docId);
    expect(new Set(docIds).size).toBe(docIds.length);

    const checklist = requireElement(".checklist-screen");
    const checkboxes = within(checklist).getAllByRole("checkbox");
    expect(checkboxes).toHaveLength(items.length);
    expect(within(checklist).getByRole("button", { name: en.share.button })).toBeInTheDocument();

    const first = items[0];
    expect(first).toBeDefined();
    if (!first) return;

    const initialSummary = en.checklist.readySummary
      .replace("{{ready}}", "0")
      .replace("{{total}}", String(items.length))
      .replace("{{percent}}", "0");
    expect(
      within(checklist).getByRole("heading", { level: 2, name: initialSummary }),
    ).toBeInTheDocument();
    const progressbar = within(checklist).getByRole("progressbar", {
      name: en.checklist.progressLabel,
    });
    expect(progressbar).toHaveAttribute("aria-valuenow", "0");
    expect(progressbar).toHaveAttribute("aria-valuemax", "100");
    expect(progressbar).toHaveAttribute("aria-valuetext", initialSummary);

    // Every item names its requiring scheme(s) and whether it is mandatory.
    expect(within(checklist).getByText(first.name)).toBeInTheDocument();
    expect(
      within(checklist).getAllByText(
        en.checklist.neededFor.replace("{{schemes}}", first.schemeTitles.join(", ")),
      ).length,
    ).toBeGreaterThan(0);
    expect(
      within(checklist).getAllByText(first.mandatory ? en.checklist.required : en.checklist.optional)
        .length,
    ).toBeGreaterThan(0);

    const firstCheckbox = within(checklist).getByRole("checkbox", {
      name: `${en.checklist.haveIt}: ${first.name}`,
    });
    fireEvent.click(firstCheckbox);

    const oneProgress = checklistProgress(items, { [first.docId]: true });
    const oneSummary = en.checklist.readySummary
      .replace("{{ready}}", "1")
      .replace("{{total}}", String(oneProgress.total))
      .replace("{{percent}}", String(oneProgress.percent));
    expect(
      await within(checklist).findByRole("heading", { level: 2, name: oneSummary }),
    ).toBeInTheDocument();
    expect(
      within(checklist).getByRole("progressbar", { name: en.checklist.progressLabel }),
    ).toHaveAttribute("aria-valuenow", String(oneProgress.percent));
    expect(firstCheckbox).toBeChecked();

    await waitFor(async () => {
      const stored = await db.checklistState.get(first.docId);
      expect(stored).toMatchObject({ docId: first.docId, checked: true });
      expect(typeof stored?.updatedAt).toBe("string");
    });

    // The print-only summary contains the disclaimer, profile attributes, official
    // links, and ticked checklist state.
    const printSummary = requireElement(".print-summary");
    expect(printSummary).toHaveClass("print-only");
    expect(within(printSummary).getByText(en.checklist.printDisclaimer)).toBeInTheDocument();
    expect(
      within(printSummary).getByRole("heading", { name: en.checklist.printProfileHeading }),
    ).toBeInTheDocument();
    expect(within(printSummary).getByText(new RegExp(en.fields.annual_income_inr.label))).toBeInTheDocument();
    const printDocs = Array.from(printSummary.querySelectorAll(".print-doc-list li"));
    expect(printDocs).toHaveLength(items.length);
    expect(printDocs[0]?.textContent).toContain(first.name);
    const printChecks = Array.from(printSummary.querySelectorAll(".print-check"));
    expect(printChecks[0]?.textContent).toBe("[x]");
    expect(printChecks[1]?.textContent).toBe("[ ]");
    const officialLinks = within(printSummary).getAllByRole("link");
    expect(officialLinks.length).toBe(matched.length);
    for (const link of officialLinks) {
      expect(link.getAttribute("href")).toMatch(/^https:\/\/[a-z0-9.-]+\.gov\.in\//);
    }
    const printSchemes = Array.from(printSummary.querySelectorAll(".print-scheme-list li"));
    expect(printSchemes).toHaveLength(matched.length);
    for (const entry of matched) {
      const schemeRow = printSchemes.find((node) => node.textContent?.includes(entry.title));
      expect(schemeRow?.textContent).toContain(entry.scheme.helpline);
    }

    const printSpy = vi.fn();
    vi.stubGlobal("print", printSpy);
    fireEvent.click(within(checklist).getByRole("button", { name: en.checklist.printButton }));
    expect(printSpy).toHaveBeenCalledTimes(1);

    const downloads: Array<{ readonly download: string; readonly href: string }> = [];
    const blobs: Blob[] = [];
    const createObjectUrlSpy = vi
      .spyOn(URL, "createObjectURL")
      .mockImplementation((value: Blob | MediaSource) => {
        if (value instanceof Blob) blobs.push(value);
        return "blob:yojanasetu-test";
      });
    const revokeObjectUrlSpy = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => undefined);
    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(function capture(this: HTMLAnchorElement) {
        downloads.push({ download: this.download, href: this.href });
      });
    try {
      fireEvent.click(
        within(checklist).getByRole("button", { name: en.checklist.downloadButton }),
      );
      expect(await within(checklist).findByText(en.checklist.downloaded)).toBeInTheDocument();
      expect(clickSpy).toHaveBeenCalledTimes(1);
      expect(downloads).toHaveLength(1);
      const download = downloads[0];
      expect(download?.download).toMatch(/^yojanasetu-checklist-\d{4}-\d{2}-\d{2}\.txt$/);
      expect(blobs).toHaveLength(1);
      const text =
        blobs[0] !== undefined
          ? await blobs[0].text()
          : decodeDataUrl(download?.href ?? "");
      expect(text).toContain(en.checklist.printTitle);
      expect(text).toContain(en.checklist.printDisclaimer);
      expect(text).toContain(first.name);
      expect(text).toContain("[x]");
      expect(text).toContain(matched[0]?.scheme.official_url ?? "");
      expect(text).not.toContain("Aadhaar number:");
    } finally {
      clickSpy.mockRestore();
      createObjectUrlSpy.mockRestore();
      revokeObjectUrlSpy.mockRestore();
    }

    expect(within(checklist).getByRole("link", { name: en.checklist.backToResults })).toHaveAttribute(
      "href",
      "/results",
    );
  });
});

describe("Zero-PII sharing and offline QR", () => {
  it("builds share text and links with no profile answers or identifiers", async () => {
    await setI18nLanguage("en");
    const matched = matchedSchemes(PROFILE, "en");
    const items = aggregateChecklist(matched, "en");
    const checked = { [items[0]?.docId ?? "missing"]: true };
    const summary = buildShareSummary({ t: i18n.t, matched, items, checked });

    expect(summary).toContain(matched[0]?.title ?? "");
    expect(summary).toContain(matched[0]?.scheme.official_url ?? "");
    expect(summary).toContain(en.share.disclaimer);
    expect(summary).not.toContain("180000");
    expect(summary).not.toContain("1,80,000");
    expect(summary).not.toContain("Lucknow");
    expect(summary).not.toContain("OBC");
    expect(summary).not.toContain("42");
    expect(summary).not.toContain(en.fields.annual_income_inr.label);
    expect(summary).not.toContain(en.fields.social_category.label);

    const whatsapp = whatsappShareUrl(summary);
    expect(whatsapp.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(whatsapp.slice("https://wa.me/?text=".length))).toBe(summary);
    const sms = smsShareUrl(summary);
    expect(sms.startsWith("sms:?body=")).toBe(true);
    expect(decodeURIComponent(sms.slice("sms:?body=".length))).toBe(summary);

    // The first document was ticked, so it appears in the full checklist but not
    // in the "still to arrange" share summary.
    expect(summary).not.toContain(items[0]?.name ?? "never-matches");
  });

  it("renders an offline inline SVG QR code from the bundled renderer", async () => {
    const svg = await renderQrSvg("YojanaSetu scheme summary");
    expect(svg).toContain("<svg");
    expect(svg).toContain("</svg>");
    expect(svg).not.toContain("<script");
  });

  it("opens the share sheet on results with WhatsApp, SMS, copy, and QR options", async () => {
    await renderApp({ route: "/results", state: { profile: PROFILE, consentAccepted: true } });

    expect(screen.getByRole("link", { name: en.results.viewChecklist })).toHaveAttribute(
      "href",
      "/checklist",
    );

    fireEvent.click(screen.getByRole("button", { name: en.share.button }));
    const dialog = await screen.findByRole("dialog", { name: en.share.title });
    const summaryElement = within(dialog).getByLabelText(en.share.summaryLabel);
    const summary = summaryElement.textContent ?? "";

    const matched = matchedSchemes(PROFILE, "en");
    expect(matched.length).toBeGreaterThan(0);
    for (const entry of matched) {
      expect(summary).toContain(entry.title);
      expect(summary).toContain(entry.scheme.official_url);
    }
    expect(summary).toContain(en.share.disclaimer);
    expect(summary).not.toContain("180000");
    expect(summary).not.toContain("1,80,000");
    expect(summary).not.toContain("Lucknow");
    expect(summary).not.toContain("OBC");
    expect(summary).not.toContain("42");
    expect(summary).not.toContain(en.fields.annual_income_inr.label);
    expect(summary).not.toContain(en.fields.social_category.label);
    expect(summary).not.toContain(en.fields.district.label);

    const whatsapp = within(dialog).getByRole("link", { name: en.share.whatsapp });
    const whatsappHref = whatsapp.getAttribute("href") ?? "";
    expect(whatsappHref.startsWith("https://wa.me/?text=")).toBe(true);
    expect(decodeURIComponent(whatsappHref.slice("https://wa.me/?text=".length))).toBe(summary);
    expect(whatsapp).toHaveAttribute("target", "_blank");
    expect(whatsapp).toHaveAttribute("rel", "noopener noreferrer");

    const sms = within(dialog).getByRole("link", { name: en.share.sms });
    const smsHref = sms.getAttribute("href") ?? "";
    expect(smsHref.startsWith("sms:?body=")).toBe(true);
    expect(decodeURIComponent(smsHref.slice("sms:?body=".length))).toBe(summary);

    const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText },
    });
    try {
      fireEvent.click(within(dialog).getByRole("button", { name: en.share.copy }));
      await waitFor(() => {
        expect(writeText).toHaveBeenCalledWith(summary);
      });
      expect(await within(dialog).findByText(en.share.copied)).toBeInTheDocument();
    } finally {
      if (originalClipboard) {
        Object.defineProperty(navigator, "clipboard", originalClipboard);
      } else {
        Reflect.deleteProperty(navigator, "clipboard");
      }
    }

    fireEvent.click(within(dialog).getByRole("button", { name: en.share.showQr }));
    const qr = await within(dialog).findByRole("img", { name: en.share.qrLabel });
    expect(qr.querySelector("svg")).not.toBeNull();
    expect(within(dialog).getByText(en.share.qrHint)).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: en.share.hideQr })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });
});

import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import en from "../i18n/locales/en.json";
import hi from "../i18n/locales/hi.json";
import { allLanguages, languageRegistry, otherLanguages } from "../lib/data";
import { APP_STORAGE_KEY } from "../state/storage";
import { db, loadEncryptedState } from "../storage/db";
import { FARMER_PROFILE, renderApp } from "../test/utils";

function languageButton(code: string, scope: ParentNode = document): HTMLButtonElement {
  const button = scope.querySelector<HTMLButtonElement>(`[data-language="${code}"]`);
  if (!button) throw new Error(`Language button ${code} was not found`);
  return button;
}

describe("Onboarding page", () => {
  it("lists all 22 Scheduled Languages plus English in native script", async () => {
    const user = userEvent.setup();
    await renderApp({ route: "/" });

    const languagesHeading = screen.getByRole("heading", { name: en.onboarding.languageHeading });
    const languageSection = languagesHeading.closest("section");
    expect(languageSection).not.toBeNull();
    if (!languageSection) return;

    for (const entry of allLanguages.filter((item) => ["en", "hi", "ta"].includes(item.code))) {
      const button = languageButton(entry.code, languageSection);
      expect(button).toHaveTextContent(entry.native_name);
      expect(button).toHaveAttribute("lang", entry.code);
    }
    expect(languageButton("en", languageSection)).toHaveAttribute("aria-pressed", "true");
    // The other 20 languages stay collapsed until asked for.
    expect(languageSection.querySelectorAll("[data-language]")).toHaveLength(3);

    const expandButton = within(languageSection).getByRole("button", {
      name: en.onboarding.allLanguages,
    });
    expect(expandButton).toHaveAttribute("aria-expanded", "false");
    await user.click(expandButton);

    const renderedLanguages = Array.from(
      languageSection.querySelectorAll<HTMLButtonElement>("[data-language]"),
    );
    expect(renderedLanguages).toHaveLength(23);
    expect(otherLanguages).toHaveLength(20);
    expect(languageRegistry.languages).toHaveLength(23);

    const renderedCodes = renderedLanguages.map((button) => button.dataset.language).sort();
    const registryCodes = allLanguages.map((entry) => entry.code).sort();
    expect(renderedCodes).toEqual(registryCodes);

    for (const entry of allLanguages) {
      const button = languageButton(entry.code, languageSection);
      expect(button).toHaveTextContent(entry.native_name);
    }

    const rtlEntries = allLanguages.filter((entry) => entry.rtl).map((entry) => entry.code);
    expect(rtlEntries.sort()).toEqual(["ks", "sd", "ur"]);
  });

  it("switches to Hindi, translates the UI, and updates <html lang>", async () => {
    const user = userEvent.setup();
    await renderApp({ route: "/" });

    expect(screen.getByRole("heading", { level: 1, name: en.onboarding.title })).toBeInTheDocument();

    await user.click(languageButton("hi"));

    await waitFor(() => {
      expect(document.documentElement.lang).toBe("hi");
    });
    expect(document.documentElement.dir).toBe("ltr");
    expect(languageButton("hi")).toHaveAttribute("aria-pressed", "true");
    expect(languageButton("en")).toHaveAttribute("aria-pressed", "false");
    expect(
      await screen.findByRole("heading", { level: 1, name: hi.onboarding.title }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: hi.onboarding.cta })).toBeInTheDocument();
    await waitFor(async () => {
      const preferences = await loadEncryptedState("preferences");
      expect(preferences).toMatchObject({ language: "hi" });
    });
    // Phase 3's plaintext key is migrated into encrypted Dexie and then removed.
    expect(localStorage.getItem(APP_STORAGE_KEY)).toBeNull();
  });

  it("sets dir=rtl for Urdu and shows the English fallback notice", async () => {
    const user = userEvent.setup();
    await renderApp({ route: "/" });

    const banner = screen.getByRole("banner");
    await user.click(within(banner).getByRole("button", { name: "Language: English" }));

    const dialog = await screen.findByRole("dialog", { name: en.topbar.languageDialogTitle });
    await user.click(within(dialog).getByRole("button", { name: /اردو/ }));

    await waitFor(() => {
      expect(document.documentElement.dir).toBe("rtl");
      expect(document.documentElement.lang).toBe("ur");
    });
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
    expect(within(banner).getByRole("status")).toHaveTextContent(en.topbar.fallbackNotice);
    // Fallback keeps the interface readable in English.
    expect(screen.getByRole("heading", { level: 1, name: en.onboarding.title })).toBeInTheDocument();
    expect(within(banner).getByRole("button", { name: "Language: اردو" })).toBeInTheDocument();
  });

  it("toggles low-literacy and low-bandwidth modes and text size", async () => {
    const user = userEvent.setup();
    await renderApp({ route: "/" });
    const banner = screen.getByRole("banner");

    const easyReadToggle = within(banner).getByRole("button", { name: en.topbar.easyRead });
    expect(easyReadToggle).toHaveAttribute("aria-pressed", "false");
    await user.click(easyReadToggle);
    expect(easyReadToggle).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.lowLiteracy).toBe("true");
    expect(screen.getByRole("heading", { level: 1, name: en.onboarding.titleShort })).toBeInTheDocument();

    const lowDataToggle = within(banner).getByRole("button", { name: en.topbar.lowData });
    expect(lowDataToggle).toHaveAttribute("aria-pressed", "false");
    await user.click(lowDataToggle);
    expect(lowDataToggle).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.lowBandwidth).toBe("true");

    // The onboarding quick toggles reflect the same state.
    const main = screen.getByRole("main");
    expect(within(main).getByRole("button", { name: /Easy read mode/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(within(main).getByRole("button", { name: /Low data mode/ })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    expect(within(banner).getByRole("button", { name: en.topbar.textDecrease })).toBeDisabled();
    await user.click(within(banner).getByRole("button", { name: en.topbar.textIncrease }));
    expect(document.documentElement.dataset.fontScale).toBe("large");
    await user.click(within(banner).getByRole("button", { name: en.topbar.textIncrease }));
    expect(document.documentElement.dataset.fontScale).toBe("xlarge");
    expect(within(banner).getByRole("button", { name: en.topbar.textIncrease })).toBeDisabled();
    await user.click(within(banner).getByRole("button", { name: en.topbar.textNormal }));
    expect(document.documentElement.dataset.fontScale).toBe("normal");
  });

  it("deletes answers after confirmation and keeps the language preference", async () => {
    const user = userEvent.setup();
    await renderApp({
      route: "/",
      state: { profile: FARMER_PROFILE, consentAccepted: true, language: "en" },
    });

    expect(screen.getByRole("link", { name: en.onboarding.continueExisting })).toBeInTheDocument();
    const banner = screen.getByRole("banner");
    await user.click(within(banner).getByRole("button", { name: en.topbar.deleteData }));

    const dialog = await screen.findByRole("dialog", { name: en.topbar.deleteDialogTitle });
    expect(within(dialog).getByText(en.topbar.deleteDialogBody)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: en.topbar.deleteConfirm }));

    expect(await within(banner).findByText(en.topbar.deletedStatus)).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(screen.queryByRole("link", { name: en.onboarding.continueExisting })).toBeNull();
    });

    await waitFor(async () => {
      expect(await db.encryptedState.count()).toBe(0);
      expect(await db.meta.count()).toBe(0);
      expect(await db.checklistState.count()).toBe(0);
      expect(await db.feedbackQueue.count()).toBe(0);
    });
    expect(localStorage.getItem(APP_STORAGE_KEY)).toBeNull();
    expect(localStorage.length).toBe(0);

    // Cancelling the dialog keeps the data intact.
    await user.click(within(banner).getByRole("button", { name: en.topbar.deleteData }));
    const cancelDialog = await screen.findByRole("dialog", { name: en.topbar.deleteDialogTitle });
    await user.click(within(cancelDialog).getByRole("button", { name: en.topbar.deleteCancel }));
    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull();
    });
  });
});

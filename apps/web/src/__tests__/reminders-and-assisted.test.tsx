import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import en from "../i18n/locales/en.json";
import {
  addDaysToDateKey,
  buildReminderIcs,
  localDateKey,
} from "../services/reminders";
import { db } from "../storage/db";
import { currentLocation, renderApp } from "../test/utils";

function installNotificationMock(
  initialPermission: NotificationPermission,
  requestedPermission: NotificationPermission = initialPermission,
) {
  const instances: Array<{ title: string; options?: NotificationOptions }> = [];
  const requestPermission = vi.fn().mockResolvedValue(requestedPermission);
  class MockNotification {
    static permission: NotificationPermission = initialPermission;
    static requestPermission = requestPermission;
    constructor(title: string, options?: NotificationOptions) {
      instances.push({ title, options });
    }
  }
  vi.stubGlobal("Notification", MockNotification);
  return { instances, requestPermission, MockNotification };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("Reminders", () => {
  it("creates and persists a reminder, shows Due Soon, and offers a valid RFC 5545 .ics", async () => {
    const user = userEvent.setup();
    await renderApp({
      route: "/reminders?scheme=pm-kisan&title=PM-KISAN",
    });

    expect(screen.getByLabelText(en.reminders.schemeSlugLabel)).toHaveValue("pm-kisan");
    expect(screen.getByLabelText(en.reminders.schemeTitleLabel)).toHaveValue("PM-KISAN");

    const dueDate = addDaysToDateKey(localDateKey(), 2);
    fireEvent.change(screen.getByLabelText(en.reminders.dueDateLabel), {
      target: { value: dueDate },
    });
    await user.type(screen.getByLabelText(en.reminders.noteLabel), "Keep land record ready");
    await user.click(screen.getByRole("button", { name: en.reminders.saveButton }));

    expect(await screen.findByText(en.reminders.saved)).toBeInTheDocument();
    await waitFor(async () => {
      expect(await db.reminders.count()).toBe(1);
    });
    const rows = await db.reminders.toArray();
    expect(rows[0]).toMatchObject({
      schemeSlug: "pm-kisan",
      schemeTitle: "PM-KISAN",
      dueDate,
      note: "Keep land record ready",
      enabled: true,
      lastNotifiedAt: null,
    });

    const dueBanner = await screen.findByRole("status", { name: en.reminders.dueSoonHeading });
    expect(within(dueBanner).getByText("PM-KISAN")).toBeInTheDocument();
    expect(dueBanner).toHaveTextContent(dueDate);
    expect(dueBanner).toHaveTextContent(en.reminders.dueSoonHeading);

    const ics = buildReminderIcs(rows[0]!, new Date("2026-12-30T10:00:00.000Z"));
    expect(ics.startsWith("BEGIN:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain("VERSION:2.0");
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("END:VEVENT");
    expect(ics.endsWith("END:VCALENDAR\r\n")).toBe(true);
    expect(ics).toContain(`DTSTART;VALUE=DATE:${dueDate.replace(/-/g, "")}`);
    expect(ics).toContain(`UID:${rows[0]!.id}@yojanasetu.local`);
    expect(ics).toContain("DESCRIPTION:Keep land record ready");
    expect(screen.getByRole("button", { name: en.reminders.downloadIcs })).toBeInTheDocument();
  });

  it("never asks for notification permission automatically and handles denied permission", async () => {
    const user = userEvent.setup();
    const mock = installNotificationMock("default", "denied");
    await renderApp({ route: "/reminders" });

    expect(mock.requestPermission).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: en.reminders.enableNotifications }));
    expect(mock.requestPermission).toHaveBeenCalledTimes(1);
    expect(await screen.findByText(en.reminders.notificationsDenied)).toBeInTheDocument();
  });

  it("degrades with zero errors when browser notifications are unsupported", async () => {
    const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, "Notification");
    try {
      Reflect.deleteProperty(globalThis, "Notification");
      await renderApp({ route: "/reminders" });
      expect(screen.getByRole("button", { name: en.reminders.enableNotifications })).toBeDisabled();
      expect(screen.queryByText(en.reminders.notificationsEnabled)).toBeNull();
      expect(screen.getByRole("heading", { level: 1, name: en.reminders.title })).toBeInTheDocument();
    } finally {
      if (originalDescriptor) {
        Object.defineProperty(globalThis, "Notification", originalDescriptor);
      }
    }
  });

  it("fires native notifications only when permission is granted and not already notified today", async () => {
    const mock = installNotificationMock("granted", "granted");
    const dueDate = addDaysToDateKey(localDateKey(), 1);
    await renderApp({ route: "/reminders" });
    fireEvent.change(screen.getByLabelText(en.reminders.schemeSlugLabel), {
      target: { value: "pm-kisan" },
    });
    fireEvent.change(screen.getByLabelText(en.reminders.schemeTitleLabel), {
      target: { value: "PM-KISAN" },
    });
    fireEvent.change(screen.getByLabelText(en.reminders.dueDateLabel), {
      target: { value: dueDate },
    });
    fireEvent.click(screen.getByRole("button", { name: en.reminders.saveButton }));

    await waitFor(() => {
      expect(mock.instances).toHaveLength(1);
    });
    expect(mock.instances[0]?.title).toBe("PM-KISAN");
    expect(mock.requestPermission).not.toHaveBeenCalled();
    await waitFor(async () => {
      const rows = await db.reminders.toArray();
      expect(rows[0]?.lastNotifiedAt).not.toBeNull();
    });
  });
});

describe("Assisted CSC Mode", () => {
  it("toggles on from the top bar, shows the exact banner, and keeps all citizen data in memory only", async () => {
    const user = userEvent.setup();
    await renderApp({ route: "/intake?focus=age" });

    // Wait for the normal-mode boot persistence pass to settle before installing
    // write spies; otherwise the empty initial state can race the Assisted toggle.
    await waitFor(async () => {
      expect(await db.encryptedState.count()).toBe(5);
    });

    const dataWrites = [
      vi.spyOn(db.encryptedState, "put"),
      vi.spyOn(db.meta, "put"),
      vi.spyOn(db.reminders, "put"),
      vi.spyOn(db.checklistState, "put"),
      vi.spyOn(db.feedbackQueue, "put"),
    ];

    const banner = screen.getByRole("banner");
    await user.click(
      within(banner).getByRole("button", { name: en.assisted.modeLabel }),
    );

    // Change accessibility preferences while Assisted Mode is active.
    await user.click(screen.getByRole("button", { name: en.topbar.textIncrease }));
    await user.click(screen.getByRole("button", { name: /Easy read|Easy-read/i }));
    await user.click(screen.getByRole("button", { name: en.topbar.lowData }));
    expect(document.documentElement.dataset.fontScale).toBe("large");
    expect(document.documentElement.dataset.lowLiteracy).toBe("true");
    expect(document.documentElement.dataset.lowBandwidth).toBe("true");

    expect(screen.getByText(en.assisted.banner)).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: en.assisted.nextCitizen }),
    ).toBeInTheDocument();

    const ageInput = await screen.findByLabelText(en.fields.age.question);
    await user.type(ageInput, "42");
    await user.click(screen.getByRole("button", { name: en.intake.next }));

    await user.click(
      within(screen.getByRole("banner")).getByRole("link", { name: en.topbar.remindersLink }),
    );
    expect(await screen.findByRole("heading", { level: 1, name: en.reminders.title })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(en.reminders.schemeSlugLabel), {
      target: { value: "pm-kisan" },
    });
    fireEvent.change(screen.getByLabelText(en.reminders.schemeTitleLabel), {
      target: { value: "PM-KISAN" },
    });
    fireEvent.change(screen.getByLabelText(en.reminders.dueDateLabel), {
      target: { value: addDaysToDateKey(localDateKey(), 1) },
    });
    fireEvent.click(screen.getByRole("button", { name: en.reminders.saveButton }));

    expect(
      await screen.findByRole("heading", { level: 3, name: "PM-KISAN" }),
    ).toBeInTheDocument();
    expect(screen.getByText(en.reminders.assistedClearNotice)).toBeInTheDocument();
    expect(screen.getByText(en.reminders.dueSoonHeading)).toBeInTheDocument();

    for (const spy of dataWrites) expect(spy).not.toHaveBeenCalled();
    expect(await db.encryptedState.count()).toBe(0);
    expect(await db.meta.count()).toBe(0);
    expect(await db.reminders.count()).toBe(0);
    expect(localStorage.length).toBe(0);

    await user.click(screen.getByRole("button", { name: en.assisted.nextCitizen }));
    expect(currentLocation()).toBe("/intake");
    expect(screen.queryByText("PM-KISAN")).toBeNull();
    expect(screen.getByText(en.assisted.banner)).toBeInTheDocument();
    expect(screen.queryByText(en.reminders.dueSoonHeading)).toBeNull();
    expect(localStorage.length).toBe(0);
    // Language, font scale, and accessibility modes survive the reset.
    expect(document.documentElement.lang).toBe("en");
    expect(document.documentElement.dataset.fontScale).toBe("large");
    expect(document.documentElement.dataset.lowLiteracy).toBe("true");
    expect(document.documentElement.dataset.lowBandwidth).toBe("true");
  });
});

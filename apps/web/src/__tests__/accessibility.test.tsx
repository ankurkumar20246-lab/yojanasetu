import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import en from "../i18n/locales/en.json";
import { expectNoSeriousA11yViolations, FARMER_PROFILE, renderApp } from "../test/utils";

describe("Accessibility (axe-core, zero critical or serious violations)", () => {
  it("Onboarding page", async () => {
    await renderApp({ route: "/" });
    expect(screen.getByRole("heading", { level: 1, name: en.onboarding.title })).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: en.footer.navLabel })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Intake page", async () => {
    await renderApp({ route: "/intake" });
    expect(screen.getByRole("heading", { level: 1, name: en.intake.title })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 2, name: en.fields.state.question })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Results page", async () => {
    await renderApp({ route: "/results", state: { profile: FARMER_PROFILE } });
    expect(screen.getByRole("heading", { level: 1, name: en.results.title })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: en.results.safetyTitle })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Scheme detail page", async () => {
    await renderApp({ route: "/schemes/pm-kisan", state: { profile: FARMER_PROFILE } });
    expect(screen.getByRole("heading", { level: 1, name: /PM-KISAN/ })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: en.detail.helperTitle })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Checklist page", async () => {
    await renderApp({ route: "/checklist", state: { profile: FARMER_PROFILE, consentAccepted: true } });
    expect(screen.getByRole("heading", { level: 1, name: en.checklist.title })).toBeInTheDocument();
    expect(
      await screen.findByRole("progressbar", { name: en.checklist.progressLabel }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThan(0);
    await expectNoSeriousA11yViolations();
  });

  it("Voice flow page", async () => {
    await renderApp({ route: "/voice" });
    expect(screen.getByRole("heading", { level: 1, name: en.voice.pageTitle })).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { level: 2, name: en.fields.state.question }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.voice.listen })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.voice.speak })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Family page", async () => {
    await renderApp({
      route: "/family",
      state: {
        profile: FARMER_PROFILE,
        familyMembers: [
          { id: "self", label: "Self", relationship: "self", profile: FARMER_PROFILE },
          {
            id: "member-parent",
            label: "Grandmother",
            relationship: "parent",
            profile: { state: "UP", age: 65, relationship_to_head: "parent" },
          },
        ],
      },
    });
    expect(screen.getByRole("heading", { level: 1, name: en.family.title })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: en.family.summaryHeading }),
    ).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Help page with offline directory and safety guidance", async () => {
    await renderApp({ route: "/help" });
    expect(screen.getByRole("heading", { level: 1, name: en.help.title })).toBeInTheDocument();
    expect(await screen.findByText(en.help.offlineBadge)).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: en.help.scamHeading })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Reminders page", async () => {
    await renderApp({ route: "/reminders?scheme=pm-kisan&title=PM-KISAN" });
    expect(screen.getByRole("heading", { level: 1, name: en.reminders.title })).toBeInTheDocument();
    expect(screen.getByLabelText(en.reminders.schemeTitleLabel)).toHaveValue("PM-KISAN");
    await expectNoSeriousA11yViolations();
  });

  it("Results page with What-If Simulator panel open", async () => {
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup();
    await renderApp({ route: "/results", state: { profile: FARMER_PROFILE } });
    await user.click(screen.getByRole("button", { name: en.whatIf.open }));
    expect(screen.getByLabelText(en.fields.age.label)).toBeInTheDocument();
    expect(screen.getByText(en.whatIf.deltaHeading)).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Ask page (grounded Q&A)", async () => {
    const userEvent = (await import("@testing-library/user-event")).default;
    const user = userEvent.setup();
    await renderApp({ route: "/ask" });
    expect(screen.getByRole("heading", { level: 1, name: en.ask.title })).toBeInTheDocument();
    await user.type(screen.getByLabelText(en.ask.questionLabel), "PM-KISAN income support");
    await user.click(screen.getByRole("button", { name: en.ask.askButton }));
    expect(await screen.findByRole("heading", { level: 2, name: en.ask.resultHeading })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Admin page (rule steward console)", async () => {
    await renderApp({ route: "/admin" });
    expect(screen.getByRole("heading", { level: 1, name: en.admin.title })).toBeInTheDocument();
    expect(screen.getByRole("tablist", { name: en.admin.tabsLabel })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });
});

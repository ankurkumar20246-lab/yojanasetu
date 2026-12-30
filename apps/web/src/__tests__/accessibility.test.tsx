import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import en from "../i18n/locales/en.json";
import { expectNoSeriousA11yViolations, FARMER_PROFILE, renderApp } from "../test/utils";

describe("Accessibility (axe-core, zero critical or serious violations)", () => {
  it("Onboarding page", async () => {
    renderApp({ route: "/" });
    expect(screen.getByRole("heading", { level: 1, name: en.onboarding.title })).toBeInTheDocument();
    expect(screen.getByRole("banner")).toBeInTheDocument();
    expect(screen.getByRole("main")).toBeInTheDocument();
    expect(screen.getByRole("contentinfo")).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: en.footer.navLabel })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Intake page", async () => {
    renderApp({ route: "/intake" });
    expect(screen.getByRole("heading", { level: 1, name: en.intake.title })).toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 2, name: en.fields.state.question })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Results page", async () => {
    renderApp({ route: "/results", state: { profile: FARMER_PROFILE } });
    expect(screen.getByRole("heading", { level: 1, name: en.results.title })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: en.results.safetyTitle })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Scheme detail page", async () => {
    renderApp({ route: "/schemes/pm-kisan", state: { profile: FARMER_PROFILE } });
    expect(screen.getByRole("heading", { level: 1, name: /PM-KISAN/ })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: en.detail.helperTitle })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });

  it("Checklist page", async () => {
    renderApp({ route: "/checklist", state: { profile: FARMER_PROFILE, consentAccepted: true } });
    expect(screen.getByRole("heading", { level: 1, name: en.checklist.title })).toBeInTheDocument();
    expect(
      await screen.findByRole("progressbar", { name: en.checklist.progressLabel }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("checkbox").length).toBeGreaterThan(0);
    await expectNoSeriousA11yViolations();
  });

  it("Voice flow page", async () => {
    renderApp({ route: "/voice" });
    expect(screen.getByRole("heading", { level: 1, name: en.voice.pageTitle })).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { level: 2, name: en.fields.state.question }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.voice.listen })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: en.voice.speak })).toBeInTheDocument();
    await expectNoSeriousA11yViolations();
  });
});

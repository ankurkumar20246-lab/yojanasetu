import { render, screen, waitFor } from "@testing-library/react";
import axe from "axe-core";
import { MemoryRouter, useLocation } from "react-router-dom";
import { expect } from "vitest";
import { AppProviders, AppRoutes } from "../App";
import type { Profile } from "../lib/profileFields";
import { APP_STORAGE_KEY, DEFAULT_APP_STATE, type AppState } from "../state/storage";

function LocationProbe() {
  const location = useLocation();
  return (
    <div hidden data-testid="location">
      {location.pathname}
      {location.search}
    </div>
  );
}

export interface RenderAppOptions {
  readonly route?: string;
  readonly state?: Partial<AppState>;
}

/** Seed the versioned localStorage snapshot the app hydrates from on first render. */
export function seedAppState(partial: Partial<AppState>): void {
  localStorage.setItem(APP_STORAGE_KEY, JSON.stringify({ ...DEFAULT_APP_STATE, ...partial }));
}

/**
 * Render the real providers and routes inside a MemoryRouter, then wait for
 * any lazily loaded route chunk to finish suspending.
 */
export async function renderApp(options: RenderAppOptions = {}) {
  const { route = "/", state } = options;
  if (state) seedAppState(state);
  const result = render(
    <MemoryRouter initialEntries={[route]}>
      <AppProviders>
        <LocationProbe />
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
  await waitFor(
    () => {
      expect(screen.queryByTestId("route-loading")).not.toBeInTheDocument();
    },
    { timeout: 10000 },
  );
  return result;
}

export function currentLocation(): string {
  return screen.getByTestId("location").textContent ?? "";
}

/** The UP farmer profile used by the deterministic walkthrough tests. */
export const FARMER_PROFILE = {
  state: "UP",
  age: 42,
  gender: "male",
  occupation: "farmer",
  land_holding_hectares: 1.2,
  has_bank_account: true,
  is_dbt_enabled: true,
} as const satisfies Profile;

/**
 * Run axe-core on the whole document and fail on any critical or serious
 * violation. jsdom cannot compute layout, so color-contrast comes back as
 * "incomplete" rather than a violation; contrast is fixed by the design tokens.
 */
export async function expectNoSeriousA11yViolations(): Promise<void> {
  const results = await axe.run(document);
  const blocking = results.violations.filter(
    (violation) => violation.impact === "critical" || violation.impact === "serious",
  );
  const summary = blocking.map(
    (violation) =>
      `${violation.id} (${violation.impact ?? "unknown"}): ${violation.nodes
        .map((node) => node.target.join(" "))
        .join(" | ")}`,
  );
  expect(summary).toEqual([]);
}

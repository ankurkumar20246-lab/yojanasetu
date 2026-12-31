import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import en from "../i18n/locales/en.json";
import { loadStoredAppState } from "../storage/appState";
import { renderApp } from "../test/utils";

const SENIOR_NEAR_BOUNDARY = {
  state: "UP",
  district: "Lucknow",
  age: 58,
  gender: "male",
  area_type: "rural",
  family_size: 4,
  annual_income_inr: 40000,
  ration_card_type: "BPL",
  has_bank_account: true,
  is_dbt_enabled: true,
} as const;

describe("What-If Simulator", () => {
  it("shows Newly Eligible without mutating saved answers, then resets and applies", async () => {
    const user = userEvent.setup();
    await renderApp({
      route: "/results",
      state: { profile: SENIOR_NEAR_BOUNDARY, consentAccepted: true },
    });

    expect(screen.queryByText(/Old Age Pension/)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: en.whatIf.open }));

    const ageInput = screen.getByLabelText(en.fields.age.label);
    expect(ageInput).toHaveValue(58);

    fireEvent.change(ageInput, { target: { value: "62" } });

    expect(screen.getByText(en.whatIf.improvedTitle)).toBeInTheDocument();
    const delta = screen.getByText(en.whatIf.deltaHeading).closest<HTMLElement>(".whatif-delta");
    expect(delta).not.toBeNull();
    if (delta) {
      expect(
        within(delta).getByText("Uttar Pradesh Old Age Pension (Vriddhavastha Pension)"),
      ).toBeInTheDocument();
      expect(within(delta).getByText(/\+₹12,000/)).toBeInTheDocument();
    }

    await waitFor(async () => {
      const stored = await loadStoredAppState();
      expect(stored?.profile.age).toBe(58);
    });

    await user.click(screen.getByRole("button", { name: en.whatIf.reset }));
    expect(ageInput).toHaveValue(58);
    expect(screen.queryByText(en.whatIf.improvedTitle)).toBeNull();

    fireEvent.change(ageInput, { target: { value: "62" } });
    expect(screen.getByText(en.whatIf.improvedTitle)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: en.whatIf.apply }));
    await waitFor(
      async () => {
        const stored = await loadStoredAppState();
        expect(stored?.profile.age).toBe(62);
      },
      { timeout: 5000 },
    );
    expect(screen.getByText(en.whatIf.applied)).toBeInTheDocument();
  });
});

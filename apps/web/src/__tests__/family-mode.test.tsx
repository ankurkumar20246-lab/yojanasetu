import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import en from "../i18n/locales/en.json";
import type { FamilyMember } from "../lib/family";
import { evaluateHousehold } from "../lib/household";
import { loadStoredAppState } from "../storage/appState";
import { db } from "../storage/db";
import { currentLocation, FARMER_PROFILE, renderApp } from "../test/utils";

const PARENT_PROFILE = {
  state: "UP",
  district: "Lucknow",
  age: 65,
  gender: "female",
  relationship_to_head: "parent",
  area_type: "rural",
  family_size: 4,
  annual_income_inr: 40000,
  ration_card_type: "BPL",
  has_bank_account: true,
  is_dbt_enabled: true,
} as const;

const PARENT_MEMBER: FamilyMember = {
  id: "member-parent",
  label: "Grandmother",
  relationship: "parent",
  profile: PARENT_PROFILE,
};

describe("Family Mode", () => {
  it("aggregates deterministic household eligibility and benefits across members", () => {
    const household = evaluateHousehold(
      [
        {
          id: "self",
          label: "Self",
          relationship: "self",
          profile: FARMER_PROFILE,
        },
        PARENT_MEMBER,
      ],
      "en",
    );

    expect(household.members).toHaveLength(2);
    expect(household.members[0]).toMatchObject({
      eligibleCount: 3,
      likelyCount: 0,
      estimatedAnnualBenefitInr: 6000,
    });
    expect(household.members[1]).toMatchObject({
      eligibleCount: 4,
      likelyCount: 0,
      estimatedAnnualBenefitInr: 512000,
    });
    expect(household.totalEligible).toBe(7);
    expect(household.totalLikely).toBe(0);
    expect(household.combinedEstimatedAnnualBenefitInr).toBe(518000);
    expect(household.combinedEstimatedAnnualBenefitInr).toBe(
      household.members.reduce((sum, item) => sum + item.estimatedAnnualBenefitInr, 0),
    );
  });

  it("shows the combined household summary and expandable per-member cards", async () => {
    const user = userEvent.setup();
    await renderApp({
      route: "/family",
      state: {
        profile: FARMER_PROFILE,
        familyMembers: [
          {
            id: "self",
            label: "Self",
            relationship: "self",
            profile: FARMER_PROFILE,
          },
          PARENT_MEMBER,
        ],
        activeMemberId: "self",
      },
    });

    expect(
      screen.getByRole("heading", { level: 1, name: en.family.title }),
    ).toBeInTheDocument();
    expect(screen.getByText("₹5,18,000")).toBeInTheDocument();

    const parentCard = screen
      .getByRole("heading", { level: 3, name: "Grandmother" })
      .closest("article");
    expect(parentCard).not.toBeNull();
    if (parentCard) {
      const showButton = within(parentCard).getByRole("button", {
        name: en.family.showResults,
      });
      await user.click(showButton);
      expect(within(parentCard).getByText(/Ayushman Bharat/)).toBeInTheDocument();
      expect(within(parentCard).getByText(/Old Age Pension/)).toBeInTheDocument();
    }
  });

  it("adds a non-Self member, persists encrypted family state, and clears everything", async () => {
    const user = userEvent.setup();
    await renderApp({
      route: "/family",
      state: { profile: FARMER_PROFILE, consentAccepted: true },
    });

    expect(screen.getByText(en.family.addHeading)).toBeInTheDocument();
    await user.type(screen.getByLabelText(en.family.labelLabel), "Second Child");
    fireEvent.change(screen.getByLabelText(en.family.relationshipLabel), {
      target: { value: "child" },
    });
    expect(screen.getByRole("checkbox", { name: en.family.copySharedLabel })).toBeChecked();
    await user.click(screen.getByRole("button", { name: en.family.addButton }));

    const childCard = screen
      .getByRole("heading", { level: 3, name: "Second Child" })
      .closest("article");
    expect(childCard).not.toBeNull();

    await waitFor(async () => {
      const stored = await loadStoredAppState();
      expect(stored?.familyMembers).toHaveLength(2);
      expect(stored?.familyMembers[1]?.label).toBe("Second Child");
      expect(stored?.familyMembers[1]?.relationship).toBe("child");
      expect(stored?.familyMembers[1]?.profile.state).toBe("UP");
    });

    const rawRows = JSON.stringify(await db.encryptedState.toArray());
    expect(rawRows).not.toContain("Second Child");
    expect(rawRows).not.toContain("farmer");

    if (childCard) {
      await user.click(within(childCard).getByRole("button", { name: en.family.editAnswers }));
    }
    expect(currentLocation()).toBe("/intake");
    expect(screen.getByText(en.family.activeMemberPill.replace("{{label}}", "Second Child"))).toBeInTheDocument();

    await waitFor(async () => {
      const stored = await loadStoredAppState();
      expect(stored?.activeMemberId).not.toBe("self");
    });

    await user.click(screen.getByRole("button", { name: en.topbar.deleteData }));
    await user.click(screen.getByRole("button", { name: en.topbar.deleteConfirm }));

    await waitFor(async () => {
      expect(await db.encryptedState.count()).toBe(0);
      expect(await db.meta.count()).toBe(0);
      expect(await db.reminders.count()).toBe(0);
      expect(await db.feedbackQueue.count()).toBe(0);
    });
  });
});

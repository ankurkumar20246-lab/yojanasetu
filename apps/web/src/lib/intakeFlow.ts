/** Deterministic intake question ordering, conditional fields, and progress helpers. */

import { isProfileField, type Profile, type ProfileField } from "./profileFields";

/**
 * Ordered question flow. Land holding is asked only when the occupation is a
 * farmer or agricultural labourer. All scheme-referenced fields are reachable,
 * with bank readiness last so completing the flow reaches results directly.
 */
export const FLOW_FIELDS: readonly ProfileField[] = [
  "state",
  "age",
  "gender",
  "occupation",
  "ration_card_type",
  "annual_income_inr",
  "annual_income_range",
  "land_holding_hectares",
  "area_type",
  "family_size",
  "district",
  "social_category",
  "has_disability",
  "education_level",
  "is_student",
  "has_bank_account",
  "is_dbt_enabled",
];

export const FARMER_OCCUPATIONS: ReadonlySet<string> = new Set(["farmer", "agricultural_labourer"]);

/** Conditional visibility for flow fields outside explicit focus mode. */
export function isFieldActive(field: ProfileField, profile: Profile): boolean {
  if (field === "land_holding_hectares") {
    const occupation = profile.occupation;
    return typeof occupation === "string" && FARMER_OCCUPATIONS.has(occupation);
  }
  return true;
}

export function activeFlowFields(profile: Profile): ProfileField[] {
  return FLOW_FIELDS.filter((field) => isFieldActive(field, profile));
}

/** Fields to show in the progress denominator for the current profile. */
export function progressFlowFields(profile: Profile, focusField?: ProfileField): ProfileField[] {
  const fields = activeFlowFields(profile);
  if (focusField && !fields.includes(focusField)) {
    return [...fields, focusField];
  }
  return fields;
}

/** A field counts as handled once it has any stored value or was skipped in this session. */
export function isFlowSatisfied(
  profile: Profile,
  field: ProfileField,
  skipped: ReadonlySet<string>,
): boolean {
  return skipped.has(field) || Object.prototype.hasOwnProperty.call(profile, field);
}

export function firstUnansweredField(
  profile: Profile,
  skipped: ReadonlySet<string>,
): ProfileField | null {
  for (const field of activeFlowFields(profile)) {
    if (!isFlowSatisfied(profile, field, skipped)) {
      return field;
    }
  }
  return null;
}

/**
 * Pick the next field to ask after answering or skipping `current`.
 * Returns null when the standard flow is complete.
 */
export function nextFlowField(
  profile: Profile,
  current: ProfileField,
  skipped: ReadonlySet<string>,
): ProfileField | null {
  const flow = activeFlowFields(profile);
  const currentIndex = flow.indexOf(current);
  const startIndex = currentIndex === -1 ? 0 : currentIndex + 1;
  for (let index = startIndex; index < flow.length; index += 1) {
    const candidate = flow[index];
    if (candidate && !isFlowSatisfied(profile, candidate, skipped)) {
      return candidate;
    }
  }
  // A newly conditional field earlier in the list (for example land after
  // choosing farmer) can still be unanswered; scan from the top before finishing.
  for (const candidate of flow) {
    if (candidate !== current && !isFlowSatisfied(profile, candidate, skipped)) {
      return candidate;
    }
  }
  return null;
}

export function parseFocusField(value: string | null): ProfileField | null {
  if (!value) return null;
  return isProfileField(value) ? value : null;
}

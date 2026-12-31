/** Non-PII profile field registry shared by intake, results, helper, and storage. */

// Mirrors `isMissingValue` from @yojanasetu/rules-engine/json_logic so the
// profile registry does not pull the whole evaluator into the entry chunk.
function isMissingValue(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    value === "unknown" ||
    value === "UNKNOWN"
  );
}

export type ProfileValue = string | number | boolean;
export type Profile = Readonly<Record<string, ProfileValue>>;
export type InputKind = "integer" | "number" | "boolean" | "enum" | "text";

export const PROFILE_FIELDS = [
  "age",
  "gender",
  "marital_status",
  "family_size",
  "relationship_to_head",
  "state",
  "district",
  "area_type",
  "occupation",
  "annual_income_inr",
  "annual_income_range",
  "ration_card_type",
  "land_holding_hectares",
  "social_category",
  "has_disability",
  "disability_percentage",
  "education_level",
  "is_student",
  "has_bank_account",
  "is_dbt_enabled",
] as const;

export type ProfileField = (typeof PROFILE_FIELDS)[number];

const FIELD_SET: ReadonlySet<string> = new Set(PROFILE_FIELDS);

export function isProfileField(value: string): value is ProfileField {
  return FIELD_SET.has(value);
}

export const INPUT_KIND: Readonly<Record<ProfileField, InputKind>> = {
  age: "integer",
  gender: "enum",
  marital_status: "enum",
  family_size: "integer",
  relationship_to_head: "enum",
  state: "text",
  district: "text",
  area_type: "enum",
  occupation: "enum",
  annual_income_inr: "number",
  annual_income_range: "enum",
  ration_card_type: "enum",
  land_holding_hectares: "number",
  social_category: "enum",
  has_disability: "boolean",
  disability_percentage: "integer",
  education_level: "enum",
  is_student: "boolean",
  has_bank_account: "boolean",
  is_dbt_enabled: "boolean",
};

export const BOOLEAN_FIELDS: ReadonlySet<ProfileField> = new Set<ProfileField>([
  "has_disability",
  "is_student",
  "has_bank_account",
  "is_dbt_enabled",
]);

/** Suggested state choices; `UP` is highlighted first because the starter schemes cover it. */
export const STATE_OPTIONS = ["UP", "BR", "MP", "MH", "RJ", "GJ", "WB", "KA", "TN", "DL"] as const;

/** Enum options in the same order as packages/rules-schema/profile.schema.json. */
export const ENUM_OPTIONS: Partial<Record<ProfileField, readonly string[]>> = {
  gender: ["male", "female", "transgender", "other", "unknown"],
  marital_status: ["single", "married", "widowed", "divorced", "separated", "unknown"],
  relationship_to_head: ["self", "spouse", "parent", "child", "other"],
  area_type: ["rural", "urban", "unknown"],
  occupation: [
    "farmer",
    "agricultural_labourer",
    "student",
    "unorganised_worker",
    "self_employed",
    "small_business",
    "salaried",
    "unemployed",
    "homemaker",
    "retired",
    "other",
  ],
  annual_income_range: [
    "below_1_lakh",
    "1_to_2_5_lakh",
    "2_5_to_5_lakh",
    "5_to_8_lakh",
    "above_8_lakh",
    "unknown",
  ],
  ration_card_type: ["AAY", "PHH", "BPL", "APL", "NONE", "UNKNOWN"],
  social_category: ["GEN", "OBC", "SC", "ST", "EWS", "MINORITY", "UNKNOWN"],
  education_level: [
    "none",
    "primary",
    "secondary",
    "higher_secondary",
    "diploma",
    "graduate",
    "postgraduate",
    "unknown",
  ],
};

export interface NumberRule {
  readonly min: number;
  readonly max?: number;
  readonly integer: boolean;
  readonly step?: string;
}

export const NUMBER_RULES: Partial<Record<ProfileField, NumberRule>> = {
  age: { min: 0, max: 120, integer: true },
  family_size: { min: 1, max: 30, integer: true },
  annual_income_inr: { min: 0, integer: false, step: "1" },
  land_holding_hectares: { min: 0, integer: false, step: "0.01" },
  disability_percentage: { min: 0, max: 100, integer: true },
};

/** Return true only when a profile value is present and not an engine "unknown" marker. */
export function isAnswered(profile: Profile, field: string): boolean {
  if (!(field in profile)) return false;
  return !isMissingValue(profile[field]);
}

export function countAnsweredFields(profile: Profile): number {
  return PROFILE_FIELDS.filter((field) => isAnswered(profile, field)).length;
}

/** Keep only allow-listed profile keys with scalar non-PII values. */
export function sanitizeProfile(candidate: unknown): Profile {
  if (typeof candidate !== "object" || candidate === null || Array.isArray(candidate)) {
    return {};
  }
  const clean: Record<string, ProfileValue> = {};
  for (const [key, value] of Object.entries(candidate)) {
    if (!isProfileField(key)) continue;
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      if (typeof value === "number" && !Number.isFinite(value)) continue;
      clean[key] = value;
    }
  }
  return clean;
}

/** Validate one candidate value against the field's basic constraints. */
export function coerceFieldValue(field: ProfileField, raw: string): ProfileValue | null {
  const trimmed = raw.trim();
  if (trimmed === "") return null;
  const kind = INPUT_KIND[field];
  if (kind === "boolean") {
    if (trimmed === "true") return true;
    if (trimmed === "false") return false;
    return null;
  }
  if (kind === "integer" || kind === "number") {
    const parsed = Number(trimmed);
    const rules = NUMBER_RULES[field];
    if (!Number.isFinite(parsed)) return null;
    if (rules) {
      if (parsed < rules.min) return null;
      if (rules.max !== undefined && parsed > rules.max) return null;
      if (rules.integer && !Number.isInteger(parsed)) return null;
    }
    return parsed;
  }
  if (kind === "enum") {
    const options = ENUM_OPTIONS[field] ?? [];
    return options.includes(trimmed) ? trimmed : null;
  }
  if (field === "state") {
    const upper = trimmed.toUpperCase();
    return /^[A-Z]{2}$/.test(upper) ? upper : null;
  }
  if (field === "district") {
    return trimmed.length <= 100 ? trimmed : null;
  }
  return trimmed;
}

/** Convert a stored profile into the loose record accepted by the rules engine. */
export function toEngineProfile(profile: Profile): Readonly<Record<string, unknown>> {
  return { ...profile };
}

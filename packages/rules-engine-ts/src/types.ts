/** Shared public types for the YojanaSetu TypeScript rules engine. */

export type EvaluationStatus =
  | "ELIGIBLE"
  | "LIKELY"
  | "NOT_ELIGIBLE"
  | "NEED_MORE_INFO";

export type ClauseState = "PASS" | "FAIL" | "MISSING";

/** Non-PII profile input; unknown keys are ignored by evaluation. */
export type Profile = Readonly<Record<string, unknown>>;

/** A JSON Logic expression object with exactly one operator key. */
export type JsonLogicExpression = Readonly<Record<string, unknown>>;

export interface RuleClause {
  readonly id: string;
  readonly field: string;
  readonly condition: JsonLogicExpression;
  readonly pass_reason_en: string;
  readonly fail_reason_en: string;
  readonly pass_reason_hi: string;
  readonly fail_reason_hi: string;
}

/** Minimal scheme shape required for deterministic evaluation. */
export interface EvaluationScheme {
  readonly id: string;
  readonly slug: string;
  readonly rule_clauses: readonly RuleClause[];
  readonly estimated_annual_benefit_inr: number | null;
  readonly mutually_exclusive_with: readonly string[];
  readonly source_url: string;
  readonly last_verified: string;
  readonly needs_verification: boolean;
}

/** Shared result contract, matching evaluation-result.schema.json. */
export interface EvaluationResult {
  scheme_id: string;
  slug: string;
  status: EvaluationStatus;
  confidence: number;
  reasons_passed: string[];
  reasons_failed: string[];
  missing_fields: string[];
  estimated_annual_benefit_inr: number | null;
  mutually_exclusive_conflicts: string[];
  source_url: string;
  last_verified: string;
  needs_verification: boolean;
}

/** Batch output returned by evaluateAll. */
export interface EvaluationSummary {
  results: EvaluationResult[];
  total_estimated_annual_benefit_inr: number;
}

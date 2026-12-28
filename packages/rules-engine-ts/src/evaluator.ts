/**
 * Tri-state, zero-coercion clause evaluator and deterministic result builder.
 *
 * Expression semantics live in src/json_logic.ts; this module turns atomic
 * clauses into PASS / FAIL / MISSING and resolves the final status, confidence,
 * reasons, missing fields, and batch summary. It mirrors
 * apps/api/app/rules_engine/evaluator.py exactly.
 *
 * Status precedence (ADR-007):
 * - Any FAIL -> NOT_ELIGIBLE, even when other clauses are MISSING.
 * - Else all PASS -> ELIGIBLE with confidence 1.0.
 * - Else (zero failures, at least one missing clause): LIKELY when at least
 *   70% passed and every missing field is a secondary/readiness field
 *   (has_bank_account, is_dbt_enabled, district); otherwise NEED_MORE_INFO.
 *   Confidence is passed/total rounded half-up to two decimals.
 * - needs_verification is copied metadata and never changes status.
 */

import {
  RuleExpressionError,
  evaluateClause,
  isJsonNumber,
} from "./json_logic.js";
import type {
  EvaluationResult,
  EvaluationScheme,
  EvaluationStatus,
  EvaluationSummary,
  Profile,
  RuleClause,
} from "./types.js";

export {
  RuleExpressionError,
  evaluateClause,
  evaluateJsonLogic,
  isJsonNumber,
  isMissingValue,
} from "./json_logic.js";

export const SECONDARY_FIELDS: ReadonlySet<string> = new Set([
  "has_bank_account",
  "is_dbt_enabled",
  "district",
]);

const STATUS_ORDER: Readonly<Record<EvaluationStatus, number>> = {
  ELIGIBLE: 0,
  LIKELY: 1,
  NEED_MORE_INFO: 2,
  NOT_ELIGIBLE: 3,
};

const ACTIVE_STATUSES: ReadonlySet<EvaluationStatus> = new Set([
  "ELIGIBLE",
  "LIKELY",
]);

function reason(clause: RuleClause, outcome: "pass" | "fail", lang: string): string {
  if (lang === "hi") {
    const hi = outcome === "pass" ? clause.pass_reason_hi : clause.fail_reason_hi;
    if (hi) {
      return hi;
    }
  }
  const en = outcome === "pass" ? clause.pass_reason_en : clause.fail_reason_en;
  if (!en) {
    throw new RuleExpressionError(`Rule clause lacks an English ${outcome} reason`);
  }
  return en;
}

function roundRatio(passed: number, total: number): number {
  if (total <= 0) {
    throw new RuleExpressionError("Scheme must contain at least one rule clause");
  }
  return Math.floor((passed * 200 + total) / (2 * total)) / 100;
}

function requireString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new RuleExpressionError(`${label} must be a string`);
  }
  return value;
}

/** Evaluate one scheme and return a schema-valid result object. */
export function evaluateScheme(
  profile: Profile,
  scheme: EvaluationScheme,
  lang = "en",
): EvaluationResult {
  if (!Array.isArray(scheme.rule_clauses) || scheme.rule_clauses.length === 0) {
    throw new RuleExpressionError("Scheme must contain at least one rule clause");
  }

  const reasonsPassed: string[] = [];
  const reasonsFailed: string[] = [];
  const missingFields = new Set<string>();
  let passedCount = 0;
  let failedCount = 0;
  let missingCount = 0;

  for (const clause of scheme.rule_clauses) {
    const state = evaluateClause(profile, clause);
    if (state === "PASS") {
      passedCount += 1;
      reasonsPassed.push(reason(clause, "pass", lang));
    } else if (state === "FAIL") {
      failedCount += 1;
      reasonsFailed.push(reason(clause, "fail", lang));
    } else {
      missingCount += 1;
      missingFields.add(clause.field);
    }
  }

  const total = scheme.rule_clauses.length;
  const orderedMissing = [...missingFields].sort();
  let confidence = roundRatio(passedCount, total);
  let status: EvaluationStatus;

  if (failedCount > 0) {
    status = "NOT_ELIGIBLE";
  } else if (missingCount === 0) {
    status = "ELIGIBLE";
    confidence = 1.0;
  } else if (
    passedCount * 10 >= 7 * total &&
    orderedMissing.length > 0 &&
    orderedMissing.every((field) => SECONDARY_FIELDS.has(field))
  ) {
    status = "LIKELY";
  } else {
    status = "NEED_MORE_INFO";
  }

  const benefit = scheme.estimated_annual_benefit_inr;
  if (benefit !== null && !isJsonNumber(benefit)) {
    throw new RuleExpressionError(
      "estimated_annual_benefit_inr must be a number or null",
    );
  }
  if (typeof scheme.needs_verification !== "boolean") {
    throw new RuleExpressionError("needs_verification must be a boolean");
  }

  return {
    scheme_id: requireString(scheme.id, "Scheme id"),
    slug: requireString(scheme.slug, "Scheme slug"),
    status,
    confidence,
    reasons_passed: reasonsPassed,
    reasons_failed: reasonsFailed,
    missing_fields: orderedMissing,
    estimated_annual_benefit_inr: benefit,
    mutually_exclusive_conflicts: [],
    source_url: requireString(scheme.source_url, "Scheme source_url"),
    last_verified: requireString(scheme.last_verified, "Scheme last_verified"),
    needs_verification: scheme.needs_verification,
  };
}

/**
 * Evaluate all schemes, annotate symmetric conflict flags, sort results, and
 * total benefits without double-counting mutually exclusive active schemes.
 *
 * A conflict is flagged when two active (ELIGIBLE or LIKELY) schemes reference
 * each other through mutually_exclusive_with; a declaration by either side is
 * sufficient. Each connected conflict group contributes only its largest
 * non-null annual benefit. Results sort by status priority then scheme_id.
 */
export function evaluateAll(
  profile: Profile,
  schemes: readonly EvaluationScheme[],
  lang = "en",
): EvaluationSummary {
  const schemeById = new Map<string, EvaluationScheme>();
  for (const scheme of schemes) {
    const schemeId = requireString(scheme.id, "Scheme id");
    if (schemeById.has(schemeId)) {
      throw new RuleExpressionError(`Duplicate scheme id: ${schemeId}`);
    }
    schemeById.set(schemeId, scheme);
  }

  const results = schemes.map((scheme) => evaluateScheme(profile, scheme, lang));
  const resultById = new Map<string, EvaluationResult>();
  for (const result of results) {
    resultById.set(result.scheme_id, result);
  }
  const activeIds = new Set<string>();
  for (const [schemeId, result] of resultById) {
    if (ACTIVE_STATUSES.has(result.status)) {
      activeIds.add(schemeId);
    }
  }

  const adjacency = new Map<string, Set<string>>();
  for (const schemeId of activeIds) {
    adjacency.set(schemeId, new Set());
  }
  for (const schemeId of activeIds) {
    const scheme = schemeById.get(schemeId);
    if (!scheme || !Array.isArray(scheme.mutually_exclusive_with)) {
      throw new RuleExpressionError("mutually_exclusive_with must be a list");
    }
    for (const other of scheme.mutually_exclusive_with) {
      if (typeof other !== "string") {
        throw new RuleExpressionError(
          "mutually_exclusive_with entries must be strings",
        );
      }
      if (other !== schemeId && activeIds.has(other)) {
        adjacency.get(schemeId)?.add(other);
        adjacency.get(other)?.add(schemeId);
      }
    }
  }

  for (const [schemeId, result] of resultById) {
    result.mutually_exclusive_conflicts = [...(adjacency.get(schemeId) ?? [])].sort();
  }

  const visited = new Set<string>();
  let totalBenefit = 0;
  for (const schemeId of [...activeIds].sort()) {
    if (visited.has(schemeId)) {
      continue;
    }
    const stack = [schemeId];
    const component: string[] = [];
    while (stack.length > 0) {
      const current = stack.pop();
      if (current === undefined || visited.has(current)) {
        continue;
      }
      visited.add(current);
      component.push(current);
      for (const neighbor of adjacency.get(current) ?? []) {
        if (!visited.has(neighbor)) {
          stack.push(neighbor);
        }
      }
    }
    const benefits: number[] = [];
    for (const current of component) {
      const benefit = resultById.get(current)?.estimated_annual_benefit_inr;
      if (benefit !== null && benefit !== undefined) {
        benefits.push(benefit);
      }
    }
    if (benefits.length > 0) {
      totalBenefit += Math.max(...benefits);
    }
  }

  const orderedResults = [...results].sort((left, right) => {
    const statusDifference = STATUS_ORDER[left.status] - STATUS_ORDER[right.status];
    if (statusDifference !== 0) {
      return statusDifference;
    }
    if (left.scheme_id < right.scheme_id) {
      return -1;
    }
    return left.scheme_id > right.scheme_id ? 1 : 0;
  });

  return {
    results: orderedResults,
    total_estimated_annual_benefit_inr: totalBenefit,
  };
}

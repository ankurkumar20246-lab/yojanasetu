/** Household evaluation and benefit aggregation, loaded only with the family route. */

import type { EvaluationResult, EvaluationSummary } from "@yojanasetu/rules-engine";
import { findSchemeById } from "./schemes";
import { evaluateProfile } from "./evaluation";
import type { FamilyMember } from "./family";

export interface HouseholdMemberSummary {
  readonly member: FamilyMember;
  readonly summary: EvaluationSummary;
  readonly eligibleCount: number;
  readonly likelyCount: number;
  readonly activeCount: number;
  readonly estimatedAnnualBenefitInr: number;
}

export interface HouseholdSummary {
  readonly members: readonly HouseholdMemberSummary[];
  readonly totalEligible: number;
  readonly totalLikely: number;
  readonly totalActive: number;
  readonly combinedEstimatedAnnualBenefitInr: number;
}

function isActiveResult(result: EvaluationResult): boolean {
  return result.status === "ELIGIBLE" || result.status === "LIKELY";
}

/**
 * Sum active scheme benefits for one member without double-counting any
 * connected mutually-exclusive group. Each connected group contributes its
 * largest non-null estimate, matching the rules-engine's conflict semantics.
 */
export function memberBenefitTotal(results: readonly EvaluationResult[]): number {
  const active = results.filter(isActiveResult);
  const activeIds = new Set(active.map((result) => result.scheme_id));
  const conflictEdges = new Map<string, Set<string>>();
  function addEdge(left: string, right: string): void {
    if (left === right || !activeIds.has(left) || !activeIds.has(right)) return;
    const leftSet = conflictEdges.get(left) ?? new Set<string>();
    leftSet.add(right);
    conflictEdges.set(left, leftSet);
    const rightSet = conflictEdges.get(right) ?? new Set<string>();
    rightSet.add(left);
    conflictEdges.set(right, rightSet);
  }
  for (const result of active) {
    for (const other of result.mutually_exclusive_conflicts) addEdge(result.scheme_id, other);
    const scheme = findSchemeById(result.scheme_id);
    for (const other of scheme?.mutually_exclusive_with ?? []) {
      addEdge(result.scheme_id, other);
    }
  }

  const visited = new Set<string>();
  let total = 0;
  for (const result of active) {
    if (visited.has(result.scheme_id)) continue;
    const queue = [result.scheme_id];
    visited.add(result.scheme_id);
    let groupMax = 0;
    while (queue.length > 0) {
      const current = queue.shift();
      if (!current) continue;
      const benefit = findSchemeById(current)?.estimated_annual_benefit_inr;
      if (typeof benefit === "number" && benefit > groupMax) groupMax = benefit;
      for (const neighbor of conflictEdges.get(current) ?? []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }
    total += groupMax;
  }
  return total;
}

/** Deterministic offline household evaluation for every member in the family list. */
export function evaluateHousehold(
  members: readonly FamilyMember[],
  language: string,
): HouseholdSummary {
  const summaries: HouseholdMemberSummary[] = members.map((member) => {
    const summary = evaluateProfile(member.profile, language);
    const eligibleCount = summary.results.filter((r) => r.status === "ELIGIBLE").length;
    const likelyCount = summary.results.filter((r) => r.status === "LIKELY").length;
    return {
      member,
      summary,
      eligibleCount,
      likelyCount,
      activeCount: eligibleCount + likelyCount,
      estimatedAnnualBenefitInr: memberBenefitTotal(summary.results),
    };
  });
  return {
    members: summaries,
    totalEligible: summaries.reduce((sum, item) => sum + item.eligibleCount, 0),
    totalLikely: summaries.reduce((sum, item) => sum + item.likelyCount, 0),
    totalActive: summaries.reduce((sum, item) => sum + item.activeCount, 0),
    combinedEstimatedAnnualBenefitInr: summaries.reduce(
      (sum, item) => sum + item.estimatedAnnualBenefitInr,
      0,
    ),
  };
}

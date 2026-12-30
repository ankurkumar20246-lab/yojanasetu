/**
 * Family Mode domain helpers. Members are non-PII labels, relationships, and
 * the same allow-listed profile shape used for the primary citizen.
 */

import type { EvaluationResult, EvaluationSummary } from "@yojanasetu/rules-engine";
import { findSchemeById } from "./data";
import { evaluateProfile } from "./evaluation";
import { sanitizeProfile, type Profile, type ProfileValue } from "./profileFields";
import { containsSensitiveIdentifier } from "./privacy";

export const FAMILY_RELATIONSHIPS = ["self", "spouse", "parent", "child", "other"] as const;
export type FamilyRelationship = (typeof FAMILY_RELATIONSHIPS)[number];
export type FamilyMemberRelationship = Exclude<FamilyRelationship, "self">;

export interface FamilyMember {
  readonly id: string;
  readonly label: string;
  readonly relationship: FamilyRelationship;
  readonly profile: Profile;
}

export const SELF_MEMBER_ID = "self";
export const MAX_FAMILY_MEMBERS = 8;

export const SHARED_HOUSEHOLD_FIELDS = [
  "state",
  "district",
  "area_type",
  "ration_card_type",
  "annual_income_range",
  "family_size",
] as const;

const RELATIONSHIP_SET: ReadonlySet<string> = new Set(FAMILY_RELATIONSHIPS);
const ADDABLE_RELATIONSHIPS: readonly FamilyMemberRelationship[] = [
  "spouse",
  "parent",
  "child",
  "other",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isFamilyRelationship(value: unknown): value is FamilyRelationship {
  return typeof value === "string" && RELATIONSHIP_SET.has(value);
}

export function addableRelationships(): readonly FamilyMemberRelationship[] {
  return ADDABLE_RELATIONSHIPS;
}

export function sanitizeMemberLabel(value: unknown): string {
  if (typeof value !== "string") return "";
  return value.replace(/\s+/g, " ").trim().slice(0, 40);
}

/** Member labels are short household roles, never identifiers or contact details. */
export function isValidMemberLabel(label: string): boolean {
  const cleaned = sanitizeMemberLabel(label);
  if (cleaned.length === 0) return false;
  return !containsSensitiveIdentifier(cleaned);
}

export function createSelfMember(profile: Profile = {}): FamilyMember {
  return {
    id: SELF_MEMBER_ID,
    label: "Self",
    relationship: "self",
    profile: sanitizeProfile(profile),
  };
}

export function createMemberId(): string {
  const cryptoApi = globalThis.crypto;
  if (cryptoApi && typeof cryptoApi.randomUUID === "function") {
    return `member-${cryptoApi.randomUUID()}`;
  }
  return `member-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function sanitizeFamilyMember(candidate: unknown): FamilyMember | null {
  if (!isRecord(candidate)) return null;
  const rawId = typeof candidate.id === "string" ? candidate.id.trim() : "";
  if (rawId === "" || rawId.length > 80) return null;
  const relationship = isFamilyRelationship(candidate.relationship)
    ? candidate.relationship
    : "other";
  if (rawId === SELF_MEMBER_ID) {
    return createSelfMember(sanitizeProfile(candidate.profile));
  }
  const label = sanitizeMemberLabel(candidate.label);
  if (label === "") return null;
  return {
    id: rawId,
    label,
    relationship: relationship === "self" ? "other" : relationship,
    profile: sanitizeProfile(candidate.profile),
  };
}

/**
 * Normalise any stored family list: keep the primary profile in sync with the
 * required `self` member, enforce at most 8 unique members, and drop bad rows.
 */
export function sanitizeFamilyMembers(
  candidate: unknown,
  primaryProfile?: Profile,
): FamilyMember[] {
  const entries = Array.isArray(candidate) ? candidate : [];
  const parsed: FamilyMember[] = [];
  for (const entry of entries) {
    const member = sanitizeFamilyMember(entry);
    if (member) parsed.push(member);
  }
  const storedSelf = parsed.find((member) => member.id === SELF_MEMBER_ID);
  const primary = sanitizeProfile(
    primaryProfile !== undefined ? primaryProfile : (storedSelf?.profile ?? {}),
  );
  const members: FamilyMember[] = [createSelfMember(primary)];
  const seen = new Set<string>([SELF_MEMBER_ID]);
  for (const member of parsed) {
    if (seen.has(member.id)) continue;
    seen.add(member.id);
    members.push(member);
    if (members.length >= MAX_FAMILY_MEMBERS) break;
  }
  return members;
}

export function resolveActiveMemberId(
  members: readonly FamilyMember[],
  candidate: unknown,
): string {
  if (typeof candidate === "string" && members.some((member) => member.id === candidate)) {
    return candidate;
  }
  return SELF_MEMBER_ID;
}

export function getActiveMember(
  members: readonly FamilyMember[],
  activeMemberId: string,
): FamilyMember {
  return (
    members.find((member) => member.id === activeMemberId) ??
    members.find((member) => member.id === SELF_MEMBER_ID) ??
    createSelfMember()
  );
}

export function copiedHouseholdFields(sourceProfile: Profile): Record<string, ProfileValue> {
  const copied: Record<string, ProfileValue> = {};
  for (const field of SHARED_HOUSEHOLD_FIELDS) {
    const value = sourceProfile[field];
    if (value !== undefined) copied[field] = value;
  }
  return copied;
}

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

/** Thin, synchronous wrappers around the deterministic rules engine. Nothing here touches the network. */

import {
  evaluateAll,
  evaluateScheme,
  type EvaluationResult,
  type EvaluationStatus,
  type EvaluationSummary,
} from "@yojanasetu/rules-engine";
import type { TFunction } from "i18next";
import type { Scheme } from "../types/scheme";
import { schemes } from "./schemes";
import { toEngineProfile, type Profile } from "./profileFields";

export type StatusTone = "pass" | "accent" | "warn" | "fail";

export function evaluateProfile(profile: Profile, language: string): EvaluationSummary {
  return evaluateAll(toEngineProfile(profile), schemes, language);
}

export function evaluateSchemeForProfile(
  profile: Profile,
  scheme: Scheme,
  language: string,
): EvaluationResult {
  return evaluateScheme(toEngineProfile(profile), scheme, language);
}

export function statusTone(status: EvaluationStatus): StatusTone {
  switch (status) {
    case "ELIGIBLE":
      return "pass";
    case "LIKELY":
      return "accent";
    case "NEED_MORE_INFO":
      return "warn";
    case "NOT_ELIGIBLE":
      return "fail";
  }
}

/** Clause fields in document order without duplicates; these are the answers relevant to a scheme. */
export function schemeClauseFields(scheme: Scheme): string[] {
  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const clause of scheme.rule_clauses) {
    if (!seen.has(clause.field)) {
      seen.add(clause.field);
      ordered.push(clause.field);
    }
  }
  return ordered;
}

/** Deterministic plain-language summary used when the optional explanation service is offline. */
export function plainLanguageSummary(
  result: EvaluationResult,
  schemeTitle: string,
  t: TFunction,
): string {
  const statusLabel = t(`results.status.${result.status}`);
  const reasons =
    result.status === "NOT_ELIGIBLE" ? result.reasons_failed : result.reasons_passed;
  const head = `${schemeTitle}: ${statusLabel}.`;
  if (reasons.length === 0) return head;
  return `${head} ${reasons.join(" ")}`;
}

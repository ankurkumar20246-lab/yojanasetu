/**
 * Personalised document checklist: deduplicate required documents across
 * ELIGIBLE and LIKELY schemes, compute progress, and build the printable/text
 * summary. No identifiers beyond the allow-listed profile fields are included.
 */

import type { TFunction } from "i18next";
import { documentText, findSchemeById, localized } from "../lib/schemes";
import { evaluateProfile } from "../lib/evaluation";
import { fieldLabel, formatAnswer, intlLocale } from "../lib/format";
import { PROFILE_FIELDS, isAnswered, type Profile } from "../lib/profileFields";
import type { Scheme } from "../types/scheme";

export type MatchedStatus = "ELIGIBLE" | "LIKELY";

export interface MatchedSchemeSummary {
  readonly scheme: Scheme;
  readonly title: string;
  readonly status: MatchedStatus;
}

export interface ChecklistItem {
  readonly docId: string;
  readonly name: string;
  readonly mandatory: boolean;
  readonly schemeIds: readonly string[];
  readonly schemeTitles: readonly string[];
}

export interface ChecklistProgress {
  readonly ready: number;
  readonly total: number;
  readonly percent: number;
}

export type CheckedMap = Readonly<Record<string, boolean>>;

export interface ProfileSummaryLine {
  readonly field: string;
  readonly label: string;
  readonly answer: string;
}

/** Schemes the user is eligible or likely eligible for, in engine order. */
export function matchedSchemes(profile: Profile, language: string): MatchedSchemeSummary[] {
  const summary = evaluateProfile(profile, language);
  const matched: MatchedSchemeSummary[] = [];
  for (const result of summary.results) {
    if (result.status !== "ELIGIBLE" && result.status !== "LIKELY") continue;
    const scheme = findSchemeById(result.scheme_id);
    if (!scheme) continue;
    matched.push({
      scheme,
      title: localized(scheme.title, language),
      status: result.status,
    });
  }
  return matched;
}

/** Deduplicated required-document list for the matched schemes. */
export function aggregateChecklist(
  matched: readonly MatchedSchemeSummary[],
  language: string,
): ChecklistItem[] {
  interface MutableItem {
    docId: string;
    name: string;
    mandatory: boolean;
    schemeIds: string[];
    schemeTitles: string[];
  }
  const aggregated = new Map<string, MutableItem>();
  for (const entry of matched) {
    for (const doc of entry.scheme.required_documents) {
      const existing = aggregated.get(doc.id);
      if (existing) {
        existing.mandatory = existing.mandatory || doc.mandatory;
        if (!existing.schemeIds.includes(entry.scheme.id)) {
          existing.schemeIds.push(entry.scheme.id);
          existing.schemeTitles.push(entry.title);
        }
        continue;
      }
      aggregated.set(doc.id, {
        docId: doc.id,
        name: documentText(doc, language),
        mandatory: doc.mandatory,
        schemeIds: [entry.scheme.id],
        schemeTitles: [entry.title],
      });
    }
  }
  return [...aggregated.values()];
}

export function checklistProgress(
  items: readonly ChecklistItem[],
  checked: CheckedMap,
): ChecklistProgress {
  const total = items.length;
  const ready = items.filter((item) => checked[item.docId] === true).length;
  const percent = total === 0 ? 0 : Math.round((ready / total) * 100);
  return { ready, total, percent };
}

export function missingChecklistItems(
  items: readonly ChecklistItem[],
  checked: CheckedMap,
): ChecklistItem[] {
  return items.filter((item) => checked[item.docId] !== true);
}

/** Answered allow-listed profile fields as display-ready label/answer pairs. */
export function profileSummaryLines(profile: Profile, t: TFunction): ProfileSummaryLine[] {
  const lines: ProfileSummaryLine[] = [];
  for (const field of PROFILE_FIELDS) {
    if (!isAnswered(profile, field)) continue;
    const value = profile[field];
    if (value === undefined) continue;
    lines.push({
      field,
      label: fieldLabel(field, t),
      answer: formatAnswer(field, value, t),
    });
  }
  return lines;
}

export function formatSummaryDate(language: string, date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat(intlLocale(language), {
      day: "numeric",
      month: "long",
      year: "numeric",
    }).format(date);
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

export interface SummaryInput {
  readonly language: string;
  readonly t: TFunction;
  readonly matched: readonly MatchedSchemeSummary[];
  readonly items: readonly ChecklistItem[];
  readonly checked: CheckedMap;
  readonly profileLines: readonly ProfileSummaryLine[];
  readonly date?: Date;
}

/** Plain-text copy of the printable summary, used for the .txt download. */
export function buildTextSummary(input: SummaryInput): string {
  const { language, t, matched, items, checked, profileLines } = input;
  const date = formatSummaryDate(language, input.date ?? new Date());
  const lines: string[] = [
    t("checklist.printTitle"),
    t("checklist.printPreparedOn", { date }),
    "",
    t("checklist.printDisclaimer"),
    "",
  ];

  if (profileLines.length > 0) {
    lines.push(t("checklist.printProfileHeading"));
    for (const line of profileLines) {
      lines.push(`- ${line.label}: ${line.answer}`);
    }
    lines.push("");
  }

  lines.push(t("checklist.printSchemesHeading"));
  if (matched.length === 0) {
    lines.push(`- ${t("share.noSchemes")}`);
  } else {
    for (const entry of matched) {
      lines.push(`- ${entry.title}`);
      lines.push(`  ${t("detail.officialLink")}: ${entry.scheme.official_url}`);
      lines.push(`  ${t("detail.helplineTitle")}: ${entry.scheme.helpline}`);
    }
  }
  lines.push("");

  lines.push(t("checklist.printDocumentsHeading"));
  if (items.length === 0) {
    lines.push(`- ${t("results.groupEmptyEligible")}`);
  } else {
    for (const item of items) {
      const isReady = checked[item.docId] === true;
      const mark = isReady ? "[x]" : "[ ]";
      const requirement = item.mandatory ? t("checklist.required") : t("checklist.optional");
      const status = isReady ? t("checklist.statusReady") : t("checklist.statusNeeded");
      lines.push(
        `${mark} ${item.name} (${requirement}) - ${status}. ${t("checklist.neededFor", {
          schemes: item.schemeTitles.join(", "),
        })}`,
      );
    }
  }
  lines.push("");
  lines.push(t("share.disclaimer"));
  return lines.join("\n");
}

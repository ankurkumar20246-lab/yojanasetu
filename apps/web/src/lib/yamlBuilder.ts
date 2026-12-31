/**
 * Small deterministic YAML emitter and line-preserving field patcher for the
 * admin form builder. Emits only schema-shaped scalar, list, and mapping YAML
 * and patches known fields in place so previews stay focused.
 */

import type { Scheme } from "../types/scheme";
import { localized } from "./schemes";

export type LocalizedFieldKey = "title" | "summary" | "benefit_summary" | "who_is_it_for";
export type ScalarFieldKey =
  | "version"
  | "deadlines"
  | "helpline"
  | "official_url"
  | "source_url"
  | "last_verified"
  | "owner"
  | "safety_note";
export type FormFieldKey = ScalarFieldKey | `${LocalizedFieldKey}:${"en" | "hi"}`;

export interface SchemeFormValues {
  readonly version: string;
  readonly titleEn: string;
  readonly titleHi: string;
  readonly summaryEn: string;
  readonly summaryHi: string;
  readonly benefitSummaryEn: string;
  readonly benefitSummaryHi: string;
  readonly whoEn: string;
  readonly whoHi: string;
  readonly deadlines: string;
  readonly helpline: string;
  readonly officialUrl: string;
  readonly sourceUrl: string;
  readonly lastVerified: string;
  readonly owner: string;
  readonly safetyNote: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function formatScalar(value: unknown): string {
  if (value === null || value === undefined) return "null";
  if (typeof value === "string") return JSON.stringify(value);
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

function emitEntry(
  key: string,
  value: unknown,
  pad: string,
  lines: string[],
): void {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      lines.push(`${pad}${key}: []`);
    } else {
      lines.push(`${pad}${key}:`);
      emitSequence(value, pad.length + 2, lines);
    }
  } else if (isRecord(value)) {
    if (Object.keys(value).length === 0) {
      lines.push(`${pad}${key}: {}`);
    } else {
      lines.push(`${pad}${key}:`);
      emitMapping(value, pad.length + 2, lines);
    }
  } else {
    lines.push(`${pad}${key}: ${formatScalar(value)}`);
  }
}

function emitMapping(record: Record<string, unknown>, indent: number, lines: string[]): void {
  const pad = " ".repeat(indent);
  for (const [key, value] of Object.entries(record)) {
    emitEntry(key, value, pad, lines);
  }
}

function emitSequence(items: readonly unknown[], indent: number, lines: string[]): void {
  const pad = " ".repeat(indent);
  for (const item of items) {
    if (isRecord(item)) {
      const entries = Object.entries(item);
      if (entries.length === 0) {
        lines.push(`${pad}- {}`);
        continue;
      }
      entries.forEach(([key, value], index) => {
        if (index === 0) {
          // First key shares the line with the dash; nested children align two
          // spaces past the key column.
          if (Array.isArray(value)) {
            if (value.length === 0) {
              lines.push(`${pad}- ${key}: []`);
            } else {
              lines.push(`${pad}- ${key}:`);
              emitSequence(value, indent + 4, lines);
            }
          } else if (isRecord(value)) {
            if (Object.keys(value).length === 0) {
              lines.push(`${pad}- ${key}: {}`);
            } else {
              lines.push(`${pad}- ${key}:`);
              emitMapping(value, indent + 4, lines);
            }
          } else {
            lines.push(`${pad}- ${key}: ${formatScalar(value)}`);
          }
        } else {
          emitEntry(key, value, `${pad}  `, lines);
        }
      });
    } else if (Array.isArray(item)) {
      if (item.length === 0) {
        lines.push(`${pad}- []`);
      } else {
        lines.push(`${pad}-`);
        emitSequence(item, indent + 2, lines);
      }
    } else {
      lines.push(`${pad}- ${formatScalar(item)}`);
    }
  }
}

/** Build schema-valid YAML from a bundled scheme snapshot. */
export function buildSchemeYaml(scheme: Scheme): string {
  const record: Record<string, unknown> = {
    id: scheme.id,
    slug: scheme.slug,
    version: scheme.version,
    level: scheme.level,
    state: scheme.state,
    category: scheme.category,
    title: { ...scheme.title },
    summary: { ...scheme.summary },
    benefit_summary: { ...scheme.benefit_summary },
    who_is_it_for: { ...scheme.who_is_it_for },
    estimated_annual_benefit_inr: scheme.estimated_annual_benefit_inr,
    benefit_type: scheme.benefit_type,
    mutually_exclusive_with: [...scheme.mutually_exclusive_with],
    eligibility_rules: scheme.eligibility_rules,
    rule_clauses: scheme.rule_clauses,
    required_documents: scheme.required_documents,
    application_steps: {
      online: [...scheme.application_steps.online],
      offline: [...scheme.application_steps.offline],
    },
    official_url: scheme.official_url,
    helpline: scheme.helpline,
    deadlines: scheme.deadlines,
    source_url: scheme.source_url,
    last_verified: scheme.last_verified,
    owner: scheme.owner,
    needs_verification: scheme.needs_verification,
    safety_note: scheme.safety_note,
    test_cases: scheme.test_cases,
  };
  const lines: string[] = [];
  emitMapping(record, 0, lines);
  return `${lines.join("\n")}\n`;
}

function findBlockRange(lines: readonly string[], key: string): readonly [number, number] | null {
  const start = lines.findIndex((line) => new RegExp(`^${key}:\\s*$`).test(line));
  if (start === -1) return null;
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index += 1) {
    if (/^\S/.test(lines[index] ?? "")) {
      end = index;
      break;
    }
  }
  return [start, end];
}

function unquoteScalar(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed === "") return "";
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      return typeof parsed === "string" ? parsed : trimmed.slice(1, -1);
    } catch {
      return trimmed.slice(1, -1);
    }
  }
  if (trimmed.startsWith("'") && trimmed.endsWith("'")) {
    return trimmed.slice(1, -1).replace(/''/g, "'");
  }
  if (trimmed === "null" || trimmed === "~") return "";
  return trimmed;
}

function readTopScalar(lines: readonly string[], key: string): string {
  const prefix = new RegExp(`^${key}:[ \\t]*(.*)$`);
  for (const line of lines) {
    const match = prefix.exec(line);
    if (match) return unquoteScalar(match[1] ?? "");
  }
  return "";
}

function readLocalized(lines: readonly string[], field: LocalizedFieldKey, lang: "en" | "hi"): string {
  const range = findBlockRange(lines, field);
  if (!range) return "";
  const [start, end] = range;
  const prefix = new RegExp(`^[ \\t]+${lang}:[ \\t]*(.*)$`);
  for (let index = start + 1; index < end; index += 1) {
    const match = prefix.exec(lines[index] ?? "");
    if (match) return unquoteScalar(match[1] ?? "");
  }
  return "";
}

/** Extract structured form fields from YAML text using line-level patterns. */
export function readSchemeFormValues(yamlText: string): SchemeFormValues {
  const lines = yamlText.replace(/\r\n/g, "\n").split("\n");
  return {
    version: readTopScalar(lines, "version"),
    titleEn: readLocalized(lines, "title", "en"),
    titleHi: readLocalized(lines, "title", "hi"),
    summaryEn: readLocalized(lines, "summary", "en"),
    summaryHi: readLocalized(lines, "summary", "hi"),
    benefitSummaryEn: readLocalized(lines, "benefit_summary", "en"),
    benefitSummaryHi: readLocalized(lines, "benefit_summary", "hi"),
    whoEn: readLocalized(lines, "who_is_it_for", "en"),
    whoHi: readLocalized(lines, "who_is_it_for", "hi"),
    deadlines: readTopScalar(lines, "deadlines"),
    helpline: readTopScalar(lines, "helpline"),
    officialUrl: readTopScalar(lines, "official_url"),
    sourceUrl: readTopScalar(lines, "source_url"),
    lastVerified: readTopScalar(lines, "last_verified"),
    owner: readTopScalar(lines, "owner"),
    safetyNote: readTopScalar(lines, "safety_note"),
  };
}

function normalizeLines(yamlText: string): { lines: string[]; trailingNewline: boolean } {
  const normalized = yamlText.replace(/\r\n/g, "\n");
  const trailingNewline = normalized.endsWith("\n");
  const body = trailingNewline ? normalized.slice(0, -1) : normalized;
  return { lines: body === "" ? [] : body.split("\n"), trailingNewline };
}

function finishLines(lines: readonly string[], trailingNewline: boolean): string {
  const joined = lines.join("\n");
  return trailingNewline || joined !== "" ? `${joined}\n` : joined;
}

/** Patch a top-level scalar or localized field without reformatting the rest. */
export function patchSchemeField(yamlText: string, key: FormFieldKey, value: string): string {
  const { lines } = normalizeLines(yamlText);
  const colonIndex = key.indexOf(":");
  if (colonIndex !== -1) {
    const field = key.slice(0, colonIndex);
    const lang = key.slice(colonIndex + 1) === "hi" ? "hi" : "en";
    const range = findBlockRange(lines, field);
    if (!range) {
      lines.push(`${field}:`, `  ${lang}: ${JSON.stringify(value)}`);
      return finishLines(lines, true);
    }
    const [start, end] = range;
    const matcher = new RegExp(`^([ \\t]+)${lang}:[ \\t]*.*$`);
    let replaced = false;
    for (let index = start + 1; index < end; index += 1) {
      if (matcher.test(lines[index] ?? "")) {
        lines[index] = `  ${lang}: ${JSON.stringify(value)}`;
        replaced = true;
        break;
      }
    }
    if (!replaced) {
      const insertAt = Math.min(end, lines.length);
      lines.splice(insertAt, 0, `  ${lang}: ${JSON.stringify(value)}`);
    }
    return finishLines(lines, true);
  }

  const matcher = new RegExp(`^${key}:[ \\t]*.*$`);
  const index = lines.findIndex((line) => matcher.test(line));
  if (index !== -1) {
    lines[index] = `${key}: ${JSON.stringify(value)}`;
  } else {
    lines.push(`${key}: ${JSON.stringify(value)}`);
  }
  return finishLines(lines, true);
}

/** Convert structured form state for display in a localized scheme selector. */
export function schemeDisplayTitle(scheme: Scheme, lang: string): string {
  return localized(scheme.title, lang);
}

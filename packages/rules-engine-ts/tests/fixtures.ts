import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { parse } from "yaml";

import type {
  EvaluationScheme,
  EvaluationStatus,
  JsonLogicExpression,
  Profile,
  RuleClause,
} from "../src/types.js";

export interface SchemeTestCase {
  readonly name: string;
  readonly profile: Profile;
  readonly expectedStatus: EvaluationStatus;
  readonly expectedMissingFields: readonly string[] | null;
}

export interface SchemeFixture {
  readonly path: string;
  readonly scheme: EvaluationScheme;
  readonly testCases: readonly SchemeTestCase[];
}

const VALID_STATUSES: ReadonlySet<string> = new Set([
  "ELIGIBLE",
  "LIKELY",
  "NOT_ELIGIBLE",
  "NEED_MORE_INFO",
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function expectRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(`${label} must be an object`);
  }
  return value;
}

function expectString(value: unknown, label: string): string {
  if (typeof value !== "string") {
    throw new Error(`${label} must be a string`);
  }
  return value;
}

function expectBoolean(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") {
    throw new Error(`${label} must be a boolean`);
  }
  return value;
}

function expectNumberOrNull(value: unknown, label: string): number | null {
  if (value === null) {
    return null;
  }
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new Error(`${label} must be a finite number or null`);
  }
  return value;
}

function expectStringArray(value: unknown, label: string): string[] {
  if (!Array.isArray(value) || !value.every((item) => typeof item === "string")) {
    throw new Error(`${label} must be an array of strings`);
  }
  return [...value];
}

function expectStatus(value: unknown, label: string): EvaluationStatus {
  const status = expectString(value, label);
  if (!VALID_STATUSES.has(status)) {
    throw new Error(`${label} has unknown status: ${status}`);
  }
  switch (status) {
    case "ELIGIBLE":
    case "LIKELY":
    case "NOT_ELIGIBLE":
    case "NEED_MORE_INFO":
      return status;
    default:
      throw new Error(`${label} has unknown status: ${status}`);
  }
}

function parseCondition(value: unknown, label: string): JsonLogicExpression {
  return expectRecord(value, label);
}

function parseRuleClause(value: unknown, label: string): RuleClause {
  const record = expectRecord(value, label);
  const condition = parseCondition(record["condition"], `${label}.condition`);
  return {
    id: expectString(record["id"], `${label}.id`),
    field: expectString(record["field"], `${label}.field`),
    condition,
    pass_reason_en: expectString(record["pass_reason_en"], `${label}.pass_reason_en`),
    fail_reason_en: expectString(record["fail_reason_en"], `${label}.fail_reason_en`),
    pass_reason_hi: expectString(record["pass_reason_hi"], `${label}.pass_reason_hi`),
    fail_reason_hi: expectString(record["fail_reason_hi"], `${label}.fail_reason_hi`),
  };
}

export function parseEvaluationScheme(
  value: unknown,
  label: string,
): EvaluationScheme {
  const record = expectRecord(value, label);
  const rawClauses = record["rule_clauses"];
  if (!Array.isArray(rawClauses) || rawClauses.length === 0) {
    throw new Error(`${label}.rule_clauses must be a non-empty array`);
  }
  return {
    id: expectString(record["id"], `${label}.id`),
    slug: expectString(record["slug"], `${label}.slug`),
    rule_clauses: rawClauses.map((item, index) =>
      parseRuleClause(item, `${label}.rule_clauses[${index}]`),
    ),
    estimated_annual_benefit_inr: expectNumberOrNull(
      record["estimated_annual_benefit_inr"],
      `${label}.estimated_annual_benefit_inr`,
    ),
    mutually_exclusive_with: expectStringArray(
      record["mutually_exclusive_with"],
      `${label}.mutually_exclusive_with`,
    ),
    source_url: expectString(record["source_url"], `${label}.source_url`),
    last_verified: expectString(record["last_verified"], `${label}.last_verified`),
    needs_verification: expectBoolean(
      record["needs_verification"],
      `${label}.needs_verification`,
    ),
  };
}

function parseTestCase(value: unknown, label: string): SchemeTestCase {
  const record = expectRecord(value, label);
  const profile = expectRecord(record["profile"], `${label}.profile`);
  let expectedMissingFields: readonly string[] | null = null;
  if (Object.hasOwn(record, "expected_missing_fields")) {
    expectedMissingFields = expectStringArray(
      record["expected_missing_fields"],
      `${label}.expected_missing_fields`,
    );
  }
  return {
    name: expectString(record["name"], `${label}.name`),
    profile,
    expectedStatus: expectStatus(record["expected_status"], `${label}.expected_status`),
    expectedMissingFields,
  };
}

function collectYamlFiles(directory: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const fullPath = join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...collectYamlFiles(fullPath));
    } else if (entry.isFile() && /\.ya?ml$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files.sort();
}

export function repositoryRoot(): string {
  return resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
}

export function loadSchemeFixtures(): SchemeFixture[] {
  const schemesRoot = join(repositoryRoot(), "schemes");
  return collectYamlFiles(schemesRoot).map((filePath) => {
    const rawText = readFileSync(filePath, "utf8");
    const parsed: unknown = parse(rawText);
    const label = filePath.replaceAll("\\", "/");
    const scheme = parseEvaluationScheme(parsed, label);
    const record = expectRecord(parsed, label);
    const rawCases = record["test_cases"];
    if (!Array.isArray(rawCases)) {
      throw new Error(`${label}.test_cases must be an array`);
    }
    const testCases = rawCases.map((item, index) =>
      parseTestCase(item, `${label}.test_cases[${index}]`),
    );
    return { path: filePath, scheme, testCases };
  });
}

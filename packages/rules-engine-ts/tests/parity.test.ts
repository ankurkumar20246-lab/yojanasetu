import { execFileSync } from "node:child_process";
import { delimiter, join } from "node:path";

import { describe, expect, it } from "vitest";

import { evaluateScheme } from "../src/index.js";
import type { EvaluationResult } from "../src/types.js";
import { loadSchemeFixtures, repositoryRoot } from "./fixtures.js";

interface PythonParityEntry {
  readonly schemeId: string;
  readonly caseName: string;
  readonly lang: string;
  readonly result: EvaluationResult;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function parsePythonDump(value: unknown): PythonParityEntry[] {
  if (!Array.isArray(value)) {
    throw new Error("Python parity dump must be an array");
  }
  return value.map((item, index) => {
    if (!isRecord(item)) {
      throw new Error(`Python parity dump entry ${index} must be an object`);
    }
    const schemeId = item["scheme_id"];
    const caseName = item["case_name"];
    const lang = item["lang"];
    const result = item["result"];
    if (
      typeof schemeId !== "string" ||
      typeof caseName !== "string" ||
      typeof lang !== "string" ||
      !isRecord(result)
    ) {
      throw new Error(`Python parity dump entry ${index} is malformed`);
    }
    // Validate the fields named in the parity contract before comparing.
    const required = [
      "status",
      "confidence",
      "missing_fields",
      "reasons_passed",
      "reasons_failed",
    ] as const;
    for (const key of required) {
      if (!Object.hasOwn(result, key)) {
        throw new Error(`Python parity result ${index} lacks ${key}`);
      }
    }
    if (!Object.hasOwn(result, "scheme_id")) {
      throw new Error(`Python parity result ${index} lacks scheme_id`);
    }
    // The Python CLI serializes the complete EvaluationResult contract. Narrow
    // by checking its scalar/list fields so no unchecked cast is needed.
    const narrowed = parseResult(result, `parity[${index}].result`);
    return { schemeId, caseName, lang, result: narrowed };
  });
}

function parseResult(value: unknown, label: string): EvaluationResult {
  if (!isRecord(value)) {
    throw new Error(`${label} must be an object`);
  }
  const stringField = (key: string): string => {
    const item = value[key];
    if (typeof item !== "string") {
      throw new Error(`${label}.${key} must be a string`);
    }
    return item;
  };
  const stringArray = (key: string): string[] => {
    const item = value[key];
    if (!Array.isArray(item) || !item.every((entry) => typeof entry === "string")) {
      throw new Error(`${label}.${key} must be an array of strings`);
    }
    return [...item];
  };
  const status = stringField("status");
  if (
    status !== "ELIGIBLE" &&
    status !== "LIKELY" &&
    status !== "NOT_ELIGIBLE" &&
    status !== "NEED_MORE_INFO"
  ) {
    throw new Error(`${label}.status is invalid`);
  }
  const confidence = value["confidence"];
  if (typeof confidence !== "number") {
    throw new Error(`${label}.confidence must be a number`);
  }
  const benefit = value["estimated_annual_benefit_inr"];
  if (benefit !== null && typeof benefit !== "number") {
    throw new Error(`${label}.estimated_annual_benefit_inr must be a number or null`);
  }
  const needsVerification = value["needs_verification"];
  if (typeof needsVerification !== "boolean") {
    throw new Error(`${label}.needs_verification must be a boolean`);
  }
  return {
    scheme_id: stringField("scheme_id"),
    slug: stringField("slug"),
    status,
    confidence,
    reasons_passed: stringArray("reasons_passed"),
    reasons_failed: stringArray("reasons_failed"),
    missing_fields: stringArray("missing_fields"),
    estimated_annual_benefit_inr: benefit,
    mutually_exclusive_conflicts: stringArray("mutually_exclusive_conflicts"),
    source_url: stringField("source_url"),
    last_verified: stringField("last_verified"),
    needs_verification: needsVerification,
  };
}

function loadPythonParityEntries(): PythonParityEntry[] {
  const root = repositoryRoot();
  const apiDir = join(root, "apps", "api");
  const python = process.env["PYTHON"] ?? (process.platform === "win32" ? "python" : "python3");
  const existingPythonPath = process.env["PYTHONPATH"];
  const pythonPath = existingPythonPath
    ? `${apiDir}${delimiter}${existingPythonPath}`
    : apiDir;
  const stdout = execFileSync(
    python,
    ["-m", "app.rules_engine.cli", "--parity-dump"],
    {
      cwd: root,
      env: {
        ...process.env,
        PYTHONPATH: pythonPath,
        PYTHONIOENCODING: "utf-8",
      },
      encoding: "utf8",
      maxBuffer: 10 * 1024 * 1024,
    },
  );
  const parsed: unknown = JSON.parse(stdout);
  return parsePythonDump(parsed);
}

function parityKey(schemeId: string, caseName: string, lang: string): string {
  return `${schemeId}\u0000${caseName}\u0000${lang}`;
}

describe("Python and TypeScript parity", () => {
  const fixtures = loadSchemeFixtures();
  const pythonEntries = loadPythonParityEntries();

  it("covers every seeded (scheme, test_case) pair in English and Hindi", () => {
    const fixturesCaseCount = fixtures.reduce(
      (total, fixture) => total + fixture.testCases.length,
      0,
    );
    expect(pythonEntries).toHaveLength(fixturesCaseCount * 2);

    const pythonKeys = new Set(
      pythonEntries.map((entry) =>
        parityKey(entry.schemeId, entry.caseName, entry.lang),
      ),
    );
    expect(pythonKeys.size).toBe(pythonEntries.length);
    for (const fixture of fixtures) {
      for (const testCase of fixture.testCases) {
        for (const lang of ["en", "hi"]) {
          expect(
            pythonKeys.has(parityKey(fixture.scheme.id, testCase.name, lang)),
          ).toBe(true);
        }
      }
    }
  });

  it("matches status, confidence, missing_fields, reasons, and the full result object", () => {
    const pythonByKey = new Map(
      pythonEntries.map((entry) => [
        parityKey(entry.schemeId, entry.caseName, entry.lang),
        entry.result,
      ]),
    );

    for (const fixture of fixtures) {
      for (const testCase of fixture.testCases) {
        for (const lang of ["en", "hi"]) {
          const tsResult = evaluateScheme(testCase.profile, fixture.scheme, lang);
          const key = parityKey(fixture.scheme.id, testCase.name, lang);
          const pythonResult = pythonByKey.get(key);
          expect(pythonResult, `missing Python result for ${key}`).toBeDefined();
          if (pythonResult === undefined) {
            continue;
          }
          expect(tsResult.status).toBe(pythonResult.status);
          expect(tsResult.confidence).toBe(pythonResult.confidence);
          expect(tsResult.missing_fields).toEqual(pythonResult.missing_fields);
          expect(tsResult.reasons_passed).toEqual(pythonResult.reasons_passed);
          expect(tsResult.reasons_failed).toEqual(pythonResult.reasons_failed);
          expect(tsResult).toEqual(pythonResult);
        }
      }
    }
  });
});

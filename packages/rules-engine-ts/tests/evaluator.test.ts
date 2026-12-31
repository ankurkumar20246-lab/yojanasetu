import { describe, expect, it } from "vitest";

import {
  SECONDARY_FIELDS,
  evaluateAll,
  evaluateClause,
  evaluateJsonLogic,
  evaluateScheme,
  isMissingValue,
} from "../src/index.js";
import type {
  EvaluationScheme,
  JsonLogicExpression,
  RuleClause,
} from "../src/types.js";
import { loadSchemeFixtures } from "./fixtures.js";

const EXPECTED_IDS = [
  "e-shram-pmsym",
  "nsap-indira-gandhi-widow",
  "pm-fasal-bima",
  "pm-jan-dhan",
  "pm-jay",
  "pm-kisan",
  "pm-mudra",
  "pm-svanidhi",
  "pm-ujjwala",
  "pmay-gramin",
  "up-cm-abhyudaya",
  "up-divyangjan-pension",
  "up-kanya-sumangala",
  "up-kisan-uday",
  "up-matritva-shishu-balika",
  "up-post-matric-scholarship",
  "up-pre-matric-scholarship",
  "up-vishwakarma-shram-samman",
  "up-vriddhavastha-pension",
  "up-widow-pension",
];

const RESULT_KEYS = [
  "scheme_id",
  "slug",
  "status",
  "confidence",
  "reasons_passed",
  "reasons_failed",
  "missing_fields",
  "estimated_annual_benefit_inr",
  "mutually_exclusive_conflicts",
  "source_url",
  "last_verified",
  "needs_verification",
];

function clause(
  id: string,
  field: string,
  condition: JsonLogicExpression,
  text: {
    readonly passEn?: string;
    readonly failEn?: string;
    readonly passHi?: string;
    readonly failHi?: string;
  } = {},
): RuleClause {
  return {
    id,
    field,
    condition,
    pass_reason_en: text.passEn ?? `pass:${id}`,
    fail_reason_en: text.failEn ?? `fail:${id}`,
    pass_reason_hi: text.passHi ?? `उत्तीर्ण:${id}`,
    fail_reason_hi: text.failHi ?? `अनुत्तीर्ण:${id}`,
  };
}

function scheme(
  id: string,
  clauses: readonly RuleClause[],
  options: {
    readonly benefit?: number | null;
    readonly exclusive?: readonly string[];
    readonly needsVerification?: boolean;
  } = {},
): EvaluationScheme {
  return {
    id,
    slug: id,
    rule_clauses: clauses,
    estimated_annual_benefit_inr: options.benefit ?? null,
    mutually_exclusive_with: options.exclusive ?? [],
    source_url: "https://example.invalid/synthetic",
    last_verified: "2026-12-28",
    needs_verification: options.needsVerification ?? true,
  };
}

const fixtures = loadSchemeFixtures();

describe("seeded scheme YAML evaluation", () => {
  it("loads twenty schemes and at least 100 embedded QA cases", () => {
    expect(fixtures.map((fixture) => fixture.scheme.id).sort()).toEqual(EXPECTED_IDS);
    for (const fixture of fixtures) {
      expect(fixture.testCases.length).toBeGreaterThanOrEqual(5);
      expect(fixture.scheme.needs_verification).toBe(true);
    }
    const totalCases = fixtures.reduce(
      (total, fixture) => total + fixture.testCases.length,
      0,
    );
    expect(totalCases).toBeGreaterThanOrEqual(100);
  });

  for (const fixture of fixtures) {
    describe(fixture.scheme.id, () => {
      for (const testCase of fixture.testCases) {
        it(testCase.name, () => {
          const result = evaluateScheme(
            testCase.profile,
            fixture.scheme,
            "en",
          );
          expect(result.status).toBe(testCase.expectedStatus);
          if (testCase.expectedMissingFields !== null) {
            expect(result.missing_fields).toEqual(
              [...testCase.expectedMissingFields].sort(),
            );
          }
          expect(result.scheme_id).toBe(fixture.scheme.id);
          expect(result.slug).toBe(fixture.scheme.slug);
          expect(result.confidence).toBeGreaterThanOrEqual(0);
          expect(result.confidence).toBeLessThanOrEqual(1);
          expect(Object.keys(result).sort()).toEqual([...RESULT_KEYS].sort());
          expect(result.source_url).toBe(fixture.scheme.source_url);
          expect(result.last_verified).toBe(fixture.scheme.last_verified);
          expect(result.needs_verification).toBe(
            fixture.scheme.needs_verification,
          );
          if (result.status === "ELIGIBLE") {
            expect(result.confidence).toBe(1);
            expect(result.reasons_failed).toEqual([]);
            expect(result.missing_fields).toEqual([]);
          }
          if (result.status === "NOT_ELIGIBLE") {
            expect(result.reasons_failed.length).toBeGreaterThan(0);
          }
        });
      }
    });
  }
});

describe("tri-state zero-coercion expression semantics", () => {
  it("treats null, absent, and unknown values as MISSING without coercion", () => {
    const lessThanTwo: JsonLogicExpression = { "<": [{ var: "age" }, 2] };
    expect(evaluateJsonLogic(lessThanTwo, { age: null })).toBeNull();
    expect(evaluateJsonLogic(lessThanTwo, {})).toBeNull();
    expect(evaluateJsonLogic(lessThanTwo, { age: "unknown" })).toBeNull();
    expect(evaluateJsonLogic(lessThanTwo, { age: "UNKNOWN" })).toBeNull();
    expect(evaluateJsonLogic(lessThanTwo, { age: 1 })).toBe(true);
    expect(evaluateJsonLogic(lessThanTwo, { age: 2 })).toBe(false);
    expect(isMissingValue("unknown")).toBe(true);
    expect(isMissingValue(0)).toBe(false);
    expect(isMissingValue(false)).toBe(false);
  });

  it("uses Kleene logic for and, or, and not", () => {
    const missingLessThan: JsonLogicExpression = { "<": [{ var: "age" }, 2] };
    expect(
      evaluateJsonLogic({ and: [false, missingLessThan] }, { age: null }),
    ).toBe(false);
    expect(
      evaluateJsonLogic({ and: [true, missingLessThan] }, { age: null }),
    ).toBeNull();
    expect(
      evaluateJsonLogic({ or: [true, missingLessThan] }, { age: null }),
    ).toBe(true);
    expect(
      evaluateJsonLogic({ or: [false, missingLessThan] }, { age: null }),
    ).toBeNull();
    expect(evaluateJsonLogic({ "!": missingLessThan }, { age: null })).toBeNull();
    expect(evaluateJsonLogic({ "!": { "<=": [{ var: "age" }, 2] } }, { age: 1 })).toBe(
      false,
    );
  });

  it("uses type-strict equality, membership, and numeric ordering", () => {
    expect(evaluateJsonLogic({ "==": [1, "1"] }, {})).toBe(false);
    expect(evaluateJsonLogic({ "==": [1, true] }, {})).toBe(false);
    expect(evaluateJsonLogic({ "!=": [1, "1"] }, {})).toBe(true);
    expect(evaluateJsonLogic({ "==": [{ var: "x" }, null] }, { x: null })).toBeNull();
    expect(evaluateJsonLogic({ "<": ["1", 2] }, {})).toBe(false);
    expect(
      evaluateJsonLogic(
        { in: [{ var: "state" }, ["UP", "MH"]] },
        { state: "UP" },
      ),
    ).toBe(true);
    expect(
      evaluateJsonLogic({ in: [{ var: "state" }, ["UP", "MH"]] }, { state: "up" }),
    ).toBe(false);
    expect(evaluateJsonLogic({ in: ["SA", "UP"] }, {})).toBe(false);
  });

  it("marks a null profile value as a MISSING clause before evaluation", () => {
    const ageClause = clause("age_18", "age", { ">=": [{ var: "age" }, 18] });
    expect(evaluateClause({ age: null }, ageClause)).toBe("MISSING");
    expect(evaluateClause({}, ageClause)).toBe("MISSING");
    expect(evaluateClause({ age: "UNKNOWN" }, ageClause)).toBe("MISSING");
    expect(evaluateClause({ age: 18 }, ageClause)).toBe("PASS");
    expect(evaluateClause({ age: 17 }, ageClause)).toBe("FAIL");
  });
});

describe("status resolution, reasons, and batch summaries", () => {
  it("returns NOT_ELIGIBLE when one clause fails even if another is missing", () => {
    const testScheme = scheme("one-fail-one-missing", [
      clause("age_18", "age", { ">=": [{ var: "age" }, 18] }),
      clause("farmer", "occupation", {
        "==": [{ var: "occupation" }, "farmer"],
      }),
    ]);
    const result = evaluateScheme({ age: null, occupation: "student" }, testScheme);
    expect(result.status).toBe("NOT_ELIGIBLE");
    expect(result.confidence).toBe(0);
    expect(result.reasons_passed).toEqual([]);
    expect(result.reasons_failed).toEqual(["fail:farmer"]);
    expect(result.missing_fields).toEqual(["age"]);
  });

  it("generates Hindi reasons and falls back to English for other languages", () => {
    const testScheme = scheme("hindi-reasons", [
      clause(
        "age_18",
        "age",
        { ">=": [{ var: "age" }, 18] },
        {
          passEn: "Applicant is an adult.",
          failEn: "Applicant is a minor.",
          passHi: "आवेदक वयस्क है।",
          failHi: "आवेदक नाबालिग है।",
        },
      ),
    ]);
    const passedHi = evaluateScheme({ age: 20 }, testScheme, "hi");
    expect(passedHi.reasons_passed).toEqual(["आवेदक वयस्क है।"]);
    const failedHi = evaluateScheme({ age: 12 }, testScheme, "hi");
    expect(failedHi.reasons_failed).toEqual(["आवेदक नाबालिग है।"]);
    const fallbackTa = evaluateScheme({ age: 20 }, testScheme, "ta");
    expect(fallbackTa.reasons_passed).toEqual(["Applicant is an adult."]);
  });

  it("handles an empty profile with sorted, deduplicated missing fields", () => {
    const testScheme = scheme("empty-profile", [
      clause("occupation_farmer", "occupation", {
        "==": [{ var: "occupation" }, "farmer"],
      }),
      clause("age_18", "age", { ">=": [{ var: "age" }, 18] }),
      clause("age_again", "age", { "<=": [{ var: "age" }, 120] }),
    ]);
    const result = evaluateScheme({}, testScheme);
    expect(result.status).toBe("NEED_MORE_INFO");
    expect(result.confidence).toBe(0);
    expect(result.reasons_passed).toEqual([]);
    expect(result.reasons_failed).toEqual([]);
    expect(result.missing_fields).toEqual(["age", "occupation"]);
  });

  it("applies the exact 70 percent LIKELY threshold for secondary fields only", () => {
    const likelyClauses: RuleClause[] = [];
    for (let index = 0; index < 7; index += 1) {
      likelyClauses.push(
        clause(`age_${index}`, "age", { ">=": [{ var: "age" }, 18] }),
      );
    }
    for (let index = 0; index < 3; index += 1) {
      likelyClauses.push(
        clause(`bank_${index}`, "has_bank_account", {
          "==": [{ var: "has_bank_account" }, true],
        }),
      );
    }
    const atThreshold = evaluateScheme({ age: 20 }, scheme("threshold", likelyClauses));
    expect(atThreshold.status).toBe("LIKELY");
    expect(atThreshold.confidence).toBe(0.7);
    expect(atThreshold.missing_fields).toEqual(["has_bank_account"]);

    const belowClauses: RuleClause[] = [];
    for (let index = 0; index < 6; index += 1) {
      belowClauses.push(
        clause(`below_age_${index}`, "age", { ">=": [{ var: "age" }, 18] }),
      );
    }
    for (let index = 0; index < 4; index += 1) {
      belowClauses.push(
        clause(`below_bank_${index}`, "has_bank_account", {
          "==": [{ var: "has_bank_account" }, true],
        }),
      );
    }
    const belowThreshold = evaluateScheme(
      { age: 20 },
      scheme("threshold-two", belowClauses),
    );
    // 6 passes and 4 missing clauses -> 60%, which is below the threshold.
    expect(belowThreshold.status).toBe("NEED_MORE_INFO");
    expect(belowThreshold.confidence).toBe(0.6);
  });

  it("flags conflicts symmetrically and avoids double-counting benefits", () => {
    const eligibleClause = clause("age_18", "age", {
      ">=": [{ var: "age" }, 18],
    });
    const schemes = [
      scheme("scheme-a", [eligibleClause], {
        benefit: 12000,
        exclusive: ["scheme-b"],
      }),
      scheme("scheme-b", [eligibleClause], {
        benefit: 18000,
        exclusive: ["scheme-a"],
      }),
      scheme("scheme-c", [eligibleClause], { benefit: 6000 }),
      scheme(
        "scheme-d",
        [clause("age_99", "age", { "==": [{ var: "age" }, 99] })],
        { benefit: 50000 },
      ),
    ];
    const summary = evaluateAll({ age: 20 }, schemes);
    expect(summary.results.map((result) => result.scheme_id)).toEqual([
      "scheme-a",
      "scheme-b",
      "scheme-c",
      "scheme-d",
    ]);
    expect(summary.results.map((result) => result.status)).toEqual([
      "ELIGIBLE",
      "ELIGIBLE",
      "ELIGIBLE",
      "NOT_ELIGIBLE",
    ]);
    expect(summary.results[0]?.mutually_exclusive_conflicts).toEqual(["scheme-b"]);
    expect(summary.results[1]?.mutually_exclusive_conflicts).toEqual(["scheme-a"]);
    expect(summary.results[2]?.mutually_exclusive_conflicts).toEqual([]);
    expect(summary.total_estimated_annual_benefit_inr).toBe(24000);
    expect(SECONDARY_FIELDS.has("district")).toBe(true);
  });
});

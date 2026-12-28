/**
 * Tri-state, zero-coercion JSON Logic expression semantics.
 *
 * Mirrors apps/api/app/rules_engine/json_logic.py. Clauses evaluate to
 * PASS / FAIL / MISSING; null, undefined, "unknown", and "UNKNOWN" values are
 * never coerced to zero or false.
 */

import type {
  ClauseState,
  JsonLogicExpression,
  Profile,
  RuleClause,
} from "./types.js";

const MISSING = Symbol("MISSING");
type Missing = typeof MISSING;

const OPERATORS: ReadonlySet<string> = new Set([
  "and",
  "or",
  "!",
  "==",
  "!=",
  "<",
  "<=",
  ">",
  ">=",
  "in",
  "var",
]);

export class RuleExpressionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuleExpressionError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Return true only for finite JSON numbers, never for booleans. */
export function isJsonNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isMissingOperand(value: unknown): value is Missing | null | undefined {
  return value === MISSING || value === null || value === undefined;
}

export function isMissingValue(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    value === "unknown" ||
    value === "UNKNOWN"
  );
}

function strictEquals(left: unknown, right: unknown): boolean {
  if (isMissingOperand(left) || isMissingOperand(right)) {
    return false;
  }
  if (typeof left === "boolean" || typeof right === "boolean") {
    return typeof left === "boolean" && typeof right === "boolean" && left === right;
  }
  if (isJsonNumber(left) || isJsonNumber(right)) {
    return isJsonNumber(left) && isJsonNumber(right) && left === right;
  }
  if (typeof left === "string" || typeof right === "string") {
    return typeof left === "string" && typeof right === "string" && left === right;
  }
  if (Array.isArray(left) || Array.isArray(right)) {
    if (!Array.isArray(left) || !Array.isArray(right) || left.length !== right.length) {
      return false;
    }
    return left.every((item, index) => strictEquals(item, right[index]));
  }
  if (isRecord(left) || isRecord(right)) {
    if (!isRecord(left) || !isRecord(right)) {
      return false;
    }
    const leftKeys = Object.keys(left);
    const rightKeys = Object.keys(right);
    if (leftKeys.length !== rightKeys.length) {
      return false;
    }
    return leftKeys.every(
      (key) => Object.hasOwn(right, key) && strictEquals(left[key], right[key]),
    );
  }
  return left === right;
}

function lookupVar(profile: Profile, rawPath: unknown): unknown {
  let value: unknown;
  if (typeof rawPath === "string") {
    if (Object.hasOwn(profile, rawPath)) {
      value = profile[rawPath];
    } else if (rawPath.includes(".")) {
      value = profile;
      for (const part of rawPath.split(".")) {
        if (!isRecord(value) || !Object.hasOwn(value, part)) {
          return MISSING;
        }
        value = value[part];
      }
    } else {
      return MISSING;
    }
  } else if (Array.isArray(rawPath)) {
    value = profile;
    for (const part of rawPath) {
      if (isRecord(value)) {
        const key = String(part);
        if (!Object.hasOwn(value, key)) {
          return MISSING;
        }
        value = value[key];
      } else if (Array.isArray(value) && typeof part === "number") {
        if (part < 0 || part >= value.length) {
          return MISSING;
        }
        value = value[part];
      } else {
        return MISSING;
      }
    }
  } else {
    throw new RuleExpressionError("var expects a field name or path list");
  }

  if (isMissingValue(value)) {
    return MISSING;
  }
  return value;
}

function logicalValue(value: unknown): boolean | Missing {
  if (isMissingOperand(value)) {
    return MISSING;
  }
  if (typeof value !== "boolean") {
    throw new RuleExpressionError("Logical operators require boolean operands");
  }
  return value;
}

function comparePair(
  operator: string,
  left: unknown,
  right: unknown,
): boolean | Missing {
  if (isMissingOperand(left) || isMissingOperand(right)) {
    return MISSING;
  }
  if (!isJsonNumber(left) || !isJsonNumber(right)) {
    return false;
  }
  switch (operator) {
    case "<":
      return left < right;
    case "<=":
      return left <= right;
    case ">":
      return left > right;
    default:
      return left >= right;
  }
}

function evalOperator(
  operator: string,
  rawArgs: unknown,
  profile: Profile,
): unknown {
  const rawList: unknown[] = Array.isArray(rawArgs) ? rawArgs : [rawArgs];

  if (operator === "var") {
    if (rawList.length !== 1) {
      throw new RuleExpressionError("var expects exactly one field reference");
    }
    return lookupVar(profile, rawList[0]);
  }

  const args = rawList.map((arg) => evalNode(arg, profile));

  if (operator === "!") {
    if (args.length !== 1) {
      throw new RuleExpressionError("! expects exactly one operand");
    }
    const value = logicalValue(args[0]);
    if (value === MISSING) {
      return MISSING;
    }
    return !value;
  }

  if (operator === "and" || operator === "or") {
    if (args.length === 0) {
      throw new RuleExpressionError(`${operator} expects at least one operand`);
    }
    let sawMissing = false;
    for (const arg of args) {
      const value = logicalValue(arg);
      if (value === MISSING) {
        sawMissing = true;
        continue;
      }
      if (operator === "and" && value === false) {
        return false;
      }
      if (operator === "or" && value === true) {
        return true;
      }
    }
    if (sawMissing) {
      return MISSING;
    }
    return operator === "and";
  }

  if (operator === "==" || operator === "!=") {
    if (args.length !== 2) {
      throw new RuleExpressionError(`${operator} expects exactly two operands`);
    }
    const left = args[0];
    const right = args[1];
    if (isMissingOperand(left) || isMissingOperand(right)) {
      return MISSING;
    }
    const equal = strictEquals(left, right);
    return operator === "==" ? equal : !equal;
  }

  if (
    operator === "<" ||
    operator === "<=" ||
    operator === ">" ||
    operator === ">="
  ) {
    if (args.length < 2) {
      throw new RuleExpressionError(`${operator} expects at least two operands`);
    }
    let sawMissing = false;
    for (let index = 0; index < args.length - 1; index += 1) {
      const result = comparePair(operator, args[index], args[index + 1]);
      if (result === false) {
        return false;
      }
      if (result === MISSING) {
        sawMissing = true;
      }
    }
    return sawMissing ? MISSING : true;
  }

  if (operator === "in") {
    if (args.length !== 2) {
      throw new RuleExpressionError("in expects exactly two operands");
    }
    const needle = args[0];
    const haystack = args[1];
    if (isMissingOperand(needle) || isMissingOperand(haystack)) {
      return MISSING;
    }
    if (typeof haystack === "string") {
      return typeof needle === "string" && haystack.includes(needle);
    }
    if (Array.isArray(haystack)) {
      return haystack.some(
        (item) => !isMissingOperand(item) && strictEquals(needle, item),
      );
    }
    return false;
  }

  throw new RuleExpressionError(`Unsupported JSON Logic operator: ${operator}`);
}

function evalNode(node: unknown, profile: Profile): unknown {
  if (isRecord(node)) {
    const keys = Object.keys(node);
    if (keys.length !== 1) {
      throw new RuleExpressionError(
        "JSON Logic objects must have exactly one operator",
      );
    }
    const operator = keys[0];
    if (operator === undefined || !OPERATORS.has(operator)) {
      throw new RuleExpressionError(
        `Unsupported JSON Logic operator: ${String(operator)}`,
      );
    }
    return evalOperator(operator, node[operator], profile);
  }
  if (Array.isArray(node)) {
    return node.map((item) => evalNode(item, profile));
  }
  return node;
}

/** Evaluate a JSON Logic expression; null represents MISSING. */
export function evaluateJsonLogic(
  expression: JsonLogicExpression,
  profile: Profile,
): boolean | null {
  const result = evalNode(expression, profile);
  if (isMissingOperand(result)) {
    return null;
  }
  if (typeof result !== "boolean") {
    throw new RuleExpressionError(
      "JSON Logic condition must evaluate to a boolean",
    );
  }
  return result;
}

export function evaluateClause(
  profile: Profile,
  clause: RuleClause,
): ClauseState {
  if (!Object.hasOwn(profile, clause.field) || isMissingValue(profile[clause.field])) {
    return "MISSING";
  }
  const value = evaluateJsonLogic(clause.condition, profile);
  if (value === null) {
    return "MISSING";
  }
  return value ? "PASS" : "FAIL";
}

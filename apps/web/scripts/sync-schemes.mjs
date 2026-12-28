#!/usr/bin/env node
/**
 * Compile YAML scheme records and the language registry into browser-safe JSON
 * modules under apps/web/src/generated. Runs before dev, build, and test so the
 * browser bundle never touches Node's fs or path modules.
 */

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const scriptDir = dirname(fileURLToPath(import.meta.url));
const webRoot = resolve(scriptDir, "..");
const repoRoot = resolve(webRoot, "..", "..");
const schemesRoot = join(repoRoot, "schemes");
const languagesSource = join(repoRoot, "packages", "rules-schema", "languages.json");
const outDir = join(webRoot, "src", "generated");

function fail(message) {
  console.error(`sync-schemes: ${message}`);
  process.exit(1);
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function walkYamlFiles(dir) {
  const entries = readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walkYamlFiles(fullPath));
    } else if (entry.isFile() && /\.ya?ml$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function requireString(record, key, source) {
  if (typeof record[key] !== "string" || record[key].trim() === "") {
    fail(`${source}: expected non-empty string field "${key}"`);
  }
}

function requireLocalized(record, key, source) {
  const value = record[key];
  if (!isRecord(value) || typeof value.en !== "string" || typeof value.hi !== "string") {
    fail(`${source}: expected localized object with en and hi for "${key}"`);
  }
}

function isOfficialUrl(value) {
  if (typeof value !== "string") {
    return false;
  }
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.endsWith(".gov.in");
  } catch {
    return false;
  }
}

function validateScheme(scheme, source) {
  if (!isRecord(scheme)) {
    fail(`${source}: top-level YAML document must be an object`);
  }
  for (const key of [
    "id",
    "slug",
    "version",
    "level",
    "state",
    "category",
    "benefit_type",
    "official_url",
    "helpline",
    "deadlines",
    "source_url",
    "last_verified",
    "owner",
    "safety_note",
  ]) {
    requireString(scheme, key, source);
  }
  for (const key of ["title", "summary", "benefit_summary", "who_is_it_for"]) {
    requireLocalized(scheme, key, source);
  }
  if (
    typeof scheme.estimated_annual_benefit_inr !== "number" &&
    scheme.estimated_annual_benefit_inr !== null
  ) {
    fail(`${source}: estimated_annual_benefit_inr must be a number or null`);
  }
  if (typeof scheme.needs_verification !== "boolean") {
    fail(`${source}: needs_verification must be a boolean`);
  }
  if (!Array.isArray(scheme.mutually_exclusive_with)) {
    fail(`${source}: mutually_exclusive_with must be a list`);
  }
  if (!Array.isArray(scheme.rule_clauses) || scheme.rule_clauses.length === 0) {
    fail(`${source}: rule_clauses must be a non-empty list`);
  }
  for (const clause of scheme.rule_clauses) {
    if (!isRecord(clause) || typeof clause.id !== "string" || typeof clause.field !== "string") {
      fail(`${source}: each rule clause needs string id and field`);
    }
  }
  if (!Array.isArray(scheme.required_documents)) {
    fail(`${source}: required_documents must be a list`);
  }
  const steps = scheme.application_steps;
  if (
    !isRecord(steps) ||
    !Array.isArray(steps.online) ||
    !Array.isArray(steps.offline)
  ) {
    fail(`${source}: application_steps must contain online and offline lists`);
  }
  for (const key of ["official_url", "source_url"]) {
    if (!isOfficialUrl(scheme[key])) {
      fail(`${source}: ${key} must be an https URL on an official .gov.in domain`);
    }
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(scheme.last_verified)) {
    fail(`${source}: last_verified must use YYYY-MM-DD`);
  }
}

function loadSchemes() {
  const files = walkYamlFiles(schemesRoot).sort();
  if (files.length === 0) {
    fail(`no YAML scheme files found under ${schemesRoot}`);
  }
  const schemes = [];
  const ids = new Set();
  const slugs = new Set();
  for (const file of files) {
    const raw = readFileSync(file, "utf8");
    let parsed;
    try {
      parsed = parse(raw);
    } catch (error) {
      fail(`could not parse ${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
    validateScheme(parsed, file);
    if (ids.has(parsed.id)) {
      fail(`duplicate scheme id "${parsed.id}" in ${file}`);
    }
    if (slugs.has(parsed.slug)) {
      fail(`duplicate scheme slug "${parsed.slug}" in ${file}`);
    }
    ids.add(parsed.id);
    slugs.add(parsed.slug);
    schemes.push(parsed);
  }
  schemes.sort((left, right) => (left.id < right.id ? -1 : left.id > right.id ? 1 : 0));
  return schemes;
}

function loadLanguages() {
  const raw = readFileSync(languagesSource, "utf8");
  const registry = JSON.parse(raw);
  if (!isRecord(registry) || !Array.isArray(registry.languages) || registry.languages.length < 23) {
    fail("languages.json must contain at least 23 language entries");
  }
  const codes = new Set();
  for (const entry of registry.languages) {
    if (!isRecord(entry) || typeof entry.code !== "string" || typeof entry.native_name !== "string") {
      fail("languages.json contains an invalid language entry");
    }
    if (codes.has(entry.code)) {
      fail(`languages.json contains duplicate code "${entry.code}"`);
    }
    codes.add(entry.code);
  }
  return registry;
}

const schemes = loadSchemes();
const languages = loadLanguages();

mkdirSync(outDir, { recursive: true });
writeFileSync(
  join(outDir, "schemes.json"),
  `${JSON.stringify(schemes, null, 2)}\n`,
  { encoding: "utf8", newline: "\n" },
);
writeFileSync(
  join(outDir, "languages.json"),
  `${JSON.stringify(languages, null, 2)}\n`,
  { encoding: "utf8", newline: "\n" },
);

console.log(`Synced ${schemes.length} schemes and ${languages.languages.length} languages to src/generated.`);

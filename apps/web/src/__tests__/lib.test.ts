import { describe, expect, it } from "vitest";
import { extractPhoneNumber } from "../lib/clipboard";
import { formatAnswer, formatINR } from "../lib/format";
import { i18n, setI18nLanguage } from "../i18n";
import { allLanguages, getLanguage, isRtlLanguage, schemeCopyNeedsEnglishFallback, schemes } from "../lib/data";
import { containsSensitiveIdentifier, containsTwelveDigitSequence } from "../lib/privacy";
import { countAnsweredFields, sanitizeProfile } from "../lib/profileFields";

describe("Data snapshot", () => {
  it("bundles all twenty Central and Uttar Pradesh schemes with verification metadata", () => {
    expect(schemes.length).toBe(20);
    for (const scheme of schemes) {
      expect(scheme.needs_verification).toBe(true);
      expect(scheme.last_verified).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(scheme.source_url).toMatch(/^https:\/\//);
      expect(scheme.official_url).toMatch(/^https:\/\//);
      expect(scheme.rule_clauses.length).toBeGreaterThan(0);
    }
  });

  it("registers 23 languages with RTL flags for Kashmiri, Sindhi, and Urdu", () => {
    expect(allLanguages).toHaveLength(23);
    expect(allLanguages.filter((entry) => entry.rtl).map((entry) => entry.code)).toEqual([
      "ks",
      "sd",
      "ur",
    ]);
    expect(isRtlLanguage("ur")).toBe(true);
    expect(isRtlLanguage("hi")).toBe(false);
    expect(getLanguage("xx")).toBeUndefined();
  });

  it("detects missing scheme translations for languages other than English and Hindi", () => {
    expect(schemeCopyNeedsEnglishFallback("en")).toBe(false);
    expect(schemeCopyNeedsEnglishFallback("hi")).toBe(false);
    expect(schemeCopyNeedsEnglishFallback("ta")).toBe(true);
    expect(schemeCopyNeedsEnglishFallback("ur")).toBe(true);
  });
});

describe("Privacy guardrails", () => {
  it("flags Aadhaar-like 12-digit sequences", () => {
    expect(containsTwelveDigitSequence("123456789012")).toBe(true);
    expect(containsTwelveDigitSequence("1234 5678 9012")).toBe(true);
    expect(containsTwelveDigitSequence("12345678901")).toBe(false);
  });

  it("flags PAN and mobile numbers as sensitive identifiers", () => {
    expect(containsSensitiveIdentifier("My PAN is ABCDE1234F")).toBe(true);
    expect(containsSensitiveIdentifier("Call me on 9876543210")).toBe(true);
    expect(containsSensitiveIdentifier("I am 42 years old and a farmer")).toBe(false);
  });
});

describe("Profile sanitising", () => {
  it("drops unknown keys and non-scalar values", () => {
    const cleaned = sanitizeProfile({
      age: 42,
      state: "MP",
      aadhaar: "123456789012",
      nested: { bad: true },
    });
    expect(cleaned).toEqual({ age: 42, state: "MP" });
    expect(countAnsweredFields(cleaned)).toBe(2);
  });
});

describe("Formatting and phone extraction", () => {
  it("formats rupee amounts and human-readable answers", () => {
    expect(formatINR(6000, "en")).toMatch(/6,000/);
    expect(formatINR(0, "en")).toMatch(/0/);
    expect(formatAnswer("age", 42, i18n.t)).toBe("42 years");
    expect(formatAnswer("has_bank_account", true, i18n.t)).toBe("Yes");
    expect(formatAnswer("state", "UP", i18n.t)).toBe("Uttar Pradesh");
  });

  it("extracts dialable helpline numbers without inventing them", () => {
    expect(extractPhoneNumber("Toll free: 1800-123 4567")).toBe("18001234567");
    expect(extractPhoneNumber("+91 11 2345 6789")).toBe("+911123456789");
    expect(extractPhoneNumber("Not verified for this draft; check the portal.")).toBeNull();
    for (const scheme of schemes) {
      expect(extractPhoneNumber(scheme.helpline)).toBeNull();
    }
  });
});

describe("i18n runtime", () => {
  it("loads Hindi lazily and keeps English fallback for untranslated languages", async () => {
    const enTitle = i18n.t("onboarding.title");
    expect(await setI18nLanguage("hi")).toBe(true);
    expect(i18n.t("onboarding.title")).not.toBe(enTitle);
    expect(await setI18nLanguage("ur")).toBe(false);
    expect(i18n.language).toBe("en");
    expect(i18n.t("onboarding.title")).toBe(enTitle);
  });
});

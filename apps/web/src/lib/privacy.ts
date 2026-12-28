/** Client-side PII guardrails. These run before any text can be sent or stored. */

/** Match 12 or more digits, optionally separated by single spaces or hyphens (Aadhaar-like). */
export function containsTwelveDigitSequence(text: string): boolean {
  return /\d(?:[\s-]?\d){11,}/.test(text);
}

/** Match common Indian identifiers in free text: Aadhaar-like numbers, PAN, or mobile numbers. */
export function containsSensitiveIdentifier(text: string): boolean {
  if (containsTwelveDigitSequence(text)) return true;
  if (/\b[A-Z]{5}\d{4}[A-Z]\b/i.test(text)) return true;
  const digitRuns = text.match(/\d[\d\s-]{8,}\d/g) ?? [];
  return digitRuns.some((run) => {
    const digits = run.replace(/\D/g, "");
    return digits.length === 10 && /^[6-9]/.test(digits);
  });
}

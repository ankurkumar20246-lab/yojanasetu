/**
 * Zero-PII share helpers. The summary contains only scheme names, official
 * links, helplines, and documents still to collect; profile answers, income,
 * category, and identifiers never enter it.
 */

import type { TFunction } from "i18next";
import * as QRCode from "qrcode";
import type {
  CheckedMap,
  ChecklistItem,
  MatchedSchemeSummary,
} from "./checklist";

export interface ShareSummaryInput {
  readonly t: TFunction;
  readonly matched: readonly MatchedSchemeSummary[];
  readonly items: readonly ChecklistItem[];
  readonly checked: CheckedMap;
}

export function buildShareSummary(input: ShareSummaryInput): string {
  const { t, matched, items, checked } = input;
  const lines: string[] = [t("share.shareHeading"), ""];

  lines.push(t("share.schemesHeading"));
  if (matched.length === 0) {
    lines.push(`- ${t("share.noSchemes")}`);
  } else {
    for (const entry of matched) {
      lines.push(`- ${entry.title}`);
      lines.push(`  ${entry.scheme.official_url}`);
      lines.push(`  ${t("detail.helplineTitle")}: ${entry.scheme.helpline}`);
    }
  }

  lines.push("");
  lines.push(t("share.documentsHeading"));
  const missing = items.filter((item) => checked[item.docId] !== true);
  if (missing.length === 0) {
    lines.push(`- ${t("share.noDocuments")}`);
  } else {
    for (const item of missing) {
      const requirement = item.mandatory ? t("checklist.required") : t("checklist.optional");
      lines.push(`- ${item.name} (${requirement})`);
    }
  }

  lines.push("");
  lines.push(t("share.disclaimer"));
  return lines.join("\n");
}

export function whatsappShareUrl(summary: string): string {
  return `https://wa.me/?text=${encodeURIComponent(summary)}`;
}

export function smsShareUrl(summary: string): string {
  return `sms:?body=${encodeURIComponent(summary)}`;
}

/** Offline SVG QR code from the bundled `qrcode` package. */
export async function renderQrSvg(summary: string): Promise<string> {
  return QRCode.toString(summary, {
    type: "svg",
    width: 232,
    margin: 1,
    errorCorrectionLevel: "M",
  });
}

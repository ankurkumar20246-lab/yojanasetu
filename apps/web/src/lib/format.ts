/** Locale-aware formatting for rupee amounts, field answers, and helper labels. */

import type { TFunction } from "i18next";
import { INPUT_KIND, isProfileField, type ProfileValue } from "./profileFields";

export function intlLocale(lang: string): string {
  if (lang === "hi") return "hi-IN";
  if (lang === "ta") return "ta-IN";
  return "en-IN";
}

export function formatINR(amount: number, lang = "en"): string {
  try {
    return new Intl.NumberFormat(intlLocale(lang), {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `INR ${Math.round(amount)}`;
  }
}

function trimNumber(value: number, maximumFractionDigits: number): string {
  try {
    return new Intl.NumberFormat("en-IN", { maximumFractionDigits }).format(value);
  } catch {
    return String(value);
  }
}

/** Human-readable answer for the application helper card and copy buttons. */
export function formatAnswer(field: string, value: ProfileValue, t: TFunction): string {
  if (typeof value === "boolean") {
    return value ? t("common.yes") : t("common.no");
  }
  if (typeof value === "number") {
    if (field === "age") return t("units.age", { value });
    if (field === "land_holding_hectares") {
      return t("units.hectares", { value: trimNumber(value, 2) });
    }
    if (field === "annual_income_inr") {
      return t("units.income", { value: formatINR(value) });
    }
    if (field === "family_size") return t("units.people", { value });
    if (field === "disability_percentage") return t("units.percent", { value });
    return String(value);
  }
  if (field === "state") {
    return t(`stateValues.${value}`, { defaultValue: value });
  }
  const kind = isProfileField(field) ? INPUT_KIND[field] : "text";
  if (kind === "enum") {
    return t(`optionValues.${value}`, { defaultValue: value });
  }
  return value;
}

export function fieldLabel(field: string, t: TFunction): string {
  return isProfileField(field) ? t(`fields.${field}.label`) : field;
}

/**
 * Help-center directory loader. Online, the optional FastAPI endpoint supplies
 * fresh rows; offline or on any failure, the bundled mirror of seed.py is used
 * without interrupting the page.
 */

import rawHelpCenters from "../generated/help-centers.json";
import {
  HELP_CENTER_TYPES,
  type HelpCenter,
  type HelpCenterType,
} from "../types/help";
import { fetchHelpCenters } from "./api";

const TYPE_SET: ReadonlySet<string> = new Set(HELP_CENTER_TYPES);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isHelpCenter(value: unknown): value is HelpCenter {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.center_type === "string" &&
    TYPE_SET.has(value.center_type) &&
    typeof value.state === "string" &&
    (typeof value.district === "string" || value.district === null) &&
    (typeof value.address === "string" || value.address === null) &&
    (typeof value.helpline === "string" || value.helpline === null) &&
    (typeof value.maps_url === "string" || value.maps_url === null) &&
    (typeof value.services_note === "string" || value.services_note === null) &&
    typeof value.needs_verification === "boolean"
  );
}

export function sanitizeHelpCenters(candidate: unknown): HelpCenter[] {
  if (!Array.isArray(candidate)) return [];
  return candidate.filter(isHelpCenter);
}

export const bundledHelpCenters: readonly HelpCenter[] = sanitizeHelpCenters(rawHelpCenters);

export interface HelpDirectoryResult {
  readonly centers: readonly HelpCenter[];
  readonly offline: boolean;
}

export interface HelpCenterFilters {
  readonly state: string;
  readonly district: string;
  readonly centerType: HelpCenterType | "";
}

export function filterHelpCenters(
  centers: readonly HelpCenter[],
  filters: HelpCenterFilters,
): HelpCenter[] {
  const state = filters.state.trim().toUpperCase();
  const district = filters.district.trim().toLowerCase();
  return centers.filter((center) => {
    if (state !== "ALL" && center.state.toUpperCase() !== state) return false;
    if (district !== "" && (center.district ?? "").toLowerCase() !== district) return false;
    if (filters.centerType !== "" && center.center_type !== filters.centerType) return false;
    return true;
  });
}

/** Try the optional API when online; fall back seamlessly to bundled data. */
export async function loadHelpDirectory(online: boolean): Promise<HelpDirectoryResult> {
  if (!online || (typeof navigator !== "undefined" && navigator.onLine === false)) {
    return { centers: bundledHelpCenters, offline: true };
  }
  try {
    const response = await fetchHelpCenters();
    const centers = sanitizeHelpCenters(response.help_centers);
    if (!Array.isArray(response.help_centers)) throw new Error("Invalid help center list");
    return { centers, offline: false };
  } catch {
    return { centers: bundledHelpCenters, offline: true };
  }
}

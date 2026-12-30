/** Browser-facing types for the help-center directory and safety contacts. */

export const HELP_CENTER_TYPES = [
  "csc",
  "panchayat",
  "block_office",
  "district_welfare",
  "helpline",
] as const;

export type HelpCenterType = (typeof HELP_CENTER_TYPES)[number];

export interface HelpCenter {
  readonly id: string;
  readonly name: string;
  readonly center_type: HelpCenterType;
  readonly state: string;
  readonly district: string | null;
  readonly address: string | null;
  readonly helpline: string | null;
  readonly maps_url: string | null;
  readonly services_note: string | null;
  readonly needs_verification: boolean;
}

export interface HelpCenterListResponse {
  readonly help_centers: readonly HelpCenter[];
  readonly total: number;
}

/** Districts covered by the seeded Uttar Pradesh help-center records. */
export const UP_HELP_DISTRICTS = [
  "Lucknow",
  "Varanasi",
  "Prayagraj",
  "Kanpur Nagar",
  "Gorakhpur",
] as const;

export const CYBERCRIME_HELPLINE = "1930";
export const CYBERCRIME_PORTAL_URL = "https://cybercrime.gov.in/";
export const UP_CM_HELPLINE = "1076";

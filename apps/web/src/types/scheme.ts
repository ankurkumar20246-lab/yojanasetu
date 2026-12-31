/** Browser-facing types for the bundled scheme snapshot and language registry. */

export interface LocalizedText {
  readonly en: string;
  readonly hi?: string;
  readonly [lang: string]: string | undefined;
}

export interface RuleClause {
  readonly id: string;
  readonly field: string;
  readonly condition: Readonly<Record<string, unknown>>;
  readonly pass_reason_en: string;
  readonly fail_reason_en: string;
  readonly pass_reason_hi: string;
  readonly fail_reason_hi: string;
}

export interface RequiredDocument {
  readonly id: string;
  readonly name_en: string;
  readonly name_hi: string;
  readonly mandatory: boolean;
  readonly note: string | null;
}

export interface ApplicationSteps {
  readonly online: readonly string[];
  readonly offline: readonly string[];
}

export interface SchemeTestCase {
  readonly name: string;
  readonly profile: Readonly<Record<string, unknown>>;
  readonly expected_status: string;
  readonly expected_missing_fields?: readonly string[];
}

export interface Scheme {
  readonly id: string;
  readonly slug: string;
  readonly version: string;
  readonly level: string;
  readonly state: string;
  readonly category: string;
  readonly title: LocalizedText;
  readonly summary: LocalizedText;
  readonly benefit_summary: LocalizedText;
  readonly who_is_it_for: LocalizedText;
  readonly estimated_annual_benefit_inr: number | null;
  readonly benefit_type: string;
  readonly mutually_exclusive_with: readonly string[];
  readonly eligibility_rules: Readonly<Record<string, unknown>>;
  readonly rule_clauses: readonly RuleClause[];
  readonly required_documents: readonly RequiredDocument[];
  readonly application_steps: ApplicationSteps;
  readonly official_url: string;
  readonly helpline: string;
  readonly deadlines: string;
  readonly source_url: string;
  readonly last_verified: string;
  readonly owner: string;
  readonly needs_verification: boolean;
  readonly safety_note: string;
  readonly test_cases: readonly SchemeTestCase[];
}

export interface LanguageEntry {
  readonly code: string;
  readonly english_name: string;
  readonly native_name: string;
  readonly script: string;
  readonly bhashini_code: string;
  readonly web_speech_code: string;
  readonly rtl: boolean;
  readonly tier: string;
}

export interface LanguageRegistry {
  readonly schema_version: string;
  readonly default_language: string;
  readonly core_languages: readonly string[];
  readonly languages: readonly LanguageEntry[];
}

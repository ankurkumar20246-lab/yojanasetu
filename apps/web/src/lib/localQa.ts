/**
 * Offline grounded keyword search over the bundled scheme snapshot.
 * Mirrors the deterministic BM25 retriever in apps/api/app/services/rag_qa.py
 * so the browser can answer from verified fields without any network call.
 */

import type { QACitation, QAResponse } from "../services/api";
import { localized, schemes } from "./schemes";
import type { Scheme } from "../types/scheme";

export const UNKNOWN_ANSWER = "I don't know — this is not covered in YojanaSetu's verified scheme records.";
export const QA_DISCLAIMER =
  "Information only — does not decide eligibility. Confirm details on the official source.";

const UNKNOWN_ANSWERS: Readonly<Record<string, string>> = {
  en: UNKNOWN_ANSWER,
  hi: "मुझे नहीं पता — यह YojanaSetu के सत्यापित योजना रिकॉर्ड में शामिल नहीं है।",
  ta: "எனக்குத் தெரியாது — இது YojanaSetu-இன் சரிபார்க்கப்பட்ட திட்டப் பதிவுகளில் இல்லை.",
};

const DISCLAIMERS: Readonly<Record<string, string>> = {
  en: QA_DISCLAIMER,
  hi: "केवल जानकारी — यह पात्रता तय नहीं करता। आधिकारिक स्रोत पर विवरण की पुष्टि करें।",
  ta: "தகவல் மட்டுமே — இது தகுதியை தீர்மானிக்காது. அதிகாரப்பூர்வ ஆதாரத்தில் விவரங்களை உறுதிப்படுத்தவும்.",
};

const TOKEN_PATTERN = /[\p{L}\p{N}\p{M}_]+/gu;

const STOPWORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "can",
  "do",
  "does",
  "for",
  "from",
  "how",
  "i",
  "in",
  "is",
  "it",
  "me",
  "my",
  "of",
  "on",
  "or",
  "scheme",
  "schemes",
  "tell",
  "the",
  "to",
  "what",
  "when",
  "where",
  "which",
  "who",
  "why",
  "with",
  "yojana",
  "yojanasetu",
  "क्या",
  "की",
  "का",
  "के",
  "में",
  "है",
  "हैं",
  "और",
  "से",
  "को",
  "योजना",
]);

export function tokenize(text: string): string[] {
  const matches = text.match(TOKEN_PATTERN) ?? [];
  return matches
    .map((token) => token.toLowerCase())
    .filter((token) => token.length >= 2 && !STOPWORDS.has(token));
}

interface Chunk {
  readonly schemeId: string;
  readonly slug: string;
  readonly title: string;
  readonly section: string;
  readonly sourceUrl: string;
  readonly text: string;
}

interface IndexedChunk {
  readonly chunk: Chunk;
  readonly tokens: readonly string[];
}

function clean(text: string): string {
  return text.replace(/\s+/g, " ").trim();
}

function localizedPair(
  pair: { readonly name_en: string; readonly name_hi: string },
  lang: string,
): string {
  return lang === "hi" ? pair.name_hi || pair.name_en : pair.name_en;
}

function buildChunks(lang: string, schemeFilter: string | undefined): IndexedChunk[] {
  const resolvedLang = lang === "hi" ? "hi" : "en";
  const source = schemeFilter ? schemes.filter((scheme) => scheme.slug === schemeFilter) : schemes;
  const chunks: Chunk[] = [];

  for (const scheme of source) {
    const title = localized(scheme.title, resolvedLang);
    const sections: Array<readonly [string, string]> = [];
    const singleFields: ReadonlyArray<readonly [string, string]> = [
      ["summary", localized(scheme.summary, resolvedLang)],
      ["benefits", localized(scheme.benefit_summary, resolvedLang)],
      ["who_is_it_for", localized(scheme.who_is_it_for, resolvedLang)],
      ["deadlines", scheme.deadlines],
      ["helpline", scheme.helpline],
      ["owner", scheme.owner],
      ["safety_note", scheme.safety_note],
    ];
    for (const [section, text] of singleFields) {
      if (text) sections.push([section, text]);
    }

    const documents = scheme.required_documents
      .map((doc) => {
        const name = localizedPair(doc, resolvedLang);
        return doc.note ? `${name}: ${doc.note}` : name;
      })
      .filter((item) => item.trim() !== "");
    if (documents.length > 0) sections.push(["documents", documents.join("; ")]);

    const steps: string[] = [];
    if (scheme.application_steps.online.length > 0) {
      steps.push(`Online: ${scheme.application_steps.online.join("; ")}`);
    }
    if (scheme.application_steps.offline.length > 0) {
      steps.push(`Offline: ${scheme.application_steps.offline.join("; ")}`);
    }
    if (steps.length > 0) sections.push(["application_steps", steps.join(" ")]);

    const clauseTexts: string[] = [];
    for (const clause of scheme.rule_clauses) {
      const pass = resolvedLang === "hi" ? clause.pass_reason_hi || clause.pass_reason_en : clause.pass_reason_en;
      const fail = resolvedLang === "hi" ? clause.fail_reason_hi || clause.fail_reason_en : clause.fail_reason_en;
      if (pass) clauseTexts.push(pass);
      if (fail) clauseTexts.push(fail);
    }
    if (clauseTexts.length > 0) {
      sections.push(["eligibility_clauses", Array.from(new Set(clauseTexts)).join(" ")]);
    }

    for (const [section, raw] of sections) {
      const text = clean(raw);
      if (!text) continue;
      chunks.push({
        schemeId: scheme.id,
        slug: scheme.slug,
        title,
        section,
        sourceUrl: scheme.source_url,
        text,
      });
    }
  }

  return chunks.map((chunk) => ({
    chunk,
    tokens: tokenize(`${chunk.title} ${chunk.section.replace(/_/g, " ")} ${chunk.text}`),
  }));
}

const indexCache = new Map<string, IndexedChunk[]>();

function getIndex(lang: string, schemeFilter: string | undefined): IndexedChunk[] {
  const key = `${lang === "hi" ? "hi" : "en"}:${schemeFilter ?? "*"}`;
  const cached = indexCache.get(key);
  if (cached) return cached;
  const built = buildChunks(lang, schemeFilter);
  indexCache.set(key, built);
  return built;
}

function scoreChunks(
  question: string,
  lang: string,
  schemeFilter: string | undefined,
): Array<{ chunk: Chunk; score: number }> {
  const queryTokens = tokenize(question);
  if (queryTokens.length === 0) return [];
  const indexed = getIndex(lang, schemeFilter);
  if (indexed.length === 0) return [];

  const documentFrequency = new Map<string, number>();
  let totalLength = 0;
  for (const item of indexed) {
    totalLength += item.tokens.length;
    for (const token of new Set(item.tokens)) {
      documentFrequency.set(token, (documentFrequency.get(token) ?? 0) + 1);
    }
  }
  const averageLength = indexed.length > 0 ? totalLength / indexed.length : 0;
  const k1 = 1.5;
  const b = 0.75;
  const totalDocuments = indexed.length;
  const uniqueQuery = Array.from(new Set(queryTokens));
  const requiredMatches = Math.max(1, Math.ceil(uniqueQuery.length * 0.5));

  const scored: Array<{ chunk: Chunk; score: number }> = [];
  for (const item of indexed) {
    const counts = new Map<string, number>();
    for (const token of item.tokens) counts.set(token, (counts.get(token) ?? 0) + 1);
    let score = 0;
    let matched = 0;
    for (const term of uniqueQuery) {
      const frequency = counts.get(term) ?? 0;
      if (frequency === 0) continue;
      matched += 1;
      const df = documentFrequency.get(term) ?? 0;
      const idf = Math.log(1 + (totalDocuments - df + 0.5) / (df + 0.5));
      const lengthRatio = averageLength > 0 ? item.tokens.length / averageLength : 1;
      const denominator = frequency + k1 * (1 - b + b * lengthRatio);
      score += (idf * (frequency * (k1 + 1))) / denominator;
    }
    if (score > 0 && matched >= requiredMatches) {
      scored.push({ chunk: item.chunk, score: Math.round(score * 1e6) / 1e6 });
    }
  }
  scored.sort((left, right) => {
    if (right.score !== left.score) return right.score - left.score;
    if (left.chunk.slug !== right.chunk.slug) return left.chunk.slug < right.chunk.slug ? -1 : 1;
    return left.chunk.section < right.chunk.section ? -1 : 1;
  });
  return scored.slice(0, 2);
}

function excerpt(text: string, limit = 360): string {
  if (text.length <= limit) return text;
  return `${text.slice(0, limit - 1).trimEnd()}…`;
}

export interface LocalQASearchOptions {
  readonly lang: string;
  readonly schemeSlug?: string;
}

/** Answer from bundled records only; unknown questions return grounded: false. */
export function answerLocally(question: string, options: LocalQASearchOptions): QAResponse {
  const langKey = options.lang in UNKNOWN_ANSWERS ? options.lang : "en";
  const disclaimer = DISCLAIMERS[langKey] ?? QA_DISCLAIMER;
  const scored = scoreChunks(question, options.lang, options.schemeSlug);
  if (scored.length === 0) {
    return {
      answer: UNKNOWN_ANSWERS[langKey] ?? UNKNOWN_ANSWER,
      grounded: false,
      citations: [],
      disclaimer,
    };
  }

  const citations: QACitation[] = [];
  const excerpts: string[] = [];
  const seen = new Set<string>();
  for (const item of scored) {
    const key = `${item.chunk.slug}:${item.chunk.section}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const text = excerpt(item.chunk.text);
    excerpts.push(text);
    citations.push({
      scheme_id: item.chunk.schemeId,
      slug: item.chunk.slug,
      title: item.chunk.title,
      section: item.chunk.section,
      source_url: item.chunk.sourceUrl,
      excerpt: text,
    });
  }

  return {
    answer: excerpts.join("\n\n"),
    grounded: true,
    citations,
    disclaimer,
  };
}

export function findBundledScheme(slug: string | undefined): Scheme | undefined {
  if (!slug) return undefined;
  return schemes.find((scheme) => scheme.slug === slug);
}

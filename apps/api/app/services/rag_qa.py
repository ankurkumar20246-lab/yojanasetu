"""Strictly grounded, pure-Python retrieval Q&A over reviewed scheme YAML.

Only fields already present in the loaded scheme records are indexed. The
retriever uses deterministic chunking and BM25-style scoring with no external
model, vector database, or network dependency. Answers are extractive and
always carry citations; unsupported questions return ``grounded: false``.
"""

from __future__ import annotations

import math
import re
from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from typing import TypedDict

from .catalog import localize_text

UNKNOWN_ANSWER = "I don't know — this is not covered in YojanaSetu's verified scheme records."
UNKNOWN_ANSWERS: dict[str, str] = {
    "en": UNKNOWN_ANSWER,
    "hi": "मुझे नहीं पता — यह YojanaSetu के सत्यापित योजना रिकॉर्ड में शामिल नहीं है।",
    "ta": "எனக்குத் தெரியாது — இது YojanaSetu-இன் சரிபார்க்கப்பட்ட திட்டப் பதிவுகளில் இல்லை.",
}
DISCLAIMER = (
    "Information only — does not decide eligibility. Confirm details on the official source."
)
DISCLAIMERS: dict[str, str] = {
    "en": DISCLAIMER,
    "hi": "केवल जानकारी — यह पात्रता तय नहीं करता। आधिकारिक स्रोत पर विवरण की पुष्टि करें।",
    "ta": "தகவல் மட்டுமே — இது தகுதியை தீர்மானிக்காது. அதிகாரப்பூர்வ ஆதாரத்தில் விவரங்களை உறுதிப்படுத்தவும்.",
}

_TOKEN_PATTERN = re.compile(r"[\w\u0900-\u097F]+", re.UNICODE)
_STOPWORDS = frozenset(
    {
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
    }
)


class CitationDict(TypedDict):
    scheme_id: str
    slug: str
    title: str
    section: str
    source_url: str
    excerpt: str


class QAResultDict(TypedDict):
    answer: str
    grounded: bool
    citations: list[CitationDict]
    disclaimer: str


@dataclass(frozen=True)
class SchemeChunk:
    scheme_id: str
    slug: str
    title: str
    section: str
    source_url: str
    lang: str
    text: str


@dataclass(frozen=True)
class ScoredChunk:
    chunk: SchemeChunk
    score: float


def tokenize(text: str) -> list[str]:
    """Lowercase and split text into meaningful Unicode word tokens."""

    tokens = [match.group(0).lower() for match in _TOKEN_PATTERN.finditer(text)]
    return [token for token in tokens if len(token) >= 2 and token not in _STOPWORDS]


def _pick_localized_pair(item: Mapping[str, object], lang: str) -> str:
    if lang == "hi":
        hindi = item.get("name_hi")
        if isinstance(hindi, str) and hindi:
            return hindi
    english = item.get("name_en")
    return english if isinstance(english, str) else ""


def _string_list(value: object) -> list[str]:
    if not isinstance(value, list):
        return []
    return [item for item in value if isinstance(item, str)]


def build_chunks(schemes: Sequence[Mapping[str, object]], lang: str) -> list[SchemeChunk]:
    """Deterministically build text chunks from documented scheme YAML fields only."""

    resolved_lang = "hi" if lang == "hi" else "en"
    chunks: list[SchemeChunk] = []
    for scheme in schemes:
        scheme_id = scheme.get("id")
        slug = scheme.get("slug")
        source_url = scheme.get("source_url")
        if (
            not isinstance(scheme_id, str)
            or not isinstance(slug, str)
            or not isinstance(source_url, str)
        ):
            continue
        title = localize_text(scheme.get("title"), lang)
        sections: list[tuple[str, str]] = []

        for field, section in (
            ("summary", "summary"),
            ("benefit_summary", "benefits"),
            ("who_is_it_for", "who_is_it_for"),
            ("deadlines", "deadlines"),
            ("helpline", "helpline"),
            ("owner", "owner"),
            ("safety_note", "safety_note"),
        ):
            text = localize_text(scheme.get(field), lang)
            if text:
                sections.append((section, text))

        documents: list[str] = []
        raw_documents = scheme.get("required_documents")
        if isinstance(raw_documents, list):
            for document in raw_documents:
                if not isinstance(document, Mapping):
                    continue
                name = _pick_localized_pair(document, lang)
                note = document.get("note")
                if name:
                    documents.append(
                        f"{name}: {note}" if isinstance(note, str) and note else name
                    )
        if documents:
            sections.append(("documents", "; ".join(documents)))

        steps = scheme.get("application_steps")
        if isinstance(steps, Mapping):
            step_parts: list[str] = []
            online = _string_list(steps.get("online"))
            offline = _string_list(steps.get("offline"))
            if online:
                step_parts.append("Online: " + "; ".join(online))
            if offline:
                step_parts.append("Offline: " + "; ".join(offline))
            if step_parts:
                sections.append(("application_steps", " ".join(step_parts)))

        clauses: list[str] = []
        raw_clauses = scheme.get("rule_clauses")
        if isinstance(raw_clauses, list):
            for clause in raw_clauses:
                if not isinstance(clause, Mapping):
                    continue
                if resolved_lang == "hi":
                    pass_reason = clause.get("pass_reason_hi") or clause.get("pass_reason_en")
                    fail_reason = clause.get("fail_reason_hi") or clause.get("fail_reason_en")
                else:
                    pass_reason = clause.get("pass_reason_en")
                    fail_reason = clause.get("fail_reason_en")
                if isinstance(pass_reason, str) and pass_reason:
                    clauses.append(pass_reason)
                if isinstance(fail_reason, str) and fail_reason:
                    clauses.append(fail_reason)
        if clauses:
            sections.append(("eligibility_clauses", " ".join(dict.fromkeys(clauses))))

        for section, text in sections:
            cleaned = " ".join(text.split())
            if not cleaned:
                continue
            chunks.append(
                SchemeChunk(
                    scheme_id=scheme_id,
                    slug=slug,
                    title=title,
                    section=section,
                    source_url=source_url,
                    lang=resolved_lang,
                    text=cleaned,
                )
            )
    return chunks


class SchemeRetriever:
    """Deterministic BM25 retriever over chunked scheme fields."""

    def __init__(
        self,
        schemes: Sequence[Mapping[str, object]],
        *,
        k1: float = 1.5,
        b: float = 0.75,
    ) -> None:
        self._schemes = tuple(dict(scheme) for scheme in schemes)
        self._k1 = k1
        self._b = b
        self._cache: dict[
            str, tuple[list[SchemeChunk], list[list[str]], dict[str, int], float]
        ] = {}

    def _index(
        self, lang: str, scheme_slug: str | None = None
    ) -> tuple[list[SchemeChunk], list[list[str]], dict[str, int], float]:
        resolved_lang = "hi" if lang == "hi" else "en"
        cache_key = resolved_lang
        if cache_key not in self._cache:
            chunks = build_chunks(self._schemes, resolved_lang)
            documents = [
                tokenize(f"{chunk.title} {chunk.section.replace('_', ' ')} {chunk.text}")
                for chunk in chunks
            ]
            document_frequency: dict[str, int] = {}
            for tokens in documents:
                for token in set(tokens):
                    document_frequency[token] = document_frequency.get(token, 0) + 1
            total_length = sum(len(tokens) for tokens in documents)
            average_length = total_length / len(documents) if documents else 0.0
            self._cache[cache_key] = (chunks, documents, document_frequency, average_length)
        chunks, documents, document_frequency, average_length = self._cache[cache_key]
        if scheme_slug is None:
            return chunks, documents, document_frequency, average_length
        indices = [index for index, chunk in enumerate(chunks) if chunk.slug == scheme_slug]
        scoped_chunks = [chunks[index] for index in indices]
        scoped_documents = [documents[index] for index in indices]
        scoped_frequency: dict[str, int] = {}
        for tokens in scoped_documents:
            for token in set(tokens):
                scoped_frequency[token] = scoped_frequency.get(token, 0) + 1
        scoped_total_length = sum(len(tokens) for tokens in scoped_documents)
        scoped_average = (
            scoped_total_length / len(scoped_documents) if scoped_documents else 0.0
        )
        return scoped_chunks, scoped_documents, scoped_frequency, scoped_average

    def search(
        self,
        question: str,
        lang: str = "en",
        *,
        scheme_slug: str | None = None,
        top_k: int = 3,
    ) -> list[ScoredChunk]:
        """Return the highest-scoring grounded chunks for ``question``."""

        query_tokens = tokenize(question)
        if not query_tokens:
            return []
        chunks, documents, document_frequency, average_length = self._index(
            lang, scheme_slug
        )
        if not chunks:
            return []
        total_documents = len(chunks)
        unique_query = list(dict.fromkeys(query_tokens))
        required_matches = max(1, math.ceil(len(unique_query) * 0.5))
        scored: list[ScoredChunk] = []
        for chunk, tokens in zip(chunks, documents, strict=True):
            term_counts = Counter(tokens)
            score = 0.0
            matched_terms = 0
            for term in unique_query:
                frequency = term_counts.get(term, 0)
                if frequency == 0:
                    continue
                matched_terms += 1
                df = document_frequency.get(term, 0)
                idf = math.log(1.0 + (total_documents - df + 0.5) / (df + 0.5))
                denominator = frequency + self._k1 * (
                    1.0
                    - self._b
                    + self._b * (len(tokens) / average_length if average_length else 1.0)
                )
                score += idf * (frequency * (self._k1 + 1.0)) / denominator
            if score > 0.0 and matched_terms >= required_matches:
                scored.append(ScoredChunk(chunk=chunk, score=round(score, 6)))
        scored.sort(key=lambda item: (-item.score, item.chunk.slug, item.chunk.section))
        return scored[: max(1, top_k)]


def _excerpt(text: str, limit: int = 360) -> str:
    if len(text) <= limit:
        return text
    return text[: limit - 1].rstrip() + "…"


def answer_question(
    retriever: SchemeRetriever,
    question: str,
    lang: str = "en",
    scheme_slug: str | None = None,
) -> QAResultDict:
    """Answer strictly from retrieved chunks, or return the localized unknown answer."""

    disclaimer = DISCLAIMERS.get(lang, DISCLAIMER)
    scored = retriever.search(question, lang, scheme_slug=scheme_slug, top_k=2)
    if not scored:
        return {
            "answer": UNKNOWN_ANSWERS.get(lang, UNKNOWN_ANSWER),
            "grounded": False,
            "citations": [],
            "disclaimer": disclaimer,
        }

    citations: list[CitationDict] = []
    excerpts: list[str] = []
    seen: set[tuple[str, str]] = set()
    for item in scored:
        chunk = item.chunk
        key = (chunk.slug, chunk.section)
        if key in seen:
            continue
        seen.add(key)
        excerpt = _excerpt(chunk.text)
        excerpts.append(excerpt)
        citations.append(
            {
                "scheme_id": chunk.scheme_id,
                "slug": chunk.slug,
                "title": chunk.title,
                "section": chunk.section,
                "source_url": chunk.source_url,
                "excerpt": excerpt,
            }
        )
    return {
        "answer": "\n\n".join(excerpts),
        "grounded": True,
        "citations": citations,
        "disclaimer": disclaimer,
    }


__all__ = [
    "CitationDict",
    "DISCLAIMER",
    "DISCLAIMERS",
    "QAResultDict",
    "SchemeChunk",
    "SchemeRetriever",
    "UNKNOWN_ANSWER",
    "UNKNOWN_ANSWERS",
    "answer_question",
    "build_chunks",
    "tokenize",
]

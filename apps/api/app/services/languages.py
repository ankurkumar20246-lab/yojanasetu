"""Access and validate entries in the canonical language registry."""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path

from ..rules_engine.loader import schema_dir


@cache
def load_languages() -> dict[str, object]:
    """Return the parsed ``packages/rules-schema/languages.json`` registry."""

    path: Path = schema_dir() / "languages.json"
    with path.open(encoding="utf-8") as handle:
        data = json.load(handle)
    if not isinstance(data, dict):
        raise ValueError("languages.json must contain a JSON object")
    return data


@cache
def language_codes() -> frozenset[str]:
    """Return the set of supported two/three-letter language codes."""

    languages = load_languages().get("languages")
    if not isinstance(languages, list):
        return frozenset()
    codes: set[str] = set()
    for entry in languages:
        if isinstance(entry, dict):
            code = entry.get("code")
            if isinstance(code, str):
                codes.add(code)
    return frozenset(codes)


def validate_language_code(value: str) -> str:
    """Return ``value`` unchanged when it is a registered language code."""

    if value not in language_codes():
        raise ValueError(f"Unsupported language code: {value!r}")
    return value

#!/usr/bin/env python3
"""Fail when any YojanaSetu scheme record is stale, undated, or has an invalid date.

Scans ``schemes/**/*.yaml`` (and ``.yml``) for ``last_verified`` at the top level or
under ``metadata.last_verified``. Exits with status 1 when any record is older than
180 days or lacks a valid ISO calendar date (``YYYY-MM-DD``), and prints a summary
table either way.

Usage:
    python scripts/check_scheme_freshness.py [--root PATH] [--today YYYY-MM-DD]
"""

from __future__ import annotations

import argparse
import re
import sys
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date, datetime
from pathlib import Path
from typing import cast

import yaml

MAX_FRESHNESS_DAYS = 180
DUE_SOON_AFTER_DAYS = 150
ISO_DATE_PATTERN = re.compile(r"^\d{4}-\d{2}-\d{2}$")
REPO_ROOT = Path(__file__).resolve().parents[1]


@dataclass(frozen=True)
class FreshnessRow:
    """One row of the freshness report."""

    source: str
    scheme: str
    level: str
    last_verified: str
    age_days: int | None
    status: str
    detail: str


def parse_args(argv: Sequence[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Check that every scheme YAML was verified within the last 180 days."
    )
    parser.add_argument(
        "--root",
        type=Path,
        default=REPO_ROOT,
        help="Repository root containing the schemes/ directory (default: repository root).",
    )
    parser.add_argument(
        "--today",
        default=None,
        help="Override today's date as YYYY-MM-DD (useful for tests and scheduled audits).",
    )
    return parser.parse_args(argv)


def parse_today(value: str | None) -> date:
    if value is None:
        return date.today()
    if not ISO_DATE_PATTERN.match(value):
        raise ValueError(f"--today must be an ISO date (YYYY-MM-DD), got {value!r}")
    return date.fromisoformat(value)


def iter_scheme_files(schemes_root: Path) -> list[Path]:
    if not schemes_root.is_dir():
        return []
    files = [*schemes_root.rglob("*.yaml"), *schemes_root.rglob("*.yml")]
    return sorted(files, key=lambda path: path.as_posix().lower())


def extract_last_verified(record: Mapping[str, object]) -> object:
    """Return last_verified from the top level or metadata, or None when absent."""

    if "last_verified" in record:
        return record["last_verified"]
    metadata = record.get("metadata")
    if isinstance(metadata, Mapping):
        metadata_map = cast(Mapping[str, object], metadata)
        if "last_verified" in metadata_map:
            return metadata_map["last_verified"]
    return None


def normalize_date(raw: object) -> tuple[str | None, date | None, str]:
    """Return (display value, parsed date, problem) for a raw YAML value."""

    if raw is None:
        return "(missing)", None, "missing last_verified date"
    if isinstance(raw, datetime):
        return raw.isoformat(), None, "last_verified must be a calendar date, not a timestamp"
    if isinstance(raw, date):
        return raw.isoformat(), raw, ""
    if not isinstance(raw, str):
        return repr(raw), None, "last_verified must be an ISO date string (YYYY-MM-DD)"
    stripped = raw.strip()
    if not ISO_DATE_PATTERN.match(stripped):
        return raw, None, "last_verified must use the ISO date format YYYY-MM-DD"
    try:
        return stripped, date.fromisoformat(stripped), ""
    except ValueError:
        return raw, None, "last_verified is not a valid calendar date"


def check_file(path: Path, root: Path, today: date) -> FreshnessRow:
    rel = path.relative_to(root).as_posix()
    try:
        raw_text = path.read_text(encoding="utf-8")
        loaded: object = yaml.safe_load(raw_text)
    except (OSError, UnicodeDecodeError) as exc:
        return FreshnessRow(rel, rel, "-", "-", None, "INVALID", f"cannot read file: {exc}")
    except yaml.YAMLError as exc:
        problem = " ".join(str(exc).split())
        return FreshnessRow(rel, rel, "-", "-", None, "INVALID", f"YAML parse error: {problem}")

    if not isinstance(loaded, Mapping):
        return FreshnessRow(
            rel, rel, "-", "-", None, "INVALID", "YAML document must be a mapping"
        )
    record = cast(Mapping[str, object], loaded)

    raw_id = record.get("id")
    scheme = raw_id.strip() if isinstance(raw_id, str) and raw_id.strip() else rel
    raw_level = record.get("level")
    level = raw_level.strip() if isinstance(raw_level, str) and raw_level.strip() else path.parent.name

    last_verified, verified_on, problem = normalize_date(extract_last_verified(record))
    if verified_on is None:
        return FreshnessRow(rel, scheme, level, last_verified, None, "INVALID", problem)

    age = (today - verified_on).days
    if age < 0:
        return FreshnessRow(
            rel,
            scheme,
            level,
            last_verified,
            None,
            "INVALID",
            f"last_verified {last_verified} is {-age} day(s) in the future",
        )
    if age > MAX_FRESHNESS_DAYS:
        return FreshnessRow(
            rel,
            scheme,
            level,
            last_verified,
            age,
            "STALE",
            f"last_verified {last_verified} is {age} days old (limit {MAX_FRESHNESS_DAYS})",
        )
    if age > DUE_SOON_AFTER_DAYS:
        return FreshnessRow(
            rel,
            scheme,
            level,
            last_verified,
            age,
            "DUE SOON",
            f"last_verified {last_verified} is {age} days old; re-verify before day "
            f"{MAX_FRESHNESS_DAYS + 1}",
        )
    return FreshnessRow(rel, scheme, level, last_verified, age, "FRESH", "")


def render_table(headers: Sequence[str], rows: Sequence[Sequence[str]]) -> str:
    columns = [list(headers), *[list(row) for row in rows]]
    widths = [max(len(str(cell)) for cell in column) for column in zip(*columns, strict=True)]
    border = "+" + "+".join("-" * (width + 2) for width in widths) + "+"

    def format_row(row: Sequence[str]) -> str:
        cells = [f" {cell!s:<{width}} " for cell, width in zip(row, widths, strict=True)]
        return "|" + "|".join(cells) + "|"

    lines = [border, format_row(headers), border]
    lines.extend(format_row(row) for row in rows)
    lines.append(border)
    return "\n".join(lines)


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        today = parse_today(args.today)
    except ValueError as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 2

    root = args.root.resolve()
    schemes_root = root / "schemes"
    files = iter_scheme_files(schemes_root)
    if not files:
        print(f"ERROR: no scheme YAML files found under {schemes_root}", file=sys.stderr)
        return 1

    rows = [check_file(path, root, today) for path in files]
    table_rows = [
        (
            row.scheme,
            row.level,
            row.last_verified,
            str(row.age_days) if row.age_days is not None else "-",
            row.status,
        )
        for row in rows
    ]

    counts = {status: 0 for status in ("FRESH", "DUE SOON", "STALE", "INVALID")}
    for row in rows:
        counts[row.status] += 1

    print(f"Scheme freshness guard (limit: {MAX_FRESHNESS_DAYS} days, as of {today.isoformat()})")
    print(f"Scanned {len(files)} scheme file(s) under {schemes_root}")
    print()
    print(render_table(("Scheme", "Level", "Last verified", "Age (days)", "Status"), table_rows))
    print()
    print(
        "Summary: "
        f"{len(rows)} checked | {counts['FRESH']} fresh | {counts['DUE SOON']} due soon | "
        f"{counts['STALE']} stale | {counts['INVALID']} invalid"
    )

    problems = [row for row in rows if row.status in ("STALE", "INVALID")]
    if problems:
        print()
        print(f"FAIL: {len(problems)} scheme record(s) failed the {MAX_FRESHNESS_DAYS}-day guard:")
        for row in problems:
            print(f"  - {row.source}: {row.detail}")
        return 1

    due_soon = [row for row in rows if row.status == "DUE SOON"]
    if due_soon:
        print()
        print("Note: records listed as DUE SOON should be re-verified before they expire:")
        for row in due_soon:
            print(f"  - {row.source}: {row.detail}")
    print()
    print(f"PASS: all {len(rows)} scheme records were verified within {MAX_FRESHNESS_DAYS} days.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

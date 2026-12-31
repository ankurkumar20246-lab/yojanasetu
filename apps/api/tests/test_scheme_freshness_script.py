"""Tests for the repository-level 180-day scheme freshness guard."""

from __future__ import annotations

import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[3]
SCRIPT = REPO_ROOT / "scripts" / "check_scheme_freshness.py"


def run_guard(root: Path, today: str = "2026-12-31") -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        [sys.executable, str(SCRIPT), "--root", str(root), "--today", today],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )


def write_scheme(root: Path, relative: str, text: str) -> None:
    path = root / "schemes" / relative
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text, encoding="utf-8")


def test_fresh_and_exactly_180_day_records_pass_with_metadata_fallback(tmp_path: Path) -> None:
    write_scheme(
        tmp_path,
        "central/fresh.yaml",
        'id: fresh-scheme\nlevel: central\nlast_verified: "2026-12-30"\n',
    )
    # 2026-07-04 is exactly 180 days before 2026-12-31 and must still pass (due soon).
    write_scheme(
        tmp_path,
        "up/boundary.yaml",
        'id: boundary-scheme\nlevel: up\nmetadata:\n  last_verified: "2026-07-04"\n',
    )
    result = run_guard(tmp_path)
    assert result.returncode == 0, result.stderr
    assert "fresh-scheme" in result.stdout
    assert "boundary-scheme" in result.stdout
    assert "1 fresh | 1 due soon | 0 stale | 0 invalid" in result.stdout
    assert "PASS:" in result.stdout


def test_record_older_than_180_days_fails_with_exit_code_one(tmp_path: Path) -> None:
    write_scheme(
        tmp_path,
        "central/stale.yaml",
        'id: stale-scheme\nlevel: central\nlast_verified: "2026-07-03"\n',
    )
    write_scheme(
        tmp_path,
        "central/good.yaml",
        'id: good-scheme\nlevel: central\nlast_verified: "2026-12-30"\n',
    )
    result = run_guard(tmp_path)
    assert result.returncode == 1
    assert "STALE" in result.stdout
    assert "1 stale" in result.stdout
    assert "schemes/central/stale.yaml" in result.stdout
    assert "181 days old" in result.stdout


def test_missing_invalid_and_future_dates_fail(tmp_path: Path) -> None:
    write_scheme(tmp_path, "central/missing.yaml", "id: missing-date\nlevel: central\n")
    write_scheme(
        tmp_path,
        "central/bad-calendar.yaml",
        'id: bad-calendar\nlevel: central\nlast_verified: "2026-02-30"\n',
    )
    write_scheme(
        tmp_path,
        "central/bad-format.yaml",
        'id: bad-format\nlevel: central\nlast_verified: "30-12-2026"\n',
    )
    write_scheme(
        tmp_path,
        "up/future.yaml",
        'id: future-date\nlevel: up\nlast_verified: "2027-01-01"\n',
    )
    result = run_guard(tmp_path)
    assert result.returncode == 1
    assert "4 invalid" in result.stdout
    assert "missing last_verified date" in result.stdout
    assert "not a valid calendar date" in result.stdout
    assert "ISO date format YYYY-MM-DD" in result.stdout
    assert "in the future" in result.stdout


def test_yml_files_and_unquoted_yaml_dates_are_supported(tmp_path: Path) -> None:
    write_scheme(
        tmp_path,
        "central/unquoted.yml",
        "id: unquoted-date\nlevel: central\nlast_verified: 2026-12-20\n",
    )
    result = run_guard(tmp_path)
    assert result.returncode == 0, result.stdout
    assert "unquoted-date" in result.stdout
    assert "2026-12-20" in result.stdout


def test_missing_schemes_directory_fails(tmp_path: Path) -> None:
    result = run_guard(tmp_path)
    assert result.returncode == 1
    assert "no scheme YAML files found" in result.stderr

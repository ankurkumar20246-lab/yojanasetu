"""Export the FastAPI OpenAPI schema to ``docs/openapi.json``.

Run from the repository root:

    python apps/api/scripts/export_openapi.py

The script uses an in-memory SQLite database for the temporary app instance so
running it never creates or modifies a local database file.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

API_ROOT = Path(__file__).resolve().parents[1]
REPO_ROOT = Path(__file__).resolve().parents[3]
if str(API_ROOT) not in sys.path:
    sys.path.insert(0, str(API_ROOT))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402


def export_openapi(output_path: Path | None = None) -> Path:
    """Generate the schema and write it as formatted JSON."""

    destination = output_path or (REPO_ROOT / "docs" / "openapi.json")
    settings = Settings(
        env="test",
        mock_mode=True,
        use_sqlite=True,
        database_url="sqlite://",
        llm_provider="mock",
        sentry_dsn="",
    )
    app = create_app(settings=settings)
    schema = app.openapi()
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(
        json.dumps(schema, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    return destination


def main() -> int:
    destination = export_openapi()
    print(f"OpenAPI schema written to {destination}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

#!/bin/sh
# Container entrypoint for the optional YojanaSetu API.
# Applies Alembic migrations against the configured database, then hands the
# process over to Uvicorn. Defaults are local-first: SQLite at /data and mocks.
set -eu

cd /app/apps/api
python -m alembic upgrade head
# app.main exposes the create_app() factory rather than a module-level app.
exec python -m uvicorn app.main:create_app --factory --host 0.0.0.0 --port 8000

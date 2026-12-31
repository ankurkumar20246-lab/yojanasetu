# Multi-stage image for the optional YojanaSetu FastAPI backend.
# Build from the repository root:
#   docker build -f apps/api/Dockerfile -t yojanasetu-api .

# ---------- Stage 1: build the virtual environment ----------
FROM python:3.12-slim AS builder

ENV PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PIP_NO_CACHE_DIR=1 \
    PYTHONDONTWRITEBYTECODE=1

RUN python -m venv /opt/venv
ENV PATH="/opt/venv/bin:$PATH"

WORKDIR /build

# Install runtime dependencies plus the optional psycopg driver used only when
# the postgres Compose profile is enabled. The package itself ships no modules
# (packages = []), so only pyproject.toml and README.md are needed here.
COPY apps/api/pyproject.toml apps/api/README.md ./
RUN pip install --no-cache-dir ".[postgres]"

# ---------- Stage 2: minimal non-root runtime ----------
FROM python:3.12-slim AS runtime

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH="/opt/venv/bin:$PATH" \
    MOCK_MODE=true \
    USE_SQLITE=true \
    DATABASE_URL=sqlite:////data/yojanasetu.db

# Run as an unprivileged, fixed-UID user. Only /data (SQLite volume) is writable.
RUN groupadd --gid 10001 yojanasetu \
    && useradd --uid 10001 --gid yojanasetu --no-create-home \
        --home-dir /app --shell /usr/sbin/nologin yojanasetu \
    && mkdir -p /app /data \
    && chown yojanasetu:yojanasetu /data

COPY --from=builder /opt/venv /opt/venv

WORKDIR /app

# Preserve the repository layout expected by app.config.REPO_ROOT and
# app.rules_engine.loader.repo_root(): /app/apps/api, /app/schemes,
# /app/packages/rules-schema.
COPY --chown=root:root apps/api /app/apps/api
COPY --chown=root:root schemes /app/schemes
COPY --chown=root:root packages/rules-schema /app/packages/rules-schema
COPY --chown=root:root apps/api/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod 0755 /usr/local/bin/docker-entrypoint.sh

WORKDIR /app/apps/api

USER 10001:10001

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD ["python", "-c", "import sys, urllib.request; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8000/api/v1/health', timeout=4).status == 200 else 1)"]

# Applies `alembic upgrade head`, then execs Uvicorn on 0.0.0.0:8000.
ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]

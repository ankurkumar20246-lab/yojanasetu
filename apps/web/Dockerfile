# Multi-stage image for the YojanaSetu offline PWA: Node build -> Nginx (unprivileged) alpine.
# Build from the repository root because the web app compiles schemes/ and the
# TypeScript rules-engine workspace at build time:
#   docker build -f apps/web/Dockerfile -t yojanasetu-web .

# ---------- Stage 1: build static PWA assets ----------
FROM node:22-alpine AS builder

WORKDIR /repo

ENV CI=true

# Install locked dependencies first for a cache-friendly layer. The workspace
# `prepare` lifecycle runs during `npm ci` even with --ignore-scripts, so copy
# the rules-engine tsconfig and sources it needs to build alongside its
# package.json.
COPY package.json package-lock.json ./
COPY apps/web/package.json apps/web/package.json
COPY packages/rules-engine-ts/package.json packages/rules-engine-ts/package.json
COPY packages/rules-engine-ts/tsconfig.json packages/rules-engine-ts/tsconfig.json
COPY packages/rules-engine-ts/src packages/rules-engine-ts/src
RUN npm ci --ignore-scripts

COPY packages/rules-engine-ts packages/rules-engine-ts
COPY packages/rules-schema packages/rules-schema
COPY schemes schemes
COPY apps/web apps/web

# Same-origin API base: "/" normalises to an empty base in
# apps/web/src/services/api.ts, so requests hit /api/v1/... on this origin and
# Nginx proxies /api/ to the Compose `api` service (no CORS needed).
ARG VITE_API_BASE_URL=/
ARG VITE_VOICE_BACKEND=
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL} \
    VITE_VOICE_BACKEND=${VITE_VOICE_BACKEND}

# Builds the workspace engine, then syncs YAML -> JSON, typechecks, and emits
# dist/ including sw.js and manifest.webmanifest via vite-plugin-pwa.
RUN npm --prefix packages/rules-engine-ts run build \
    && npm --prefix apps/web run build

# ---------- Stage 2: serve with Nginx on port 8080 ----------
FROM nginxinc/nginx-unprivileged:1.27-alpine AS runtime

# Server block: SPA fallback, precompressed-free static caching, security
# headers with a strict CSP, and reverse proxy for /api/ -> api:8000.
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /repo/apps/web/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/ || exit 1

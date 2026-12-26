#!/usr/bin/env bash
set -euo pipefail

# Deploy The Conduit (Babylon.js) to Cloudflare Workers Static Assets.
# Usage:
#   ./scripts/deploy.sh            # Build + deploy to Cloudflare Workers
#   ./scripts/deploy.sh --dry-run  # Build + validate bundle without uploading

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DRY_RUN=false
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN=true
fi

echo "==> 1. Verifying repository asset hygiene..."
PROHIBITED_TRACKED="$(git ls-files | grep -E '\.(gcz|iso|wbfs|nkit|rvz|wia|dol|mp4|webm|mkv|mov|avi)$' || true)"
if [[ -n "$PROHIBITED_TRACKED" ]]; then
  echo "ERROR: Prohibited ROM or raw video binaries are tracked in git:" >&2
  echo "$PROHIBITED_TRACKED" >&2
  exit 1
fi

echo "==> 2. Running TypeScript check and Vite production build..."
npm run typecheck
npm run build

if [[ -d "dist/assets/extracted" ]]; then
  echo "==> 2b. Stripping local-only dist/assets/extracted/ before public deployment..."
  rm -rf dist/assets/extracted
fi

if [[ ! -f "dist/index.html" ]]; then
  echo "ERROR: Build output missing dist/index.html" >&2
  exit 1
fi

if [[ "$DRY_RUN" == "true" ]]; then
  echo "==> 3. Running Wrangler dry-run validation..."
  npx --yes wrangler deploy --dry-run
  echo "Dry-run completed successfully."
  exit 0
fi

echo "==> 3. Checking Cloudflare Workers authentication..."
if ! npx --yes wrangler whoami >/dev/null 2>&1; then
  echo "ERROR: Not authenticated with Cloudflare." >&2
  echo "Sign in interactively with:  npx wrangler login" >&2
  echo "Or set CLOUDFLARE_API_TOKEN (and optionally CLOUDFLARE_ACCOUNT_ID) in your environment." >&2
  exit 1
fi

echo "==> 4. Deploying dist/ to Cloudflare Workers Static Assets..."
DEPLOY_OUTPUT="$(npx --yes wrangler deploy 2>&1 | tee /dev/stderr)"

LIVE_URL="$(printf '%s\n' "$DEPLOY_OUTPUT" | grep -Eo 'https://[a-zA-Z0-9.-]+\.workers\.dev' | tail -n 1 || true)"
if [[ -n "$LIVE_URL" ]]; then
  echo "==> 5. Verifying live deployment at ${LIVE_URL} ..."
  HTTP_CODE="$(curl -sS -o /dev/null -w '%{http_code}' "$LIVE_URL" || echo "000")"
  echo "HTTP status: ${HTTP_CODE}"
  if [[ "$HTTP_CODE" != "200" ]]; then
    echo "WARNING: Expected HTTP 200 from ${LIVE_URL}, got ${HTTP_CODE}" >&2
    exit 1
  fi
  echo "Deployment verified live at: ${LIVE_URL}"
else
  echo "Deployment finished. Verify your Worker URL in the Cloudflare dashboard."
fi

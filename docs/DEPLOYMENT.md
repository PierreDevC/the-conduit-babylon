# Deployment Guide — The Conduit (Babylon.js)

This project is a client-side Vite + TypeScript + Babylon.js 3D FPS built to deploy as **Cloudflare Workers Static Assets** (not legacy Cloudflare Pages).

- **Live Production URL:** `https://the-conduit-babylon.pscypre.workers.dev`
- **GitHub Repository:** `https://github.com/PierreDevC/the-conduit-babylon`

## Prerequisites

- **Node.js** 20+ (22+ recommended) and **npm**
- **Git** and **GitHub CLI (`gh`)** for repository pushes
- **Cloudflare account** with Workers enabled, authenticated via either:
  - Interactive OAuth: `npx wrangler login`, **or**
  - Non-interactive API token: `CLOUDFLARE_API_TOKEN` (with *Workers Scripts: Edit* permission) and `CLOUDFLARE_ACCOUNT_ID`

## Cloudflare Workers Configuration

Deployment is configured in [`wrangler.jsonc`](../wrangler.jsonc):

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "the-conduit-babylon",
  "compatibility_date": "2025-09-01",
  "assets": {
    "directory": "./dist",
    "not_found_handling": "single-page-application"
  },
  "observability": {
    "enabled": true,
    "traces": {
      "enabled": true
    }
  }
}
```

Key settings:
- **`assets.directory: "./dist"`**: Serves the compiled Vite SPA bundle directly from Cloudflare's edge network via Workers Static Assets.
- **`assets.not_found_handling: "single-page-application"`**: Routes unknown paths cleanly to `index.html`.
- **`observability.enabled` & `observability.traces.enabled`**: Enables Workers Logs and Traces in production per Cloudflare Workers best practices.

## Local Development & Verification

```bash
# Install dependencies
npm install

# Start Vite dev server (http://localhost:5173)
npm run dev

# Typecheck & build production bundle into dist/
npm run typecheck
npm run build

# Preview production build locally (http://localhost:4173)
npm run preview

# Preview using Cloudflare Workers local runtime
npx wrangler dev
```

## Deploying to Cloudflare Workers

### 1. Dry-run validation (no Cloudflare auth required)

```bash
./scripts/deploy.sh --dry-run
```

This checks repository asset hygiene, runs `tsc --noEmit`, builds `dist/`, and validates the Workers bundle with `wrangler deploy --dry-run`.

### 2. Live deployment

First verify authentication:

```bash
npx wrangler whoami
```

If unauthenticated, sign in with `npx wrangler login` or export `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`. Then deploy:

```bash
./scripts/deploy.sh
```

The script automatically:
1. Confirms no prohibited ROM/video binaries are tracked in Git.
2. Runs `npm run typecheck` and `npm run build`, then strips any local-only `dist/assets/extracted/` directory so copyrighted Wii ROM assets are never uploaded to public Cloudflare Workers.
3. Verifies Cloudflare authentication via `npx wrangler whoami`.
4. Runs `npx wrangler deploy`.
5. Sends an HTTP request to the deployed `*.workers.dev` URL and verifies HTTP `200`.

## GitHub Actions CI/CD

[`.github/workflows/ci.yml`](../.github/workflows/ci.yml) runs automatically on pushes and pull requests to `main`:
- **Asset hygiene guard**: Fails CI if any `.gcz`, `.iso`, `.wbfs`, `.nkit`, `.rvz`, `.mp4`, or other large/copyrighted binaries are committed.
- **Build check**: Runs `npm ci`, `npm run typecheck`, `npm run build`, and `npx wrangler deploy --dry-run`.
- **Automatic deploy (optional)**: On pushes to `main`, if `CLOUDFLARE_API_TOKEN` (and `CLOUDFLARE_ACCOUNT_ID`) are configured in GitHub repository secrets, CI automatically deploys `dist/` to Cloudflare Workers.

## Asset Hygiene & Copyright Policy

Never commit copyrighted Wii ROM dumps, unpacked disc contents, extracted copyrighted binaries, or large raw gameplay videos to GitHub. `.gitignore` explicitly excludes:
- `research/rom/*.gcz`, `*.iso`, `*.wbfs`, `*.nkit*`, `*.bin`, `*.dol`, `*.rvz`, `*.wia`
- `research/rom/extracted_disc/`, `research/rom/unpacked/`, `research/rom/tools/`
- `public/assets/extracted/`
- `*.mp4`, `*.webm`, `*.mkv`, `*.mov`, `*.avi`, `*.m4a`, `*.wav`
- `research/video/frames/`, `research/video/sheets/`, `research/video/segments/`

## Troubleshooting

- **Pointer Lock / Audio won't activate**: Browsers require HTTPS (automatically provided by `*.workers.dev`) or `localhost`, plus an explicit user gesture (clicking "Start Mission").
- **Babylon.js bundle size**: `vite.config.ts` splits `@babylonjs/*` into its own cached chunk (~5 MB raw / ~1.1 MB gzip), well under Cloudflare Workers Static Assets' 25 MiB per-file limit.
- **Authentication errors**: Run `npx wrangler whoami` to inspect the active account or re-authenticate via `npx wrangler login`.

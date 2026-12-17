# Muffyn Space

A personal, free, self-owned link-in-bio web application with multiple visual themes, an integrated admin CMS, local demo persistence, and optional Supabase backend support.

> **Project Phase**: Phase 1.8 complete locally — CMS redesigned (Phase 1.0–1.7), public SSR + Vercel ISR (`60s`), anonymous single-query PostgREST loader, diffed CMS saves, font/JS/canvas optimization, and additive SQL performance migration prepared. Remote Supabase execution & deployment remain pending owner approval.
> **Naming Note**: The project is currently in transition between its earlier name (`muffytreen` in `package.json` and JWT issuer metadata) and **Muffyn Space** (`Muffyn Space CMS` in the admin sidebar).

## Tech Stack

- **Framework**: Nuxt 3 (`^3.21.8`) + Vue 3 (`^3.5.39`) + TypeScript (`^5`)
- **Styling**: Tailwind CSS (`^3.4.17`) via PostCSS (`nuxt.config.ts`) + CSS custom property themes (`assets/css/globals.css`)
- **Backend (Optional)**: Supabase (`@supabase/supabase-js` `^2.110.0`)
- **Deployment Target**: Vercel / Node SSR (`nuxt build`) or Static (`nuxt generate`)

## Getting Started

### Prerequisites

- Node.js (`>=22.12.0` required by Nuxt 3.21 and `@supabase/supabase-js` 2.110+; `.nvmrc` set to `22` LTS; validated on `v26.13.1`)
- npm (`>=10.0.0`; `11.20.0` used during baseline; on Windows PowerShell with Restricted execution policy, run `npm.cmd`)

### Installation

```bash
npm ci
```

`postinstall` automatically runs `nuxt prepare` to generate `.nuxt/` types cleanly.

### Available Scripts

| Command | Purpose | Status |
|---|---|---|
| `npm run dev` | Start local Nuxt dev server (`http://localhost:3000`) | Passes |
| `npm run build` | Build SSR production bundle (`.output/`) | Passes |
| `npm run generate` | Generate static output (`.output/public/`) | Passes (see static admin caveat below) |
| `npm run preview` | Preview production build locally | Available |
| `npm run lint` | Run ESLint 9 flat config (`eslint.config.mjs`) | Passes |
| `npm run lint:fix` | Auto-fix safe ESLint issues | Available |
| `npm run typecheck` | Run full Nuxt + Vue SFC typecheck (`vue-tsc`) | Passes |
| `npm run validate` | Run `lint`, `typecheck`, and `build` sequentially | Passes |

### Local Development Mode (Default, No Supabase Required)

Running `npm run dev` defaults to isolated local browser mode (`NUXT_PUBLIC_DEV_USE_SUPABASE` unset or `false`):

- **Public site (`/`)**: Loads default profile and links from `data/mockData.json`, overridden by edits saved in browser `localStorage` (`cms-profile`, `cms-links`), filtering inactive links (`is_active === false`) and storing visitor theme selection in `user-theme`.
- **CMS Login (`/th3w3b4dm1n/login`)**: Provides a development-only local session (`admin` / `admin` and `"Autofill Demo Admin"`), excluded from production builds.
- **CMS Dashboard (`/th3w3b4dm1n`)**: Edits profile, social icon cards, links, and theme/SEO/favicon settings in `localStorage`.

### Production & Supabase Configuration

Production builds disable demo authentication completely and fail closed when Supabase or `NUXT_PUBLIC_OWNER_USER_ID` is unconfigured. Copy `.env.example` to `.env` only when connecting a live Supabase project:

| Variable Name | Purpose | Example |
|---|---|---|
| `NUXT_PUBLIC_SUPABASE_URL` | Supabase Project API URL (`VITE_*` / `NEXT_PUBLIC_*` fallback supported) | `https://your-project.supabase.co` |
| `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase public/anon key (`VITE_*` / `NEXT_PUBLIC_*` fallback supported) | `your-publishable-key` |
| `NUXT_PUBLIC_PUBLIC_PROFILE_ID` | Deterministic public profile row UUID | `a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11` |
| `NUXT_PUBLIC_OWNER_USER_ID` | Authorized single-owner Supabase Auth user UUID | `your-owner-auth-uuid` |
| `NUXT_PUBLIC_DEV_USE_SUPABASE` | Opt-in to test Supabase during `npm run dev` (`false` by default) | `false` |
| `NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET` | Optional public Supabase Storage bucket for uploaded avatars/favicons/logos | `muffyn-media` |
| `NUXT_ISR_BYPASS_TOKEN` | Optional server-only (`>=32` chars, never `NUXT_PUBLIC_*`) token for on-demand Vercel ISR revalidation | `your-32-char-random-secret` |

Non-destructive SQL migrations are prepared locally at [docs/migrations/phase-0.2-single-owner.sql](docs/migrations/phase-0.2-single-owner.sql) (single-owner RLS & schema compatibility) and [docs/migrations/phase-1.8-performance-and-storage.sql](docs/migrations/phase-1.8-performance-and-storage.sql) (targeted indexes, `(select auth.uid())` RLS optimization, and optional Storage bucket policy template) — not yet executed against any remote database.

## Supabase Keep Alive

A lightweight scheduled GitHub Actions workflow at [.github/workflows/supabase-keep-alive.yml](.github/workflows/supabase-keep-alive.yml) helps maintain database activity on the Supabase Free Plan during local development and low-traffic periods.

- **Endpoint & Query**: Performs a read-only REST query (`/rest/v1/profiles?select=id&limit=1`) using only the publishable key and discards the response body.
- **Schedule (Twice Daily)**:
  - Morning: `01:00 UTC` (`08:00 WIB` / `Asia/Jakarta`)
  - Evening: `13:00 UTC` (`20:00 WIB` / `Asia/Jakarta`)
- **Manual Execution**: Supported via `workflow_dispatch` in the GitHub **Actions** tab (`Muffyn Space Supabase Keep Alive` → `Run workflow`).
- **Default Branch Requirement**: Scheduled `cron` runs only trigger after the workflow file is pushed to the repository's default branch (`main`).

### Required GitHub Repository Secrets

Configure these secrets in:

`GitHub Repository → Settings → Secrets and variables → Actions → New repository secret`

| Secret | Example |
|---|---|
| `SUPABASE_URL` | `https://your-project-ref.supabase.co` |
| `SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_example` |

### Inspecting Results & Troubleshooting

- **Inspect results**: Open `Actions → Muffyn Space Supabase Keep Alive` to view run status, HTTP `200` confirmation, and UTC completion timestamp.
- **Missing secrets**: Fails immediately with `Required Supabase secrets are missing.` — verify both `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` exist in repository Actions secrets.
- **HTTP authorization errors (`401`/`403`)**: Verify `SUPABASE_PUBLISHABLE_KEY` is valid and `profiles` has an active public `SELECT` RLS policy (see `docs/migrations/phase-0.2-single-owner.sql`).
- **Missing table (`404`)**: Ensure `public.profiles` exists in the target Supabase project.
- **Limitations**: GitHub Actions `schedule` triggers can be delayed during high load, consume minimal Ubuntu runner minutes (~a few seconds per run), and do **not** guarantee that Supabase will never pause a Free Plan project.

## Current Limitations & Known Issues

- **Remote Supabase Execution Pending**: The prepared single-owner SQL migration and RLS policies have not yet been applied or verified against a remote Supabase project; owner provisioning is required before public deployment.
- **Browser Runtime Verification**: Automated Chrome DevTools MCP remains blocked in this environment (`DevToolsActivePort` missing).

## Documentation Map

- [AGENTS.md](AGENTS.md) — Repository rules & AI workflow
- [DESIGN.md](DESIGN.md) — Current baseline visual system (under review)
- [docs/PROJECT_CONTEXT.md](docs/PROJECT_CONTEXT.md) — Goals, scope & constraints
- [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md) — Handoff status & blockers
- [docs/DECISIONS.md](docs/DECISIONS.md) — Confirmed decisions vs proposals
- [docs/CODEBASE_MAP.md](docs/CODEBASE_MAP.md) — Files, routes & dependencies
- [docs/BASELINE_AUDIT.md](docs/BASELINE_AUDIT.md) — Full Phase 0 audit & findings
- [docs/DESIGN_CRITIQUE.md](docs/DESIGN_CRITIQUE.md) — Public & CMS UI/UX critique
- [docs/DESIGN_REFERENCES.md](docs/DESIGN_REFERENCES.md) — Design references registry
- [docs/THEME_SYSTEM.md](docs/THEME_SYSTEM.md) — Theme implementation & gaps
- [docs/CMS_CONTRACT.md](docs/CMS_CONTRACT.md) — Field-by-field data mapping
- [docs/DATABASE_AUDIT.md](docs/DATABASE_AUDIT.md) — Supabase & SQL schema audit
- [docs/SECURITY_AND_ARCHITECTURE.md](docs/SECURITY_AND_ARCHITECTURE.md) — Security review & target architecture
- [docs/CLEANUP_REPORT.md](docs/CLEANUP_REPORT.md) — Phase 0 cleanup manifest
- [docs/COMPONENT_STATUS.md](docs/COMPONENT_STATUS.md) — Component inventory
- [docs/PHASE_0_1_REPORT.md](docs/PHASE_0_1_REPORT.md) — Phase 0.1 tooling & dependency foundation report
- [docs/PHASE_0_2_REPORT.md](docs/PHASE_0_2_REPORT.md) — Phase 0.2 single-owner auth, DB migration & validation report
- [docs/PERFORMANCE_OPTIMIZATION.md](docs/PERFORMANCE_OPTIMIZATION.md) — Phase 1.8 Vercel, Supabase, SSR/ISR & free-tier performance report
- [docs/deployment.md](docs/deployment.md) — Vercel & Supabase deployment guide (Nuxt 3 + ISR + Storage)
- [docs/REVAMP_ROADMAP.md](docs/REVAMP_ROADMAP.md) — Owner-driven future roadmap

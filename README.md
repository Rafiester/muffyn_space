# Muffyn Space

A personal, free, self-owned link-in-bio web application with multiple visual themes, an integrated admin CMS, local demo persistence, and optional Supabase backend support.

> **Project Phase**: Phase 0.1 development foundation, dependency stabilization, ESLint 9, and `vue-tsc` type checking complete. Visual design, architecture, and security remediations remain pending owner direction (Phase 0.2+).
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

### Local Mock / Demo Mode (No Supabase Required)

When no Supabase environment variables are configured, the app automatically runs in local browser mode:

- **Public site (`/`)**: Loads default profile and links from `data/mockData.json`, overridden by edits saved in browser `localStorage` (`cms-profile`, `cms-links`), and visitor theme selection in `user-theme`.
- **CMS Login (`/th3w3b4dm1n/login`)**: Supports a local demo fallback (`admin` / `admin`) and an "Autofill Demo Admin" shortcut.
- **CMS Dashboard (`/th3w3b4dm1n`)**: Edits profile, social icon cards, links, theme/SEO/favicon settings, and local user roles in `localStorage`.

> **Security Warning**: The hardcoded `admin`/`admin` fallback and client-side token validation are **not safe for public production deployment**. See [docs/SECURITY_AND_ARCHITECTURE.md](docs/SECURITY_AND_ARCHITECTURE.md).

### Supabase Integration (Optional)

`lib/supabase.ts` checks the following environment variable names (client and server):

| Variable Name | Purpose | Example |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase Project API URL | `https://your-project.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Supabase public anon key | `your-anon-key` |
| `NEXT_PUBLIC_SUPABASE_URL` | Legacy fallback URL variable | `https://your-project.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Legacy fallback anon key | `your-anon-key` |

Database SQL scripts exist in [docs/supabase_setup.sql](docs/supabase_setup.sql) and [docs/schema.sql](docs/schema.sql), though both currently have schema/RLS discrepancies relative to the application code (documented in [docs/DATABASE_AUDIT.md](docs/DATABASE_AUDIT.md)).

## Current Limitations & Known Issues

- **Production Security Blockers**: Hardcoded `admin`/`admin` fallback, unverified client-generated JWT tokens, permissive RLS policies, and client-side role auto-promotion must be resolved before public launch (Phase 0.2).
- **Schema Mismatch**: `CmsMain` reads/writes `profiles.electric_accent_color`, which is absent from both SQL setup files.
- **Static Export Caveat**: `nuxt generate` prerenders `/th3w3b4dm1n/index.html` as a `<meta http-equiv="refresh" content="0; url=/th3w3b4dm1n/login">` redirect because `middleware/auth.ts` runs unauthenticated at build time.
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
- [docs/REVAMP_ROADMAP.md](docs/REVAMP_ROADMAP.md) — Owner-driven future roadmap

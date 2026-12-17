# Muffyn Space — Development Guide (`AGENTS.md`)

> Canonical AI & developer instructions for **Muffyn Space** (package name currently `muffytreen` in `package.json`).

## 1. Product & Ownership Boundaries

- **Purpose**: Personal, free, customizable link-in-bio platform (public profile + multi-theme switcher + admin CMS). Do **not** assume multi-tenancy, SaaS subscriptions, or payment features.
- **Owner-Driven Workflow**: Only implement the specific scope requested by the owner.
  - Do **not** trigger unsolicited visual redesigns, replace typography/palettes, invent design directions, or rewrite architecture unless explicitly instructed.
  - Do **not** install AI skills, execute SQL against remote Supabase databases, modify production data, or commit/push without explicit owner authorization.
  - Before modifying any component, read [docs/CURRENT_STATE.md](docs/CURRENT_STATE.md), [docs/DECISIONS.md](docs/DECISIONS.md), and [docs/COMPONENT_STATUS.md](docs/COMPONENT_STATUS.md). After completing requested work, update affected documentation and report any remaining issues without expanding scope.

## 2. Verified Technology Stack

- **Framework**: Nuxt 3 (`^3.21.8`, tested on `3.21.11`) with Nitro + Vite
- **UI**: Vue 3 (`^3.5.39`, Composition API `<script setup lang="ts">`)
- **Language**: TypeScript (`^5`, `tsconfig.json` extends `.nuxt/tsconfig.json`; validated with `vue-tsc` via `npm run typecheck`)
- **Styling**: Tailwind CSS (`^3.4.17`) + PostCSS + Autoprefixer configured directly in `nuxt.config.ts` (`css: ['~/assets/css/globals.css']`), plus CSS custom properties per `[data-theme="..."]`
- **Backend / Data**: `@supabase/supabase-js` (`^2.110.0`) via `lib/supabase.ts` + offline/demo fallback using `data/mockData.json` and `localStorage`
- **Package Manager**: `npm` (`package-lock.json`, `.nvmrc` `22`, `engines.node >= 22.12.0`). Redundant `@nuxtjs/supabase`, `@nuxtjs/tailwindcss`, and `vite` direct entries were removed in Phase 0.1.

## 3. Repository Conventions

- **Pages (`pages/`)**: Keep route entrypoints minimal and delegate to view components in `components/views/`.
  - `/` -> `components/views/FrontendMain/index.vue`
  - `/th3w3b4dm1n` -> `components/views/CmsMain/index.vue` (protected by `middleware/auth.ts`)
  - `/th3w3b4dm1n/login` -> `components/views/CmsLogin/index.vue` (protected by `middleware/auth.ts`)
- **Component Auto-Imports**: Nuxt auto-imports directory components using directory prefixing (e.g., `components/admin/Sidebar/index.vue` -> `<AdminSidebar />`). Avoid mixing explicit relative imports (`FrontendMain`) and implicit auto-imports (`CmsMain`) inconsistently in new code.
- **Vue Templates**: Always use standard Vue attributes (`class`, `stroke-width`, `stroke-linecap`), never React JSX attributes (`className`, `strokeWidth`).
- **Naming**: Currently mixed (`Muffyn Space`, `muffytreen`, `RAFIESTER` footer string, `Alex Rivera` mock data). Document discrepancies in `docs/` rather than performing unrequested global renames.

## 4. Development & Validation Commands

- Install dependencies: `npm ci` (runs `postinstall: nuxt prepare`)
- Dev server: `npm run dev` (on Windows PowerShell with Restricted execution policy, invoke `npm.cmd run dev`)
- Production SSR build: `npm run build`
- Static generation: `npm run generate`
- Preview static/build output: `npm run preview`
- Lint: `npm run lint` / `npm run lint:fix` (`eslint.config.mjs`, ESLint 9 flat config)
- TypeScript check: `npm run typecheck` (`nuxt typecheck` via `vue-tsc`)
- Full static validation: `npm run validate` (`npm run lint && npm run typecheck && npm run build`)
- Tests: No automated browser/unit test runner is configured; keep tooling minimal per owner policy.

## 5. Data Handling & Architecture Guardrails

- **Dual Mode**: Application must continue to support local mock/demo mode (`data/mockData.json` + `localStorage` keys `cms-profile`, `cms-links`, `cms-users`, `cms-login-history`, `user-theme`) and Supabase mode until the owner selects a unified persistence strategy.
- **Environment Variables**: `lib/supabase.ts` currently reads `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, and legacy `NEXT_PUBLIC_SUPABASE_*`. Future Nuxt migrations should move public configuration to `nuxt.config.ts` `runtimeConfig.public` (`NUXT_PUBLIC_*`).
- **Browser APIs**: Guard all `window`, `document`, `localStorage`, `requestAnimationFrame`, and `ResizeObserver` access against SSR execution (`onMounted`, `import.meta.client`, or `typeof window !== 'undefined'`).
- **Do Not Break Contract**: Keep `docs/CMS_CONTRACT.md` and `docs/DATABASE_AUDIT.md` in sync whenever profile, link, theme, SEO, or favicon fields change.

## 6. Security Boundaries

- **Never expose secrets or private project identifiers** in source files, `README.md`, `docs/`, or commits.
- Treat client-side checks (`middleware/auth.ts`, `CmsMain` role checks, `localStorage` roles) as **UI convenience only**—real authorization must be enforced on Supabase RLS / server endpoints before production deployment.
- See [docs/SECURITY_AND_ARCHITECTURE.md](docs/SECURITY_AND_ARCHITECTURE.md) for current `P0` production blockers (hardcoded `admin`/`admin` bypass, unsigned client JWT generation/validation, permissive RLS policies, and `cms_users` client auto-promotion).

## 7. Dependency Management Policy

- Keep Muffyn Space lightweight and maintainable.
- Prefer native browser APIs, Vue, Nuxt, and existing dependencies.
- Evaluate existing functionality before introducing external packages.
- Avoid installing packages for trivial functionality.
- Explain the purpose and dependency impact of proposed additions.
- Require explicit owner approval before introducing optional new dependencies in future development phases.
- Avoid permanent browser automation infrastructure unless explicitly requested.
- Do not introduce unnecessary enterprise-level architecture into this personal project.

## 8. Future Skill Integration

- When the owner installs Antigravity/Claude skills after the technical foundation phases, read only the relevant skill instructions for the active task and apply them within the owner's requested component scope—never override documented project decisions in `docs/DECISIONS.md` without owner approval.

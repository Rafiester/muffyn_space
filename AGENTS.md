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

- **Dual Mode (Strict Environment Isolation)**: `npm run dev` defaults to isolated local mode (`import.meta.dev && NUXT_PUBLIC_DEV_USE_SUPABASE !== 'true'`) using `data/mockData.json` and `localStorage` keys (`cms-profile`, `cms-links`, `user-theme`), without initializing a Supabase client. Production builds use Supabase exclusively and fail closed if configuration or `NUXT_PUBLIC_OWNER_USER_ID` is missing.
- **Environment Variables**: Configured in `nuxt.config.ts` `runtimeConfig.public` (`NUXT_PUBLIC_SUPABASE_URL`, `NUXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NUXT_PUBLIC_PUBLIC_PROFILE_ID`, `NUXT_PUBLIC_OWNER_USER_ID`, `NUXT_PUBLIC_DEV_USE_SUPABASE`), with legacy `VITE_*` / `NEXT_PUBLIC_*` fallback compatibility. See `.env.example`.
- **Browser APIs**: Guard all `window`, `document`, `localStorage`, `requestAnimationFrame`, and `ResizeObserver` access against SSR execution (`onMounted`, `import.meta.client`, or `typeof window !== 'undefined'`).
- **Do Not Break Contract**: Keep `docs/CMS_CONTRACT.md` and `docs/DATABASE_AUDIT.md` in sync whenever profile, link, theme, SEO, or favicon fields change.

## 6. Security Boundaries

- **Never expose secrets or private project identifiers** in source files, `README.md`, `docs/`, or commits.
- **Single-Owner Authorization**: Public registration and multi-user role management (`UserManager`, `cms_users` client auto-promotion) have been removed from active application workflows. Production CMS access requires verified Supabase Auth matching `NUXT_PUBLIC_OWNER_USER_ID` and database RLS (`docs/migrations/phase-0.2-single-owner.sql`, not yet applied remotely).
- **Treat client-side route guards (`middleware/auth.ts`) as UI convenience only**—authoritative enforcement lives in Supabase Auth + PostgreSQL RLS policies. See [docs/SECURITY_AND_ARCHITECTURE.md](docs/SECURITY_AND_ARCHITECTURE.md) for deployment prerequisites and remaining remote DB verification steps.

## 7. Dependency Management Policy

- Keep Muffyn Space lightweight and maintainable.
- Prefer native browser APIs, Vue, Nuxt, and existing dependencies.
- Evaluate existing functionality before introducing external packages.
- Avoid installing packages for trivial functionality.
- Explain the purpose and dependency impact of proposed additions.
- Require explicit owner approval before introducing optional new dependencies in future development phases.
- Avoid permanent browser automation infrastructure unless explicitly requested.
- Do not introduce unnecessary enterprise-level architecture into this personal project.

## 8. AI Skills & Context-Efficient Workflow

- **Installed Skills**: 7 project skills in `.agents/skills/` (`.claude/skills/` junctions, tracked in `skills-lock.json`): `frontend-design`, `design-taste-frontend`, `ui-ux-pro-max`, `web-design-guidelines`, `vue-best-practices`, `nuxt`, and `supabase-postgres-best-practices` (`tailwind-patterns` is not yet installed).
- **Task-Specific Selection & Context Efficiency**: Load only 1–2 relevant skills per task using the selection matrix in [docs/SKILL_WORKFLOW.md](docs/SKILL_WORKFLOW.md). Read references progressively, use [docs/CODEBASE_MAP.md](docs/CODEBASE_MAP.md) to locate files, and avoid repeating unchanged doc reads or full-repo scans.
- **Conflict Resolution Order**: (1) Explicit owner instructions -> (2) Owner-approved references & [docs/DECISIONS.md](docs/DECISIONS.md) -> (3) Nuxt 3 / Vue 3 / Tailwind 3 & minimal dependency constraints -> (4) [DESIGN.md](DESIGN.md) -> (5) Specialized skill guidance -> (6) General AI recommendations. Never let third-party skills add dependencies, migrate to Nuxt 4/5 or Tailwind 4, run `design-taste-frontend` standalone kits/hooks, or commit/deploy automatically.
- **Design, Themes & Customization**: Follow the Anti-AI-Slop and product principles in [DESIGN.md](DESIGN.md), preserve all 6 existing themes unless directed otherwise, and evaluate CMS-configurable properties for new UI work without hardcoding duplicate data.
- **Standard Component Workflow**: Understand -> Locate -> Select Skills -> Implement -> Validate (proportionately) -> Document -> Report (concise Bahasa Indonesia) -> Stop and wait for owner direction. See [docs/SKILL_WORKFLOW.md](docs/SKILL_WORKFLOW.md).

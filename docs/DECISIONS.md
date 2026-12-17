# Project Decisions Register (`DECISIONS.md`)

> Strictly separates **Confirmed Decisions** (established by project reality or explicit Phase 0 owner prompt) from **Pending Owner Decisions / Recommendations** (not yet approved). Never treat pending items as accepted decisions.

---

## 1. Confirmed Decisions (Authoritative)

| ID | Decision | Source / Evidence |
|---|---|---|
| DEC-01 | Product is **Muffyn Space**, a personal, free, self-owned link-in-bio platform (not multi-tenant SaaS, no subscriptions/billing). | Phase 0 Owner Brief (§1) |
| DEC-02 | Core stack is Nuxt 3 + Vue 3 + TypeScript + Tailwind CSS + Supabase JS + local mock/storage fallback. | Phase 0 Owner Brief (§3) & `package.json` |
| DEC-03 | Preserve public website, all 6 existing themes (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`), CMS, local demo mode, and Supabase integration until explicit redesign/refactor instructions. | Phase 0 Owner Brief (§1–§2) |
| DEC-04 | Development is strictly owner-driven, component-by-component; future agents must not execute unsolicited redesigns, global renames, or scope expansion. | Phase 0 Owner Brief (§2, §16) |
| DEC-05 | Obsolete Next.js artifacts (`AGENTS.md` Next.js block, `public/{file,globe,next,vercel,window}.svg`, Next.js `.gitignore` entries) and verified unused Vue components (`DashboardHeader`, `DeleteModal`) are removed. | Phase 0 Cleanup (§14) |
| DEC-06 | `docs/AI.md`, `docs/schema.sql`, `docs/supabase_setup.sql`, `data/mockData.json`, and lockfile are preserved pending future phase reconciliation. | Phase 0 Cleanup (§14.3) |
| DEC-07 | **Minimal Dependency Policy**: Keep Muffyn Space lightweight (prefer native browser/Vue/Nuxt APIs; avoid Playwright/Vitest/heavy toolchains unless explicitly approved). Redundant `@nuxtjs/supabase`, `@nuxtjs/tailwindcss`, and `vite` direct entries removed in Phase 0.1; only `vue-tsc` and minimal ESLint 9 packages added. | Phase 0.1 Revised Owner Brief |
| DEC-08 | **Single-Profile & Single-Owner Architecture**: Exactly 1 profile (`NUXT_PUBLIC_PUBLIC_PROFILE_ID`) and 1 authorized Supabase Auth owner (`NUXT_PUBLIC_OWNER_USER_ID`); public signup and multi-user role management removed; `npm run dev` defaults to isolated local mode without Supabase. | Phase 0.2 Confirmed Owner Decisions |
| DEC-09 | **AI Skill Workflow & Conflict Precedence**: 7 project skills integrated in `.agents/skills/` (`tailwind-patterns` currently missing); agents use task-specific selection, progressive loading, and strict precedence (Owner -> Approved Decisions -> Nuxt 3/Tailwind 3/Minimal Deps -> `DESIGN.md` -> Skills) per `docs/SKILL_WORKFLOW.md`. | Phase 0.3 Owner Brief |
| DEC-10 | **CMS Design System (Atlassian-Inspired Pastel + Poppins + Independent Dark Mode)**: Entire administrative CMS (`/th3w3b4dm1n`, `/th3w3b4dm1n/login`) uses a locked `100dvh` workspace shell with persistent bottom `Save changes` bar outside `<main>`, isolated light/dark pastel tokens (`assets/css/cms/`, `composables/useCmsTheme.ts`, `muffyn-cms-theme` key), persistent `240px` sidebar (`Overview` -> `Dashboard`; `Manage` -> `Profile`, `Social links`, `Links`, `Settings` with `General`, `Appearance`, & `Master Logo` tabs), compact inline Social links & unified Master Logo registry across Social links, Links Manager, and public cards (`lib/logoRegistry.ts`, `muffyn-master-logos`, live `Used by` count & deletion protection), public font selector (`lib/publicFonts.ts`), `Visit Space` header action, `Muffyn` (`M`) CMS identity, self-hosted Poppins (`300`/`400`/`500`/`600`), and 0 added npm dependencies; public themes and `error.vue` remain isolated. | Phase 1.0–1.7 Owner Briefs |
| DEC-11 | **Hybrid Vercel SSR/ISR & Free-Tier Resource Optimization**: Public `/` uses Nuxt SSR + Vercel ISR (`expiration: 60`, `allowQuery: []`) fed by an anonymous server endpoint (`/api/public-profile`, 1 embedded PostgREST query, 0 client Supabase SDK/Realtime); optional owner-authenticated `POST /api/revalidate` via server-only `NUXT_ISR_BYPASS_TOKEN`; `/th3w3b4dm1n/**` stays SPA (`ssr: false`) with `private, no-store` and `noindex, nofollow`; `/fonts/**` cached immutably (`1y`); opt-in Supabase Storage media upload (`NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET`); zero added dependencies. | Phase 1.8 Owner Brief & [PERFORMANCE_OPTIMIZATION.md](PERFORMANCE_OPTIMIZATION.md) |

---

## 2. Pending Decisions Requiring Owner Input

| ID | Question / Topic | Options | Recommendation (Not Yet Approved) |
|---|---|---|---|
| OPEN-01 | **Canonical Project Naming** | Keep `muffytreen` in package/tokens vs standardize everything (`package.json`, footer, JWT issuer, docs) to **Muffyn Space** and owner's brand name (currently `RAFIESTER` in footer, `Alex Rivera` in mock data). | Standardize internal package/labels to `muffyn-space` and source footer name dynamically from profile (`profile.name` or CMS footer field). |
| OPEN-02 | **Deployment Model** | **Resolved (DEC-11)**: Hybrid `routeRules` — SSR + Vercel ISR (`60s`, `allowQuery: []`) on `/`, SPA (`ssr: false`, `private, no-store`, `noindex`) on `/th3w3b4dm1n/**`. | Align Vercel Function Region with Supabase project region on deployment. |
| OPEN-03 | **Single-Profile vs Multi-Profile DB Scope** | **Resolved (DEC-08)**: Single personal profile (`a0eebc99-...`) and single `owner_user_id` column prepared in `phase-0.2-single-owner.sql`. | Run migration & provision owner UUID prior to deployment. |
| OPEN-04 | **Authentication & Local Demo Mode** | **Resolved (DEC-08)**: Demo auth gated strictly to `import.meta.dev && isLocalMode`; production uses Supabase Auth (`@supabase/supabase-js`) + `NUXT_PUBLIC_OWNER_USER_ID`. | Apply SQL RLS before deployment. |
| OPEN-05 | **Database Schema Reconciliation** | **Resolved locally (Phase 0.2)**: Non-destructive migration & restrictive RLS prepared in `docs/migrations/phase-0.2-single-owner.sql`. | Execute migration manually in Supabase SQL Editor when ready. |
| OPEN-06 | **Avatar / Favicon / Icon Storage** | Opt-in Supabase Storage upload implemented in Phase 1.8 (`lib/supabaseMedia.ts` via `NUXT_PUBLIC_SUPABASE_STORAGE_BUCKET`, with graceful base64 backward compatibility and localStorage fallback). | Create `muffyn-media` bucket & apply Storage RLS policy from `phase-1.8-performance-and-storage.sql` before high-traffic launch. |
| OPEN-07 | **Public Theme Default vs Visitor Persistence** | CMS `active_theme` overrides visitor `user-theme` when CMS changes vs visitor `user-theme` always wins vs CMS toggle controlling whether visitor switcher is enabled. | Let CMS control default theme and optionally expose "Allow visitor theme switcher" toggle; version or scope `user-theme` when owner updates default theme. |
| OPEN-08 | **Unused Dependencies & Tooling Setup** | **Resolved in Phase 0.1** (DEC-07): Removed unused `@nuxtjs/supabase`, `@nuxtjs/tailwindcss`, and `vite`; repaired `package-lock.json`; added `eslint.config.mjs` + `vue-tsc` + `.nvmrc`. | Keep dependencies minimal; require owner approval before adding future packages. |
| OPEN-09 | **Public Visual Direction & Design References** | CMS direction resolved in Phase 1.0 (`DEC-10`); choose public website themes/components to refine or redesign and log references in `docs/DESIGN_REFERENCES.md`. | Owner to select public website direction next. |
| OPEN-10 | **Branching & Hosting Workflow** | Git repo is now active (`main` branch); define branching, PR, and deployment workflow before Phase 1. | Keep `main` protected/clean and define deploy/branch strategy before Phase 1. |

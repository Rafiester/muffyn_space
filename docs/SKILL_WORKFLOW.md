# AI Skill Workflow & Context Optimization (`SKILL_WORKFLOW.md`)

> Authoritative workflow for selecting, scoping, and reconciling AI development skills in **Muffyn Space** without expanding dependencies, breaking Nuxt 3 / Tailwind CSS 3 compatibility, or wasting context tokens.

---

## 1. Verified Installed Skill Inventory

Discovered in project-level `.agents/skills/` (with Windows directory junctions in `.claude/skills/` and lock metadata in `skills-lock.json`):

| Skill ID | Source | Scope | Compatibility | Status |
|---|---|---|---|---|
| `frontend-design` | `anthropics/skills` | Project (`.agents/skills/`) | High (framework-agnostic) | **Installed** |
| `design-taste-frontend` | `Leonxlnx/taste-skill` | Project (`.agents/skills/`) | Review-only (standalone kit & `Stop` hook conflict with Nuxt/Tailwind) | **Installed (Constrained)** |
| `ui-ux-pro-max` | `nextlevelbuilder/ui-ux-pro-max-skill` | Project (`.agents/skills/`) | Partial (`vue`/`nuxtjs`/`html-tailwind` supported; ignore GSAP/React/new-stack installs) | **Installed (Constrained)** |
| `web-design-guidelines` | `vercel-labs/agent-skills` | Project (`.agents/skills/`) | High (framework-agnostic accessibility/UI audit) | **Installed** |
| `vue-best-practices` | `vuejs-ai/skills` | Project (`.agents/skills/`) | High for Vue 3 `<script setup lang="ts">` (ignore Pinia/Vue Router assumptions) | **Installed** |
| `nuxt` | `onmax/nuxt-skills` | Project (`.agents/skills/`) | **Partial** (snapshot targets Nuxt 5.x/4.x `app/` & Nitro v3; adapt to Nuxt 3.21.11) | **Installed (Adapt to Nuxt 3)** |
| `supabase-postgres-best-practices` | `supabase/agent-skills` | Project (`.agents/skills/`) | High for PostgreSQL / RLS / schema review | **Installed** |
| `tailwind-patterns` | `jezweb/claude-skills` | — | — | **Missing** (not installed) |

*(Note: A global `find-skills` skill also exists outside this repository; it is not part of the Muffyn Space development workflow. `tailwind-patterns` is intentionally deferred—do not install it; continue using existing Tailwind CSS 3 conventions.)*

### Repository Hygiene & Skill Restoration
- Local third-party skill directories (`/.agents/skills/` and `/.claude/skills/`) are excluded from Git via `.gitignore`, while `skills-lock.json` is tracked as the portable manifest.
- On a fresh clone, skills listed in `skills-lock.json` can be restored using the Skills CLI (e.g., `npx skills add <source> --skill <skill-id>` for each entry, or `npx skills experimental_install` if supported by the installed CLI version). Exact upstream commit reproducibility depends on the CLI's lockfile support.

---

## 2. Skill Responsibilities & Guardrails

### `frontend-design`
- **Use for**: Visual composition, typography, layout exploration, component visual identity, visual hierarchy, and intentional UI execution.
- **Guardrail**: Never independently establish a new brand identity or override owner-approved aesthetics.

### `design-taste-frontend`
- **Use for**: Anti-AI-slop review, visual refinement, generic-design detection, spacing quality, typography quality, and removing unnecessary visual complexity.
- **Guardrail**: Use **strictly as a design quality reviewer and refinement guide**. Do **not** copy its `assets/` (`starter.html`, `system.css`), run `deal.mjs` / `gate.mjs`, install its dependencies, or enforce rules that conflict with owner-approved themes (such as its ban on violet/indigo in existing `electric`/`fluent` themes).

### `ui-ux-pro-max`
- **Use for**: Design exploration, UX/interaction patterns, information architecture, accessibility checks, typography/color exploration, responsive behavior, and CMS form/navigation usability.
- **Guardrail**: Treat outputs as **proposals pending owner approval**. Do **not** run `--persist` to overwrite/establish a new design system, and do **not** install GSAP or other external libraries.

### `web-design-guidelines`
- **Use for**: Post-implementation UI review—accessibility, keyboard navigation, contrast, focus states, semantic HTML, form usability, and interaction feedback.
- **Guardrail**: Read its bundled `references/command.md` before reviewing; do not fetch rules from the network.

### `vue-best-practices`
- **Use for**: Vue 3 Composition API (`<script setup lang="ts">`), props/emits contracts, reactivity, `computed`, composables, lifecycle cleanup, and TypeScript integration.
- **Guardrail**: Preserve Nuxt file-based routing and lightweight composables; do **not** introduce Pinia or Vue Router manually.

### `nuxt`
- **Use for**: Routing, middleware, SSR/CSR (`routeRules`), `useRuntimeConfig()`, data fetching (`useAsyncData`/`useFetch`), auto-imports, SEO/head management, and hydration.
- **Guardrail**: This skill snapshot targets Nuxt 5.x/4.x (`app/` `srcDir`, Nitro v3, `nuxt/server`). **Muffyn Space uses Nuxt 3 (`3.21.11`)** with root-level `components/`, `composables/`, `pages/`, `middleware/`, `assets/`, `lib/`, and `types/`. Always translate guidance to Nuxt 3 conventions and never migrate to Nuxt 4/5.

### `tailwind-patterns` *(Currently Missing)*
- **Intended role**: Responsive utility classes, mobile-first grids, spacing, and reusable Tailwind CSS 3 patterns translated to Vue templates (`class`, not `className`).
- **Current fallback**: Until installed by the owner, rely on existing project Tailwind CSS 3.4.19 conventions (`tailwind.config.js`, `assets/css/globals.css`), `vue-best-practices`, and `--stack html-tailwind` / `--stack vue` in `ui-ux-pro-max` when needed. Never introduce Tailwind CSS 4 syntax.

### `supabase-postgres-best-practices`
- **Use for**: PostgreSQL schema review, query optimization, indexing, RLS policies, data integrity, and SQL migration planning.
- **Guardrail**: Activate **only** for database/Supabase tasks. Never execute SQL against remote Supabase without explicit owner authorization.

---

## 3. Task-Specific Skill Selection Matrix

Do not load every skill for every task. Start with the smallest relevant set:

| Task | Primary Skill | Optional Supporting Skill |
|---|---|---|
| Visual exploration | `frontend-design` | `ui-ux-pro-max` |
| Design critique | `design-taste-frontend` | `web-design-guidelines` |
| Typography exploration | `frontend-design` | `ui-ux-pro-max` |
| Color palette exploration | `ui-ux-pro-max` | `frontend-design` |
| Profile header redesign | `frontend-design` | `design-taste-frontend` |
| Link card redesign | `frontend-design` | Fallback: repo Tailwind CSS 3 conventions (`tailwind-patterns` when installed) |
| Theme customization | `vue-best-practices` + repo CSS tokens | `tailwind-patterns` (when installed) |
| Responsive layout | `web-design-guidelines` + repo Tailwind CSS 3 | `tailwind-patterns` (when installed) |
| CMS layout redesign | `ui-ux-pro-max` | `frontend-design` |
| CMS form usability | `ui-ux-pro-max` | `web-design-guidelines` |
| Vue component logic | `vue-best-practices` | `nuxt` |
| Routing and middleware | `nuxt` (adapted to Nuxt 3) | `vue-best-practices` |
| SEO and hydration | `nuxt` (adapted to Nuxt 3) | `web-design-guidelines` |
| Supabase queries | `supabase-postgres-best-practices` | `nuxt` (adapted to Nuxt 3) |
| Database migration review | `supabase-postgres-best-practices` | As required |
| Final UI quality review | `web-design-guidelines` | `design-taste-frontend` |
| Minor CSS adjustment | Repo Tailwind CSS 3 / `globals.css` | `tailwind-patterns` (when installed) |
| Documentation update | None by default | As required |
| Git review and commit | None by default | As required |

---

## 4. Context Optimization Guidelines

*(Advisory development policy; does not override platform-level automatic skill discovery.)*

1. **Minimal skill activation**: Prefer 1 primary skill for focused tasks; add a 2nd supporting skill only when it adds distinct value; load >2 skills only for genuinely cross-domain work.
2. **Progressive reference loading**: Read `SKILL.md` first, and read `references/*` or `data/*` only for the specific rule/domain needed—never bulk-load CSV datasets or unrelated reference files.
3. **Avoid redundant reads**: Do not re-read unchanged documentation (`CURRENT_STATE.md`, `DECISIONS.md`, `CMS_CONTRACT.md`) repeatedly within the same session, and use `docs/CODEBASE_MAP.md` to jump straight to target files.
4. **Scoped inspection**: Avoid full-repository scans for isolated single-component edits.
5. **Proportional plans & reports**: Keep plans, validation commands, and final Bahasa Indonesia reports proportional to task scope without sacrificing correctness.

---

## 5. Conflict Resolution Order

When instructions or skill recommendations overlap or conflict, apply this strict precedence order (subject to platform & security rules):

1. **Current explicit owner instructions**
2. **Owner-approved visual references & confirmed decisions** ([DECISIONS.md](DECISIONS.md))
3. **Existing project architecture & stack compatibility** (Nuxt 3, Vue 3, Tailwind CSS 3, Minimal Dependency Policy)
4. **Approved project design guidelines** ([DESIGN.md](../DESIGN.md))
5. **Relevant specialized skill guidance**
6. **General AI recommendations**

Third-party skills must **never** silently introduce new dependencies, framework migrations (Nuxt 4/5, Tailwind 4), UI/animation libraries, new brand identities, automatic commits, remote deployments, or remote SQL execution.

---

## 6. Standard Component Development Workflow

1. **Understand**: Read the owner request and identify the exact component or feature scope.
2. **Locate**: Inspect only the relevant component files, styles, CMS data contracts (`types/cms.ts`, `docs/CMS_CONTRACT.md`), and direct dependencies.
3. **Select Skills**: Pick 1–2 relevant skills from the matrix above (skip skills for trivial doc/CSS/Git tasks).
4. **Implement**: Build only the requested scope; preserve existing themes, dummy data, and unrelated components.
5. **Validate**: Run checks proportional to the change (`npm run lint`, `npm run typecheck`, `npm run build` for code changes; theme/responsive/local-persistence checks for UI changes; skip heavy builds for doc-only updates).
6. **Document**: Update `docs/CURRENT_STATE.md`, `docs/COMPONENT_STATUS.md`, `docs/DECISIONS.md`, or `docs/CMS_CONTRACT.md` only if meaningful status, decisions, or contracts changed.
7. **Report**: Provide a concise Bahasa Indonesia summary (changes, modified files, validation results, remaining limitations, and open owner decisions).
8. **Stop**: Wait for explicit owner instructions before touching other components, starting another phase, committing, or pushing.

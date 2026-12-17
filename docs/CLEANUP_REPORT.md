# Safe Repository Cleanup Report (`CLEANUP_REPORT.md`)

> Complete Phase 0 cleanup manifest, verification evidence, retained candidates, before/after measurements, validation results, and restoration guidance.

---

## 1. Removed Files (7 Files, 5,903 Bytes)

Every removed file was verified across static imports, dynamic imports, Nuxt directory auto-imports (PascalCase, kebab-case, `Lazy*` variants), CSS `url()` references, runtime-generated paths, `nuxt.config.ts`, `package.json`, and documentation dependencies.

| Previous Path | Size (Bytes) | Classification | Verification Evidence |
|---|---:|---|---|
| `public/file.svg` | 391 | **Obsolete template artifact** | Standard Next.js starter SVG; 0 references in workspace (`batch_search`); no runtime code references `/file.svg`. |
| `public/globe.svg` | 1,035 | **Obsolete template artifact** | Standard Next.js starter SVG; 0 references in workspace; `LinkCard`/`ProfileHeader` render inline SVGs. |
| `public/next.svg` | 1,375 | **Obsolete template artifact** | Next.js wordmark logo SVG; 0 references in workspace. |
| `public/vercel.svg` | 128 | **Obsolete template artifact** | Vercel triangle starter SVG; 0 references in workspace. |
| `public/window.svg` | 385 | **Obsolete template artifact** | Standard Next.js starter SVG; 0 references in workspace. |
| `components/admin/DashboardHeader/index.vue` | 484 | **Confirmed unused** | 0 references to `DashboardHeader`, `dashboard-header`, `AdminDashboardHeader`, or `LazyAdminDashboardHeader`; leftover React `className` attributes and empty `<div>` placeholders replaced by inline header in `CmsMain`. |
| `components/admin/DeleteModal/index.vue` | 2,105 | **Confirmed unused** | 0 references to `DeleteModal`, `delete-modal`, `AdminDeleteModal`, or `LazyAdminDeleteModal`; leftover JSX SVG attributes (`strokeWidth`); `CmsMain`, `ProfileEditor`, and `SettingsEditor` use inline modals instead. |

**Removed Empty Directories (3)**:
- `components/admin/DashboardHeader/`
- `components/admin/DeleteModal/`
- `public/`

---

## 2. Modified Existing Files

| File | Scope of Modification | Before -> After Size | Rationale |
|---|---|---|---|
| `.gitignore` | Removed Next.js-only rules (`/.next/`, `/out/`, `next-env.d.ts`), removed duplicate `.env` line, and added `dist` (created by `nuxt generate`). | `521 B` -> `482 B` (`-39 B`) | Narrowly scoped obsolete Next.js config & Nuxt ignore cleanup. |
| `AGENTS.md` | Replaced obsolete Next.js template instructions (`<!-- BEGIN:nextjs-agent-rules -->`) with Nuxt 3 / Vue 3 Muffyn Space guidelines. | `327 B` -> `5,642 B` | Required Phase 0 correction of obsolete AI instructions. |
| `CLAUDE.md` | Retained `@AGENTS.md` compatibility pointer with brief scope note. | `11 B` -> `212 B` | Required Phase 0 compatibility update without duplicating `AGENTS.md`. |
| `README.md` | Replaced misleading `"Muffytreen"`, Vibe Coding claims, and hardcoded example Supabase project ref with accurate Muffyn Space setup and limitations. | `2,840 B` -> `5,866 B` | Required Phase 0 onboarding documentation & credential hygiene fix. |

---

## 3. Retained Candidates & Classification

| Item | Classification | Disposition & Reason |
|---|---|---|
| `components/admin/AvatarUploader/AvatarUploader.css` (`229 B`) | **Runtime-dependent** | **Retained** — Imported directly by `components/admin/AvatarUploader/index.vue` (`<style scoped src="./AvatarUploader.css">`). |
| `assets/css/pages/index.css` (`228 B`) | **Runtime-dependent** | **Retained** — Imported directly by `components/views/FrontendMain/index.vue` (`<style scoped src="~/assets/css/pages/index.css">`). |
| `data/mockData.json` (`1,949 B`) | **Runtime-dependent** | **Retained** — Required fallback data for local demo mode and SQL fallback in `FrontendMain` and `CmsMain`. |
| `docs/AI.md` (`12,389 B`) | **Owner reference material** | **Retained** — Original Vue Bits `<ElectricBorder />` integration & attribution reference (`@BalintFerenczy`). |
| `docs/schema.sql` (`1,588 B`) & `docs/supabase_setup.sql` (`5,005 B`) | **Owner reference material** | **Retained** — Preserved pending future database schema reconciliation. |
| `docs/deployment.md` (`2,098 B`) | **Owner reference material** | **Retained** — Preserved pending deployment workflow review; discrepancies documented in `DATABASE_AUDIT.md`. |
| `package.json` (`@nuxtjs/supabase`, `@nuxtjs/tailwindcss`, `vite`) & `package-lock.json` | **Potentially redundant / Requires further investigation** | **Retained** — Not registered in `nuxt.config.ts`, but Phase 0 rules prohibit broad package removal or lockfile alteration. |
| In-file dead code / unused symbols (`SocialsEditor` unused `ref`, `CmsLogin` unused `getCookie`, `ProfileHeader` unused `isDark`, `ProfileFooter` unused `name` prop, `FrontendMain` dead `'cms-settings'` storage listener) | **Uncertain / Deferred to code cleanup phase** | **Retained** — Documented in `BASELINE_AUDIT.md` (`AUD-18`) and `COMPONENT_STATUS.md` to avoid altering functional `.vue` files in Phase 0. |

---

## 4. Before & After Measurements

- **Pre-cleanup repository workspace** *(excluding `node_modules/`, `.nuxt/`, `.output/`)*: **46 files**, **729,796 bytes**.
- **Measured asset/dead-code removal reduction**: **-7 files** (`-5,903 bytes`) + `.gitignore` trim (`-39 bytes` net) = **-5,942 bytes** (`~5.80 KiB`) removed from non-documentation project files, plus **-3,314 bytes** removed from generated `.output/public/` static artifacts (5 Next.js SVGs no longer copied into deployable output) and **-4 lines** in `.nuxt/components.d.ts` (`AdminDashboardHeader` and `AdminDeleteModal` auto-imports removed).
- **Post-cleanup repository workspace** *(excluding generated `node_modules/`, `.nuxt/`, `.output/`, `dist`; including all 15 new Phase 0 documentation files: `DESIGN.md` + 14 `docs/*.md` files)*: **54 files**.

---

## 5. Validation Comparison (Pre- vs Post-Cleanup)

| Check | Pre-Cleanup | Post-Cleanup | Notes |
|---|---|---|---|
| `npm ci` | FAIL (`EUSAGE`) | Not re-run | `package-lock.json` preserved byte-for-byte (SHA256 `1308AF2148F64D840D2A8E572D3DF8233F698E5F38A5925420D7C9A8B8D769C0`). |
| `npm run lint` | FAIL (exit 2) | FAIL (exit 2) | Pre-existing missing `eslint.config.*` for ESLint v9. |
| `tsc --noEmit` | PASS (`.ts` only) | PASS (`.ts` only) | Unchanged; ignores `.vue` SFCs (`vue-tsc` not installed). |
| `npm run build` | PASS (12.2s) | PASS (9.4s) | Clean Nitro `node-server` build; zero regressions. |
| `npm run generate` | PASS (8.3s) | PASS (8.2s) | Clean static build; 5 Next.js SVGs absent from `.output/public/`. |
| `npm run dev` | PASS | PASS | Vite + Nitro dev server starts cleanly on `http://localhost:3000/`. |
| Browser runtime QA | BLOCKED | BLOCKED | Chrome DevTools MCP unavailable (`DevToolsActivePort` missing). |

---

## 6. Restoration Guidance

Although the initial Phase 0 audit and cleanup ran in an unversioned directory copy, the workspace has since been reconciled into the Git repository (`main` branch, prior commit `4b6fab4`). If any removed template file is ever needed again, it can be inspected or restored from Git history (`git show 4b6fab4:<path>` or `git checkout 4b6fab4 -- <path>`):
- **Next.js template SVGs** (`file.svg`, `globe.svg`, `next.svg`, `vercel.svg`, `window.svg`): Standard public assets generated by `create-next-app` (not used by Nuxt).
- **`DashboardHeader` & `DeleteModal`**: Simple unused Vue stubs (`DashboardHeader` had only empty flex divs; `DeleteModal` mirrored the inline modal still present in `components/views/CmsMain/index.vue` L783–818) that can be recreated or extracted cleanly into `components/ui/ConfirmModal/index.vue` in Phase 2.

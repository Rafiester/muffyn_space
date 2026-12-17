# Security & Architecture Audit (`SECURITY_AND_ARCHITECTURE.md`)

> Defensive application security review and software architecture assessment for Muffyn Space.
> **Phase 0.2 & Phase 1.8 Update**: Application-level single-owner auth (`useCmsAuth` with 5s handoff deduplication), strict `import.meta.dev` local mode isolation (`useAppMode`), URL/media validation (`lib/validation.ts`), `UserManager` removal, `/th3w3b4dm1n/**` `ssr: false` + `Cache-Control: private, no-store, no-cache, must-revalidate` + `X-Robots-Tag: noindex, nofollow`, anonymous cookie-free public SSR loader (`/api/public-profile` with fail-closed `no-store` errors and zero `owner_user_id` exposure), owner-authenticated `POST /api/revalidate` (server-only `NUXT_ISR_BYPASS_TOKEN`), request-safe server Supabase client (`lib/supabase.ts`), and non-destructive SQL migrations ([docs/migrations/phase-0.2-single-owner.sql](migrations/phase-0.2-single-owner.sql) & [docs/migrations/phase-1.8-performance-and-storage.sql](migrations/phase-1.8-performance-and-storage.sql)) are complete locally. Remote Supabase execution and live owner provisioning remain pending prior to deployment.

---

## Part 1 — Defensive Security Review

### 1.1 Trust Boundary Analysis (Browser vs Backend/Database)

| Control | Currently Enforced In | Backend / DB Enforcement Status | Assessment |
|---|---|---|---|
| Admin Login (`admin`/`admin` fallback) | Browser (`CmsLogin/index.vue`) | **None** | **Critical failure** — hardcoded credentials in client bundle |
| Session Token Signing & Validation | Browser & Nuxt Middleware (`middleware/auth.ts`) | **None** for local bypass; `supabase.auth.setSession` checks signature only inside `CmsMain` on mount | **Critical failure** — middleware accepts unsigned/forged 3-part tokens |
| Route Protection (`/th3w3b4dm1n`) | Nuxt Route Middleware (`middleware/auth.ts`) | **None** (`nuxt generate` emits static meta redirect) | Client-side routing guard only |
| Role-Based Authorization (`Super Admin` vs `Admin`) | Browser UI (`Sidebar`, `CmsMain` `v-if`) | **None** (`supabase_setup.sql` grants `FOR ALL TO authenticated USING (true)`) | **Critical failure** — any authenticated user can alter `cms_users` |
| Profile / Link Write Authorization | Browser (`CmsMain` state) | **Broken** (`schema.sql` allows public `FOR ALL`; `supabase_setup.sql` allows all authenticated users) | **Critical failure** |
| First-User `Super Admin` Provisioning | Browser (`CmsMain` L349–364) | **None** | Any user seeing 0 rows inserts themselves as `Super Admin` |
| URL & Image Input Sanitization | Minimal (`ProfileEditor` 1MB PNG/JPG; `LinkEditorItem` 100KB) | **None** (`SocialsEditor` has no limits; no URL protocol validation) | Browser-only, incomplete |

---

### 1.2 Prioritized Security Findings

#### SEC-01 [P0 — Production Blocker]: Hardcoded Admin Credentials & Demo Bypass in Production Bundle
- **Affected File**: [components/views/CmsLogin/index.vue](../components/views/CmsLogin/index.vue) (L88–116, L166–169, L265–279)
- **Relevant Implementation**: `handleLogin` checks `username === 'admin' && password === 'admin'` before checking Supabase Auth and renders an `"Autofill Demo Admin"` button + hint text directly in the UI.
- **Potential Impact**: Complete administrative takeover of the CMS UI and bypass of Supabase authentication in production builds.
- **Recommended Remediation**: Remove hardcoded credentials and the autofill UI from production builds; gate local demo mode strictly behind `import.meta.dev` (or a dedicated local-only build mode disabled in production).
- **Production Implication**: **Blocks production release.**

#### SEC-02 [P0 — Production Blocker]: Unsigned Client-Generated Tokens & Missing Signature Verification
- **Affected Files**: [components/views/CmsLogin/index.vue](../components/views/CmsLogin/index.vue) (L42–60), [middleware/auth.ts](../middleware/auth.ts) (L14–32), [components/views/CmsMain/index.vue](../components/views/CmsMain/index.vue) (L201–250)
- **Relevant Implementation**: `generateRealJWT` constructs a pseudo-JWT whose signature is merely `btoa(header + '.' + payload + '.' + 'antigravity-secret')`. `isTokenExpired` in `middleware/auth.ts` and `CmsMain` decodes the base64 payload and checks `exp` without verifying any cryptographic signature or issuer.
- **Potential Impact**: Anyone can set a forged cookie with three base64 segments and pass route middleware into `/th3w3b4dm1n` (though remote DB writes still depend on Supabase Auth/RLS).
- **Recommended Remediation**: Eliminate custom client-side token generation; verify user sessions exclusively via Supabase Auth (`getUser()` on server/API or verified `HttpOnly` cookie session via `@nuxtjs/supabase` / Nitro server routes).
- **Production Implication**: **Blocks production release.**

#### SEC-03 [P0 — Production Blocker]: Over-Permissive Supabase RLS Policies
- **Affected Files**: [docs/schema.sql](schema.sql) (L40–47), [docs/supabase_setup.sql](supabase_setup.sql) (L46–47, L83–84)
- **Relevant Implementation**: `schema.sql` enables RLS but creates `FOR ALL USING (true)` on `profiles` and `links` (allowing anonymous public writes). `supabase_setup.sql` grants `FOR ALL TO authenticated USING (true)` on `profiles`, `links`, and `cms_users`.
- **Potential Impact**: Unauthenticated visitors (`schema.sql`) or any authenticated Supabase user (`supabase_setup.sql`) can modify or delete profiles, links, and `cms_users` admin roles.
- **Recommended Remediation**: Restrict public `SELECT` policies to public profile fields and `links` where `is_active = true`; restrict writes on `profiles`/`links` to verified owner/admin `cms_users` tied to `auth.uid()`; restrict `cms_users` mutations strictly to verified `Super Admin` users.
- **Production Implication**: **Blocks production release.**

#### SEC-04 [P0 — Production Blocker]: Client-Side Self-Promotion to `Super Admin` & UI-Only RBAC
- **Affected Files**: [components/views/CmsMain/index.vue](../components/views/CmsMain/index.vue) (L349–364, L1042–1050), [components/admin/Sidebar/index.vue](../components/admin/Sidebar/index.vue) (L167), [components/admin/UserManager/index.vue](../components/admin/UserManager/index.vue)
- **Relevant Implementation**: When `cms_users` count is `0`, `CmsMain` inserts the current logged-in email as `'Super Admin'` from browser code. Role gating elsewhere uses `v-if="currentUserRole === 'Super Admin'"` in UI templates only.
- **Potential Impact**: Privilege escalation when `cms_users` is empty or unreadable, and complete lack of backend enforcement on role changes or deletions.
- **Recommended Remediation**: Seed initial Super Admin exclusively via database migration/SQL; remove client auto-promotion; enforce RBAC inside PostgreSQL RLS or Nitro server routes.
- **Production Implication**: **Blocks production release.**

#### SEC-05 [P1]: Unvalidated External URLs (`href`) & SVG/Image Data URIs (`src`)
- **Affected Files**: [components/profile/LinkCard/index.vue](../components/profile/LinkCard/index.vue) (L50, L91), [components/profile/ProfileHeader/index.vue](../components/profile/ProfileHeader/index.vue) (L99, L113), [components/admin/LinkEditorItem/index.vue](../components/admin/LinkEditorItem/index.vue) (L202), [components/admin/SocialsEditor/index.vue](../components/admin/SocialsEditor/index.vue) (L68)
- **Relevant Implementation**: `<a :href="link.url">` and `<a :href="cardData.url">` bind arbitrary user strings without protocol allowlisting (`https:`, `http:`, `mailto:`). Upload inputs accept `image/*` (which permits `image/svg+xml`) and store raw base64 Data URIs without MIME/content checks.
- **Potential Impact**: `javascript:` links can execute script when clicked if malicious input enters CMS/localStorage/DB; oversized or active SVG payloads degrade safety.
- **Recommended Remediation**: Validate and normalize all outbound URLs to allowlisted protocols (`https:`, `http:`, `mailto:`); restrict uploaded image types to raster formats (`image/png`, `image/jpeg`, `image/webp`) or sanitize SVGs server-side.
- **Production Implication**: Should be fixed prior to production launch.

#### SEC-06 [P1]: Non-`HttpOnly` Auth Cookies, Inconsistent Logout & Session Handling
- **Affected Files**: [components/views/CmsLogin/index.vue](../components/views/CmsLogin/index.vue) (L24–28, L131–134), [components/views/CmsMain/index.vue](../components/views/CmsMain/index.vue) (L182–186, L269–272, L751–759), [lib/supabase.ts](../lib/supabase.ts) (L45–50)
- **Relevant Implementation**: `admin-access-token` and `admin-refresh-token` are written via JavaScript `document.cookie` with `Secure` unconditionally (making them readable by any script and potentially rejected on non-localhost HTTP). `lib/supabase.ts` sets `persistSession: false` and `CmsMain` manually calls `setSession()`. `handleLogout()` deletes cookies locally without calling `supabase.auth.signOut()`.
- **Potential Impact**: Tokens exposed to any future XSS; stale Supabase sessions remain unrevoked after logout.
- **Recommended Remediation**: Use server-managed `HttpOnly` cookies (or standard `@nuxtjs/supabase` SSR cookie flow) and call `supabase.auth.signOut()` on logout.

#### SEC-07 [P1]: Static Generation Auth Redirect Artifact
- **Affected Files**: [middleware/auth.ts](../middleware/auth.ts), [pages/th3w3b4dm1n/index.vue](../pages/th3w3b4dm1n/index.vue)
- **Relevant Implementation**: `npm run generate` executes `middleware/auth.ts` without cookies, producing `.output/public/th3w3b4dm1n/index.html` containing `<meta http-equiv="refresh" content="0; url=/th3w3b4dm1n/login">`.
- **Potential Impact**: On static hosting, navigating directly to `/th3w3b4dm1n` triggers a browser HTML redirect before Vue can inspect cookies.
- **Recommended Remediation**: Use `routeRules: { '/th3w3b4dm1n/**': { ssr: false } }` or deploy with SSR (`nuxt build`).

#### SEC-08 [P2]: Browser Diagnostics Logging, Local Storage Exposure & Public SEO Crawling of Admin Route
- **Affected Files**: [lib/supabase.ts](../lib/supabase.ts) (L35–43), [components/views/CmsMain/index.vue](../components/views/CmsMain/index.vue) (L234–237), [components/admin/UserManager/index.vue](../components/admin/UserManager/index.vue) (L39–50), [pages/th3w3b4dm1n/index.vue](../pages/th3w3b4dm1n/index.vue), [pages/th3w3b4dm1n/login.vue](../pages/th3w3b4dm1n/login.vue)
- **Relevant Implementation**: `lib/supabase.ts` prints Supabase URL prefix and key length on every page load; `localStorage` stores admin email login history (`cms-login-history`) and mock users (`cms-users`); admin pages omit `<meta name="robots" content="noindex, nofollow">`. (Also note legacy `README.md` previously contained a hardcoded example Supabase project ref, scrubbed in Phase 0.)
- **Potential Impact**: Unnecessary metadata leakage in browser console/storage and potential indexing of the admin login URL.
- **Recommended Remediation**: Remove production `console.log` diagnostics and add `noindex, nofollow` metadata on `/th3w3b4dm1n/**`.

#### SEC-09 [P2]: Unbounded File Uploads & Base64 Database Bloat
- **Affected Files**: [components/admin/SocialsEditor/index.vue](../components/admin/SocialsEditor/index.vue) (L37–49), [components/admin/ProfileEditor/index.vue](../components/admin/ProfileEditor/index.vue) (L45–50), [components/admin/LinkEditorItem/index.vue](../components/admin/LinkEditorItem/index.vue) (L33–36)
- **Relevant Implementation**: `SocialsEditor` performs zero file-size or MIME validation before reading arbitrary files as Data URIs into `profiles.socials` JSONB. `ProfileEditor`/`SettingsEditor` embed 1024×1024 JPEGs directly in JSON/DB columns.
- **Potential Impact**: Multi-megabyte `profiles` rows, slow public page loads, and `localStorage` quota exhaustion (`QuotaExceededError`).
- **Recommended Remediation**: Enforce size/type limits uniformly across all uploaders and migrate uploaded assets to Supabase Storage when remote persistence is enabled.

#### SEC-10 [P3]: Security-by-Obscurity Admin Route Naming
- **Affected Files**: `pages/th3w3b4dm1n/`
- **Relevant Implementation**: Obfuscated route path `/th3w3b4dm1n` without rate limiting or brute-force mitigation.
- **Recommended Remediation**: Rely on real Supabase Auth + RLS rather than URL obscurity; optionally make admin path configurable or retain `/th3w3b4dm1n` strictly as a convenience route behind real auth.

---

## Part 2 — Architecture Audit & Target Design

### 2.1 Current Architectural Weaknesses

1. **Monolithic View (`CmsMain/index.vue`, 1,066 lines)**: Mixes 9 distinct responsibilities in one SFC:
   1. Cookie & JWT parsing utilities
   2. Session expiration polling timer (`setInterval` 5s)
   3. Supabase session hydration & logout cleanup
   4. Admin role lookup & auto-promotion
   5. Dual data loading (`localStorage`/`mockData.json` vs Supabase)
   6. State mutation handlers (`profile`, `settings`, `socials`, `links`)
   7. Multi-step Supabase persistence + N+1 sequential link upserts
   8. Inline Dashboard UI (welcome banner, KPI cards, login history table)
   9. Inline Delete Confirmation modal & mobile top-bar shell
2. **Duplicated Cross-File Logic**:
   - `getCookie`, `safeBase64UrlDecode`, `isTokenExpired`, `checkLocalBypass` repeated across `middleware/auth.ts`, `FrontendMain`, `CmsMain`, and `CmsLogin`.
   - `migrateSocials` repeated verbatim in `FrontendMain` and `CmsMain`.
   - Inline delete confirmation modal repeated across `CmsMain`, `ProfileEditor`, and `SettingsEditor`.
3. **Conflicting Local Type Definitions**: `Profile`, `LinkItem`, `SocialCard`, and `Theme` are redeclared inside 6+ `.vue` files and diverge (`CmsMain` & `ProfileEditor` omit `'electric'`; `ProfileEditor.socials` mismatches runtime).
4. **SSR Data Loading *(Resolved Phase 1.8)***: `FrontendMain` now loads public data via `useAsyncData` + anonymous `/api/public-profile` on SSR (with Vercel ISR `60s`, full SEO `<title>`/`<meta>`, and zero client-side Supabase SDK or Realtime WebSockets).
5. **Nuxt Runtime Config *(Resolved Phase 0.2 / 1.8)***: `nuxt.config.ts` `runtimeConfig.public` and server-only `runtimeConfig.isrBypassToken` now manage all environment variables cleanly with legacy `VITE_*`/`NEXT_PUBLIC_*` fallback compatibility.

### 2.2 Recommended Extraction Boundaries for `CmsMain/index.vue` (Future Phase)

Without over-engineering for a personal app, split `CmsMain` cleanly along Nuxt 3 conventions:

- `types/profile.ts` — Single shared TypeScript contract (`ThemeId`, `SocialCard`, `ProfileData`, `LinkItem`, `CmsUser`, `LoginHistoryEntry`).
- `composables/useAuthSession.ts` — Consolidated cookie/Supabase Auth session state, logout, and role resolution (eliminating duplicated JWT helpers).
- `composables/useProfileStore.ts` (or `useProfileData.ts`) — Unified data loader/saver abstracting `Supabase` vs `localStorage`/`mockData.json` + `migrateSocials` + `is_active` filtering.
- `composables/useToast.ts` — Shared toast notification helper (replacing `alert()` in child editors).
- `components/admin/DashboardOverview/index.vue` — Extract inline dashboard welcome card, KPIs, and login history table out of `CmsMain`.
- `components/ui/ConfirmModal/index.vue` — Single accessible confirmation dialog replacing 3 inline `<Teleport>` duplicates.
- `server/api/` *(optional if moving auth/uploads server-side)* — Nitro endpoints only where server secrets or `HttpOnly` auth cookies are actually needed.

### 2.3 Proposed Target Architecture (Lightweight Nuxt 3 Pattern)

```text
nuxt.config.ts (runtimeConfig.public + routeRules)
  ├── types/               # Shared TS interfaces (Theme, Profile, LinkItem, CmsUser)
  ├── composables/         # useSupabaseClient, useAuthSession, useProfileData, useTheme, useToast
  ├── utils/               # urlSanitizer, socialsMigration, imageValidation
  ├── middleware/auth.ts   # Thin route guard using shared session composable
  ├── pages/               # Minimal route wrappers (SSR on /, SPA/auth on /th3w3b4dm1n)
  └── components/
      ├── ui/              # ThemeToggle, ElectricBorder, ConfirmModal
      ├── profile/         # ProfileHeader, LinkCard, ProfileFooter
      ├── admin/           # Sidebar, DashboardOverview, ProfileEditor, ImageUploader, SocialsEditor, LinksManager, SettingsEditor, UserManager
      └── views/           # Thin page-orchestrating views (FrontendMain, CmsMain, CmsLogin)
```

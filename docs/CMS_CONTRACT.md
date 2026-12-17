# CMS-to-Public Data Contract (`CMS_CONTRACT.md`)

> Traces every field from CMS editor input through application state, persistence (`localStorage` vs Supabase), and public rendering.

---

## 1. End-to-End Data Flow

```text
[CMS Editor Input] (ProfileEditor / SocialsEditor / LinksManager / SettingsEditor / MasterLogoManager)
   │  emit('change' | 'linkChange' | 'reorderAll')
   ▼
[CmsMain State] (profile.value, links.value, customLogos)
   │  saveAllChanges() -> saveCmsData() (diffed & batched; 0 writes on no-op)
   ├──────────────────────────┬────────────────────────────────────────────────┐
   ▼ (Local Dev Mode)         ▼ (Production Supabase Mode)                     │
[localStorage]             [Supabase PostgREST + optional Storage]             │
  - cms-profile              - profiles (minimal patched columns only)         │
  - cms-links                - links (batched delete/insert, concurrent upd)   │
  - muffyn-master-logos      - muffyn-media Storage (opt-in via env)           │
   │                          │  + authenticated POST /api/revalidate          │
   │ storage event            ▼                                                │
   │               [Nitro SSR GET /api/public-profile] (1 embedded query,      │
   │                anonymous, explicit columns, ISR 60s, prunes unused logos) │
   └──────────┬───────────────┘                                                │
              ▼                                                                │
     [FrontendMain useAsyncData()] (SSR in prod; mock + localStorage in dev)   │
              │                                                                │
              ▼                                                                │
     [ProfileHeader / LinkCard / ProfileFooter / ThemeToggle / useHead]        │
```

---

## 2. Complete Field Mapping Table

| Field | CMS Component | TS Type | LocalStorage (`cms-profile` / `cms-links`) | Supabase Column | Public Component | Status | Issues |
|---|---|---|---|---|---|---|---|
| `profile.name` | `ProfileEditor` | `string` | `cms-profile.name` | `profiles.display_name` | `ProfileHeader` `<h1>`, `useHead` fallback | **Synced** | `ProfileFooter` ignores `name` prop and hardcodes `RAFIESTER`. |
| `profile.title` | `ProfileEditor` | `string` | `cms-profile.title` | `profiles.title` | `ProfileHeader` pill | **Synced** | Missing from `docs/schema.sql`; pill uses undefined `--accent-bg`/`--accent-text`. |
| `profile.bio` | `ProfileEditor` | `string` | `cms-profile.bio` | `profiles.bio` | `ProfileHeader` `<p>` + SEO fallback | **Synced** | None on persistence. |
| `profile.avatar` | `ProfileEditor` + `AvatarUploader` | `string` (Data URI / URL) | `cms-profile.avatar` | `profiles.avatar_url` | `ProfileHeader` `<img>` + favicon fallback | **Synced** | Base64 1024×1024 JPEG stored directly in DB text column; `avatars` bucket unused. |
| `profile.socials.card1..4.url` | `SocialsEditor` (dynamic inline list, max 4) | `string` | `cms-profile.socials.card1..4.url` | `profiles.socials` (JSONB) | `ProfileHeader` `<a :href>` | **Synced (Phase 1.6)** | Compact dynamic list with `validateExternalUrl` + empty-URL validation on active rows; deleting all rows persists cleanly without restoring dummy data. |
| `profile.socials.card1..4.icon` | `SocialsEditor` (`CmsSelect` from Master Logo) | `string` (built-in key / custom `MasterLogo.id`) | `cms-profile.socials.card1..4.icon` (+ optional `logoId`) | `profiles.socials` (JSONB) | `ProfileHeader` -> `UiSocialLogoIcon` | **Synced (Phase 1.6)** | References centralized `lib/logoRegistry.ts`; legacy inline Data URIs migrate deterministically into custom Master Logos without duplicating image payloads. |
| `customLogos` | `MasterLogoManager` / `MasterLogoDialog` | `MasterLogo[]` (`id`, `name`, `source`, `image?`, `iconKey?`) | `muffyn-master-logos` (custom entries only) | `profiles.socials.custom_logos` (JSONB array) | `ProfileHeader`, `LinkCard` (`customLogos` prop) | **Synced (Phase 1.7)** | Shared source of truth across Social links and Links Manager (`Used by` count & reference-safe deletion block). Built-in 8 icons protected in `lib/logoRegistry.ts`. |
| `profile.active_theme` | `SettingsEditor` | `Theme` | `cms-profile.active_theme` | `profiles.active_theme` | `FrontendMain` (`data-theme`) | **Conflict** | `CmsMain` & `ProfileEditor` TS union omits `'electric'`; `user-theme` overrides it; `supabase_setup.sql` defaults `'minimalist'`. |
| `profile.accentColor` *(legacy alias: `electricAccentColor`)* | `SettingsEditor` (`Typography & accent`) | `string \| undefined` | `cms-profile.accentColor` (+ safe read-only login cache `muffyn-accent-color`) | `profiles.electric_accent_color` *(physical legacy column reused without migration)* | `CmsMain`, `CmsLogin`, `FrontendMain`, `ProfileHeader`, `LinkCard`, `ThemeToggle`, `ElectricBorder` | **Synced (Phase 1.9 Revised)** | Canonical global accent (default `#63B7B7`); normalized via `lib/accentColor.ts`, rendered in SSR HTML, preserves valid saved legacy values (including `#6366F1`). |
| `profile.fontFamily` | `SettingsEditor` (`Appearance` tab) | `PublicFontId` (`'default'` \| 5 fonts) | `cms-profile.fontFamily` | `profiles.socials.font_family` (JSONB) | `FrontendMain` (`data-custom-font` + `--public-font-family`) | **Synced (Phase 1.5)** | Validated via `normalizePublicFont()` (`lib/publicFonts.ts`); safely falls back to `'default'` on missing/invalid values; zero unmigrated DB column dependency. |
| `profile.liquidGlass` | `GlassEditor` (`Settings -> Appearance` when Liquid Glass is active) | `LiquidGlassSettings` (`backgroundImage`, `backgroundPosition`, `backgroundBlur`, `backgroundBrightness`, `glassBlur`, `glassTransparency`, `textColor`, `samples`) | `cms-profile.liquidGlass` + IndexedDB `muffyn-media/wallpapers` (`wallpaper:<uuid>` Blob) | `profiles.socials.liquid_glass` (JSONB) + Supabase Storage `wallpapers/<uuid>.<ext>` | `FrontendMain` (`useWallpaper` + `glassStyle`) & `GlassEditor` preview | **Synced (Phase 2.1)** | Persisted in existing `socials` JSONB without DB migration; validates & clamps all fields via `normalizeGlass()`; cleans up superseded local IndexedDB keys and best-effort removes replaced/orphaned remote Storage wallpapers. *(Live remote Storage upload unverified without prod credentials.)* |
| `profile.cleanLightLayout` | `SettingsEditor` (`Appearance` -> `Layout Style`, visible when `active_theme === 'clean-light'`) | `'bento' \| 'list'` | `cms-profile.cleanLightLayout` | `profiles.socials.clean_light_layout` (JSONB) | `FrontendMain` (`data-layout` on `.profile-links`) & `ThemePreview` | **Synced (Phase 2.1)** | Owner-configured only (visitor toggle removed); defaults to `'bento'` on missing/invalid values; zero DB migration required. |
| `profile.meta_title` | `SettingsEditor` | `string \| undefined` | `cms-profile.meta_title` | `profiles.socials.meta_title` (JSONB) | `FrontendMain` `useHead` `<title>` | **Synced & SSR-Rendered (Phase 1.8)** | Stored inside `socials` JSONB in DB vs top-level locally; now rendered in initial SSR `<title>`. |
| `profile.meta_description` | `SettingsEditor` | `string \| undefined` | `cms-profile.meta_description` | `profiles.socials.meta_description` (JSONB) | `FrontendMain` `useHead` `<meta>` | **Synced & SSR-Rendered (Phase 1.8)** | Stored inside `socials` JSONB in DB vs top-level locally; now rendered in initial SSR `<meta name="description">`. |
| `profile.faviconUrl` | `SettingsEditor` + `AvatarUploader` | `string \| undefined` | `cms-profile.faviconUrl` | `profiles.socials.favicon_url` (JSONB) | `FrontendMain` `useHead` `<link rel="icon">` | **Overloaded / Broken Crop** | Stored inside `socials` JSONB; passed through 1024×1024 circular JPEG cropper! Fallback `/favicon.ico` 404s. |
| `links[].id` | `LinksManager` (`new-<ts>` or UUID) | `string` | `cms-links[].id` | `links.id` (UUID) | `LinkCard` `:key` | **Synced** | Temp `new-*` IDs replaced on Supabase insert + refetch. |
| `links[].title` | `LinkEditorItem` | `string` | `cms-links[].title` | `links.title` | `LinkCard` `<h3>` | **UI Bug** | `LinkEditorItem` L69 uses `className=` instead of `class=`. |
| `links[].description` | `LinkEditorItem` | `string` | `cms-links[].description` | `links.description` | `LinkCard` `<p>` | **Synced** | Missing from `docs/schema.sql`. |
| `links[].url` | `LinkEditorItem` | `string` | `cms-links[].url` | `links.url` | `LinkCard` `<a :href>` | **Synced** | No URL protocol validation. |
| `links[].icon` | `LinkEditorItem` (`CmsSelect` from Master Logo) | `string` (`'none'`, built-in key, or `MasterLogo.id`) | `cms-links[].icon` | `links.icon_name` | `LinkCard` -> `UiSocialLogoIcon` (omitted if `'none'`) | **Synced (Phase 1.7)** | Consumes centralized `lib/logoRegistry.ts` (`No icon` uses `'none'`, built-in 8 presets, or custom Master Logo ID); legacy inline base64 images deduplicate into shared custom Master Logos. |
| `links[].featured` | `LinkEditorItem` | `boolean` | `cms-links[].featured` | `links.featured` | `LinkCard` bar + badge | **Synced** | Missing from `docs/schema.sql`. |
| `links[].is_active` | `LinkEditorItem` | `boolean` | `cms-links[].is_active` | `links.is_active` | `FrontendMain` query | **Synced** | *(Fixed in Phase 0.2)* Both Supabase and local mode now filter `is_active !== false` and preserve intentionally empty link arrays. |
| `links` order | `LinksManager` | Array index | `cms-links` array index | `links.sort_order` | `FrontendMain` order | **Synced** | Drag-and-drop only (no keyboard/mobile controls). |
| `links[].accent_color` | *(Not in UI)* | — | — | `links.accent_color` | — | **Unused DB Column** | Exists in `supabase_setup.sql`, never read or written by app. |
| `cms_users` | *(Removed in Phase 0.2)* | — | — | `cms_users` (locked down via RLS) | — | **Retired / Locked Down** | Multi-user `UserManager` removed per single-owner model; table preserved in DB with RLS denying client access. |
| Login history | `CmsMain` / `CmsLogin` | `{ role, email, timestamp }[]` | `cms-login-history` | *(None)* | *(Admin only)* | **Local-only / Mocked** | Stored per-browser only (last 5); fabricates `superadmin@example.com` if empty. |

---

## 3. CMS Feature Implementation Status

| Feature | Classification | Notes |
|---|---|---|
| Local Demo Login (`admin`/`admin` + Autofill) | **Local-only / Security Blocker** | Works without Supabase; dangerously active in prod builds. |
| Supabase Email/Password Login | **Supabase-dependent** | Calls `supabase.auth.signInWithPassword`, stores tokens via JS cookies. |
| Dashboard KPIs (`Total Cards`, `Active Cards`) | **Fully implemented** | Live computed from `links.value`. |
| Dashboard "Public Analytics" | **Text claim only (Not implemented)** | Mentioned in welcome banner copy (`CmsMain` L896); zero analytics exist. |
| Recent Login History | **Local-only / Partially Mocked** | Uses browser `localStorage` (`cms-login-history`), not persisted to DB. |
| Profile Info Editor (`name`, `title`, `bio`) | **Fully implemented** | Dual local/Supabase persistence. |
| Avatar Uploader & Cropper | **Partially implemented** | Works via base64 Data URI; ignores Supabase Storage `avatars` bucket. |
| Social Cards Editor (`card1`–`card4`) | **Partially implemented** | URL & raw image upload work; missing preset selector and file validation. |
| Links CRUD & Featured / Active toggles | **Partially implemented** | Works in Supabase; local mode fails to hide inactive links; `className` bug on title input. |
| Link Reordering | **Partially implemented** | Mouse-only HTML5 Drag & Drop; inaccessible on keyboard/touch. |
| Theme Selector & Electric Color Picker | **Partially implemented** | Works in UI; `CmsMain` TS union lacks `'electric'`; `electric_accent_color` SQL column missing. |
| SEO Meta Settings | **Partially implemented** | Persists inside `socials` JSONB; absent from SSR HTML before hydration. |
| Favicon Settings | **Broken / Flawed UX** | Forces `.ico`/PNG favicons through circular 1024×1024 JPEG avatar cropper. |
| User Role Management (`UserManager`) | **Partially implemented / Local-bypass mismatch** | Manages `cms_users` table only (no Auth user creation/invite); bypasses security on backend. |
| Logout | **Partially implemented** | Clears cookies and `admin-session` localStorage; does **not** call `supabase.auth.signOut()`. |

---

## 4. Local vs Remote Behavior Differences & Data Loss Risks

1. **Unpublished Links Visibility *(Resolved Phase 0.2)***: Both local mode and Supabase mode now filter `is_active !== false` via `normalizeLinks` (`lib/dataNormalizer.ts`).
2. **Storage Quota & Validation *(Improved Phase 0.2)***: `writeLocalStorageJson` catches `QuotaExceededError` and displays an error toast instead of reporting false success; `validateExternalUrl` and `validateImageFile` reject unsafe protocols and SVG uploads.
3. **Diffed & Batched Link Saving *(Improved Phase 1.8)***: `saveCmsData` now skips writes entirely on no-op saves (`0` requests), sends minimal changed `profiles` patches, batches deleted links (`.in('id', ...)`), batches inserted links (`.insert(...).select('id')` without refetch), and runs concurrent updates exclusively for dirty/reordered links (`1` DB request for a single-link edit). Individual PostgREST calls are still non-transactional across tables.

---

## 5. Hardcoded Values Candidates for Future CMS Control

- Footer copyright name & tagline (`RAFIESTER • PERSONAL SPACE` in `ProfileFooter`)
- Fixed 4 social card limit (`card1`–`card4` in `SocialsEditor` & `ProfileHeader`)
- Social icon & link preset catalog (`github`, `twitter`, `linkedin`, `email`, `youtube`, `figma`, `globe`)
- Public layout max width (`max-w-4xl`) & default theme override policy
- Sidebar brand label (`Muffyn Space CMS`), user card (`Administrator` / `Super User`), and timezone fallback (`WIB` in `CmsMain`)

---

## 6. Recommended Future Source of Truth (Pending Owner Approval)

- **Profile & Appearance**: Dedicated columns on `profiles` (avoid overloading `socials` JSONB with `meta_title`, `meta_description`, `favicon_url`, `font_family`, `custom_logos`).
- **Social Links**: Normalized `socials` JSONB array `[{ id, platform, label, url, logoId, sort_order }]`.
- **Media Assets & Master Logos**: Supabase Storage (`avatars/`, `icons/`, `logos/`, `favicons/`) storing public URLs, with `muffyn-master-logos` / base64 retained for isolated local mode. Both Social links and Links Manager now consume the unified `lib/logoRegistry.ts` + `useMasterLogos` source of truth (Phase 1.7).
- **Visitor Theme**: `profiles.active_theme` as site default, optionally overridable by visitor `user-theme` when enabled by owner.

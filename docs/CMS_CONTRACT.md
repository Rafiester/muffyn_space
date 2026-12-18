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
| `profile.name` | `ProfileEditor` | `string` | `cms-profile.name` | `profiles.display_name` | `ProfileHeader` `<h1>`, `useHead` fallback | **Synced** | `ProfileFooter` intentionally displays the unified global copyright `© 2026 Rafi Ramadhan` (Phase 2.1). |
| `profile.title` | `ProfileEditor` | `string` | `cms-profile.title` | `profiles.title` | `ProfileHeader` pill / subtitle | **Synced** | Uses global `--accent-subtle`/`--accent-text`/`--accent-border` tokens. |
| `profile.bio` | `ProfileEditor` | `string` | `cms-profile.bio` | `profiles.bio` | `ProfileHeader` `<p>` + SEO fallback | **Synced** | None on persistence. |
| `profile.avatar` | `ProfileEditor` + `ImageCropper` | `string` (Data URI / URL) | `cms-profile.avatar` | `profiles.avatar_url` | `ProfileHeader` `<img>` | **Synced (Phase 2.3)** | Cropped via reusable `AdminImageCropper` (`1:1`, circular preview guide, up to `1024×1024`, preserves PNG/WebP transparency); Storage `avatars/` offload in prod. |
| `profile.socials.card1..4.url` | `SocialsEditor` (dynamic inline list, max 4) | `string` | `cms-profile.socials.card1..4.url` | `profiles.socials` (JSONB) | `ProfileHeader` `<a :href>` | **Synced (Phase 1.6)** | Compact dynamic list with `validateExternalUrl` + empty-URL validation on active rows; deleting all rows persists cleanly without restoring dummy data. |
| `profile.socials.card1..4.icon` | `SocialsEditor` (`CmsSelect` from Master Logo) | `string` (built-in key / custom `MasterLogo.id`) | `cms-profile.socials.card1..4.icon` (+ optional `logoId`) | `profiles.socials` (JSONB) | `ProfileHeader` -> `UiSocialLogoIcon` | **Synced (Phase 1.6)** | References centralized `lib/logoRegistry.ts`; legacy inline Data URIs migrate deterministically into custom Master Logos without duplicating image payloads. |
| `customLogos` | `MasterLogoManager` / `MasterLogoDialog` | `MasterLogo[]` (`id`, `name`, `source`, `image?`, `iconKey?`) | `muffyn-master-logos` (custom entries only) | `profiles.socials.custom_logos` (JSONB array) | `ProfileHeader`, `LinkCard` (`customLogos` prop) | **Synced (Phase 1.7)** | Shared source of truth across Social links and Links Manager (`Used by` count & reference-safe deletion block). Built-in 8 icons protected in `lib/logoRegistry.ts`. |
| `profile.active_theme` | `SettingsEditor` | `ThemeId` | `cms-profile.active_theme` | `profiles.active_theme` | `FrontendMain` (`data-theme`, `data-published-theme`) | **Synced (Phase 2.1)** | Published theme is authoritative (`user-theme` overrides are scoped by `user-theme-base` and invalidated automatically when the owner publishes a new theme or saves in CMS). |
| `profile.accentColor` *(legacy alias: `electricAccentColor`)* | `SettingsEditor` (`Typography & accent`) | `string \| undefined` | `cms-profile.accentColor` (+ safe read-only login cache `muffyn-accent-color`) | `profiles.electric_accent_color` *(physical legacy column reused without migration)* | `CmsMain`, `CmsLogin`, `FrontendMain`, `ProfileHeader`, `LinkCard`, `ThemeToggle`, `ElectricBorder` | **Synced (Phase 1.9 Revised)** | Canonical global accent (default `#63B7B7`); normalized via `lib/accentColor.ts`, rendered in SSR HTML, preserves valid saved legacy values (including `#6366F1`). |
| `profile.fontFamily` | `SettingsEditor` (`Appearance` tab) | `PublicFontId` (`'default'` \| 5 fonts) | `cms-profile.fontFamily` | `profiles.socials.font_family` (JSONB) | `FrontendMain` (`data-custom-font` + `--public-font-family`) | **Synced (Phase 1.5)** | Validated via `normalizePublicFont()` (`lib/publicFonts.ts`); safely falls back to `'default'` on missing/invalid values; zero unmigrated DB column dependency. |
| `profile.liquidGlass` | `GlassEditor` (`Settings -> Appearance` when Liquid Glass is active) | `LiquidGlassSettings` (`backgroundImage`, `backgroundPosition`, `backgroundBlur`, `backgroundBrightness`, `glassBlur`, `glassTransparency`, `textColor`, `samples`) | `cms-profile.liquidGlass` + IndexedDB `muffyn-media/wallpapers` (`wallpaper:<uuid>` Blob) | `profiles.socials.liquid_glass` (JSONB) + Supabase Storage `wallpapers/<uuid>.<ext>` | `FrontendMain` (`useWallpaper` + `glassStyle`) & `GlassEditor` preview | **Synced (Phase 2.1)** | Persisted in existing `socials` JSONB without DB migration; validates & clamps all fields via `normalizeGlass()`; cleans up superseded local IndexedDB keys and best-effort removes replaced/orphaned remote Storage wallpapers. *(Live remote Storage upload unverified without prod credentials.)* |
| `profile.cleanLightLayout` | `SettingsEditor` (`Appearance` -> `Layout Style`, visible when `active_theme === 'clean-light'`) | `'bento' \| 'list'` | `cms-profile.cleanLightLayout` | `profiles.socials.clean_light_layout` (JSONB) | `FrontendMain` (`data-layout` on `.profile-links`) & `ThemePreview` | **Synced (Phase 2.1)** | Owner-configured only (visitor toggle removed); defaults to `'bento'` on missing/invalid values; zero DB migration required. |
| `profile.meta_title` | `SettingsEditor` | `string \| undefined` | `cms-profile.meta_title` | `profiles.socials.meta_title` (JSONB) | `FrontendMain` `useHead` `<title>` | **Synced & SSR-Rendered (Phase 1.8)** | Stored inside `socials` JSONB in DB vs top-level locally; now rendered in initial SSR `<title>`. |
| `profile.meta_description` | `SettingsEditor` | `string \| undefined` | `cms-profile.meta_description` | `profiles.socials.meta_description` (JSONB) | `FrontendMain` `useSeoMeta` `<meta name="description">` | **Synced & SSR-Rendered (Phase 1.8 / 2.2)** | Rendered via SSR `useSeoMeta`; CMS includes non-blocking 120–160 char advisory guidance. |
| `profile.socialTitle`, `profile.socialDescription`, `profile.socialImageUrl`, `profile.socialImageAlt`, `profile.socialImageWidth`, `profile.socialImageHeight`, `profile.twitterUsername` | `SettingsEditor` (`Social sharing`) | `string` / `number \| undefined` | `cms-profile.social*` / `twitterUsername` | `profiles.socials.social_title`, `social_description`, `social_image_url`, `social_image_alt`, `social_image_width`, `social_image_height`, `twitter_username` (JSONB) | `FrontendMain` `useSeoMeta` (`og:*`, `twitter:*`) & JSON-LD | **Refined (Phase 2.3)** | Social image cropped to `1200:630` (`<= 1200×630` without upscaling, recording exact width/height); optional `twitterUsername` emits `twitter:site` when valid or omits tag when empty; `data:`/`blob:` blocked from social meta tags. |
| `profile.faviconUrl` | `SettingsEditor` | `string \| undefined` | `cms-profile.faviconUrl` | `profiles.socials.favicon_url` (JSONB) | `FrontendMain` `useHead` `<link rel="icon">` | **Synced (Phase 1.0–1.8)** | Supports PNG/JPG/WebP/ICO without circular avatar cropping; offloaded to Supabase Storage (`favicons/`) when bucket is configured. |
| `links[].id` | `LinksManager` (`new-<ts>` or UUID) | `string` | `cms-links[].id` | `links.id` (UUID) | `LinkCard` `:key` | **Synced** | Temp `new-*` IDs mapped directly via batched `.insert(...).select(...)` without extra refetch. |
| `links[].title` | `LinkEditorItem` | `string` | `cms-links[].title` | `links.title` | `LinkCard` `<h3>` / `<h2>` | **Synced** | Uses standard Vue `class=` attribute (`className` bug resolved Phase 0.1). |
| `links[].description` | `LinkEditorItem` | `string` | `cms-links[].description` | `links.description` | `LinkCard` `<p>` | **Synced** | Preserved across local & Supabase persistence. |
| `links[].url` | `LinkEditorItem` (`Destination URL` or `Upload PDF` switch) | `string` | `cms-links[].url` | `links.url` | `LinkCard` `<a :href>`, `/file/[filename]` | **Extended (Phase 2.4)** | External URLs validated via `validateExternalUrl`; PDF links store `/file/cv-rafi-DDMMYYYY.pdf` with metadata in `socials.link_documents` (`profiles.socials`) and files under Storage `documents/` (or IndexedDB `muffyn-documents` locally). |
| `links[].icon` | `LinkEditorItem` (`CmsSelect` from Master Logo) | `string` (`'none'`, built-in key, or `MasterLogo.id`) | `cms-links[].icon` | `links.icon_name` | `LinkCard` -> `UiSocialLogoIcon` (omitted if `'none'`) | **Synced (Phase 1.7)** | Consumes centralized `lib/logoRegistry.ts` (`No icon` uses `'none'`, built-in 8 presets, or custom Master Logo ID); legacy inline base64 images deduplicate into shared custom Master Logos. |
| `links[].featured` | `LinkEditorItem` | `boolean` | `cms-links[].featured` | `links.featured` | `LinkCard` bar + badge | **Synced** | Featured star & indicator toggleable per card. |
| `links[].is_active` | `LinkEditorItem` | `boolean` | `cms-links[].is_active` | `links.is_active` | `FrontendMain` query | **Synced** | Both Supabase and local mode filter `is_active !== false` and preserve intentionally empty link arrays. |
| `links` order | `LinksManager` | Array index | `cms-links` array index | `links.sort_order` | `FrontendMain` order | **Synced (Phase 1.3)** | Drag-and-drop plus accessible Move Up / Move Down controls. |
| `links[].accent_color` | *(Not in UI)* | — | — | `links.accent_color` | — | **Unused DB Column** | Exists in `supabase_setup.sql`, never read or written by app. |
| `cms_users` | *(Removed in Phase 0.2)* | — | — | `cms_users` (locked down via RLS) | — | **Retired / Locked Down** | Multi-user `UserManager` removed per single-owner model; table preserved in DB with RLS denying client access. |
| Login history | `CmsMain` / `CmsLogin` | `{ role, email, timestamp }[]` | `cms-login-history` | *(None)* | *(Admin only)* | **Local-only / Mocked** | Stored per-browser only (last 5); fabricates `superadmin@example.com` if empty. |

---

## 3. CMS Feature Implementation Status

| Feature | Classification | Notes |
|---|---|---|
| Local Demo Login (`admin`/`admin` + Autofill) | **Dev-only (Isolated)** | Strictly gated behind `import.meta.dev && mode.isLocalMode`; excluded from production builds (`NODE_ENV=production`). |
| Supabase Email/Password Login | **Active (Single-Owner)** | Calls `supabase.auth.signInWithPassword` and enforces `NUXT_PUBLIC_OWNER_USER_ID` + PostgreSQL RLS. |
| Dashboard KPIs (`Total links`, `Active links`, `Featured links`, `Inactive links`) | **Fully implemented** | Live computed from `links.value`. |
| Recent Login History | **Local-only** | Uses browser `localStorage` (`cms-login-history`), capped at 5 entries without mock data. |
| Profile Header Editor (`Profile Information` + `Social Links`) | **Consolidated (Phase 2.1)** | Unified `Profile Header` view with `Profile image` / `Profile details` / `Social links` matching `cms-surface-card` containers and shared Save/Discard. |
| Avatar Uploader & Cropper | **Unified (Phase 2.3)** | Reusable `AdminImageCropper` (`1:1`, circular guide, up to `1024×1024`, transparency preserved); uploaded to Supabase Storage `avatars/` when bucket is configured. |
| Social Links Editor (`card1`–`card4`) | **Consolidated (Phase 2.1)** | Dynamic 0–4 inline rows inside `cms-surface-card`, Master Logo `CmsSelect`, `validateExternalUrl`, and focusable error states. |
| Links CRUD & Featured / Active toggles | **Refined (Phase 1.3 / 1.7)** | Compact single-open accordion, diffed/batched persistence, and local inactive-link filtering. |
| Link Reordering | **Refined (Phase 1.3)** | Drag-and-drop plus accessible Move Up / Move Down controls. |
| Appearance & Theme Customization | **Phase 2.1 Complete** | 6 theme previews, Clean Light `Layout Style`, lazy `<LazyAdminGlassEditor>`, public `Font family`, Global Accent (`#63B7B7` default), and live Search Snippet Preview (`#1A0DAB`/`#8AB4F8` title). |
| SEO Meta Settings & Snippet Preview | **Synced (Phase 1.8 / 2.1 / 2.2)** | SSR-rendered `<title>`, `<meta name="description">`, `<link rel="canonical">`, `theme-color`, `ProfilePage`/`Person` JSON-LD, plus advisory 120–160 char counter & real-time Google-inspired preview. |
| Social Sharing Settings & Preview | **Refined (Phase 2.2 / 2.3)** | `Settings -> General -> Social sharing` with `Social title`, `Social description`, optional `Twitter / X username` (`twitter:site`), `1200:630` cropped `Social preview image` (exact `width`/`height`/`type` metadata, Storage `og/` offload), live preview card, and `/og-default.png` (`1200×630`) fallback. |
| Favicon, Apple Touch Icon & Web Manifest | **Synced (Phase 1.0 / 1.8 / 2.2)** | Direct PNG/JPG/WebP/ICO upload (`favicons/` Storage offload); defaults to bundled `/favicon.ico`, `/favicon.svg`, `/favicon-32x32.png`, `/favicon-16x16.png`, `/apple-touch-icon.png` (`180×180`), and `/site.webmanifest` instead of falling back to profile avatar. |
| User Role Management (`UserManager`) | **Removed (Phase 0.2)** | Retired per confirmed single-owner architecture. |
| Logout | **Fully implemented** | Clears `cmsCache`, calls `supabase.auth.signOut()`, clears dev session keys while preserving content/theme, and redirects to `/th3w3b4dm1n/login`. |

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

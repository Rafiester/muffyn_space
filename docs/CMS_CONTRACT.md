# CMS-to-Public Data Contract (`CMS_CONTRACT.md`)

> Traces every field from CMS editor input through application state, persistence (`localStorage` vs Supabase), and public rendering.

---

## 1. End-to-End Data Flow

```text
[CMS Editor Input] (ProfileEditor / SocialsEditor / LinksManager / SettingsEditor)
   │  emit('change' | 'linkChange' | 'reorderAll')
   ▼
[CmsMain State] (profile.value, links.value)
   │  saveAllChanges()
   ├──────────────────────────┬───────────────────────────────┐
   ▼ (Offline / Local Bypass) ▼ (Supabase Configured & Active)│
[localStorage]             [Supabase PostgREST]               │
  - cms-profile              - profiles (update by id)        │
  - cms-links                - links (delete + loop ins/upd)  │
   │                          │                               │
   │ storage event            │ Realtime channel              │
   └──────────┬───────────────┴───────────────┬───────────────┘
              ▼                               ▼
     [FrontendMain loadData()] (onMounted client-side)
              │
              ▼
     [ProfileHeader / LinkCard / ProfileFooter / ThemeToggle / useHead]
```

---

## 2. Complete Field Mapping Table

| Field | CMS Component | TS Type | LocalStorage (`cms-profile` / `cms-links`) | Supabase Column | Public Component | Status | Issues |
|---|---|---|---|---|---|---|---|
| `profile.name` | `ProfileEditor` | `string` | `cms-profile.name` | `profiles.display_name` | `ProfileHeader` `<h1>`, `useHead` fallback | **Synced** | `ProfileFooter` ignores `name` prop and hardcodes `RAFIESTER`. |
| `profile.title` | `ProfileEditor` | `string` | `cms-profile.title` | `profiles.title` | `ProfileHeader` pill | **Synced** | Missing from `docs/schema.sql`; pill uses undefined `--accent-bg`/`--accent-text`. |
| `profile.bio` | `ProfileEditor` | `string` | `cms-profile.bio` | `profiles.bio` | `ProfileHeader` `<p>` + SEO fallback | **Synced** | None on persistence. |
| `profile.avatar` | `ProfileEditor` + `AvatarUploader` | `string` (Data URI / URL) | `cms-profile.avatar` | `profiles.avatar_url` | `ProfileHeader` `<img>` + favicon fallback | **Synced** | Base64 1024×1024 JPEG stored directly in DB text column; `avatars` bucket unused. |
| `profile.socials.card1..4.url` | `SocialsEditor` | `string` | `cms-profile.socials.card1..4.url` | `profiles.socials` (JSONB) | `ProfileHeader` `<a :href>` | **Synced** | Missing from `docs/schema.sql`; no URL scheme validation. |
| `profile.socials.card1..4.icon` | `SocialsEditor` | `string` (preset name / base64) | `cms-profile.socials.card1..4.icon` | `profiles.socials` (JSONB) | `ProfileHeader` `<img>` or SVG | **Partial** | No preset icon picker in CMS; no file size/type validation on upload. |
| `profile.active_theme` | `SettingsEditor` | `Theme` | `cms-profile.active_theme` | `profiles.active_theme` | `FrontendMain` (`data-theme`) | **Conflict** | `CmsMain` & `ProfileEditor` TS union omits `'electric'`; `user-theme` overrides it; `supabase_setup.sql` defaults `'minimalist'`. |
| `profile.electricAccentColor` | `SettingsEditor` | `string \| undefined` | `cms-profile.electricAccentColor` | `profiles.electric_accent_color` | `ProfileHeader`, `LinkCard`, `ThemeToggle` | **Schema Discrepancy** | **Column missing from BOTH SQL files**; defaults split (`#6366f1` vs `#10b981`). |
| `profile.meta_title` | `SettingsEditor` | `string \| undefined` | `cms-profile.meta_title` | `profiles.socials.meta_title` (JSONB) | `FrontendMain` `useHead` `<title>` | **Overloaded / SSR Broken** | Stored inside `socials` JSONB in DB vs top-level locally; ignored on SSR (`<title>Personal Space</title>`). |
| `profile.meta_description` | `SettingsEditor` | `string \| undefined` | `cms-profile.meta_description` | `profiles.socials.meta_description` (JSONB) | `FrontendMain` `useHead` `<meta>` | **Overloaded / SSR Broken** | Stored inside `socials` JSONB in DB vs top-level locally; absent on SSR. |
| `profile.faviconUrl` | `SettingsEditor` + `AvatarUploader` | `string \| undefined` | `cms-profile.faviconUrl` | `profiles.socials.favicon_url` (JSONB) | `FrontendMain` `useHead` `<link rel="icon">` | **Overloaded / Broken Crop** | Stored inside `socials` JSONB; passed through 1024×1024 circular JPEG cropper! Fallback `/favicon.ico` 404s. |
| `links[].id` | `LinksManager` (`new-<ts>` or UUID) | `string` | `cms-links[].id` | `links.id` (UUID) | `LinkCard` `:key` | **Synced** | Temp `new-*` IDs replaced on Supabase insert + refetch. |
| `links[].title` | `LinkEditorItem` | `string` | `cms-links[].title` | `links.title` | `LinkCard` `<h3>` | **UI Bug** | `LinkEditorItem` L69 uses `className=` instead of `class=`. |
| `links[].description` | `LinkEditorItem` | `string` | `cms-links[].description` | `links.description` | `LinkCard` `<p>` | **Synced** | Missing from `docs/schema.sql`. |
| `links[].url` | `LinkEditorItem` | `string` | `cms-links[].url` | `links.url` | `LinkCard` `<a :href>` | **Synced** | No URL protocol validation. |
| `links[].icon` | `LinkEditorItem` | `string` | `cms-links[].icon` | `links.icon_name` | `LinkCard` `<img>` or preset SVG | **Partial** | Only supports image upload (100KB); no preset icon picker (`globe`, `youtube`, `figma`, `github`, `newsletter`). |
| `links[].featured` | `LinkEditorItem` | `boolean` | `cms-links[].featured` | `links.featured` | `LinkCard` bar + badge | **Synced** | Missing from `docs/schema.sql`. |
| `links[].is_active` | `LinkEditorItem` | `boolean` | `cms-links[].is_active` | `links.is_active` | `FrontendMain` query | **Local Mode Bug** | Supabase filters `.eq('is_active', true)`, but local mode in `FrontendMain` L175 renders **all** links including unpublished ones! |
| `links` order | `LinksManager` | Array index | `cms-links` array index | `links.sort_order` | `FrontendMain` order | **Synced** | Drag-and-drop only (no keyboard/mobile controls). |
| `links[].accent_color` | *(Not in UI)* | — | — | `links.accent_color` | — | **Unused DB Column** | Exists in `supabase_setup.sql`, never read or written by app. |
| `cms_users` | `UserManager` | `{ id, email, role }` | `cms-users` | `cms_users` (`id`, `email`, `role`) | *(Admin only)* | **Partial / Broken Auth** | Adding user does **not** create Supabase Auth credentials; local bypass with configured Supabase queries DB unauthenticated. |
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

1. **Unpublished Links Visibility**: `FrontendMain` filters `.eq('is_active', true)` in Supabase mode but renders all items in `cms-links` in local mode.
2. **Dead Storage Key Listener**: `FrontendMain` L287 listens for `'cms-settings'`, which `CmsMain` never writes (writes `'cms-profile'` and `'cms-links'`).
3. **Non-Atomic Link Saving (`CmsMain` L655–700)**: `saveAllChanges` updates `profiles`, deletes removed links, then loops sequential `insert`/`update` calls per link. A mid-loop failure leaves partially mutated DB state.
4. **Local-Bypass with Supabase Env Present**: `UserManager` checks `!hasSupabaseConfig || !supabase` (ignoring `isLocalBypass`), causing errors if local-bypass login is used when Supabase env vars are set.

---

## 5. Hardcoded Values Candidates for Future CMS Control

- Footer copyright name & tagline (`RAFIESTER • PERSONAL SPACE` in `ProfileFooter`)
- Fixed 4 social card limit (`card1`–`card4` in `SocialsEditor` & `ProfileHeader`)
- Social icon & link preset catalog (`github`, `twitter`, `linkedin`, `email`, `youtube`, `figma`, `globe`)
- Public layout max width (`max-w-4xl`) & default theme override policy
- Sidebar brand label (`Muffyn Space CMS`), user card (`Administrator` / `Super User`), and timezone fallback (`WIB` in `CmsMain`)

---

## 6. Recommended Future Source of Truth (Pending Owner Approval)

- **Profile & Appearance**: Dedicated columns on `profiles` (avoid overloading `socials` JSONB with `meta_title`, `meta_description`, `favicon_url`).
- **Social Links**: Normalized `socials` JSONB array `[{ id, platform, label, url, icon, sort_order }]`.
- **Media Assets**: Supabase Storage (`avatars/`, `icons/`, `favicons/`) storing public URLs, with base64 retained only for offline demo mode.
- **Visitor Theme**: `profiles.active_theme` as site default, optionally overridable by visitor `user-theme` when enabled by owner.

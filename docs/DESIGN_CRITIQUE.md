# Design & UX Critique (`DESIGN_CRITIQUE.md`)

> Separate evaluation of the **Public Website (`/`)** and **CMS (`/th3w3b4dm1n`, `/th3w3b4dm1n/login`)** based on complete source and static output inspection. *(Visual behavior at runtime in Chrome remains unverified due to Chrome DevTools connection block in Phase 0.)*

---

## Part A — Public Website UI/UX Critique

### 1. What Feels Intentional

- **Multi-theme personality (`assets/css/globals.css`)**: Each theme targets a recognizable aesthetic (`clean-light` minimalist, `pitch-dark` OLED contrast, `retro` neobrutalist yellow/offset shadows, `fluent` translucent indigo/pink glow, `solarized` developer palette, `electric` animated border).
- **Clean card anatomy (`ProfileHeader`, `LinkCard`)**: Centered profile card above a vertical stack of icon + title + description + directional arrow cards keeps scan flow clear.
- **Featured link differentiation (`LinkCard`)**: Combines a left accent bar, subtle ring, and `"Featured"` pill.

### 2. What Feels Inconsistent, Unfinished, or Generic

| Area | Component / File | Observed Issue | Priority |
|---|---|---|---|
| **Missing CSS Variables** | `ProfileHeader/index.vue` (L48, L78) | Avatar glow (`var(--accent-gradient)`) and professional title pill (`var(--accent-bg)`, `var(--accent-text)`) reference CSS custom properties that do **not** exist in `globals.css`. The title badge loses its pill styling and inherits raw body color. | **P1** |
| **OS Dark Mode Leakage** | `ProfileHeader` (L57, L107), `ThemeToggle` (L133, L142, L177) | Tailwind `dark:*` classes rely on OS `prefers-color-scheme` rather than `[data-theme]`. On a light-OS machine viewing `pitch-dark`, `fluent`, `solarized`, or `electric`, social icon buttons stay light grey (`bg-slate-100 text-slate-700`). | **P1** |
| **Font Override Conflict** | `ProfileHeader`, `LinkCard`, `ProfileFooter`, `ThemeToggle` | Hardcoded `font-sans` overrides `body { font-family: var(--font-family-body) }`, preventing `Outfit` (`fluent`, `electric`) and `Inter` from applying on cards and headers. | **P2** |
| **Loading / Empty / Error States** | `FrontendMain/index.vue` (L343–365) | Loading state flashes light `#f8fafc` even in dark themes; `error` ref is never displayed in UI; empty `links` renders a blank gap with no empty state message. | **P1** |
| **Hardcoded Footer Brand** | `ProfileFooter/index.vue` (L18) | Ignores `name` prop and hardcodes `RAFIESTER • PERSONAL SPACE`. | **P2** |
| **Generic Max Width & Density** | `FrontendMain/index.vue` (L353) | `max-w-4xl` (`896px`) is unusually wide for a single-column link-in-bio stack on `1440px`/`1920px` desktops, stretching card widths far past comfortable eye-tracking (~`540px`–`680px`), while `truncate` clips titles and descriptions to 1 line on `320px` mobile. | **P2** |
| **Electric Bleed & Performance** | `FrontendMain` (`index.css`), `ProfileHeader`, `LinkCard`, `ElectricBorder` | `electric` cards rely on fragile `-104px` negative margins to cancel `60px` canvas padding; `60px` outward canvas blur can clip or risk overflow on `320px` screens; multiple simultaneous 60fps 10-octave noise loops run without `prefers-reduced-motion`. | **P2** |
| **Unused Hover CSS Vars** | `LinkCard/index.vue` (L28–29) | Sets `--hover-glow` and `--hover-border` inline styles that no CSS rule consumes. | **P3** |

### 3. Public UI/UX Recommendations (Prioritized)

1. **[P1]** Define `--accent-bg`, `--accent-text`, and `--accent-gradient` (or explicit theme classes) across all 6 themes and replace `dark:*` utilities with explicit theme-driven tokens.
2. **[P1]** Add SSR hydration via `useAsyncData`, theme-aware loading skeleton/neutral background, and explicit empty/error states in `FrontendMain`.
3. **[P2]** Remove overriding `font-sans` classes so theme fonts (`Outfit`, `Space Mono`, etc.) actually apply; wrap/clamp long link titles & descriptions cleanly on `320px` mobile instead of harsh single-line `truncate`.
4. **[P2]** Evaluate narrower link-stack container width (`max-w-xl` / `max-w-2xl`) and dynamic footer text during owner-directed public redesign.

---

## Part B — CMS UI/UX Critique

### 1. What Feels Intentional

- **Cohesive dark-matte surface (`#1e1d23` + `#af413c`)**: Consistent palette across `CmsLogin`, `Sidebar`, cards, sliders (`AvatarUploader.css`), and modals.
- **Responsive sidebar shell (`Sidebar`, `CmsMain`)**: Clean desktop fixed rail (`260px`) collapsing to a mobile drawer (`< lg`) with backdrop overlay.
- **Interactive avatar cropper (`AvatarUploader`)**: Self-contained canvas zoom + X/Y pan cropper with circular preview.

### 2. Usability, Consistency & Broken Interactions

| Area | Component / File | Observed Issue | Priority |
|---|---|---|---|
| **Broken Link Title Input** | `LinkEditorItem/index.vue` (L69) | Uses React `className="..."` instead of Vue `class="..."`, breaking styling on the link title `<input>`. | **P1** |
| **Broken Social & Link Icon Editing** | `SocialsEditor/index.vue`, `LinkEditorItem/index.vue` | `ProfileHeader` & `LinkCard` support preset SVG icons (`github`, `twitter`, `linkedin`, `email`, `youtube`, `figma`, `globe`), yet neither editor lets users pick preset icons! `SocialsEditor` displays truncated `"GIT"` text and only allows uploading raw files with **no** size/type validation. | **P1** |
| **Inappropriate Favicon Cropper** | `SettingsEditor/index.vue` (L336) | Passes `.ico`/favicon uploads into `AdminAvatarUploader`, which forces a **circular 1024×1024 JPEG crop** (destroying transparency and `.ico` structure). | **P1** |
| **Unsaved Changes & Dual Save UX** | `CmsMain/index.vue`, `LinksManager/index.vue` | No dirty-state warning when switching tabs or leaving page; `LinksManager` shows a separate `"Save Order"` button alongside bottom `"Save Changes"`, both triggering full `saveAllChanges()`. | **P1** |
| **Inaccessible Reordering** | `LinksManager/index.vue` | Relies purely on HTML5 drag-and-drop (`draggable`), which fails on many mobile touch browsers and is unusable via keyboard. | **P2** |
| **Misleading Dashboard Copy & Profile** | `CmsMain/index.vue` (L896), `Sidebar/index.vue` (L212) | Welcome banner promises *"check public analytics"* (no analytics exist); Sidebar bottom card hardcodes `"Administrator"` / `"Super User"` instead of actual signed-in user email/role; mobile header hardcodes `"A"` avatar badge. | **P2** |
| **Native `alert()` & Low Contrast** | `ProfileEditor`, `SettingsEditor`, `LinkEditorItem` | File validation uses blocking browser `alert()` instead of CMS toast system; helper labels (`text-white/20`, `text-white/25`, `text-[9px]`) fall below WCAG contrast and legibility thresholds. | **P2** |
| **Login Demo Exposure** | `CmsLogin/index.vue` (L265–279) | Exposes `"Autofill Demo Admin"` and plaintext fallback credentials directly on the login card. | **P0** |
| **Duplicate Modal Implementations** | `CmsMain`, `ProfileEditor`, `SettingsEditor` | Three copy-pasted delete modals inline instead of one reusable `<Teleport>` dialog component with keyboard `Escape` support. | **P2** |

### 3. CMS UI/UX Recommendations (Prioritized)

1. **[P1]** Fix `LinkEditorItem` `className` -> `class`, add preset icon selectors to `SocialsEditor` and `LinkEditorItem`, and decouple favicon upload from the 1024×1024 JPEG avatar cropper.
2. **[P1]** Track dirty state (`hasUnsavedChanges`), unify `"Save Changes"` placement, and replace native `alert()` calls with the CMS toast banner.
3. **[P2]** Add accessible up/down reorder buttons alongside drag-and-drop, bind Sidebar profile card to `currentUserEmail`/`currentUserRole`, and raise label contrast (`text-white/50`–`60` minimum).

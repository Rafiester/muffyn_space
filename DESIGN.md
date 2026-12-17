# Baseline Design System (`DESIGN.md`)

> **Status**: **Baseline Under Review** — Documents the existing visual system captured during Phase 0. This is **not** an approved final visual identity. Do not apply changes until the owner authorizes a design phase.

---

## 1. Two Distinct Visual Surfaces

The repository currently splits into two unrelated visual systems:

1. **Public Link-in-Bio (`/`)**: Multi-theme CSS variable + conditional Tailwind utility system (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`).
2. **CMS & Login (`/th3w3b4dm1n`, `/th3w3b4dm1n/login`)**: Fixed dark-matte interface with crimson/terracotta accents (`#1e1d23`, `#af413c`, `#e8736e`), independent of public theme tokens.

---

## 2. Existing Color Systems

### Public Themes (`assets/css/globals.css`)

| Theme ID | `--bg-app` | `--bg-card` | `--text-title` | `--text-body` | Border & Accent |
|---|---|---|---|---|---|
| `clean-light` (`:root`) | `#ffffff` | `#ffffff` | `#000000` | `#4b5563` | `1px solid #e5e7eb`, hover `#000000` |
| `pitch-dark` | `#000000` | `#0a0a0a` | `#ffffff` | `#9ca3af` | `1px solid #222222`, hover `#ffffff` |
| `retro` | `#fde047` (+ `.retro-grid` dots) | `#ffffff` (featured: `bg-cyan-200`) | `#000000` | `#000000` | `3px solid #000000`, hover `bg-yellow-50`, social hover `#ec4899` |
| `fluent` | `#0d061f` + radial indigo/pink glow | `rgba(255,255,255,0.05)` (`blur(16px)`) | `#ffffff` | `rgba(255,255,255,0.75)` | `1px solid rgba(255,255,255,0.12)` |
| `solarized` | `#002b36` | `#073642` | `#93a1a1` | `#839496` | `1px solid #586e75`, hover `#2aa198` |
| `electric` | `#030712` | `#090d16` / `bg-zinc-900/90` | `#ffffff` | `#9ca3af` | Dynamic `electricAccentColor` (default `#6366f1` / `#10b981` fallback) |

- **Loading Screen (`FrontendMain/index.vue`)**: Hardcoded light surface `#f8fafc` with `#4f46e5` (`indigo-600`) spinner regardless of saved/active theme.
- **Featured Accents (`LinkCard/index.vue`)**: Hardcoded `indigo-600` bar + `indigo-500/10` pill for non-retro/non-electric themes; `#000000` in `retro`; `electricAccentColor` (or `#10b981`) in `electric`.

### CMS & Login Palette (`CmsMain`, `CmsLogin`, `admin/*`)

| Token Role | Observed Values |
|---|---|
| Page / Sidebar Surface | `#1e1d23`, `#151419`, `#16151a`, `#1a1a24` |
| Login Card / Inputs | `#0f111a/85`, `#0a0b10` |
| Glass Card Surfaces | `bg-white/[0.01]` to `bg-white/[0.06]`, borders `border-white/[0.04]` to `border-white/[0.08]` |
| Primary Brand Accent | `#af413c` (hover `#c94a44`), light text `#e8736e`, gradient `#c94a44` -> `#8b2e2a` |
| Semantic Accents | Success `emerald-400`/`500`/`600`, Warning `amber-400`/`500`, Danger `rose-400`/`500`/`600`, Info `indigo-400`/`500` |
| Muted Text Opacities | `text-white/90`, `/80`, `/70`, `/60`, `/50`, `/45`, `/40`, `/30`, `/25`, `/20` |

---

## 3. Typography

- **Google Fonts Import (`assets/css/globals.css` line 1)**:
  `@import url('https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700&family=Space+Mono:wght@400;700&family=Syne:wght@700;800&display=swap');`
- **Configured Font Stacks**:
  - `clean-light`, `pitch-dark`: `--font-family-title` & `--font-family-body` set to `'Inter', sans-serif` (note: `Inter` is **not** imported, falling back to system sans).
  - `retro`, `solarized`: `'Space Mono', monospace`.
  - `fluent`, `electric`: `'Outfit', sans-serif`.
  - `Syne`: Imported in CSS but **unused** across all components.
- **Type Scale Observed**:
  - Profile display name (`h1`): `text-2xl md:text-3xl` (`24px` / `30px`)
  - CMS view heading (`h2`): `text-2xl font-black` (`24px`)
  - Link card title (`h3`): `text-base font-bold` (`16px`), `truncate`
  - Body / inputs / nav: `text-sm` (`14px`)
  - Descriptions / helper / buttons: `text-xs` (`12px`)
  - Micro-labels / badges / footer: `text-[11px]`, `text-[10px]`, `text-[9px]` uppercase with wide tracking (`tracking-wider`, `tracking-widest`, `tracking-[0.12em]`, `tracking-[0.15em]`)

---

## 4. Layout & Spacing

- **Public Container (`FrontendMain`)**: `min-h-screen`, `pb-12 pt-6`, inner `<main class="w-full max-w-4xl px-4 md:px-8 flex-1 flex flex-col items-center">`. Link list uses `gap-4 mt-4 mb-12` (or `gap-0 electric-list` with `-104px` vertical margin collapse in `assets/css/pages/index.css` to offset `60px` canvas bleed padding).
- **Profile Card (`ProfileHeader`)**: `p-6 md:p-8`, `w-28 h-28` (`112px`) avatar, `max-w-sm` bio, `w-10 h-10` (`40px`) social icon buttons with `gap-4`.
- **Link Card (`LinkCard`)**: `px-6 py-4 md:px-8 md:py-5`, `p-3` icon container (`20px` SVG/img inside), `gap-4`.
- **Theme Switcher (`ThemeToggle`)**: Fixed `bottom-6 right-6 z-[9999]`, `w-12 h-12` (`48px`) FAB trigger, `min-w-[170px]` floating menu.
- **CMS Frame (`CmsMain` & `Sidebar`)**: Fixed `w-[260px]` left sidebar on `lg+` (`lg:pl-[260px]`), `h-[60px]` sticky mobile header `< lg`, content `px-6 py-10`, cards `p-6 rounded-2xl` / `rounded-3xl`, modals `max-w-sm` or `max-w-md`.

---

## 5. Component Styles, Borders & Shadows

- **Public `.theme-card`**: Controlled by `--border-card`, `--shadow-card`, `--border-radius-card` (`12px` light, `8px` pitch-dark, `0px` retro, `16px` fluent/electric, `6px` solarized), and `--backdrop-filter-card` (`blur(16px)` on fluent).
- **Retro Brutalism**: `border-[3px] border-black`, hard offset shadows (`2px`, `3px`, `4px`, `5px`, `6px`, `9px` solid `#000000`), zero border radius (`rounded-none`).
- **CMS Cards**: Translucent glassmorphic dark cards (`bg-white/[0.02]` or `bg-[#1e1d23]/80`, `border-white/[0.04]`, `backdrop-blur-sm` / `backdrop-blur-md`).

---

## 6. Motion & Animation Patterns

- **CSS Transitions**: `0.3s`–`0.4s cubic-bezier(0.16, 1, 0.3, 1)` on `body` theme switch and `.theme-card` hover (`translateY(-2px)`, `translate(-3px,-3px)` on retro, `scale(1.02) translateY(-2px)` on fluent); `hover:scale-[1.01]` on `LinkCard`; `duration-300` icon `scale-110` and arrow `translate-x-1`.
- **Canvas Animation (`ElectricBorder`)**: Continuous `requestAnimationFrame` loop rendering 10-octave 2D noise displaced rounded rectangle stroke + blurred CSS border glow layers (`blur(1px)`, `blur(4px)`, `blur(32px)`).
- **Vue `<Transition>`**: Used in `ThemeToggle` dropdown, `ProfileEditor` avatar lightbox, and `SettingsEditor` color picker. Note: `animate-fadeIn` is referenced in `Sidebar`, `CmsMain`, `ProfileEditor`, `UserManager`, `DeleteModal`, and `animate-pulse` / `animate-bounce` / `animate-spin` come from Tailwind defaults (`animate-fadeIn` has **no** `@keyframes fadeIn` defined in Tailwind config or CSS).

---

## 7. Responsive Behavior

- **Public**: Single centered column (`max-w-4xl`, up to `896px` wide), `px-4 md:px-8`. `ProfileHeader` and `LinkCard` adapt padding (`p-6 md:p-8`, `px-6 py-4 md:px-8 md:py-5`) and heading size (`text-2xl md:text-3xl`).
- **CMS**: `lg` (`1024px`) breakpoint switches between fixed left sidebar and slide-out mobile drawer + `60px` top bar; `md` (`768px`) switches grids (`grid-cols-1 md:grid-cols-2`); `sm` (`640px`) stacks/un-stacks action buttons in `LinksManager`, `LinkEditorItem`, `ProfileEditor`, and `SettingsEditor`.

---

## 8. Known Visual & Styling Inconsistencies (Observed in Code)

1. **Undefined CSS Variables**: `ProfileHeader` references `--accent-gradient`, `--accent-bg`, and `--accent-text`, none of which are defined in `globals.css`.
2. **Unused CSS Variables**: `LinkCard` writes `--hover-glow` and `--hover-border`, which are never read by CSS rules.
3. **Font Override Conflict**: Public components apply Tailwind `font-sans` / `font-mono` directly on headings, paragraphs, and buttons, overriding `--font-family-body` (`Outfit` in `fluent`/`electric` falls back to Tailwind `font-sans`).
4. **OS Dark Mode Coupling (`dark:`)**: `tailwind.config.js` has no `darkMode: 'class'`, so `dark:*` utilities in `ProfileHeader` and `ThemeToggle` follow OS `prefers-color-scheme` rather than the active `data-theme`.
5. **Broken JSX Attribute**: `LinkEditorItem` line 69 uses `className="..."` on the title `<input>`, preventing Vue from applying Tailwind classes.
6. **Undefined Keyframe Class**: `animate-fadeIn` is used in multiple CMS modals/views without a `@keyframes fadeIn` definition in `globals.css` or `tailwind.config.js`.
7. **Unloaded/Unused Fonts**: `Inter` is declared in CSS without `@import`; `Syne` is imported without usage.
8. **Accent Default Split**: `electric` theme defaults vary between `#6366f1` (`mockData.json`, `FrontendMain`, `SettingsEditor`) and `#10b981` (`globals.css`, `ThemeToggle`, `LinkCard`, `ProfileHeader`), while `ElectricBorder` defaults to `#28FF85`.

---

## 9. Decision Status: Baseline vs. Owner-Approved CMS Design vs. Pending Public Exploration

- **Public Link-in-Bio Website (Sections 1–8)**: Authoritative snapshot of current code; preserved as-is (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`) until the owner directs public UI work.
- **Approved CMS Direction (Phase 1.0–1.4)**: **Muffyn Space CMS — Atlassian-inspired pastel design system** with independent light/dark mode (`assets/css/cms/` + `composables/useCmsTheme.ts` + `.cms-root[data-cms-theme]` isolation).
  - **Tokens (`assets/css/cms/tokens.css`)**:
    - *Light Mode (`light`, default)*: Canvas `#F7F8FA`, Sidebar/Header/Surface `#FFFFFF`, Subtle `#F1F2F4`, Borders `#DCDFE4`/`#B3B9C4`, Ink `#172B4D`/`#44546F`/`#55637A`, Primary `#0C66E4` (`#0055CC` hover / `#FFFFFF` fg), Visit Space `#E9F2FF`/`#0055CC`, and 7 WCAG AA pastel accent pairs.
    - *Dark Mode (`dark`)*: Canvas `#101214`, Sidebar/Header `#161A1D`, Surface `#1D2125`, Elevated `#22272B`, Borders `#2C333A`/`#454F59`, Ink `#E6EDF5`/`#B6C2CF`/`#9FADBC`, Primary `#579DFF` (`#85B8FF` hover / `#092957` fg), and muted dark pastel pairs (`#1C2B41`/`#85B8FF`, `#2B273F`/`#B8ACF6`, `#164B35`/`#7EE2B8`, `#43290F`/`#FEC195`, `#352C0F`/`#F5CD47`, `#42221F`/`#FD9891`, `#164555`/`#9DD9EE`). Persisted independently in `localStorage` key `muffyn-cms-theme` (never modifies `user-theme`, `data-theme`, or `profiles.active_theme`).
  - **Typography (`assets/css/cms/fonts.css`)**: Self-hosted Latin WOFF2 **Poppins** (`public/fonts/poppins/`, 4 weights: `300` Light for body/descriptions/inputs, `400` Regular for nav/dropdown options/tooltips, `500` Medium for buttons/labels/headings/badges, `600` SemiBold for `24px` page titles & `28px` metrics; `16px` mobile inputs to prevent zoom; SIL OFL 1.1 license). Scoped exclusively to CMS and `error.vue` without altering public website fonts.
  - **Global Shell, Navigation & Shared Components**: Locked `100dvh` CSS Grid shell (`.cms-shell` / `.cms-workspace`), persistent `240px` expanded desktop `AdminSidebar` (clean lower rail without footer; `Overview` -> `Dashboard`, `Manage` -> `Profile`, `Social links`, `Links`, `Settings`; mobile drawer `< lg`), `60px` `AdminTopbar` (dynamic breadcrumb `Muffyn Space / Settings [/ Appearance]`; pastel `Visit Space` action, CMS sun/moon switch, `Muffyn` `M` account dropdown), dedicated scrollable `<main>` (`.cms-main-content`), and single global persistent bottom save bar (`.cms-save-bar`, non-floating workspace grid row across all editable pages, excluding Dashboard). Standardized horizontal `.cms-page-px` (`28px` desktop, `24px` tablet, `16px` mobile, `12px` `<375px`), full-width Profile inputs, equal 50:50 stretched Dashboard lower cards, Settings internal horizontal underline tabs (`General` -> stacked full-width Search metadata + Favicon; `Appearance` -> 6 public themes + Electric accent), compact single-open accordion Links manager, layout-matched loading skeleton, `lib/cmsOverlay.ts`, and `components/admin/ui/`.
  - **Custom Error Page (`error.vue`)**: Minimal centered pastel 404/fallback screen using self-hosted Poppins (`#F7F8FA`, `#85B8FF`, `#172B4D`, `#44546F`, `#0C66E4`), independent from CMS dark mode, preserving HTTP status and `clearError({ redirect: '/' })` with zero stack-trace exposure.
  - **Style Isolation & Accessibility**: Scoped strictly under `.cms-root`, `html.cms-html`, and `body.cms-body` (including `<Teleport to="body">` overlays with `:data-cms-theme`), preventing public `[data-theme]` CSS variable leakage and enforcing `:focus-visible`, combobox/listbox & menu ARIA keyboard interactions, `role="dialog"` focus restoration, `role="switch"` toggles, `tabular-nums`, keyboard Up/Down link reordering, `prefers-reduced-motion`, and zero `alert()`/`confirm()`.
  - **Public Website Typography Customization (Phase 1.5)**: `Settings -> Appearance` includes a **Typography** card (`Font family` selector via `AdminUiCmsSelect` with per-option typeface previews loaded on demand). Supports 6 approved `PublicFontId` options (`default`, `poppins`, `plus-jakarta-sans`, `dm-sans`, `space-grotesk`, `lora`) using self-hosted Latin WOFF2 files in `public/fonts/` (`poppins` reused; variable WOFF2 + `LICENSE.txt` for the 4 new families). Public site (`FrontendMain` + `.public-space[data-custom-font]`) dynamically loads only the active non-default font via `lib/publicFonts.ts`, leaving all 6 theme originals intact on `default` and keeping CMS/404 typography strictly in Poppins.
- **Pending Design Exploration**: Final public website layout, brand identity, typography, and theme refinements remain **unassigned** (`OPEN-09`). Do **not** inherit visual decisions from unrelated owner projects.

---

## 10. Anti-AI-Slop Design Quality Principles

Guide future UI refinement without prohibiting purposeful owner-requested styles:

- **Avoid**: Generic SaaS landing-page compositions, gratuitous gradients, excessive glassmorphism, purposeless glowing backgrounds, excessive rounded/nested cards, random decorative icons, unnecessary badges, overused pill controls, oversized headlines without hierarchy, artificial whitespace, repetitive card grids, generic marketing copy, excessive shadows/effects, unrequested motion libraries, and decorative dashboards that hurt usability.
- **Prioritize**: Intentional composition, clear visual hierarchy, consistent typography, deliberate spacing, strong readability, mobile usability, clear interaction/focus states, accessible controls, authentic visual identity, appropriate content density, consistent iconography, maintainable theme tokens, responsive layouts, and practical CMS workflows.

---

## 11. Product-Specific Design Principles

- **Public Link-in-Bio (`/`)**: Prioritize mobile-first presentation, fast access to key links, clear profile identity, readable bio, recognizable social links, scannable link cards, clear featured-link distinction, comfortable touch targets, responsive width, minimal navigation chrome, fast perceived loading, and flexible personalization.
- **Administrative CMS (`/th3w3b4dm1n`)**: Prioritize efficient content editing, minimal clicks, clear navigation, predictable forms, reliable save feedback, explicit destructive-action confirmation, useful customization controls, and parity between editor settings and public output across desktop and mobile.

---

## 12. Customization-First Development

Because Muffyn Space aims to be a highly customizable personal link-in-bio platform, evaluate CMS-configurability whenever redesigning a component (without over-engineering a complex visual builder or breaking `docs/CMS_CONTRACT.md`):

1. Identify its existing CMS connection and editable properties.
2. Identify high-value missing customization options (e.g., profile media/bio, social icon appearance, link card/icon/featured styling, typography, colors, backgrounds, borders, radius, shadows, width, alignment, spacing, footer text, visibility, ordering).
3. Preserve existing data contracts where practical, implement only the requested scope, and document future customization opportunities.
4. Avoid hardcoded UI text or styling that duplicates existing CMS-managed fields.

---

## 13. Six-Theme Preservation & Compatibility Rules

- Keep all 6 existing themes (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`) and `ElectricBorder` intact until the owner directs changes.
- Consider cross-theme compatibility, CSS custom properties, contrast/readability, responsive behavior, CMS accent settings, and visitor-selected persistence.
- Do **not** redesign all themes when asked to update one, and do **not** force distinct themes into an identical visual identity.

# Baseline Design System (`DESIGN.md`)

**CMS design direction — Midone UI only.** Use the inset workspace, dusty red navigation, grouped settings and responsive editor layout in [midone.css](assets/css/cms/midone.css). The [tokens](assets/css/cms/tokens.css) are authoritative for light and dark colors, elevation and radii. Keep Poppins, a fixed CMS palette, configurable public accent and the persistent save row. Earlier CMS design notes below are historical.

> **Status**: **Baseline Under Review** — Documents the existing visual system captured during Phase 0. This is **not** an approved final visual identity. Do not apply changes until the owner authorizes a design phase.

---

## 1. Two Distinct Visual Surfaces

The repository currently splits into two unrelated visual systems:

1. **Public Link-in-Bio (`/`)**: Multi-theme CSS variable + conditional Tailwind utility system (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`).
2. **CMS & Login (`/th3w3b4dm1n`, `/th3w3b4dm1n/login`)**: Fixed dark-matte interface with crimson/terracotta accents (`#1e1d23`, `#af413c`, `#e8736e`), independent of public theme tokens.

---

## 2. Existing Color Systems

### Public themes (Phase 2.0–2.1)

| Stored ID | Previous name | Current name | Default type | Layout and global accent |
|---|---|---|---|---|
| `clean-light` | Clean Light | Clean Light | Plus Jakarta Sans | Soft bento or classic vertical list (`Bento Grid` / `Classic List` configured in CMS `Layout Style`) on `#F3F5F8`, two columns from 320px in Bento mode, full-width pastel featured tiles, `824px` page container (`760px` inner) |
| `pitch-dark` | Pitch Dark | Pitch Dark | Existing system fallback | Existing high-contrast cards and accent highlights |
| `retro` | 90s Retro | Studio Poster | Space Grotesk | Split headline (`64–68px` desktop) and grayscale portrait (max `180×225px`, `4/5` aspect), ruled list on `#F5F5F3`, solid accent with calculated foreground, `640px` max page container |
| `fluent` | Fluent Glass | Liquid Glass | DM Sans | Full-page Aurora or custom wallpaper (`profiles.socials.liquid_glass`), 9-point positioning, independent background & glass blur, brightness, transparency, auto/light/dark contrast text, floating social dock, frosted rows with accent stars and opaque fallback, `784px` page container (`720px` inner) |
| `solarized` | Solarized Dark | Field Notes | Poppins | Dotted `#E5EDDF` paper, taped portrait, ivory strips with pastel marker, `704px` page container (`640px` inner) |
| `electric` | Electric Border | Electric Border | Existing Outfit/system stack | Lazy canvas glow follows the global accent |

The supplied mobile references guide composition. Preserve real descriptions, custom logos and unabridged profile text even when they increase row height. See [Theme system](docs/THEME_SYSTEM.md).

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

Public font defaults are listed above. A CMS override applies across all themes using the existing local font catalog. Studio Poster uses fluid display type and natural wrapping. The other three new layouts use centered names at about 34 to 44px.

## 4. Layout & Spacing

- Public layout uses 16px mobile gutters, 32px desktop gutters, and theme-specific maximum widths. Poster dividers extend to mobile edges. The redesigned switcher stays beside the footer on narrow screens.

- **CMS Frame (`CmsMain` & `Sidebar`)**: Fixed `w-[260px]` left sidebar on `lg+` (`lg:pl-[260px]`), `h-[60px]` sticky mobile header `< lg`, content `px-6 py-10`, cards `p-6 rounded-2xl` / `rounded-3xl`, modals `max-w-sm` or `max-w-md`.

---

## 5. Component Styles, Borders & Shadows

- Pitch Dark and Electric keep their existing card surfaces. Redesigned layouts use `assets/css/themes/`.
- **Retro Brutalism**: `border-[3px] border-black`, hard offset shadows (`2px`, `3px`, `4px`, `5px`, `6px`, `9px` solid `#000000`), zero border radius (`rounded-none`).
- **CMS Cards**: Translucent glassmorphic dark cards (`bg-white/[0.02]` or `bg-[#1e1d23]/80`, `border-white/[0.04]`, `backdrop-blur-sm` / `backdrop-blur-md`).

---

## 6. Motion & Animation Patterns

- The redesigned cards use short CSS transitions with reduced-motion overrides.
- **Canvas Animation (`ElectricBorder`)**: Continuous `requestAnimationFrame` loop rendering 10-octave 2D noise displaced rounded rectangle stroke + blurred CSS border glow layers (`blur(1px)`, `blur(4px)`, `blur(32px)`).
- **Vue `<Transition>`**: Used in `ThemeToggle` dropdown, `ProfileEditor` avatar lightbox, and `SettingsEditor` color picker. Note: `animate-fadeIn` is referenced in `Sidebar`, `CmsMain`, `ProfileEditor`, `UserManager`, `DeleteModal`, and `animate-pulse` / `animate-bounce` / `animate-spin` come from Tailwind defaults (`animate-fadeIn` has **no** `@keyframes fadeIn` defined in Tailwind config or CSS).

---

## 7. Responsive Behavior

- **Public**: Single centered column (`max-w-4xl`, up to `896px` wide), `px-4 md:px-8`. `ProfileHeader` and `LinkCard` adapt padding (`p-6 md:p-8`, `px-6 py-4 md:px-8 md:py-5`) and heading size (`text-2xl md:text-3xl`).
- **CMS**: `lg` (`1024px`) breakpoint switches between fixed left sidebar and slide-out mobile drawer + `60px` top bar; `md` (`768px`) switches grids (`grid-cols-1 md:grid-cols-2`); `sm` (`640px`) stacks/un-stacks action buttons in `LinksManager`, `LinkEditorItem`, `ProfileEditor`, and `SettingsEditor`.

---

## 8. Historical baseline

Earlier observations on shared public cards were superseded by the Phase 2.0 theme system.

## 9. Decision Status: Baseline vs. Owner-Approved CMS Design vs. Pending Public Exploration

- **Public website** follows the Phase 2.0–2.1 directions above (CMS-controlled Clean Light `Bento Grid`/`Classic List` layout, refined Studio Poster proportions, Liquid Glass wallpaper & glass customization). Owner visual review of the implementation is pending.
- **Historical CMS Direction (Phase 1.0–1.4)**: **Muffyn Space CMS — Atlassian-inspired pastel design system** with independent light/dark mode (`assets/css/cms/` + `composables/useCmsTheme.ts` + `.cms-root[data-cms-theme]` isolation).
  - **Tokens (`assets/css/cms/tokens.css`)**:
    - *Light Mode (`light`, default)*: Canvas `#F7F8FA`, Sidebar/Header/Surface `#FFFFFF`, Subtle `#F1F2F4`, Borders `#DCDFE4`/`#B3B9C4`, Ink `#172B4D`/`#44546F`/`#55637A`, Primary `#0C66E4` (`#0055CC` hover / `#FFFFFF` fg), Visit Space `#E9F2FF`/`#0055CC`, and 7 WCAG AA pastel accent pairs.
    - *Dark Mode (`dark`)*: Canvas `#101214`, Sidebar/Header `#161A1D`, Surface `#1D2125`, Elevated `#22272B`, Borders `#2C333A`/`#454F59`, Ink `#E6EDF5`/`#B6C2CF`/`#9FADBC`, Primary `#579DFF` (`#85B8FF` hover / `#092957` fg), and muted dark pastel pairs (`#1C2B41`/`#85B8FF`, `#2B273F`/`#B8ACF6`, `#164B35`/`#7EE2B8`, `#43290F`/`#FEC195`, `#352C0F`/`#F5CD47`, `#42221F`/`#FD9891`, `#164555`/`#9DD9EE`). Persisted independently in `localStorage` key `muffyn-cms-theme` (never modifies `user-theme`, `data-theme`, or `profiles.active_theme`).
  - **Typography (`assets/css/cms/fonts.css`)**: Self-hosted Latin WOFF2 **Poppins** (`public/fonts/poppins/`, 4 weights: `300` Light for body/descriptions/inputs, `400` Regular for nav/dropdown options/tooltips, `500` Medium for buttons/labels/headings/badges, `600` SemiBold for `24px` page titles & `28px` metrics; `16px` mobile inputs to prevent zoom; SIL OFL 1.1 license). Scoped exclusively to CMS and `error.vue` without altering public website fonts.
  - **Global Shell, Navigation & Shared Components**: Locked `100dvh` CSS Grid shell (`.cms-shell` / `.cms-workspace`), persistent `240px` expanded desktop `AdminSidebar` (clean lower rail without footer; `Overview` -> `Dashboard`, `Manage` -> `Profile`, `Social links`, `Links`, `Settings`; mobile drawer `< lg`), `60px` `AdminTopbar` (dynamic breadcrumb `Muffyn Space / Settings [/ Appearance]`; pastel `Visit Space` action, CMS sun/moon switch, `Muffyn` `M` account dropdown), dedicated scrollable `<main>` (`.cms-main-content`), and single global persistent bottom save bar (`.cms-save-bar`, non-floating workspace grid row across all editable pages, excluding Dashboard). Standardized horizontal `.cms-page-px` (`28px` desktop, `24px` tablet, `16px` mobile, `12px` `<375px`), full-width Profile inputs, equal 50:50 stretched Dashboard lower cards, Settings internal horizontal underline tabs (`General` -> stacked full-width Search metadata + Favicon; `Appearance` -> 6 public themes + Electric accent), compact single-open accordion Links manager, layout-matched loading skeleton, `lib/cmsOverlay.ts`, and `components/admin/ui/`.
  - **Custom Error Page (`error.vue`)**: Minimal centered pastel 404/fallback screen using self-hosted Poppins (`#F7F8FA`, `#85B8FF`, `#172B4D`, `#44546F`, `#0C66E4`), independent from CMS dark mode, preserving HTTP status and `clearError({ redirect: '/' })` with zero stack-trace exposure.
  - **Style Isolation & Accessibility**: Scoped strictly under `.cms-root`, `html.cms-html`, and `body.cms-body` (including `<Teleport to="body">` overlays with `:data-cms-theme`), preventing public `[data-theme]` CSS variable leakage and enforcing `:focus-visible`, combobox/listbox & menu ARIA keyboard interactions, `role="dialog"` focus restoration, `role="switch"` toggles, `tabular-nums`, keyboard Up/Down link reordering, `prefers-reduced-motion`, and zero `alert()`/`confirm()`.
  - **Public Website Typography & Global Accent Color System (Phase 1.5 & Phase 1.9 Revised)**: `Settings -> Appearance` includes a two-column **Typography & accent** card (`Font family` left, `Accent color` right with native color picker swatch, editable HEX input, and `Reset` to `#63B7B7`).
    - **Typography**: Supports 6 approved `PublicFontId` options (`default`, `poppins`, `plus-jakarta-sans`, `dm-sans`, `space-grotesk`, `lora`) using self-hosted Latin WOFF2 files in `public/fonts/`, scoped to public routes while CMS/404 stay in Poppins.
    - **Global Accent Color (`lib/accentColor.ts`, default `#63B7B7`)**: Supersedes the previous Electric-only accent isolation. One canonical `accentColor` drives shared semantic tokens (`--accent-base`, `--accent-hover`, `--accent-pressed`, `--accent-subtle`, `--accent-subtle-hover`, `--accent-text`, `--accent-on-solid`, `--accent-border`, `--accent-solid-border`, `--accent-focus`, `--accent-glow`) across CMS Light/Dark modes, `/th3w3b4dm1n/login` (via safe local cache), all 6 Appearance preview cards, and all 6 public themes (with Electric canvas borders/glows still exclusive to `electric`). WCAG 2.2 AA relative-luminance contrast calculations keep foregrounds (`>= 4.5:1`), accent text (`>= 4.5:1`), and solid button/focus boundaries (`>= 3.0:1`) legible for any valid 6-digit HEX including `#FFFFFF` and `#000000`, while preserving semantic colors (success/mint, error/rose, danger, warning/yellow, featured star/peach, inactive/disabled, and raster logos).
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

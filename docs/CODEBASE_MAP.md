# Codebase Map (`CODEBASE_MAP.md`)

> Verified inventory of directory structure, routes, component hierarchy, dependencies, and data flow after Phase 0 cleanup.

---

## 1. Directory Structure

```text
muffyn_space/
├── AGENTS.md                         # Canonical Nuxt 3 developer & AI guidelines
├── CLAUDE.md                         # Compatibility pointer to AGENTS.md
├── DESIGN.md                         # Baseline visual system documentation
├── README.md                         # Project onboarding & environment guide
├── app.vue                           # Root shell (default head attrs, <NuxtPage />)
├── nuxt.config.ts                    # Nuxt config (CSS, PostCSS Tailwind/Autoprefixer, appManifest: false)
├── tailwind.config.js                # Tailwind v3 content paths (no darkMode/theme extensions)
├── tsconfig.json                     # Extends ./.nuxt/tsconfig.json
├── package.json                      # Dependencies & npm scripts (package name: muffytreen)
├── package-lock.json                 # npm lockfile v3
├── .gitignore                        # Git ignore rules
├── assets/
│   └── css/
│       ├── globals.css               # Google Fonts import, Tailwind directives, 6 CSS [data-theme] token sets, .theme-card, .retro-grid
│       └── pages/
│           └── index.css             # .electric-list negative margin rules (-104px)
├── data/
│   └── mockData.json                 # Default offline profile ("Alex Rivera"), settings, 5 sample links
├── lib/
│   └── supabase.ts                   # Manual Supabase client init via VITE_*/NEXT_PUBLIC_* env vars
├── middleware/
│   └── auth.ts                       # Named route middleware protecting /th3w3b4dm1n & /th3w3b4dm1n/login
├── pages/
│   ├── index.vue                     # "/" -> <ViewsFrontendMain />
│   └── th3w3b4dm1n/
│       ├── index.vue                 # "/th3w3b4dm1n" (middleware: 'auth') -> <ViewsCmsMain />
│       └── login.vue                 # "/th3w3b4dm1n/login" (middleware: 'auth') -> <ViewsCmsLogin />
├── components/
│   ├── views/
│   │   ├── FrontendMain/index.vue    # Public profile container, data loader, theme state, SEO head
│   │   ├── CmsLogin/index.vue        # Admin login page, demo bypass, fake JWT generator, Supabase auth
│   │   └── CmsMain/index.vue         # Monolithic CMS controller (1,066 lines): auth timer, DB/local CRUD, 5 tabs
│   ├── profile/
│   │   ├── ProfileHeader/index.vue   # Public avatar, display name, title badge, bio, social icons row
│   │   ├── LinkCard/index.vue        # Public link card with icon, title, featured badge, description, ElectricBorder wrapper
│   │   └── ProfileFooter/index.vue   # Public footer (currently hardcoded "RAFIESTER • PERSONAL SPACE")
│   ├── ui/
│   │   ├── ElectricBorder/index.vue  # HTML5 Canvas animated noise border + CSS blur glow layers
│   │   └── ThemeToggle/index.vue     # Bottom-right floating theme selector popover
│   └── admin/
│       ├── Sidebar/index.vue         # Fixed left navigation + mobile drawer + account dropdown
│       ├── ProfileEditor/index.vue   # Avatar upload/preview/remove + name/title/bio inputs
│       ├── AvatarUploader/
│       │   ├── index.vue             # Canvas circular avatar/favicon cropper (1024x1024 JPEG output)
│       │   └── AvatarUploader.css    # Custom range slider thumb styling
│       ├── SocialsEditor/index.vue   # 4 social icon card slots (URL + custom image upload)
│       ├── LinksManager/index.vue    # Links list toolbar, HTML5 drag-drop reordering, empty state
│       ├── LinkEditorItem/index.vue  # Individual link card editor (title, URL, desc, featured, active, icon)
│       ├── SettingsEditor/index.vue  # Theme select, Electric color picker, SEO title/desc, favicon uploader
│       └── UserManager/index.vue     # Super Admin user role CRUD table (cms_users / localStorage)
└── docs/
    ├── AI.md                         # Historical integration prompt for Vue Bits <ElectricBorder />
    ├── deployment.md                 # Vercel & Supabase deployment guide
    ├── schema.sql                    # Legacy minimal SQL schema (profiles, links)
    ├── supabase_setup.sql            # Extended SQL schema + seed data + cms_users
    └── [Phase 0 Audit Docs]          # PROJECT_CONTEXT, CURRENT_STATE, DECISIONS, CODEBASE_MAP, BASELINE_AUDIT,
                                      # DESIGN_CRITIQUE, DESIGN_REFERENCES, THEME_SYSTEM, CMS_CONTRACT,
                                      # DATABASE_AUDIT, SECURITY_AND_ARCHITECTURE, CLEANUP_REPORT,
                                      # COMPONENT_STATUS, REVAMP_ROADMAP
```

---

## 2. Route Hierarchy & Middleware

| Route | Page File | Middleware | View Component | Rendering Behavior |
|---|---|---|---|---|
| `/` | `pages/index.vue` | None | `components/views/FrontendMain/index.vue` | Prerendered / SSR renders loading spinner only; real content loads client-side in `onMounted()`. |
| `/th3w3b4dm1n` | `pages/th3w3b4dm1n/index.vue` | `'auth'` (`middleware/auth.ts`) | `components/views/CmsMain/index.vue` | Checks `admin-access-token` cookie (non-empty & unexpired `exp`). Unauthenticated redirects to `/th3w3b4dm1n/login`. |
| `/th3w3b4dm1n/login` | `pages/th3w3b4dm1n/login.vue` | `'auth'` (`middleware/auth.ts`) | `components/views/CmsLogin/index.vue` | Redirects to `/th3w3b4dm1n` if `admin-access-token` cookie exists and is not expired. |

---

## 3. Component Composition Tree

```text
app.vue (<NuxtPage />)
├── pages/index.vue -> ViewsFrontendMain
│   ├── ThemeToggle (explicit import)
│   ├── ProfileHeader (explicit import)
│   │   └── ElectricBorder (explicit import, conditional when theme === 'electric')
│   ├── LinkCard (explicit import, v-for links)
│   │   └── ElectricBorder (explicit import, conditional when theme === 'electric')
│   └── ProfileFooter (explicit import)
│
├── pages/th3w3b4dm1n/login.vue -> ViewsCmsLogin (auto-imported)
│
└── pages/th3w3b4dm1n/index.vue -> ViewsCmsMain (auto-imported)
    ├── AdminSidebar (auto-imported)
    ├── [tab === 'dashboard'] Inline Welcome Banner, KPI Grid, Login History Table
    ├── [tab === 'about']
    │   ├── AdminProfileEditor (auto-imported)
    │   │   └── AdminAvatarUploader (auto-imported)
    │   └── AdminSocialsEditor (auto-imported)
    ├── [tab === 'home']
    │   └── AdminLinksManager (auto-imported)
    │       └── AdminLinkEditorItem (auto-imported, v-for links)
    ├── [tab === 'settings']
    │   └── AdminSettingsEditor (auto-imported)
    │       └── AdminAvatarUploader (auto-imported, reused for favicon)
    ├── [tab === 'users']
    │   └── AdminUserManager (auto-imported, gated on currentUserRole === 'Super Admin')
    └── Inline Delete Modal (<Teleport to="body">)
```

---

## 4. Dependency Classification (`package.json`)

| Package | Declared | Installed | Classification | Notes |
|---|---|---|---|---|
| `nuxt` | `^3.21.8` | `3.21.11` | **Framework-managed** | Core framework (brings Nitro `2.14.0`, Vite `7.3.8`) |
| `vue` | `^3.5.39` | `3.5.47` | **Framework-managed** | Core UI library |
| `@supabase/supabase-js` | `^2.110.0` | `2.120.1` | **Directly used** | Imported in `lib/supabase.ts` |
| `tailwindcss` | `^3.4.17` | `3.4.19` | **Build-time required** | Referenced in `nuxt.config.ts` `postcss.plugins` and `tailwind.config.js` |
| `autoprefixer` | `^10.5.2` | `10.7.1` | **Build-time required** | Referenced in `nuxt.config.ts` `postcss.plugins` |
| `postcss` | *(not declared)* | `8.5.35` *(transitive)* | **Build-time required (implicit)** | Configured in `nuxt.config.ts` `postcss`; resolved transitively |
| `typescript` | `^5` | `5.9.3` | **Build-time required** | TypeScript compiler (`tsc --noEmit` works; `.vue` requires `vue-tsc`) |
| `@types/node` | `^20` | *(devDep)* | **Build-time required** | Node types for Nuxt/server build |
| `vite` | `^6.2.0` | `6.4.6` | **Requires further investigation** | Declared in `devDependencies`, while Nuxt `3.21.11` builds with Vite `7.3.8` internally |
| `eslint` | `^9` | `9.39.5` | **Build-time / broken config** | Used by `npm run lint`, but missing `eslint.config.*` (npm marks `9.39.5` deprecated) |
| `@nuxtjs/supabase` | `^2.0.9` | `2.1.0` | **Potentially redundant** | In `dependencies`, never registered in `nuxt.config.ts` `modules`, never imported |
| `@nuxtjs/tailwindcss` | `^6.14.0` | `6.14.0` | **Potentially redundant** | In `dependencies`, never registered in `nuxt.config.ts` `modules`; Tailwind works via raw `postcss` config |

---

## 5. High-Level Data Flow

```text
[Env Config: VITE_SUPABASE_* / NEXT_PUBLIC_SUPABASE_*]
          │
          ├── Missing OR local-bypass token ──> [data/mockData.json + localStorage (cms-profile, cms-links, cms-users)]
          │                                       ▲ write/read
          └── Configured & non-bypass ─────────> [Supabase: profiles, links, cms_users]
                                                  ▲ write/read (direct client SDK, anon key + user JWT)
```

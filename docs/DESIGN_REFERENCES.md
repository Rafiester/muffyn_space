# Design References (`DESIGN_REFERENCES.md`)

> Structured registry for design inspirations and component references.
> **Phase 0 Rule**: Only verified existing references in the repository are recorded here. Future design references, visual styles, and aesthetic directions remain **pending explicit owner input**.

---

## 1. Verified Existing References in Repository

| Reference | Location in Repo | Attribution / Provenance | Current Role | Status |
|---|---|---|---|---|
| Vue Bits `<ElectricBorder />` | [components/ui/ElectricBorder/index.vue](../components/ui/ElectricBorder/index.vue), [docs/AI.md](AI.md) | Inspired by `@BalintFerenczy` on X (`https://codepen.io/BalintFerenczy/pen/KwdoyEN`), integrated via Vue Bits TypeScript + Tailwind snippet | Animated canvas border + layered blur glow for the `electric` theme | Active in `electric` theme |
| Existing 6 Public Themes | [assets/css/globals.css](../assets/css/globals.css), [assets/css/themes/](../assets/css/themes/) | Built-in project CSS (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`) | Visitor-selectable & CMS-selectable theme presets (Phase 2.0–2.1 refinements) | Phase 2.1 implemented locally |
| CMS Pastel Productivity Aesthetic | [assets/css/cms/](../assets/css/cms/), [public/fonts/poppins/](../public/fonts/poppins/), [components/admin/](../components/admin/), [error.vue](../error.vue) | Original Muffyn Space interpretation inspired by the Atlassian Design System (`atlassian.design`) with soft WCAG AA pastel tokens and self-hosted Poppins (`300`/`400`/`500`/`600`, SIL OFL 1.1) | Admin login, application shell, navigation, forms, custom selects/dropdowns, tooltips, theme previews, dialogs, notifications, and 404 page | **Approved & Implemented (Phase 1.0–1.1)** |
| Demo Persona & Content | [data/mockData.json](../data/mockData.json) | Placeholder demo ("Alex Rivera", 5 sample links, Unsplash portrait URL) | Local demo fallback and SQL seed content | Placeholder only |

---

## 2. Owner-Selected Design References

### Reference Entry — Atlassian Design System (`https://atlassian.design/`)
- **Target Surface**: Administrative CMS (`/th3w3b4dm1n`, `/th3w3b4dm1n/login`, `components/admin/*`)
- **What to Borrow**: Navigation hierarchy, toolbar rhythm, semantic color system, 8px spacing, crisp light surfaces, button/badge/dialog/flag patterns, accessible focus and form composition.
- **What NOT to Borrow**: Atlassian logos/illustrations, Atlaskit React packages, extra external font/icon dependencies.
- **Approved by Owner**: Yes (Phase 1.0)

*Public website references and theme redesign directions remain pending explicit owner input:*

When the owner provides references in future phases, log each entry below using this template:

```markdown
### Reference Entry — [Name / URL]
- **Target Surface**: Public Website / CMS / Specific Theme / Specific Component
- **What to Borrow**: (e.g., spacing rhythm, card anatomy, typography scale, micro-interaction)
- **What NOT to Borrow**: (e.g., brand colors, unrelated multi-tenant layout)
- **Approved by Owner**: Yes / No (Date)
```

## Phase 2.0–2.1 owner mockups

The owner supplied four individual mobile images in the conversation. Soft Bento (plus Phase 2.1 CMS-controlled `Bento Grid` / `Classic List` layout) informs Clean Light, Studio Poster (refined in Phase 2.1 to `640px` max width, `180×225px` max portrait, and compact ~20% smaller editorial scale) informs `retro`, Aurora Glass (extended in Phase 2.1 with custom wallpaper, positioning, independent background/glass blur, brightness, transparency, and text contrast controls) informs Liquid Glass, and Field Notes informs `solarized`. Keep the split portrait, floating dock, taped photo and two-column tiles specific to their respective layouts. The original SVG wallpaper uses curves and gradients. No screenshot is shipped. Dynamic descriptions and longer CMS content expand the layout.

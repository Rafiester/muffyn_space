# Design References (`DESIGN_REFERENCES.md`)

> Structured registry for design inspirations and component references.
> **Phase 0 Rule**: Only verified existing references in the repository are recorded here. Future design references, visual styles, and aesthetic directions remain **pending explicit owner input**.

---

## 1. Verified Existing References in Repository

| Reference | Location in Repo | Attribution / Provenance | Current Role | Status |
|---|---|---|---|---|
| Vue Bits `<ElectricBorder />` | [components/ui/ElectricBorder/index.vue](../components/ui/ElectricBorder/index.vue), [docs/AI.md](AI.md) | Inspired by `@BalintFerenczy` on X (`https://codepen.io/BalintFerenczy/pen/KwdoyEN`), integrated via Vue Bits TypeScript + Tailwind snippet | Animated canvas border + layered blur glow for the `electric` theme | Active in `electric` theme |
| Existing 6 Public Themes | [assets/css/globals.css](../assets/css/globals.css) | Built-in project CSS (`clean-light`, `pitch-dark`, `retro`, `fluent`, `solarized`, `electric`) | Visitor-selectable & CMS-selectable theme presets | Baseline under review |
| CMS Dark-Matte Aesthetic | [components/views/CmsLogin/index.vue](../components/views/CmsLogin/index.vue), [components/views/CmsMain/index.vue](../components/views/CmsMain/index.vue) | Built-in project UI (`#1e1d23` dark surface + `#af413c` terracotta accent + translucent white-opacity borders) | Admin login and CMS dashboard UI | Baseline under review |
| Demo Persona & Content | [data/mockData.json](../data/mockData.json) | Placeholder demo ("Alex Rivera", 5 sample links, Unsplash portrait URL) | Local demo fallback and SQL seed content | Placeholder only |

---

## 2. Owner-Selected Design References (Pending Input)

*No external websites, brand references, moodboards, typography choices, or final aesthetic directions have been approved yet.*

When the owner provides references in future phases, log each entry below using this template:

```markdown
### Reference Entry — [Name / URL]
- **Target Surface**: Public Website / CMS / Specific Theme / Specific Component
- **What to Borrow**: (e.g., spacing rhythm, card anatomy, typography scale, micro-interaction)
- **What NOT to Borrow**: (e.g., brand colors, unrelated multi-tenant layout)
- **Approved by Owner**: Yes / No (Date)
```

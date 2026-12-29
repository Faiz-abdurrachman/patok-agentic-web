# Patok Design Direction (V3: Single-Ink Cadastral Coffee Ledger)

> Design Read: Cross-origin geospatial screening desk for EU coffee importers and Indonesian smallholder co-ops, in a Swiss-Japanese single-ink archival ledger style, dial ENERGY 2 / RHYTHM 2 / MOTION 1.

## Visual References
- **Editorial Coffee Craft (Dribbble, *La Brulerie*):** Large calm serif display typography, generous paper breathing room, zero floating SaaS cards, crisp monochrome contrast.
- **Hairline Index Architecture (Behance, *For the Love of Flowers*):** Flat horizontal list rows separated by `1px` rules instead of boxed card grids or pill clusters.
- **Physical Subject Grounding:** Indonesian land boundary survey sheets (*patok*) and specialty coffee cupping ledgers printed in a single dark ink on warm unbleached paper.

## Palette (Strictly 1 Color: Roasted Espresso Monochrome)
- `--paper: #F5F2EC` (warm archival paper ground; reduces screen glare and anchors the coffee-paper identity without decorative textures)
- `--paper-pure: #FDFCFA` (subtle active surface and cadastral survey plate background; separates focus without drop shadows)
- `--paper-tint: #ECE6DC` (recessed surface for collapsed JSON drawers and subtle hover washes)
- `--ink: #1F1510` (the single brand and interaction color: deep roasted espresso; 16.4:1 AAA contrast on `--paper`)
- `--ink-2: #574A41` (secondary body ink; 7.7:1 AAA contrast)
- `--ink-muted: #66584E` (metadata and axis labels; 6.2:1 AA+ contrast)
- `--ink-tonal: #8A654D` (single-hue warm sepia tone reserved strictly for 10m satellite canopy pixels inside the SVG survey plate)
- `--line: #DBD3C7` (`1px` structural hairline separating all regions)

## Typography
- **Display / Brand / H1:** `Georgia, "Iowan Old Style", "Times New Roman", serif` (distinguishes Patok from generic sans-serif AI templates while remaining 100% CSP `default-src 'self'` compliant with zero external font requests).
- **UI Body & Controls:** `ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif` (clean scanability at 13-14px).
- **Exact Data & Coordinates:** `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` with `font-variant-numeric: tabular-nums` restricted strictly to lot IDs, byte sizes, areas, and JSON receipts.

## Purpose Decisions (R-31)
- **Why zero cards and zero shadows:** Nested rounded cards compete with the 10m satellite map plate and make the interface read like an AI template. Flat `1px` structural hairlines let the survey plate and tabular numbers own the page.
- **Why zero glassmorphism / orbs / dot-grid:** Blurred panels, glowing dots, and background grids add visual noise without carrying data. Clean paper surface keeps every pixel intentional.
- **Why zero capsule pills/badges:** Status and area belong inline in clean aligned columns or quiet typographic states, not 15 rounded pills fighting for attention.
- **Why sharp `2px` button corners:** Architectural corners reinforce the precision survey instrument feel and contrast intentionally against the organic coffee-bean brand mark.
- **Why single-hue SVG plate:** Keeping the 10m JRC canopy pixels and shrinking probing frames inside the same espresso/sepia tonal hierarchy preserves strict 1-color discipline while keeping every state legible through pattern, fill weight, and labels.
- **Why MOTION 1 (hover/focus only):** High-trust compliance verification tools should feel steady and immediate, never bouncy or looping.

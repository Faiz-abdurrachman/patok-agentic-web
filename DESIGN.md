# Patok Design Direction (V5.1: Playful Scalloped Canopy Green & Spacious Liquid Glass)

> Design Read: Warm botanical landing page combining V4's playful inside-hero glass navbar, scalloped wave edges, and 3-icon two-tone story band with V5's authentic Menoreh coffee plantation photography, spacious non-cramped liquid glass screening workspace, and modular clean code.

## Visual Identity (100% Authentic to Patok)
- **Hero Photography & Scalloped Ribbon:** Authentic Menoreh highland shade-grown Arabica coffee plantation with ripe red cherries and a weathered teak boundary stake (*patok*) (`sites/importer/assets/hero-menoreh.jpg`, `1344x756`), crowned by a floating frosted glass navbar inside the frame and finished with a deep canopy green ribbon + scalloped wave edge. Zero floating monospace badges.
- **Playful Editorial Story Band:** Three centered hand-inked botanical icons + two-tone editorial philosophy statement + subtle standalone links to Co-op Vault and Forest Node. Zero boxy 3-column SaaS cards and zero iframe-inside-page double scrolling.
- **Spacious Two-Stage Workspace:** Full-width frosted Liquid Glass Screening Stage (`53/47` Cadastral Survey Plate + Metrics, single-row Actions, & Human Verdict) followed by a separate centered Live Agent Console so `#agent-app` stays always DOM-visible for `check_site.mjs` without cramping the map.
- **Signature Scalloped Wave Footer:** Consistent canopy green scalloped wave edge across all 4 pages (`patok`, `patok-coop`, `patok-forest`, and `/tools/plot-predicate/`).

## Palette (Canopy Green + Warm Mist Cream + Clay Alert)
- `--color-canvas: #F6F4EE` (warm mist paper ground)
- `--color-surface: #FDFCF9` (crisp card and survey plate surface)
- `--color-surface-recessed: #EEEAE0` (subtle technical readout & subtab well)
- `--color-forest: #163A2A` (primary brand, buttons, and display headings; AAA contrast on cream)
- `--color-leaf: #2D6E4E` (secondary canopy accent and clear status cues)
- `--color-sage-wash: #E4F1E8` (soft botanical active-card wash and verdict callout)
- `--color-ink: #19221D` (primary body ink; AAA contrast on canvas)
- `--color-ink-secondary: #4D5B53` (secondary copy; AA+ contrast)
- `--color-ink-muted: #5C6961` (captions and technical metadata; AA contrast)
- `--color-clay: #A83E28` (strictly reserved for `REVOKED`, `NO e-STDB`, and bisection probe alerts)

## Modular Clean Code Architecture
- **CSS Modules:** `shared/styles/tokens.css` + `shared/styles/base.css` + `shared/styles/components.css`, deterministically concatenated into `shared/patok-theme.css` by `scripts/build_all.mjs`. Zero inline styles in HTML.
- **Shared Pure DOM Helpers:** `shared/dom-helpers.js` centralizes Trusted-Types-safe element creation, lot-card rendering, origin URL resolution, status pills, and native `<dialog>` confirmation modals across all origins.
- **Strict CSP & Zero `.innerHTML`:** 100% `createElement` / `createElementNS` + `textContent`. Zero em dashes (`R-02`).

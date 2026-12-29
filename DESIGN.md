# Patok Design Direction (V5: Spacious Canopy Green & Warm Mist Liquid Glass)

> Design Read: Calm, spacious, botanical-editorial landing page and browser-resident EUDR screening workspace for European coffee importers and Indonesian smallholder cooperatives. Guided by `ui-ux-pro-max` (8px rhythm, >=44px tap targets, restrained glass), `antislop`, and Human-Psychology UX (5-second 3-origin mental model before interactive tools).

## Visual Identity (100% Authentic to Patok)
- **Hero Photography:** Authentic Menoreh highland shade-grown Arabica coffee plantation with ripe red cherries on the branch, weathered teak boundary survey stake (*patok*), and golden morning mist (`sites/importer/assets/hero-menoreh.jpg`, `1344x756`). Zero cafe/espresso stock clutter.
- **Floating Liquid Glass Pill Navbar:** Soft frosted pill (`backdrop-filter: blur(20px) saturate(165%)`) with 4 calm navigation items (`How It Works`, `Live Desk`, `Ecosystem`, `Playground`) and 1 clear CTA (`Screen Lot`). Zero rigid box dividers and zero debug pills (`v1` removed).
- **Zero Iframe-Inside-Page Stacking:** Section 2 (`Three Independent Origins. Zero Shared Server.`) explains the 3-origin architecture visually in 3 airy cards with direct external links (`Open Co-op Vault`, `Open Forest Node`) so visitors never hit double navbars or nested scrollbars.
- **Spacious Two-Stage Workspace:** Full-width frosted Liquid Glass Screening Stage (`58%` Cadastral Survey Plate + `42%` Metrics, Controls, & Human Verdict) followed by a separate centered Live Agent Console (`72px` below) so `#agent-app` stays always DOM-visible for `check_site.mjs` without cramping the map.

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

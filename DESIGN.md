# Patok Design Direction (V4: Playful Canopy Green & Cream Liquid Glass)

> Design Read: Playful, organic specialty-coffee landing page and live browser screening desk for EU importers and Indonesian smallholders, inspired by KOPIKIR and Coffeelo on Dribbble, dial ENERGY 3 / RHYTHM 3 / MOTION 2.

## Visual References (Explicitly Provided by User)
- **Dribbble Ref 1 (KOPIKIR):** Rounded full-bleed coffee hero photo with floating segmented white/frosted navbar inside the frame, bold friendly headline + 2 rounded pill CTAs, scalloped deep forest-green wave strip, 3 charming hand-inked center icons, two-tone editorial philosophy statement, and crisp bordered product cards on warm cream paper.
- **Dribbble Ref 2 (Coffeelo):** Playful rounded coffee cards with subtle warm terracotta corner tags, organic wave transitions, airy cream breathing room, and tactile warmth.
- **Liquid Glass Blend:** Subtle frosted glass refraction (`backdrop-filter: blur(18px) saturate(165%)`) concentrated deliberately on the floating hero navbar, hero pill CTAs, and live screening desk surface (respecting R-10 focus discipline without nested glass slop).

## Palette (Canopy Green + Warm Cream + Espresso Ink)
- `--cream: #F7F3EA` (warm playful cafe-paper canvas)
- `--cream-pure: #FDFBF7` (crisp card and survey plate surface)
- `--sage-soft: #E1EFE4` (soft botanical mint-sage wash for active states and secondary pills)
- `--forest: #193827` (primary brand & CTA canopy forest green; 12.8:1 AAA contrast with `--cream-pure`)
- `--forest-mid: #2C5E42` (lush leaf green for active highlights and 10m canopy pixels)
- `--ink: #1B231E` (deep forest-espresso primary text; 14.5:1 AAA contrast on `--cream`)
- `--ink-2: #525E56` (secondary body text; 6.1:1 AA+ contrast)
- `--ink-fade: #9BA39C` (second half of KOPIKIR-style two-tone editorial statement — decorative large display only)
- `--cherry: #9F3E28` (warm coffee-cherry terracotta reserved strictly for `REVOKED` / `NO e-STDB` status tags and canopy alert cues)
- `--line: rgba(25, 56, 39, 0.16)` (crisp friendly card/divider stroke)

## Typography
- **Display & Wordmark:** Rounded-friendly geometric grotesque (`"Avenir Next", "Nunito", ui-rounded, "SF Pro Rounded", system-ui, sans-serif`) with bold tight display headlines (`-0.03em`) matching KOPIKIR's playful warmth while staying 100% CSP `default-src 'self'` safe.
- **Body & Controls:** `ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`.
- **Exact Coordinates / Metrics / JSON:** `ui-monospace, SFMono-Regular, Menlo, Consolas, monospace` with `tabular-nums`.

## Purpose Decisions (R-31)
- **Why an opening landing hero before the workspace:** Gives first-time judges and human visitors an immediate, warm, unforgettable story hook in 3 seconds before diving into live satellite screening.
- **Why scalloped forest-green waves:** Replaces generic straight AI section splits with playful botanical rhythm grounded directly in the user's KOPIKIR/Coffeelo references.
- **Why 4 illustrated lot cards instead of a dry table:** Makes each Indonesian smallholder lot (`KPG-04`, `NGL-11`, `TMG-09`, `LOT-REVOKED-001`) feel tangible and inviting like a single-origin coffee menu.
- **Why focused liquid glass (navbar + hero pills + desk stage):** Keeps the tactile glassy polish the user requested while preventing blurry card-inside-card fatigue.

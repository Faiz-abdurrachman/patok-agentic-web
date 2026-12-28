# `plot-predicate-js`

Zero-dependency browser and Node (`>= 20`) ES modules for **privacy-bounded spatial & range negotiation, dynamic BigTIFF COG byte-range reads, EUDR Article 2(28) validation, and Open Agentic Web guardrails**.

Built for any Open Agentic Web site that answers questions about private spatial or numeric bounds inside `sly_data` (agriculture co-ops, clinics, zoning permits, warehouses, delivery zones, or rental listings).

## Modules (Zero External Dependencies)

| Subpath Export | What It Solves |
|---|---|
| `plot-predicate-js/probing` | `AntiBisectionGuard` (2D bounding boxes + 1D price/salary/score intervals) and `quantizeToCoarseCell()` (~5 km / 30 km² grid floor). Blocks iterative binary-search extraction (Open Agentic Web issue `#242`). |
| `plot-predicate-js/oaw` | `enforceConsentCard140()` (fixes the 140-char Consent Card brevity cap + blocks accidental email/raw-GPS leaks), `lintActionSchema()` (enforces the 17 runtime keywords from issue `#445`), `checkOfferFreshness()` (`expires_at`), and `buildPortableCard()` / `verifyPortableCard()` (`urn:air:patok:...` canonical SHA-256 non-DNS claim cards + revocation checks). |
| `plot-predicate-js/eudr` | `validateEudrGeoJson()` + `ringAreaSqMeters()` — exact Regulation (EU) 2023/1115 Art. 2(28) & TRACES NT rules (`<= 4.0 ha` Point allowed, `> 4.0 ha` closed Polygon mandatory, raw-string `>= 6` decimal digits preserved before `JSON.parse()`, `[lon, lat]` swap detector, zero interior holes, zero self-intersections, `< 25 MB`). |
| `plot-predicate-js/cog` | Dynamic BigTIFF IFD0 `16 KB` header parser + 2-RTT HTTP Byte-Range reader + native `DecompressionStream('deflate')` (`~3–15 KB` per 10m tile instead of an `83.1 MB` index download), with configurable timeout failover to SHA-256-verified local cutouts. |

## Quick Usage (Browser ESM or Node)

```js
import {
  AntiBisectionGuard,
  enforceConsentCard140,
  validateEudrGeoJson,
} from "./vendor/plot-predicate-js/index.js";

// 1. Block iterative bounding-box bisection on query #3 (or < 65% shrink)
const guard = new AntiBisectionGuard({ maxQueriesPerSession: 2, minAreaKm2: 25 });
const verdict = guard.checkBboxQuery("buyer.example::LOT-01", [110.10, -7.66, 110.15, -7.61]);

// 2. Enforce 140-char Consent Card brevity + block raw GPS/email leaks
const card = enforceConsentCard140("Screen KPG-04 (G0.05_2202_-153) | Expires:48h | Trade-off:Shade-Coffee");

// 3. Validate raw GeoJSON text against EUDR Art. 2(28)
const check = validateEudrGeoJson(rawGeoJsonString);
```

## Run Tests

```bash
node --test test/plot-predicate.test.mjs
```

## License

MIT — Copyright (c) 2026 Faiz Abdurrachman.

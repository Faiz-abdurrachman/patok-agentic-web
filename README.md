# Patok — Privacy-Preserving EUDR Smallholder-to-EU Open Agentic Federation

On December 30, 2026, EU Deforestation Regulation (`Regulation (EU) 2023/1115`) enforcement began for medium and large operators (`COM(2026) 191` confirmed no further delay; micro/small operators follow June 30, 2027). Under `Regulation (EU) 2025/2650` Article 4a, smallholders in **Low Risk** nations such as Vietnam and Thailand may file a one-time simplified postal-address declaration without GPS. Under `Commission Implementing Regulation (EU) 2025/1093`, **Indonesia holds Standard Risk** status, so Indonesian coffee and cacao cooperatives must still supply 6-decimal farm geolocation and full due diligence.

**Patok** coordinates EUDR lot pre-qualification and agroforestry false-positive rebuttals across **three independent Open Agentic Web browser origins** with zero central server:

| Origin | Role | Private `sly_data` Boundary |
|---|---|---|
| **`https://patok.faizzz.web.id`** | EU Specialty Coffee/Cacao Importer Desk (Flagship Screening Desk + Live Browser Agent & Direct Cross-Origin Nav) | Buyer FOB cap stays local; receives only coarse 5 km predicates pre-consent. |
| **`https://patok-coop.faizzz.web.id`** | Indonesian Smallholder Co-op Private Vault | Raw `>= 6`-decimal `EPSG:4326` GeoJSON + `Kementan e-STDB` stay sealed in browser RAM; released only after irreversible native admin confirmation. |
| **`https://patok-forest.faizzz.web.id`** | Public EU JRC GFC2020 V4 Reference Node (`callerOrigins: ["*"]`) | Accepts only 5 km coarse cell IDs; returns `< 2 KB` BigTIFF byte-range pointers + `ESSD 2026` 18% commission-error metadata. |

## Reusable Open-Source Community Library & Live Playground

- **[`packages/plot-predicate-js`](packages/plot-predicate-js/README.md)** (MIT, zero dependencies) — **[Interactive Browser Playground](https://patok.faizzz.web.id/tools/plot-predicate/)**: `AntiBisectionGuard` (2D bbox + 1D interval), `enforceConsentCard140` + `#445` action schema linter + `urn:air:patok:...` non-DNS portable cards (paired with a vendored MIT Project Nayuki SVG QR stamp renderer), EUDR Art. 2(28) GeoJSON validator, and a dynamic BigTIFF COG byte-range reader (`~3–15 KB` per 10m tile via native `DecompressionStream('deflate')` instead of an `83.1 MB` IFD0 index download).

## Honest Regulatory & Prior-Art Boundaries

- **Non-binding 2020 baseline:** EU JRC GFC2020 V4 (`data.source.coop`) is strictly a **non-binding 2020 canopy baseline**, never post-Dec 31, 2020 deforestation proof or binding legal compliance certification. Bourgoin et al. (`ESSD 2026`, `doi:10.5194/essd-18-1331-2026`) measure **91% overall accuracy**, an **18% forest commission error (false positive)**, and explicitly document forest overestimation on Indonesian shade-grown coffee and cacao agroforestry.
- **Article 9 progressive disclosure:** Patok does not bypass EUDR Article 9 geolocation or file into EU TRACES NT on behalf of farmers. It screens lots privately first, then releases validated Art. 2(28) GeoJSON (`<= 4.0 ha` Point / `> 4.0 ha` Polygon) once the co-op admin approves the irreversible Consent Card.
- **Prior art:** Single-party local editors like **EFI GeoRoots** and **GeoAnalytics Lab** excel at local GeoJSON editing. Patok adds the cross-origin buyer-to-co-op protocol: anti-bisection probing guards, multi-attribute agroforestry negotiation, offer expiration, irreversible progressive disclosure, and live custodian revocation.
- **Indonesian agencies:** Aligned with **Kementerian Kehutanan** (`SIMONTANA`, `SVLK`) and **Kementan** (`e-STDB`, Ditjen Perkebunan).
- **Verified Live Conformance:** All 3 independent HTTPS origins pass official `conformance/check_site.mjs` (`0 FAIL`, `0 WARN`), `check_partner.mjs` (4/4 cross-origin bridge checks `OK`), and **AgentGuard `100/100 (Grade A+)`** per origin (`Conformance 100`, `Supply Chain 100`, `Integrity & RT 100`).

## Build, Self-Host & Verify Locally

```bash
# 1. Build all 3 sites (syncs stock upstream runtime/, compiles HOCON via build_network.mjs, runs CI audit)
npm run build

# 2. Run plot-predicate-js unit + live Source.coop BigTIFF COG tests
npm test

# 3. Run independent adversarial & dual-source budget-cap verifier
npm run eval

# 4. Serve all 3 origins locally with exact Cloudflare Pages _headers (CSP Trusted Types + CORS *)
node scripts/serve_local_3origins.mjs
#   http://127.0.0.1:4101  (EU Importer Desk)
#   http://127.0.0.1:4102  (Co-op Private Vault)
#   http://127.0.0.1:4103  (Forest Reference Node)
```

## License

MIT — Copyright (c) 2026 Faiz Abdurrachman.

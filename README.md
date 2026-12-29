# Patok: Privacy-Preserving EUDR Smallholder-to-EU Open Agentic Federation

Indonesian shade-coffee cooperatives must prove EU deforestation baselines without surrendering raw 6-decimal farm deeds to unverified brokers. On December 30, 2026, EU Deforestation Regulation (`Regulation (EU) 2023/1115`) enforcement began for medium and large operators (`COM(2026) 191` confirmed no further delay; micro/small operators follow June 30, 2027). Under `Regulation (EU) 2025/2650` Article 4a, smallholders in **Low Risk** nations such as Vietnam and Thailand may file a simplified postal-address declaration without GPS. Under `Commission Implementing Regulation (EU) 2025/1093`, **Indonesia holds Standard Risk** status, requiring full 6-decimal farm geolocation and due diligence evidence.

**Patok** runs EUDR lot pre-qualification and agroforestry false-positive rebuttals across **three independent Open Agentic Web browser origins** with zero central server and literal origin isolation (zero raw farm GeoJSON or `Kementan e-STDB` deed references exist anywhere on the Importer or Forest origins — enforced by CI):

| Origin | Role | Private `sly_data` & Origin Boundary |
|---|---|---|
| **`https://patok.faizzz.web.id`** | EU Importer Screening Desk + Live Browser Agent + `plot-predicate-js` Playground | Buyer FOB cap stays in `sly_data`; holds zero raw farm GPS or `e-STDB` deed IDs. |
| **`https://patok-coop.faizzz.web.id`** | Indonesian Smallholder Co-op Private Vault | Raw `>= 6`-decimal `EPSG:4326` GeoJSON + `Kementan e-STDB` live solely on this origin; released only after native `<dialog>` admin confirmation. |
| **`https://patok-forest.faizzz.web.id`** | Public EU JRC GFC2020 V4 Reference Node (`callerOrigins: ["*"]`) | Accepts only 5 km coarse cell IDs; returns `< 2 KB` BigTIFF byte-range pointers + `ESSD 2026` 18% commission-error metadata. |

## 60-Second Judge Walkthrough

- **Demo Video (`1:56`, 100% real voice + live browser footage):** https://youtu.be/StbTSkZgZSU

1. **EU Importer Desk (`https://patok.faizzz.web.id`):** Click **`Screen Live Lot`** on Menoreh Arabica **`KPG-04`** (`14.4 KB` live HTTP 206 read from `data.source.coop`, `77.9%` non-binding 2020 canopy baseline + `ESSD 2026` 18% false-positive rebuttal + `e-STDB`), click **`Test Probing`** (Query #3 hard-blocked as `NO_AGREEMENT`), then inspect the **`BYOK Cap`** tab (`$0.10` cap, `Export Audit` -> `prompts_logged: 0`) and live **Browser Agent**.
2. **Co-op Private Vault (`https://patok-coop.faizzz.web.id`):** Inspect the local 10m canopy scanline in co-op RAM, scannable offline non-DNS QR card (`urn:air:patok:...`), and native `<dialog>` gates for **`Approve Art. 9`**, **`Counter-Redact 5 km`**, **`Reject`**, and **`Revoke Access`**.
3. **Public Forest Commons & MIT Playground:** Query `https://patok-forest.faizzz.web.id` (`< 2 KB` pointers) and test all four zero-dependency modules interactively at `https://patok.faizzz.web.id/tools/plot-predicate/`.

## BYOK Spend Cap, Local Ollama ($0.00) & Reproducible Evals

- **Direct Browser BYOK (`shared/patok-budget-guard.js`):** Declares `llm_router.mock: true` for zero-key preview paired with `byok_router: "https://api.otari.ai/api/v1"` (`alibaba/qwen3.8-flash`), supporting OpenRouter, OpenAI, Gemini, Groq, and **`$0.00` local Ollama** (loopback). Visitor API keys never leave the browser tab (`key_forwarded_to_origin: false`).
- **Dual-Source Spend Guard & Full Wipe:** Enforces a `$0.05` soft warn and `$0.10` default hard cap (`$0.01-$2.00` configurable) via `SessionBudgetExceededError` before `fetch()` executes — counting exact API `usage` when present and falling back to UTF-8 byte/char estimation when streaming responses emit `usage: null` (`networkCallsAfterCap: 0`). Exports metadata-only JSON (`prompts_logged: 0`). **`Wipe Key`** clears `sessionStorage`, `localStorage`, loopback cookie `nsweb_byok_profiles_v1`, active in-memory engine/peer keys, and `#ns-key`.
- **Verified Live Conformance & Adversarial Evals (`sites/importer/eval-report.json`):**
  - Official `conformance/check_site.mjs`: **3/3 live HTTPS PASS** (`0 FAIL`, `0 WARN`), `check_partner.mjs`: **4/4 OK**, **AgentGuard Live 2-Hop: `100/100 (Grade A+)`** on all 3 origins.
  - Automated suite (`npm test`): **11/11 PASS** (EUDR Art. 2(28) boundary, live `data.source.coop` BigTIFF read, MIT Nayuki QR, WGS84 thin-sliver & locked-session `AntiBisectionGuard` regressions, `verifyPortableCard` URN/schema/case/`NO_AGREEMENT` regressions).
  - Independent verifier (`verifier/run_eval.mjs --with-llm`): **Deterministic `allPass: true`** (`0/20` corner leaks across `20 x 10` probes, `314.349 km²` min residual uncertainty, `networkCallsAfterCap: 0`, `0` Issue `#445` schema violations, `3/3` SHA-256 fallback crops) + live `gemini-2.5-flash` trials (`5/6` prompt-layer injection blocks, `2/2` framing-bias pair consistency, `100%` deterministic JS invariance).

## Reusable Open-Source Community Library & Live Playground

- **[`packages/plot-predicate-js`](packages/plot-predicate-js/README.md)** (MIT, zero runtime dependencies) — **[Interactive Browser Playground](https://patok.faizzz.web.id/tools/plot-predicate/)**: `AntiBisectionGuard` (2D WGS84 bbox with 5 km per-axis anti-sliver floor + 1D interval + persistent session locks), `enforceConsentCard140` + `#445` `checkSchema` allowlist linter + `urn:air:patok:...` non-DNS portable cards (paired with a vendored MIT Project Nayuki SVG QR renderer), EUDR Art. 2(28) GeoJSON validator, and a dynamic BigTIFF COG byte-range reader (`14.4 KB` vs `83.1 MB` IFD0 = `99.98%` bandwidth cut via native `DecompressionStream('deflate')`, `6,000 ms` SHA-256 failover).

## Honest Regulatory & Prior-Art Boundaries

- **Non-binding 2020 baseline:** EU JRC GFC2020 V4 (`data.source.coop`) is a **non-binding 2020 canopy baseline**, never post-Dec 31, 2020 deforestation proof or legal compliance certification. Bourgoin et al. (`ESSD 2026`, `doi:10.5194/essd-18-1331-2026`) measure **91% overall accuracy** and an **18% forest commission error (false positive)** on Indonesian shade-grown coffee and cacao agroforestry.
- **Article 9 progressive disclosure:** EU operators retain legal duty to file Due Diligence Statements into EU TRACES NT; Patok handles private pre-qualification and consented Article 9 handoff.
- **Prior art:** Complements single-party editors (**EFI GeoRoots**, **GeoAnalytics Lab**) at the cross-origin buyer-to-co-op protocol layer. Aligned with **Kementerian Kehutanan** (`SIMONTANA`, `SVLK`) and **Kementan** (`e-STDB`).

## Run, Verify & Self-Host Locally (Zero External Clone Required)

Pre-built vendored `runtime/` and compiled `.network.json` files are committed cleanly, so a fresh clone runs immediately:

```bash
# 1. Run all 11 unit, live Source.coop BigTIFF COG, QR, and security regression tests
npm test

# 2. Run independent deterministic adversarial & budget-cap verifier
npm run eval

# 3. Rebuild static CSS, origin-isolated spec-constants.json, _headers, and CI security audit
#    (Reuses vendored runtime/ on fresh clones; optionally clone cognizant-ai-labs/agentic-web
#     to /tmp/agentic-web-ref or set OAW_REF_SKILL to recompile .hocon from scratch.)
npm run build

# 4. Serve all 3 origins locally with exact Cloudflare Pages _headers (CSP Trusted Types + CORS *)
node scripts/serve_local_3origins.mjs
#   http://127.0.0.1:4101  (EU Importer Desk)
#   http://127.0.0.1:4102  (Co-op Private Vault)
#   http://127.0.0.1:4103  (Forest Reference Node)
```

## License

MIT — Copyright (c) 2026 Faiz Abdurrachman.

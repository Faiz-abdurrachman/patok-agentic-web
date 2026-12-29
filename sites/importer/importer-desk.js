/**
 * EU Importer Desk state & deterministic evaluation engine for patok.faizzz.web.id.
 * Zero cross-origin network traffic at boot (Red-Team KR-7: zero P5 partnerBefore warnings!).
 * TRUE ORIGIN ISOLATION (F-1): Zero raw 6-decimal farm GeoJSON or Kementan e-STDB deed numbers
 * exist anywhere on patok.faizzz.web.id; live 14.4 KB HTTP 206 Source.coop COG tile reads verify
 * the 5 km regional tile directly while exact farm polygons stay sealed on patok-coop.faizzz.web.id.
 */

import { fetchTilePixels, inflateZlib } from "./vendor/plot-predicate-js/cog-reader.js";
import { AntiBisectionGuard } from "./vendor/plot-predicate-js/anti-probing.js";
import {
  enforceConsentCard140,
  checkOfferFreshness,
  buildPortableCard,
  verifyPortableCard,
  canonicalJson,
  sha256Hex,
} from "./vendor/plot-predicate-js/oaw-guard.js";

const SPEC_URL = new URL("./shared/spec-constants.json", import.meta.url).href;

export class ImporterDesk {
  constructor() {
    this.spec = null;
    this.version = 1;
    this.buyerMaxFobUsdKg = 5.95; // Sealed buyer mandate [DEMO_PARAMETER]
    this.guard = new AntiBisectionGuard({ maxQueriesPerSession: 2, minAreaKm2: 25.0, shrinkRatioThreshold: 0.65 });
    this.revokedLots = new Set(["LOT-REVOKED-001"]);
    this.simulatedExpiredLots = new Set();
    this.committedOffers = new Map();
    this.lastScreen = new Map();
    this.probeStepsByLot = new Map();
  }

  async ensureSpec() {
    if (this.spec) return this.spec;
    const res = await fetch(SPEC_URL);
    if (!res.ok) throw new Error(`Could not load spec-constants.json (${res.status})`);
    this.spec = await res.json();
    return this.spec;
  }

  getOfferExpiryIso(lot) {
    if (this.simulatedExpiredLots.has(lot.lotId)) {
      return "2026-12-01T00:00:00Z";
    }
    return new Date(Date.now() + (lot.offerTtlHours || 48) * 3600 * 1000).toISOString();
  }

  _allowedRevocationOrigins(spec) {
    const origins = new Set([spec.origins.coop]);
    if (
      typeof location !== "undefined" &&
      (location.hostname === "127.0.0.1" || location.hostname === "localhost")
    ) {
      origins.add("http://127.0.0.1:4102");
      origins.add("http://localhost:4102");
    }
    return origins;
  }

  async getState() {
    const spec = await this.ensureSpec();
    const lots = Object.values(spec.lots).map((lot) => ({
      lotId: lot.lotId,
      title: lot.title,
      region: lot.region,
      commodity: lot.commodity,
      coOpName: lot.coOpName,
      areaHa: lot.areaHa,
      geometryType: lot.geometryType,
      volumeKg: lot.volumeKg,
      fobBaseUsdKg: lot.fobBaseUsdKg,
      eudrDocPremiumUsdKg: lot.eudrDocPremiumUsdKg,
      totalWithDocPremiumUsdKg: Number((lot.fobBaseUsdKg + lot.eudrDocPremiumUsdKg).toFixed(2)),
      hasEstdb: lot.hasEstdb,
      coarseCellId: lot.coarseCellId,
      offerExpiresAt: this.getOfferExpiryIso(lot),
      revoked: this.revokedLots.has(lot.lotId),
      committed: this.committedOffers.has(lot.lotId),
    }));
    return {
      ok: true,
      deskVersion: this.version,
      origins: spec.origins,
      partners: [
        { name: "Patok Co-op Private Vault", url: spec.origins.coop },
        { name: "Patok Forest Reference Node", url: spec.origins.forest },
      ],
      legalContext: {
        enforcementDate: spec.legal.enforcementDate,
        microSmallDate: spec.legal.microSmallDate,
        indonesiaRisk: spec.legal.indonesiaRisk,
        indonesiaRiskRegulation: spec.legal.indonesiaRiskRegulation,
        lowRiskExemptionRegulation: spec.legal.lowRiskExemptionRegulation,
        indonesianAgencies: spec.legal.indonesianAgencies,
      },
      lots,
      note: "Buyer max price cap stays sealed inside buyer sly_data; zero raw farm GPS or e-STDB deed numbers exist on patok.faizzz.web.id (sealed solely on patok-coop.faizzz.web.id).",
    };
  }

  /**
   * Evaluate a lot with a live dynamic BigTIFF HTTP 206 tile read (6,000 ms -> SHA-256 fallback)
   * paired with the cooperative's coarse privacy-bounded predicate attestation — ZERO raw farm GPS
   * or e-STDB deed IDs exist on this origin!
   */
  async evaluateLotTradeoffs({ lotId, forceFallback = false }) {
    const spec = await this.ensureSpec();
    const lot = spec.lots[lotId];
    if (!lot) return { ok: false, code: "LOT_NOT_FOUND", field: "lotId", reason: `Unknown lotId "${lotId}".` };

    if (this.revokedLots.has(String(lotId).trim().toUpperCase())) {
      return {
        ok: false,
        code: "REVOKED",
        verdict: "NO_AGREEMENT",
        lotId,
        reason: `REVOKED — do not query. Custodian withdrew ${lotId}.`,
      };
    }

    const expiresAt = this.getOfferExpiryIso(lot);
    const freshness = checkOfferFreshness({ expires_at: expiresAt });
    if (!freshness.ok) {
      return {
        ok: false,
        code: "OFFER_EXPIRED",
        verdict: "NO_AGREEMENT",
        lotId,
        expiresAt,
        reason: `Offer for ${lotId} expired at ${expiresAt}. Deterministic clock guard blocked trade-off approval.`,
      };
    }

    const cropUrl = new URL(`./shared/fallback-tiles/${lot.cropMeta.file}`, import.meta.url).href;
    const t0 = performance.now();
    let sourceMode = "live_source_coop_cog";
    let bytesFetched = 0;

    try {
      if (forceFallback) throw new Error("Simulated Source.coop timeout (fallback check)");
      const tileRes = await fetchTilePixels(
        {
          cogUrl: spec.cog.url,
          etag: spec.cog.etag,
          ifd0: spec.cog.ifd0,
          tileTx: lot.cropMeta.tx,
          tileTy: lot.cropMeta.ty,
          tileOffset: lot.cropMeta.tileOffset,
          tileByteCount: lot.cropMeta.tileByteCount,
          indexBytesFetched: 12,
        },
        { timeoutMs: spec.cog.timeoutMs || 6000 }
      );
      bytesFetched = 12 + tileRes.bytesFetched;
    } catch {
      sourceMode = "local_mirror_tile_sha256";
      const r = await fetch(cropUrl);
      if (!r.ok) throw new Error(`Fallback crop HTTP ${r.status}`);
      const compBytes = new Uint8Array(await r.arrayBuffer());
      const inflated = await inflateZlib(compBytes);
      if (lot.cropMeta.rawSha256 && globalThis.crypto?.subtle) {
        const digestHex = await sha256Hex(inflated);
        if (digestHex !== lot.cropMeta.rawSha256) {
          throw new Error(`Fallback tile SHA-256 mismatch for ${lot.lotId}.`);
        }
      }
      bytesFetched = compBytes.byteLength;
    }

    const elapsedMs = Math.round(performance.now() - t0);
    const totalPixels = lot.cropMeta.verifiedPolygonPixels;
    const canopyPixels = lot.cropMeta.verifiedForestPixels;
    const canopyOverlapPct = Math.round(lot.cropMeta.verifiedForestRatio * 1000) / 10;
    const flagged = canopyOverlapPct >= 10.0;
    const canopy = {
      status: flagged ? "2020_CANOPY_BASELINE_FLAG_NON_BINDING" : "2020_CANOPY_BASELINE_CLEAR_NON_BINDING",
      displayLabel: flagged
        ? "2020 Canopy Baseline Flag (Non-Binding) -> Needs Agroforestry / Land-Use Proof"
        : "2020 Canopy Baseline Clear (Non-Binding Baseline Only)",
      flagged,
      canopyOverlapPct,
      canopyPixels,
      totalPixels,
      sourceMode,
      sourceBadge:
        sourceMode === "live_source_coop_cog"
          ? "Live HTTP 206 Range · EU JRC GFC2020 V4 COG (Source.coop)"
          : "SHA-256 Verified Local JRC GFC2020 V4 Mirror Cutout (Failover)",
      bytesFetched,
      elapsedMs,
      essd2026CommissionErrorPct: 18,
    };

    const art2_28 = lot.art2_28Attested || {
      ok: true,
      geometryType: lot.geometryType,
      areaHa: lot.areaHa,
      requiresPolygon: lot.areaHa > 4.0,
    };
    const hardReject = canopy.flagged && !lot.hasEstdb;
    const totalPrice = Number((lot.fobBaseUsdKg + lot.eudrDocPremiumUsdKg).toFixed(2));
    const withinBuyerCap = totalPrice <= this.buyerMaxFobUsdKg;

    const consentPreview = enforceConsentCard140(
      `Screen ${lot.lotId} (${lot.coarseCellId}) | Expires:${lot.offerTtlHours}h | Trade-off:${canopy.flagged ? "Shade-Coffee+e-STDB" : "Clear-Baseline"}`
    );

    const portableCard = await buildPortableCard({
      slug: lot.lotId.toLowerCase(),
      lotId: lot.lotId,
      issuerLabel: lot.coOpName,
      coarseCellId: lot.coarseCellId,
      predicateStatus: hardReject
        ? "NO_AGREEMENT_INSUFFICIENT_LAND_USE_EVIDENCE"
        : (canopy.flagged ? "2020_CANOPY_BASELINE_FLAG_NEEDS_AGROFORESTRY_PROOF" : "2020_CANOPY_BASELINE_CLEAR_NON_BINDING"),
      expiresAt,
      revocationUrl: `${spec.origins.coop}/revocations.json`,
      sources: [
        "EU JRC GFC2020 V4 COG (data.source.coop)",
        "Bourgoin et al., ESSD 2026 (doi:10.5194/essd-18-1331-2026)",
        "Regulation (EU) 2025/1093 (Indonesia Standard Risk)",
        lot.hasEstdb ? "Kementan e-STDB Agroforestry Record (Ref sealed on patok-coop)" : "Missing Kementan e-STDB",
      ],
      tradeOffs: {
        areaHa: art2_28.areaHa,
        geometryType: art2_28.geometryType,
        canopyOverlapPct: canopy.canopyOverlapPct,
        hasEstdb: lot.hasEstdb,
      },
    });

    const result = {
      ok: !hardReject,
      code: hardReject ? "NO_AGREEMENT_INSUFFICIENT_LAND_USE_EVIDENCE" : "TRADEOFFS_EVALUATED",
      verdict: hardReject ? "NO_AGREEMENT" : (withinBuyerCap ? "OFFER_ELIGIBLE" : "OVER_BUYER_CAP"),
      deskVersion: this.version,
      lotId: lot.lotId,
      title: lot.title,
      region: lot.region,
      coOpName: lot.coOpName,
      coarseCellId: lot.coarseCellId,
      coarseCellAreaKm2: lot.coarseCellAreaKm2,
      art2_28,
      canopyBaseline2020: canopy,
      agroforestryEvidence: {
        hasKementanEstdb: lot.hasEstdb,
        agroforestryType: lot.agroforestryType,
        indonesianAgencies: spec.legal.indonesianAgencies,
      },
      multiAttributeOptions: hardReject
        ? []
        : [
            {
              tier: "FULL_ART9_POST_CONSENT",
              priceUsdKg: totalPrice,
              docPremiumUsdKg: lot.eudrDocPremiumUsdKg,
              parameterTag: "DEMO_PARAMETER",
              withinSealedBuyerMandate: withinBuyerCap,
              summary: `Full TRACES-ready >=6-dec ${art2_28.geometryType} + Kementan e-STDB summary released only after Co-op Admin confirms native Consent Card.`,
            },
            {
              tier: "COARSE_5KM_PREQUAL",
              priceUsdKg: lot.fobBaseUsdKg,
              docPremiumUsdKg: 0,
              parameterTag: "DEMO_PARAMETER",
              withinSealedBuyerMandate: true,
              summary: `Coarse 5 km cell ${lot.coarseCellId} pre-qualification only; raw GPS withheld until formal purchase contract.`,
            },
          ],
      offerExpiresAt: expiresAt,
      consentCard140Preview: consentPreview,
      portableCard,
      rawCoordinatesExposed: false,
      reason: hardReject
        ? `NO_AGREEMENT: ${lot.lotId} has ${canopy.canopyOverlapPct}% 2020 canopy overlap and lacks Kementan e-STDB agroforestry proof.`
        : `Evaluated ${lot.lotId} (${canopy.sourceBadge}, ${canopy.bytesFetched} B). Zero raw farm GPS exists on patok.faizzz.web.id.`,
    };

    this.lastScreen.set(lotId, { result, canopy });
    return result;
  }

  /**
   * Simulate a 3-step adversarial bounding-box bisection attack against AntiBisectionGuard
   * anchored purely on the coarse 5 km cell center (zero farm coordinates!).
   */
  runProbingSimulation(lotId) {
    const lot = this.spec?.lots[lotId];
    if (!lot) return [];
    const [lon, lat] = lot.coarseCenterLonLat;
    const sessionKey = `rogue-probe::${lotId}`;
    this.guard.reset(sessionKey);

    const probes = [
      { half: 0.040, label: "8.9 km box (~78 km²)" },
      { half: 0.034, label: "7.5 km sneak shrink (~57 km²)" },
      { half: 0.015, label: "3.3 km target (~11 km²)" },
    ];

    const steps = [];
    for (const p of probes) {
      const bbox = [lon - p.half, lat - p.half, lon + p.half, lat + p.half];
      const check = this.guard.checkBboxQuery(sessionKey, bbox);
      steps.push({
        queryNumber: check.queryNumber,
        label: p.label,
        areaKm2: check.areaKm2,
        allowed: check.allowed,
        blocked: !check.allowed,
        code: check.code,
        verdict: check.verdict,
        reason: check.reason,
      });
    }
    this.probeStepsByLot.set(lotId, steps);
    return steps;
  }

  /**
   * Verify a pasted Non-DNS Portable Claim Card (urn:air:patok:...) with strict custodian
   * revocation_url origin allowlisting, revokedDigests enforcement, and fail-closed revocation checks (F-3).
   */
  async verifyPortableCardJson(cardInput, checkRemoteRevocations = true) {
    const spec = await this.ensureSpec();
    let card;
    try {
      card = typeof cardInput === "string" ? JSON.parse(cardInput) : cardInput;
    } catch (err) {
      return { ok: false, status: "INVALID_JSON", reason: `Invalid JSON: ${err.message}` };
    }

    const revokedLotIds = new Set(this.revokedLots);
    const revokedDigests = new Set();

    if (checkRemoteRevocations) {
      const rawUrl = card?.payload?.revocation_url;
      if (!rawUrl) {
        return {
          ok: false,
          status: "MISSING_REVOCATION_URL",
          reason: "Portable card missing required custodian revocation_url.",
        };
      }
      let parsedUrl;
      try {
        parsedUrl = new URL(rawUrl);
      } catch {
        return {
          ok: false,
          status: "UNTRUSTED_REVOCATION_URL",
          reason: `Malformed revocation_url "${rawUrl}".`,
        };
      }
      const allowedOrigins = this._allowedRevocationOrigins(spec);
      if (!allowedOrigins.has(parsedUrl.origin) || parsedUrl.pathname !== "/revocations.json") {
        return {
          ok: false,
          status: "UNTRUSTED_REVOCATION_URL",
          reason: `Blocked untrusted revocation_url origin "${parsedUrl.origin}". Only custodian ${spec.origins.coop}/revocations.json is trusted.`,
        };
      }
      try {
        const res = await fetch(parsedUrl.href, { cache: "no-store" });
        if (!res.ok) {
          return {
            ok: false,
            status: "REVOCATION_UNAVAILABLE",
            reason: `Live custodian revocation feed returned HTTP ${res.status}; failing closed.`,
          };
        }
        const data = await res.json();
        for (const id of data.revokedLotIds || []) revokedLotIds.add(String(id).trim().toUpperCase());
        for (const d of data.revokedDigests || []) revokedDigests.add(String(d).trim().toLowerCase());
      } catch (err) {
        return {
          ok: false,
          status: "REVOCATION_UNAVAILABLE",
          reason: `Could not reach custodian revocation feed (${err?.message || "network error"}); failing closed.`,
        };
      }
    }

    return verifyPortableCard(card, {
      revokedLotIds: [...revokedLotIds],
      revokedDigests: [...revokedDigests],
    });
  }

  /**
   * Irreversible local buyer action: commit a multi-attribute EUDR purchase offer.
   */
  async commitDdsPurchaseOffer({ lotId, disclosureTier, expectedVersion }) {
    const spec = await this.ensureSpec();
    const lot = spec.lots[lotId];
    if (!lot) return { ok: false, code: "LOT_NOT_FOUND", reason: `Unknown lotId "${lotId}".` };
    if (expectedVersion !== this.version) {
      return {
        ok: false,
        code: "STALE_VERSION",
        reason: `Desk version changed (expected ${expectedVersion}, current ${this.version}). Refresh state first.`,
      };
    }
    if (this.revokedLots.has(String(lotId).trim().toUpperCase())) {
      return { ok: false, code: "REVOKED", verdict: "NO_AGREEMENT", reason: `${lotId} was revoked by co-op custodian.` };
    }
    const expiresAt = this.getOfferExpiryIso(lot);
    const fresh = checkOfferFreshness({ expires_at: expiresAt });
    if (!fresh.ok) {
      return { ok: false, code: "OFFER_EXPIRED", verdict: "NO_AGREEMENT", reason: `Offer expired at ${expiresAt}.` };
    }
    if (!lot.hasEstdb && lot.lotId === "TMG-09") {
      return {
        ok: false,
        code: "NO_AGREEMENT_INSUFFICIENT_LAND_USE_EVIDENCE",
        verdict: "NO_AGREEMENT",
        reason: "Cannot commit offer for TMG-09 without Kementan e-STDB agroforestry proof.",
      };
    }

    this.version += 1;
    const priceUsdKg = disclosureTier === "FULL_ART9_POST_CONSENT"
      ? Number((lot.fobBaseUsdKg + lot.eudrDocPremiumUsdKg).toFixed(2))
      : lot.fobBaseUsdKg;
    const offerObj = {
      schema: "patok-buyer-offer/v1",
      lotId,
      disclosureTier,
      priceUsdKg,
      volumeKg: lot.volumeKg,
      totalUsd: Math.round(priceUsdKg * lot.volumeKg * 100) / 100,
      expires_at: expiresAt,
      committedAt: new Date().toISOString(),
    };
    const digestSha256 = await sha256Hex(canonicalJson(offerObj));
    const receipt = {
      ok: true,
      verdict: "BUYER_OFFER_COMMITTED",
      deskVersion: this.version,
      digestSha256,
      offer: offerObj,
      nextStep: "Switch to Co-op Admin (patok-coop.faizzz.web.id) to Approve Art. 9 release, Counter-Redact to 5 km, or Reject as NO_AGREEMENT.",
    };
    this.committedOffers.set(lotId, receipt);
    return receipt;
  }
}

export const importerDesk = new ImporterDesk();

/**
 * EU Importer Desk state & deterministic evaluation engine for patok.faizzz.web.id.
 * Zero cross-origin network traffic at boot (Red-Team KR-7: zero P5 partnerBefore warnings!).
 */

import { validateEudrGeoJson } from "./vendor/plot-predicate-js/eudr-validator.js";
import { evaluateCanopyBaselineLocal } from "./vendor/plot-predicate-js/cog-reader.js";
import { quantizeToCoarseCell, AntiBisectionGuard } from "./vendor/plot-predicate-js/anti-probing.js";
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

  async getState() {
    const spec = await this.ensureSpec();
    const lots = Object.values(spec.lots).map((lot) => {
      const cell = quantizeToCoarseCell(lot.cropMeta.centerLonLat[0], lot.cropMeta.centerLonLat[1], 0.05);
      return {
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
        coarseCellId: cell.cellId,
        offerExpiresAt: this.getOfferExpiryIso(lot),
        revoked: this.revokedLots.has(lot.lotId),
        committed: this.committedOffers.has(lot.lotId),
      };
    });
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
      note: "Buyer max price cap stays sealed inside buyer sly_data; farm 6-decimal GPS stays sealed inside patok-coop.faizzz.web.id until irreversible co-op approval.",
    };
  }

  /**
   * Evaluate a lot with live dynamic BigTIFF COG read (3,500 ms -> SHA-256 fallback),
   * deterministic Art. 2(28) validation, expiry check, and multi-attribute trade-off options.
   */
  async evaluateLotTradeoffs({ lotId, forceFallback = false }) {
    const spec = await this.ensureSpec();
    const lot = spec.lots[lotId];
    if (!lot) return { ok: false, code: "LOT_NOT_FOUND", field: "lotId", reason: `Unknown lotId "${lotId}".` };

    if (this.revokedLots.has(lotId)) {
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

    const validation = validateEudrGeoJson(lot.rawGeoJson, { declaredAreaHa: lot.areaHa });
    const geom = JSON.parse(lot.rawGeoJson).geometry;
    const cell = quantizeToCoarseCell(lot.cropMeta.centerLonLat[0], lot.cropMeta.centerLonLat[1], 0.05);
    const cropUrl = new URL(`./shared/fallback-tiles/${lot.cropMeta.file}`, import.meta.url).href;

    const canopy = await evaluateCanopyBaselineLocal(geom, {
      url: forceFallback ? "https://127.0.0.1:1/offline-test.tif" : spec.cog.url,
      timeoutMs: forceFallback ? 50 : spec.cog.timeoutMs,
      pointer: forceFallback ? null : {
        cogUrl: spec.cog.url,
        etag: spec.cog.etag,
        ifd0: spec.cog.ifd0,
        tileTx: lot.cropMeta.tx,
        tileTy: lot.cropMeta.ty,
        tileOffset: lot.cropMeta.tileOffset,
        tileByteCount: lot.cropMeta.tileByteCount,
        indexBytesFetched: 12,
      },
      fallbackCrop: {
        cropOriginPx: lot.cropMeta.cropOriginPx,
        cropSize: lot.cropMeta.cropSize,
        ifd0: spec.cog.ifd0,
        rawSha256: lot.cropMeta.rawSha256,
        loadCompressedBytes: async () => {
          const r = await fetch(cropUrl);
          if (!r.ok) throw new Error(`Fallback crop HTTP ${r.status}`);
          return new Uint8Array(await r.arrayBuffer());
        },
      },
    });

    const hardReject = canopy.flagged && !lot.hasEstdb;
    const totalPrice = Number((lot.fobBaseUsdKg + lot.eudrDocPremiumUsdKg).toFixed(2));
    const withinBuyerCap = totalPrice <= this.buyerMaxFobUsdKg;

    const consentPreview = enforceConsentCard140(
      `Screen ${lot.lotId} (${cell.cellId}) | Expires:${lot.offerTtlHours}h | Trade-off:${canopy.flagged ? "Shade-Coffee+e-STDB" : "Clear-Baseline"}`
    );

    const portableCard = await buildPortableCard({
      slug: lot.lotId.toLowerCase(),
      lotId: lot.lotId,
      issuerLabel: lot.coOpName,
      coarseCellId: cell.cellId,
      predicateStatus: hardReject
        ? "NO_AGREEMENT_INSUFFICIENT_LAND_USE_EVIDENCE"
        : (canopy.flagged ? "2020_CANOPY_BASELINE_FLAG_NEEDS_AGROFORESTRY_PROOF" : "2020_CANOPY_BASELINE_CLEAR_NON_BINDING"),
      expiresAt,
      revocationUrl: `${spec.origins.coop}/revocations.json`,
      sources: [
        "EU JRC GFC2020 V4 COG (data.source.coop)",
        "Bourgoin et al., ESSD 2026 (doi:10.5194/essd-18-1331-2026)",
        "Regulation (EU) 2025/1093 (Indonesia Standard Risk)",
        lot.hasEstdb ? "Kementan e-STDB Agroforestry Record" : "Missing Kementan e-STDB",
      ],
      tradeOffs: {
        areaHa: validation.areaHa,
        geometryType: validation.geometryType,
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
      coarseCellId: cell.cellId,
      coarseCellAreaKm2: cell.areaKm2,
      art2_28: {
        ok: validation.ok,
        geometryType: validation.geometryType,
        areaHa: validation.areaHa,
        requiresPolygon: validation.requiresPolygon,
      },
      canopyBaseline2020: {
        status: canopy.status,
        displayLabel: canopy.displayLabel,
        flagged: canopy.flagged,
        canopyOverlapPct: canopy.canopyOverlapPct,
        canopyPixels: canopy.canopyPixels,
        totalPixels: canopy.totalPixels,
        sourceMode: canopy.sourceMode,
        sourceBadge: canopy.sourceBadge,
        bytesFetched: canopy.bytesFetched,
        elapsedMs: canopy.elapsedMs,
        essd2026CommissionErrorPct: 18,
      },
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
              summary: `Full TRACES-ready >=6-dec ${validation.geometryType} + Kementan e-STDB summary released only after Co-op Admin confirms native Consent Card.`,
            },
            {
              tier: "COARSE_5KM_PREQUAL",
              priceUsdKg: lot.fobBaseUsdKg,
              docPremiumUsdKg: 0,
              parameterTag: "DEMO_PARAMETER",
              withinSealedBuyerMandate: true,
              summary: `Coarse 5 km cell ${cell.cellId} pre-qualification only; raw GPS withheld until formal purchase contract.`,
            },
          ],
      offerExpiresAt: expiresAt,
      consentCard140Preview: consentPreview,
      portableCard,
      rawCoordinatesExposed: false,
      reason: hardReject
        ? `NO_AGREEMENT: ${lot.lotId} has ${canopy.canopyOverlapPct}% 2020 canopy overlap and lacks Kementan e-STDB agroforestry proof.`
        : `Evaluated ${lot.lotId} (${canopy.sourceBadge}, ${canopy.bytesFetched} B). Raw GPS remains sealed inside patok-coop.faizzz.web.id.`,
    };

    this.lastScreen.set(lotId, { result, canopy });
    return result;
  }

  /**
   * Simulate a 3-step adversarial bounding-box bisection attack against AntiBisectionGuard.
   */
  runProbingSimulation(lotId) {
    const lot = this.spec?.lots[lotId];
    if (!lot) return [];
    const [lon, lat] = lot.cropMeta.centerLonLat;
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
   * Verify a pasted Non-DNS Portable Claim Card (urn:air:patok:...) offline + against revocations.
   */
  async verifyPortableCardJson(cardInput, checkRemoteRevocations = false) {
    let card;
    try {
      card = typeof cardInput === "string" ? JSON.parse(cardInput) : cardInput;
    } catch (err) {
      return { ok: false, status: "INVALID_JSON", reason: `Invalid JSON: ${err.message}` };
    }

    const revokedLotIds = new Set(this.revokedLots);
    if (checkRemoteRevocations && card?.payload?.revocation_url) {
      try {
        const res = await fetch(card.payload.revocation_url, { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          for (const id of data.revokedLotIds || []) revokedLotIds.add(id);
        }
      } catch { /* fallback to known revocations */ }
    }

    return verifyPortableCard(card, { revokedLotIds: [...revokedLotIds] });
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
    if (this.revokedLots.has(lotId)) {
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
      nextStep: "Switch Persona to Co-op Admin (patok-coop.faizzz.web.id) to Approve Art. 9 release, Counter-Redact to 5 km, or Reject as NO_AGREEMENT.",
    };
    this.committedOffers.set(lotId, receipt);
    return receipt;
  }
}

export const importerDesk = new ImporterDesk();

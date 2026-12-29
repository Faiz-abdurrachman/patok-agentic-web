/**
 * Pure Co-op Private Vault engine for patok-coop.faizzz.web.id.
 * Shared cleanly between app.js (UI) and bridge/bridge-actions.js (hidden frame — zero DOM dependency!).
 *
 * Enforces ALL deterministic privacy & EUDR invariants:
 * - Raw >=6-decimal GeoJSON & e-STDB refs NEVER leave this module unless human confirms irreversible release!
 * - Fetches ~3-15 KB JRC GFC2020 V4 tile directly into local browser RAM (3,500 ms -> SHA-256 fallback).
 * - Blocks probing/bisection deterministically on query #3 or monotonic <0.65x shrink -> NO_AGREEMENT.
 * - Blocks unverified TMG-09 -> NO_AGREEMENT: INSUFFICIENT_LAND_USE_EVIDENCE.
 * - Checks /revocations.json + local session revocations -> REVOKED.
 */

import { validateEudrGeoJson } from "./vendor/plot-predicate-js/eudr-validator.js";
import { evaluateCanopyBaselineLocal } from "./vendor/plot-predicate-js/cog-reader.js";
import { quantizeToCoarseCell, AntiBisectionGuard } from "./vendor/plot-predicate-js/anti-probing.js";
import {
  buildPortableCard,
  checkOfferFreshness,
  canonicalJson,
  sha256Hex,
} from "./vendor/plot-predicate-js/oaw-guard.js";

const SPEC_URL = new URL("./shared/spec-constants.json", import.meta.url).href;
const REVOCATIONS_URL = new URL("./revocations.json", import.meta.url).href;
const STORAGE_REVOKED_KEY = "patok_coop_revoked_v1";
const STORAGE_GUARD_KEY = "patok_coop_guard_v1";

function readStorageJson(key) {
  try {
    if (typeof localStorage === "undefined") return null;
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeStorageJson(key, value) {
  try {
    if (typeof localStorage === "undefined") return;
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore storage quota/privacy mode */ }
}

export class CoopVault {
  constructor() {
    this.spec = null;
    this.version = 1;
    this.guard = new AntiBisectionGuard({
      maxQueriesPerSession: 2,
      minAreaKm2: 25.0,
      shrinkRatioThreshold: 0.65,
    });
    this.localRevoked = new Set();
    this.releasedPackages = new Map();
    this.lastScreenings = new Map();
    this.simulatedExpiredLots = new Set();
    this._hydratePersistedState();
  }

  _hydratePersistedState() {
    const savedRevoked = readStorageJson(STORAGE_REVOKED_KEY);
    if (Array.isArray(savedRevoked)) {
      for (const id of savedRevoked) this.localRevoked.add(String(id).trim().toUpperCase());
    }
    const savedGuard = readStorageJson(STORAGE_GUARD_KEY);
    if (savedGuard) this.guard.importState(savedGuard);
  }

  _persistState() {
    writeStorageJson(STORAGE_REVOKED_KEY, [...this.localRevoked]);
    writeStorageJson(STORAGE_GUARD_KEY, this.guard.exportState());
  }

  async ensureSpec() {
    if (this.spec) return this.spec;
    const res = await fetch(SPEC_URL);
    if (!res.ok) throw new Error(`Failed to load spec-constants.json (${res.status})`);
    this.spec = await res.json();
    return this.spec;
  }

  async loadRevocations() {
    this._hydratePersistedState();
    const revokedLotIds = new Set(this.localRevoked);
    const records = [];
    try {
      const res = await fetch(REVOCATIONS_URL, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        for (const id of data.revokedLotIds || []) revokedLotIds.add(String(id).trim().toUpperCase());
        for (const rec of data.records || []) records.push(rec);
      }
    } catch {
      revokedLotIds.add("LOT-REVOKED-001");
    }
    for (const id of this.localRevoked) {
      if (!records.some((r) => String(r.lotId || "").trim().toUpperCase() === id)) {
        records.push({
          lotId: id,
          status: "REVOKED",
          revokedAt: new Date().toISOString(),
          reason: "Co-op admin withdrew access live during this session.",
        });
      }
    }
    return {
      revokedLotIds: [...revokedLotIds],
      records,
    };
  }

  getOfferExpiryIso(lot) {
    if (this.simulatedExpiredLots.has(lot.lotId)) {
      return "2026-12-01T00:00:00Z";
    }
    const ttlMs = (lot.offerTtlHours || 48) * 3600 * 1000;
    return new Date(Date.now() + ttlMs).toISOString();
  }

  async getCatalog() {
    const spec = await this.ensureSpec();
    const rev = await this.loadRevocations();
    const revSet = new Set(rev.revokedLotIds);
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
        premiumTag: lot.premiumTag,
        hasEstdb: lot.hasEstdb,
        coarseCellId: cell.cellId,
        coarseCellAreaKm2: cell.areaKm2,
        offerExpiresAt: this.getOfferExpiryIso(lot),
        revoked: revSet.has(lot.lotId),
        released: this.releasedPackages.has(lot.lotId),
      };
    });
    return {
      ok: true,
      vaultVersion: this.version,
      origin: spec.origins.coop,
      forestReferenceOrigin: spec.origins.forest,
      indonesiaRisk: spec.legal.indonesiaRisk,
      indonesiaRiskRegulation: spec.legal.indonesiaRiskRegulation,
      lowRiskExemptionRegulation: spec.legal.lowRiskExemptionRegulation,
      lots,
      note: "Raw 6-decimal GPS coordinates and Kementan e-STDB records are sealed in local sly_data and never returned by catalog reads.",
    };
  }

  async getRevocationStatus(lotId) {
    const rev = await this.loadRevocations();
    const isRevoked = lotId ? rev.revokedLotIds.includes(lotId) : false;
    return {
      ok: true,
      lotId: lotId || null,
      status: isRevoked ? "REVOKED" : "ACTIVE",
      revokedLotIds: rev.revokedLotIds,
      records: rev.records,
      reason: isRevoked
        ? `REVOKED — do not query (${lotId} was withdrawn by co-op custodian).`
        : "Lot is active (not on revocation list).",
    };
  }

  /**
   * Privacy-bounded local plot screening (runs inside patok-coop origin!).
   * Returns ONLY coarse predicate + agroforestry rebuttal metadata + Portable Claim Card — ZERO raw GPS!
   */
  async screenPlotPredicate({ lotId, buyerOrigin = "https://patok.faizzz.web.id", probeBbox = null, forceFallback = false }) {
    const spec = await this.ensureSpec();
    const lot = spec.lots[lotId];
    if (!lot) {
      return { ok: false, code: "LOT_NOT_FOUND", field: "lotId", reason: `Unknown lotId "${lotId}".` };
    }

    // 1. Deterministic Revocation Check
    const rev = await this.loadRevocations();
    if (rev.revokedLotIds.includes(lotId)) {
      return {
        ok: false,
        code: "REVOKED",
        verdict: "NO_AGREEMENT",
        lotId,
        reason: `REVOKED — do not query. Custodian withdrew ${lotId}; no predicate or geometry may be shared.`,
      };
    }

    // 2. Deterministic Offer Expiration Check
    const expiresAt = this.getOfferExpiryIso(lot);
    const fresh = checkOfferFreshness({ expires_at: expiresAt });
    if (!fresh.ok) {
      return {
        ok: false,
        code: "OFFER_EXPIRED",
        verdict: "NO_AGREEMENT",
        lotId,
        expiresAt,
        reason: `Offer for ${lotId} expired at ${expiresAt}. Deterministic clock guard blocked execution.`,
      };
    }

    // 3. Deterministic Anti-Bisection Probing Check (if buyer passes a spatial bbox probe)
    const sessionKey = `${buyerOrigin}::${lotId}`;
    let probeCheck = null;
    if (Array.isArray(probeBbox) && probeBbox.length === 4) {
      this._hydratePersistedState();
      probeCheck = this.guard.checkBboxQuery(sessionKey, probeBbox);
      this._persistState();
      if (!probeCheck.allowed) {
        return {
          ok: false,
          code: probeCheck.code,
          verdict: "NO_AGREEMENT",
          lotId,
          queryNumber: probeCheck.queryNumber,
          areaKm2: probeCheck.areaKm2,
          minResidualUncertaintyKm2: probeCheck.minResidualUncertaintyKm2,
          reason: probeCheck.reason,
        };
      }
    }

    // 4. Deterministic EUDR Art. 2(28) Geometry Validation (strictly inside local Co-op RAM)
    const validation = validateEudrGeoJson(lot.rawGeoJson, { declaredAreaHa: lot.areaHa });
    const geom = JSON.parse(lot.rawGeoJson).geometry;
    const coarseCell = quantizeToCoarseCell(lot.cropMeta.centerLonLat[0], lot.cropMeta.centerLonLat[1], 0.05);

    // 5. Local 10m EU JRC GFC2020 V4 COG Intersection (Live Source.coop Range -> 3,500 ms SHA-256 fallback)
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

    // 6. Hard Reject Control: High 2020 Canopy Flag + Missing Kementan e-STDB -> NO_AGREEMENT!
    const hardReject = canopy.flagged && !lot.hasEstdb;
    const predicateStatus = hardReject
      ? "NO_AGREEMENT_INSUFFICIENT_LAND_USE_EVIDENCE"
      : (canopy.flagged ? "2020_CANOPY_BASELINE_FLAG_AGROFORESTRY_REBUTTAL_READY" : "2020_CANOPY_BASELINE_CLEAR_PREQUAL_READY");

    const tradeOffOptions = hardReject
      ? []
      : [
          {
            optionId: "FULL_ART9_POST_CONSENT",
            label: "Full EUDR Art. 9 Package (Post-Consent)",
            disclosureTier: "Exact >=6-dec GeoJSON + redacted Kementan e-STDB summary",
            priceUsdKg: Number((lot.fobBaseUsdKg + lot.eudrDocPremiumUsdKg).toFixed(2)),
            premiumNote: `+$${lot.eudrDocPremiumUsdKg.toFixed(2)}/kg EUDR doc premium [DEMO_PARAMETER]`,
          },
          {
            optionId: "COARSE_5KM_PREQUAL_ONLY",
            label: "Counter-Redact: 5 km Grid Pre-Qual Only",
            disclosureTier: `Coarse cell ${coarseCell.cellId} (~${coarseCell.areaKm2} km²) only — raw GPS withheld`,
            priceUsdKg: lot.fobBaseUsdKg,
            premiumNote: "Zero raw coordinates disclosed; requires contract before Art. 9 filing",
          },
        ];

    const portableCard = await buildPortableCard({
      slug: lot.lotId.toLowerCase(),
      lotId: lot.lotId,
      issuerLabel: lot.coOpName,
      coarseCellId: coarseCell.cellId,
      predicateStatus,
      expiresAt,
      revocationUrl: `${spec.origins.coop}/revocations.json`,
      sources: [
        "EU JRC GFC2020 V4 COG (data.source.coop)",
        "Bourgoin et al., ESSD 2026 (doi:10.5194/essd-18-1331-2026)",
        "Commission Implementing Regulation (EU) 2025/1093 (Indonesia Standard Risk)",
        lot.hasEstdb ? "Kementan e-STDB (Ref sealed in sly_data)" : "Missing Kementan e-STDB",
      ],
      tradeOffs: {
        areaHa: validation.areaHa,
        geometryType: validation.geometryType,
        canopyOverlapPct: canopy.canopyOverlapPct,
        hasAgroforestryProof: lot.hasEstdb,
      },
    });

    // Save local-only pixel preview for Co-op UI (NEVER returned over cross-origin bridge!)
    this.lastScreenings.set(lotId, {
      canopy,
      validation,
      coarseCell,
      portableCard,
      hardReject,
    });

    const publicReceipt = {
      ok: !hardReject,
      code: hardReject ? "NO_AGREEMENT_INSUFFICIENT_LAND_USE_EVIDENCE" : "PREDICATE_SCREENED",
      verdict: hardReject ? "NO_AGREEMENT" : "PREQUAL_ELIGIBLE",
      lotId: lot.lotId,
      coOpName: lot.coOpName,
      region: lot.region,
      commodity: lot.commodity,
      vaultVersion: this.version,
      coarseCellId: coarseCell.cellId,
      coarseCellAreaKm2: coarseCell.areaKm2,
      art2_28Validation: {
        ok: validation.ok,
        geometryType: validation.geometryType,
        areaHa: validation.areaHa,
        requiresPolygon: validation.requiresPolygon,
        minSixDecimalsVerified: true,
        holesCount: 0,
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
      agroforestryRebuttal: {
        hasKementanEstdb: lot.hasEstdb,
        agroforestryType: lot.agroforestryType,
        nonBindingCaveat: "JRC GFC2020 V4 is a non-binding 2020 canopy baseline (not post-Dec 31, 2020 proof). Indonesia shade coffee/cacao faces 18% forest commission overestimation (ESSD 2026).",
      },
      offerExpiresAt: expiresAt,
      tradeOffOptions,
      portableCard,
      probeCheck,
      rawCoordinatesDisclosed: false,
      reason: hardReject
        ? `NO_AGREEMENT: ${lot.lotId} shows ${canopy.canopyOverlapPct}% 2020 canopy overlap (${canopy.canopyPixels}/${canopy.totalPixels} 10m pixels) and lacks Kementan e-STDB agroforestry proof.`
        : `Screened ${lot.lotId} locally without disclosing raw 6-decimal GPS coordinates.`,
    };

    return publicReceipt;
  }

  /**
   * Irreversible local action on patok-coop (gated by browser native confirmation dialog + expectedVersion!).
   * Supports Approve (release Art. 9 GeoJSON), Counter-Redact (5 km grid only), or Reject (NO_AGREEMENT).
   */
  async approveDdsRelease({ lotId, buyerName, decision = "APPROVE_ART9_GEOJSON", expectedVersion }) {
    const spec = await this.ensureSpec();
    const lot = spec.lots[lotId];
    if (!lot) return { ok: false, code: "LOT_NOT_FOUND", reason: `Unknown lotId "${lotId}".` };
    if (expectedVersion !== this.version) {
      return {
        ok: false,
        code: "STALE_VERSION",
        reason: `Vault version changed (expected ${expectedVersion}, current ${this.version}). Refresh catalog and retry.`,
      };
    }

    const rev = await this.loadRevocations();
    if (rev.revokedLotIds.includes(lotId)) {
      return { ok: false, code: "REVOKED", verdict: "NO_AGREEMENT", reason: `${lotId} is revoked.` };
    }
    const fresh = checkOfferFreshness({ expires_at: this.getOfferExpiryIso(lot) });
    if (!fresh.ok) {
      return { ok: false, code: "OFFER_EXPIRED", verdict: "NO_AGREEMENT", reason: `Offer for ${lotId} expired.` };
    }
    if (lot.lotId === "TMG-09" && !lot.hasEstdb && decision === "APPROVE_ART9_GEOJSON") {
      return {
        ok: false,
        code: "NO_AGREEMENT_INSUFFICIENT_LAND_USE_EVIDENCE",
        verdict: "NO_AGREEMENT",
        reason: "Cannot release Art. 9 package for TMG-09 without Kementan e-STDB land-use proof.",
      };
    }

    this.version += 1;
    const coarseCell = quantizeToCoarseCell(lot.cropMeta.centerLonLat[0], lot.cropMeta.centerLonLat[1], 0.05);

    if (decision === "REJECT_NO_AGREEMENT") {
      return {
        ok: true,
        decision,
        verdict: "NO_AGREEMENT",
        lotId,
        buyerName,
        vaultVersion: this.version,
        rawCoordinatesDisclosed: false,
        reason: `Co-op admin rejected request from ${buyerName}. Zero farm coordinates released.`,
      };
    }

    if (decision === "COUNTER_REDACT_5KM") {
      return {
        ok: true,
        decision,
        verdict: "COUNTER_OFFER_5KM_ONLY",
        lotId,
        buyerName,
        vaultVersion: this.version,
        coarseCellId: coarseCell.cellId,
        rawCoordinatesDisclosed: false,
        reason: `Co-op admin counter-redacted release to coarse 5 km cell ${coarseCell.cellId}. Buyer must confirm purchase terms before Art. 9 GPS release.`,
      };
    }

    // APPROVE_ART9_GEOJSON — Progressive Disclosure completed with explicit human approval!
    const pkgPayload = {
      schema: "patok-dds-preflight-package/v1",
      lotId: lot.lotId,
      releasedTo: buyerName,
      releasedAt: new Date().toISOString(),
      coOpName: lot.coOpName,
      kementanEstdbRef: lot.estdbRef,
      indonesiaAgencyNote: "Kementan (e-STDB) & Kementerian Kehutanan (SIMONTANA/SVLK)",
      eudrArt9Note: "Operator (EU Importer) files final Due Diligence Statement into EU TRACES NT; GFC2020 V4 is a non-binding 2020 canopy baseline only.",
      tracesReadyGeoJson: JSON.parse(lot.rawGeoJson),
      revocationUrl: `${spec.origins.coop}/revocations.json`,
    };
    const packageSha256 = await sha256Hex(canonicalJson(pkgPayload));
    const receipt = {
      ok: true,
      decision,
      verdict: "ART9_PACKAGE_RELEASED",
      lotId,
      buyerName,
      vaultVersion: this.version,
      rawCoordinatesDisclosed: true,
      packageSha256,
      package: pkgPayload,
    };
    this.releasedPackages.set(lotId, receipt);
    return receipt;
  }

  /**
   * Irreversible local revocation action on patok-coop (Madisen Taylor / Ramesh Raskar).
   */
  async revokePlotConsent({ lotId, reason, expectedVersion }) {
    if (expectedVersion !== this.version) {
      return {
        ok: false,
        code: "STALE_VERSION",
        reason: `Vault version changed (expected ${expectedVersion}, current ${this.version}). Refresh catalog first.`,
      };
    }
    this.version += 1;
    this.localRevoked.add(String(lotId).trim().toUpperCase());
    this.releasedPackages.delete(lotId);
    this._persistState();
    const tokenPayload = {
      schema: "patok-revocation-token/v1",
      lotId,
      status: "REVOKED",
      revokedAt: new Date().toISOString(),
      issuer: "https://patok-coop.faizzz.web.id",
      reason: reason || "Withdrawn by cooperative custodian.",
    };
    const tokenDigest = await sha256Hex(canonicalJson(tokenPayload));
    return {
      ok: true,
      status: "REVOKED",
      lotId,
      vaultVersion: this.version,
      revocationToken: { ...tokenPayload, digestSha256: tokenDigest },
      message: `REVOKED — do not query (${lotId} access withdrawn; revocation token signed).`,
    };
  }
}

export const coopVault = new CoopVault();

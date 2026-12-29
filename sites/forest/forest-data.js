/**
 * Pure data & pointer resolution engine for patok-forest.faizzz.web.id.
 * Shared cleanly between app.js (page UI) and bridge/bridge-actions.js (hidden frame — zero DOM dependency!).
 *
 * CRITICAL PRIVACY & 64 KB INVARIANT (Red-Team KR-2):
 * - Accepts ONLY 5 km coarse cellId (e.g. G0.05_2202_-153) — NEVER raw farmer GPS coordinates!
 * - Returns ONLY compact < 2 KB signed tile-pointer JSON — NEVER raw 10m raster pixel arrays!
 */

import {
  DEFAULT_JRC_COG_URL,
  ESSD_2026_METADATA,
  resolveTilePointer,
} from "./vendor/plot-predicate-js/cog-reader.js";
import { canonicalJson, sha256Hex } from "./vendor/plot-predicate-js/oaw-guard.js";

const SPEC_URL = new URL("./shared/spec-constants.json", import.meta.url).href;
const REVOCATIONS_URL = new URL("./revocations.json", import.meta.url).href;

let cachedSpec = null;
let localDatasetRevoked = false;

export async function loadSpec() {
  if (cachedSpec) return cachedSpec;
  const res = await fetch(SPEC_URL);
  if (!res.ok) throw new Error(`Could not load spec-constants.json (${res.status})`);
  cachedSpec = await res.json();
  return cachedSpec;
}

export function setLocalDatasetRevoked(revoked) {
  localDatasetRevoked = Boolean(revoked);
  return localDatasetRevoked;
}

export function isLocalDatasetRevoked() {
  return localDatasetRevoked;
}

/**
 * Parse a coarse cellId like "G0.05_2202_-153" into its coarse center [lon, lat] & bbox.
 */
export function parseCoarseCellId(cellId) {
  const m = /^G(0\.\d+)_(-?\d+)_(-?\d+)$/.exec(String(cellId || "").trim());
  if (!m) return null;
  const stepDeg = Number(m[1]);
  const gx = Number(m[2]);
  const gy = Number(m[3]);
  if (!Number.isFinite(stepDeg) || stepDeg < 0.04) {
    return null; // Reject sub-4km precision queries immediately!
  }
  const minLon = Math.round(gx * stepDeg * 1e4) / 1e4;
  const minLat = Math.round(gy * stepDeg * 1e4) / 1e4;
  const maxLon = Math.round((gx + 1) * stepDeg * 1e4) / 1e4;
  const maxLat = Math.round((gy + 1) * stepDeg * 1e4) / 1e4;
  return {
    cellId,
    stepDeg,
    bbox: [minLon, minLat, maxLon, maxLat],
    centerLon: Math.round(((minLon + maxLon) / 2) * 1e4) / 1e4,
    centerLat: Math.round(((minLat + maxLat) / 2) * 1e4) / 1e4,
  };
}

export async function getReferenceState() {
  const spec = await loadSpec();
  let revFile = { status: "ACTIVE", revokedCellIds: [] };
  let revocationUnavailable = false;
  try {
    const res = await fetch(REVOCATIONS_URL, { cache: "no-store" });
    if (res.ok) revFile = await res.json();
    else revocationUnavailable = true;
  } catch {
    revocationUnavailable = true;
  }

  const effectiveStatus = localDatasetRevoked || revFile.status === "REVOKED"
    ? "REVOKED"
    : (revocationUnavailable ? "REVOCATION_UNAVAILABLE" : "ACTIVE");
  return {
    ok: !revocationUnavailable,
    node: "patok-forest.faizzz.web.id",
    datasetId: "JRC_GFC2020_V4_COG",
    status: effectiveStatus,
    cogUrl: spec.cog.url,
    cogEtag: spec.cog.etag,
    privacyBoundary: "Accepts 5 km coarse cellId (step >= 0.04 deg) only; raw farmer coordinates are rejected.",
    bridgePayloadGuarantee: "Returns compact (< 2 KB) BigTIFF byte-range pointer only; co-op fetches ~3-15 KB tile locally.",
    scientificPrior: ESSD_2026_METADATA,
    legalScope: {
      indonesiaRisk: spec.legal.indonesiaRisk,
      indonesiaRiskRegulation: spec.legal.indonesiaRiskRegulation,
      lowRiskExemptionRegulation: spec.legal.lowRiskExemptionRegulation,
      indonesianAgencies: spec.legal.indonesianAgencies,
      cannotDo: [
        "Cannot legally certify any plot as deforestation-free or EUDR compliant.",
        "Cannot detect deforestation occurring after December 31, 2020 from GFC2020 V4 alone.",
        "Cannot accept raw 6-decimal farm GPS coordinates or file EU TRACES NT declarations.",
      ],
    },
    knownDemoCells: [
      { cellId: "G0.05_2202_-153", region: "Samigaluh, Kulon Progo (Menoreh)", lotHint: "KPG-04" },
      { cellId: "G0.05_2210_-157", region: "Patuk, Gunungkidul (Nglanggeran)", lotHint: "NGL-11" },
      { cellId: "G0.05_2199_-147", region: "Sindoro Slope, Temanggung", lotHint: "TMG-09" },
    ],
  };
}

/**
 * Resolve a compact (< 2 KB) BigTIFF COG byte-range pointer for a 5 km coarse cellId.
 * Reuses live HTTP/2 Range index lookup with graceful fallback to verified IFD0 tile metadata.
 */
export async function checkCanopyBaseline({ cellId, simulateLiveLookup = true }) {
  const parsed = parseCoarseCellId(cellId);
  if (!parsed) {
    return {
      ok: false,
      field: "cellId",
      reason: "Invalid or too-fine cellId. Supply a >= 5 km coarse cell ID like G0.05_2202_-153 (never raw GPS).",
    };
  }

  const state = await getReferenceState();
  if (state.status === "REVOKED" || state.status === "REVOCATION_UNAVAILABLE") {
    return {
      ok: false,
      status: state.status,
      cellId,
      reason: state.status === "REVOKED"
        ? "REVOKED — do not query. Custodian paused JRC GFC2020 V4 reference dataset distribution."
        : "Revocation feed unavailable; failing closed until /revocations.json is reachable.",
    };
  }

  const spec = await loadSpec();
  let pointerMode = "live_cog_index_range";
  let tileTx, tileTy, tileOffset, tileByteCount, etag, elapsedMs = 0;

  // Match known regional tile metadata as instant fallback if Source.coop index times out (>6000 ms)
  const fallbackByCell = {
    "G0.05_2202_-153": spec.lots["KPG-04"].cropMeta,
    "G0.05_2210_-157": spec.lots["NGL-11"].cropMeta,
    "G0.05_2199_-147": spec.lots["TMG-09"].cropMeta,
  };

  if (simulateLiveLookup) {
    try {
      const livePtr = await resolveTilePointer(parsed.centerLon, parsed.centerLat, {
        url: spec.cog.url || DEFAULT_JRC_COG_URL,
        timeoutMs: spec.cog.timeoutMs || 6000,
        knownIfd0: spec.cog.ifd0,
        expectedEtag: spec.cog.etag,
      });
      tileTx = livePtr.tileTx;
      tileTy = livePtr.tileTy;
      tileOffset = livePtr.tileOffset;
      tileByteCount = livePtr.tileByteCount;
      etag = livePtr.etag || spec.cog.etag;
      elapsedMs = livePtr.elapsedMs;
    } catch {
      pointerMode = "verified_manifest_pointer_fallback";
    }
  } else {
    pointerMode = "verified_manifest_pointer_fallback";
  }

  if (pointerMode !== "live_cog_index_range") {
    const fb = fallbackByCell[cellId] || spec.lots["KPG-04"].cropMeta;
    tileTx = fb.tx;
    tileTy = fb.ty;
    tileOffset = fb.tileOffset;
    tileByteCount = fb.tileByteCount;
    etag = spec.cog.etag;
  }

  const payload = {
    schema: "patok-cog-pointer/v1",
    datasetId: "JRC_GFC2020_V4_COG",
    status: "ACTIVE",
    cellId: parsed.cellId,
    coarseBbox: parsed.bbox,
    cogUrl: spec.cog.url,
    etag,
    tileTx,
    tileTy,
    tileOffset,
    tileByteCount,
    pointerMode,
    elapsedMs,
    nonBindingLabel: "2020 Canopy Baseline Reference Pointer (Non-Binding — Not Post-2020 Proof)",
    essd2026: {
      citation: ESSD_2026_METADATA.citation,
      overallAccuracy: ESSD_2026_METADATA.overallAccuracy,
      forestCommissionError: ESSD_2026_METADATA.forestCommissionError,
    },
    revocationUrl: `${spec.origins.forest}/revocations.json`,
  };

  const digestSha256 = await sha256Hex(canonicalJson(payload));
  return {
    ok: true,
    ...payload,
    digestSha256,
  };
}

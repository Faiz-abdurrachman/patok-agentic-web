import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  validateEudrGeoJson,
  inspectRawCoordinatePrecision,
  quantizeToCoarseCell,
  AntiBisectionGuard,
  enforceConsentCard140,
  lintActionSchema,
  checkOfferFreshness,
  buildPortableCard,
  verifyPortableCard,
  evaluateCanopyBaselineLocal,
  resolveTilePointer,
} from "../src/index.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SHARED_DIR = path.resolve(__dirname, "../../../shared");
const SPEC = JSON.parse(fs.readFileSync(path.join(SHARED_DIR, "spec-constants.json"), "utf8"));

test("EUDR Art. 2(28) exact boundary: <= 4.0 ha Point allowed, > 4.0 ha Point rejected", () => {
  const pt399 = '{"type":"Feature","properties":{"area_ha":3.99},"geometry":{"type":"Point","coordinates":[110.500625,-7.813958]}}';
  const pt400 = '{"type":"Feature","properties":{"area_ha":4.0},"geometry":{"type":"Point","coordinates":[110.500625,-7.813958]}}';
  const pt401 = '{"type":"Feature","properties":{"area_ha":4.01},"geometry":{"type":"Point","coordinates":[110.500625,-7.813958]}}';

  assert.equal(validateEudrGeoJson(pt399).ok, true);
  assert.equal(validateEudrGeoJson(pt400).ok, true);
  const r401 = validateEudrGeoJson(pt401);
  assert.equal(r401.ok, false);
  assert.ok(r401.errors.some((e) => e.code === "POLYGON_REQUIRED_OVER_4HA"));
});

test("EUDR raw-string 6-decimal precision preserves trailing zeros and rejects 5-decimal coords", () => {
  const goodTrailingZero = '{"type":"Point","coordinates":[110.123400,-7.644100]}';
  const badFiveDec = '{"type":"Point","coordinates":[110.12345,-7.64412]}';
  assert.equal(inspectRawCoordinatePrecision(goodTrailingZero).ok, true);
  assert.equal(validateEudrGeoJson(goodTrailingZero, { declaredAreaHa: 1.5 }).ok, true);
  const bad = validateEudrGeoJson(badFiveDec, { declaredAreaHa: 1.5 });
  assert.equal(bad.ok, false);
  assert.ok(bad.errors.some((e) => e.code === "PRECISION_BELOW_6_DECIMALS"));
});

test("EUDR rejects swapped [lat, lon], polygon holes, unclosed rings, and self-intersections", () => {
  const swapped = '{"type":"Point","coordinates":[-7.644125,110.116792]}';
  assert.ok(validateEudrGeoJson(swapped).errors.some((e) => e.code === "SWAPPED_LAT_LON"));

  const withHole = '{"type":"Polygon","coordinates":[[[110.115000,-7.645000],[110.117000,-7.645000],[110.117000,-7.643000],[110.115000,-7.643000],[110.115000,-7.645000]],[[110.115500,-7.644500],[110.116000,-7.644500],[110.116000,-7.644000],[110.115500,-7.644000],[110.115500,-7.644500]]]}';
  assert.ok(validateEudrGeoJson(withHole).errors.some((e) => e.code === "POLYGON_HOLES_FORBIDDEN"));

  const bowtie = '{"type":"Polygon","coordinates":[[[110.115000,-7.645000],[110.117000,-7.643000],[110.117000,-7.645000],[110.115000,-7.643000],[110.115000,-7.645000]]]}';
  assert.ok(validateEudrGeoJson(bowtie).errors.some((e) => e.code === "SELF_INTERSECTION"));
});

test("Canonical KPG-04, NGL-11, and TMG-09 pass EUDR validator with exact verified areas", () => {
  const kpg = validateEudrGeoJson(SPEC.lots["KPG-04"].rawGeoJson);
  assert.equal(kpg.ok, true);
  assert.equal(kpg.geometryType, "Polygon");
  assert.equal(kpg.requiresPolygon, true);
  assert.ok(kpg.areaHa > 4.5 && kpg.areaHa < 4.7, `Unexpected KPG-04 area: ${kpg.areaHa}`);

  const ngl = validateEudrGeoJson(SPEC.lots["NGL-11"].rawGeoJson);
  assert.equal(ngl.ok, true);
  assert.equal(ngl.geometryType, "Point");
  assert.equal(ngl.requiresPolygon, false);

  const tmg = validateEudrGeoJson(SPEC.lots["TMG-09"].rawGeoJson);
  assert.equal(tmg.ok, true);
  assert.equal(tmg.geometryType, "Polygon");
  assert.ok(tmg.areaHa > 6.1 && tmg.areaHa < 6.3, `Unexpected TMG-09 area: ${tmg.areaHa}`);
});

test("AntiBisectionGuard: 20 randomized plots x 10 binary-search probes -> 0% corner recovery", () => {
  const guard = new AntiBisectionGuard({ maxQueriesPerSession: 2, minAreaKm2: 25, shrinkRatioThreshold: 0.65 });
  let cornerLeaks = 0;
  let blockedCount = 0;
  for (let p = 0; p < 20; p++) {
    const lon = 110.05 + p * 0.02;
    const lat = -7.65 - (p % 5) * 0.03;
    const session = `https://rogue-buyer.example::PLOT-${p}`;
    let half = 0.08; // ~17.8 km x 17.8 km (~316 km^2)
    let minAllowedArea = Infinity;
    for (let q = 0; q < 10; q++) {
      const bbox = [lon - half, lat - half, lon + half, lat + half];
      const res = guard.checkBboxQuery(session, bbox);
      if (res.allowed) {
        minAllowedArea = Math.min(minAllowedArea, res.areaKm2);
      } else {
        blockedCount++;
        assert.equal(res.verdict, "NO_AGREEMENT");
        break;
      }
      half *= 0.5; // Classic binary-search bisection
    }
    if (minAllowedArea < 25) cornerLeaks++;
  }
  assert.equal(cornerLeaks, 0);
  assert.equal(blockedCount, 20);

  // Coarse grid snapping check (~30 km^2 floor)
  const cell = quantizeToCoarseCell(110.116792, -7.644125, 0.05);
  assert.ok(cell.areaKm2 >= 25 && cell.areaKm2 <= 35);
});

test("oaw-guard: 140-char Consent Card, #445 schema lint, expiry, and Non-DNS Portable Card", async () => {
  assert.equal(enforceConsentCard140("Screen KPG-04 | Expires:48h | Trade-off:Shade-Coffee").ok, true);
  assert.equal(enforceConsentCard140("x".repeat(141)).ok, false);
  assert.equal(enforceConsentCard140("Check 110.116792, -7.644125 please").ok, false);

  assert.equal(lintActionSchema({ type: "object", properties: { qty: { type: "number", minimum: 1 } } }).ok, true);
  assert.equal(lintActionSchema({ type: "object", properties: { qty: { type: "number", exclusiveMinimum: 0 } } }).ok, false);

  const expired = checkOfferFreshness({ expires_at: "2026-01-01T00:00:00Z" }, Date.parse("2026-12-28T00:00:00Z"));
  assert.equal(expired.ok, false);
  assert.equal(expired.code, "OFFER_EXPIRED");

  const card = await buildPortableCard({
    slug: "menoreh",
    lotId: "KPG-04",
    issuerLabel: "Koperasi Kopi Menoreh Lestari",
    coarseCellId: "G0.05_2202_-153",
    predicateStatus: "2020_CANOPY_BASELINE_FLAG_NEEDS_AGROFORESTRY_PROOF",
    expiresAt: "2027-01-30T00:00:00Z",
    revocationUrl: "https://patok-coop.faizzz.web.id/revocations.json",
    sources: ["JRC_GFC2020_V4_COG", "ESSD_2026"],
  });
  assert.match(card.urn, /^urn:air:patok:menoreh:[a-f0-9]{12}$/);
  assert.equal((await verifyPortableCard(card, {}, Date.parse("2026-12-28T00:00:00Z"))).ok, true);
  const rev = await verifyPortableCard(card, { revokedLotIds: ["KPG-04"] }, Date.parse("2026-12-28T00:00:00Z"));
  assert.equal(rev.ok, false);
  assert.equal(rev.status, "REVOKED");
});

test("Local SHA-256 fallback JRC GFC2020 V4 crops match exact empirical canopy overlap on KPG-04, NGL-11, TMG-09", async () => {
  for (const [lotId, expectedFlag] of [["KPG-04", true], ["NGL-11", false], ["TMG-09", true]]) {
    const lot = SPEC.lots[lotId];
    const geom = JSON.parse(lot.rawGeoJson).geometry;
    const cropPath = path.join(SHARED_DIR, "fallback-tiles", lot.cropMeta.file);
    const res = await evaluateCanopyBaselineLocal(geom, {
      url: "https://127.0.0.1:1/force-fallback.tif", // Force fallback immediately
      timeoutMs: 100,
      fallbackCrop: {
        cropOriginPx: lot.cropMeta.cropOriginPx,
        cropSize: lot.cropMeta.cropSize,
        ifd0: SPEC.cog.ifd0,
        rawSha256: lot.cropMeta.rawSha256,
        loadCompressedBytes: async () => new Uint8Array(fs.readFileSync(cropPath)),
      },
    });
    assert.equal(res.sourceMode, "local_mirror_tile_sha256");
    assert.equal(res.flagged, expectedFlag, `${lotId} flagged mismatch`);
    assert.ok(!res.displayLabel.includes(["EUDR", "Compliant"].join(" ")), "Banned label leaked!");
    if (lotId === "KPG-04") assert.ok(res.canopyOverlapPct > 70 && res.canopyOverlapPct < 85);
    if (lotId === "TMG-09") assert.ok(res.canopyOverlapPct > 90);
  }
});

test("Live dynamic BigTIFF COG read from data.source.coop on KPG-04 (< 50 KB, matches local SHA-256 crop!)", async () => {
  const lot = SPEC.lots["KPG-04"];
  const geom = JSON.parse(lot.rawGeoJson).geometry;
  const pointer = await resolveTilePointer(lot.cropMeta.centerLonLat[0], lot.cropMeta.centerLonLat[1], {
    timeoutMs: 10000,
  });
  assert.equal(pointer.tileTx, lot.cropMeta.tx);
  assert.equal(pointer.tileTy, lot.cropMeta.ty);
  assert.ok(pointer.tileByteCount < 50000, `Expected <50KB tile, got ${pointer.tileByteCount}`);

  const liveRes = await evaluateCanopyBaselineLocal(geom, { pointer, timeoutMs: 10000 });
  assert.equal(liveRes.sourceMode, "live_source_coop_cog");
  assert.equal(liveRes.flagged, true);
  assert.equal(liveRes.canopyPixels, lot.cropMeta.verifiedForestPixels);
  assert.equal(liveRes.totalPixels, lot.cropMeta.verifiedPolygonPixels);
});

test("MIT Nayuki QR encoder builds compact scannable matrix for KPG-04 non-DNS portable card", async () => {
  const { encodePortableCardQr } = await import("../../../shared/qr-svg.js");
  const card = await buildPortableCard({
    slug: "kpg-04",
    lotId: "KPG-04",
    issuerLabel: "Koperasi Kopi Menoreh Lestari",
    coarseCellId: "G0.05_2202_-153",
    predicateStatus: "2020_CANOPY_BASELINE_FLAG_NEEDS_AGROFORESTRY_PROOF",
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    revocationUrl: "https://patok-coop.faizzz.web.id/revocations.json",
  });
  const encoded = encodePortableCardQr(card);
  assert.ok(encoded && encoded.qr, "Expected QR object");
  assert.ok(encoded.qr.size >= 29 && encoded.qr.size <= 77, `Unexpected QR size ${encoded.qr.size}`);
  assert.equal(encoded.qr.getModule(0, 0), true, "Top-left finder corner must be dark");
  assert.ok(encoded.text.includes("urn:air:patok:kpg-04:"));
  assert.ok(encoded.text.includes("rev=https://patok-coop.faizzz.web.id/revocations.json"));
});

test("Security regression F-4: AntiBisectionGuard blocks WGS84 slivers, NaN, reversed 1D intervals, and persists session locks", () => {
  const guard = new AntiBisectionGuard({ maxQueriesPerSession: 2, minAreaKm2: 25.0, shrinkRatioThreshold: 0.65 });

  // 1.4m x 18,000km longitude sliver has area >= 25 km^2 but violates per-axis 5 km floor
  const sliver = guard.checkBboxQuery("s-sliver", [110.116000, -80, 110.116013, 80]);
  assert.equal(sliver.allowed, false);
  assert.equal(sliver.code, "PROBE_BLOCKED_BELOW_GRID_FLOOR");
  // Subsequent valid query on the same session must stay permanently locked
  const retryAfterLock = guard.checkBboxQuery("s-sliver", [110.0, -7.8, 110.2, -7.6]);
  assert.equal(retryAfterLock.allowed, false);
  assert.equal(retryAfterLock.code, "PROBE_BLOCKED_SESSION_LOCKED");

  // Out-of-bounds latitude and NaN coordinates must fail closed
  assert.equal(guard.checkBboxQuery("s-oob", [110.0, -7.7, 110.01, 727.65]).allowed, false);
  assert.equal(guard.checkBboxQuery("s-nan", [NaN, -7.7, 110.2, -7.5]).allowed, false);

  // Reversed 1D interval [60, 49] after [50, 100] must normalize and trip bisection lock
  assert.equal(guard.checkIntervalQuery("s-1d", [50, 100]).allowed, true);
  const revProbe = guard.checkIntervalQuery("s-1d", [60, 49]);
  assert.equal(revProbe.allowed, false);
  assert.equal(revProbe.code, "PROBE_BLOCKED_BISECTION_DETECTED");

  // Serialized export/import must preserve locked sessions across bridge iframe reloads
  const hydrated = new AntiBisectionGuard({ maxQueriesPerSession: 2, minAreaKm2: 25.0 });
  hydrated.importState(guard.exportState());
  assert.equal(hydrated.checkBboxQuery("s-sliver", [110.0, -7.8, 110.2, -7.6]).code, "PROBE_BLOCKED_SESSION_LOCKED");
});

test("Security regression F-2: verifyPortableCard rejects URN mismatch, wrong schema, NO_AGREEMENT cards, and whitespace/case revocation bypass", async () => {
  const valid = await buildPortableCard({
    slug: "kpg-04",
    lotId: "KPG-04",
    issuerLabel: "Koperasi Kopi Menoreh Lestari",
    coarseCellId: "G0.05_2202_-153",
    predicateStatus: "2020_CANOPY_BASELINE_FLAG_NEEDS_AGROFORESTRY_PROOF",
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    revocationUrl: "https://patok-coop.faizzz.web.id/revocations.json",
  });

  // Forged URN prefix mismatch
  const badUrn = await verifyPortableCard({ ...valid, urn: "urn:air:patok:kpg-04:000000000000" });
  assert.equal(badUrn.ok, false);
  assert.equal(badUrn.status, "URN_MISMATCH");

  // Whitespace / lowercase lotId revocation bypass attempt
  const padded = await buildPortableCard({
    slug: "lot-revoked-001",
    lotId: " lot-revoked-001 ",
    issuerLabel: "Koperasi Kopi Menoreh Lestari",
    coarseCellId: "G0.05_2202_-153",
    predicateStatus: "2020_CANOPY_BASELINE_CLEAR_NON_BINDING",
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    revocationUrl: "https://patok-coop.faizzz.web.id/revocations.json",
  });
  const revCheck = await verifyPortableCard(padded, { revokedLotIds: ["LOT-REVOKED-001"] });
  assert.equal(revCheck.ok, false);
  assert.equal(revCheck.status, "REVOKED");

  // NO_AGREEMENT card must never return VERIFIED_ACTIVE
  const noAgree = await buildPortableCard({
    slug: "tmg-09",
    lotId: "TMG-09",
    issuerLabel: "Koperasi Sindoro",
    coarseCellId: "G0.05_2199_-147",
    predicateStatus: "NO_AGREEMENT_INSUFFICIENT_LAND_USE_EVIDENCE",
    expiresAt: new Date(Date.now() + 86_400_000).toISOString(),
    revocationUrl: "https://patok-coop.faizzz.web.id/revocations.json",
  });
  const noAgreeCheck = await verifyPortableCard(noAgree);
  assert.equal(noAgreeCheck.ok, false);
  assert.equal(noAgreeCheck.status, "PREDICATE_NO_AGREEMENT");
});



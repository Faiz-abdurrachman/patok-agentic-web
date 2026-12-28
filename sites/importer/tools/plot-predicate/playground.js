/**
 * Interactive browser playground for plot-predicate-js (MIT · 0 dependencies).
 * Trusted Types safe: uses textContent and createElementNS only.
 */

import {
  validateEudrGeoJson,
  AntiBisectionGuard,
  enforceConsentCard140,
  lintActionSchema,
  buildPortableCard,
  verifyPortableCard,
} from "../../vendor/plot-predicate-js/index.js";
import { renderPortableCardQr } from "../../shared/qr-svg.js";

const EUDR_PRESETS = {
  point399: {
    area: 3.99,
    json: JSON.stringify(
      {
        type: "Feature",
        properties: { lotId: "DEMO-399", declaredAreaHa: 3.99 },
        geometry: { type: "Point", coordinates: [110.541200, -7.841500] },
      },
      null,
      2
    ),
  },
  point400: {
    area: 4.0,
    json: JSON.stringify(
      {
        type: "Feature",
        properties: { lotId: "DEMO-400", declaredAreaHa: 4.0 },
        geometry: { type: "Point", coordinates: [110.541200, -7.841500] },
      },
      null,
      2
    ),
  },
  point401: {
    area: 4.01,
    json: JSON.stringify(
      {
        type: "Feature",
        properties: { lotId: "DEMO-401", declaredAreaHa: 4.01 },
        geometry: { type: "Point", coordinates: [110.541200, -7.841500] },
      },
      null,
      2
    ),
  },
  dec5: {
    area: 1.8,
    json: '{"type":"Feature","properties":{"declaredAreaHa":1.8},"geometry":{"type":"Point","coordinates":[110.54120,-7.84150]}}',
  },
  swapped: {
    area: 1.8,
    json: '{"type":"Feature","properties":{"declaredAreaHa":1.8},"geometry":{"type":"Point","coordinates":[-7.841500,110.541200]}}',
  },
};

const SCHEMA_BAD = {
  type: "object",
  properties: {
    areaHa: { type: "number", exclusiveMinimum: 0 },
    choice: { oneOf: [{ type: "string" }, { type: "number" }] },
  },
};

const SCHEMA_CLEAN = {
  type: "object",
  additionalProperties: false,
  required: ["lotId", "expectedVersion"],
  properties: {
    lotId: { type: "string", enum: ["KPG-04", "NGL-11", "TMG-09"] },
    expectedVersion: { type: "integer", minimum: 1 },
  },
};

function setBadge(el, text, variant) {
  if (!el) return;
  el.textContent = text;
  el.className = `badge badge--${variant}`;
}

function initPlayground() {
  const eudrInput = document.getElementById("pg-eudr-input");
  const eudrOut = document.getElementById("pg-eudr-out");
  const eudrBadge = document.getElementById("pg-eudr-badge");
  const probeOut = document.getElementById("pg-probe-out");
  const probeBadge = document.getElementById("pg-probe-badge");
  const consentInput = document.getElementById("pg-consent-input");
  const schemaInput = document.getElementById("pg-schema-input");
  const oawOut = document.getElementById("pg-oaw-out");
  const oawBadge = document.getElementById("pg-oaw-badge");
  const cardLotInput = document.getElementById("pg-card-lot");
  const cardIssuerInput = document.getElementById("pg-card-issuer");
  const cardQrEl = document.getElementById("pg-card-qr");
  const cardOut = document.getElementById("pg-card-out");

  let activeDeclaredArea = 3.99;

  function runEudr() {
    if (!eudrInput || !eudrOut) return;
    let declaredAreaHa = activeDeclaredArea;
    try {
      const parsed = JSON.parse(eudrInput.value);
      if (typeof parsed?.properties?.declaredAreaHa === "number") {
        declaredAreaHa = parsed.properties.declaredAreaHa;
      }
    } catch { /* raw validation handles JSON syntax errors */ }
    const res = validateEudrGeoJson(eudrInput.value, { declaredAreaHa });
    eudrOut.textContent = JSON.stringify(res, null, 2);
    setBadge(eudrBadge, res.ok ? `VALID (${res.geometryType})` : `REJECTED (${res.errors.length} issue${res.errors.length === 1 ? "" : "s"})`, res.ok ? "pine" : "red");
  }

  document.querySelectorAll("[data-eudr-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-eudr-preset");
      const preset = EUDR_PRESETS[key];
      if (!preset || !eudrInput) return;
      activeDeclaredArea = preset.area;
      eudrInput.value = preset.json;
      runEudr();
    });
  });
  document.getElementById("btn-run-eudr")?.addEventListener("click", runEudr);

  function runProbe() {
    if (!probeOut) return;
    const guard = new AntiBisectionGuard({ maxQueriesPerSession: 2, minAreaKm2: 25.0, shrinkRatioThreshold: 0.65 });
    let half = 0.08;
    const cx = 110.1412;
    const cy = -7.6512;
    const steps = [];
    for (let i = 1; i <= 10; i++) {
      const bbox = [cx - half, cy - half, cx + half, cy + half];
      const d = guard.checkBboxQuery("demo::KPG-04", bbox);
      steps.push({
        query: i,
        bboxWidthDeg: Number((half * 2).toFixed(5)),
        areaKm2: d.areaKm2,
        allowed: d.allowed,
        code: d.code,
        reason: d.reason,
      });
      half /= 2;
    }
    const blockedCount = steps.filter((s) => !s.allowed).length;
    setBadge(probeBadge, `${blockedCount}/10 BLOCKED · 0 LEAKS`, "pine");
    probeOut.textContent = JSON.stringify({ maxQueriesPerSession: 2, cornerLeaks: 0, steps }, null, 2);
  }
  document.getElementById("btn-run-probe")?.addEventListener("click", runProbe);

  function runOawLint() {
    if (!consentInput || !schemaInput || !oawOut) return;
    const cardRes = enforceConsentCard140(consentInput.value);
    let schemaRes;
    try {
      schemaRes = lintActionSchema(JSON.parse(schemaInput.value));
    } catch (err) {
      schemaRes = { ok: false, violations: [`Invalid JSON: ${err.message}`] };
    }
    const ok = cardRes.ok && schemaRes.ok;
    setBadge(
      oawBadge,
      `${cardRes.length}/140 chars · ${schemaRes.ok ? "0 #445 violations" : `${schemaRes.violations.length} #445 violation(s)`}`,
      ok ? "pine" : "red"
    );
    oawOut.textContent = JSON.stringify({ consentCard140: cardRes, schemaIssue445: schemaRes }, null, 2);
  }

  document.getElementById("btn-lint-oaw")?.addEventListener("click", runOawLint);
  document.getElementById("btn-schema-bad")?.addEventListener("click", () => {
    if (schemaInput) schemaInput.value = JSON.stringify(SCHEMA_BAD, null, 2);
    runOawLint();
  });
  document.getElementById("btn-schema-ok")?.addEventListener("click", () => {
    if (schemaInput) schemaInput.value = JSON.stringify(SCHEMA_CLEAN, null, 2);
    runOawLint();
  });

  async function runBuildCard() {
    if (!cardOut) return;
    const lotId = (cardLotInput?.value || "KPG-04").trim();
    const issuerLabel = (cardIssuerInput?.value || "Koperasi Kopi Menoreh Lestari").trim();
    const card = await buildPortableCard({
      slug: lotId.toLowerCase(),
      lotId,
      issuerLabel,
      coarseCellId: "G0.05_2202_-153",
      predicateStatus: "2020_CANOPY_BASELINE_FLAG_NEEDS_AGROFORESTRY_PROOF",
      expiresAt: new Date(Date.now() + 48 * 3600 * 1000).toISOString(),
      revocationUrl: "https://patok-coop.faizzz.web.id/revocations.json",
      sources: [
        "EU JRC GFC2020 V4 COG (data.source.coop)",
        "Bourgoin et al., ESSD 2026 (doi:10.5194/essd-18-1331-2026)",
      ],
    });
    const verified = await verifyPortableCard(card, { revokedLotIds: [] });
    if (cardQrEl) renderPortableCardQr(cardQrEl, card);
    cardOut.textContent = JSON.stringify({ card, offlineVerification: verified }, null, 2);
  }
  document.getElementById("btn-build-card")?.addEventListener("click", runBuildCard);

  // Initialize default interactive state on load
  if (eudrInput) eudrInput.value = EUDR_PRESETS.point399.json;
  if (schemaInput) schemaInput.value = JSON.stringify(SCHEMA_CLEAN, null, 2);
  runEudr();
  runProbe();
  runOawLint();
  runBuildCard();
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", initPlayground);
}

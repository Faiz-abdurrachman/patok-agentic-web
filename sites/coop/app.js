/**
 * Co-op Admin Private Vault Controller for patok-coop.faizzz.web.id (Patok V5).
 * Modular clean code using shared/dom-helpers.js.
 * 100% Trusted-Types safe (ZERO .innerHTML).
 */

import { coopVault } from "./coop-vault.js";
import { renderSurveyPlate } from "./shared/svg-plot-viewer.js?v=11";
import { renderPortableCardQr } from "./shared/qr-svg.js?v=11";
import {
  clearNode,
  createLotCard,
  openConfirmDialog,
  resolveOriginUrl,
  setStatusBadge,
} from "./shared/dom-helpers.js?v=11";
import { PatokBudgetGuard, installSessionCleanupFix } from "./shared/patok-budget-guard.js";

export const budgetGuard = new PatokBudgetGuard({ softWarnUsd: 0.05, hardCapUsd: 0.10 });
if (typeof window !== "undefined") {
  budgetGuard.install(window);
  installSessionCleanupFix();
}

const BUYER_NAME = "Nordkaffee GmbH (Hamburg)";

let activeLotId = "KPG-04";
let activeProbeSteps = [];
let lastPortableCard = null;

/**
 * Determine clean state text and alert status for a cooperative lot card.
 * @param {object} lot
 * @returns {{ stateLabel: string, isAlert: boolean }}
 */
function resolveCoopLotState(lot) {
  if (lot.revoked) return { stateLabel: "REVOKED", isAlert: true };
  if (lot.released) return { stateLabel: "Released", isAlert: false };
  if (!lot.hasEstdb) return { stateLabel: "NO e-STDB", isAlert: true };
  return { stateLabel: "Sealed", isAlert: false };
}

/**
 * Wire navigation links to local dev ports or live Cloudflare origins.
 */
function wirePartnerLinks() {
  const importerUrl = resolveOriginUrl("importer");
  const forestUrl = resolveOriginUrl("forest");
  for (const id of ["link-importer-home", "footer-importer-link"]) {
    const el = document.getElementById(id);
    if (el) el.href = importerUrl;
  }
  for (const id of ["nav-forest-link", "footer-forest-link"]) {
    const el = document.getElementById(id);
    if (el) el.href = forestUrl;
  }
}

async function initCoopPage() {
  const originEl = document.getElementById("origin-pill");
  if (originEl) originEl.textContent = window.location.host || window.location.origin;

  const lotListEl = document.getElementById("coop-lot-list");
  const svgContainer = document.getElementById("coop-svg-plate");
  const receiptPre = document.getElementById("coop-receipt-out");
  const cardQrEl = document.getElementById("coop-portable-qr");
  const cardPre = document.getElementById("coop-portable-card");
  const statusBadge = document.getElementById("coop-status-badge");
  const statCustody = document.getElementById("coop-stat-custody");
  const statCanopy = document.getElementById("coop-stat-canopy");
  const statPixels = document.getElementById("coop-stat-pixels");
  const statEstdb = document.getElementById("coop-stat-estdb");
  const statEstdbSub = document.getElementById("coop-stat-estdb-sub");

  wirePartnerLinks();

  async function renderCatalog() {
    const cat = await coopVault.getCatalog();
    if (!lotListEl) return;
    clearNode(lotListEl);

    for (const lot of cat.lots) {
      const { stateLabel, isAlert } = resolveCoopLotState(lot);
      const card = createLotCard(lot, {
        active: lot.lotId === activeLotId,
        stateLabel,
        isAlert,
        onSelect: async () => {
          activeLotId = lot.lotId;
          activeProbeSteps = [];
          await renderCatalog();
          await runLocalScreen();
        },
      });
      lotListEl.appendChild(card);
    }
  }

  async function runLocalScreen() {
    if (receiptPre) receiptPre.textContent = `Screening ${activeLotId} in local Co-op RAM…`;
    const res = await coopVault.screenPlotPredicate({ lotId: activeLotId });
    const cached = coopVault.lastScreenings.get(activeLotId);

    if (!res.ok && res.code === "REVOKED") {
      setStatusBadge(statusBadge, "REVOKED", "red");
      if (statCustody) statCustody.textContent = "Revoked";
    } else if (!res.ok) {
      setStatusBadge(statusBadge, res.code || "NO_AGREEMENT", "red");
      if (statCustody) statCustody.textContent = "Halted";
    } else if (res.canopyBaseline2020?.flagged) {
      setStatusBadge(statusBadge, `2020 Canopy Flag (${res.canopyBaseline2020.canopyOverlapPct}%) · e-STDB ready`, "amber");
      if (statCustody) statCustody.textContent = "Sealed";
    } else {
      setStatusBadge(statusBadge, "2020 Canopy Clear (non-binding)", "pine");
      if (statCustody) statCustody.textContent = "Sealed";
    }

    if (res.canopyBaseline2020) {
      if (statCanopy) statCanopy.textContent = `${res.canopyBaseline2020.canopyOverlapPct}%`;
      if (statPixels) {
        statPixels.textContent = `${res.canopyBaseline2020.canopyPixels}/${res.canopyBaseline2020.totalPixels} px (10m JRC)`;
      }
    } else {
      if (statCanopy) statCanopy.textContent = "Blocked";
      if (statPixels) statPixels.textContent = res.code || "Access halted";
    }

    const lotMeta = coopVault.spec?.lots[activeLotId];
    if (statEstdb && statEstdbSub) {
      if (lotMeta?.estdbRef) {
        statEstdb.textContent = "Attached";
        statEstdbSub.textContent = lotMeta.estdbRef;
      } else {
        statEstdb.textContent = "Missing";
        statEstdbSub.textContent = "Required for canopy rebuttal";
      }
    }

    if (svgContainer) {
      renderSurveyPlate(svgContainer, {
        mode: "coop_local_vault",
        lotId: activeLotId,
        coarseCellId: res.coarseCellId || cached?.coarseCell?.cellId || "G0.05_2202_-153",
        areaHa: res.art2_28Validation?.areaHa ?? coopVault.spec?.lots[activeLotId]?.areaHa ?? 0,
        geometryType: res.art2_28Validation?.geometryType || coopVault.spec?.lots[activeLotId]?.geometryType || "Polygon",
        canopyOverlapPct: res.canopyBaseline2020?.canopyOverlapPct ?? 0,
        flagged: Boolean(res.canopyBaseline2020?.flagged),
        sampledGrid: cached?.canopy?.sampledGrid || [],
        probeSteps: activeProbeSteps,
        revoked: res.code === "REVOKED",
      });
    }

    if (receiptPre) receiptPre.textContent = JSON.stringify(res, null, 2);
    lastPortableCard = res.portableCard || null;
    if (cardQrEl) renderPortableCardQr(cardQrEl, lastPortableCard);
    if (cardPre) {
      cardPre.textContent = lastPortableCard
        ? JSON.stringify(lastPortableCard, null, 2)
        : "No active portable card (lot is revoked or blocked).";
    }
  }

  document.getElementById("btn-coop-screen")?.addEventListener("click", runLocalScreen);

  document.getElementById("btn-coop-approve")?.addEventListener("click", async () => {
    const ok = await openConfirmDialog(
      `Release Art. 9 GeoJSON for ${activeLotId}?`,
      `This irreversible action releases exact >=6-decimal EPSG:4326 farm coordinates and Kementan e-STDB metadata for ${activeLotId} to ${BUYER_NAME} for EU TRACES NT filing.`,
      "Approve Art. 9 Release"
    );
    if (!ok) return;
    const receipt = await coopVault.approveDdsRelease({
      lotId: activeLotId,
      buyerName: BUYER_NAME,
      decision: "APPROVE_ART9_GEOJSON",
      expectedVersion: coopVault.version,
    });
    if (receiptPre) receiptPre.textContent = JSON.stringify(receipt, null, 2);
    await renderCatalog();
  });

  document.getElementById("btn-coop-redact")?.addEventListener("click", async () => {
    const receipt = await coopVault.approveDdsRelease({
      lotId: activeLotId,
      buyerName: BUYER_NAME,
      decision: "COUNTER_REDACT_5KM",
      expectedVersion: coopVault.version,
    });
    if (receiptPre) receiptPre.textContent = JSON.stringify(receipt, null, 2);
    await renderCatalog();
  });

  document.getElementById("btn-coop-reject")?.addEventListener("click", async () => {
    const receipt = await coopVault.approveDdsRelease({
      lotId: activeLotId,
      buyerName: BUYER_NAME,
      decision: "REJECT_NO_AGREEMENT",
      expectedVersion: coopVault.version,
    });
    if (receiptPre) receiptPre.textContent = JSON.stringify(receipt, null, 2);
    setStatusBadge(statusBadge, "NO_AGREEMENT", "red");
    await renderCatalog();
  });

  document.getElementById("btn-coop-revoke")?.addEventListener("click", async () => {
    const ok = await openConfirmDialog(
      `Revoke buyer access for ${activeLotId}?`,
      `This signs a revocation token flipping ${activeLotId} to REVOKED across origins.`,
      "Revoke Access Now"
    );
    if (!ok) return;
    const revReceipt = await coopVault.revokePlotConsent({
      lotId: activeLotId,
      reason: "Custodian revoked lot access from Co-op Admin console.",
      expectedVersion: coopVault.version,
    });
    if (receiptPre) receiptPre.textContent = JSON.stringify(revReceipt, null, 2);
    await renderCatalog();
    await runLocalScreen();
  });

  document.getElementById("btn-copy-card")?.addEventListener("click", async () => {
    if (!lastPortableCard) return;
    try {
      await navigator.clipboard.writeText(JSON.stringify(lastPortableCard, null, 2));
      const btn = document.getElementById("btn-copy-card");
      if (!btn) return;
      btn.textContent = "Copied";
      setTimeout(() => { btn.textContent = "Copy JSON"; }, 1800);
    } catch { /* ignore clipboard denial */ }
  });

  await renderCatalog();
  await runLocalScreen();
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", initCoopPage);
}

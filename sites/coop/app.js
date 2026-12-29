/**
 * Co-op Admin Private Vault UI for patok-coop.faizzz.web.id.
 * 100% createElement + textContent (ZERO .innerHTML — CSP Trusted Types safe).
 */

import { coopVault } from "./coop-vault.js";
import { renderSurveyPlate } from "./shared/svg-plot-viewer.js?v=4";
import { renderPortableCardQr } from "./shared/qr-svg.js";
import { createCommodityIcon } from "./shared/coffee-icons.js";
import { PatokBudgetGuard, installSessionCleanupFix } from "./shared/patok-budget-guard.js";

export const budgetGuard = new PatokBudgetGuard({ softWarnUsd: 0.05, hardCapUsd: 0.10 });
if (typeof window !== "undefined") {
  budgetGuard.install(window);
  installSessionCleanupFix();
}

let activeLotId = "KPG-04";
let activeProbeSteps = [];
let lastPortableCard = null;

function setBadge(el, text, variant) {
  if (!el) return;
  el.textContent = text;
  el.className = `badge badge--${variant}`;
}

async function initCoopPage() {
  const originEl = document.getElementById("origin-pill");
  if (originEl) originEl.textContent = `ORIGIN: ${window.location.origin}`;

  const lotListEl = document.getElementById("coop-lot-list");
  const svgContainer = document.getElementById("coop-svg-plate");
  const receiptPre = document.getElementById("coop-receipt-out");
  const cardQrEl = document.getElementById("coop-portable-qr");
  const cardPre = document.getElementById("coop-portable-card");
  const statusBadge = document.getElementById("coop-status-badge");
  const versionPill = document.getElementById("coop-version-pill");
  const statCustody = document.getElementById("coop-stat-custody");
  const statCanopy = document.getElementById("coop-stat-canopy");
  const statPixels = document.getElementById("coop-stat-pixels");
  const statEstdb = document.getElementById("coop-stat-estdb");
  const statEstdbSub = document.getElementById("coop-stat-estdb-sub");

  async function renderCatalog() {
    const cat = await coopVault.getCatalog();
    if (versionPill) versionPill.textContent = `VAULT v${cat.vaultVersion}`;
    if (!lotListEl) return;
    while (lotListEl.firstChild) lotListEl.removeChild(lotListEl.firstChild);

    for (const lot of cat.lots) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "lot-row";
      btn.setAttribute("aria-current", lot.lotId === activeLotId ? "true" : "false");

      const lead = document.createElement("div");
      lead.className = "lot-row__lead";

      const isCacao = /cacao/i.test(lot.title);
      const iconKind = lot.revoked ? "revoked" : (!lot.hasEstdb ? "warning" : (isCacao ? "cacao" : "coffee"));
      const iconWrap = document.createElement("span");
      iconWrap.className = `lot-row__icon-wrap${iconKind !== "coffee" ? ` lot-row__icon-wrap--${iconKind === "warning" ? "warn" : iconKind}` : ""}`;
      iconWrap.appendChild(createCommodityIcon(iconKind));

      const body = document.createElement("div");
      body.className = "lot-row__body";

      const top = document.createElement("div");
      top.className = "lot-row__top";
      const idSpan = document.createElement("span");
      idSpan.className = "lot-row__id";
      idSpan.textContent = lot.lotId;

      const badge = document.createElement("span");
      if (lot.revoked) {
        badge.className = "badge badge--red";
        badge.textContent = "REVOKED";
      } else if (lot.released) {
        badge.className = "badge badge--pine";
        badge.textContent = "RELEASED";
      } else if (!lot.hasEstdb) {
        badge.className = "badge badge--red";
        badge.textContent = "NO e-STDB";
      } else {
        badge.className = "badge badge--amber";
        badge.textContent = "SEALED";
      }
      top.append(idSpan, badge);

      const nameEl = document.createElement("div");
      nameEl.className = "lot-row__name";
      nameEl.textContent = lot.title.replace(/\s+Lot\s+[A-Z0-9-]+$/i, "");

      const sub = document.createElement("div");
      sub.className = "lot-row__meta";
      sub.textContent = `${lot.areaHa} ha · ${lot.geometryType} · ${lot.region.split(",")[0]}`;

      body.append(top, nameEl, sub);
      lead.append(iconWrap, body);
      btn.appendChild(lead);

      btn.addEventListener("click", async () => {
        activeLotId = lot.lotId;
        activeProbeSteps = [];
        await renderCatalog();
        await runLocalScreen();
      });
      lotListEl.appendChild(btn);
    }
  }

  async function runLocalScreen() {
    if (receiptPre) receiptPre.textContent = `Screening ${activeLotId} inside local Co-op browser RAM…`;
    const res = await coopVault.screenPlotPredicate({ lotId: activeLotId });
    const cached = coopVault.lastScreenings.get(activeLotId);

    if (!res.ok && res.code === "REVOKED") {
      setBadge(statusBadge, "REVOKED — DO NOT QUERY", "red");
      if (statCustody) { statCustody.textContent = "Revoked"; statCustody.className = "stat-cushion__val stat-cushion__val--red"; }
    } else if (!res.ok) {
      setBadge(statusBadge, res.code || "NO_AGREEMENT", "red");
      if (statCustody) { statCustody.textContent = "Halted"; statCustody.className = "stat-cushion__val stat-cushion__val--red"; }
    } else if (res.canopyBaseline2020?.flagged) {
      setBadge(statusBadge, `2020 Canopy Flag (${res.canopyBaseline2020.canopyOverlapPct}%) · e-STDB Ready`, "amber");
      if (statCustody) { statCustody.textContent = "Sealed"; statCustody.className = "stat-cushion__val stat-cushion__val--pine"; }
    } else {
      setBadge(statusBadge, "2020 Canopy Clear (Non-Binding Baseline)", "pine");
      if (statCustody) { statCustody.textContent = "Sealed"; statCustody.className = "stat-cushion__val stat-cushion__val--pine"; }
    }

    if (res.canopyBaseline2020) {
      if (statCanopy) {
        statCanopy.textContent = `${res.canopyBaseline2020.canopyOverlapPct}%`;
        statCanopy.className = `stat-cushion__val stat-cushion__val--${res.canopyBaseline2020.flagged ? "amber" : "pine"}`;
      }
      if (statPixels) {
        statPixels.textContent = `${res.canopyBaseline2020.canopyPixels}/${res.canopyBaseline2020.totalPixels} px (10m JRC)`;
      }
    } else {
      if (statCanopy) { statCanopy.textContent = "Blocked"; statCanopy.className = "stat-cushion__val stat-cushion__val--red"; }
      if (statPixels) statPixels.textContent = res.code || "Access halted";
    }

    const lotMeta = coopVault.spec?.lots[activeLotId];
    if (statEstdb && statEstdbSub) {
      if (lotMeta?.estdbRef) {
        statEstdb.textContent = "Attached";
        statEstdb.className = "stat-cushion__val stat-cushion__val--pine";
        statEstdbSub.textContent = lotMeta.estdbRef;
      } else {
        statEstdb.textContent = "Missing";
        statEstdb.className = "stat-cushion__val stat-cushion__val--red";
        statEstdbSub.textContent = "Required to rebut canopy flag";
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
    if (cardQrEl) {
      renderPortableCardQr(cardQrEl, lastPortableCard);
    }
    if (cardPre) {
      cardPre.textContent = lastPortableCard
        ? JSON.stringify(lastPortableCard, null, 2)
        : "No active portable card (lot is revoked or blocked).";
    }
  }

  // Native irreversible confirmation modal helper for manual Co-op Admin buttons
  async function confirmNativeDialog(title, sentence, confirmLabel) {
    return new Promise((resolve) => {
      const dialog = document.createElement("dialog");
      dialog.className = "assistant-review";
      const h = document.createElement("h2");
      h.textContent = title;
      const p = document.createElement("p");
      p.textContent = sentence;
      const okBtn = document.createElement("button");
      okBtn.className = "btn btn--primary";
      okBtn.textContent = confirmLabel;
      okBtn.addEventListener("click", () => dialog.close("confirm"));
      const cancelBtn = document.createElement("button");
      cancelBtn.className = "btn";
      cancelBtn.textContent = "Cancel (Keep Sealed)";
      cancelBtn.addEventListener("click", () => dialog.close("decline"));
      dialog.addEventListener("close", () => {
        const accepted = dialog.returnValue === "confirm";
        dialog.remove();
        resolve(accepted);
      });
      dialog.append(h, p, okBtn, cancelBtn);
      document.body.appendChild(dialog);
      dialog.showModal();
    });
  }

  document.getElementById("btn-coop-screen")?.addEventListener("click", runLocalScreen);

  document.getElementById("btn-coop-approve")?.addEventListener("click", async () => {
    const ok = await confirmNativeDialog(
      `Release Art. 9 GeoJSON for ${activeLotId}?`,
      `This irreversible action releases exact >=6-decimal EPSG:4326 farm coordinates and Kementan e-STDB metadata for ${activeLotId} to Nordkaffee GmbH (Hamburg) for EU TRACES NT filing.`,
      "Approve Art. 9 Release"
    );
    if (!ok) return;
    const receipt = await coopVault.approveDdsRelease({
      lotId: activeLotId,
      buyerName: "Nordkaffee GmbH (Hamburg)",
      decision: "APPROVE_ART9_GEOJSON",
      expectedVersion: coopVault.version,
    });
    if (receiptPre) receiptPre.textContent = JSON.stringify(receipt, null, 2);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "patok:coop-decision", receipt }, "*");
    }
    await renderCatalog();
  });

  document.getElementById("btn-coop-redact")?.addEventListener("click", async () => {
    const receipt = await coopVault.approveDdsRelease({
      lotId: activeLotId,
      buyerName: "Nordkaffee GmbH (Hamburg)",
      decision: "COUNTER_REDACT_5KM",
      expectedVersion: coopVault.version,
    });
    if (receiptPre) receiptPre.textContent = JSON.stringify(receipt, null, 2);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "patok:coop-decision", receipt }, "*");
    }
    await renderCatalog();
  });

  document.getElementById("btn-coop-reject")?.addEventListener("click", async () => {
    const receipt = await coopVault.approveDdsRelease({
      lotId: activeLotId,
      buyerName: "Nordkaffee GmbH (Hamburg)",
      decision: "REJECT_NO_AGREEMENT",
      expectedVersion: coopVault.version,
    });
    if (receiptPre) receiptPre.textContent = JSON.stringify(receipt, null, 2);
    setBadge(statusBadge, "NO_AGREEMENT (REJECTED)", "red");
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "patok:coop-decision", receipt }, "*");
    }
    await renderCatalog();
  });

  document.getElementById("btn-coop-revoke")?.addEventListener("click", async () => {
    const ok = await confirmNativeDialog(
      `Revoke all buyer access for ${activeLotId}?`,
      `This signs a custodian revocation token flipping ${activeLotId} to REVOKED — do not query across origins.`,
      "Revoke Access Now"
    );
    if (!ok) return;
    const revReceipt = await coopVault.revokePlotConsent({
      lotId: activeLotId,
      reason: "Custodian revoked lot access from Co-op Admin console.",
      expectedVersion: coopVault.version,
    });
    if (receiptPre) receiptPre.textContent = JSON.stringify(revReceipt, null, 2);
    if (window.parent && window.parent !== window) {
      window.parent.postMessage({ type: "patok:coop-revocation", revReceipt }, "*");
    }
    await renderCatalog();
    await runLocalScreen();
  });

  document.getElementById("btn-copy-card")?.addEventListener("click", async () => {
    if (!lastPortableCard) return;
    const jsonText = JSON.stringify(lastPortableCard, null, 2);
    try {
      await navigator.clipboard.writeText(jsonText);
      const btn = document.getElementById("btn-copy-card");
      if (btn) btn.textContent = "Copied Portable JSON Card!";
      setTimeout(() => { if (btn) btn.textContent = "Copy Portable Non-DNS Card"; }, 1800);
    } catch { /* ignore clipboard denial */ }
  });

  await renderCatalog();
  await runLocalScreen();
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", initCoopPage);
}

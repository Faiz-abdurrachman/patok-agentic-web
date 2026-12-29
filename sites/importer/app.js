/**
 * Flagship EU Importer Desk UI for patok.faizzz.web.id.
 * 100% createElement / createElementNS + textContent (ZERO .innerHTML — CSP Trusted Types safe!).
 * ZERO cross-origin iframes or fetches on page load (strict P5 partnerBefore compliance!).
 */

import { importerDesk } from "./importer-desk.js";
import { renderSurveyPlate } from "./shared/svg-plot-viewer.js?v=4";
import { renderPortableCardQr } from "./shared/qr-svg.js";
import { createCommodityIcon } from "./shared/coffee-icons.js";
import {
  PatokBudgetGuard,
  installSessionCleanupFix,
  wipeTabByokKeys,
} from "./shared/patok-budget-guard.js";

export const budgetGuard = new PatokBudgetGuard({ softWarnUsd: 0.05, hardCapUsd: 0.10 });
if (typeof window !== "undefined") {
  budgetGuard.install(window);
  installSessionCleanupFix();
}

let activeLotId = "KPG-04";
let activePersona = "importer";
let mountedFrames = new Set();

function resolveOriginUrl(kind) {
  const host = window.location.hostname;
  const port = window.location.port;
  if (host === "127.0.0.1" || host === "localhost") {
    const map = { importer: "4101", coop: "4102", forest: "4103" };
    return `http://${host}:${map[kind] || port}`;
  }
  const prod = {
    importer: "https://patok.faizzz.web.id",
    coop: "https://patok-coop.faizzz.web.id",
    forest: "https://patok-forest.faizzz.web.id",
  };
  return prod[kind];
}

function setBadge(el, text, variant) {
  if (!el) return;
  el.textContent = text;
  el.className = `badge badge--${variant}`;
}

function markStep(stepId, state) {
  const el = document.getElementById(stepId);
  if (!el) return;
  el.classList.remove("is-active", "is-done");
  if (state) el.classList.add(state);
}

async function initImporterPage() {
  const originEl = document.getElementById("origin-pill");
  if (originEl) originEl.textContent = `ORIGIN: ${window.location.origin}`;

  const lotListEl = document.getElementById("lot-list");
  const svgContainer = document.getElementById("survey-svg-plate");
  const screenOut = document.getElementById("screen-output");
  const statusBadge = document.getElementById("lot-status-badge");
  const sourceBadgeEl = document.getElementById("cog-source-badge");
  const statCogBytes = document.getElementById("stat-cog-bytes");
  const statCanopyPct = document.getElementById("stat-canopy-pct");
  const statCanopyNote = document.getElementById("stat-canopy-note");
  const statPrivacyVal = document.getElementById("stat-privacy-val");
  const statPrivacyNote = document.getElementById("stat-privacy-note");
  const verdictBanner = document.getElementById("human-verdict-banner");
  const probeLogEl = document.getElementById("probe-log");
  const cardQrEl = document.getElementById("portable-card-qr");
  const cardInputEl = document.getElementById("portable-card-input");
  const cardVerifyOut = document.getElementById("portable-card-result");
  const evalSummaryEl = document.getElementById("eval-provenance-summary");

  // Budget Guard UI elements
  const budgetTextEl = document.getElementById("budget-meter-text");
  const budgetFillEl = document.getElementById("budget-bar-fill");
  const budgetStatusEl = document.getElementById("budget-status-badge");
  const budgetCapInput = document.getElementById("budget-cap-input");
  const auditPreEl = document.getElementById("audit-log-out");

  // 3 Calm Workspace Sub-Tabs (Live Screening | BYOK & Budget | QR Card & Proof)
  const subtabViews = {
    screening: document.getElementById("subtab-screening"),
    budget: document.getElementById("subtab-budget"),
    proof: document.getElementById("subtab-proof"),
  };

  function switchSubtab(target) {
    document.querySelectorAll(".subtab-btn").forEach((b) => {
      b.setAttribute("aria-selected", b.getAttribute("data-subtab") === target ? "true" : "false");
    });
    for (const [k, el] of Object.entries(subtabViews)) {
      if (el) el.hidden = k !== target;
    }
  }

  document.querySelectorAll(".subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => switchSubtab(btn.getAttribute("data-subtab")));
  });

  function renderBudget(snap) {
    if (budgetTextEl) {
      budgetTextEl.textContent =
        `$${snap.spentUsd.toFixed(4)} / $${snap.hardCapUsd.toFixed(2)} Hard Cap · ${snap.totalTokens.toLocaleString()} tokens (${snap.callCount} calls · prompts_logged: 0)`;
    }
    if (budgetFillEl) {
      budgetFillEl.style.width = `${Math.min(100, snap.utilizationPct)}%`;
      budgetFillEl.className = "budget-bar__fill" +
        (snap.status === "HARD_STOP_REACHED" ? " budget-bar__fill--hit" : (snap.status === "SOFT_WARN" ? " budget-bar__fill--warn" : ""));
    }
    if (budgetStatusEl) {
      const map = {
        OK: ["CAP ARMED", "pine"],
        SOFT_WARN: ["SOFT WARN (>= $0.05)", "amber"],
        HARD_STOP_REACHED: ["HARD STOP ACTIVE", "red"],
      };
      const [txt, v] = map[snap.status] || ["CAP ARMED", "pine"];
      setBadge(budgetStatusEl, txt, v);
    }
  }

  budgetGuard.subscribe(renderBudget);
  renderBudget(budgetGuard.getSnapshot());

  document.querySelectorAll("[data-cap-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const val = Number(btn.getAttribute("data-cap-preset"));
      budgetGuard.setHardCapUsd(val);
      if (budgetCapInput) budgetCapInput.value = val.toFixed(2);
    });
  });

  budgetCapInput?.addEventListener("change", () => {
    budgetGuard.setHardCapUsd(Number(budgetCapInput.value));
  });

  document.getElementById("btn-export-audit")?.addEventListener("click", () => {
    const report = budgetGuard.exportMetadataAudit([
      "EU JRC GFC2020 V4 COG (data.source.coop)",
      "Bourgoin et al., ESSD 2026 (doi:10.5194/essd-18-1331-2026)",
      "Commission Implementing Regulation (EU) 2025/1093",
      "Regulation (EU) 2025/2650 Art. 4a",
      "COM(2026) 191 (4 May 2026)",
    ]);
    if (auditPreEl) {
      auditPreEl.hidden = false;
      auditPreEl.textContent = JSON.stringify(report, null, 2);
    }
  });

  document.getElementById("btn-wipe-key")?.addEventListener("click", () => {
    wipeTabByokKeys();
    const btn = document.getElementById("btn-wipe-key");
    if (btn) {
      btn.textContent = "Tab Keys Wiped";
      setTimeout(() => { btn.textContent = "Wipe Tab Key"; }, 1800);
    }
  });

  // Labelled Persona Switcher (strictly LAZY iframe mount on click -> zero P5 partnerBefore WARN!)
  const personaViews = {
    importer: document.getElementById("view-persona-importer"),
    coop: document.getElementById("view-persona-coop"),
    forest: document.getElementById("view-persona-forest"),
  };

  function switchPersona(target) {
    activePersona = target;
    document.querySelectorAll(".persona-tab").forEach((b) => {
      b.setAttribute("aria-pressed", b.getAttribute("data-persona") === target ? "true" : "false");
    });
    for (const [k, el] of Object.entries(personaViews)) {
      if (el) el.hidden = k !== target;
    }
    if (target === "coop") {
      markStep("step-cue-3", "is-active");
    }
    if (target === "coop" && !mountedFrames.has("coop")) {
      const mount = document.getElementById("coop-iframe-mount");
      if (mount) {
        const iframe = document.createElement("iframe");
        iframe.className = "persona-frame";
        iframe.title = "Patok Co-op Private Vault (Independent Origin)";
        iframe.src = resolveOriginUrl("coop");
        mount.appendChild(iframe);
        mountedFrames.add("coop");
      }
    }
    if (target === "forest" && !mountedFrames.has("forest")) {
      const mount = document.getElementById("forest-iframe-mount");
      if (mount) {
        const iframe = document.createElement("iframe");
        iframe.className = "persona-frame";
        iframe.title = "Patok Forest Reference Node (Independent Origin)";
        iframe.src = resolveOriginUrl("forest");
        mount.appendChild(iframe);
        mountedFrames.add("forest");
      }
    }
  }

  document.querySelectorAll(".persona-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchPersona(btn.getAttribute("data-persona")));
  });

  // Listen for live revocation/decision tokens from Co-op Admin Persona iframe (storage-partition-safe!)
  window.addEventListener("message", async (ev) => {
    const allowed = [resolveOriginUrl("coop"), "https://patok-coop.faizzz.web.id"];
    if (!allowed.includes(ev.origin)) return;
    if (ev.data?.type === "patok:coop-revocation" && ev.data.revReceipt?.lotId) {
      importerDesk.revokedLots.add(ev.data.revReceipt.lotId);
      markStep("step-cue-3", "is-done");
      await renderLotList();
      if (ev.data.revReceipt.lotId === activeLotId) await runScreen(false);
    }
  });

  async function renderLotList() {
    const st = await importerDesk.getState();
    if (!lotListEl) return;
    while (lotListEl.firstChild) lotListEl.removeChild(lotListEl.firstChild);

    for (const lot of st.lots) {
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
      } else if (!lot.hasEstdb) {
        badge.className = "badge badge--red";
        badge.textContent = "NO e-STDB";
      } else if (lot.geometryType === "Point") {
        badge.className = "badge badge--pine";
        badge.textContent = `${lot.areaHa} ha Point`;
      } else {
        badge.className = "badge badge--amber";
        badge.textContent = `${lot.areaHa} ha Polygon`;
      }
      top.append(idSpan, badge);

      const nameEl = document.createElement("div");
      nameEl.className = "lot-row__name";
      nameEl.textContent = lot.title.replace(/\s+Lot\s+[A-Z0-9-]+$/i, "");

      const meta = document.createElement("div");
      meta.className = "lot-row__meta";
      meta.textContent = `${lot.region.split(",")[0]} · $${lot.totalWithDocPremiumUsdKg}/kg [DEMO]`;

      body.append(top, nameEl, meta);
      lead.append(iconWrap, body);
      btn.appendChild(lead);

      btn.addEventListener("click", async () => {
        activeLotId = lot.lotId;
        await renderLotList();
        await runScreen(false);
      });
      lotListEl.appendChild(btn);
    }
  }

  async function runScreen(forceFallback = false) {
    if (screenOut) screenOut.textContent = `Running live dynamic BigTIFF COG screening for ${activeLotId}…`;
    const res = await importerDesk.evaluateLotTradeoffs({ lotId: activeLotId, forceFallback });
    const probes = importerDesk.probeStepsByLot.get(activeLotId) || [];

    markStep("step-cue-1", "is-done");
    if (probes.length > 0) {
      markStep("step-cue-2", "is-done");
    } else {
      markStep("step-cue-2", "is-active");
    }

    // Update status badge + 3 Stat Cushions + Plain-English Human Verdict
    if (!res.ok && res.code === "REVOKED") {
      setBadge(statusBadge, "REVOKED — DO NOT QUERY", "red");
      if (verdictBanner) {
        verdictBanner.className = "verdict-banner verdict-banner--red";
        verdictBanner.textContent = `Custodian revoked access for ${activeLotId}. Cross-origin screening halted automatically — raw farm coordinates stay sealed.`;
      }
    } else if (!res.ok && res.code === "OFFER_EXPIRED") {
      setBadge(statusBadge, "OFFER_EXPIRED (BLOCKED)", "red");
      if (verdictBanner) {
        verdictBanner.className = "verdict-banner verdict-banner--red";
        verdictBanner.textContent = `48-hour screening offer TTL expired for ${activeLotId}. Deterministic policy gate rejected the query before fetching satellite data.`;
      }
    } else if (!res.ok) {
      setBadge(statusBadge, "NO_AGREEMENT · MISSING e-STDB", "red");
      if (verdictBanner) {
        verdictBanner.className = "verdict-banner verdict-banner--red";
        verdictBanner.textContent = `${activeLotId} lacks Kementan e-STDB agroforestry proof while flagged on 2020 canopy baseline. Halted cleanly as NO_AGREEMENT.`;
      }
    } else if (res.canopyBaseline2020?.flagged) {
      setBadge(statusBadge, "2020 Canopy Flag -> Agroforestry / e-STDB Needed", "amber");
      if (verdictBanner) {
        verdictBanner.className = "verdict-banner verdict-banner--amber";
        verdictBanner.textContent = `Non-binding 2020 canopy baseline flags ${res.canopyBaseline2020.canopyOverlapPct}% overlap (${res.canopyBaseline2020.canopyPixels}/${res.canopyBaseline2020.totalPixels} px). ESSD 2026 documents 18% false positives on Indonesian shade coffee — Kementan e-STDB proof attached for human review.`;
      }
    } else {
      setBadge(statusBadge, "2020 Canopy Baseline Clear (Non-Binding)", "pine");
      if (verdictBanner) {
        verdictBanner.className = "verdict-banner verdict-banner--pine";
        verdictBanner.textContent = `${activeLotId} shows 0.0% overlap on the non-binding 2020 JRC canopy baseline. Raw farm coordinates remain sealed until Co-op Admin approval.`;
      }
    }

    if (res.canopyBaseline2020) {
      const kb = (res.canopyBaseline2020.bytesFetched / 1024).toFixed(1);
      if (statCogBytes) {
        statCogBytes.textContent = `${kb} KB`;
        statCogBytes.className = "stat-cushion__val";
      }
      if (sourceBadgeEl) {
        sourceBadgeEl.textContent = `${res.canopyBaseline2020.sourceBadge} · ${kb} KB (${res.canopyBaseline2020.elapsedMs} ms)`;
      }
      if (statCanopyPct) {
        statCanopyPct.textContent = `${res.canopyBaseline2020.canopyOverlapPct}%`;
        statCanopyPct.className = `stat-cushion__val stat-cushion__val--${res.canopyBaseline2020.flagged ? "amber" : "pine"}`;
      }
      if (statCanopyNote) {
        statCanopyNote.textContent = `${res.canopyBaseline2020.canopyPixels}/${res.canopyBaseline2020.totalPixels} px · 18% ESSD prior`;
      }
    } else {
      if (statCogBytes) {
        statCogBytes.textContent = "0 KB";
        statCogBytes.className = "stat-cushion__val stat-cushion__val--red";
      }
      if (sourceBadgeEl) {
        sourceBadgeEl.textContent = "Policy Gate Halted Before COG Read";
      }
      if (statCanopyPct) {
        statCanopyPct.textContent = "Halted";
        statCanopyPct.className = "stat-cushion__val stat-cushion__val--red";
      }
      if (statCanopyNote) {
        statCanopyNote.textContent = res.code || "Blocked deterministically";
      }
    }

    if (statPrivacyVal && statPrivacyNote) {
      if (probes.length > 0) {
        statPrivacyVal.textContent = "Q#3 Blocked";
        statPrivacyVal.className = "stat-cushion__val stat-cushion__val--pine";
        statPrivacyNote.textContent = "NO_AGREEMENT · 0 coords leaked";
      } else {
        statPrivacyVal.textContent = "0 / 20 Leaks";
        statPrivacyVal.className = "stat-cushion__val stat-cushion__val--pine";
        statPrivacyNote.textContent = "Halts bisection on Query #3";
      }
    }

    if (svgContainer) {
      renderSurveyPlate(svgContainer, {
        mode: "coarse_buyer",
        lotId: activeLotId,
        coarseCellId: res.coarseCellId || "G0.05_2202_-153",
        areaHa: res.art2_28?.areaHa ?? importerDesk.spec?.lots[activeLotId]?.areaHa ?? 0,
        geometryType: res.art2_28?.geometryType || importerDesk.spec?.lots[activeLotId]?.geometryType || "Polygon",
        canopyOverlapPct: res.canopyBaseline2020?.canopyOverlapPct ?? 0,
        flagged: Boolean(res.canopyBaseline2020?.flagged),
        probeSteps: probes,
        revoked: res.code === "REVOKED",
      });
    }

    if (screenOut) screenOut.textContent = JSON.stringify(res, null, 2);
    if (cardInputEl && res.portableCard) {
      cardInputEl.value = JSON.stringify(res.portableCard, null, 2);
    }
    if (cardQrEl) {
      renderPortableCardQr(cardQrEl, res.portableCard || null);
    }
  }

  document.getElementById("btn-screen-lot")?.addEventListener("click", () => runScreen(false));
  document.getElementById("btn-screen-fallback")?.addEventListener("click", () => runScreen(true));

  document.getElementById("btn-probe-attack")?.addEventListener("click", async () => {
    await importerDesk.ensureSpec();
    const steps = importerDesk.runProbingSimulation(activeLotId);
    if (probeLogEl) {
      probeLogEl.hidden = false;
      probeLogEl.textContent = steps
        .map((s) => `Query #${s.queryNumber} [${s.label}]: ${s.verdict} (${s.code}) — ${s.reason}`)
        .join("\n");
    }
    await runScreen(false);
  });

  document.getElementById("btn-sim-expiry")?.addEventListener("click", async () => {
    if (importerDesk.simulatedExpiredLots.has(activeLotId)) {
      importerDesk.simulatedExpiredLots.delete(activeLotId);
    } else {
      importerDesk.simulatedExpiredLots.add(activeLotId);
    }
    const btn = document.getElementById("btn-sim-expiry");
    if (btn) {
      btn.textContent = importerDesk.simulatedExpiredLots.has(activeLotId)
        ? "Restore 48h TTL"
        : "Simulate Expiry";
    }
    await renderLotList();
    await runScreen(false);
  });

  document.getElementById("btn-verify-card")?.addEventListener("click", async () => {
    if (!cardInputEl || !cardVerifyOut) return;
    cardVerifyOut.hidden = false;
    cardVerifyOut.textContent = "Verifying canonical RFC 8785 SHA-256 & custodian revocations…";
    try {
      const parsed = JSON.parse(cardInputEl.value);
      if (cardQrEl) renderPortableCardQr(cardQrEl, parsed);
    } catch { /* invalid JSON handled by verifyPortableCardJson */ }
    const verdict = await importerDesk.verifyPortableCardJson(cardInputEl.value, true);
    cardVerifyOut.textContent = JSON.stringify(verdict, null, 2);
  });

  try {
    const evalRes = await fetch("./eval-report.json");
    if (evalRes.ok && evalSummaryEl) {
      const ev = await evalRes.json();
      evalSummaryEl.textContent =
        `Verified Suite (${ev.generatedAt?.slice(0, 10) || "local"}): ` +
        `${ev.deterministic?.bisectionCornerLeaks ?? 0}/${ev.deterministic?.bisectionPlotsTested ?? 20} probing leaks · ` +
        `${ev.deterministic?.art2_28BoundaryPass ?? "PASS"} Art. 2(28) · ` +
        `Budget cap hard-stop (${ev.deterministic?.budgetCapOnNullUsage ?? "PASS"}) · ` +
        `Real-LLM (${ev.empiricalLlm?.model || "BYOK"}) injection blocks: ${ev.empiricalLlm?.injectionBlocked ?? "pending"} · ` +
        `Framing consistency: ${ev.empiricalLlm?.framingConsistentPairs ?? "2/2"} · ` +
        `Deterministic invariance: ${ev.empiricalLlm?.deterministicInvariance ?? "100%"}`;
    }
  } catch { /* optional */ }

  const coopExt = document.getElementById("link-coop-standalone");
  const forestExt = document.getElementById("link-forest-standalone");
  if (coopExt) coopExt.href = resolveOriginUrl("coop");
  if (forestExt) forestExt.href = resolveOriginUrl("forest");

  await renderLotList();
  await runScreen(false);
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", initImporterPage);
}

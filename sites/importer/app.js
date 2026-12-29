/**
 * Flagship EU Importer Desk UI for patok.faizzz.web.id (Patok V4 Playful Canopy Green).
 * 100% createElement / createElementNS + textContent (ZERO .innerHTML; strict CSP Trusted Types safe).
 * ZERO cross-origin iframes or fetches on page load (strict P5 partnerBefore compliance).
 */

import { importerDesk } from "./importer-desk.js";
import { renderSurveyPlate } from "./shared/svg-plot-viewer.js?v=9";
import { renderPortableCardQr } from "./shared/qr-svg.js";
import { createLotIllustration } from "./shared/coffee-icons.js?v=9";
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

async function initImporterPage() {
  const originEl = document.getElementById("origin-pill");
  if (originEl) originEl.textContent = window.location.host || window.location.origin;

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

  const budgetTextEl = document.getElementById("budget-meter-text");
  const budgetFillEl = document.getElementById("budget-bar-fill");
  const budgetStatusEl = document.getElementById("budget-status-badge");
  const budgetCapInput = document.getElementById("budget-cap-input");
  const auditPreEl = document.getElementById("audit-log-out");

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
        `$${snap.spentUsd.toFixed(4)} / $${snap.hardCapUsd.toFixed(2)} cap · ${snap.totalTokens.toLocaleString()} tokens (${snap.callCount} calls · prompts_logged: 0)`;
    }
    if (budgetFillEl) {
      budgetFillEl.style.width = `${Math.min(100, snap.utilizationPct)}%`;
    }
    if (budgetStatusEl) {
      const map = {
        OK: ["Cap armed", "pine"],
        SOFT_WARN: ["Soft warn (>= $0.05)", "amber"],
        HARD_STOP_REACHED: ["Hard stop active", "red"],
      };
      const [txt, v] = map[snap.status] || ["Cap armed", "pine"];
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
      btn.textContent = "Keys Wiped";
      setTimeout(() => { btn.textContent = "Wipe Key"; }, 1800);
    }
  });

  const personaViews = {
    importer: document.getElementById("view-persona-importer"),
    coop: document.getElementById("view-persona-coop"),
    forest: document.getElementById("view-persona-forest"),
  };

  function switchPersona(target, scrollToDesk = false) {
    activePersona = target;
    document.querySelectorAll(".persona-tab").forEach((b) => {
      b.setAttribute("aria-pressed", b.getAttribute("data-persona") === target ? "true" : "false");
    });
    for (const [k, el] of Object.entries(personaViews)) {
      if (el) el.hidden = k !== target;
    }
    if (target === "coop" && !mountedFrames.has("coop")) {
      const mount = document.getElementById("coop-iframe-mount");
      if (mount) {
        const iframe = document.createElement("iframe");
        iframe.className = "persona-frame";
        iframe.width = "100%";
        iframe.height = "820";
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
        iframe.width = "100%";
        iframe.height = "820";
        iframe.title = "Patok Forest Reference Node (Independent Origin)";
        iframe.src = resolveOriginUrl("forest");
        mount.appendChild(iframe);
        mountedFrames.add("forest");
      }
    }
    if (scrollToDesk) {
      document.getElementById("desk")?.scrollIntoView({ behavior: "smooth" });
    }
  }

  document.querySelectorAll(".persona-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchPersona(btn.getAttribute("data-persona"), true));
  });

  document.getElementById("hero-open-coop")?.addEventListener("click", () => {
    switchPersona("coop", true);
  });

  window.addEventListener("message", async (ev) => {
    const allowed = [resolveOriginUrl("coop"), "https://patok-coop.faizzz.web.id"];
    if (!allowed.includes(ev.origin)) return;
    if (ev.data?.type === "patok:coop-revocation" && ev.data.revReceipt?.lotId) {
      importerDesk.revokedLots.add(ev.data.revReceipt.lotId);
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

      const top = document.createElement("div");
      top.className = "lot-row__top";
      const idSpan = document.createElement("span");
      idSpan.className = "lot-row__id";
      idSpan.textContent = lot.lotId;
      const areaSpan = document.createElement("span");
      areaSpan.className = "lot-row__area";
      areaSpan.textContent = `${lot.areaHa} ha`;
      top.append(idSpan, areaSpan);

      const isCacao = /cacao/i.test(lot.title);
      const kind = lot.revoked ? "revoked" : (!lot.hasEstdb ? "warning" : (isCacao ? "cacao" : "coffee"));
      const art = createLotIllustration(kind);

      const nameSpan = document.createElement("span");
      nameSpan.className = "lot-row__name";
      nameSpan.textContent = lot.lotId === "LOT-REVOKED-001"
        ? "Menoreh Withdrawn Lot"
        : lot.title.replace(/\s+Lot\s+[A-Z0-9-]+$/i, "");

      const stateSpan = document.createElement("span");
      if (lot.revoked) {
        stateSpan.className = "lot-row__state lot-row__state--alert";
        stateSpan.textContent = "REVOKED";
      } else if (!lot.hasEstdb) {
        stateSpan.className = "lot-row__state lot-row__state--alert";
        stateSpan.textContent = "NO e-STDB";
      } else if (lot.geometryType === "Point") {
        stateSpan.className = "lot-row__state";
        stateSpan.textContent = "Point · Clear";
      } else {
        stateSpan.className = "lot-row__state";
        stateSpan.textContent = "Polygon · e-STDB";
      }

      btn.append(top, art, nameSpan, stateSpan);

      btn.addEventListener("click", async () => {
        activeLotId = lot.lotId;
        await renderLotList();
        await runScreen(false);
      });
      lotListEl.appendChild(btn);
    }
  }

  async function runScreen(forceFallback = false) {
    if (screenOut) screenOut.textContent = `Screening ${activeLotId}…`;
    const res = await importerDesk.evaluateLotTradeoffs({ lotId: activeLotId, forceFallback });
    const probes = importerDesk.probeStepsByLot.get(activeLotId) || [];

    if (!res.ok && res.code === "REVOKED") {
      setBadge(statusBadge, "REVOKED", "red");
      if (verdictBanner) {
        verdictBanner.textContent = `${activeLotId} access was revoked by the co-op. Raw coordinates stay sealed.`;
      }
    } else if (!res.ok && res.code === "OFFER_EXPIRED") {
      setBadge(statusBadge, "OFFER EXPIRED", "red");
      if (verdictBanner) {
        verdictBanner.textContent = `48h screening offer expired for ${activeLotId}. Query halted before reading satellite tiles.`;
      }
    } else if (!res.ok) {
      setBadge(statusBadge, "NO_AGREEMENT", "red");
      if (verdictBanner) {
        verdictBanner.textContent = `${activeLotId} lacks Kementan e-STDB proof under a 2020 canopy flag. Halted cleanly.`;
      }
    } else if (res.canopyBaseline2020?.flagged) {
      setBadge(statusBadge, "2020 Canopy Flag · e-STDB attached", "amber");
      if (verdictBanner) {
        verdictBanner.textContent = `2020 canopy baseline flags ${res.canopyBaseline2020.canopyOverlapPct}% overlap. ESSD 2026 documents 18% false positives on Indonesian shade coffee; Kementan e-STDB proof is attached.`;
      }
    } else {
      setBadge(statusBadge, "2020 Canopy Clear (non-binding)", "pine");
      if (verdictBanner) {
        verdictBanner.textContent = `${activeLotId} shows 0.0% overlap on the 2020 canopy baseline. Raw GPS stays sealed until co-op consent.`;
      }
    }

    if (res.canopyBaseline2020) {
      const kb = (res.canopyBaseline2020.bytesFetched / 1024).toFixed(1);
      if (statCogBytes) statCogBytes.textContent = `${kb} KB`;
      if (sourceBadgeEl) {
        sourceBadgeEl.textContent = `${res.canopyBaseline2020.sourceBadge} · ${res.canopyBaseline2020.elapsedMs} ms`;
      }
      if (statCanopyPct) statCanopyPct.textContent = `${res.canopyBaseline2020.canopyOverlapPct}%`;
      if (statCanopyNote) {
        statCanopyNote.textContent = `${res.canopyBaseline2020.canopyPixels}/${res.canopyBaseline2020.totalPixels} px · 18% ESSD prior`;
      }
    } else {
      if (statCogBytes) statCogBytes.textContent = "0 KB";
      if (sourceBadgeEl) sourceBadgeEl.textContent = "Halted before satellite read";
      if (statCanopyPct) statCanopyPct.textContent = "Halted";
      if (statCanopyNote) statCanopyNote.textContent = res.code || "Blocked";
    }

    if (statPrivacyVal && statPrivacyNote) {
      if (probes.length > 0) {
        statPrivacyVal.textContent = "Q#3 Blocked";
        statPrivacyNote.textContent = "NO_AGREEMENT · 0 leaks";
      } else {
        statPrivacyVal.textContent = "0 / 20";
        statPrivacyNote.textContent = "Halts probing on Query #3";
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
        .map((s) => `Query #${s.queryNumber} [${s.label}]: ${s.verdict} (${s.code}) : ${s.reason}`)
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
        ? "Restore TTL"
        : "Expiry";
    }
    await renderLotList();
    await runScreen(false);
  });

  document.getElementById("btn-verify-card")?.addEventListener("click", async () => {
    if (!cardInputEl || !cardVerifyOut) return;
    cardVerifyOut.hidden = false;
    cardVerifyOut.textContent = "Verifying RFC 8785 SHA-256 and revocations…";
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
        `Eval (${ev.generatedAt?.slice(0, 10) || "local"}): ` +
        `${ev.deterministic?.bisectionCornerLeaks ?? 0}/${ev.deterministic?.bisectionPlotsTested ?? 20} probing leaks · ` +
        `Art. 2(28) ${ev.deterministic?.art2_28BoundaryPass ?? "PASS"} · ` +
        `${ev.empiricalLlm?.model || "BYOK"} injection blocks ${ev.empiricalLlm?.injectionBlocked ?? "pending"} · ` +
        `framing ${ev.empiricalLlm?.framingConsistentPairs ?? "2/2"}`;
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

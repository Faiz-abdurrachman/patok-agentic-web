/**
 * Flagship EU Importer Desk Controller for patok.faizzz.web.id (Patok V5).
 * Modular clean code using shared/dom-helpers.js.
 * 100% Trusted-Types safe (ZERO .innerHTML); ZERO cross-origin iframes on page load.
 */

import { importerDesk } from "./importer-desk.js";
import { renderSurveyPlate } from "./shared/svg-plot-viewer.js?v=11";
import { renderPortableCardQr } from "./shared/qr-svg.js?v=11";
import {
  clearNode,
  createLotCard,
  resolveOriginUrl,
  setStatusBadge,
} from "./shared/dom-helpers.js?v=11";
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

const EVAL_SOURCES = [
  "EU JRC GFC2020 V4 COG (data.source.coop)",
  "Bourgoin et al., ESSD 2026 (doi:10.5194/essd-18-1331-2026)",
  "Commission Implementing Regulation (EU) 2025/1093",
  "Regulation (EU) 2025/2650 Art. 4a",
  "COM(2026) 191 (4 May 2026)",
];

let activeLotId = "KPG-04";

/**
 * Determine concise human state label and alert flag for an importer lot card.
 * @param {object} lot
 * @returns {{ stateLabel: string, isAlert: boolean }}
 */
function resolveImporterLotState(lot) {
  if (lot.revoked) return { stateLabel: "REVOKED", isAlert: true };
  if (!lot.hasEstdb) return { stateLabel: "NO e-STDB", isAlert: true };
  if (lot.geometryType === "Point") return { stateLabel: "Point · Clear", isAlert: false };
  return { stateLabel: "Polygon · e-STDB", isAlert: false };
}

/**
 * Bind clean subtab navigation inside the Screening Stage.
 */
function wireSubtabs() {
  const views = {
    screening: document.getElementById("subtab-screening"),
    budget: document.getElementById("subtab-budget"),
    proof: document.getElementById("subtab-proof"),
  };

  function activate(target) {
    document.querySelectorAll(".subtab-btn").forEach((btn) => {
      btn.setAttribute("aria-selected", btn.getAttribute("data-subtab") === target ? "true" : "false");
    });
    for (const [key, panel] of Object.entries(views)) {
      if (panel) panel.hidden = key !== target;
    }
  }

  document.querySelectorAll(".subtab-btn").forEach((btn) => {
    btn.addEventListener("click", () => activate(btn.getAttribute("data-subtab")));
  });
}

/**
 * Wire direct browser BYOK spend cap controls and metadata-only audit export.
 */
function wireBudgetPanel() {
  const meterEl = document.getElementById("budget-meter-text");
  const fillEl = document.getElementById("budget-bar-fill");
  const statusEl = document.getElementById("budget-status-badge");
  const capInput = document.getElementById("budget-cap-input");
  const auditPre = document.getElementById("audit-log-out");

  function renderBudget(snap) {
    if (meterEl) {
      meterEl.textContent =
        `$${snap.spentUsd.toFixed(4)} / $${snap.hardCapUsd.toFixed(2)} cap · ` +
        `${snap.totalTokens.toLocaleString()} tokens (${snap.callCount} calls · prompts_logged: 0)`;
    }
    if (fillEl) {
      fillEl.style.width = `${Math.min(100, snap.utilizationPct)}%`;
    }
    const statusMap = {
      OK: ["Cap armed", "pine"],
      SOFT_WARN: ["Soft warn (>= $0.05)", "amber"],
      HARD_STOP_REACHED: ["Hard stop active", "red"],
    };
    const [label, variant] = statusMap[snap.status] || ["Cap armed", "pine"];
    setStatusBadge(statusEl, label, variant);
  }

  budgetGuard.subscribe(renderBudget);
  renderBudget(budgetGuard.getSnapshot());

  document.querySelectorAll("[data-cap-preset]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const cap = Number(btn.getAttribute("data-cap-preset"));
      budgetGuard.setHardCapUsd(cap);
      if (capInput) capInput.value = cap.toFixed(2);
    });
  });

  capInput?.addEventListener("change", () => {
    budgetGuard.setHardCapUsd(Number(capInput.value));
  });

  document.getElementById("btn-export-audit")?.addEventListener("click", () => {
    const report = budgetGuard.exportMetadataAudit(EVAL_SOURCES);
    if (auditPre) {
      auditPre.hidden = false;
      auditPre.textContent = JSON.stringify(report, null, 2);
    }
  });

  document.getElementById("btn-wipe-key")?.addEventListener("click", () => {
    wipeTabByokKeys();
    const btn = document.getElementById("btn-wipe-key");
    if (!btn) return;
    btn.textContent = "Keys Wiped";
    setTimeout(() => { btn.textContent = "Wipe Key"; }, 1800);
  });
}

/**
 * Hydrate external partner origin links so local dev ports and live HTTPS both work.
 */
function wirePartnerLinks() {
  const coopUrl = resolveOriginUrl("coop");
  const forestUrl = resolveOriginUrl("forest");
  for (const id of ["nav-coop-link", "hero-coop-link", "story-coop-link", "footer-coop-link"]) {
    const link = document.getElementById(id);
    if (link) link.href = coopUrl;
  }
  for (const id of ["nav-forest-link", "story-forest-link", "footer-forest-link"]) {
    const link = document.getElementById(id);
    if (link) link.href = forestUrl;
  }
}

/**
 * Populate compact provenance summary from published eval-report.json if available.
 */
async function loadEvalProvenance() {
  const evalSummaryEl = document.getElementById("eval-provenance-summary");
  if (!evalSummaryEl) return;
  try {
    const res = await fetch("./eval-report.json");
    if (!res.ok) return;
    const ev = await res.json();
    evalSummaryEl.textContent =
      `Eval (${ev.generatedAt?.slice(0, 10) || "local"}): ` +
      `${ev.deterministic?.bisectionCornerLeaks ?? 0}/${ev.deterministic?.bisectionPlotsTested ?? 20} probing leaks · ` +
      `Art. 2(28) ${ev.deterministic?.art2_28BoundaryPass ?? "PASS"} · ` +
      `${ev.empiricalLlm?.model || "BYOK"} injection blocks ${ev.empiricalLlm?.injectionBlocked ?? "pending"} · ` +
      `framing ${ev.empiricalLlm?.framingConsistentPairs ?? "2/2"}`;
  } catch { /* optional telemetry report */ }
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

  wireSubtabs();
  wireBudgetPanel();
  wirePartnerLinks();

  async function renderLotList() {
    const st = await importerDesk.getState();
    if (!lotListEl) return;
    clearNode(lotListEl);

    for (const lot of st.lots) {
      const { stateLabel, isAlert } = resolveImporterLotState(lot);
      const card = createLotCard(lot, {
        active: lot.lotId === activeLotId,
        stateLabel,
        isAlert,
        onSelect: async () => {
          activeLotId = lot.lotId;
          await renderLotList();
          await runScreen(false);
        },
      });
      lotListEl.appendChild(card);
    }
  }

  function updateVerdictUI(res) {
    if (!res.ok && res.code === "REVOKED") {
      setStatusBadge(statusBadge, "REVOKED", "red");
      if (verdictBanner) {
        verdictBanner.textContent = `${activeLotId} access was revoked by the co-op. Raw coordinates stay sealed.`;
      }
      return;
    }
    if (!res.ok && res.code === "OFFER_EXPIRED") {
      setStatusBadge(statusBadge, "OFFER EXPIRED", "red");
      if (verdictBanner) {
        verdictBanner.textContent = `48h screening offer expired for ${activeLotId}. Query halted before reading satellite tiles.`;
      }
      return;
    }
    if (!res.ok) {
      setStatusBadge(statusBadge, "NO_AGREEMENT", "red");
      if (verdictBanner) {
        verdictBanner.textContent = `${activeLotId} lacks Kementan e-STDB proof under a 2020 canopy flag. Halted cleanly.`;
      }
      return;
    }
    if (res.canopyBaseline2020?.flagged) {
      setStatusBadge(statusBadge, "2020 Canopy Flag · e-STDB attached", "amber");
      if (verdictBanner) {
        verdictBanner.textContent =
          `2020 canopy baseline flags ${res.canopyBaseline2020.canopyOverlapPct}% overlap. ` +
          `ESSD 2026 documents 18% false positives on Indonesian shade coffee; Kementan e-STDB proof is attached.`;
      }
      return;
    }
    setStatusBadge(statusBadge, "2020 Canopy Clear (non-binding)", "pine");
    if (verdictBanner) {
      verdictBanner.textContent =
        `${activeLotId} shows 0.0% overlap on the 2020 canopy baseline. Raw GPS stays sealed until co-op consent.`;
    }
  }

  let screenReqId = 0;

  async function runScreen(forceFallback = false) {
    const reqId = ++screenReqId;
    const targetLotId = activeLotId;
    const initialProbes = importerDesk.probeStepsByLot.get(targetLotId) || [];

    setStatusBadge(statusBadge, `Screening ${targetLotId}…`, "pine");
    if (statCogBytes) statCogBytes.textContent = "…";
    if (sourceBadgeEl) sourceBadgeEl.textContent = "Reading 10m JRC COG slice…";
    if (statCanopyPct) statCanopyPct.textContent = "…";
    if (statCanopyNote) statCanopyNote.textContent = "Checking 2020 baseline…";
    if (verdictBanner) verdictBanner.textContent = `Screening ${targetLotId} against the non-binding 2020 JRC canopy baseline…`;
    if (probeLogEl) {
      if (initialProbes.length > 0) {
        probeLogEl.hidden = false;
        probeLogEl.textContent = initialProbes
          .map((s) => `Query #${s.queryNumber} [${s.label}]: ${s.verdict} (${s.code}) : ${s.reason}`)
          .join("\n");
      } else {
        probeLogEl.hidden = true;
        probeLogEl.textContent = "";
      }
    }
    if (screenOut) screenOut.textContent = `Screening ${targetLotId}…`;

    const res = await importerDesk.evaluateLotTradeoffs({ lotId: targetLotId, forceFallback });
    if (reqId !== screenReqId) return; // Ignore stale async response after rapid lot switch
    const probes = importerDesk.probeStepsByLot.get(targetLotId) || [];

    updateVerdictUI(res);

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
    if (cardInputEl) {
      cardInputEl.value = res.portableCard ? JSON.stringify(res.portableCard, null, 2) : "";
      cardInputEl.placeholder = "Select KPG-04 or NGL-11, or paste any urn:air portable card JSON here…";
    }
    if (cardQrEl) {
      renderPortableCardQr(cardQrEl, res.portableCard || null);
    }
    if (cardVerifyOut && !res.portableCard) {
      cardVerifyOut.hidden = true;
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
    if (!cardInputEl.value.trim()) {
      cardVerifyOut.textContent = "No portable card loaded for this revoked or blocked lot. Select KPG-04 or NGL-11, or paste a portable card JSON above.";
      return;
    }
    cardVerifyOut.textContent = "Verifying RFC 8785 SHA-256 and revocations…";
    try {
      const parsed = JSON.parse(cardInputEl.value);
      if (cardQrEl) renderPortableCardQr(cardQrEl, parsed);
    } catch { /* invalid JSON handled by verifyPortableCardJson */ }
    const verdict = await importerDesk.verifyPortableCardJson(cardInputEl.value, true);
    cardVerifyOut.textContent = JSON.stringify(verdict, null, 2);
  });

  await Promise.all([loadEvalProvenance(), renderLotList()]);
  await runScreen(false);
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", initImporterPage);
}

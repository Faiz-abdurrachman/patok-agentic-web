/**
 * Razor-thin 1-screen UI for patok-forest.faizzz.web.id (Tier-0 Scope Cut).
 * 100% createElement + textContent (ZERO .innerHTML — Trusted Types safe).
 */

import {
  getReferenceState,
  checkCanopyBaseline,
  setLocalDatasetRevoked,
  isLocalDatasetRevoked,
} from "./forest-data.js";
import { PatokBudgetGuard, installSessionCleanupFix } from "./shared/patok-budget-guard.js";

export const budgetGuard = new PatokBudgetGuard({ softWarnUsd: 0.05, hardCapUsd: 0.10 });
if (typeof window !== "undefined") {
  budgetGuard.install(window);
  installSessionCleanupFix();
}

async function initForestPage() {
  const originEl = document.getElementById("origin-pill");
  if (originEl) originEl.textContent = `ORIGIN: ${window.location.origin}`;

  const statusBadge = document.getElementById("dataset-status-badge");
  const outPre = document.getElementById("pointer-output");
  const cellSelect = document.getElementById("cell-select");
  const resolveBtn = document.getElementById("btn-resolve-pointer");
  const toggleRevBtn = document.getElementById("btn-toggle-revoke");

  async function refreshStatus() {
    const st = await getReferenceState();
    const revoked = st.status === "REVOKED";
    if (statusBadge) {
      statusBadge.textContent = revoked ? "REVOKED — DO NOT QUERY" : "ACTIVE · JRC GFC2020 V4";
      statusBadge.className = `badge ${revoked ? "badge--red" : "badge--pine"}`;
    }
    if (toggleRevBtn) {
      toggleRevBtn.textContent = revoked ? "Restore Dataset (ACTIVE)" : "Simulate Dataset Revocation";
    }
    return st;
  }

  async function runLookup() {
    if (!cellSelect || !outPre) return;
    outPre.textContent = "Resolving compact (< 2 KB) BigTIFF byte-range pointer via Source.coop…";
    const res = await checkCanopyBaseline({ cellId: cellSelect.value });
    outPre.textContent = JSON.stringify(res, null, 2);
  }

  resolveBtn?.addEventListener("click", runLookup);
  toggleRevBtn?.addEventListener("click", async () => {
    setLocalDatasetRevoked(!isLocalDatasetRevoked());
    await refreshStatus();
    await runLookup();
  });

  await refreshStatus();
  await runLookup();
}

if (typeof window !== "undefined") {
  window.addEventListener("DOMContentLoaded", initForestPage);
}

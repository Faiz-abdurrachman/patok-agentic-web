/**
 * Public Leaf Forest Reference Node Controller for patok-forest.faizzz.web.id (Patok V5).
 * Modular clean code using shared/dom-helpers.js.
 * 100% Trusted-Types safe (ZERO .innerHTML).
 */

import {
  getReferenceState,
  checkCanopyBaseline,
  setLocalDatasetRevoked,
  isLocalDatasetRevoked,
} from "./forest-data.js";
import { resolveOriginUrl, setStatusBadge } from "./shared/dom-helpers.js?v=11";
import { PatokBudgetGuard, installSessionCleanupFix } from "./shared/patok-budget-guard.js";

export const budgetGuard = new PatokBudgetGuard({ softWarnUsd: 0.05, hardCapUsd: 0.10 });
if (typeof window !== "undefined") {
  budgetGuard.install(window);
  installSessionCleanupFix();
}

function wirePartnerLinks() {
  const importerUrl = resolveOriginUrl("importer");
  const coopUrl = resolveOriginUrl("coop");
  for (const id of ["link-importer-home", "footer-importer-link"]) {
    const el = document.getElementById(id);
    if (el) el.href = importerUrl;
  }
  for (const id of ["nav-coop-link", "footer-coop-link"]) {
    const el = document.getElementById(id);
    if (el) el.href = coopUrl;
  }
}

async function initForestPage() {
  const originEl = document.getElementById("origin-pill");
  if (originEl) originEl.textContent = window.location.host || window.location.origin;

  const statusBadge = document.getElementById("dataset-status-badge");
  const outPre = document.getElementById("pointer-output");
  const cellSelect = document.getElementById("cell-select");
  const resolveBtn = document.getElementById("btn-resolve-pointer");
  const toggleRevBtn = document.getElementById("btn-toggle-revoke");

  wirePartnerLinks();

  async function refreshStatus() {
    const st = await getReferenceState();
    const revoked = st.status === "REVOKED";
    setStatusBadge(statusBadge, revoked ? "REVOKED" : "Active · JRC GFC2020 V4", revoked ? "red" : "pine");
    if (toggleRevBtn) {
      toggleRevBtn.textContent = revoked ? "Restore Dataset" : "Simulate Revocation";
    }
    return st;
  }

  async function runLookup() {
    if (!cellSelect || !outPre) return;
    outPre.textContent = "Resolving compact (< 2 KB) BigTIFF pointer…";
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

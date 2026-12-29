/**
 * Shared Pure DOM Helpers for Patok Web Origins.
 * 100% Trusted-Types safe (createElement + textContent only; ZERO .innerHTML).
 */

import { createLotIllustration } from "./coffee-icons.js?v=11";

/**
 * Create a DOM element cleanly with attributes and text content.
 * @param {string} tag
 * @param {{ className?: string, text?: string, attrs?: Record<string, string> }} [opts]
 * @returns {HTMLElement}
 */
export function createEl(tag, opts = {}) {
  const node = document.createElement(tag);
  if (opts.className) node.className = opts.className;
  if (opts.text !== undefined && opts.text !== null) node.textContent = String(opts.text);
  if (opts.attrs) {
    for (const [key, val] of Object.entries(opts.attrs)) {
      node.setAttribute(key, String(val));
    }
  }
  return node;
}

/**
 * Remove all child nodes safely without touching .innerHTML.
 * @param {Element | null} container
 */
export function clearNode(container) {
  if (!container) return;
  while (container.firstChild) {
    container.removeChild(container.firstChild);
  }
}

/**
 * Normalize canonical lot title for clean card display.
 * @param {{ lotId: string, title: string }} lot
 * @returns {string}
 */
export function formatLotTitle(lot) {
  if (lot.lotId === "LOT-REVOKED-001") return "Menoreh Withdrawn Lot";
  return String(lot.title || lot.lotId).replace(/\s+Lot\s+[A-Z0-9-]+$/i, "");
}

/**
 * Resolve local dev or production Cloudflare Pages URL for a Patok origin.
 * @param {"importer"|"coop"|"forest"} kind
 * @returns {string}
 */
export function resolveOriginUrl(kind) {
  const host = window.location.hostname;
  const port = window.location.port;
  if (host === "127.0.0.1" || host === "localhost") {
    const devPorts = { importer: "4101", coop: "4102", forest: "4103" };
    return `http://${host}:${devPorts[kind] || port}`;
  }
  const prodOrigins = {
    importer: "https://patok.faizzz.web.id",
    coop: "https://patok-coop.faizzz.web.id",
    forest: "https://patok-forest.faizzz.web.id",
  };
  return prodOrigins[kind];
}

/**
 * Update a semantic status readout label cleanly.
 * @param {Element | null} el
 * @param {string} text
 * @param {"pine"|"amber"|"red"} variant
 */
export function setStatusBadge(el, text, variant) {
  if (!el) return;
  el.textContent = text;
  el.className = `status-pill status-pill--${variant}`;
}

/**
 * Render one spacious illustrated lot card button shared by Importer and Co-op pages.
 * @param {object} lot
 * @param {{ active: boolean, stateLabel: string, isAlert: boolean, onSelect: () => void }} opts
 * @returns {HTMLButtonElement}
 */
export function createLotCard(lot, { active, stateLabel, isAlert, onSelect }) {
  const btn = createEl("button", {
    className: "lot-card",
    attrs: {
      type: "button",
      "aria-current": active ? "true" : "false",
    },
  });

  const head = createEl("div", { className: "lot-card__head" });
  head.append(
    createEl("span", { className: "lot-card__id", text: lot.lotId }),
    createEl("span", { className: "lot-card__area", text: `${lot.areaHa} ha` })
  );

  const isCacao = /cacao/i.test(lot.title || "");
  const iconKind = lot.revoked ? "revoked" : (!lot.hasEstdb ? "warning" : (isCacao ? "cacao" : "coffee"));
  const art = createLotIllustration(iconKind);

  const name = createEl("span", {
    className: "lot-card__name",
    text: formatLotTitle(lot),
  });

  const state = createEl("span", {
    className: isAlert ? "lot-card__state lot-card__state--alert" : "lot-card__state",
    text: stateLabel,
  });

  btn.append(head, art, name, state);
  btn.addEventListener("click", onSelect);
  return btn;
}

/**
 * Present a native modal <dialog> for irreversible confirmation actions.
 * @param {string} title
 * @param {string} sentence
 * @param {string} confirmLabel
 * @returns {Promise<boolean>}
 */
export function openConfirmDialog(title, sentence, confirmLabel) {
  return new Promise((resolve) => {
    const dialog = createEl("dialog", { className: "assistant-review" });
    const heading = createEl("h2", { text: title });
    const body = createEl("p", { text: sentence });
    const actions = createEl("div", { className: "action-row" });

    const okBtn = createEl("button", {
      className: "btn btn--primary",
      text: confirmLabel,
      attrs: { type: "button" },
    });
    okBtn.addEventListener("click", () => dialog.close("confirm"));

    const cancelBtn = createEl("button", {
      className: "btn",
      text: "Cancel",
      attrs: { type: "button" },
    });
    cancelBtn.addEventListener("click", () => dialog.close("decline"));

    actions.append(okBtn, cancelBtn);
    dialog.addEventListener("close", () => {
      const accepted = dialog.returnValue === "confirm";
      dialog.remove();
      resolve(accepted);
    });

    dialog.append(heading, body, actions);
    document.body.appendChild(dialog);
    dialog.showModal();
  });
}

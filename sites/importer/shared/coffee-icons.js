/**
 * Minimalist Architectural Coffee & Cadastral SVG Icons for Patok V2.2.
 * 100% createElementNS (ZERO .innerHTML — strict CSP & Trusted Types compliant).
 */

const SVG_NS = "http://www.w3.org/2000/svg";

function el(tag, attrs = {}) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    node.setAttribute(k, String(v));
  }
  return node;
}

/**
 * Create a crisp 18x18 inline SVG commodity/status icon for lot cards.
 * @param {"coffee" | "cacao" | "revoked" | "warning"} kind
 * @returns {SVGSVGElement}
 */
export function createCommodityIcon(kind) {
  const svg = el("svg", {
    viewBox: "0 0 24 24",
    width: "18",
    height: "18",
    fill: "none",
    stroke: "currentColor",
    "stroke-width": "1.75",
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
    "aria-hidden": "true",
    class: `lot-icon lot-icon--${kind}`,
  });

  if (kind === "cacao") {
    // Minimalist cacao pod with longitudinal ribs
    svg.appendChild(el("path", { d: "M12 3c4.2 1.8 6.5 5.4 6.5 9s-2.3 7.2-6.5 9c-4.2-1.8-6.5-5.4-6.5-9S7.8 4.8 12 3Z" }));
    svg.appendChild(el("path", { d: "M12 3v18" }));
    svg.appendChild(el("path", { d: "M8.8 6.4c1.2 2.2 1.2 9 0 11.2" }));
    svg.appendChild(el("path", { d: "M15.2 6.4c-1.2 2.2-1.2 9 0 11.2" }));
    return svg;
  }

  if (kind === "revoked") {
    // Revoked shield / slash seal
    svg.appendChild(el("circle", { cx: "12", cy: "12", r: "8.5" }));
    svg.appendChild(el("path", { d: "M6.5 6.5 17.5 17.5" }));
    return svg;
  }

  if (kind === "warning") {
    // Missing e-STDB alert
    svg.appendChild(el("path", { d: "M12 3.8 20.4 18.8a1.2 1.2 0 0 1-1.04 1.8H4.64a1.2 1.2 0 0 1-1.04-1.8L12 3.8Z" }));
    svg.appendChild(el("path", { d: "M12 9.5v4.5" }));
    svg.appendChild(el("circle", { cx: "12", cy: "17", r: "0.8", fill: "currentColor", stroke: "none" }));
    return svg;
  }

  // Default: Specialty Arabica coffee bean (tilted oval with signature S-crease)
  svg.appendChild(el("ellipse", { cx: "12", cy: "12", rx: "6.4", ry: "8.8", transform: "rotate(-28 12 12)" }));
  svg.appendChild(el("path", { d: "M8.4 5.8c1.6 3.2 4.8 4.6 3.6 6.8-1.2 2.2 1.8 3.6 3.6 5.8" }));
  return svg;
}

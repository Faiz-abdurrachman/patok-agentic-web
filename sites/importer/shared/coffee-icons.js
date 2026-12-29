/**
 * Playful Hand-Inked Botanical & Coffee SVG Illustrations for Patok V4.
 * 100% createElementNS (ZERO .innerHTML; strict CSP Trusted Types safe).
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
 * Playful KOPIKIR-style illustrated lot emblem (48x48 crisp stroke + soft sage/cherry accent).
 * @param {"coffee"|"cacao"|"warning"|"revoked"} kind
 */
export function createLotIllustration(kind = "coffee") {
  const svg = el("svg", {
    viewBox: "0 0 64 64",
    width: 54,
    height: 54,
    fill: "none",
    "aria-hidden": "true",
    class: "lot-card__art",
  });

  if (kind === "cacao") {
    // Soft sage botanical blob behind cacao pod
    svg.appendChild(el("circle", { cx: 34, cy: 34, r: 20, fill: "#E1EFE4" }));
    svg.appendChild(el("path", {
      d: "M32 10c11 4 17 14 17 24s-6 18-17 20c-11-2-17-10-17-20S21 14 32 10Z",
      fill: "#FDFBF7", stroke: "#193827", "stroke-width": 2.2, "stroke-linejoin": "round",
    }));
    svg.appendChild(el("path", { d: "M32 10v44", stroke: "#193827", "stroke-width": 1.8, "stroke-linecap": "round" }));
    svg.appendChild(el("path", { d: "M24 18c-3 8-3 22 0 30", stroke: "#2C5E42", "stroke-width": 1.6, "stroke-linecap": "round" }));
    svg.appendChild(el("path", { d: "M40 18c3 8 3 22 0 30", stroke: "#2C5E42", "stroke-width": 1.6, "stroke-linecap": "round" }));
    svg.appendChild(el("path", { d: "M32 10c2-4 6-5 9-4", stroke: "#193827", "stroke-width": 2, "stroke-linecap": "round" }));
    return svg;
  }

  if (kind === "warning") {
    // Sindoro mountain slope + missing e-STDB doc marker
    svg.appendChild(el("circle", { cx: 32, cy: 34, r: 20, fill: "#F6E5DE" }));
    svg.appendChild(el("path", {
      d: "M12 48 28 20l9 15 6-8 10 21H12Z",
      fill: "#FDFBF7", stroke: "#193827", "stroke-width": 2.2, "stroke-linejoin": "round",
    }));
    svg.appendChild(el("circle", { cx: 45, cy: 17, r: 7, fill: "#9F3E28" }));
    svg.appendChild(el("path", { d: "M45 13.8v4.2M45 20.5h.01", stroke: "#FDFBF7", "stroke-width": 2, "stroke-linecap": "round" }));
    return svg;
  }

  if (kind === "revoked") {
    // Sealed revoked wax-stamp coffee emblem
    svg.appendChild(el("circle", { cx: 32, cy: 32, r: 20, fill: "#F6E5DE" }));
    svg.appendChild(el("circle", { cx: 32, cy: 32, r: 16, fill: "#FDFBF7", stroke: "#9F3E28", "stroke-width": 2.2 }));
    svg.appendChild(el("path", { d: "M21 21 43 43", stroke: "#9F3E28", "stroke-width": 2.4, "stroke-linecap": "round" }));
    svg.appendChild(el("ellipse", {
      cx: 32, cy: 32, rx: 6.5, ry: 9.5, transform: "rotate(-24 32 32)",
      stroke: "#193827", "stroke-width": 1.8, opacity: "0.45",
    }));
    return svg;
  }

  // Default: Playful shade-grown Menoreh coffee cherry branch + bean
  svg.appendChild(el("circle", { cx: 34, cy: 34, r: 20, fill: "#E1EFE4" }));
  svg.appendChild(el("path", { d: "M16 47c9-12 20-23 34-31", stroke: "#193827", "stroke-width": 2.2, "stroke-linecap": "round" }));
  svg.appendChild(el("path", {
    d: "M27 33c-9-6-13-14-9-20 8 1 15 6 16 14",
    fill: "#FDFBF7", stroke: "#193827", "stroke-width": 2, "stroke-linejoin": "round",
  }));
  svg.appendChild(el("path", {
    d: "M35 28c10-2 17 2 18 10-8 5-16 4-21-3",
    fill: "#FDFBF7", stroke: "#193827", "stroke-width": 2, "stroke-linejoin": "round",
  }));
  svg.appendChild(el("circle", { cx: 29, cy: 40, r: 5.2, fill: "#9F3E28", stroke: "#193827", "stroke-width": 1.8 }));
  svg.appendChild(el("circle", { cx: 39, cy: 43, r: 4.8, fill: "#9F3E28", stroke: "#193827", "stroke-width": 1.8 }));
  svg.appendChild(el("circle", { cx: 34, cy: 48, r: 4.4, fill: "#2C5E42", stroke: "#193827", "stroke-width": 1.8 }));
  return svg;
}

export function createCommodityIcon(kind = "coffee") {
  return createLotIllustration(kind);
}

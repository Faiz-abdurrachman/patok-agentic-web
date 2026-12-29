/**
 * Botanical & Coffee SVG Lot Illustrations for Patok V5.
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
 * Hand-inked lot emblem (54x54 crisp stroke + soft sage/clay accent).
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
    svg.appendChild(el("circle", { cx: 34, cy: 34, r: 20, fill: "#E4F1E8" }));
    svg.appendChild(el("path", {
      d: "M32 10c11 4 17 14 17 24s-6 18-17 20c-11-2-17-10-17-20S21 14 32 10Z",
      fill: "#FDFCF9", stroke: "#163A2A", "stroke-width": 2.2, "stroke-linejoin": "round",
    }));
    svg.appendChild(el("path", { d: "M32 10v44", stroke: "#163A2A", "stroke-width": 1.8, "stroke-linecap": "round" }));
    svg.appendChild(el("path", { d: "M24 18c-3 8-3 22 0 30", stroke: "#2D6E4E", "stroke-width": 1.6, "stroke-linecap": "round" }));
    svg.appendChild(el("path", { d: "M40 18c3 8 3 22 0 30", stroke: "#2D6E4E", "stroke-width": 1.6, "stroke-linecap": "round" }));
    svg.appendChild(el("path", { d: "M32 10c2-4 6-5 9-4", stroke: "#163A2A", "stroke-width": 2, "stroke-linecap": "round" }));
    return svg;
  }

  if (kind === "warning") {
    svg.appendChild(el("circle", { cx: 32, cy: 34, r: 20, fill: "#F7E7E2" }));
    svg.appendChild(el("path", {
      d: "M12 48 28 20l9 15 6-8 10 21H12Z",
      fill: "#FDFCF9", stroke: "#163A2A", "stroke-width": 2.2, "stroke-linejoin": "round",
    }));
    svg.appendChild(el("circle", { cx: 45, cy: 17, r: 7, fill: "#A83E28" }));
    svg.appendChild(el("path", { d: "M45 13.8v4.2M45 20.5h.01", stroke: "#FDFCF9", "stroke-width": 2, "stroke-linecap": "round" }));
    return svg;
  }

  if (kind === "revoked") {
    svg.appendChild(el("circle", { cx: 32, cy: 32, r: 20, fill: "#F7E7E2" }));
    svg.appendChild(el("circle", { cx: 32, cy: 32, r: 16, fill: "#FDFCF9", stroke: "#A83E28", "stroke-width": 2.2 }));
    svg.appendChild(el("path", { d: "M21 21 43 43", stroke: "#A83E28", "stroke-width": 2.4, "stroke-linecap": "round" }));
    svg.appendChild(el("ellipse", {
      cx: 32, cy: 32, rx: 6.5, ry: 9.5, transform: "rotate(-24 32 32)",
      stroke: "#163A2A", "stroke-width": 1.8, opacity: "0.45",
    }));
    return svg;
  }

  // Default: Menoreh shade-grown coffee cherry branch
  svg.appendChild(el("circle", { cx: 34, cy: 34, r: 20, fill: "#E4F1E8" }));
  svg.appendChild(el("path", { d: "M16 47c9-12 20-23 34-31", stroke: "#163A2A", "stroke-width": 2.2, "stroke-linecap": "round" }));
  svg.appendChild(el("path", {
    d: "M27 33c-9-6-13-14-9-20 8 1 15 6 16 14",
    fill: "#FDFCF9", stroke: "#163A2A", "stroke-width": 2, "stroke-linejoin": "round",
  }));
  svg.appendChild(el("path", {
    d: "M35 28c10-2 17 2 18 10-8 5-16 4-21-3",
    fill: "#FDFCF9", stroke: "#163A2A", "stroke-width": 2, "stroke-linejoin": "round",
  }));
  svg.appendChild(el("circle", { cx: 29, cy: 40, r: 5.2, fill: "#A83E28", stroke: "#163A2A", "stroke-width": 1.8 }));
  svg.appendChild(el("circle", { cx: 39, cy: 43, r: 4.8, fill: "#A83E28", stroke: "#163A2A", "stroke-width": 1.8 }));
  svg.appendChild(el("circle", { cx: 34, cy: 48, r: 4.4, fill: "#2D6E4E", stroke: "#163A2A", "stroke-width": 1.8 }));
  return svg;
}

export function createCommodityIcon(kind = "coffee") {
  return createLotIllustration(kind);
}

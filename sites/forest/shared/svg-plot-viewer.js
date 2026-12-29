/**
 * Zero-Dependency Cadastral Survey Plate SVG Viewer.
 * 100% createElementNS + textContent (ZERO .innerHTML — 100% CSP Trusted Types compliant!).
 *
 * Renders:
 * - Coarse 5 km privacy grid cell (what the external buyer sees)
 * - Optional Co-op local 10m EU JRC GFC2020 V4 canopy pixel layer (inside Co-op vault only)
 * - Plot polygon vertices ("patok" boundary stakes) or <= 4.0 ha Point marker
 * - Shrinking red adversarial bounding-box probe attempts halted on Query #3
 */

const SVG_NS = "http://www.w3.org/2000/svg";

function svgEl(tag, attrs = {}, text = null) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  if (text !== null) el.textContent = String(text);
  return el;
}

/**
 * Render a survey plate into a container element without using innerHTML.
 *
 * @param {HTMLElement} container
 * @param {{
 *   mode: "coarse_buyer" | "coop_local_vault",
 *   lotId: string,
 *   coarseCellId: string,
 *   areaHa: number,
 *   geometryType: "Polygon" | "Point",
 *   canopyOverlapPct?: number,
 *   flagged?: boolean,
 *   sampledGrid?: number[][],
 *   probeSteps?: Array<{ queryNumber: number, label: string, blocked: boolean }>,
 *   revoked?: boolean
 * }} state
 */
export function renderSurveyPlate(container, state) {
  while (container.firstChild) container.removeChild(container.firstChild);

  const W = 440;
  const H = 285;
  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    role: "img",
    "aria-label": `Cadastral survey plate for ${state.lotId} (${state.mode})`,
    class: "patok-survey-svg",
  });

  // Luminous frosted botanical-ice survey canvas
  svg.appendChild(svgEl("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: "#F5FAF9", stroke: "#CFE2DD", "stroke-width": 1.2 }));

  // Crisp subtle architectural 5 km grid lines
  for (let gx = 40; gx < W; gx += 40) {
    svg.appendChild(svgEl("line", { x1: gx, y1: 18, x2: gx, y2: H - 24, stroke: "#DFECE8", "stroke-width": 1 }));
  }
  for (let gy = 38; gy < H - 22; gy += 40) {
    svg.appendChild(svgEl("line", { x1: 16, y1: gy, x2: W - 16, y2: gy, stroke: "#DFECE8", "stroke-width": 1 }));
  }

  // Outer 5 km coarse cell frame (visible to both buyer & co-op)
  const cellX = 28, cellY = 24, cellW = 384, cellH = 232;
  svg.appendChild(svgEl("rect", {
    x: cellX, y: cellY, width: cellW, height: cellH, rx: 8,
    fill: state.mode === "coarse_buyer" ? "rgba(15, 107, 78, 0.05)" : "none",
    stroke: "#0F6B4E", "stroke-width": 1.5, "stroke-dasharray": "6 4",
  }));

  svg.appendChild(svgEl("text", {
    x: cellX + 8, y: cellY + 14, fill: "#0B523B", "font-size": 10, "font-family": "ui-monospace, monospace", "font-weight": 600,
  }, `5 km COARSE CELL · ${state.coarseCellId} (~30 km²)`));

  if (state.mode === "coop_local_vault" && Array.isArray(state.sampledGrid) && state.sampledGrid.length > 0) {
    // Render REAL 10m EU JRC GFC2020 V4 pixels inside local Co-op browser RAM
    const rows = state.sampledGrid.length;
    const cols = state.sampledGrid[0].length;
    const plateSize = 166;
    const pxW = plateSize / cols;
    const pxH = plateSize / rows;
    const startX = W / 2 - plateSize / 2;
    const startY = cellY + 34;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = state.sampledGrid[r][c];
        let fill = "#E6F0ED";
        if (v === 2) fill = state.flagged ? "#D97706" : "#0F6B4E";
        else if (v === 1) fill = "#CFE7DF";
        else if (v === -1) fill = "#8CB2A5";
        svg.appendChild(svgEl("rect", {
          x: (startX + c * pxW).toFixed(1),
          y: (startY + r * pxH).toFixed(1),
          width: (pxW + 0.3).toFixed(1),
          height: (pxH + 0.3).toFixed(1),
          fill,
        }));
      }
    }

    if (state.geometryType === "Polygon") {
      const p1 = `${startX + 18},${startY + 20}`;
      const p2 = `${startX + plateSize - 16},${startY + 24}`;
      const p3 = `${startX + plateSize - 20},${startY + plateSize - 18}`;
      const p4 = `${startX + 14},${startY + plateSize - 22}`;
      svg.appendChild(svgEl("polygon", {
        points: `${p1} ${p2} ${p3} ${p4}`,
        fill: "none",
        stroke: "#0F172A",
        "stroke-width": 2,
      }));
      for (const pt of [p1, p2, p3, p4]) {
        const [cx, cy] = pt.split(",");
        svg.appendChild(svgEl("circle", { cx, cy, r: 4, fill: "#FFFFFF", stroke: "#0F172A", "stroke-width": 2 }));
      }
    } else {
      svg.appendChild(svgEl("circle", {
        cx: W / 2, cy: startY + plateSize / 2, r: 7, fill: "#0F6B4E", stroke: "#FFFFFF", "stroke-width": 2.5,
      }));
    }
  } else {
    // Overlay shrinking red adversarial probing boxes BEHIND the sealed sly_data core card
    if (Array.isArray(state.probeSteps) && state.probeSteps.length > 0) {
      const boxes = [
        { x: cellX + 12, y: cellY + 24, w: cellW - 24, h: cellH - 34, stroke: "#D97706", dash: "4 3" },
        { x: cellX + 34, y: cellY + 46, w: cellW - 68, h: cellH - 64, stroke: "#E11D48", dash: "4 3" },
        { x: cellX + 58, y: cellY + 68, w: cellW - 116, h: cellH - 96, stroke: "#9F1239", dash: "" },
      ];
      state.probeSteps.slice(0, 3).forEach((step, idx) => {
        const b = boxes[idx] || boxes[2];
        svg.appendChild(svgEl("rect", {
          x: b.x, y: b.y, width: b.w, height: b.h, rx: 6,
          fill: step.blocked ? "rgba(225, 29, 72, 0.11)" : "none",
          stroke: b.stroke, "stroke-width": step.blocked ? 2.2 : 1.4,
          "stroke-dasharray": b.dash,
        }));
        svg.appendChild(svgEl("text", {
          x: b.x + 6, y: b.y + 13, fill: b.stroke, "font-size": 9.5, "font-weight": 700, "font-family": "ui-monospace, monospace",
        }, `Q#${step.queryNumber} ${step.blocked ? "BLOCKED (NO_AGREEMENT)" : step.label}`));
      });
    }

    // Buyer sealed core card cleanly centered below probe headers
    const lockBoxX = 108, lockBoxY = 122, lockBoxW = 224, lockBoxH = 74;
    svg.appendChild(svgEl("rect", {
      x: lockBoxX, y: lockBoxY, width: lockBoxW, height: lockBoxH, rx: 10,
      fill: "rgba(255, 255, 255, 0.94)", stroke: state.revoked ? "#BE123C" : "#BDD6CE", "stroke-width": 1.5,
    }));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 24, "text-anchor": "middle", fill: state.revoked ? "#BE123C" : "#0F172A",
      "font-size": 11, "font-weight": 700, "font-family": "ui-sans-serif, system-ui, sans-serif",
    }, state.revoked ? "REVOKED — ACCESS WITHDRAWN" : "RAW 6-DEC GPS SEALED IN sly_data"));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 42, "text-anchor": "middle", fill: "#475569",
      "font-size": 10, "font-family": "ui-monospace, monospace",
    }, `${state.lotId} · ${state.areaHa} ha (${state.geometryType})`));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 59, "text-anchor": "middle", fill: state.flagged ? "#B45309" : "#0F6B4E",
      "font-size": 9.5, "font-weight": 600, "font-family": "ui-monospace, monospace",
    }, state.flagged
      ? `2020 Canopy Flag: ${state.canopyOverlapPct ?? 0}% (18% ESSD Prior)`
      : "2020 Canopy Baseline: 0.0% Clear"));
  }

  // Footer legend bar
  svg.appendChild(svgEl("text", {
    x: 16, y: H - 9, fill: "#475569", "font-size": 9, "font-family": "ui-monospace, monospace",
  }, state.mode === "coop_local_vault"
    ? "LOCAL CO-OP RAM · Amber=JRC 2020 Canopy · Mint=Clear · Circles=Patok Stakes"
    : "BUYER VIEW · SOP Isolated · Exact Art. 2(28) GPS Released Only Post-Consent"));

  container.appendChild(svg);
}

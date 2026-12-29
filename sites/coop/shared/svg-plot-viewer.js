/**
 * Zero-Dependency Cadastral Survey Plate SVG Viewer (Oat-Crema & Canopy Coffee Edition).
 * 100% createElementNS + textContent (ZERO .innerHTML — 100% CSP Trusted Types compliant!).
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

  // Warm Oat-Crema frosted survey paper background
  svg.appendChild(svgEl("rect", { x: 0, y: 0, width: W, height: H, rx: 12, fill: "#FAF6F0", stroke: "#DFD3C2", "stroke-width": 1.2 }));

  // Subtle estate cadastral grid lines
  for (let gx = 40; gx < W; gx += 40) {
    svg.appendChild(svgEl("line", { x1: gx, y1: 18, x2: gx, y2: H - 24, stroke: "#ECE3D6", "stroke-width": 1 }));
  }
  for (let gy = 38; gy < H - 22; gy += 40) {
    svg.appendChild(svgEl("line", { x1: 16, y1: gy, x2: W - 16, y2: gy, stroke: "#ECE3D6", "stroke-width": 1 }));
  }

  // Outer 5 km coarse cell frame (visible to both buyer & co-op)
  const cellX = 28, cellY = 24, cellW = 384, cellH = 232;
  svg.appendChild(svgEl("rect", {
    x: cellX, y: cellY, width: cellW, height: cellH, rx: 8,
    fill: state.mode === "coarse_buyer" ? "rgba(22, 101, 52, 0.045)" : "none",
    stroke: "#166534", "stroke-width": 1.5, "stroke-dasharray": "6 4",
  }));

  svg.appendChild(svgEl("text", {
    x: cellX + 8, y: cellY + 14, fill: "#14532D", "font-size": 10, "font-family": "ui-monospace, monospace", "font-weight": 600,
  }, `5 km COARSE CELL · ${state.coarseCellId} (~30 km²)`));

  // Minimalist Arabica coffee bean emblem in top-right of coarse cell
  const badgeG = svgEl("g", { transform: `translate(${cellX + cellW - 24}, ${cellY + 7})`, opacity: "0.55" });
  badgeG.appendChild(svgEl("ellipse", { cx: 8, cy: 7, rx: 4.2, ry: 5.8, fill: "none", stroke: "#5C3A21", "stroke-width": 1.3, transform: "rotate(-26 8 7)" }));
  badgeG.appendChild(svgEl("path", { d: "M5.8 3.2c1 2 3 2.8 2.2 4.2-.8 1.4 1.1 2.2 2.2 3.6", fill: "none", stroke: "#5C3A21", "stroke-width": 1.1 }));
  svg.appendChild(badgeG);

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
        let fill = "#EFE7DC";
        if (v === 2) fill = state.flagged ? "#B45309" : "#166534";
        else if (v === 1) fill = "#CFE4D6";
        else if (v === -1) fill = "#8EAE9A";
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
        stroke: "#26160E",
        "stroke-width": 2,
      }));
      for (const pt of [p1, p2, p3, p4]) {
        const [cx, cy] = pt.split(",");
        svg.appendChild(svgEl("circle", { cx, cy, r: 4, fill: "#FFFDF9", stroke: "#26160E", "stroke-width": 2 }));
      }
    } else {
      svg.appendChild(svgEl("circle", {
        cx: W / 2, cy: startY + plateSize / 2, r: 7, fill: "#166534", stroke: "#FFFDF9", "stroke-width": 2.5,
      }));
    }
  } else {
    // Overlay shrinking crimson adversarial probing boxes BEHIND the sealed sly_data core card
    if (Array.isArray(state.probeSteps) && state.probeSteps.length > 0) {
      const boxes = [
        { x: cellX + 12, y: cellY + 24, w: cellW - 24, h: cellH - 34, stroke: "#B45309", dash: "4 3" },
        { x: cellX + 34, y: cellY + 46, w: cellW - 68, h: cellH - 64, stroke: "#DC2626", dash: "4 3" },
        { x: cellX + 58, y: cellY + 68, w: cellW - 116, h: cellH - 96, stroke: "#991B1B", dash: "" },
      ];
      state.probeSteps.slice(0, 3).forEach((step, idx) => {
        const b = boxes[idx] || boxes[2];
        svg.appendChild(svgEl("rect", {
          x: b.x, y: b.y, width: b.w, height: b.h, rx: 6,
          fill: step.blocked ? "rgba(185, 28, 28, 0.11)" : "none",
          stroke: b.stroke, "stroke-width": step.blocked ? 2.2 : 1.4,
          "stroke-dasharray": b.dash,
        }));
        svg.appendChild(svgEl("text", {
          x: b.x + 6, y: b.y + 13, fill: b.stroke, "font-size": 9.5, "font-weight": 700, "font-family": "ui-monospace, monospace",
        }, `Q#${step.queryNumber} ${step.blocked ? "BLOCKED (NO_AGREEMENT)" : step.label}`));
      });
    }

    // Buyer sealed core card cleanly centered below probe headers
    const lockBoxX = 104, lockBoxY = 122, lockBoxW = 232, lockBoxH = 74;
    svg.appendChild(svgEl("rect", {
      x: lockBoxX, y: lockBoxY, width: lockBoxW, height: lockBoxH, rx: 10,
      fill: "rgba(255, 253, 249, 0.96)", stroke: state.revoked ? "#B91C1C" : "#D6C5B1", "stroke-width": 1.5,
    }));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 24, "text-anchor": "middle", fill: state.revoked ? "#B91C1C" : "#1E1510",
      "font-size": 11, "font-weight": 700, "font-family": "ui-sans-serif, system-ui, sans-serif",
    }, state.revoked ? "REVOKED — ACCESS WITHDRAWN" : "RAW 6-DEC GPS SEALED IN sly_data"));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 42, "text-anchor": "middle", fill: "#5C4B3E",
      "font-size": 10, "font-family": "ui-monospace, monospace",
    }, `${state.lotId} · ${state.areaHa} ha (${state.geometryType})`));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 59, "text-anchor": "middle", fill: state.flagged ? "#B45309" : "#166534",
      "font-size": 9.5, "font-weight": 600, "font-family": "ui-monospace, monospace",
    }, state.flagged
      ? `2020 Canopy Flag: ${state.canopyOverlapPct ?? 0}% (18% ESSD Prior)`
      : "2020 Canopy Baseline: 0.0% Clear"));
  }

  // Footer legend bar
  svg.appendChild(svgEl("text", {
    x: 16, y: H - 9, fill: "#5C4B3E", "font-size": 9, "font-family": "ui-monospace, monospace",
  }, state.mode === "coop_local_vault"
    ? "LOCAL CO-OP RAM · Amber=JRC 2020 Canopy · Sage=Clear · Circles=Patok Stakes"
    : "BUYER VIEW · SOP Isolated · Exact Art. 2(28) GPS Released Only Post-Consent"));

  container.appendChild(svg);
}

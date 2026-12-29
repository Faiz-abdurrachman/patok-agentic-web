/**
 * Zero-Dependency Cadastral Survey Plate SVG Viewer (Single-Ink Panoramic Espresso Edition).
 * 100% createElementNS + textContent (ZERO .innerHTML; strict CSP Trusted Types safe).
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

  const W = 600;
  const H = 226;
  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    role: "img",
    "aria-label": `Cadastral survey plate for ${state.lotId} (${state.mode})`,
    class: "patok-survey-svg",
  });

  svg.appendChild(svgEl("rect", { x: 0, y: 0, width: W, height: H, fill: "#FDFCFA" }));

  // Subtle archival survey grid
  for (let gx = 48; gx < W; gx += 48) {
    svg.appendChild(svgEl("line", { x1: gx, y1: 12, x2: gx, y2: H - 22, stroke: "#EFEAE1", "stroke-width": 1 }));
  }
  for (let gy = 36; gy < H - 20; gy += 36) {
    svg.appendChild(svgEl("line", { x1: 14, y1: gy, x2: W - 14, y2: gy, stroke: "#EFEAE1", "stroke-width": 1 }));
  }

  // Outer 5 km coarse cell frame
  const cellX = 20, cellY = 14, cellW = 560, cellH = 186;
  svg.appendChild(svgEl("rect", {
    x: cellX, y: cellY, width: cellW, height: cellH,
    fill: state.mode === "coarse_buyer" ? "rgba(31, 21, 16, 0.022)" : "none",
    stroke: "#1F1510", "stroke-width": 1.15, "stroke-dasharray": "5 4",
  }));

  svg.appendChild(svgEl("text", {
    x: cellX + 10, y: cellY + 15, fill: "#1F1510", "font-size": 9.5, "font-family": "ui-monospace, monospace", "font-weight": 600,
  }, `5 KM CELL · ${state.coarseCellId}`));

  // Minimal single-ink coffee bean mark top-right of cell
  const markG = svgEl("g", { transform: `translate(${cellX + cellW - 22}, ${cellY + 6})`, opacity: "0.52" });
  markG.appendChild(svgEl("ellipse", { cx: 7, cy: 7, rx: 3.8, ry: 5.4, fill: "none", stroke: "#1F1510", "stroke-width": 1.2, transform: "rotate(-26 7 7)" }));
  markG.appendChild(svgEl("path", { d: "M5 3.4c.9 1.8 2.6 2.6 2 3.9-.7 1.3 1 2 2 3.3", fill: "none", stroke: "#1F1510", "stroke-width": 1 }));
  svg.appendChild(markG);

  if (state.mode === "coop_local_vault" && Array.isArray(state.sampledGrid) && state.sampledGrid.length > 0) {
    // 10m EU JRC GFC2020 V4 canopy raster in single-hue espresso tones
    const rows = state.sampledGrid.length;
    const cols = state.sampledGrid[0].length;
    const plateSize = 146;
    const pxW = plateSize / cols;
    const pxH = plateSize / rows;
    const startX = W / 2 - plateSize / 2;
    const startY = cellY + 26;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = state.sampledGrid[r][c];
        let fill = "#F5F2EC";
        if (v === 2) fill = state.flagged ? "#7D5A43" : "#4A3C34";
        else if (v === 1) fill = "#DFD7CC";
        else if (v === -1) fill = "#C9BEB0";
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
      const p1 = `${startX + 16},${startY + 18}`;
      const p2 = `${startX + plateSize - 14},${startY + 22}`;
      const p3 = `${startX + plateSize - 18},${startY + plateSize - 16}`;
      const p4 = `${startX + 12},${startY + plateSize - 20}`;
      svg.appendChild(svgEl("polygon", {
        points: `${p1} ${p2} ${p3} ${p4}`,
        fill: "none",
        stroke: "#1F1510",
        "stroke-width": 2,
      }));
      for (const pt of [p1, p2, p3, p4]) {
        const [cx, cy] = pt.split(",");
        svg.appendChild(svgEl("circle", { cx, cy, r: 3.5, fill: "#FDFCFA", stroke: "#1F1510", "stroke-width": 1.8 }));
      }
    } else {
      svg.appendChild(svgEl("circle", {
        cx: W / 2, cy: startY + plateSize / 2, r: 6.5, fill: "#1F1510", stroke: "#FDFCFA", "stroke-width": 2,
      }));
    }
  } else {
    // Shrinking bisection probing frames in ascending espresso ink weight
    if (Array.isArray(state.probeSteps) && state.probeSteps.length > 0) {
      const boxes = [
        { x: cellX + 14, y: cellY + 24, w: cellW - 28, h: cellH - 32, stroke: "#8A7B70", dash: "4 3" },
        { x: cellX + 44, y: cellY + 42, w: cellW - 88, h: cellH - 54, stroke: "#4A3B32", dash: "4 3" },
        { x: cellX + 74, y: cellY + 60, w: cellW - 148, h: cellH - 76, stroke: "#1F1510", dash: "" },
      ];
      state.probeSteps.slice(0, 3).forEach((step, idx) => {
        const b = boxes[idx] || boxes[2];
        svg.appendChild(svgEl("rect", {
          x: b.x, y: b.y, width: b.w, height: b.h,
          fill: step.blocked ? "rgba(31, 21, 16, 0.08)" : "none",
          stroke: b.stroke, "stroke-width": step.blocked ? 2 : 1.2,
          "stroke-dasharray": b.dash,
        }));
        svg.appendChild(svgEl("text", {
          x: b.x + 8, y: b.y + 12, fill: b.stroke, "font-size": 9, "font-weight": 700, "font-family": "ui-monospace, monospace",
        }, `Q#${step.queryNumber} ${step.blocked ? "BLOCKED (NO_AGREEMENT)" : step.label}`));
      });
    }

    // Sealed GPS center plate
    const lockBoxW = 280, lockBoxH = 68;
    const lockBoxX = (W - lockBoxW) / 2;
    const lockBoxY = state.probeSteps?.length ? 114 : 74;
    svg.appendChild(svgEl("rect", {
      x: lockBoxX, y: lockBoxY, width: lockBoxW, height: lockBoxH,
      fill: state.revoked ? "#1F1510" : "#FDFCFA",
      stroke: "#1F1510", "stroke-width": state.revoked ? 1.5 : 1.1,
    }));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 23, "text-anchor": "middle",
      fill: state.revoked ? "#FDFCFA" : "#1F1510",
      "font-size": 10.5, "font-weight": 700, "font-family": "ui-sans-serif, system-ui, sans-serif",
    }, state.revoked ? "ACCESS REVOKED BY CO-OP" : "RAW 6-DEC GPS SEALED IN sly_data"));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 39, "text-anchor": "middle",
      fill: state.revoked ? "#DDD5C9" : "#574A41",
      "font-size": 9.5, "font-family": "ui-monospace, monospace",
    }, `${state.lotId} · ${state.areaHa} ha ${state.geometryType}`));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 55, "text-anchor": "middle",
      fill: state.revoked ? "#FDFCFA" : "#1F1510",
      "font-size": 9.5, "font-weight": 600, "font-family": "ui-monospace, monospace",
    }, state.flagged
      ? `2020 Canopy: ${state.canopyOverlapPct ?? 0}% (18% ESSD prior)`
      : "2020 Canopy: 0.0% clear"));
  }

  svg.appendChild(svgEl("text", {
    x: 20, y: H - 7, fill: "#66584E", "font-size": 8.5, "font-family": "ui-monospace, monospace",
  }, state.mode === "coop_local_vault"
    ? "LOCAL CO-OP RAM · Dark=2020 Canopy · Light=Clear · Circles=Patok Stakes"
    : "BUYER VIEW · Coarse 5 km cell only · Exact GPS requires co-op consent"));

  container.appendChild(svg);
}

/**
 * Zero-Dependency Cadastral Survey Plate SVG Viewer (Playful Canopy Green & Cream Edition).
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
  const H = 236;
  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    width: W,
    height: H,
    role: "img",
    "aria-label": `Cadastral survey plate for ${state.lotId} (${state.mode})`,
    class: "patok-survey-svg",
  });

  svg.appendChild(svgEl("rect", { x: 0, y: 0, width: W, height: H, rx: 14, fill: "#FDFCF9" }));

  // Soft botanical survey grid
  for (let gx = 48; gx < W; gx += 48) {
    svg.appendChild(svgEl("line", { x1: gx, y1: 14, x2: gx, y2: H - 24, stroke: "#EEEAE0", "stroke-width": 1 }));
  }
  for (let gy = 38; gy < H - 22; gy += 38) {
    svg.appendChild(svgEl("line", { x1: 14, y1: gy, x2: W - 14, y2: gy, stroke: "#EEEAE0", "stroke-width": 1 }));
  }

  // Outer 5 km coarse cell frame in Canopy Green
  const cellX = 20, cellY = 14, cellW = 560, cellH = 194;
  svg.appendChild(svgEl("rect", {
    x: cellX, y: cellY, width: cellW, height: cellH, rx: 12,
    fill: state.mode === "coarse_buyer" ? "rgba(228, 241, 232, 0.38)" : "none",
    stroke: "#163A2A", "stroke-width": 1.4, "stroke-dasharray": "6 4",
  }));

  svg.appendChild(svgEl("text", {
    x: cellX + 12, y: cellY + 17, fill: "#163A2A", "font-size": 10, "font-family": "ui-monospace, monospace", "font-weight": 700,
  }, `5 KM CELL · ${state.coarseCellId}`));

  // Coffee cherry mark top-right of coarse cell
  const markG = svgEl("g", { transform: `translate(${cellX + cellW - 26}, ${cellY + 7})` });
  markG.appendChild(svgEl("ellipse", { cx: 8, cy: 8, rx: 4.5, ry: 6.2, fill: "#E4F1E8", stroke: "#163A2A", "stroke-width": 1.3, transform: "rotate(-26 8 8)" }));
  markG.appendChild(svgEl("path", { d: "M5.8 4c1 2 2.8 2.8 2.1 4.2-.7 1.4 1.1 2.2 2.1 3.5", fill: "none", stroke: "#163A2A", "stroke-width": 1.1 }));
  svg.appendChild(markG);

  if (state.mode === "coop_local_vault" && Array.isArray(state.sampledGrid) && state.sampledGrid.length > 0) {
    // 10m EU JRC GFC2020 V4 canopy raster in Canopy Green + Soft Sage
    const rows = state.sampledGrid.length;
    const cols = state.sampledGrid[0].length;
    const plateSize = 152;
    const pxW = plateSize / cols;
    const pxH = plateSize / rows;
    const startX = W / 2 - plateSize / 2;
    const startY = cellY + 28;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = state.sampledGrid[r][c];
        let fill = "#F6F4EE";
        if (v === 2) fill = state.flagged ? "#2D6E4E" : "#163A2A";
        else if (v === 1) fill = "#CFE4D6";
        else if (v === -1) fill = "#BBD5C4";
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
        stroke: "#163A2A",
        "stroke-width": 2.2,
      }));
      for (const pt of [p1, p2, p3, p4]) {
        const [cx, cy] = pt.split(",");
        svg.appendChild(svgEl("circle", { cx, cy, r: 4, fill: "#FDFCF9", stroke: "#163A2A", "stroke-width": 2 }));
      }
    } else {
      svg.appendChild(svgEl("circle", {
        cx: W / 2, cy: startY + plateSize / 2, r: 7, fill: "#163A2A", stroke: "#FDFCF9", "stroke-width": 2.5,
      }));
    }
  } else {
    // Shrinking bisection probing frames
    if (Array.isArray(state.probeSteps) && state.probeSteps.length > 0) {
      const boxes = [
        { x: cellX + 14, y: cellY + 26, w: cellW - 28, h: cellH - 36, stroke: "#4D5B53", dash: "4 3" },
        { x: cellX + 46, y: cellY + 46, w: cellW - 92, h: cellH - 60, stroke: "#A83E28", dash: "4 3" },
        { x: cellX + 78, y: cellY + 66, w: cellW - 156, h: cellH - 86, stroke: "#A83E28", dash: "" },
      ];
      state.probeSteps.slice(0, 3).forEach((step, idx) => {
        const b = boxes[idx] || boxes[2];
        svg.appendChild(svgEl("rect", {
          x: b.x, y: b.y, width: b.w, height: b.h, rx: 10,
          fill: step.blocked ? "rgba(168, 62, 40, 0.11)" : "none",
          stroke: b.stroke, "stroke-width": step.blocked ? 2.2 : 1.3,
          "stroke-dasharray": b.dash,
        }));
        svg.appendChild(svgEl("text", {
          x: b.x + 8, y: b.y + 13, fill: b.stroke, "font-size": 9.5, "font-weight": 700, "font-family": "ui-monospace, monospace",
        }, `Q#${step.queryNumber} ${step.blocked ? "BLOCKED (NO_AGREEMENT)" : step.label}`));
      });
    }

    // Sealed GPS center pill plate
    const lockBoxW = 290, lockBoxH = 72;
    const lockBoxX = (W - lockBoxW) / 2;
    const lockBoxY = state.probeSteps?.length ? 116 : 76;
    svg.appendChild(svgEl("rect", {
      x: lockBoxX, y: lockBoxY, width: lockBoxW, height: lockBoxH, rx: 14,
      fill: state.revoked ? "#A83E28" : "#FDFCF9",
      stroke: state.revoked ? "#A83E28" : "#163A2A", "stroke-width": 1.6,
    }));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 25, "text-anchor": "middle",
      fill: state.revoked ? "#FDFCF9" : "#163A2A",
      "font-size": 11, "font-weight": 700, "font-family": "ui-sans-serif, system-ui, sans-serif",
    }, state.revoked ? "ACCESS REVOKED BY CO-OP" : "RAW 6-DEC GPS SEALED IN sly_data"));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 42, "text-anchor": "middle",
      fill: state.revoked ? "#F7E7E2" : "#4D5B53",
      "font-size": 10, "font-family": "ui-monospace, monospace",
    }, `${state.lotId} · ${state.areaHa} ha ${state.geometryType}`));
    svg.appendChild(svgEl("text", {
      x: W / 2, y: lockBoxY + 58, "text-anchor": "middle",
      fill: state.revoked ? "#FDFCF9" : "#2D6E4E",
      "font-size": 10, "font-weight": 700, "font-family": "ui-monospace, monospace",
    }, state.revoked
      ? "Satellite read halted (REVOKED)"
      : state.flagged
      ? `2020 Canopy: ${state.canopyOverlapPct ?? 0}% (18% ESSD prior)`
      : "2020 Canopy: 0.0% clear"));
  }

  svg.appendChild(svgEl("text", {
    x: 20, y: H - 8, fill: "#5C6961", "font-size": 9, "font-family": "ui-monospace, monospace",
  }, state.mode === "coop_local_vault"
    ? "LOCAL CO-OP RAM · Canopy Green=2020 Canopy · Sage=Clear · Circles=Patok Stakes"
    : "BUYER VIEW · Coarse 5 km cell only · Exact GPS requires co-op consent"));

  container.appendChild(svg);
}

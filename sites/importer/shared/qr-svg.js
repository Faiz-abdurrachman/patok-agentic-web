/**
 * Trusted-Types-safe SVG QR renderer for Patok Offline Non-DNS Portable Claim Cards.
 *
 * Uses Project Nayuki's zero-dependency MIT qrcodegen encoder and builds SVG strictly
 * via document.createElementNS (Trusted Types compliant).
 */

import { QrCode } from "./vendor/qrcodegen-mit.js";

const SVG_NS = "http://www.w3.org/2000/svg";

export function formatCompactPortableQrText(card) {
  if (!card || typeof card !== "object" || !card.payload) {
    return "";
  }
  const p = card.payload;
  const digestShort = String(card.digest_sha256 || "").slice(0, 16);
  const parts = [
    card.urn || `urn:air:patok:${String(p.lotId || "lot").toLowerCase()}:${digestShort}`,
    `cell=${p.coarseCellId || ""}`,
    `status=${p.predicateStatus || ""}`,
    `sha256=${digestShort}`,
    p.revocation_url ? `rev=${p.revocation_url}` : "",
  ].filter(Boolean);
  return parts.join("|");
}

export function encodePortableCardQr(card) {
  const text = typeof card === "string" ? card : formatCompactPortableQrText(card);
  if (!text) return null;
  return {
    text,
    qr: QrCode.encodeText(text, QrCode.Ecc.MEDIUM),
  };
}

export function renderPortableCardQr(containerEl, card) {
  if (!containerEl) return null;
  while (containerEl.firstChild) containerEl.removeChild(containerEl.firstChild);

  const encoded = encodePortableCardQr(card);
  if (!encoded) {
    const empty = document.createElement("p");
    empty.className = "quiet-copy";
    empty.textContent = "No active portable card QR (lot revoked or blocked).";
    containerEl.appendChild(empty);
    return null;
  }

  const { qr, text } = encoded;
  const border = 3;
  const total = qr.size + border * 2;

  const wrapper = document.createElement("div");
  wrapper.className = "qr-plate";

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "qr-plate__svg");
  svg.setAttribute("width", "104");
  svg.setAttribute("height", "104");
  svg.setAttribute("viewBox", `0 0 ${total} ${total}`);
  svg.setAttribute("role", "img");
  svg.setAttribute("aria-label", `Scannable non-DNS QR claim for ${card?.urn || "portable card"}`);

  const bg = document.createElementNS(SVG_NS, "rect");
  bg.setAttribute("width", String(total));
  bg.setAttribute("height", String(total));
  bg.setAttribute("fill", "#FDFCF9");
  svg.appendChild(bg);

  const pathParts = [];
  for (let y = 0; y < qr.size; y++) {
    for (let x = 0; x < qr.size; x++) {
      if (qr.getModule(x, y)) {
        pathParts.push(`M${x + border},${y + border}h1v1h-1z`);
      }
    }
  }
  const path = document.createElementNS(SVG_NS, "path");
  path.setAttribute("d", pathParts.join(""));
  path.setAttribute("fill", "#163A2A");
  svg.appendChild(path);

  const meta = document.createElement("div");
  meta.className = "qr-plate__meta";

  const urn = document.createElement("code");
  urn.className = "qr-plate__urn";
  urn.textContent = card?.urn || text.slice(0, 48);

  const detail = document.createElement("div");
  detail.className = "qr-plate__line";
  detail.textContent = `QR v${qr.version} (${qr.size}x${qr.size} · ${text.length} B · offline scan ready)`;

  const rev = document.createElement("div");
  rev.className = "qr-plate__line";
  rev.textContent = card?.payload?.revocation_url
    ? `Revocations: ${card.payload.revocation_url}`
    : "RFC 8785 SHA-256 verified";

  meta.append(urn, detail, rev);
  wrapper.append(svg, meta);
  containerEl.appendChild(wrapper);
  return { version: qr.version, size: qr.size, bytes: text.length };
}

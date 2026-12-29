#!/usr/bin/env node
/**
 * Deterministic monorepo builder & pre-conformance auditor for Patok V5.3.
 *
 * 1. Syncs verbatim stock upstream runtime/ & assistant.css when OAW_REF_SKILL (or /tmp/agentic-web-ref)
 *    is present, or reuses committed vendored runtime/ cleanly on fresh GitHub clones (zero ENOENT crash!).
 * 2. Copies plot-predicate-js ESM modules & shared/ assets into each self-contained Cloudflare Pages folder.
 * 3. Enforces TRUE ORIGIN ISOLATION (F-1): strips rawGeoJson, estdbRef, cropOriginPx, and exact 6-decimal
 *    centerLonLat from sites/importer and sites/forest spec-constants.json (sealed strictly on patok-coop!).
 * 4. Writes exact Cloudflare Pages _headers per origin (CORS *, strict CSP + Trusted Types +
 *    frame-ancestors 'none' on main pages, zero X-Frame-Options/frame-ancestors on /bridge/*).
 * 5. Compiles/validates all 3 .network.json files via kernel.validateNetwork() and runs CI audits for
 *    banned strings, Trusted Types zero-.innerHTML, and zero farm-GPS leakage on Importer/Forest.
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { quantizeToCoarseCell } from "../packages/plot-predicate-js/src/anti-probing.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const REF_SKILL = process.env.OAW_REF_SKILL || "/tmp/agentic-web-ref/skills/agentify-website";
const BUILD_NETWORK = path.join(REF_SKILL, "scripts", "build_network.mjs");
const HAS_UPSTREAM_REF = fs.existsSync(BUILD_NETWORK);
const SPEC = JSON.parse(fs.readFileSync(path.join(ROOT, "shared", "spec-constants.json"), "utf8"));

const SITES = [
  {
    dir: path.join(ROOT, "sites", "forest"),
    hocon: "patok_forest.hocon",
    networkJson: "patok_forest.network.json",
    name: "patok-forest",
    frameSrc: "'self'",
    hasRevocations: true,
    keepPrivateVault: false,
  },
  {
    dir: path.join(ROOT, "sites", "coop"),
    hocon: "patok_coop.hocon",
    networkJson: "patok_coop.network.json",
    name: "patok-coop",
    frameSrc: "https://patok-forest.faizzz.web.id http://127.0.0.1:* http://localhost:*",
    hasRevocations: true,
    keepPrivateVault: true,
  },
  {
    dir: path.join(ROOT, "sites", "importer"),
    hocon: "patok_importer.hocon",
    networkJson: "patok_importer.network.json",
    name: "patok-importer",
    frameSrc: "https://patok-coop.faizzz.web.id https://patok-forest.faizzz.web.id http://127.0.0.1:* http://localhost:*",
    hasRevocations: false,
    keepPrivateVault: false,
  },
];

function copyDir(src, dst) {
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDir(s, d);
    else fs.copyFileSync(s, d);
  }
}

/**
 * Strip raw 6-decimal farm GeoJSON, Kementan e-STDB deed numbers, exact cropOriginPx,
 * and exact farm centerLonLat for public Importer & Forest origins (F-1 True Origin Isolation).
 */
function sanitizeSpecForPublicOrigin(fullSpec) {
  const sanitizedLots = {};
  for (const [lotId, lot] of Object.entries(fullSpec.lots)) {
    const cell = quantizeToCoarseCell(lot.cropMeta.centerLonLat[0], lot.cropMeta.centerLonLat[1], 0.05);
    sanitizedLots[lotId] = {
      lotId: lot.lotId,
      title: lot.title,
      region: lot.region,
      commodity: lot.commodity,
      coOpName: lot.coOpName,
      areaHa: lot.areaHa,
      geometryType: lot.geometryType,
      volumeKg: lot.volumeKg,
      fobBaseUsdKg: lot.fobBaseUsdKg,
      eudrDocPremiumUsdKg: lot.eudrDocPremiumUsdKg,
      premiumTag: lot.premiumTag,
      hasEstdb: lot.hasEstdb,
      agroforestryType: lot.agroforestryType,
      offerTtlHours: lot.offerTtlHours,
      coarseCellId: cell.cellId,
      coarseCellAreaKm2: cell.areaKm2,
      coarseCenterLonLat: cell.centerLonLat,
      art2_28Attested: {
        ok: true,
        geometryType: lot.geometryType,
        areaHa: lot.cropMeta.verifiedAreaHa ?? lot.areaHa,
        requiresPolygon: (lot.cropMeta.verifiedAreaHa ?? lot.areaHa) > 4.0,
      },
      cropMeta: {
        file: lot.cropMeta.file,
        tx: lot.cropMeta.tx,
        ty: lot.cropMeta.ty,
        tileOffset: lot.cropMeta.tileOffset,
        tileByteCount: lot.cropMeta.tileByteCount,
        rawSha256: lot.cropMeta.rawSha256,
        compressedBytes: lot.cropMeta.compressedBytes,
        verifiedPolygonPixels: lot.cropMeta.verifiedPolygonPixels,
        verifiedForestPixels: lot.cropMeta.verifiedForestPixels,
        verifiedForestRatio: lot.cropMeta.verifiedForestRatio,
        verifiedAreaHa: lot.cropMeta.verifiedAreaHa,
      },
    };
  }
  return {
    ...fullSpec,
    lots: sanitizedLots,
  };
}

function buildHeadersFile(site) {
  const mainCsp =
    `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; ` +
    `img-src 'self' data: blob:; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; ` +
    `frame-src ${site.frameSrc}; frame-ancestors 'none'; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; ` +
    `require-trusted-types-for 'script'; trusted-types agentify-website`;

  const lines = [
    `# Cloudflare Pages HTTP Headers for ${site.name} (Patok V5.3)`,
    `# IMPORTANT: Zero X-Frame-Options or frame-ancestors on /bridge/* so cross-origin hidden iframes load cleanly!`,
    ``,
    `/`,
    `  Content-Security-Policy: ${mainCsp}`,
    `  Referrer-Policy: no-referrer`,
    `  X-Content-Type-Options: nosniff`,
    ``,
    `/index.html`,
    `  Content-Security-Policy: ${mainCsp}`,
    `  Referrer-Policy: no-referrer`,
    `  X-Content-Type-Options: nosniff`,
    ``,
    `/runtime/sandbox-worker.js`,
    `  Content-Security-Policy: default-src 'none'; script-src blob:; connect-src 'none'; worker-src 'none'`,
    ``,
    `/agent-manifest.json`,
    `  Access-Control-Allow-Origin: *`,
    `  Cache-Control: public, max-age=60`,
    ``,
    `/*.network.json`,
    `  Access-Control-Allow-Origin: *`,
    `  Cache-Control: public, max-age=60`,
    ``,
    `/links.json`,
    `  Access-Control-Allow-Origin: *`,
    `  Cache-Control: public, max-age=60`,
    ``,
    `/agent-mcp.json`,
    `  Access-Control-Allow-Origin: *`,
    `  Cache-Control: public, max-age=60`,
    ``,
    `/.well-known/*`,
    `  Access-Control-Allow-Origin: *`,
    `  Cache-Control: public, max-age=60`,
    ``,
    `/bridge/agent-manifest.json`,
    `  Cache-Control: public, max-age=60`,
    ``,
    `/bridge/*`,
    `  Access-Control-Allow-Origin: *`,
    `  Referrer-Policy: no-referrer`,
    `  X-Content-Type-Options: nosniff`,
    ``,
  ];
  if (site.hasRevocations) {
    lines.push(
      `/revocations.json`,
      `  Access-Control-Allow-Origin: *`,
      `  Cache-Control: no-store`,
      ``
    );
  }
  if (site.name === "patok-importer") {
    lines.push(
      `/tools/plot-predicate/`,
      `  Content-Security-Policy: ${mainCsp}`,
      `  Referrer-Policy: no-referrer`,
      `  X-Content-Type-Options: nosniff`,
      ``,
      `/tools/plot-predicate/index.html`,
      `  Content-Security-Policy: ${mainCsp}`,
      `  Referrer-Policy: no-referrer`,
      `  X-Content-Type-Options: nosniff`,
      ``
    );
  }
  return lines.join("\n");
}

function compileModularTheme() {
  const parts = ["tokens.css", "base.css", "components.css"].map((file) =>
    fs.readFileSync(path.join(ROOT, "shared", "styles", file), "utf8")
  );
  const banner = "/* AUTO-GENERATED by scripts/build_all.mjs from shared/styles/{tokens,base,components}.css */\n\n";
  fs.writeFileSync(path.join(ROOT, "shared", "patok-theme.css"), banner + parts.join("\n\n"));
}

console.log("=== Patok V5.3 Deterministic Build & Security Isolation Validation ===");
compileModularTheme();
const PUBLIC_SPEC = sanitizeSpecForPublicOrigin(SPEC);

for (const site of SITES) {
  console.log(`\n[${site.name}] Syncing runtime/, plot-predicate-js/, and shared/...`);
  if (HAS_UPSTREAM_REF) {
    copyDir(path.join(REF_SKILL, "runtime"), path.join(site.dir, "runtime"));
    fs.copyFileSync(path.join(REF_SKILL, "templates", "assistant.css"), path.join(site.dir, "assistant.css"));
  } else {
    console.log(`[${site.name}] Upstream ref not found at ${REF_SKILL}; reusing vendored runtime/ cleanly.`);
  }
  copyDir(path.join(ROOT, "packages", "plot-predicate-js", "src"), path.join(site.dir, "vendor", "plot-predicate-js"));
  copyDir(path.join(ROOT, "shared"), path.join(site.dir, "shared"));

  // F-1 True Origin Isolation: strip private rawGeoJson/estdbRef/centerLonLat from Importer & Forest
  if (!site.keepPrivateVault) {
    fs.writeFileSync(
      path.join(site.dir, "shared", "spec-constants.json"),
      JSON.stringify(PUBLIC_SPEC, null, 2) + "\n"
    );
    const fbManifest = path.join(site.dir, "shared", "fallback-tiles", "manifest.json");
    if (fs.existsSync(fbManifest)) fs.unlinkSync(fbManifest);
    if (site.name === "patok-forest") {
      fs.rmSync(path.join(site.dir, "shared", "fallback-tiles"), { recursive: true, force: true });
    }
  }

  fs.writeFileSync(path.join(site.dir, "_headers"), buildHeadersFile(site));

  if (HAS_UPSTREAM_REF) {
    console.log(`[${site.name}] Running official build_network.mjs...`);
    const out = execFileSync(
      process.execPath,
      [
        BUILD_NETWORK,
        path.join(site.dir, site.hocon),
        "--manifest",
        path.join(site.dir, "agent-manifest.json"),
        "--runtime",
        path.join(site.dir, "runtime"),
      ],
      { encoding: "utf8" }
    );
    console.log(out.trim());
  } else {
    const kernelUrl = pathToFileURL(path.join(site.dir, "runtime", "kernel.js")).href;
    const { AgentNetwork, validateNetwork } = await import(kernelUrl);
    const rawNet = JSON.parse(fs.readFileSync(path.join(site.dir, site.networkJson), "utf8"));
    const problems = validateNetwork(new AgentNetwork(rawNet));
    if (Array.isArray(problems) && problems.length > 0) {
      console.error(`[${site.name}] validateNetwork FAILED:`, problems);
      process.exit(1);
    }
    console.log(`[${site.name}] Validated vendored ${site.networkJson} via runtime/kernel.js (0 errors).`);
  }
}

// CI Banned-String, Trusted-Types Zero-.innerHTML & F-1 Origin Isolation Audit
console.log("\n=== CI Banned-String, Trusted-Types & Origin-Isolation Audit ===");
const banned = SPEC.legal.bannedStrings;
const violations = [];

for (const pubSite of ["importer", "forest"]) {
  const pubSpecPath = path.join(ROOT, "sites", pubSite, "shared", "spec-constants.json");
  const pubTxt = fs.readFileSync(pubSpecPath, "utf8");
  for (const forbiddenKey of ["rawGeoJson", "estdbRef", "centerLonLat", "cropOriginPx", "110.115705", "110.500625", "110.018"]) {
    if (pubTxt.includes(forbiddenKey)) {
      violations.push(`ORIGIN ISOLATION LEAK ("${forbiddenKey}") in sites/${pubSite}/shared/spec-constants.json`);
    }
  }
}

function auditDir(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "runtime" || entry.name === "fallback-tiles" || entry.name === "spec-constants.json" || entry.name === "node_modules") {
      continue;
    }
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      auditDir(full);
    } else if (/\.(js|mjs|html|json|hocon|css|md)$/i.test(entry.name)) {
      const txt = fs.readFileSync(full, "utf8");
      for (const word of banned) {
        if (txt.includes(word)) {
          violations.push(`BANNED STRING "${word}" in ${path.relative(ROOT, full)}`);
        }
      }
      if (/\.(js|mjs)$/i.test(entry.name) && /\.innerHTML\s*=|DOMParser/.test(txt)) {
        violations.push(`TRUSTED TYPES RISK (.innerHTML/DOMParser) in ${path.relative(ROOT, full)}`);
      }
    }
  }
}

auditDir(path.join(ROOT, "sites"));
auditDir(path.join(ROOT, "packages"));
auditDir(path.join(ROOT, "shared"));

if (violations.length > 0) {
  console.error("AUDIT FAILED:\n" + violations.map((v) => "  - " + v).join("\n"));
  process.exit(1);
}
console.log("PASS: 0 banned strings, 0 .innerHTML/DOMParser violations, 0 Importer/Forest farm-GPS leaks, 3/3 sites built & validated!");

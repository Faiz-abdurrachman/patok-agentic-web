#!/usr/bin/env node
/**
 * Deterministic monorepo builder & pre-conformance auditor for Patok V2.1.
 *
 * 1. Copies verbatim stock upstream runtime/ & assistant.css into all 3 sites (zero runtime fork!).
 * 2. Copies plot-predicate-js ESM modules & shared/ assets into each self-contained Cloudflare Pages folder.
 * 3. Writes exact Cloudflare Pages _headers per origin (CORS *, strict CSP + Trusted Types, NO X-Frame-Options on /bridge/*).
 * 4. Runs official Cognizant build_network.mjs (compiles HOCON -> .network.json, calls runtime/kernel.js validateNetwork(),
 *    generates bridge/action-bridge.html, bridge/agent-manifest.json, agent-mcp.json, .well-known/nsdeploy*.json).
 * 5. Runs CI Banned-String Grep Audit across all 3 sites (zero geotiff.js, 58%-60%, EUDR Compliant, KemenLHK, KPG-14).
 */

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const REF_SKILL = "/tmp/agentic-web-ref/skills/agentify-website";
const BUILD_NETWORK = path.join(REF_SKILL, "scripts", "build_network.mjs");
const SPEC = JSON.parse(fs.readFileSync(path.join(ROOT, "shared", "spec-constants.json"), "utf8"));

const SITES = [
  {
    dir: path.join(ROOT, "sites", "forest"),
    hocon: "patok_forest.hocon",
    name: "patok-forest",
    frameSrc: "'self'",
    hasRevocations: true,
  },
  {
    dir: path.join(ROOT, "sites", "coop"),
    hocon: "patok_coop.hocon",
    name: "patok-coop",
    frameSrc: "https://patok-forest.faizzz.web.id http://127.0.0.1:* http://localhost:*",
    hasRevocations: true,
  },
  {
    dir: path.join(ROOT, "sites", "importer"),
    hocon: "patok_importer.hocon",
    name: "patok-importer",
    frameSrc: "https://patok-coop.faizzz.web.id https://patok-forest.faizzz.web.id http://127.0.0.1:* http://localhost:*",
    hasRevocations: false,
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

function buildHeadersFile(site) {
  const mainCsp =
    `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; ` +
    `img-src 'self' data: blob:; connect-src 'self' https: http://localhost:* http://127.0.0.1:*; ` +
    `frame-src ${site.frameSrc}; worker-src 'self' blob:; object-src 'none'; base-uri 'self'; ` +
    `require-trusted-types-for 'script'; trusted-types agentify-website`;

  const lines = [
    `# Cloudflare Pages HTTP Headers for ${site.name} (Patok V2.1)`,
    `# IMPORTANT: Zero X-Frame-Options or frame-ancestors on /bridge/* so cross-origin hidden iframes load cleanly!`,
    ``,
    `/`,
    `  Content-Security-Policy: ${mainCsp}`,
    `  Referrer-Policy: no-referrer`,
    ``,
    `/index.html`,
    `  Content-Security-Policy: ${mainCsp}`,
    `  Referrer-Policy: no-referrer`,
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
      ``,
      `/tools/plot-predicate/index.html`,
      `  Content-Security-Policy: ${mainCsp}`,
      `  Referrer-Policy: no-referrer`,
      ``
    );
  }
  return lines.join("\n");
}

console.log("=== Patok V2.1 Deterministic Build & Validation ===");
for (const site of SITES) {
  console.log(`\n[${site.name}] Syncing verbatim runtime/, plot-predicate-js/, and shared/...`);
  copyDir(path.join(REF_SKILL, "runtime"), path.join(site.dir, "runtime"));
  fs.copyFileSync(path.join(REF_SKILL, "templates", "assistant.css"), path.join(site.dir, "assistant.css"));
  copyDir(path.join(ROOT, "packages", "plot-predicate-js", "src"), path.join(site.dir, "vendor", "plot-predicate-js"));
  copyDir(path.join(ROOT, "shared"), path.join(site.dir, "shared"));

  fs.writeFileSync(path.join(site.dir, "_headers"), buildHeadersFile(site));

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
}

// CI Banned-String & Zero-.innerHTML Audit across our authored files
console.log("\n=== CI Banned-String & Trusted-Types Zero-.innerHTML Audit ===");
const banned = SPEC.legal.bannedStrings;
const violations = [];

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
console.log("PASS: 0 banned strings, 0 .innerHTML/DOMParser violations, 3/3 sites built & validated via kernel.validateNetwork()!");

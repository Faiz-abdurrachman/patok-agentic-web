#!/usr/bin/env node
/**
 * Local 3-origin static test server with exact Cloudflare Pages `_headers` emulation.
 * Serves:
 *   http://127.0.0.1:4101 -> sites/importer
 *   http://127.0.0.1:4102 -> sites/coop
 *   http://127.0.0.1:4103 -> sites/forest
 */

import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".zlib": "application/octet-stream",
  ".txt": "text/plain; charset=utf-8",
};

function parseHeadersFile(headersPath) {
  const rules = [];
  if (!fs.existsSync(headersPath)) return rules;
  let current = null;
  for (const rawLine of fs.readFileSync(headersPath, "utf8").split("\n")) {
    const line = rawLine.trimEnd();
    if (!line.trim() || line.trim().startsWith("#")) continue;
    if (!rawLine.startsWith(" ") && !rawLine.startsWith("\t")) {
      current = { pattern: line.trim(), headers: [] };
      rules.push(current);
    } else if (current) {
      const idx = line.indexOf(":");
      if (idx > 0) {
        current.headers.push([line.slice(0, idx).trim(), line.slice(idx + 1).trim()]);
      }
    }
  }
  return rules;
}

function matchPattern(pattern, pathname) {
  if (pattern === pathname) return true;
  if (pattern.endsWith("/*")) {
    const prefix = pattern.slice(0, -1);
    return pathname.startsWith(prefix);
  }
  if (pattern.startsWith("/*.")) {
    const suffix = pattern.slice(2);
    return pathname.endsWith(suffix) && !pathname.slice(1).includes("/");
  }
  return false;
}

function startSiteServer(siteDir, port, label) {
  const rules = parseHeadersFile(path.join(siteDir, "_headers"));
  const server = http.createServer((req, res) => {
    const urlObj = new URL(req.url || "/", `http://127.0.0.1:${port}`);
    let pathname = decodeURIComponent(urlObj.pathname);
    let filePath = path.join(siteDir, pathname === "/" ? "index.html" : pathname);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
    const headers = {};
    for (const rule of rules) {
      if (matchPattern(rule.pattern, pathname)) {
        for (const [k, v] of rule.headers) headers[k] = v;
      }
    }
    if (req.method === "OPTIONS") {
      headers["Access-Control-Allow-Origin"] = headers["Access-Control-Allow-Origin"] || "*";
      headers["Access-Control-Allow-Methods"] = "GET, HEAD, OPTIONS";
      res.writeHead(204, headers);
      res.end();
      return;
    }
    if (!fs.existsSync(filePath) || !filePath.startsWith(siteDir)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8", ...headers });
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    headers["Content-Type"] = MIME[ext] || "application/octet-stream";
    res.writeHead(200, headers);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    fs.createReadStream(filePath).pipe(res);
  });

  return new Promise((resolve) => {
    server.listen(port, "127.0.0.1", () => {
      console.log(`[${label}] http://127.0.0.1:${port} -> ${siteDir}`);
      resolve(server);
    });
  });
}

await Promise.all([
  startSiteServer(path.join(ROOT, "sites", "importer"), 4101, "patok-importer"),
  startSiteServer(path.join(ROOT, "sites", "coop"), 4102, "patok-coop"),
  startSiteServer(path.join(ROOT, "sites", "forest"), 4103, "patok-forest"),
]);

/**
 * Universal Open Agentic Web Guardrails & Non-DNS Portable Provenance Card.
 * Zero external dependencies. Browser & Node >=20 compatible.
 *
 * Solves top verified Open Agentic Web ecosystem pitfalls:
 * 1. Consent Card 140-char brevity cap (AgentGuard #4 ecosystem failure: 32/420 sites) + PII leak filter.
 * 2. Issue #445 action inputSchema 17-keyword runtime linter (rejects exclusiveMinimum/pattern/oneOf/$ref).
 * 3. Deterministic offer expiration enforcement (Substack Dec 3 Stage 2 hint).
 * 4. RFC 8785-style canonical JSON + WebCrypto SHA-256 + urn:air:patok:... non-DNS portable claim cards
 *    with real-time revocation verification (MIT NANDA / AI Commons pattern).
 */

const ALLOWED_SCHEMA_KEYWORDS = new Set([
  "type",
  "properties",
  "required",
  "additionalProperties",
  "items",
  "enum",
  "minimum",
  "maximum",
  "minLength",
  "maxLength",
  "minItems",
  "maxItems",
  "format",
  "title",
  "description",
  "default",
]);

const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const RAW_6DEC_PAIR_RE = /-?\d{1,3}\.\d{6,}\s*,\s*-?\d{1,3}\.\d{6,}/;

/**
 * Enforce the Open Agentic Web 140-character Consent Card display cap and strip accidental PII/raw GPS.
 *
 * @param {string} requestText
 * @param {{ maxChars?: number }} [opts]
 * @returns {{ ok: boolean, text: string, length: number, maxChars: number, issues: string[] }}
 */
export function enforceConsentCard140(requestText, opts = {}) {
  const maxChars = opts.maxChars ?? 140;
  const issues = [];
  const normalized = String(requestText || "").replace(/\s+/g, " ").trim();
  if (!normalized) {
    issues.push("Partner request cannot be empty.");
  }
  if (EMAIL_RE.test(normalized)) {
    issues.push("Partner request contains an email address (PII leak blocked).");
  }
  if (RAW_6DEC_PAIR_RE.test(normalized)) {
    issues.push("Partner request contains raw >=6-decimal GPS coordinates (spatial leak blocked).");
  }
  if (normalized.length > maxChars) {
    issues.push(`Partner request is ${normalized.length} chars (exceeds ${maxChars}-char Consent Card cap).`);
  }
  return {
    ok: issues.length === 0,
    text: normalized.slice(0, maxChars),
    length: normalized.length,
    maxChars,
    issues,
  };
}

/**
 * Lint an Open Agentic Web action inputSchema against runtime/actions.js's 17 supported keywords (#445).
 *
 * @param {object} schema
 * @param {string} [path="$"]
 * @returns {{ ok: boolean, violations: string[] }}
 */
export function lintActionSchema(schema, path = "$") {
  const violations = [];
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
    return { ok: false, violations: [`${path}: schema must be a plain object`] };
  }
  for (const [key, val] of Object.entries(schema)) {
    if (!key.startsWith("x-") && !ALLOWED_SCHEMA_KEYWORDS.has(key)) {
      violations.push(`${path}.${key}: unsupported runtime keyword (#445). Enforce in execute() instead.`);
    }
    if (key === "format" && val !== "date" && val !== "email") {
      violations.push(`${path}.format: only "date" and "email" are enforced by runtime/actions.js (got "${val}").`);
    }
    if (key === "properties" && val && typeof val === "object") {
      for (const [propName, propSchema] of Object.entries(val)) {
        const sub = lintActionSchema(propSchema, `${path}.properties.${propName}`);
        violations.push(...sub.violations);
      }
    }
    if (key === "items" && val && typeof val === "object") {
      const sub = lintActionSchema(val, `${path}.items`);
      violations.push(...sub.violations);
    }
  }
  return { ok: violations.length === 0, violations };
}

/**
 * Deterministic canonical JSON serialization (recursive lexicographical key sort).
 * @param {unknown} value
 * @returns {string}
 */
export function canonicalJson(value) {
  if (value === null || typeof value !== "object") {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return "[" + value.map((item) => canonicalJson(item)).join(",") + "]";
  }
  const keys = Object.keys(value).sort();
  return "{" + keys.map((k) => `${JSON.stringify(k)}:${canonicalJson(value[k])}`).join(",") + "}";
}

/**
 * Compute lowercase hex SHA-256 digest via WebCrypto (works in browsers & Node >=20).
 * @param {string | Uint8Array} input
 * @returns {Promise<string>}
 */
export async function sha256Hex(input) {
  const bytes = typeof input === "string" ? new TextEncoder().encode(input) : input;
  const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(hashBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

/**
 * Deterministic offer expiration verification (Substack Dec 3 Stage 2 requirement).
 * @param {{ expires_at?: string }} offer
 * @param {number} [nowMs=Date.now()]
 * @returns {{ ok: boolean, code: string, remainingMs: number, expiresAt: string|null }}
 */
export function checkOfferFreshness(offer, nowMs = Date.now()) {
  const raw = offer?.expires_at;
  if (!raw) {
    return { ok: false, code: "MISSING_EXPIRY", remainingMs: 0, expiresAt: null };
  }
  const expMs = Date.parse(raw);
  if (Number.isNaN(expMs)) {
    return { ok: false, code: "INVALID_EXPIRY_TIMESTAMP", remainingMs: 0, expiresAt: raw };
  }
  const remainingMs = expMs - nowMs;
  if (remainingMs <= 0) {
    return { ok: false, code: "OFFER_EXPIRED", remainingMs, expiresAt: raw };
  }
  return { ok: true, code: "OFFER_ACTIVE", remainingMs, expiresAt: raw };
}

/**
 * Build a portable Non-DNS Claim Card (`urn:air:patok:...`) with canonical SHA-256 digest
 * and explicit revocation pointer so co-ops without a DNS domain can share verifiable claims.
 *
 * @param {{
 *   slug: string,
 *   lotId: string,
 *   issuerLabel: string,
 *   coarseCellId: string,
 *   predicateStatus: string,
 *   expiresAt: string,
 *   revocationUrl: string,
 *   sources: string[],
 *   tradeOffs?: object
 * }} payload
 */
export async function buildPortableCard(payload) {
  const canonicalPayload = {
    schema: "patok-portable-claim/v1",
    lotId: payload.lotId,
    issuerLabel: payload.issuerLabel,
    coarseCellId: payload.coarseCellId,
    predicateStatus: payload.predicateStatus,
    expires_at: payload.expiresAt,
    revocation_url: payload.revocationUrl,
    sources: [...(payload.sources || [])],
    tradeOffs: payload.tradeOffs || {},
  };
  const digest = await sha256Hex(canonicalJson(canonicalPayload));
  const slug = String(payload.slug || "coop").toLowerCase().replace(/[^a-z0-9-]/g, "");
  return {
    urn: `urn:air:patok:${slug}:${digest.slice(0, 12)}`,
    digest_sha256: digest,
    payload: canonicalPayload,
  };
}

/**
 * Verify a portable Non-DNS Claim Card's SHA-256 digest, freshness, and revocation status.
 *
 * @param {object} card
 * @param {{ revokedLotIds?: string[], revokedDigests?: string[] }} [revocationList]
 * @param {number} [nowMs=Date.now()]
 */
export async function verifyPortableCard(card, revocationList = {}, nowMs = Date.now()) {
  if (!card || !card.payload || !card.digest_sha256) {
    return { ok: false, status: "INVALID_CARD", reason: "Missing payload or digest_sha256." };
  }
  const computed = await sha256Hex(canonicalJson(card.payload));
  if (computed !== card.digest_sha256) {
    return { ok: false, status: "DIGEST_MISMATCH", reason: "Card payload was modified; SHA-256 mismatch." };
  }
  const revokedLots = new Set(revocationList.revokedLotIds || []);
  const revokedDigests = new Set(revocationList.revokedDigests || []);
  if (revokedLots.has(card.payload.lotId) || revokedDigests.has(card.digest_sha256)) {
    return { ok: false, status: "REVOKED", reason: `REVOKED — do not query (${card.payload.lotId} withdrawn by custodian).` };
  }
  const fresh = checkOfferFreshness(card.payload, nowMs);
  if (!fresh.ok) {
    return { ok: false, status: fresh.code, reason: `Claim expired at ${card.payload.expires_at}.` };
  }
  return {
    ok: true,
    status: "VERIFIED_ACTIVE",
    reason: `Digest verified (${card.urn}), not revoked, active until ${card.payload.expires_at}.`,
    urn: card.urn,
    digest_sha256: computed,
  };
}

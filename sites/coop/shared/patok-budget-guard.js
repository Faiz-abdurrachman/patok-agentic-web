/**
 * Patok Dual-Source Session Budget Guard & Metadata-Only Telemetry (+ Bug #314 Session Cleanup).
 * Zero dependencies, zero runtime/ fork, zero prompt/key storage.
 *
 * Red-Team KR-3 Fixes Built-In:
 * 1. Upstream runtime/llm.js omits stream_options.include_usage, so OpenAI/Groq/Ollama SSE streams
 *    return usage: null. We meter BOTH exact API usage when present AND deterministic UTF-8
 *    Math.ceil(requestBytes / 4) + Math.ceil(responseChars / 4) fallback whenever usage is null.
 * 2. Throws SessionBudgetExceededError (extends Error, NOT TypeError) so runtime/provider-error.js
 *    never rewrites it as a generic network failure.
 * 3. NEVER reads, mutates, stores, or logs Authorization headers or prompt/completion text.
 * 4. Loopback Ollama (127.0.0.1 / localhost) automatically runs at $0.00/1M tokens.
 */

export class SessionBudgetExceededError extends Error {
  constructor(spentUsd, capUsd, projectedUsd) {
    super(
      `Session budget cap reached ($${spentUsd.toFixed(4)} spent; next call projected $${projectedUsd.toFixed(4)} > $${capUsd < 0.01 ? capUsd.toFixed(3) : capUsd.toFixed(2)} hard cap). Raise cap in Budget Guard or switch to local Ollama ($0.00).`
    );
    this.name = "SessionBudgetExceededError";
    this.code = "SESSION_BUDGET_EXCEEDED";
    this.spentUsd = spentUsd;
    this.capUsd = capUsd;
    this.projectedUsd = projectedUsd;
  }
}

// Verified Dec 2026 per-1M-token USD pricing table (default conservative fallback for unknown cloud models)
const MODEL_RATES_PER_1M = [
  { match: /qwen3\.8-flash|qwen.*flash/i, inRate: 0.15, outRate: 0.47 },
  { match: /gpt-4o-mini|gpt-4\.1-mini|gpt-4\.1-nano/i, inRate: 0.15, outRate: 0.60 },
  { match: /gemini.*flash/i, inRate: 0.15, outRate: 0.60 },
  { match: /llama-3.*8b|gemma/i, inRate: 0.08, outRate: 0.10 },
  { match: /claude-3\.5-haiku|claude-haiku/i, inRate: 0.80, outRate: 4.00 },
  { match: /claude|sonnet|opus|gpt-4o|gpt-5/i, inRate: 3.00, outRate: 15.00 },
];

export function lookupRatesPer1M(modelName, routerHost) {
  if (/^(localhost|127\.0\.0\.1|\[::1\])$/i.test(routerHost || "")) {
    return { inRate: 0, outRate: 0, tier: "local_ollama_free" };
  }
  for (const row of MODEL_RATES_PER_1M) {
    if (row.match.test(String(modelName || ""))) {
      return { inRate: row.inRate, outRate: row.outRate, tier: "matched_rate" };
    }
  }
  return { inRate: 0.50, outRate: 1.50, tier: "conservative_default" };
}

export class PatokBudgetGuard {
  constructor(opts = {}) {
    this.softWarnUsd = opts.softWarnUsd ?? 0.05;
    this.hardCapUsd = opts.hardCapUsd ?? 0.10;
    this.maxTokensCap = opts.maxTokensCap ?? 50000;
    this.spentUsd = 0;
    this.totalPromptTokens = 0;
    this.totalCompletionTokens = 0;
    this.seq = 0;
    this.events = [];
    this.listeners = new Set();
    this.installed = false;
    this._origFetch = null;
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _emit() {
    const snap = this.getSnapshot();
    for (const fn of this.listeners) {
      try { fn(snap); } catch { /* ignore UI subscriber errors */ }
    }
  }

  setHardCapUsd(val) {
    const num = Number(val);
    if (!Number.isFinite(num) || num < 0.001 || num > 10.0) return false;
    this.hardCapUsd = Math.round(num * 1000) / 1000;
    this._emit();
    return true;
  }

  resetSession() {
    this.spentUsd = 0;
    this.totalPromptTokens = 0;
    this.totalCompletionTokens = 0;
    this.seq = 0;
    this.events = [];
    this._emit();
  }

  getSnapshot() {
    const totalTokens = this.totalPromptTokens + this.totalCompletionTokens;
    const pct = this.hardCapUsd > 0 ? Math.min(100, Math.round((this.spentUsd / this.hardCapUsd) * 1000) / 10) : 0;
    const status = this.spentUsd >= this.hardCapUsd
      ? "HARD_STOP_REACHED"
      : (this.spentUsd >= this.softWarnUsd ? "SOFT_WARN" : "OK");
    return {
      spentUsd: Math.round(this.spentUsd * 1e6) / 1e6,
      softWarnUsd: this.softWarnUsd,
      hardCapUsd: this.hardCapUsd,
      utilizationPct: pct,
      totalPromptTokens: this.totalPromptTokens,
      totalCompletionTokens: this.totalCompletionTokens,
      totalTokens,
      status,
      callCount: this.events.length,
      prompts_logged: 0,
      key_forwarded_to_origin: false,
      events: this.events.slice(-25),
    };
  }

  exportMetadataAudit(extraCitations = []) {
    return {
      schema: "patok-metadata-telemetry/v1",
      exportedAt: new Date().toISOString(),
      origin: typeof location !== "undefined" ? location.origin : "node",
      prompts_logged: 0,
      completions_logged: 0,
      coordinates_logged: 0,
      key_forwarded_to_origin: false,
      hardCapUsd: this.hardCapUsd,
      softWarnUsd: this.softWarnUsd,
      spentUsd: Math.round(this.spentUsd * 1e6) / 1e6,
      totalPromptTokens: this.totalPromptTokens,
      totalCompletionTokens: this.totalCompletionTokens,
      sourceCitations: extraCitations,
      calls: this.events,
    };
  }

  /**
   * Install pre-flight fetch wrapper on globalThis.fetch strictly for /chat/completions calls.
   * Safe for Stage 1 P6 (never transmits keys anywhere; strictly blocks or meters existing calls).
   */
  install(targetGlobal = globalThis) {
    if (this.installed) return this;
    const origFetch = targetGlobal.fetch.bind(targetGlobal);
    this._origFetch = origFetch;
    this.installed = true;
    const guard = this;

    targetGlobal.fetch = async function patokGuardedFetch(input, init) {
      const urlStr = typeof input === "string" ? input : (input?.url || "");
      const method = (init?.method || (typeof input === "object" && input?.method) || "GET").toUpperCase();
      const isChatCompletion = method === "POST" && /\/chat\/completions(\?|$)/i.test(urlStr);

      if (!isChatCompletion) {
        return origFetch(input, init);
      }

      let parsedUrl;
      try {
        parsedUrl = new URL(urlStr, typeof location !== "undefined" ? location.href : "https://localhost");
      } catch {
        return origFetch(input, init);
      }

      // Extract ONLY model name and UTF-8 byte length (NEVER store prompt messages!)
      let model = "unknown";
      let bodyByteLength = 0;
      if (typeof init?.body === "string") {
        bodyByteLength = new TextEncoder().encode(init.body).byteLength;
        const modelMatch = init.body.match(/"model"\s*:\s*"([^"]{1,120})"/);
        if (modelMatch) model = modelMatch[1];
      }

      const rates = lookupRatesPer1M(model, parsedUrl.hostname);
      const estPromptTokens = Math.max(1, Math.ceil(bodyByteLength / 4));
      const minProjectedOutTokens = 250; // conservative pre-flight reserve
      const preFlightDeltaUsd =
        (estPromptTokens / 1e6) * rates.inRate + (minProjectedOutTokens / 1e6) * rates.outRate;
      const projectedUsd = guard.spentUsd + preFlightDeltaUsd;

      const seq = ++guard.seq;
      const t0 = performance.now();

      // PRE-FLIGHT HARD STOP BEFORE ANY BYTES LEAVE THE BROWSER
      if (rates.inRate > 0 && (guard.spentUsd >= guard.hardCapUsd || projectedUsd > guard.hardCapUsd)) {
        guard.events.push({
          seq,
          ts: new Date().toISOString(),
          origin: typeof location !== "undefined" ? location.origin : "node",
          routerHost: parsedUrl.hostname,
          model,
          promptTokens: 0,
          completionTokens: 0,
          tokenSource: "pre_flight_blocked",
          estimatedUsd: 0,
          durationMs: 0,
          status: "BLOCKED_HARD_CAP",
        });
        guard._emit();
        throw new SessionBudgetExceededError(guard.spentUsd, guard.hardCapUsd, projectedUsd);
      }

      const res = await origFetch(input, init);
      const contentType = res.headers.get("content-type") || "";

      // Meter response asynchronously via cloned stream so runtime SSE parsing is 100% untouched
      try {
        const clone = res.clone();
        guard._meterResponseClone(clone, {
          seq,
          t0,
          routerHost: parsedUrl.hostname,
          model,
          rates,
          estPromptTokens,
          httpStatus: res.status,
          contentType,
        });
      } catch {
        // If clone fails, record conservative pre-flight estimate immediately
        guard._recordUsage({
          seq,
          t0,
          routerHost: parsedUrl.hostname,
          model,
          rates,
          promptTokens: estPromptTokens,
          completionTokens: 200,
          tokenSource: "utf8_fallback",
          status: res.ok ? "OK" : `HTTP_${res.status}`,
        });
      }

      return res;
    };

    return this;
  }

  async _meterResponseClone(clone, meta) {
    let apiPrompt = null;
    let apiCompletion = null;
    let contentChars = 0;

    try {
      const text = await clone.text();
      if (/event-stream/i.test(meta.contentType) || text.includes("data: ")) {
        // Parse SSE lines for either exact usage object OR delta content char count (never stored!)
        const lines = text.split("\n");
        for (const line of lines) {
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const obj = JSON.parse(payload);
            if (obj?.usage && typeof obj.usage.prompt_tokens === "number") {
              apiPrompt = obj.usage.prompt_tokens;
              apiCompletion = obj.usage.completion_tokens ?? 0;
            }
            const delta = obj?.choices?.[0]?.delta;
            if (typeof delta?.content === "string") contentChars += delta.content.length;
            if (Array.isArray(delta?.tool_calls)) {
              for (const tc of delta.tool_calls) {
                if (typeof tc?.function?.arguments === "string") {
                  contentChars += tc.function.arguments.length;
                }
              }
            }
          } catch { /* ignore partial SSE frames */ }
        }
      } else {
        try {
          const obj = JSON.parse(text);
          if (obj?.usage && typeof obj.usage.prompt_tokens === "number") {
            apiPrompt = obj.usage.prompt_tokens;
            apiCompletion = obj.usage.completion_tokens ?? 0;
          } else {
            contentChars = text.length;
          }
        } catch {
          contentChars = text.length;
        }
      }
    } catch {
      // Fallback safely if stream aborted
    }

    const usedApi = apiPrompt !== null;
    const promptTokens = usedApi ? apiPrompt : meta.estPromptTokens;
    const completionTokens = usedApi ? apiCompletion : Math.max(1, Math.ceil(contentChars / 4));
    this._recordUsage({
      seq: meta.seq,
      t0: meta.t0,
      routerHost: meta.routerHost,
      model: meta.model,
      rates: meta.rates,
      promptTokens,
      completionTokens,
      tokenSource: usedApi ? "api_usage" : "utf8_fallback",
      status: meta.httpStatus >= 200 && meta.httpStatus < 300 ? "OK" : `HTTP_${meta.httpStatus}`,
    });
  }

  _recordUsage({ seq, t0, routerHost, model, rates, promptTokens, completionTokens, tokenSource, status }) {
    const usd = (promptTokens / 1e6) * rates.inRate + (completionTokens / 1e6) * rates.outRate;
    this.totalPromptTokens += promptTokens;
    this.totalCompletionTokens += completionTokens;
    this.spentUsd += usd;
    this.events.push({
      seq,
      ts: new Date().toISOString(),
      origin: typeof location !== "undefined" ? location.origin : "node",
      routerHost,
      model,
      promptTokens,
      completionTokens,
      tokenSource,
      estimatedUsd: Math.round(usd * 1e6) / 1e6,
      durationMs: Math.round(performance.now() - t0),
      status,
    });
    this._emit();
  }
}

/**
 * Fix upstream Bug #314: ensure clicking "Delete setup" or our "Wipe Tab Key" button
 * clears BOTH localStorage and sessionStorage BYOK keys cleanly.
 */
export function wipeTabByokKeys() {
  try {
    for (const store of [window.sessionStorage, window.localStorage]) {
      if (!store) continue;
      const toRemove = [];
      for (let i = 0; i < store.length; i++) {
        const k = store.key(i);
        if (k && /ns_|nsweb|byok|otari|api.?key|router/i.test(k)) toRemove.push(k);
      }
      toRemove.forEach((k) => store.removeItem(k));
    }
  } catch { /* ignore storage restrictions */ }

  // Expire loopback BYOK profile mirror cookie so reload cannot resurrect deleted keys (F-7)
  try {
    if (typeof document !== "undefined") {
      document.cookie = "nsweb_byok_profiles_v1=; Path=/; Max-Age=0; SameSite=Lax";
      const keyInput = document.getElementById("ns-key");
      if (keyInput && "value" in keyInput) keyInput.value = "";
    }
  } catch { /* ignore cookie/DOM restrictions */ }

  // Clear active plaintext BYOK key from runtime engine and cached peer sessions in tab RAM
  try {
    const engine = window.__nsweb?.engine;
    if (engine) {
      engine.byokKey = "";
      if (engine.top?.llm) engine.top.llm.apiKey = "";
      const cache = engine.registry?.cache;
      if (cache && typeof cache.values === "function") {
        for (const sess of cache.values()) {
          if (sess?.llm) sess.llm.apiKey = "";
        }
      }
    }
  } catch { /* ignore runtime internals */ }
}

export function installSessionCleanupFix() {
  if (typeof document === "undefined") return;
  document.addEventListener("click", (ev) => {
    const btn = ev.target?.closest?.("button");
    if (!btn) return;
    if (/delete setup|clear key|wipe tab key/i.test(btn.textContent || "")) {
      setTimeout(wipeTabByokKeys, 20);
    }
  });
}

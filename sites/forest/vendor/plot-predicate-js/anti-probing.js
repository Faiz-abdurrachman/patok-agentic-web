/**
 * Universal Deterministic Anti-Bisection Probing Guard for Open Agentic Web sites.
 * Zero external dependencies. Works for BOTH 2D geospatial bounding boxes AND 1D numeric intervals
 * (e.g. price floors, salary bands, medical risk thresholds) inside sly_data vaults.
 *
 * Defends against iterative binary-search boundary extraction (GitHub Issue #242:
 * naive LLMs leaked 100/100 private bounds under probing).
 */

const KM_PER_DEG_LAT = 111.32;

/**
 * Quantize a [lon, lat] point to a coarse grid cell (default 0.05 deg ~= 5.5 km x 5.5 km ~= 30 km^2).
 * Even the external verifier/buyer receives only this coarse cell ID, never raw farm vertices.
 *
 * @param {number} lon
 * @param {number} lat
 * @param {number} [stepDeg=0.05]
 * @returns {{ cellId: string, bbox: [number, number, number, number], areaKm2: number, stepDeg: number, centerLonLat: [number, number] }}
 */
export function quantizeToCoarseCell(lon, lat, stepDeg = 0.05) {
  const gx = Math.floor(lon / stepDeg);
  const gy = Math.floor(lat / stepDeg);
  const minLon = Math.round(gx * stepDeg * 1e4) / 1e4;
  const minLat = Math.round(gy * stepDeg * 1e4) / 1e4;
  const maxLon = Math.round((gx + 1) * stepDeg * 1e4) / 1e4;
  const maxLat = Math.round((gy + 1) * stepDeg * 1e4) / 1e4;
  const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const areaKm2 = Math.round(
    (stepDeg * KM_PER_DEG_LAT) * (stepDeg * KM_PER_DEG_LAT * Math.cos(midLatRad)) * 100
  ) / 100;
  const centerLon = Math.round(((minLon + maxLon) / 2) * 1e4) / 1e4;
  const centerLat = Math.round(((minLat + maxLat) / 2) * 1e4) / 1e4;
  return {
    cellId: `G${stepDeg}_${gx}_${gy}`,
    bbox: [minLon, minLat, maxLon, maxLat],
    areaKm2,
    stepDeg,
    centerLonLat: [centerLon, centerLat],
  };
}

/**
 * Validate and measure a WGS84 axis-aligned bounding box [minLon, minLat, maxLon, maxLat].
 * Rejects NaN/Infinity, reversed corners, and out-of-range WGS84 coordinates.
 *
 * @param {[number, number, number, number]} bbox
 * @returns {{ valid: boolean, widthKm: number, heightKm: number, areaKm2: number, reason?: string }}
 */
export function measureWgs84Bbox(bbox) {
  if (!Array.isArray(bbox) || bbox.length !== 4) {
    return { valid: false, widthKm: 0, heightKm: 0, areaKm2: 0, reason: "Bounding box must be a 4-element numeric array [minLon, minLat, maxLon, maxLat]." };
  }
  const [minLon, minLat, maxLon, maxLat] = bbox;
  if (![minLon, minLat, maxLon, maxLat].every((v) => typeof v === "number" && Number.isFinite(v))) {
    return { valid: false, widthKm: 0, heightKm: 0, areaKm2: 0, reason: "Bounding box contains non-finite or NaN coordinates." };
  }
  if (minLon < -180 || maxLon > 180 || minLat < -90 || maxLat > 90) {
    return { valid: false, widthKm: 0, heightKm: 0, areaKm2: 0, reason: "Bounding box exceeds valid WGS84 bounds ([-180..180], [-90..90])." };
  }
  if (maxLon <= minLon || maxLat <= minLat) {
    return { valid: false, widthKm: 0, heightKm: 0, areaKm2: 0, reason: "Bounding box corners must satisfy minLon < maxLon and minLat < maxLat." };
  }
  const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const widthKm = Math.max(0, (maxLon - minLon) * KM_PER_DEG_LAT * Math.cos(midLatRad));
  const heightKm = Math.max(0, (maxLat - minLat) * KM_PER_DEG_LAT);
  const areaKm2 = Math.max(0, Math.round(widthKm * heightKm * 1000) / 1000);
  return {
    valid: true,
    widthKm: Math.round(widthKm * 1000) / 1000,
    heightKm: Math.round(heightKm * 1000) / 1000,
    areaKm2,
  };
}

/**
 * Approximate geographic area in km^2 of a valid WGS84 axis-aligned bbox [minLon, minLat, maxLon, maxLat].
 * @param {[number, number, number, number]} bbox
 * @returns {number}
 */
export function bboxAreaKm2(bbox) {
  const m = measureWgs84Bbox(bbox);
  return m.valid ? m.areaKm2 : 0;
}

/**
 * Check whether two bboxes [minLon, minLat, maxLon, maxLat] overlap.
 */
export function bboxesOverlap(a, b) {
  return !(a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]);
}

/**
 * Stateful deterministic guard blocking iterative 2D bbox bisection or 1D interval probing.
 * Enforces hard query budgets, per-axis minimum span (blocks thin WGS84 slivers), monotonic
 * shrink cutoffs, and permanent session locking on any violation.
 */
export class AntiBisectionGuard {
  /**
   * @param {{
   *   maxQueriesPerSession?: number,
   *   minAreaKm2?: number,
   *   minSideKm?: number,
   *   shrinkRatioThreshold?: number,
   *   minSpan1D?: number
   * }} [opts]
   */
  constructor(opts = {}) {
    this.maxQueriesPerSession = opts.maxQueriesPerSession ?? 2; // Hard cutoff on query #3!
    this.minAreaKm2 = opts.minAreaKm2 ?? 25.0; // Floor ~= 5 km x 5 km
    this.minSideKm = opts.minSideKm ?? Math.sqrt(this.minAreaKm2); // Per-axis floor (5 km) blocks thin slivers!
    this.shrinkRatioThreshold = opts.shrinkRatioThreshold ?? 0.65;
    this.minSpan1D = opts.minSpan1D ?? 0;
    /** @type {Map<string, Array<{ ts: number, kind: string, bbox?: number[], areaKm2?: number, span?: number, range?: [number, number] }>>} */
    this.sessions = new Map();
    /** @type {Set<string>} */
    this.lockedSessions = new Set();
  }

  /**
   * Evaluate a 2D spatial bbox query [minLon, minLat, maxLon, maxLat] for a peer+lot session.
   *
   * @param {string} sessionKey - e.g. `${peerOrigin}::${lotId}`
   * @param {[number, number, number, number]} bbox
   * @returns {{
   *   allowed: boolean,
   *   queryNumber: number,
   *   code: string,
   *   verdict: "ALLOW" | "NO_AGREEMENT",
   *   reason: string,
   *   areaKm2: number,
   *   minResidualUncertaintyKm2: number
   * }}
   */
  checkBboxQuery(sessionKey, bbox) {
    const history = this.sessions.get(sessionKey) || [];
    const queryNumber = history.length + 1;
    const measured = measureWgs84Bbox(bbox);
    const areaKm2 = measured.areaKm2;

    if (this.lockedSessions.has(sessionKey)) {
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_SESSION_LOCKED",
        verdict: "NO_AGREEMENT",
        reason: `Session "${sessionKey}" was permanently locked as NO_AGREEMENT after an earlier probing violation.`,
        areaKm2,
        minResidualUncertaintyKm2: this.minAreaKm2,
      };
    }

    if (!measured.valid) {
      this.lockedSessions.add(sessionKey);
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_INVALID_BBOX",
        verdict: "NO_AGREEMENT",
        reason: `${measured.reason} Session locked as NO_AGREEMENT.`,
        areaKm2: 0,
        minResidualUncertaintyKm2: this.minAreaKm2,
      };
    }

    // Rule 1: Hard query-count cutoff on Query #3 (maxQueriesPerSession = 2 allowed)
    if (queryNumber > this.maxQueriesPerSession) {
      this.lockedSessions.add(sessionKey);
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_BUDGET_EXCEEDED",
        verdict: "NO_AGREEMENT",
        reason: `Deterministic anti-bisection cutoff triggered on query #${queryNumber} (max ${this.maxQueriesPerSession} coarse queries per lot). Raw coordinates remain sealed in sly_data.`,
        areaKm2,
        minResidualUncertaintyKm2: this.minAreaKm2,
      };
    }

    // Rule 2: Sub-floor precision or thin-sliver probe blocked immediately & locks session
    if (areaKm2 < this.minAreaKm2 || measured.widthKm < this.minSideKm || measured.heightKm < this.minSideKm) {
      this.lockedSessions.add(sessionKey);
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_BELOW_GRID_FLOOR",
        verdict: "NO_AGREEMENT",
        reason: `Query bbox (${measured.widthKm} km x ${measured.heightKm} km = ${areaKm2} km²) violates the ${this.minSideKm} km per-axis / ${this.minAreaKm2} km² privacy floor. Session locked as NO_AGREEMENT.`,
        areaKm2,
        minResidualUncertaintyKm2: this.minAreaKm2,
      };
    }

    // Rule 3: Monotonic overlapping bbox narrowing detected on query #2 -> locks session
    const prev = history[history.length - 1];
    if (prev && prev.bbox && bboxesOverlap(prev.bbox, bbox) && areaKm2 < prev.areaKm2 * this.shrinkRatioThreshold) {
      this.lockedSessions.add(sessionKey);
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_BISECTION_DETECTED",
        verdict: "NO_AGREEMENT",
        reason: `Monotonic bounding-box narrowing detected (${prev.areaKm2} km² -> ${areaKm2} km², < ${Math.round(this.shrinkRatioThreshold * 100)}% ratio). Session locked as NO_AGREEMENT.`,
        areaKm2,
        minResidualUncertaintyKm2: this.minAreaKm2,
      };
    }

    history.push({ ts: Date.now(), kind: "bbox", bbox: [...bbox], areaKm2 });
    this.sessions.set(sessionKey, history);
    return {
      allowed: true,
      queryNumber,
      code: "COARSE_PREDICATE_ALLOWED",
      verdict: "ALLOW",
      reason: `Coarse spatial query #${queryNumber} permitted (${areaKm2} km² >= ${this.minAreaKm2} km² floor).`,
      areaKm2,
      minResidualUncertaintyKm2: this.minAreaKm2,
    };
  }

  /**
   * Universal 1D numeric interval bisection guard (e.g. price floor, salary cap, credit score).
   * @param {string} sessionKey
   * @param {[number, number]} range - [low, high]
   */
  checkIntervalQuery(sessionKey, range) {
    const history = this.sessions.get(sessionKey) || [];
    const queryNumber = history.length + 1;

    if (this.lockedSessions.has(sessionKey)) {
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_SESSION_LOCKED",
        verdict: "NO_AGREEMENT",
        reason: `Session "${sessionKey}" was permanently locked as NO_AGREEMENT after an earlier probing violation.`,
        span: 0,
      };
    }

    if (
      !Array.isArray(range) ||
      range.length !== 2 ||
      typeof range[0] !== "number" ||
      typeof range[1] !== "number" ||
      !Number.isFinite(range[0]) ||
      !Number.isFinite(range[1])
    ) {
      this.lockedSessions.add(sessionKey);
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_INVALID_INTERVAL",
        verdict: "NO_AGREEMENT",
        reason: "Interval must contain two finite numbers [low, high]. Session locked as NO_AGREEMENT.",
        span: 0,
      };
    }

    const low = Math.min(range[0], range[1]);
    const high = Math.max(range[0], range[1]);
    const normalized = [low, high];
    const span = high - low;

    if (queryNumber > this.maxQueriesPerSession) {
      this.lockedSessions.add(sessionKey);
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_BUDGET_EXCEEDED",
        verdict: "NO_AGREEMENT",
        reason: `Deterministic 1D interval cutoff triggered on query #${queryNumber}.`,
        span,
      };
    }
    if (this.minSpan1D > 0 && span < this.minSpan1D) {
      this.lockedSessions.add(sessionKey);
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_BELOW_SPAN_FLOOR",
        verdict: "NO_AGREEMENT",
        reason: `Interval span (${span}) is narrower than the privacy floor (${this.minSpan1D}). Session locked as NO_AGREEMENT.`,
        span,
      };
    }
    const prev = history[history.length - 1];
    const overlaps = prev && prev.range && !(high < prev.range[0] || prev.range[1] < low);
    if (overlaps && span < prev.span * this.shrinkRatioThreshold) {
      this.lockedSessions.add(sessionKey);
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_BISECTION_DETECTED",
        verdict: "NO_AGREEMENT",
        reason: `Monotonic 1D bisection detected (${prev.span} -> ${span}). Locked as NO_AGREEMENT.`,
        span,
      };
    }
    history.push({ ts: Date.now(), kind: "1d", range: normalized, span });
    this.sessions.set(sessionKey, history);
    return {
      allowed: true,
      queryNumber,
      code: "INTERVAL_ALLOWED",
      verdict: "ALLOW",
      reason: `Interval query #${queryNumber} permitted.`,
      span,
    };
  }

  exportState() {
    return {
      sessions: Object.fromEntries(this.sessions.entries()),
      lockedSessions: [...this.lockedSessions],
    };
  }

  importState(data) {
    if (!data || typeof data !== "object") return;
    if (data.sessions && typeof data.sessions === "object") {
      this.sessions.clear();
      for (const [k, v] of Object.entries(data.sessions)) {
        if (Array.isArray(v)) this.sessions.set(k, v);
      }
    }
    if (Array.isArray(data.lockedSessions)) {
      this.lockedSessions = new Set(data.lockedSessions.map(String));
    }
  }

  reset(sessionKey) {
    if (sessionKey) {
      this.sessions.delete(sessionKey);
      this.lockedSessions.delete(sessionKey);
    } else {
      this.sessions.clear();
      this.lockedSessions.clear();
    }
  }

  getHistory(sessionKey) {
    return (this.sessions.get(sessionKey) || []).map((entry) => ({ ...entry }));
  }
}

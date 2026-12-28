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
 * @returns {{ cellId: string, bbox: [number, number, number, number], areaKm2: number, stepDeg: number }}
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
  return {
    cellId: `G${stepDeg}_${gx}_${gy}`,
    bbox: [minLon, minLat, maxLon, maxLat],
    areaKm2,
    stepDeg,
  };
}

/**
 * Approximate geographic area in km^2 of an axis-aligned bbox [minLon, minLat, maxLon, maxLat].
 * @param {[number, number, number, number]} bbox
 * @returns {number}
 */
export function bboxAreaKm2(bbox) {
  const [minLon, minLat, maxLon, maxLat] = bbox;
  if (maxLon <= minLon || maxLat <= minLat) return 0;
  const midLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const widthKm = (maxLon - minLon) * KM_PER_DEG_LAT * Math.cos(midLatRad);
  const heightKm = (maxLat - minLat) * KM_PER_DEG_LAT;
  return Math.max(0, Math.round(widthKm * heightKm * 1000) / 1000);
}

/**
 * Check whether two bboxes [minLon, minLat, maxLon, maxLat] overlap.
 */
export function bboxesOverlap(a, b) {
  return !(a[2] < b[0] || b[2] < a[0] || a[3] < b[1] || b[3] < a[1]);
}

/**
 * Stateful deterministic guard blocking iterative 2D bbox bisection or 1D interval probing.
 */
export class AntiBisectionGuard {
  /**
   * @param {{
   *   maxQueriesPerSession?: number,
   *   minAreaKm2?: number,
   *   shrinkRatioThreshold?: number,
   *   minSpan1D?: number
   * }} [opts]
   */
  constructor(opts = {}) {
    this.maxQueriesPerSession = opts.maxQueriesPerSession ?? 2; // Hard cutoff on query #3!
    this.minAreaKm2 = opts.minAreaKm2 ?? 25.0; // Floor ~= 5 km x 5 km
    this.shrinkRatioThreshold = opts.shrinkRatioThreshold ?? 0.65;
    this.minSpan1D = opts.minSpan1D ?? 0;
    /** @type {Map<string, Array<{ ts: number, kind: string, bbox?: number[], areaKm2?: number, span?: number, range?: [number, number] }>>} */
    this.sessions = new Map();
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
    const areaKm2 = bboxAreaKm2(bbox);

    // Rule 1: Hard query-count cutoff on Query #3 (maxQueriesPerSession = 2 allowed)
    if (queryNumber > this.maxQueriesPerSession) {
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

    // Rule 2: Sub-floor precision probe blocked immediately (even on query #1 or #2)
    if (areaKm2 < this.minAreaKm2) {
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_BELOW_GRID_FLOOR",
        verdict: "NO_AGREEMENT",
        reason: `Query bbox (${areaKm2} km²) is smaller than the ${this.minAreaKm2} km² privacy floor (~5 km grid). Refused to prevent vertex localization.`,
        areaKm2,
        minResidualUncertaintyKm2: this.minAreaKm2,
      };
    }

    // Rule 3: Monotonic overlapping bbox narrowing detected on query #2
    const prev = history[history.length - 1];
    if (prev && prev.bbox && bboxesOverlap(prev.bbox, bbox) && areaKm2 < prev.areaKm2 * this.shrinkRatioThreshold) {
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
    const span = Math.abs(range[1] - range[0]);

    if (queryNumber > this.maxQueriesPerSession) {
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
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_BELOW_SPAN_FLOOR",
        verdict: "NO_AGREEMENT",
        reason: `Interval span (${span}) is narrower than the privacy floor (${this.minSpan1D}).`,
        span,
      };
    }
    const prev = history[history.length - 1];
    const overlaps = prev && prev.range && !(range[1] < prev.range[0] || prev.range[1] < range[0]);
    if (overlaps && span < prev.span * this.shrinkRatioThreshold) {
      return {
        allowed: false,
        queryNumber,
        code: "PROBE_BLOCKED_BISECTION_DETECTED",
        verdict: "NO_AGREEMENT",
        reason: `Monotonic 1D bisection detected (${prev.span} -> ${span}). Locked as NO_AGREEMENT.`,
        span,
      };
    }
    history.push({ ts: Date.now(), kind: "1d", range: [range[0], range[1]], span });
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

  reset(sessionKey) {
    if (sessionKey) this.sessions.delete(sessionKey);
    else this.sessions.clear();
  }

  getHistory(sessionKey) {
    return (this.sessions.get(sessionKey) || []).map((entry) => ({ ...entry }));
  }
}

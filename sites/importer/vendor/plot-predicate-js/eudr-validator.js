/**
 * Deterministic EUDR Article 2(28) & TRACES NT GeoJSON Validator + WGS84 Spherical Excess Area.
 * Zero external dependencies. Runs identically in browser ES modules and Node >=20.
 *
 * Legal ground truth encoded strictly:
 * - Regulation (EU) 2023/1115 Art. 2(28) & TRACES NT GeoJSON spec:
 *   - Plots <= 4.0 ha: single Point allowed (Polygon optional).
 *   - Plots > 4.0 ha: closed Polygon MANDATORY (Point rejected).
 *   - CRS: EPSG:4326, coordinate order strictly [longitude, latitude].
 *   - Minimum 6 decimal digits checked on RAW JSON text BEFORE JSON.parse().
 *   - Polygons: closed outer ring (>= 4 positions), zero interior holes, zero self-intersections.
 *   - Max TRACES payload size: 25 MB (26,214,400 bytes).
 */

const EARTH_RADIUS_M = 6371008.8; // WGS84 mean authallic radius (meters)
const DEG_TO_RAD = Math.PI / 180;
const TRACES_MAX_BYTES = 25 * 1024 * 1024;
const MIN_DECIMALS = 6;
const POLYGON_THRESHOLD_HA = 4.0;

/**
 * Compute geodesic polygon ring area in square meters using Chamberlain & Duquette (2007)
 * spherical excess formula. Accurate to <0.1% on smallholder/regional WGS84 plots.
 *
 * @param {Array<[number, number]>} ring - Closed array of [lon, lat] pairs.
 * @returns {number} Area in square meters (always >= 0).
 */
export function ringAreaSqMeters(ring) {
  if (!Array.isArray(ring) || ring.length < 4) return 0;
  const n = ring.length - 1; // exclude duplicate closing vertex
  let total = 0;
  for (let i = 0; i < n; i++) {
    const p1 = ring[(i - 1 + n) % n];
    const p2 = ring[i];
    const p3 = ring[(i + 1) % n];
    const lon1 = p1[0] * DEG_TO_RAD;
    const lon3 = p3[0] * DEG_TO_RAD;
    const lat2 = p2[1] * DEG_TO_RAD;
    let dLon = lon3 - lon1;
    if (dLon > Math.PI) dLon -= 2 * Math.PI;
    if (dLon < -Math.PI) dLon += 2 * Math.PI;
    total += dLon * Math.sin(lat2);
  }
  return Math.abs((total * EARTH_RADIUS_M * EARTH_RADIUS_M) / 2);
}

/**
 * Convert square meters to hectares rounded to 4 decimal places.
 * @param {number} sqMeters
 * @returns {number}
 */
export function sqMetersToHectares(sqMeters) {
  return Math.round((sqMeters / 10000) * 10000) / 10000;
}

/**
 * Check whether two 2D line segments (a->b and c->d) properly intersect.
 * Uses orientation predicates with collinear overlap check.
 */
function segmentsIntersect(a, b, c, d) {
  const orient = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  const onSeg = (p, q, r) =>
    Math.min(p[0], r[0]) <= q[0] && q[0] <= Math.max(p[0], r[0]) &&
    Math.min(p[1], r[1]) <= q[1] && q[1] <= Math.max(p[1], r[1]);

  const o1 = orient(a, b, c);
  const o2 = orient(a, b, d);
  const o3 = orient(c, d, a);
  const o4 = orient(c, d, b);

  if ((o1 > 0 && o2 < 0 || o1 < 0 && o2 > 0) && (o3 > 0 && o4 < 0 || o3 < 0 && o4 > 0)) {
    return true;
  }
  if (o1 === 0 && onSeg(a, c, b)) return true;
  if (o2 === 0 && onSeg(a, d, b)) return true;
  if (o3 === 0 && onSeg(c, a, d)) return true;
  if (o4 === 0 && onSeg(c, b, d)) return true;
  return false;
}

/**
 * Check a closed outer ring for non-adjacent self-intersections.
 * @param {Array<[number, number]>} ring
 * @returns {boolean}
 */
export function hasSelfIntersection(ring) {
  const edges = ring.length - 1;
  if (edges < 4) return false;
  for (let i = 0; i < edges; i++) {
    for (let j = i + 2; j < edges; j++) {
      if (i === 0 && j === edges - 1) continue; // adjacent across closing vertex
      if (segmentsIntersect(ring[i], ring[i + 1], ring[j], ring[j + 1])) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Extract coordinate pair numeric tokens from raw JSON text BEFORE JSON.parse()
 * so trailing zeros like 110.123400 are preserved when verifying >= 6 decimal digits.
 *
 * @param {string} rawJson
 * @returns {{ ok: boolean, minDecimalsFound: number, failingTokens: string[] }}
 */
export function inspectRawCoordinatePrecision(rawJson) {
  const coordSectionIdx = rawJson.indexOf('"coordinates"');
  if (coordSectionIdx === -1) {
    return { ok: false, minDecimalsFound: 0, failingTokens: ["missing coordinates field"] };
  }
  // Extract all [num, num] pairs occurring after "coordinates"
  const slice = rawJson.slice(coordSectionIdx);
  const pairRegex = /\[\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\]/g;
  let match;
  let minFound = Infinity;
  const failing = [];
  let count = 0;
  while ((match = pairRegex.exec(slice)) !== null) {
    count++;
    for (const token of [match[1], match[2]]) {
      const dot = token.indexOf(".");
      const dec = dot === -1 ? 0 : token.length - dot - 1;
      if (dec < minFound) minFound = dec;
      if (dec < MIN_DECIMALS && failing.length < 6) failing.push(token);
    }
  }
  if (count === 0) {
    return { ok: false, minDecimalsFound: 0, failingTokens: ["no coordinate pairs found"] };
  }
  return {
    ok: failing.length === 0,
    minDecimalsFound: minFound,
    failingTokens: failing,
  };
}

/**
 * Detect common [lat, lon] swap bug for Indonesian coordinates (lon ~95..141, lat ~-11..6).
 */
function looksSwappedIndonesia(lon, lat) {
  return lon >= -12 && lon <= 7 && lat >= 94 && lat <= 142;
}

/**
 * Point-in-polygon ray casting test for [lon, lat] against a closed outer ring.
 * @param {number} lon
 * @param {number} lat
 * @param {Array<[number, number]>} ring
 * @returns {boolean}
 */
export function pointInRing(lon, lat, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const xi = ring[i][0], yi = ring[i][1];
    const xj = ring[j][0], yj = ring[j][1];
    const intersect = (yi > lat) !== (yj > lat) &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Compute axis-aligned bounding box [minLon, minLat, maxLon, maxLat] for Point or Polygon.
 */
export function computeBbox(geometry) {
  if (geometry.type === "Point") {
    const [lon, lat] = geometry.coordinates;
    return [lon, lat, lon, lat];
  }
  const ring = geometry.coordinates[0];
  let minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
  for (const [lon, lat] of ring) {
    if (lon < minLon) minLon = lon;
    if (lat < minLat) minLat = lat;
    if (lon > maxLon) maxLon = lon;
    if (lat > maxLat) maxLat = lat;
  }
  return [minLon, minLat, maxLon, maxLat];
}

/**
 * Validate raw GeoJSON string or object against EUDR Art. 2(28) & TRACES NT rules.
 *
 * @param {string|object} input - Raw GeoJSON string (preferred for exact 6-decimal check) or parsed object.
 * @param {{ declaredAreaHa?: number }} [opts]
 * @returns {{
 *   ok: boolean,
 *   errors: Array<{ code: string, message: string }>,
 *   warnings: string[],
 *   geometryType: string|null,
 *   areaHa: number|null,
 *   requiresPolygon: boolean,
 *   bbox: [number, number, number, number]|null,
 *   centroid: [number, number]|null,
 *   byteLength: number
 * }}
 */
export function validateEudrGeoJson(input, opts = {}) {
  const errors = [];
  const warnings = [];
  const rawString = typeof input === "string" ? input : JSON.stringify(input);
  const byteLength = new TextEncoder().encode(rawString).length;

  if (byteLength > TRACES_MAX_BYTES) {
    errors.push({
      code: "TRACES_SIZE_EXCEEDED",
      message: `GeoJSON payload is ${byteLength} bytes; TRACES NT limit is 25 MB.`,
    });
  }

  // Raw-string 6-decimal precision check BEFORE JSON.parse()
  if (typeof input === "string") {
    const prec = inspectRawCoordinatePrecision(rawString);
    if (!prec.ok) {
      errors.push({
        code: "PRECISION_BELOW_6_DECIMALS",
        message: `EUDR Art. 2(28) requires at least 6 decimal digits (found ${prec.minDecimalsFound}; e.g. ${prec.failingTokens.join(", ")}).`,
      });
    }
  } else {
    warnings.push("Object input passed without raw JSON text; trailing zero precision cannot be verified.");
  }

  let parsed;
  try {
    parsed = typeof input === "string" ? JSON.parse(input) : input;
  } catch (err) {
    return {
      ok: false,
      errors: [{ code: "INVALID_JSON", message: `Malformed JSON: ${err.message}` }],
      warnings,
      geometryType: null,
      areaHa: null,
      requiresPolygon: false,
      bbox: null,
      centroid: null,
      byteLength,
    };
  }

  // Unwrap FeatureCollection (1 feature) or Feature -> Geometry
  let geometry = parsed;
  let props = {};
  if (parsed?.type === "FeatureCollection") {
    if (!Array.isArray(parsed.features) || parsed.features.length !== 1) {
      errors.push({ code: "FEATURE_COUNT", message: "Provide exactly 1 Feature per plot validation call." });
      geometry = parsed.features?.[0]?.geometry || null;
      props = parsed.features?.[0]?.properties || {};
    } else {
      geometry = parsed.features[0].geometry;
      props = parsed.features[0].properties || {};
    }
  } else if (parsed?.type === "Feature") {
    geometry = parsed.geometry;
    props = parsed.properties || {};
  }

  if (!geometry || !geometry.type || !geometry.coordinates) {
    errors.push({ code: "MISSING_GEOMETRY", message: "Missing GeoJSON geometry or coordinates." });
    return { ok: false, errors, warnings, geometryType: null, areaHa: null, requiresPolygon: false, bbox: null, centroid: null, byteLength };
  }

  const declaredAreaHa = typeof opts.declaredAreaHa === "number"
    ? opts.declaredAreaHa
    : (typeof props.area_ha === "number" ? props.area_ha : null);

  if (geometry.type === "Point") {
    const coords = geometry.coordinates;
    if (!Array.isArray(coords) || coords.length < 2 || typeof coords[0] !== "number" || typeof coords[1] !== "number") {
      errors.push({ code: "INVALID_POINT", message: "Point coordinates must be [longitude, latitude]." });
      return { ok: false, errors, warnings, geometryType: "Point", areaHa: declaredAreaHa, requiresPolygon: false, bbox: null, centroid: null, byteLength };
    }
    const [lon, lat] = coords;
    if (looksSwappedIndonesia(lon, lat)) {
      errors.push({ code: "SWAPPED_LAT_LON", message: `Coordinates [${lon}, ${lat}] appear swapped ([lat, lon]); EPSG:4326 requires [lon, lat].` });
    }
    if (lon < -180 || lon > 180 || lat < -90 || lat > 90) {
      errors.push({ code: "OUT_OF_WGS84_BOUNDS", message: `Point [${lon}, ${lat}] is outside WGS84 EPSG:4326 bounds.` });
    }
    const requiresPolygon = declaredAreaHa !== null && declaredAreaHa > POLYGON_THRESHOLD_HA;
    if (requiresPolygon) {
      errors.push({
        code: "POLYGON_REQUIRED_OVER_4HA",
        message: `Declared plot area is ${declaredAreaHa} ha (> 4.0 ha). EUDR Art. 2(28) mandates a closed Polygon; Point is only permitted for plots <= 4.0 ha.`,
      });
    }
    return {
      ok: errors.length === 0,
      errors,
      warnings,
      geometryType: "Point",
      areaHa: declaredAreaHa,
      requiresPolygon,
      bbox: [lon, lat, lon, lat],
      centroid: [lon, lat],
      byteLength,
    };
  }

  if (geometry.type === "Polygon") {
    const rings = geometry.coordinates;
    if (!Array.isArray(rings) || rings.length === 0 || !Array.isArray(rings[0])) {
      errors.push({ code: "INVALID_POLYGON", message: "Polygon must contain an outer linear ring." });
      return { ok: false, errors, warnings, geometryType: "Polygon", areaHa: null, requiresPolygon: false, bbox: null, centroid: null, byteLength };
    }
    if (rings.length > 1) {
      errors.push({ code: "POLYGON_HOLES_FORBIDDEN", message: `Polygon has ${rings.length - 1} interior hole(s); TRACES NT forbids polygon holes.` });
    }
    const outer = rings[0];
    if (outer.length < 4) {
      errors.push({ code: "RING_TOO_SHORT", message: "Closed polygon ring requires at least 4 coordinate positions." });
    }
    for (let i = 0; i < outer.length; i++) {
      const pt = outer[i];
      if (!Array.isArray(pt) || pt.length < 2 || typeof pt[0] !== "number" || typeof pt[1] !== "number") {
        errors.push({ code: "INVALID_VERTEX", message: `Invalid vertex at index ${i}.` });
        break;
      }
      if (looksSwappedIndonesia(pt[0], pt[1])) {
        errors.push({ code: "SWAPPED_LAT_LON", message: `Vertex ${i} [${pt[0]}, ${pt[1]}] appears swapped ([lat, lon]); EPSG:4326 requires [lon, lat].` });
        break;
      }
      if (pt[0] < -180 || pt[0] > 180 || pt[1] < -90 || pt[1] > 90) {
        errors.push({ code: "OUT_OF_WGS84_BOUNDS", message: `Vertex ${i} [${pt[0]}, ${pt[1]}] is outside WGS84 bounds.` });
        break;
      }
    }
    if (outer.length >= 4) {
      const first = outer[0], last = outer[outer.length - 1];
      if (first[0] !== last[0] || first[1] !== last[1]) {
        errors.push({ code: "RING_NOT_CLOSED", message: "Polygon outer ring is not closed (first and last vertex must match)." });
      }
      if (hasSelfIntersection(outer)) {
        errors.push({ code: "SELF_INTERSECTION", message: "Polygon outer ring self-intersects." });
      }
    }
    const areaHa = sqMetersToHectares(ringAreaSqMeters(outer));
    const bbox = computeBbox(geometry);
    const centroid = [
      Math.round(((bbox[0] + bbox[2]) / 2) * 1e6) / 1e6,
      Math.round(((bbox[1] + bbox[3]) / 2) * 1e6) / 1e6,
    ];
    return {
      ok: errors.length === 0,
      errors,
      warnings,
      geometryType: "Polygon",
      areaHa,
      requiresPolygon: areaHa > POLYGON_THRESHOLD_HA,
      bbox,
      centroid,
      byteLength,
    };
  }

  errors.push({
    code: "UNSUPPORTED_GEOMETRY_TYPE",
    message: `Geometry type "${geometry.type}" unsupported; EUDR Art. 2(28) requires Point (<= 4.0 ha) or Polygon (> 4.0 ha).`,
  });
  return { ok: false, errors, warnings, geometryType: geometry.type, areaHa: null, requiresPolygon: false, bbox: null, centroid: null, byteLength };
}

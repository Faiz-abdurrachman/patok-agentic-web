/**
 * plot-predicate-js — Zero-dependency browser & Node ESM toolkit for the Open Agentic Web.
 *
 * 4 focused modules:
 * 1. ./eudr-validator.js — EUDR Art. 2(28) & TRACES NT GeoJSON validator + WGS84 spherical-excess area
 * 2. ./cog-reader.js     — Dynamic BigTIFF COG byte-range reader + DecompressionStream('deflate')
 * 3. ./anti-probing.js   — Universal 2D bbox & 1D interval AntiBisectionGuard + coarse grid snapping
 * 4. ./oaw-guard.js      — 140-char Consent Card guard, #445 schema linter, expiry, non-DNS portable cards
 */

export * from "./eudr-validator.js";
export * from "./cog-reader.js";
export * from "./anti-probing.js";
export * from "./oaw-guard.js";

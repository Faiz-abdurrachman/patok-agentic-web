// Action bridge for patok-coop.faizzz.web.id
// Exposes strictly read-only privacy-bounded screening and revocation status (never raw GPS!).
// Irreversible Art. 9 release & revocation stay local to patok-coop's own page (Red-Team KR-7).

import { coopVault } from "../coop-vault.js";

const IS_LOOPBACK =
  typeof location !== "undefined" &&
  (location.hostname === "127.0.0.1" || location.hostname === "localhost");

const AUTHORIZED_BUYERS = IS_LOOPBACK
  ? ["https://patok.faizzz.web.id", "http://127.0.0.1:4101", "http://localhost:4101"]
  : ["https://patok.faizzz.web.id"];

const EVERY_SITE = ["*"];

export function registerActions(actions) {
  actions.register({
    name: "get_coop_catalog",
    description: "Read available cooperative coffee and cacao lots, coarse 5 km cell IDs, offer expiration timestamps, and revocation flags (zero raw GPS coordinates).",
    effect: "read",
    availability: "bridge",
    callerOrigins: AUTHORIZED_BUYERS,
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => coopVault.getCatalog(),
  });

  actions.register({
    name: "screen_plot_predicate",
    description: "Run privacy-preserving local EUDR Art. 2(28) + JRC GFC2020 V4 10m baseline screening inside patok-coop RAM and return only coarse 5 km predicate, agroforestry rebuttal metadata, anti-bisection status, and portable non-DNS claim card.",
    effect: "read",
    availability: "bridge",
    callerOrigins: AUTHORIZED_BUYERS,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["lotId"],
      properties: {
        lotId: {
          type: "string",
          enum: ["KPG-04", "NGL-11", "TMG-09", "LOT-REVOKED-001"],
          description: "Cooperative lot ID to screen.",
        },
        probeBbox: {
          type: "array",
          minItems: 4,
          maxItems: 4,
          items: { type: "number" },
          description: "Optional [minLon, minLat, maxLon, maxLat] buyer spatial query checked by AntiBisectionGuard.",
        },
      },
    },
    execute: (args, ctx) =>
      coopVault.screenPlotPredicate({
        lotId: args.lotId,
        buyerOrigin: ctx?.callerOrigin || "https://patok.faizzz.web.id",
        probeBbox: args.probeBbox || null,
      }),
  });

  actions.register({
    name: "get_revocation_status",
    description: "Read live cooperative custodian revocation list for any lot ID.",
    effect: "read",
    availability: "bridge",
    callerOrigins: EVERY_SITE,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        lotId: {
          type: "string",
          enum: ["KPG-04", "NGL-11", "TMG-09", "LOT-REVOKED-001"],
          description: "Optional lot ID.",
        },
      },
    },
    execute: (args) => coopVault.getRevocationStatus(args.lotId),
  });
}

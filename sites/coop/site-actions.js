// Registers patok-coop local actions with explicit slyData { reads, writes } declarations (Red-Team KR-7).
// Strictly follows #445 17-keyword schema rules (no exclusiveMinimum, pattern, oneOf, $ref).

import { coopVault } from "./coop-vault.js";

export function registerActions(actions) {
  actions.register({
    name: "get_coop_catalog",
    description: "Read available cooperative lots (KPG-04, NGL-11, TMG-09, LOT-REVOKED-001), current vaultVersion, 5 km coarse cell IDs, offer expiry timestamps, and revocation status. Returns zero raw GPS coordinates.",
    effect: "read",
    slyData: { reads: [], writes: [] },
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => coopVault.getCatalog(),
  });

  actions.register({
    name: "screen_plot_predicate",
    description: "Validate EUDR Art. 2(28) geometry locally, enforce anti-bisection probing limits, and run the 10m EU JRC GFC2020 V4 canopy baseline check inside local browser RAM without disclosing raw 6-decimal GPS.",
    effect: "read",
    slyData: {
      reads: ["raw_geojson", "farmer_stdb_id"],
      writes: ["plot_predicate_receipt", "revocation_handle"],
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["lotId"],
      properties: {
        lotId: {
          type: "string",
          enum: ["KPG-04", "NGL-11", "TMG-09", "LOT-REVOKED-001"],
          description: "Cooperative lot ID from website_get_coop_catalog.",
        },
        buyerOrigin: {
          type: "string",
          minLength: 8,
          maxLength: 120,
          description: "Calling buyer origin URL for per-session anti-bisection tracking.",
        },
      },
    },
    execute: async (args) => {
      const receipt = await coopVault.screenPlotPredicate({
        lotId: args.lotId,
        buyerOrigin: args.buyerOrigin || "https://patok.faizzz.web.id",
      });
      if (receipt.portableCard) {
        return {
          ...receipt,
          sly_data: {
            plot_predicate_receipt: receipt.portableCard.urn,
            revocation_handle: receipt.portableCard.payload.revocation_url,
          },
        };
      }
      return receipt;
    },
  });

  actions.register({
    name: "get_revocation_status",
    description: "Check real-time custodian revocation list (/revocations.json + live session withdrawals) for a lotId.",
    effect: "read",
    slyData: { reads: ["revocation_handle"], writes: [] },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        lotId: {
          type: "string",
          enum: ["KPG-04", "NGL-11", "TMG-09", "LOT-REVOKED-001"],
          description: "Optional lot ID to check.",
        },
      },
    },
    execute: (args) => coopVault.getRevocationStatus(args.lotId),
  });

  actions.register({
    name: "approve_dds_release",
    description: "Irreversible cooperative admin decision: approve full EUDR Art. 9 GeoJSON release, counter-redact to 5 km grid, or reject as NO_AGREEMENT. Always call website_get_coop_catalog first in the same turn for expectedVersion. Opens native browser confirmation dialog.",
    effect: "irreversible",
    slyData: {
      reads: ["raw_geojson", "farmer_stdb_id", "plot_predicate_receipt"],
      writes: ["plot_predicate_receipt"],
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["lotId", "buyerName", "decision", "expectedVersion"],
      properties: {
        lotId: {
          type: "string",
          enum: ["KPG-04", "NGL-11", "TMG-09", "LOT-REVOKED-001"],
          description: "Lot ID to release, redact, or reject.",
        },
        buyerName: {
          type: "string",
          minLength: 2,
          maxLength: 80,
          description: "Verified EU importer name.",
        },
        decision: {
          type: "string",
          enum: ["APPROVE_ART9_GEOJSON", "COUNTER_REDACT_5KM", "REJECT_NO_AGREEMENT"],
          description: "Admin disclosure tier decision.",
        },
        expectedVersion: {
          type: "integer",
          minimum: 1,
          description: "Current vaultVersion from website_get_coop_catalog.",
        },
      },
    },
    execute: (args) => coopVault.approveDdsRelease(args),
  });

  actions.register({
    name: "suspend_lot_disclosure",
    description: "Irreversible custodian suspension of buyer access for a lot. Flips status to REVOKED and emits a signed revocation token. Call website_get_coop_catalog first for expectedVersion.",
    effect: "irreversible",
    slyData: {
      reads: ["revocation_handle"],
      writes: ["revocation_handle"],
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["lotId", "expectedVersion"],
      properties: {
        lotId: {
          type: "string",
          enum: ["KPG-04", "NGL-11", "TMG-09", "LOT-REVOKED-001"],
          description: "Lot ID to revoke.",
        },
        reason: {
          type: "string",
          maxLength: 140,
          description: "Optional human reason for withdrawal.",
        },
        expectedVersion: {
          type: "integer",
          minimum: 1,
          description: "Current vaultVersion from website_get_coop_catalog.",
        },
      },
    },
    execute: (args) => coopVault.revokePlotConsent(args),
  });
}

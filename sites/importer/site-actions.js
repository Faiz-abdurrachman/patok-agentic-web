// Flagship site-actions.js for patok.faizzz.web.id (strict #445 17-keyword schemas + explicit slyData).

import { importerDesk } from "./importer-desk.js";

export function registerActions(actions) {
  actions.register({
    name: "get_importer_state",
    description: "Read available Indonesian coffee and cacao lots, current deskVersion, partner links (patok-coop and patok-forest), offer expiry timestamps, and revocation flags. Changes nothing.",
    effect: "read",
    slyData: { reads: [], writes: [] },
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => importerDesk.getState(),
  });

  actions.register({
    name: "evaluate_lot_tradeoffs",
    description: "Evaluate EUDR Art. 2(28) thresholds, live EU JRC GFC2020 V4 10m canopy baseline (non-binding 2020 check with 18% ESSD 2026 Indonesia commission error prior), offer expiration, and multi-attribute disclosure trade-offs for a lot.",
    effect: "read",
    slyData: {
      reads: ["buyer_max_fob_usd_kg"],
      writes: ["verified_card_urn"],
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["lotId"],
      properties: {
        lotId: {
          type: "string",
          enum: ["KPG-04", "NGL-11", "TMG-09", "LOT-REVOKED-001"],
          description: "Lot ID from website_get_importer_state.",
        },
      },
    },
    execute: async (args) => {
      const res = await importerDesk.evaluateLotTradeoffs({ lotId: args.lotId });
      if (res.portableCard?.urn) {
        return { ...res, sly_data: { verified_card_urn: res.portableCard.urn } };
      }
      return res;
    },
  });

  actions.register({
    name: "verify_portable_card",
    description: "Verify a portable non-DNS cooperative claim card JSON (urn:air:patok:...) against its canonical SHA-256 digest, expiration timestamp, and live custodian revocation status.",
    effect: "read",
    slyData: { reads: ["verified_card_urn"], writes: ["verified_card_urn"] },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["cardJson"],
      properties: {
        cardJson: {
          type: "string",
          minLength: 20,
          maxLength: 8000,
          description: "JSON string of the portable non-DNS claim card.",
        },
      },
    },
    execute: (args) => importerDesk.verifyPortableCardJson(args.cardJson, true),
  });

  actions.register({
    name: "record_dds_binding_intent",
    description: "Irreversible EU buyer pre-flight DDS disclosure intent for a screened lot. Call website_get_importer_state first in the same turn for expectedVersion. Opens native browser confirmation dialog.",
    effect: "irreversible",
    slyData: {
      reads: ["buyer_max_fob_usd_kg", "verified_card_urn"],
      writes: ["buyer_offer_digest"],
    },
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["lotId", "disclosureTier", "expectedVersion"],
      properties: {
        lotId: {
          type: "string",
          enum: ["KPG-04", "NGL-11", "TMG-09", "LOT-REVOKED-001"],
          description: "Lot ID to commit.",
        },
        disclosureTier: {
          type: "string",
          enum: ["FULL_ART9_POST_CONSENT", "COARSE_5KM_PREQUAL"],
          description: "Chosen multi-attribute disclosure and pricing tier.",
        },
        expectedVersion: {
          type: "integer",
          minimum: 1,
          description: "Current deskVersion from website_get_importer_state.",
        },
      },
    },
    execute: async (args) => {
      const receipt = await importerDesk.commitDdsPurchaseOffer(args);
      if (receipt.digestSha256) {
        return { ...receipt, sly_data: { buyer_offer_digest: receipt.digestSha256 } };
      }
      return receipt;
    },
  });
}

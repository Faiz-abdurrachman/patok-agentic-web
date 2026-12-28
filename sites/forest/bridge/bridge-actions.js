// Publicly callable Open Agentic Web Action Bridge for patok-forest.faizzz.web.id
// Any Open Agentic Web site may call these read-only coarse-cell reference actions (callerOrigins: ["*"]).

import { getReferenceState, checkCanopyBaseline } from "../forest-data.js";

const EVERY_SITE = ["*"];

export function registerActions(actions) {
  actions.register({
    name: "get_reference_state",
    description: "Read public EU JRC GFC2020 V4 reference status (ACTIVE/REVOKED), ESSD 2026 18% forest commission error metadata, and non-binding 2020 baseline limits.",
    effect: "read",
    availability: "bridge",
    callerOrigins: EVERY_SITE,
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => getReferenceState(),
  });

  actions.register({
    name: "check_canopy_baseline",
    description: "Return a compact (< 2 KB) BigTIFF byte-range pointer for a 5 km coarse grid cell (e.g. G0.05_2202_-153) + ESSD 2026 18% commission error prior. Never accepts raw farm coordinates.",
    effect: "read",
    availability: "bridge",
    callerOrigins: EVERY_SITE,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["cellId"],
      properties: {
        cellId: {
          type: "string",
          minLength: 5,
          maxLength: 40,
          description: "Coarse 5 km grid cell ID such as G0.05_2202_-153.",
        },
      },
    },
    execute: (args) => checkCanopyBaseline({ cellId: args.cellId }),
  });
}

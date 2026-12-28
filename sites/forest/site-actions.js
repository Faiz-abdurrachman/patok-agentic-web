import { getReferenceState, checkCanopyBaseline } from "./forest-data.js";

export function registerActions(actions) {
  actions.register({
    name: "get_reference_state",
    description: "Read the public EU JRC GFC2020 V4 reference node status (ACTIVE or REVOKED), supported 5 km coarse cells, ESSD 2026 18% commission error citation, and legal non-binding boundaries. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => getReferenceState(),
  });

  actions.register({
    name: "check_canopy_baseline",
    description: "Resolve a compact (< 2 KB) EU JRC GFC2020 V4 BigTIFF byte-range pointer for a 5 km coarse grid cell (for example G0.05_2202_-153) without receiving raw farm GPS. Changes nothing.",
    effect: "read",
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["cellId"],
      properties: {
        cellId: {
          type: "string",
          minLength: 5,
          maxLength: 40,
          description: "Coarse 5 km grid cell ID such as G0.05_2202_-153 (never raw GPS coordinates).",
        },
      },
    },
    execute: (args) => checkCanopyBaseline({ cellId: args.cellId }),
  });
}

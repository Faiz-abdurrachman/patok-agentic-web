// Read-only action bridge for patok.faizzz.web.id
import { importerDesk } from "../importer-desk.js";

const IS_LOOPBACK =
  typeof location !== "undefined" &&
  (location.hostname === "127.0.0.1" || location.hostname === "localhost");

const ALLOWED_CALLERS = IS_LOOPBACK
  ? [
      "https://patok-coop.faizzz.web.id",
      "https://patok-forest.faizzz.web.id",
      "http://127.0.0.1:4102",
      "http://127.0.0.1:4103",
    ]
  : [
      "https://patok-coop.faizzz.web.id",
      "https://patok-forest.faizzz.web.id",
    ];

export function registerActions(actions) {
  actions.register({
    name: "get_importer_state",
    description: "Read public EUDR buyer desk requirements and lot offer statuses (zero private buyer budget ceilings).",
    effect: "read",
    availability: "bridge",
    callerOrigins: ALLOWED_CALLERS,
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
    execute: () => importerDesk.getState(),
  });
}

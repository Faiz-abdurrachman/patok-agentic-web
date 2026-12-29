import { importerDesk } from "./importer-desk.js";
import { enforceConsentCard140 } from "./vendor/plot-predicate-js/oaw-guard.js";

export class AssistantMount {
  static GREETING =
    "I am the Patok EU Importer Desk assistant. Ask me to screen Menoreh shade-grown coffee lot KPG-04 against the non-binding 2020 EU JRC canopy baseline, inspect why TMG-09 is rejected as NO_AGREEMENT, or query the independent Co-op Vault across origins.";

  static DIALOGS = {
    record_dds_binding_intent: {
      title: "Record Binding EUDR Pre-Flight DDS Intent?",
      sentence: "This irreversible commitment locks your multi-attribute pricing and disclosure tier for this lot so the Indonesian cooperative can review Article 9 GPS release.",
      confirm: "Record Binding Intent",
      decline: "Cancel Intent",
    },
  };

  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      AssistantMount.defaultReview = booted.engine.onActionConfirm;
      booted.engine.onActionConfirm = AssistantMount.review;
      AssistantMount.defaultConsent = booted.engine.onConsent;
      booted.engine.onConsent = AssistantMount.consent;

      if (status) {
        status.textContent = booted.engine.mockLLM
          ? "Local preview active. Add any BYOK key below for live models."
          : "Connected directly to your browser BYOK provider.";
      }
      const first = document.querySelector("#ns-msgs .ns-msg.bot");
      if (first) first.textContent = AssistantMount.GREETING;
      return booted.engine;
    } catch (error) {
      if (status) status.textContent = "Assistant could not load. All screening, probing, and verification tools on this page still work directly.";
      console.error("Importer assistant startup failed", error);
      return null;
    }
  }

  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const item = items[0];
      const spec = AssistantMount.DIALOGS[item.action];
      if (item.arguments?.expectedVersion !== importerDesk.version) {
        throw new Error(`Desk version changed (expected ${item.arguments?.expectedVersion}, current ${importerDesk.version}).`);
      }
      return new Promise((resolve) => {
        const dialog = document.createElement("dialog");
        dialog.className = "assistant-review";
        const h = document.createElement("h2");
        h.textContent = spec.title;
        h.tabIndex = -1;
        const p = document.createElement("p");
        p.textContent = spec.sentence;
        const pre = document.createElement("pre");
        pre.className = "mono-box";
        pre.textContent = `${item.action} (${item.effect})\n${JSON.stringify(item.arguments, null, 2)}`;
        const okBtn = document.createElement("button");
        okBtn.className = "btn btn--primary";
        okBtn.textContent = spec.confirm;
        okBtn.addEventListener("click", () => dialog.close("confirm"));
        const noBtn = document.createElement("button");
        noBtn.className = "btn";
        noBtn.textContent = spec.decline;
        noBtn.addEventListener("click", () => dialog.close("decline"));
        dialog.addEventListener("close", () => {
          const accepted = dialog.returnValue === "confirm";
          dialog.remove();
          resolve(accepted);
        });
        dialog.append(h, p, pre, okBtn, noBtn);
        document.body.appendChild(dialog);
        dialog.showModal();
      });
    }
    return AssistantMount.defaultReview(items);
  }

  /**
   * Non-forked runtime Consent Card extension: enforces 140-char check & appends a clean
   * sibling <aside> displaying Expires & Privacy boundary without touching runtime/ui.js!
   */
  static async consent(info) {
    const rawRequest = info?.requestText || info?.request || "";
    const check = enforceConsentCard140(rawRequest);
    if (!check.ok) {
      const msgs = document.getElementById("ns-msgs");
      if (msgs) {
        const notice = document.createElement("div");
        notice.className = "ns-msg bot";
        notice.textContent = `Blocked partner handoff by Consent Guard: ${check.issues.join(" ")}`;
        msgs.appendChild(notice);
      }
      return "decline";
    }
    const promise = AssistantMount.defaultConsent(info);
    const cards = document.querySelectorAll("#ns-msgs .ns-consent");
    const card = cards[cards.length - 1];
    if (card && !card.querySelector(".patok-consent-aside")) {
      const aside = document.createElement("aside");
      aside.className = "patok-consent-aside";
      aside.textContent =
        `Consent Guard: ${check.length}/140 chars · Zero raw GPS in request · Offer TTL enforced deterministically.`;
      card.appendChild(aside);
    }
    return promise;
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}

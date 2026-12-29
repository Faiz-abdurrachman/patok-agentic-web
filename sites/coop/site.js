import { coopVault } from "./coop-vault.js";
import { enforceConsentCard140 } from "./vendor/plot-predicate-js/oaw-guard.js";

export class AssistantMount {
  static GREETING =
    "I am the Patok Co-op Private Steward. Raw 6-decimal farm polygons stay sealed in local sly_data; ask me to screen KPG-04, inspect why TMG-09 is rejected as NO_AGREEMENT, or prepare an irreversible Article 9 DDS release.";

  static DIALOGS = {
    approve_dds_release: {
      title: "Confirm Cooperative Disclosure Decision?",
      sentence: "This irreversible decision either releases exact EUDR Art. 9 farm coordinates to the named EU buyer, counter-redacts to a 5 km cell, or rejects as NO_AGREEMENT.",
      confirm: "Confirm Disclosure Decision",
      decline: "Keep Raw GPS Sealed",
    },
    suspend_lot_disclosure: {
      title: "Suspend Custodian Disclosure for This Lot?",
      sentence: "Suspending disclosure signs a revocation token and blocks further buyer screening for this lot.",
      confirm: "Suspend Disclosure Now",
      decline: "Keep Active",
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
      if (status) status.textContent = "Assistant could not load. Vault controls above still work directly.";
      console.error("Co-op assistant startup failed", error);
      return null;
    }
  }

  static async review(items) {
    const pageOrigin = new URL(document.URL).origin;
    const own = items.length === 1 && items[0].origin === pageOrigin;
    if (own && Object.hasOwn(AssistantMount.DIALOGS, items[0].action)) {
      const item = items[0];
      const spec = AssistantMount.DIALOGS[item.action];
      if (item.arguments?.expectedVersion !== coopVault.version) {
        throw new Error(`Vault version changed (expected ${item.arguments?.expectedVersion}, current ${coopVault.version}).`);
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
        `Consent Guard: ${check.length}/140 chars · Zero raw GPS in request · Verified before handoff.`;
      card.appendChild(aside);
    }
    return promise;
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}

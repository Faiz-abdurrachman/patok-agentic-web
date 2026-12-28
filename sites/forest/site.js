export class AssistantMount {
  static GREETING =
    "I serve public EU JRC GFC2020 V4 BigTIFF byte-range pointers for 5 km coarse cells (never raw farm GPS) plus ESSD 2026 18% agroforestry commission-error citations. Ask about cell G0.05_2202_-153 or dataset revocation status.";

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
      const needsKey = !booted.engine.mockLLM && !booted.engine.publisherFundedLLM && (!booted.engine.byokKey || booted.engine.byokKey === "demo");
      if (status) {
        status.textContent = booted.engine.mockLLM
          ? "Preview Mode (Deterministic Script — No Key Needed). Add any BYOK key below to run a real LLM directly from your browser."
          : (needsKey ? "Add your AI provider key in settings below." : "Assistant connected to this reference node.");
      }
      const first = document.querySelector("#ns-msgs .ns-msg.bot");
      if (first) first.textContent = AssistantMount.GREETING;
      return booted.engine;
    } catch (error) {
      if (status) status.textContent = "Assistant could not load. Reference tools above still work directly.";
      console.error("Forest assistant startup failed", error);
      return null;
    }
  }
}

if (typeof window !== "undefined") {
  await AssistantMount.start();
}

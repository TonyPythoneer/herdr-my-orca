type HarnessClass = ReturnType<
  typeof import("@/app/overlays/agent-launch-options/agent-config-view").createAgentConfigClass
>;

let cached: Promise<HarnessClass> | undefined;

export function loadHarnessClass(): Promise<HarnessClass> {
  cached ??= (async () => {
    try {
      const { createAgentConfigClass } =
        await import("@/app/overlays/agent-launch-options/agent-config-view");
      return createAgentConfigClass();
    } catch (error) {
      cached = undefined;
      throw error;
    }
  })();
  return cached;
}

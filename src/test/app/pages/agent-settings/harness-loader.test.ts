import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import { loadHarnessClass } from "@/app/pages/agent-settings/harness-loader";

const state = vi.hoisted(() => ({ failCreate: false, creates: 0 }));

vi.mock("@/app/overlays/agent-launch-options/agent-config-view", () => ({
  createAgentConfigClass: () => {
    state.creates += 1;
    if (state.failCreate) throw new Error("chunk broke");
    return class {};
  },
}));

test("loadHarnessClass retries after a failed load and caches the class", async () => {
  state.failCreate = true;
  await assert.rejects(loadHarnessClass(), /chunk broke/);
  state.failCreate = false;
  const first = await loadHarnessClass();
  assert.equal(await loadHarnessClass(), first);
  assert.equal(state.creates, 2);
});

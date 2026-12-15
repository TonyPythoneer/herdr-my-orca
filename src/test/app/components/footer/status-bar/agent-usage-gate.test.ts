import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { isAgentEnabled, providerEnabled, setAgentSwitches } from "@/app/stores/agent/switches";

test.each([
  ["claude", ["claude"], true],
  ["codex", ["codex"], true],
  ["antigravity", ["antigravity"], true],
  ["anthropic", ["omp"], true],
  ["openai", ["codex"], false],
  ["cursor", ["cursor", "omp"], true],
])("provider %s follows its enabled agent keys", (provider, enabled, visible) => {
  assert.equal(providerEnabled(provider, new Set(enabled)), visible);
});

test("providers without detected installations remain visible until detection resolves", () => {
  assert.equal(providerEnabled("claude", null), true);
});

test("switches disable an agent and report only real changes", () => {
  assert.equal(setAgentSwitches(new Set(["codex"])), true);
  assert.equal(isAgentEnabled("codex"), false);
  assert.equal(setAgentSwitches(new Set(["codex"])), false);
  assert.equal(setAgentSwitches(new Set()), true);
  assert.equal(isAgentEnabled("codex"), true);
});

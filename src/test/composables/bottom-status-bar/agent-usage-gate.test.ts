import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  isAgentEnabled,
  providerEnabled,
  setAgentSwitches,
  subscribeAgentSwitches,
} from "../../../../src/composables/bottom-status-bar/agent-switches.js";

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

test("switch listeners receive disabled agents and can unsubscribe", () => {
  const states: string[][] = [];
  const unsubscribe = subscribeAgentSwitches((enabled) => states.push([...enabled]));
  setAgentSwitches(new Set(["codex"]));
  unsubscribe();
  setAgentSwitches(new Set());
  assert.equal(isAgentEnabled("codex"), true);
  assert.equal(states.length, 2);
  assert.ok(!states[1].includes("codex"));
});

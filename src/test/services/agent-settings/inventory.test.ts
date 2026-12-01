import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  applyFreshInstalled,
  splitInventory,
} from "../../../../src/services/agent-settings/inventory.ts";

const AGENTS = [
  { key: "claude", installed: true },
  { key: "codex", installed: false },
  { key: "opencode", installed: true },
];

test("a disabled agent is never misclassified as missing", () => {
  const { installed, available } = splitInventory(AGENTS, new Set(["claude", "codex"]));
  assert.deepEqual(
    installed.map((agent) => [agent.key, agent.enabled]),
    [
      ["claude", false],
      ["opencode", true],
    ],
  );
  assert.deepEqual(
    available.map((agent) => [agent.key, agent.enabled]),
    [["codex", false]],
  );
});

test("an uninstalled agent's switch is unavailable even when it was never disabled", () => {
  const { installed, available } = splitInventory(AGENTS, new Set());
  assert.deepEqual(
    installed.map((agent) => [agent.key, agent.enabled]),
    [
      ["claude", true],
      ["opencode", true],
    ],
  );
  assert.deepEqual(
    available.map((agent) => [agent.key, agent.enabled]),
    [["codex", false]],
  );
});

test("fresh checks change only the installed flag", () => {
  const fresh = new Map([
    ["claude", false],
    ["codex", true],
  ]);
  const next = applyFreshInstalled(AGENTS, fresh);
  assert.deepEqual(next, [
    { key: "claude", installed: false },
    { key: "codex", installed: true },
    { key: "opencode", installed: true },
  ]);
});

import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  applyFreshInstalled,
  publishedUnofficialInstalled,
  splitInventory,
} from "@/app/stores/agent/inventory";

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

test.for([
  [
    "published installed true for the key",
    { unofficial: [{ key: "freebuff", installed: true }] },
    "freebuff",
    true,
  ],
  [
    "published installed false for the key",
    { unofficial: [{ key: "freebuff", installed: false }] },
    "freebuff",
    false,
  ],
  ["different key", { unofficial: [{ key: "other", installed: true }] }, "freebuff", undefined],
  [
    "non-boolean installed",
    { unofficial: [{ key: "freebuff", installed: "yes" }] },
    "freebuff",
    undefined,
  ],
  ["missing installed", { unofficial: [{ key: "freebuff" }] }, "freebuff", undefined],
  ["unofficial is not an array", { unofficial: { key: "freebuff" } }, "freebuff", undefined],
  ["null inventory", null, "freebuff", undefined],
  ["non-object inventory", "saved", "freebuff", undefined],
] as const)("publishedUnofficialInstalled: %s", ([, inventory, key, expected]) => {
  assert.equal(publishedUnofficialInstalled(inventory, key), expected);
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

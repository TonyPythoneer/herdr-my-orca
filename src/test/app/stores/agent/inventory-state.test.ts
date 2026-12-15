import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { parseAgentBarCache, parseAgentInventory } from "@/app/stores/agent/inventory-state";

test.for([
  ["null inventory", null, null],
  ["non-object inventory", "saved", undefined],
  ["array inventory", [], undefined],
] as const)("parseAgentInventory: %s", ([, raw, expected]) => {
  assert.equal(parseAgentInventory(raw), expected);
});

test("parseAgentInventory keeps only string disabled keys and published rows", () => {
  const parsed = parseAgentInventory({
    at: "1000",
    agents: [{ key: "codex", installed: true }, { name: "Codex" }, null, "text"],
    disabled: ["claude", 1, null],
    herdrEnv: "yes",
    freebuff: 1,
    unofficial: [
      { key: "freebuff", installed: true, name: "FreeBuff CLI" },
      { key: "other", installed: "yes" },
      { installed: true },
    ],
  });
  assert.deepEqual(parsed, {
    at: 1000,
    agents: [{ key: "codex", installed: true }],
    disabled: ["claude"],
    herdrEnv: undefined,
    freebuff: undefined,
    unofficial: [
      { key: "freebuff", installed: true, name: "FreeBuff CLI" },
      { key: "other", installed: undefined },
    ],
  });
});

test("parseAgentInventory leaves absent fields unknown instead of empty", () => {
  const parsed = parseAgentInventory({ disabled: ["codex"] });
  assert.equal(parsed?.agents, undefined);
  assert.equal(parsed?.at, undefined);
  assert.deepEqual(parsed?.disabled, ["codex"]);
});

test.for([
  [
    "valid bar",
    { at: 100, agents: [{ key: "codex" }], disabled: ["claude"], herdrEnv: true, freebuff: true },
    { at: 100, agents: [{ key: "codex" }], disabled: ["claude"], herdrEnv: true, freebuff: true },
  ],
  ["invalid agent row", { at: 100, agents: [null], disabled: [], herdrEnv: true }, null],
  [
    "invalid disabled list",
    { at: 100, agents: [{ key: "codex" }], disabled: [1], herdrEnv: true },
    null,
  ],
  [
    "invalid freebuff state",
    { at: 100, agents: [{ key: "codex" }], disabled: [], herdrEnv: true, freebuff: 1 },
    null,
  ],
] as const)("parseAgentBarCache: %s", ([, raw, expected]) => {
  assert.deepEqual(parseAgentBarCache(raw), expected);
});

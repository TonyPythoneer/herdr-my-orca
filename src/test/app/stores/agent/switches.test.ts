import assert from "node:assert/strict";
import { afterEach, test, vi } from "vite-plus/test";
import {
  enabledAgents,
  isAgentEnabled,
  providerEnabled,
  readAgentSwitchState,
  setAgentSwitches,
  sharedEnabledAgents,
} from "@/app/stores/agent/switches";

const host = vi.hoisted(() => ({
  inventory: null as unknown,
  known: null as unknown,
  knownFails: false,
}));

vi.mock("herdr", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    knownAgents: async () => {
      if (host.knownFails) throw new Error("offline");
      return host.known;
    },
    readTextFile: async () => null,
    shared: (key: string) => (key === "agent-manager.inventory" ? host.inventory : undefined),
  };
});

afterEach(() => {
  host.inventory = null;
  host.known = null;
  host.knownFails = false;
  setAgentSwitches(new Set());
});

test("setAgentSwitches reports only real changes", () => {
  assert.equal(setAgentSwitches(new Set()), false);
  assert.equal(setAgentSwitches(new Set(["codex"])), true);
  assert.equal(setAgentSwitches(new Set(["codex"])), false);
  assert.equal(setAgentSwitches(new Set(["codex", "claude"])), true);
  assert.equal(isAgentEnabled("claude"), false);
  assert.equal(isAgentEnabled("pi"), true);
});

test("isAgentEnabled derives from the published inventory disabled list", () => {
  host.inventory = { disabled: ["codex", 1] };
  assert.equal(isAgentEnabled("codex"), false);
  assert.equal(isAgentEnabled("claude"), true);
});

test("enabledAgents intersects installed agents with the disabled set", () => {
  assert.ok(enabledAgents({ disabled: new Set(), installed: null }).size > 0);
  assert.deepEqual(
    [
      ...enabledAgents({
        disabled: new Set(["claude"]),
        installed: new Set(["claude", "codex"]),
      }),
    ],
    ["codex"],
  );
});

test("a provider stays on while any of its agents is enabled", () => {
  assert.equal(providerEnabled("claude", null), true);
  assert.equal(providerEnabled("claude", new Set(["claude"])), true);
  assert.equal(providerEnabled("claude", new Set(["codex"])), false);
  assert.equal(providerEnabled("unknown-provider", new Set()), false);
});

test("the shared inventory provides disabled and installed agents", async () => {
  host.inventory = {
    disabled: ["codex"],
    agents: [{ key: "claude", installed: true }, { key: "pi", installed: false }, null, "text"],
  };
  const state = await readAgentSwitchState();
  assert.deepEqual([...state.disabled], ["codex"]);
  assert.deepEqual([...state.installed!], ["claude"]);
  assert.deepEqual([...sharedEnabledAgents()!], ["claude", "deepai-code"]);
  host.inventory = { disabled: ["deepai-code"], agents: [{ key: "claude", installed: true }] };
  assert.deepEqual([...sharedEnabledAgents()!], ["claude"]);
});

test("an inventory without installed rows falls back to the host agent list", async () => {
  host.inventory = { disabled: ["claude"] };
  host.known = [
    { run: ["claude"], installed: false },
    { run: ["codex"], installed: true },
    { run: ["unknown-binary"], installed: true },
  ];
  const state = await readAgentSwitchState();
  assert.deepEqual([...state.disabled], ["claude"]);
  assert.deepEqual([...state.installed!], ["codex"]);
});

test("a host that cannot list agents leaves the installed set unknown", async () => {
  host.inventory = {};
  host.knownFails = true;
  assert.equal((await readAgentSwitchState()).installed, null);
  host.knownFails = false;
  host.known = "not-an-array";
  assert.equal((await readAgentSwitchState()).installed, null);
  assert.equal(sharedEnabledAgents(), null);
});

import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";

const host = vi.hoisted(() => ({
  value: null as unknown,
  writeKeys: [] as string[],
  writes: [] as unknown[],
}));

vi.mock("../../stubs/herdr.ts", () => ({
  shared: (_key: string) => host.value,
  setShared: (key: string, value: unknown) => {
    host.writeKeys.push(key);
    host.value = value;
    host.writes.push(value);
  },
}));

import {
  AGENT_BAR_CACHE_KEY,
  cachedAgentBar,
  rememberAgentBar,
  type AgentBarCache,
} from "../../../stores/agent/agent-bar-cache.js";

const LOCAL: AgentBarCache = {
  agents: [{ key: "codex", name: "Codex" }],
  disabled: ["claude"],
  herdrEnv: true,
  freebuff: true,
  at: 100,
};

beforeEach(() => {
  host.value = null;
  host.writeKeys = [];
  host.writes = [];
});

test.each([
  ["missing fields", { agents: [] }],
  ["invalid agent", { ...LOCAL, agents: [null] }],
  ["invalid disabled list", { ...LOCAL, disabled: [1] }],
  ["invalid environment flag", { ...LOCAL, herdrEnv: "true" }],
  ["invalid FreeBuff state", { ...LOCAL, freebuff: 1 }],
] as const)("rejects %s from shared storage", (_name, cache) => {
  host.value = { "": cache };
  assert.equal(cachedAgentBar(null), null);
});

test("remembering local inventory preserves other machines and cached FreeBuff state", () => {
  const remote: AgentBarCache = { ...LOCAL, agents: [{ key: "remote" }] };
  host.value = { "": LOCAL, remote: remote };

  rememberAgentBar(null, {
    agents: [{ key: "codex", name: "Codex" }],
    disabled: ["claude"],
    herdrEnv: true,
    freebuff: undefined,
  });

  assert.deepEqual(cachedAgentBar(null), LOCAL);
  assert.deepEqual(cachedAgentBar("remote"), remote);
  assert.equal(host.writes.length, 0);
});

test("invalid local cache is replaced without changing the shared key", () => {
  host.value = { "": { agents: [] }, remote: { stale: true } };

  rememberAgentBar(null, {
    agents: [{ key: "codex" }],
    disabled: [],
    herdrEnv: false,
    freebuff: false,
  });

  assert.ok(cachedAgentBar(null));
  assert.equal(cachedAgentBar("remote"), null);
  assert.equal(host.writes.length, 1);
  assert.deepEqual(host.writeKeys, [AGENT_BAR_CACHE_KEY]);
});

import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { fetchAgentCatalog } from "../../../src/services/new-tab-menu/catalog.js";

const host = vi.hoisted(() => ({
  agents: [] as { key: string; run?: string[] }[],
  files: new Map<string, string>(),
  machine: null as string | null,
}));

vi.mock("herdr", () => ({
  appHome: () => "/home",
  knownAgents: async ({ on }: { on: string | null }) => {
    assert.equal(on, host.machine);
    return host.agents;
  },
  readTextFile: async (path: string) => host.files.get(path) ?? null,
}));

beforeEach(() => {
  host.agents = [{ key: "codex", run: ["codex"] }];
  host.files = new Map();
  host.machine = null;
});

test("fetchAgentCatalog applies local program runs", async () => {
  host.files.set(
    "/home/programs.json",
    JSON.stringify({ programs: { codex: { run: ["custom"] } } }),
  );
  assert.deepEqual(await fetchAgentCatalog(null), [{ key: "codex", run: ["custom"] }]);
});

test("fetchAgentCatalog leaves remote runs untouched", async () => {
  host.machine = "remote-1";
  host.files.set(
    "/home/programs.json",
    JSON.stringify({ programs: { codex: { run: ["custom"] } } }),
  );
  assert.deepEqual(await fetchAgentCatalog("remote-1"), [{ key: "codex", run: ["codex"] }]);
});

import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  agentCatalogSnapshot,
  currentInventory,
  fetchAgentCatalog,
  mergeInventory,
  refreshAgentCatalog,
} from "../../../stores/agent/catalog.js";
import { detectFreebuff, freebuffCheckArgs } from "../../../apis/agents/freebuff.js";
import {
  NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS,
  NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS,
} from "../../../config/system-settings/new-tab-menu-policy.js";

const host = vi.hoisted(() => ({
  agents: [] as { key: string; run?: string[] }[],
  files: new Map<string, string>(),
  machine: null as string | null,
  error: null as Error | null,
  calls: 0,
}));

vi.mock("../../stubs/herdr.ts", () => ({
  appHome: () => "/home",
  knownAgents: async ({ on }: { on: string | null }) => {
    assert.equal(on, host.machine);
    host.calls += 1;
    if (host.error) throw host.error;
    return host.agents;
  },
  readTextFile: async (path: string) => host.files.get(path) ?? null,
}));

beforeEach(() => {
  host.agents = [{ key: "codex", run: ["codex"] }];
  host.files = new Map();
  host.machine = null;
  host.error = null;
  host.calls = 0;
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

test("catalog refresh shares concurrent reads and caches the latest result per machine", async () => {
  host.machine = "catalog-test";
  const first = refreshAgentCatalog("catalog-test");
  const second = refreshAgentCatalog("catalog-test");
  assert.deepEqual(await Promise.all([first, second]), [
    { agents: host.agents, failed: false },
    { agents: host.agents, failed: false },
  ]);
  assert.equal(host.calls, 1);
  assert.deepEqual(agentCatalogSnapshot("catalog-test"), { agents: host.agents, failed: false });
});

test("failed refresh reports the last successful catalog without replacing it", async () => {
  host.machine = "catalog-failure-test";
  await refreshAgentCatalog("catalog-failure-test");
  host.error = new Error("unreachable");
  const result = await refreshAgentCatalog("catalog-failure-test");
  assert.deepEqual(result, { agents: host.agents, failed: true });
  assert.deepEqual(agentCatalogSnapshot("catalog-failure-test"), result);
});

test("inventory merging preserves catalog order and identity while refreshing installation data", () => {
  const known = [
    { key: "claude", name: "Claude", installed: true, run: ["claude"] },
    { key: "codex", name: "Codex", installed: true, run: ["codex"] },
  ];
  const inventory = [
    { key: "codex", installed: false, run: ["/custom/codex"] },
    { key: "gemini", installed: true, run: ["gemini"] },
  ];
  assert.deepEqual(mergeInventory(known, inventory), [
    { key: "claude", name: "Claude", installed: true, run: ["claude"] },
    { key: "codex", name: "Codex", installed: false, run: ["/custom/codex"] },
  ]);
  assert.equal(mergeInventory(null, inventory), inventory);
});

test("inventory expires after Herdr refreshes and invalid FreeBuff checks stay unavailable", async () => {
  const inventory = { at: 1000, agents: host.agents };
  assert.equal(
    currentInventory(inventory, 1000 + NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS - 1),
    inventory,
  );
  assert.equal(currentInventory(inventory, 1000 + NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS), null);
  assert.equal(
    currentInventory({ agents: host.agents }, 1000 + NEW_TAB_MENU__INVENTORY_CACHE_TTL_MS),
    null,
  );
  const calls: unknown[][] = [];
  const found = await detectFreebuff(async (...args) => {
    calls.push(args);
    return { code: 0 };
  }, "remote");
  assert.equal(found, true);
  assert.deepEqual(calls, [
    [
      "zsh",
      freebuffCheckArgs(),
      { timeout: NEW_TAB_MENU__AGENT_DISCOVERY_TIMEOUT_MS, on: "remote" },
    ],
  ]);
  assert.equal(await detectFreebuff(async () => ({ code: 1 })), false);
  assert.equal(await detectFreebuff(async () => Promise.reject(new Error("no zsh"))), false);
});

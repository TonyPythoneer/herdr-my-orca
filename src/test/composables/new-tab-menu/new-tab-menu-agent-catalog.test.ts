import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import { createNewTabMenuAgentCatalog } from "../../../../src/composables/new-tab-menu/new-tab-menu-agent-catalog.js";

const host = vi.hoisted(() => ({
  requests: [] as Array<(result: { agents: { key: string }[]; failed: boolean }) => void>,
}));

vi.mock("../../../../src/services/agent-discovery/catalog.js", () => ({
  agentCatalogSnapshot: () => ({ agents: null, failed: false }),
  currentInventory: (value: unknown) => value,
  mergeInventory: (known: unknown[]) => known,
  refreshAgentCatalog: () =>
    new Promise<{ agents: { key: string }[]; failed: boolean }>((resolve) =>
      host.requests.push(resolve),
    ),
}));

beforeEach(() => {
  host.requests.length = 0;
});

test("a newer catalog refresh supersedes an older result", async () => {
  const catalog = createNewTabMenuAgentCatalog();
  catalog.restore(null, null);
  const older = catalog.refresh(null, null, () => true);
  const newer = catalog.refresh(null, null, () => true);
  host.requests[1]({ agents: [{ key: "new" }], failed: false });
  assert.equal(await newer, true);
  host.requests[0]({ agents: [{ key: "old" }], failed: false });
  assert.equal(await older, false);
  assert.deepEqual(catalog.state.agents, [{ key: "new" }]);
  assert.equal(catalog.state.loading, false);
});

test("a catalog result for a no-longer-active machine is ignored", async () => {
  const catalog = createNewTabMenuAgentCatalog();
  const refresh = catalog.refresh("old-machine", null, () => false);
  host.requests[0]({ agents: [{ key: "old" }], failed: false });
  assert.equal(await refresh, false);
  assert.equal(catalog.state.agents, null);
  assert.equal(catalog.state.loading, false);
});

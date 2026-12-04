import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import {
  readAgentInventoryCache,
  writeAgentInventoryCache,
} from "../../../../src/services/agent-settings/inventory-cache.js";

const CACHE_KEY = "agent-manager.inventory.v1";
const values = new Map<string, string>();

beforeEach(() => {
  values.clear();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  });
});

afterEach(() => vi.unstubAllGlobals());

test("inventory cache reads and writes the existing storage contract", () => {
  const agents = [{ key: "codex", run: ["codex"] }];
  values.set(CACHE_KEY, JSON.stringify(agents));

  assert.deepEqual(readAgentInventoryCache(), agents);
  writeAgentInventoryCache([]);
  assert.equal(values.get(CACHE_KEY), "[]");
});

test("malformed or unavailable storage returns a cache miss", () => {
  values.set(CACHE_KEY, "{");
  assert.equal(readAgentInventoryCache(), null);

  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw new Error("unavailable");
    },
  });
  assert.equal(readAgentInventoryCache(), null);
});

test("unavailable storage does not block cache writes", () => {
  vi.stubGlobal("localStorage", {
    setItem: () => {
      throw new Error("unavailable");
    },
  });
  assert.doesNotThrow(() => writeAgentInventoryCache([]));
});

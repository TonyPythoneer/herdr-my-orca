import assert from "node:assert/strict";
import { beforeEach, test, vi } from "vite-plus/test";
import {
  cachedModels,
  probeModels,
  rememberModels,
} from "../../../src/services/new-tab-menu/model-cache.js";

const storage = vi.hoisted(() => new Map<string, string>());

beforeEach(() => {
  storage.clear();
  vi.useFakeTimers();
  vi.setSystemTime(1_000);
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (key: string) => storage.get(key) ?? null,
      setItem: (key: string, value: string) => storage.set(key, value),
    },
  });
});

test("cachedModels returns a remembered model until its TTL expires", () => {
  const models = [{ id: "m", label: "Model" }];
  rememberModels("codex", models);
  assert.deepEqual(cachedModels("codex"), models);
  vi.advanceTimersByTime(10 * 60_000);
  assert.equal(cachedModels("codex"), null);
  vi.useRealTimers();
});

test("cachedModels treats malformed storage as a cache miss", () => {
  storage.set("new-menu.models.v1", "{");
  assert.equal(cachedModels("codex"), null);
  vi.useRealTimers();
});

test("concurrent probes for one agent share a single call and remember the result", async () => {
  const models = [{ id: "m", label: "M" }];
  let calls = 0;
  const probe = async () => {
    calls += 1;
    return models;
  };
  const [first, second] = await Promise.all([probeModels("pi", probe), probeModels("pi", probe)]);
  assert.deepEqual([first, second], [models, models]);
  assert.equal(calls, 1);
  assert.deepEqual(cachedModels("pi"), models);
  await probeModels("pi", probe);
  assert.equal(calls, 2);
});

test("a failed probe is not remembered and does not block the next probe", async () => {
  await assert.rejects(
    probeModels("pi", async () => {
      throw new Error("down");
    }),
  );
  assert.equal(cachedModels("pi"), null);
  assert.deepEqual(await probeModels("pi", async () => []), []);
});

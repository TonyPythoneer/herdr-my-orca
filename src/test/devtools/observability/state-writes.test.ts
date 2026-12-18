import { afterEach, beforeEach, expect, test, vi } from "vite-plus/test";

type StateWritesModule = typeof import("@/devtools/observability/state-writes");
type RecorderModule = typeof import("@/devtools/observability/recorder");

let writes: StateWritesModule;
let recorder: RecorderModule;
let values: Map<string, unknown>;

function hostWrite(key: string, value: unknown): null {
  values.set(key, value);
  return null;
}

beforeEach(async () => {
  vi.resetModules();
  values = new Map();
  vi.stubGlobal("__herdrShared", (key: string) => values.get(key));
  recorder = await import("@/devtools/observability/recorder");
  writes = await import("@/devtools/observability/state-writes");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

test("records the key, the value before, the value after and the source", () => {
  values.set("demo.count", 1);
  expect(writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.count", 2)).toBeNull();
  expect(values.get("demo.count")).toBe(2);
  expect(writes.getStateWrites()).toMatchObject([
    {
      sequence: 1,
      timestampMs: expect.any(Number),
      key: "demo.count",
      sourceId: "src/app/demo.ts",
      changes: "value: 1 → 2",
    },
  ]);
});

test.each([
  {
    name: "a view owner",
    roleId: "role--sidebar",
    cause: "src/app/a.herdr#onClick · role--sidebar",
  },
  { name: "no view owner", roleId: undefined, cause: "src/app/a.herdr#onClick" },
])("credits the user action that is running, with $name", ({ roleId, cause }) => {
  const owner = {};
  if (roleId) recorder.registerViewOwner(owner, roleId, 1);
  recorder.observeUserAction("src/app/a.herdr#onClick", owner, () =>
    writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.flag", true),
  );
  expect(writes.getStateWrites().at(-1)?.cause).toBe(cause);
});

test("a write outside any user action has no cause", () => {
  writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.flag", false);
  expect(writes.getStateWrites().at(-1)).not.toHaveProperty("cause");
});

test("a failing host write records nothing and rethrows", () => {
  const failing = (): null => {
    throw new Error("host refused");
  };
  expect(() => writes.observeSharedWrite("src/app/demo.ts", failing, "demo.x", 1)).toThrow(
    "host refused",
  );
  expect(writes.getStateWrites()).toEqual([]);
});

test("a failing host read still lets the write through", () => {
  vi.stubGlobal("__herdrShared", () => {
    throw new Error("read failed");
  });
  writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.y", 3);
  expect(values.get("demo.y")).toBe(3);
  expect(writes.getStateWrites().at(-1)).toMatchObject({ changes: "value: undefined → 3" });
});

test("keeps only the newest writes up to the capacity", () => {
  for (let index = 0; index < writes.STATE_WRITE_CAPACITY + 5; index++)
    writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.n", index);
  const kept = writes.getStateWrites();
  expect(kept).toHaveLength(writes.STATE_WRITE_CAPACITY);
  expect(kept[0]?.changes).toBe("value: 4 → 5");
  expect(kept.at(-1)?.changes).toBe(
    `value: ${writes.STATE_WRITE_CAPACITY + 3} → ${writes.STATE_WRITE_CAPACITY + 4}`,
  );
});

test.each([
  { name: "a primitive", before: "pi", after: "all", expected: 'value: "pi" → "all"' },
  {
    name: "one nested field",
    before: [{ provider: "claude", status: "ok", buckets: [1, 2] }],
    after: [{ provider: "claude", status: "unavailable", buckets: [1, 2] }],
    expected: '[0].status: "ok" → "unavailable"',
  },
  {
    name: "an added and a removed key",
    before: { open: true, old: 1 },
    after: { open: true, fresh: 2 },
    expected: "old: 1 → undefined\nfresh: undefined → 2",
  },
  {
    name: "an added object",
    before: { buckets: [] },
    after: { buckets: [{ id: "session", used: 48 }] },
    expected: 'buckets[0].id: undefined → "session"\nbuckets[0].used: undefined → 48',
  },
  {
    name: "a type change",
    before: { ids: [1] },
    after: { ids: { first: 1 } },
    expected: 'ids: [1] → {"first":1}',
  },
])("describes $name as changed paths", ({ before, after, expected }) => {
  expect(writes.describeChanges(before, after)).toBe(expected);
});

test("lists at most the change limit, then says there are more", () => {
  const before = Object.fromEntries(Array.from({ length: 30 }, (_, index) => [`k${index}`, 0]));
  const after = Object.fromEntries(Array.from({ length: 30 }, (_, index) => [`k${index}`, 1]));
  const lines = writes.describeChanges(before, after).split("\n");
  expect(lines).toHaveLength(writes.STATE_WRITE_CHANGE_LIMIT + 1);
  expect(lines.at(-1)).toBe("… more changes");
});

test("clips a long side and survives a cyclic value", () => {
  const long = writes.describeChanges("a", "x".repeat(1000));
  expect(long.length).toBeLessThan(250);
  expect(long.endsWith("…")).toBe(true);
  const cyclic: Record<string, unknown> = { name: "loop" };
  cyclic.self = cyclic;
  expect(writes.describeChanges({ name: "start" }, cyclic)).toContain('name: "start" → "loop"');
});

test.each([
  { name: "the same number", before: 4, after: 4 },
  {
    name: "an equal object",
    before: { open: true, ids: [1, 2] },
    after: { open: true, ids: [1, 2] },
  },
])("a write of $name records nothing", ({ before, after }) => {
  values.set("demo.same", before);
  writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.same", after);
  expect(values.get("demo.same")).toEqual(after);
  expect(writes.getStateWrites()).toEqual([]);
});

test("a change deeper than the preview is still recorded", () => {
  values.set("demo.deep", { a: { b: { c: 1 } } });
  writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.deep", { a: { b: { c: 2 } } });
  expect(writes.getStateWrites()).toMatchObject([{ changes: "a.b.c: 1 → 2" }]);
});

test("each user action keeps its own trace id", () => {
  const owner = {};
  for (const value of [1, 2])
    recorder.observeUserAction("src/app/a.herdr#onClick", owner, () =>
      writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.t", value),
    );
  const [first, second] = writes.getStateWrites();
  expect(first?.traceId).toBeDefined();
  expect(second?.traceId).toBeDefined();
  expect(first?.traceId).not.toBe(second?.traceId);
});

test("notifies subscribers until they unsubscribe", () => {
  const listener = vi.fn();
  const stop = writes.subscribeStateWrites(listener);
  writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.z", 1);
  stop();
  writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.z", 2);
  expect(listener).toHaveBeenCalledTimes(1);
});

test.each([
  {
    name: "a QuickJS stack through defineState",
    stack: [
      "Error",
      "    at observeSharedWrite (main.js:5130:3)",
      "    at setShared$11 (main.js:5208:2)",
      "    at update (main.js:5240:7)",
      "    at toggleSidebar$2 (main.js:9100:5)",
      "    at <anonymous> (main.js:9200:9)",
      "    at onClick (main.js:9300:3)",
      "    at dispatch (main.js:9400:3)",
      "    at render (main.js:9500:3)",
    ].join("\n"),
    expected: "toggleSidebar ← onClick ← dispatch",
  },
  {
    name: "a V8 stack with receivers and file-only frames",
    stack: [
      "Error",
      "    at Module.observeSharedWrite (/repo/state-writes.ts:90:3)",
      "    at Object.update (/repo/shared-state.ts:44:7)",
      "    at /repo/anonymous.ts:29:17",
      "    at TaskStore.saveTasks (/repo/tasks.ts:12:3)",
    ].join("\n"),
    expected: "saveTasks",
  },
  {
    name: "a JSC stack with a direct write",
    stack: [
      "observeSharedWrite@main.js:1:1",
      "setShared@main.js:2:2",
      "saveTasks@main.js:3:3",
    ].join("\n"),
    expected: "saveTasks",
  },
  {
    name: "an async frame",
    stack: ["    at observeSharedWrite (m.js:1)", "    at async refreshPorts (m.js:2)"].join("\n"),
    expected: "refreshPorts",
  },
  {
    name: "only plumbing frames",
    stack: ["Error", "    at observeSharedWrite (m.js:1)", "    at setShared (m.js:2)"].join("\n"),
    expected: undefined,
  },
  { name: "no stack", stack: undefined, expected: undefined },
])("names the callers from $name", ({ stack, expected }) => {
  expect(writes.callerChain(stack)).toBe(expected);
});

test("a write records the callers from the live stack", () => {
  function saveDemoValue(): void {
    writes.observeSharedWrite("src/app/demo.ts", hostWrite, "demo.callers", Math.random());
  }
  saveDemoValue();
  expect(writes.getStateWrites().at(-1)?.callers).toMatch(/^saveDemoValue/);
});

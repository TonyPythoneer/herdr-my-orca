import { expect, test, vi } from "vite-plus/test";

const writes = vi.hoisted(() => [] as [string, string, string | null | undefined][]);
const failWrites = vi.hoisted(() => ({ value: false }));

vi.mock("@/test/stubs/herdr.ts", () => ({
  appHome: () => "/tmp/herdr-recording-extra",
  writeTextFile: async (...args: [string, string, string | null | undefined]) => {
    if (failWrites.value) throw new Error("disk unavailable");
    writes.push(args);
    return null;
  },
}));

vi.mock("@/vite-plus/inject/observability/profile", () => ({
  BUILD_ID: "test-build-extra",
  BUILD_PROFILE: "debug",
}));

import type { ObservationEvent } from "@/vite-plus/inject/observability/contracts";

type Recorder = typeof import("@/vite-plus/inject/observability/recorder");

async function fresh(): Promise<Recorder> {
  vi.resetModules();
  failWrites.value = false;
  writes.length = 0;
  return import("@/vite-plus/inject/observability/recorder");
}

async function eventsOf(rec: Recorder): Promise<ObservationEvent[]> {
  return [...rec.getObservationRecording().events];
}

function eventsFor(events: readonly ObservationEvent[], kind: string): ObservationEvent[] {
  return events.filter((event) => event.kind === kind);
}

test("flushing an empty recording writes nothing", async () => {
  const rec = await fresh();
  await rec.exportRecording();
  expect(writes).toHaveLength(0);
  expect(rec.getObservationRecording().events).toHaveLength(0);
});

test("a throwing recording listener does not break event recording", async () => {
  const rec = await fresh();
  const unsubscribe = rec.subscribeObservationRecording(() => {
    throw new Error("listener");
  });
  rec.startUserAction("with-listener", {});
  unsubscribe();
  rec.startUserAction("after-listener", {});
  const events = await eventsOf(rec);
  expect(eventsFor(events, "user.action").map((event) => event.target)).toEqual([
    { kind: "user-action", actionId: "with-listener" },
    { kind: "user-action", actionId: "after-listener" },
  ]);
});

test("a failing recording export is reported on the console", async () => {
  const rec = await fresh();
  const errors: string[] = [];
  const original = console.error;
  console.error = (...args: unknown[]) => {
    errors.push(args.map(String).join(" "));
  };
  try {
    failWrites.value = true;
    rec.observeStoreAction("persist", () => 1);
    await rec.exportRecording();
  } finally {
    console.error = original;
  }
  expect(errors).toContain("Orca DevTools could not save the local recording");
});

test("observeAwait passes values through without an active trace", async () => {
  const rec = await fresh();
  expect(rec.currentTrace()).toBeUndefined();
  expect(await rec.observeAwait(Promise.resolve(7))).toBe(7);
  expect(rec.currentTrace()).toBeUndefined();
});

test("observeAwait keeps the trace during a rejection and restores it after", async () => {
  const rec = await fresh();
  const traceId = rec.startUserAction("rejecting", {});
  await expect(
    rec.withTrace(traceId, () => rec.observeAwait(Promise.reject(new Error("bad")))),
  ).rejects.toThrow("bad");
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(rec.currentTrace()).toBeUndefined();
});

test("settlement treats plain results and non-callable then values as success", async () => {
  const rec = await fresh();
  expect(rec.observeStoreAction("plain", () => 42)).toBe(42);
  const nonCallable = rec.observeStoreAction("non-callable", () => ({ then: 5 }));
  expect(nonCallable).toEqual({ then: 5 });
  const events = await eventsOf(rec);
  const actions = eventsFor(events, "store.action");
  expect(actions.map((event) => event.target)).toEqual([
    { kind: "store-action", actionId: "plain" },
    { kind: "store-action", actionId: "non-callable" },
  ]);
  expect(actions.every((event) => event.outcome === "success")).toBe(true);
});

test("settlement records the first outcome only and survives a throwing then", async () => {
  const rec = await fresh();
  const double = rec.observeStoreAction("double", () => ({
    then: (resolve: () => void, reject: () => void) => {
      resolve();
      reject();
    },
  }));
  expect(double).toBeDefined();
  const throwing = rec.observeStoreAction("throwing-then", () => ({
    then: () => {
      throw new Error("settle");
    },
  }));
  expect(throwing).toBeDefined();
  const getter = new Proxy(
    {},
    {
      get(_target, property) {
        if (property === "then") throw new Error("boom");
        return undefined;
      },
    },
  );
  expect(rec.observeStoreAction("getter", () => getter)).toBe(getter);
  await new Promise((resolve) => setTimeout(resolve, 0));
  const actions = eventsFor(await eventsOf(rec), "store.action");
  const doubleEvents = actions.filter((event) => event.target.actionId === "double");
  expect(doubleEvents).toHaveLength(1);
  expect(doubleEvents[0]?.outcome).toBe("success");
  expect(actions.filter((event) => event.target.actionId === "throwing-then")).toHaveLength(0);
});

test("unregistering a missing view owner is safe", async () => {
  const rec = await fresh();
  const owner = {};
  rec.registerViewOwner(owner, "role", 1);
  rec.unregisterViewOwner(undefined);
  rec.unregisterViewOwner(owner);
  rec.startUserAction("after-unregister", {});
  const events = await eventsOf(rec);
  expect(eventsFor(events, "user.action")[0]?.target).toEqual({
    kind: "user-action",
    actionId: "after-unregister",
  });
});

test("task spawn handles optional contexts, failures and identities", async () => {
  const rec = await fresh();
  expect(rec.observeTaskSpawn("src/task.ts", null, (taskId) => taskId, true)).toBe(0);
  expect(() =>
    rec.observeTaskSpawn("src/task.ts", {}, () => {
      throw new Error("spawn");
    }),
  ).toThrow("spawn");
  const task = {};
  expect(rec.observeTaskSpawn("src/task.ts", {}, () => task)).toBe(task);
  expect(rec.observeTaskCancellation("src/task.ts", task, () => "cancelled")).toBe("cancelled");
  const failing = {};
  rec.observeTaskSpawn("src/task.ts", {}, () => failing);
  expect(() =>
    rec.observeTaskCancellation("src/task.ts", failing, () => {
      throw new Error("cancel");
    }),
  ).toThrow("cancel");
  expect(rec.observeTaskCancellation("src/task.ts", null, () => "plain")).toBe("plain");
  const events = await eventsOf(rec);
  const tasks = eventsFor(events, "task.create");
  expect(tasks.map((event) => event.outcome)).toEqual(["error", "success", "success"]);
  const cancellations = eventsFor(events, "task.cancel.request");
  expect(cancellations.map((event) => event.outcome)).toEqual(["success", "error"]);
  expect(cancellations[0]?.target).toMatchObject({ kind: "task" });
});

test("task callbacks pass through non-functions and record their outcomes", async () => {
  const rec = await fresh();
  expect(rec.observeTaskCallback("src/task.ts", 1, undefined, "not-a-function")).toBe(
    "not-a-function",
  );
  const traceId = rec.startUserAction("traced", {});
  const traced = rec.observeTaskCallback("src/task.ts", 2, traceId, (context: unknown) => context);
  const context = {};
  expect(traced(context)).toBe(context);
  rec.observeInvalidationRequest("src/task.ts", context, () => "invalidated");
  expect(() => {
    const failing = rec.observeTaskCallback("src/task.ts", 3, undefined, () => {
      throw new Error("callback");
    });
    failing();
  }).toThrow("callback");
  const late = rec.observeTaskCallback("src/task.ts", 4, undefined, () =>
    Promise.reject(new Error("late")),
  );
  await expect(late()).rejects.toThrow("late");
  const events = await eventsOf(rec);
  expect(eventsFor(events, "task.start")).toHaveLength(3);
  const errors = eventsFor(events, "task.error");
  expect(errors.map((event) => event.target)).toEqual([
    { kind: "task", taskId: 3, sourceId: "src/task.ts" },
    { kind: "task", taskId: 4, sourceId: "src/task.ts" },
  ]);
  const invalidations = eventsFor(events, "invalidation.request");
  expect(invalidations[0]?.traceId).toBe(traceId);
});

test("storage operations record failures and rethrow them", async () => {
  const rec = await fresh();
  expect(() =>
    rec.observeStorageOperation("storage.read", "missing", () => {
      throw new Error("read");
    }),
  ).toThrow("read");
  const events = await eventsOf(rec);
  expect(eventsFor(events, "storage.read")).toMatchObject([
    { outcome: "error", target: { kind: "storage-operation", operationId: "missing" } },
  ]);
});

test("invalidation requests handle optional contexts and failures", async () => {
  const rec = await fresh();
  expect(rec.observeInvalidationRequest("src/app/x.ts", null, () => "skipped", true)).toBe(
    "skipped",
  );
  expect(() =>
    rec.observeInvalidationRequest("src/app/x.ts", {}, () => {
      throw new Error("invalidate");
    }),
  ).toThrow("invalidate");
  const events = await eventsOf(rec);
  expect(eventsFor(events, "invalidation.request")).toMatchObject([
    { outcome: "error", target: { kind: "invalidation-callsite", sourceId: "src/app/x.ts" } },
  ]);
});

test("view close records synchronous failures and rejected closings", async () => {
  const rec = await fresh();
  expect(() =>
    rec.observeClose("role", 1, () => {
      throw new Error("close");
    }),
  ).toThrow("close");
  await expect(
    rec.observeClose("role", 2, () => Promise.reject(new Error("late"))),
  ).rejects.toThrow("late");
  await new Promise((resolve) => setTimeout(resolve, 0));
  const events = eventsFor(await eventsOf(rec), "view.close");
  expect(events.map((event) => event.target)).toEqual([
    { kind: "view", roleId: "role", runtimeInstanceId: 1 },
    { kind: "view", roleId: "role", runtimeInstanceId: 2 },
  ]);
  expect(events.every((event) => event.outcome === "error")).toBe(true);
});

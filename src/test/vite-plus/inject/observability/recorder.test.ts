import { test, vi } from "vite-plus/test";

const writes = vi.hoisted(() => [] as [string, string, string | null | undefined][]);

vi.mock("@/test/stubs/herdr.ts", () => ({
  appHome: () => "/tmp/herdr-recording",
  writeTextFile: async (...args: [string, string, string | null | undefined]) => {
    writes.push(args);
    return null;
  },
}));

vi.mock("@/vite-plus/inject/observability/profile", () => ({
  BUILD_ID: "test-build",
  BUILD_PROFILE: "debug",
}));

import {
  exportRecording,
  getObservationRecording,
  observeClose,
  observeComponentRender,
  observeInvalidationRequest,
  observeLifecycle,
  observeApiCall,
  observeStorageOperation,
  observeStoreAction,
  observeTaskCallback,
  observeTaskCancellation,
  observeTaskSpawn,
  observeViewRender,
  registerViewOwner,
  startUserAction,
  subscribeObservationRecording,
  unregisterViewOwner,
  withTrace,
  withoutObservation,
} from "@/vite-plus/inject/observability/recorder";

test("records scoped source identities and preserves operation results and failures", async ({
  expect,
}) => {
  expect(observeLifecycle("view.init", "role--workspace", 1, () => "ready")).toBe("ready");
  expect(() =>
    observeViewRender("role--workspace", 1, () =>
      observeComponentRender("src/app/example.tsx#L10:C3", () => {
        throw new Error("render failed");
      }),
    ),
  ).toThrow("render failed");
  expect(observeStoreAction("src/app/stores/example.ts#update", () => 42)).toBe(42);
  let notifications = 0;
  const context = { notify: () => notifications++ };
  expect(
    observeInvalidationRequest("src/app/example.ts#L12:C5", context, () => context.notify()),
  ).toBe(0);
  expect(notifications).toBe(1);
  expect(observeInvalidationRequest("src/app/example.ts#L13:C5", null, () => undefined, true)).toBe(
    undefined,
  );

  let resolveClose: (() => void) | undefined;
  const close = new Promise<void>((resolve) => {
    resolveClose = resolve;
  });
  expect(observeClose("role--workspace", 1, () => close)).toBe(close);
  resolveClose?.();
  await close;
  await exportRecording();

  const recording = JSON.parse(writes.at(-1)?.[1] ?? "null");
  expect(recording.events.map((event: { kind: string }) => event.kind)).toEqual([
    "view.init",
    "component.render",
    "view.render",
    "store.action",
    "invalidation.request",
    "view.close",
  ]);
  expect(recording.events[0].target).toEqual({
    kind: "view",
    roleId: "role--workspace",
    runtimeInstanceId: 1,
  });
  expect(recording.events[1]).toMatchObject({
    kind: "component.render",
    target: {
      kind: "component",
      symbolId: "src/app/example.tsx#L10:C3",
      callId: 1,
      ownerView: { roleId: "role--workspace", runtimeInstanceId: 1 },
    },
    outcome: "error",
  });
  expect(recording.events[3].target).toEqual({
    kind: "store-action",
    actionId: "src/app/stores/example.ts#update",
  });
  expect(recording.events[4]).toMatchObject({
    kind: "invalidation.request",
    target: {
      kind: "invalidation-callsite",
      sourceId: "src/app/example.ts#L12:C5",
    },
  });
  expect(recording.events[5].durationMs).toBeGreaterThanOrEqual(0);
});

test("bounds recording memory and counts overwritten events", async ({ expect }) => {
  for (let index = 0; index < 2050; index++)
    observeComponentRender("src/app/example.tsx#L20:C3", () => index);
  await exportRecording();

  const recording = JSON.parse(writes.at(-1)?.[1] ?? "null");
  expect(recording.events).toHaveLength(2048);
  expect(recording.events[0].sequence).toBe(9);
  expect(recording.events.at(-1).sequence).toBe(2056);
  expect(recording.droppedEvents).toBe(8);
});

test("records the captured node count on a view render", ({ expect }) => {
  observeViewRender(
    "role--workspace",
    2,
    () => "rendered",
    () => 10,
  );
  const event = getObservationRecording().events.find(
    (item) =>
      item.kind === "view.render" &&
      item.target.kind === "view" &&
      item.target.runtimeInstanceId === 2,
  );
  expect(event).toMatchObject({ kind: "view.render", nodeCount: 10 });
});

test("publishes bounded recording snapshots to removable local subscribers", async ({ expect }) => {
  const before = getObservationRecording();
  let notifications = 0;
  const unsubscribe = subscribeObservationRecording(() => notifications++);
  observeLifecycle("view.init", "role--inspector", 29, () => undefined);
  unsubscribe();
  observeLifecycle("view.close", "role--inspector", 29, () => undefined);
  const after = getObservationRecording();

  expect(notifications).toBe(1);
  expect(after.events.at(-2)).toMatchObject({ kind: "view.init" });
  expect(after.events.at(-1)).toMatchObject({ kind: "view.close" });
  expect(Object.isFrozen(after.events)).toBe(true);
  expect(after.events).not.toBe(before.events);
});

test("records async store action completion without replacing its promise", async ({ expect }) => {
  const success = Promise.resolve("saved");
  const observedSuccess = observeStoreAction("src/app/stores/example.ts#save", () => success);
  const error = new Error("write failed");
  const failure = Promise.reject(error);
  const observedFailure = observeStoreAction("src/app/stores/example.ts#fail", () => failure);

  expect(observedSuccess).toBe(success);
  expect(observedFailure).toBe(failure);
  await expect(success).resolves.toBe("saved");
  await expect(failure).rejects.toBe(error);
  await exportRecording();

  const recording = JSON.parse(writes.at(-1)?.[1] ?? "null");
  expect(recording.events.slice(-2)).toMatchObject([
    {
      kind: "store.action",
      target: { actionId: "src/app/stores/example.ts#save" },
      outcome: "success",
    },
    {
      kind: "store.action",
      target: { actionId: "src/app/stores/example.ts#fail" },
      outcome: "error",
    },
  ]);
});

test("records storage outcomes without copying file paths or payloads", async ({ expect }) => {
  const content = Promise.resolve("provider-token=private-value");
  const observedRead = observeStorageOperation(
    "storage.read",
    "src/app/storage/disk/settings.ts#readSettingsText",
    () => content,
  );
  const failure = Promise.reject(new Error("write failed at /private/key.json"));
  const observedWrite = observeStorageOperation(
    "storage.write",
    "src/app/storage/disk/settings.ts#writeSettingsText",
    () => failure,
  );

  expect(observedRead).toBe(content);
  expect(observedWrite).toBe(failure);
  await expect(content).resolves.toContain("private-value");
  await expect(failure).rejects.toThrow("write failed");
  await exportRecording();

  const text = writes.at(-1)?.[1] ?? "";
  const recording = JSON.parse(text);
  expect(recording.events.slice(-2)).toMatchObject([
    {
      kind: "storage.read",
      target: {
        kind: "storage-operation",
        operationId: "src/app/storage/disk/settings.ts#readSettingsText",
      },
      outcome: "success",
    },
    {
      kind: "storage.write",
      target: {
        kind: "storage-operation",
        operationId: "src/app/storage/disk/settings.ts#writeSettingsText",
      },
      outcome: "error",
    },
  ]);
  expect(text).not.toContain("private-value");
  expect(text).not.toContain("/private/key.json");
});

test("links a named action to its task, storage, invalidation and cancellation request", async ({
  expect,
}) => {
  const owner = {};
  registerViewOwner(owner, "role--agent-settings", 8);
  const traceId = startUserAction(
    "src/app/pages/agent-settings/AgentSettings.herdr#toggleEnabled",
    owner,
  );
  const taskContext = { notify: vi.fn() };
  const task = { cancel: vi.fn() };
  const sourceId = "src/app/pages/agent-settings/AgentSettings.herdr#L1033:C5";
  let callback: (context: unknown) => unknown = () => undefined;
  const completion = Promise.resolve().then(async () => {
    await observeStorageOperation(
      "storage.read",
      "src/app/storage/disk/agent-settings.ts#readSettingsText",
      () => Promise.resolve("private-value"),
      traceId,
    );
    await observeStorageOperation(
      "storage.write",
      "src/app/storage/disk/agent-settings.ts#writeSettingsText",
      () => Promise.resolve(null),
      traceId,
    );
    observeInvalidationRequest(
      "src/app/pages/agent-settings/AgentSettings.herdr#L1060:C7",
      taskContext,
      () => taskContext.notify(),
    );
  });

  withTrace(traceId, () =>
    observeTaskSpawn(sourceId, taskContext, (taskId, taskTraceId) => {
      callback = observeTaskCallback(sourceId, taskId, taskTraceId, () => completion);
      return task;
    }),
  );
  expect(callback(taskContext)).toBe(completion);
  await completion;
  observeTaskCancellation(sourceId, task, () => task.cancel());
  unregisterViewOwner(owner);
  await exportRecording();

  const recording = JSON.parse(writes.at(-1)?.[1] ?? "null");
  const events = recording.events.filter(
    (event: { traceId?: string }) => event.traceId === traceId,
  );
  expect(events.map((event: { kind: string }) => event.kind)).toEqual([
    "user.action",
    "task.create",
    "task.start",
    "storage.read",
    "storage.write",
    "invalidation.request",
    "task.complete",
    "task.cancel.request",
  ]);
  expect(events[0].target).toMatchObject({
    actionId: "src/app/pages/agent-settings/AgentSettings.herdr#toggleEnabled",
    ownerView: { roleId: "role--agent-settings", runtimeInstanceId: 8 },
  });
  expect(taskContext.notify).toHaveBeenCalledOnce();
  expect(task.cancel).toHaveBeenCalledOnce();
  expect(writes.at(-1)?.[1]).not.toContain("private-value");
});

test("records exec and run API timing without retaining arguments or results", async ({
  expect,
}) => {
  const error = new Error("private command output");
  const result = Promise.reject(error);
  const observed = observeApiCall(
    "herdr.exec",
    "src/app/services/example.ts#herdr.exec",
    () => result,
  );

  expect(observed).toBe(result);
  await expect(result).rejects.toBe(error);
  await exportRecording();

  const text = writes.at(-1)?.[1] ?? "";
  const recording = JSON.parse(text);
  expect(recording.events.at(-1)).toMatchObject({
    kind: "api.call",
    target: {
      kind: "api-call",
      apiId: "herdr.exec",
      sourceId: "src/app/services/example.ts#herdr.exec",
    },
    outcome: "error",
  });
  expect(text).not.toContain("private command output");
});

test("DevTools refreshes once per app event without recording its own render or notify", async ({
  expect,
}) => {
  const before = getObservationRecording().events.at(-1)?.sequence ?? 0;
  let refreshes = 0;
  const unsubscribe = subscribeObservationRecording(() =>
    withoutObservation(() =>
      observeInvalidationRequest(
        "src/vite-plus/inject/devtools/native-devtools.tsx#L1:C1",
        {},
        () => {
          refreshes++;
        },
      ),
    ),
  );
  try {
    withoutObservation(() =>
      observeComponentRender("src/vite-plus/inject/devtools/devtools-view.tsx#L1:C1", () => "view"),
    );
    expect(getObservationRecording().events.at(-1)?.sequence ?? 0).toBe(before);

    observeStoreAction("app.action", () => undefined);

    expect(refreshes).toBe(1);
    expect(getObservationRecording().events.at(-1)?.sequence).toBe(before + 1);
  } finally {
    unsubscribe();
  }
});

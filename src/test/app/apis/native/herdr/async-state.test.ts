import { describe, expect, test, vi } from "vite-plus/test";
import { createAsyncState, type AsyncState } from "@/app/apis/native/herdr/async-state";
import type { AsyncContext, Context, View } from "gpui-kit";

const sharedCalls = vi.hoisted(() => ({ calls: [] as [string, unknown][] }));

vi.mock("herdr", () => ({
  setShared: (key: string, value: unknown) => {
    sharedCalls.calls.push([key, value]);
  },
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

type SpawnRecord = {
  owner: View | null | undefined;
  body: (cx: AsyncContext) => unknown;
};

function fakeHost() {
  const spawns: SpawnRecord[] = [];
  let notifyCount = 0;
  const cxObject = {
    notify: () => {
      notifyCount += 1;
    },
    spawn: (body: (cx: AsyncContext) => unknown, opts?: { owner?: View | null }) => {
      spawns.push({ owner: opts?.owner, body });
      return { cancel: () => undefined, is_done: () => false };
    },
  };
  return {
    cx: cxObject as unknown as Context,
    spawns,
    notifyCount: () => notifyCount,
    start: async (index: number) => {
      await spawns[index]!.body(cxObject as unknown as AsyncContext);
    },
  };
}

const snapshotOf = (state: AsyncState<number>) => ({
  status: state.status,
  data: state.data,
  error: state.error,
});

const view = {} as unknown as View;

describe("createAsyncState", () => {
  test("execute succeeds", async () => {
    const host = fakeHost();
    const gate = deferred<number>();
    const run = vi.fn((_cx: AsyncContext) => gate.promise);
    const state = createAsyncState({ run, owner: view });

    expect(snapshotOf(state)).toEqual({ status: "idle", data: undefined, error: undefined });
    expect(host.notifyCount()).toBe(0);

    state.execute(host.cx);
    expect(host.spawns).toHaveLength(1);
    expect(host.spawns[0]!.owner).toBeUndefined();
    expect(run).toHaveBeenCalledTimes(0);
    expect(snapshotOf(state)).toEqual({ status: "idle", data: undefined, error: undefined });

    const started = host.start(0);
    expect(run).toHaveBeenCalledTimes(1);
    expect(snapshotOf(state)).toEqual({ status: "running", data: undefined, error: undefined });
    expect(host.notifyCount()).toBe(1);

    gate.resolve(1);
    await started;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 1, error: undefined });
    expect(host.notifyCount()).toBe(2);
  });

  test("error stored as message", async () => {
    const host = fakeHost();
    const first = deferred<number>();
    const second = deferred<number>();
    const gates = [first, second];
    const run = vi.fn((_cx: AsyncContext) => gates.shift()!.promise);
    const state = createAsyncState({ run, owner: view });

    state.execute(host.cx);
    const startedFirst = host.start(0);
    first.resolve(1);
    await startedFirst;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 1, error: undefined });
    expect(host.notifyCount()).toBe(2);

    state.execute(host.cx);
    const startedSecond = host.start(1);
    second.reject(new Error("boom"));
    await expect(startedSecond).resolves.toBeUndefined();
    expect(snapshotOf(state)).toEqual({ status: "error", data: 1, error: "boom" });
    expect(host.notifyCount()).toBe(4);
  });

  test("replace drops the stale result", async () => {
    const host = fakeHost();
    const first = deferred<number>();
    const second = deferred<number>();
    const gates = [first, second];
    const run = vi.fn((_cx: AsyncContext) => gates.shift()!.promise);
    const state = createAsyncState({ run, owner: view });

    state.execute(host.cx);
    const startedFirst = host.start(0);
    state.execute(host.cx);
    const startedSecond = host.start(1);
    expect(run).toHaveBeenCalledTimes(2);
    expect(host.notifyCount()).toBe(2);

    second.resolve(2);
    await startedSecond;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 2, error: undefined });
    expect(host.notifyCount()).toBe(3);

    first.resolve(1);
    await startedFirst;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 2, error: undefined });
    expect(host.notifyCount()).toBe(3);
  });

  test("skip ignores while running", async () => {
    const host = fakeHost();
    const gate = deferred<number>();
    const run = vi.fn((_cx: AsyncContext) => gate.promise);
    const state = createAsyncState({ run, owner: view, concurrency: "skip" });

    state.execute(host.cx);
    const started = host.start(0);
    state.execute(host.cx);
    expect(host.spawns).toHaveLength(1);
    expect(run).toHaveBeenCalledTimes(1);
    expect(snapshotOf(state)).toEqual({ status: "running", data: undefined, error: undefined });
    expect(host.notifyCount()).toBe(1);

    gate.resolve(1);
    await started;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 1, error: undefined });
    expect(host.notifyCount()).toBe(2);
  });

  test("cancel restores the settled status", async () => {
    const host = fakeHost();
    const first = deferred<number>();
    const second = deferred<number>();
    const gates = [first, second];
    const run = vi.fn((_cx: AsyncContext) => gates.shift()!.promise);
    const state = createAsyncState({ run, owner: view });

    state.execute(host.cx);
    const startedFirst = host.start(0);
    first.resolve(1);
    await startedFirst;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 1, error: undefined });
    expect(host.notifyCount()).toBe(2);

    state.execute(host.cx);
    const startedSecond = host.start(1);
    expect(snapshotOf(state)).toEqual({ status: "running", data: 1, error: undefined });
    expect(host.notifyCount()).toBe(3);

    state.cancel();
    expect(snapshotOf(state)).toEqual({ status: "success", data: 1, error: undefined });
    expect(host.notifyCount()).toBe(4);

    second.resolve(2);
    await startedSecond;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 1, error: undefined });
    expect(host.notifyCount()).toBe(4);
  });

  test("cancel before the first settle", async () => {
    const host = fakeHost();
    const gate = deferred<number>();
    const run = vi.fn((_cx: AsyncContext) => gate.promise);
    const state = createAsyncState({ run, owner: view });

    state.execute(host.cx);
    const started = host.start(0);
    expect(snapshotOf(state)).toEqual({ status: "running", data: undefined, error: undefined });
    expect(host.notifyCount()).toBe(1);

    state.cancel();
    expect(snapshotOf(state)).toEqual({ status: "idle", data: undefined, error: undefined });
    expect(host.notifyCount()).toBe(2);

    gate.resolve(1);
    await started;
    expect(snapshotOf(state)).toEqual({ status: "idle", data: undefined, error: undefined });
    expect(host.notifyCount()).toBe(2);
  });

  test("dispose blocks later runs", () => {
    const host = fakeHost();
    const run = vi.fn((_cx: AsyncContext) => Promise.resolve(1));
    const state = createAsyncState({ run, owner: view });

    state.dispose();
    state.execute(host.cx);
    expect(run).toHaveBeenCalledTimes(0);
    expect(host.spawns).toHaveLength(0);
    expect(snapshotOf(state)).toEqual({ status: "idle", data: undefined, error: undefined });
    expect(host.notifyCount()).toBe(0);
  });

  test("data kept while running", async () => {
    const host = fakeHost();
    const first = deferred<number>();
    const second = deferred<number>();
    const gates = [first, second];
    const run = vi.fn((_cx: AsyncContext) => gates.shift()!.promise);
    const state = createAsyncState({ run, owner: view });

    state.execute(host.cx);
    const startedFirst = host.start(0);
    first.resolve(1);
    await startedFirst;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 1, error: undefined });

    state.execute(host.cx);
    const startedSecond = host.start(1);
    expect(snapshotOf(state)).toEqual({ status: "running", data: 1, error: undefined });
    expect(host.notifyCount()).toBe(3);

    second.resolve(2);
    await startedSecond;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 2, error: undefined });
    expect(host.notifyCount()).toBe(4);
  });

  test("shared owner", async () => {
    sharedCalls.calls.length = 0;
    const host = fakeHost();
    const gate = deferred<number>();
    const run = vi.fn((_cx: AsyncContext) => gate.promise);
    const state = createAsyncState({ run, owner: { sharedKey: "k" } });

    state.execute(host.cx);
    expect(host.spawns).toHaveLength(1);
    expect(host.spawns[0]!.owner).toBeNull();

    const started = host.start(0);
    expect(snapshotOf(state)).toEqual({ status: "running", data: undefined, error: undefined });
    expect(sharedCalls.calls).toEqual([
      ["k", { status: "running", data: undefined, error: undefined }],
    ]);

    gate.resolve(7);
    await started;
    expect(snapshotOf(state)).toEqual({ status: "success", data: 7, error: undefined });
    expect(sharedCalls.calls).toEqual([
      ["k", { status: "running", data: undefined, error: undefined }],
      ["k", { status: "success", data: 7, error: undefined }],
    ]);
    expect(host.notifyCount()).toBe(0);
  });
});

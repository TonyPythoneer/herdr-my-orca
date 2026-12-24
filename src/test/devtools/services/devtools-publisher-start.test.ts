import type { AsyncContext } from "gpui-kit";
import { afterEach, expect, test, vi } from "vite-plus/test";
import { createLocalDevtoolsStore } from "@/devtools/stores/local";
import type { DevtoolsStore } from "@/devtools/models/types";

type HostFiles = typeof globalThis & {
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string, expected?: string | null) => Promise<null>;
  __herdrWatchFolder?: (path: string) => Promise<string[]>;
  __herdrRun?: (...args: unknown[]) => void;
};

const host = globalThis as HostFiles;
const BRIDGE = "/tmp/herdr-app/orca-devtools-bridge-home-app";

type Harness = {
  store: Map<string, string>;
  writes: Array<{ path: string; text: string }>;
  fire: (rounds?: number) => void;
  flush: () => Promise<void>;
};

function buildHarness(files: Record<string, unknown> = {}): Harness {
  const store = new Map<string, string>(
    Object.entries(files).map(([path, value]) => [path, JSON.stringify(value)]),
  );
  const writes: Array<{ path: string; text: string }> = [];
  const tasks: Array<{ run(): void; cancelled: boolean }> = [];
  host.__herdrReadTextFile = async (path) => store.get(path) ?? null;
  host.__herdrWriteTextFile = async (path, text) => {
    writes.push({ path, text });
    store.set(path, text);
    return null;
  };
  host.__herdrWatchFolder = () => new Promise<string[]>(() => {});
  host.__herdrRun = () => undefined;
  (globalThis as unknown as Record<string, unknown>).__orcaBridgeTasks = tasks;
  return {
    store,
    writes,
    fire(rounds = 1) {
      for (let round = 0; round < rounds; round++)
        for (const task of tasks.splice(0)) if (!task.cancelled) task.run();
    },
    async flush() {
      for (let i = 0; i < 12; i++) await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
}

type BridgeModule = typeof import("@/devtools/services/devtools-bridge");

function fakeContext(bridge: BridgeModule): {
  attach(): void;
  detach(): void;
} {
  const tasks = (globalThis as unknown as Record<string, unknown>).__orcaBridgeTasks as Array<{
    run(): void;
    cancelled: boolean;
  }>;
  const cx = {
    timer: {
      after(_ms: number, handler: (cx: AsyncContext) => void) {
        const task = { run: () => handler(cx), cancelled: false };
        tasks.push(task);
        return {
          cancel() {
            task.cancelled = true;
          },
          is_done: () => false,
        };
      },
    },
  } as unknown as AsyncContext;
  const owner = {};
  return {
    attach() {
      bridge.addBridgeContext(owner, cx);
    },
    detach() {
      bridge.removeBridgeContext(owner);
    },
  };
}

afterEach(() => {
  delete host.__herdrReadTextFile;
  delete host.__herdrWriteTextFile;
  delete host.__herdrWatchFolder;
  delete host.__herdrRun;
  delete (globalThis as unknown as Record<string, unknown>).__orcaBridgeTasks;
  vi.resetModules();
});

const emptyTree = {
  revision: 0,
  views: [],
  droppedViews: 0,
  picker: { enabled: false, candidates: [], droppedCandidates: 0 },
};

function fixture() {
  const calls: string[] = [];
  const snapshot = { ...emptyTree };
  const collector = {
    snapshot: () => snapshot,
    subscribe: () => () => calls.push("collector-unsubscribe"),
    setPicking: (enabled: boolean) => calls.push(`setPicking:${enabled}`),
    setRecording: (enabled: boolean) => calls.push(`setRecording:${enabled}`),
  };
  const actions = {
    lastPick: () => ({ seq: 2, reference: { runtimeInstanceId: 1, renderId: 2, nodeId: 3 } }),
    setOverride: () => calls.push("setOverride"),
    clearOverrides: () => calls.push("clearOverrides"),
    highlight: (value: unknown) => calls.push(`highlight:${JSON.stringify(value)}`),
    clearHighlights: () => calls.push("clearHighlights"),
    refreshTargets: () => {
      calls.push("refreshTargets");
      return 0;
    },
    rescueStuckViews: () => 0,
    clearPickHighlight: () => calls.push("clearPickHighlight"),
    outlineLayout: () => calls.push("outlineLayout"),
    setRecording: (enabled: boolean) => calls.push(`actions-setRecording:${enabled}`),
  };
  return { collector, actions, calls, snapshot };
}

async function start(
  files: Record<string, unknown> = {},
  fixtureState = fixture(),
  store?: DevtoolsStore,
): Promise<{ harness: Harness; calls: string[] }> {
  vi.resetModules();
  const harness = buildHarness(files);
  const bridge = (await import("@/devtools/services/devtools-bridge")) as BridgeModule;
  const context = fakeContext(bridge);
  context.attach();
  const publisher = await import("@/devtools/services/devtools-publisher");
  await publisher.startDevtoolsPublisher(
    BRIDGE,
    store ?? createLocalDevtoolsStore(fixtureState.collector, fixtureState.actions),
  );
  await harness.flush();
  context.attach();
  return { harness, calls: fixtureState.calls };
}

test("the publisher writes tree and extras snapshots on its throttle", async () => {
  const { harness } = await start();
  harness.fire(3);
  await harness.flush();
  const tree = JSON.parse(harness.store.get(`${BRIDGE}/tree.json`) ?? "null");
  expect(tree?.tree).toEqual(emptyTree);
  expect(tree?.pick).toEqual({
    seq: 2,
    reference: { runtimeInstanceId: 1, renderId: 2, nodeId: 3 },
  });
  const extras = JSON.parse(harness.store.get(`${BRIDGE}/extras.json`) ?? "null");
  expect(Array.isArray(extras?.console)).toBe(true);
  expect(Array.isArray(extras?.recording?.events)).toBe(true);
  expect(extras?.stateWrites).toEqual([]);
  expect(extras?.settings).toEqual({});
  expect(extras?.window).toEqual({ platform: "linux" });
  const main = JSON.parse(harness.store.get(`${BRIDGE}/main.json`) ?? "null");
  expect(main?.open).toBe(true);
});

test("extras snapshots come from the store source", async () => {
  const state = fixture();
  const base = createLocalDevtoolsStore(state.collector, state.actions);
  const consoleEntries = [
    { sequence: 1, timestampMs: 0, level: "log", text: "from-store" },
  ] as const;
  const sharedState = [{ key: "k", value: { value: "1" }, parsed: true }];
  const store: DevtoolsStore = {
    ...base,
    source: {
      ...base.source,
      consoleEntries: () => consoleEntries,
      layout: () => ({ id: "store-layout" }),
      sharedState: () => sharedState,
    },
  };
  const { harness } = await start({}, state, store);
  harness.fire(3);
  await harness.flush();
  const extras = JSON.parse(harness.store.get(`${BRIDGE}/extras.json`) ?? "null");
  expect(extras?.console).toEqual(consoleEntries);
  expect(extras?.state).toEqual(sharedState);
  expect(new Set(Object.keys(extras ?? {}))).toEqual(
    new Set(["at", "console", "recording", "layout", "state", "stateWrites", "settings", "window"]),
  );
});

test("a closed action stops the publisher and resets inspection", async () => {
  const state = fixture();
  const { harness, calls } = await start({}, state);
  harness.store.set(
    `${BRIDGE}/actions.json`,
    JSON.stringify([{ seq: 1, name: "closed", args: [] }]),
  );
  harness.fire(2);
  await harness.flush();
  expect(calls).toContain("setPicking:false");
  expect(calls).toContain("setRecording:false");
  expect(calls).toContain("clearHighlights");
  expect(calls).toContain("collector-unsubscribe");
  const extras = JSON.parse(harness.store.get(`${BRIDGE}/extras.json`) ?? "null");
  expect(extras).toEqual({ at: expect.any(Number) });
});

test("a stale bridge heartbeat stops the publisher", async () => {
  const state = fixture();
  let now = Date.now();
  const spy = vi.spyOn(Date, "now").mockImplementation(() => now);
  try {
    const { harness, calls } = await start({}, state);
    now += 60_000;
    harness.fire(2);
    await harness.flush();
    expect(calls).toContain("clearHighlights");
    expect(calls).toContain("collector-unsubscribe");
  } finally {
    spy.mockRestore();
  }
});

test.each([{ advanceMs: 6_000 }, { advanceMs: 29_000 }])(
  "no heartbeat within the start grace does not stop the publisher at $advanceMs ms",
  async ({ advanceMs }) => {
    const state = fixture();
    let now = Date.now();
    const spy = vi.spyOn(Date, "now").mockImplementation(() => now);
    try {
      const { harness, calls } = await start({}, state);
      now = now + advanceMs;
      harness.fire(2);
      await harness.flush();
      expect(calls).not.toContain("clearHighlights");
      harness.store.set(`${BRIDGE}/devtools.json`, JSON.stringify({ at: now }));
      harness.fire(2);
      await harness.flush();
      expect(calls).not.toContain("clearHighlights");
      now = now + 6_000;
      harness.fire(2);
      await harness.flush();
      expect(calls).toContain("clearHighlights");
    } finally {
      spy.mockRestore();
    }
  },
);

test("actions apply once each in sequence order", async () => {
  const state = fixture();
  const { harness, calls } = await start({}, state);
  harness.store.set(
    `${BRIDGE}/actions.json`,
    JSON.stringify([
      { seq: 1, name: "setRecording", args: [true] },
      { seq: 1, name: "setRecording", args: [false] },
      { seq: 2, name: "highlight", args: [{ runtimeInstanceId: 1, renderId: 2, nodeId: 3 }] },
      { seq: 2, name: "outlineLayout", args: ["body"] },
    ]),
  );
  harness.fire(2);
  await harness.flush();
  expect(calls).toContain("setRecording:true");
  expect(calls.filter((call) => call === "setRecording:false")).toHaveLength(0);
  expect(calls.some((call) => call.startsWith("highlight:"))).toBe(true);
});

test("starting a second publisher stops the first one", async () => {
  vi.resetModules();
  const harness = buildHarness();
  const bridge = (await import("@/devtools/services/devtools-bridge")) as BridgeModule;
  const context = fakeContext(bridge);
  context.attach();
  const publisher = await import("@/devtools/services/devtools-publisher");
  const first = fixture();
  await publisher.startDevtoolsPublisher(
    BRIDGE,
    createLocalDevtoolsStore(first.collector, first.actions),
  );
  await harness.flush();
  first.calls.length = 0;
  const second = fixture();
  await publisher.startDevtoolsPublisher(
    BRIDGE,
    createLocalDevtoolsStore(second.collector, second.actions),
  );
  expect(first.calls).toContain("clearHighlights");
  expect(first.calls).toContain("collector-unsubscribe");
});

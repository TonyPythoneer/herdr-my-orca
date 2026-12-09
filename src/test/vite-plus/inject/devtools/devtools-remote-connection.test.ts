import type { AsyncContext } from "gpui-kit";
import { afterEach, expect, test, vi } from "vite-plus/test";
import type * as BridgeModule from "@/vite-plus/inject/devtools/devtools-bridge";

type HostFiles = typeof globalThis & {
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string, expected?: string | null) => Promise<null>;
  __herdrWatchFolder?: (path: string) => Promise<string[]>;
  __herdrRun?: (...args: unknown[]) => void;
};

const host = globalThis as HostFiles;
const BRIDGE_FOLDER = "orca-devtools-bridge";
const BRIDGE = `/home/app/${BRIDGE_FOLDER}`;
const DEVTOOLS_HOME = "/home/app-devtools";

type Harness = {
  store: Map<string, string>;
  writes: Array<{ path: string; text: string }>;
  runs: unknown[][];
  set(path: string, value: unknown): void;
  triggerWatch(): Promise<void>;
};

function buildHarness(files: Record<string, unknown> = {}): Harness {
  const store = new Map<string, string>(
    Object.entries(files).map(([path, value]) => [path, JSON.stringify(value)]),
  );
  const writes: Array<{ path: string; text: string }> = [];
  const runs: unknown[][] = [];
  const watchResolvers: Array<(changes: string[]) => void> = [];
  host.__herdrReadTextFile = async (path) => store.get(path) ?? null;
  host.__herdrWriteTextFile = async (path, text) => {
    writes.push({ path, text });
    store.set(path, text);
    return null;
  };
  host.__herdrWatchFolder = () =>
    new Promise<string[]>((resolve) => {
      watchResolvers.push(resolve);
    });
  host.__herdrRun = (...args) => {
    runs.push(args);
  };
  return {
    store,
    writes,
    runs,
    set(path, value) {
      store.set(path, JSON.stringify(value));
    },
    async triggerWatch() {
      for (const resolve of watchResolvers.splice(0)) resolve([]);
      await flush();
    },
  };
}

afterEach(() => {
  delete host.__herdrReadTextFile;
  delete host.__herdrWriteTextFile;
  delete host.__herdrWatchFolder;
  delete host.__herdrRun;
  vi.resetModules();
});

async function flush(): Promise<void> {
  for (let i = 0; i < 12; i += 1) await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve, 0));
}

function fakeContext(bridge: typeof BridgeModule) {
  const tasks: { run(): void; cancelled: boolean }[] = [];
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
    fire() {
      for (const task of tasks.splice(0)) if (!task.cancelled) task.run();
    },
  };
}

async function connect(home = DEVTOOLS_HOME, files: Record<string, unknown> = {}) {
  vi.resetModules();
  const harness = buildHarness(files);
  const bridge =
    (await import("@/vite-plus/inject/devtools/devtools-bridge")) as typeof BridgeModule;
  const remote = await import("@/vite-plus/inject/devtools/devtools-remote");
  const devtools = remote.connectRemoteDevtools(home);
  await flush();
  return { ...harness, devtools, remote, bridge };
}

const treeValue = (revision: number, pick?: unknown) => ({
  at: revision,
  tree: {
    revision,
    views: [],
    droppedViews: 0,
    picker: { enabled: false, candidates: [], droppedCandidates: 0 },
  },
  ...(pick ? { pick } : {}),
});

const reference = { runtimeInstanceId: 1, renderId: 2, nodeId: 3 };

test("connectRemoteDevtools loads the bridge snapshot into the collector and source", async () => {
  const { devtools } = await connect(DEVTOOLS_HOME, {
    [`${BRIDGE}/tree.json`]: treeValue(7),
    [`${BRIDGE}/extras.json`]: {
      at: 3,
      console: [{ kind: "log", text: "hello" }],
      recording: { events: [] },
      layout: { rows: 2 },
    },
  });
  expect(devtools.collector.snapshot().revision).toBe(7);
  expect(devtools.source.layout()).toEqual({ rows: 2 });
  expect(devtools.source.layoutOutlines).toBe(false);
  expect(devtools.source.consoleEntries()).toEqual([{ kind: "log", text: "hello" }]);
  expect(devtools.source.recording()).toEqual({ events: [] });
});

test("connectRemoteDevtools is memoized across calls", async () => {
  const { devtools, remote } = await connect();
  expect(remote.connectRemoteDevtools(DEVTOOLS_HOME)).toBe(devtools);
});

test("a pick seen at open is ignored but a later pick pins a candidate", async () => {
  const { devtools, set, triggerWatch, writes } = await connect(DEVTOOLS_HOME, {
    [`${BRIDGE}/tree.json`]: treeValue(1, { seq: 2, reference }),
  });
  expect(devtools.collector.snapshot().picker.candidates).toEqual([]);
  set(`${BRIDGE}/tree.json`, treeValue(2, { seq: 3, reference }));
  await triggerWatch();
  expect(devtools.collector.snapshot().picker.candidates).toEqual([{ reference, pinned: true }]);
  devtools.collector.setPicking(true);
  devtools.collector.setPicking(false);
  await flush();
  expect(devtools.collector.snapshot().picker.candidates).toEqual([]);
  const history = JSON.parse(writes.find((w) => w.path === `${BRIDGE}/actions.json`)?.text ?? "[]");
  expect(history.map((action: { name: string }) => action.name)).toEqual([
    "setPicking",
    "setPicking",
  ]);
});

test("the bridge tick writes status and quits when the main app reports closed", async () => {
  const harness = await connect(DEVTOOLS_HOME, {
    [`${BRIDGE}/main.json`]: { at: 1, open: false },
  });
  const cx = fakeContext(harness.bridge);
  cx.attach();
  cx.fire();
  await flush();
  expect(harness.runs).toContainEqual(["app.quit"]);
  const status = JSON.parse(harness.store.get(`${BRIDGE}/devtools.json`) ?? "{}");
  expect(typeof status.at).toBe("number");
  cx.detach();
});

test("the bridge tick keeps running while the main app is open", async () => {
  const harness = await connect(DEVTOOLS_HOME, {
    [`${BRIDGE}/main.json`]: { at: 1, open: true },
  });
  const cx = fakeContext(harness.bridge);
  cx.attach();
  cx.fire();
  await flush();
  expect(harness.runs).toEqual([]);
  cx.detach();
});

test("remote actions are forwarded into the actions history", async () => {
  const { devtools, writes } = await connect(DEVTOOLS_HOME, {
    [`${BRIDGE}/actions.json`]: [{ seq: 4, name: "highlight", args: ["old"] }],
  });
  devtools.actions.setOverride("target", "key", 1);
  devtools.actions.clearOverrides();
  devtools.actions.highlight("ref");
  devtools.actions.clearHighlights();
  devtools.actions.clearPickHighlight();
  devtools.actions.outlineLayout("layout-1");
  devtools.collector.setRecording(true);
  expect(devtools.actions.refreshTargets()).toBe(0);
  expect(devtools.actions.rescueStuckViews()).toBe(0);
  expect(devtools.actions.warmupMs()).toBe(0);
  await flush();
  const history = JSON.parse(writes.find((w) => w.path === `${BRIDGE}/actions.json`)?.text ?? "[]");
  expect(history.map((action: { name: string }) => action.name)).toEqual([
    "highlight",
    "setOverride",
    "clearOverrides",
    "highlight",
    "clearHighlights",
    "clearPickHighlight",
    "outlineLayout",
    "setRecording",
    "refreshTargets",
  ]);
  expect(history.at(-1)).toEqual({ seq: 12, name: "refreshTargets", args: [] });
});

test("a failing action write is reported without rejecting the caller", async () => {
  vi.resetModules();
  buildHarness();
  host.__herdrWriteTextFile = async () => {
    throw new Error("disk full");
  };
  const remote = await import("@/vite-plus/inject/devtools/devtools-remote");
  const devtools = remote.connectRemoteDevtools(DEVTOOLS_HOME);
  expect(() => devtools.actions.highlight("ref")).not.toThrow();
  await flush();
});

test("source.close sends the closed action and quits the app", async () => {
  const harness = await connect(DEVTOOLS_HOME);
  harness.devtools.source.close();
  await flush();
  expect(harness.runs).toContainEqual(["app.quit"]);
  const written = harness.writes.find((w) => w.path === `${BRIDGE}/actions.json`);
  const history = JSON.parse(written?.text ?? "[]");
  expect(history.at(-1)).toEqual({ seq: 1, name: "closed", args: [] });
});

test("the recording source falls back to the observation recording", async () => {
  vi.resetModules();
  buildHarness({
    [`${BRIDGE}/extras.json`]: { at: 1, console: [], layout: null },
  });
  const remote = await import("@/vite-plus/inject/devtools/devtools-remote");
  const recorder = await import("@/vite-plus/inject/observability/recorder");
  const devtools = remote.connectRemoteDevtools(DEVTOOLS_HOME);
  await flush();
  expect(devtools.source.recording()).toEqual(recorder.getObservationRecording());
});

test("collector subscriptions are notified on new snapshots and can be removed", async () => {
  const { devtools, set, triggerWatch } = await connect(DEVTOOLS_HOME, {
    [`${BRIDGE}/tree.json`]: treeValue(1),
  });
  let notifications = 0;
  const unsubscribe = devtools.collector.subscribe(() => {
    notifications += 1;
  });
  set(`${BRIDGE}/tree.json`, treeValue(2));
  await triggerWatch();
  expect(notifications).toBe(1);
  expect(devtools.collector.snapshot().revision).toBe(2);
  unsubscribe();
  set(`${BRIDGE}/tree.json`, treeValue(3));
  await triggerWatch();
  expect(notifications).toBe(1);
});

test("repeated snapshots with the same stamp do not notify", async () => {
  const { devtools, triggerWatch } = await connect(DEVTOOLS_HOME, {
    [`${BRIDGE}/tree.json`]: treeValue(1),
  });
  let notifications = 0;
  devtools.collector.subscribe(() => {
    notifications += 1;
  });
  await triggerWatch();
  await flush();
  expect(notifications).toBe(0);
});

test("a home without the devtools suffix maps to the parent app home", async () => {
  const { devtools } = await connect("/home/plain", {
    [`/home/plain/${BRIDGE_FOLDER}/tree.json`]: treeValue(9),
  });
  expect(devtools.collector.snapshot().revision).toBe(9);
});

test("malformed bridge values leave the previous state in place", async () => {
  vi.resetModules();
  buildHarness();
  host.__herdrReadTextFile = async (path) => (path === `${BRIDGE}/tree.json` ? "not json" : null);
  const remote = await import("@/vite-plus/inject/devtools/devtools-remote");
  const devtools = remote.connectRemoteDevtools(DEVTOOLS_HOME);
  await flush();
  expect(devtools.collector.snapshot().revision).toBe(0);
  expect(devtools.source.layout()).toBeUndefined();
  expect(devtools.source.consoleEntries()).toEqual([]);
});

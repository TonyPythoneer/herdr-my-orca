import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import type { AsyncContext } from "@/test/stubs/gpui-kit";

const host = vi.hoisted(() => ({
  machineCalls: 0,
  releaseMachines: [] as Array<(result: { code: number; stdout: string; stderr: string }) => void>,
}));

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  hc: () =>
    new Promise<{ code: number; stdout: string; stderr: string }>((resolve) => {
      host.machineCalls++;
      host.releaseMachines.push(resolve);
    }),
}));

const { default: SidebarProjects } =
  await import("@/app/components/left-sidebar/SidebarProjects.herdr");

const keyOf = (folder: string) => JSON.stringify([null, folder]);

function loopCx() {
  const tasks: Array<Promise<void>> = [];
  const cx = {
    spawn(task: (taskCx: AsyncContext) => Promise<void>) {
      tasks.push(task(cx as unknown as AsyncContext));
    },
    notify() {},
  };
  return { cx: cx as unknown as AsyncContext, tasks };
}

function makeView() {
  const view = new SidebarProjects();
  Object.assign(view, {
    pending: new Set<string>(),
    refreshing: false,
    refreshingAll: false,
    refreshingMachines: false,
    closed: false,
    loaded: false,
    checked: {},
    git: {},
    machines: [],
  });
  return view;
}

const store = new Map<string, string>();

beforeEach(() => {
  store.clear();
  host.machineCalls = 0;
  host.releaseMachines = [];
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => store.set(key, value),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

test("a rejecting check still drains keys queued mid-batch, persists and clears the flags", async () => {
  const { cx, tasks } = loopCx();
  const view = makeView();
  vi.spyOn(view, "notify").mockImplementation(() => {});
  const seen: string[] = [];
  vi.spyOn(view, "check").mockImplementation(async (key: string) => {
    seen.push(key);
    if (key === keyOf("/repo-a")) {
      view.refreshGit(new Set([keyOf("/repo-b")]), cx);
      throw new Error("exec stranded then rejected");
    }
  });
  view.refreshingAll = true;
  view.refreshGit(new Set([keyOf("/repo-a")]), cx);
  await tasks[0];

  assert.deepEqual(seen, [keyOf("/repo-a"), keyOf("/repo-b")]);
  assert.equal(view.pending.size, 0);
  assert.equal(view.refreshing, false);
  assert.equal(view.refreshingAll, false);
  assert.equal(view.loaded, true);
  assert.equal(store.get("git.cache.v2"), "{}");
});

test("closing mid-batch clears the refresh flags without persisting", async () => {
  const { cx, tasks } = loopCx();
  const view = makeView();
  vi.spyOn(view, "notify").mockImplementation(() => {});
  vi.spyOn(view, "check").mockImplementation(async () => {
    view.closed = true;
  });
  view.refreshingAll = true;
  view.refreshGit(new Set([keyOf("/repo-a")]), cx);
  await tasks[0];

  assert.equal(view.refreshing, false);
  assert.equal(view.refreshingAll, false);
  assert.equal(view.loaded, false);
  assert.equal(store.has("git.cache.v2"), false);
});

test("a throwing notify does not wedge the refresh loop", async () => {
  const { cx, tasks } = loopCx();
  const view = makeView();
  vi.spyOn(view, "notify").mockImplementation(() => {
    throw new Error("render failed");
  });
  vi.spyOn(view, "check").mockImplementation(async () => {});
  view.refreshingAll = true;
  view.refreshGit(new Set([keyOf("/repo-a")]), cx);
  await tasks[0];

  assert.equal(view.refreshing, false);
  assert.equal(view.refreshingAll, false);
  assert.equal(view.loaded, true);
  assert.equal(store.get("git.cache.v2"), "{}");
});

test("machine refreshes do not pile up while one is in flight", async () => {
  const { cx, tasks } = loopCx();
  const view = makeView();
  vi.spyOn(view, "notify").mockImplementation(() => {});

  view.refreshMachines(cx);
  view.refreshMachines(cx);
  assert.equal(host.machineCalls, 1);
  assert.equal(tasks.length, 1);

  host.releaseMachines[0]?.({ code: 0, stdout: '{"machines":[]}', stderr: "" });
  await tasks[0];
  assert.equal(view.refreshingMachines, false);

  view.refreshMachines(cx);
  assert.equal(host.machineCalls, 2);
  host.releaseMachines[1]?.({ code: 0, stdout: '{"machines":[]}', stderr: "" });
  await tasks[1];
  assert.equal(view.refreshingMachines, false);
});

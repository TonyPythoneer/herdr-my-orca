import assert from "node:assert/strict";
import { expect, test, vi } from "vite-plus/test";
import type { AsyncContext, Context } from "gpui-kit";
import Orca, { prefetchRole, type CoreRoleView, type RoleLoader } from "@/app/runtime/native-orca";
import type { CoreRole } from "@/settings/definitions/core-mod-roles";
import {
  MOD__AGENT_SETTINGS_ID,
  MOD__CONFIRM_ID,
  MOD__DIFF_ID,
  MOD__FILES_ID,
  MOD__HEADER_ID,
  MOD__TASKS_ID,
  MOD__WORKTREE_ID,
} from "@/settings/definitions/mod-ids";
import { NEW_TAB_MENU__IDLE_PREFETCH_DELAY_MS } from "@/settings/system-settings/new-tab-menu-policy";

const fakeMain = vi.hoisted(() => ({
  lazyRoles: {} as Record<string, RoleLoader | undefined>,
  roles: {} as Record<string, unknown>,
}));

vi.mock("@/app/main.herdr", () => fakeMain);

const prefetchMock = vi.hoisted(() => ({ prefetchNewTabMenu: vi.fn() }));

vi.mock("@/app/overlays/new-tab-menu/new-tab-menu-prefetch", () => prefetchMock);

type Job = (cx: FakeCx) => unknown;

type FakeCx = {
  notify: ReturnType<typeof vi.fn>;
  spawn: (job: Job) => number;
  focus_handle: () => { focus: () => void };
  timers: { ms: number; cb: Job }[];
  timer: { after: (ms: number, cb: Job) => void };
};

function fakeCx(jobs: Job[]): FakeCx {
  const timers: { ms: number; cb: Job }[] = [];
  return {
    notify: vi.fn(),
    spawn: (job) => jobs.push(job),
    focus_handle: () => ({ focus() {} }),
    timers,
    timer: {
      after: (ms, cb) => {
        timers.push({ ms, cb });
      },
    },
  };
}

class FakeRole {
  initCalls = 0;
  initInput: unknown;
  updateCalls = 0;
  lastUpdate: unknown;

  constructor(instances: FakeRole[]) {
    instances.push(this);
  }

  init(input: unknown): void {
    this.initCalls += 1;
    this.initInput = input;
  }

  update(props: unknown): void {
    this.updateCalls += 1;
    this.lastUpdate = props;
  }

  render(): string {
    return "view:R";
  }

  close(): void {}
}

type LoaderKind = "eager" | "resolve" | "reject";

function loaderFor(kind: LoaderKind, instances: FakeRole[]): RoleLoader | undefined {
  if (kind === "eager") return undefined;
  if (kind === "reject") {
    return () => Promise.reject(new Error("boom"));
  }
  return () =>
    Promise.resolve({
      default: class extends FakeRole {
        constructor() {
          super(instances);
        }
      } as unknown as new () => CoreRoleView,
    });
}

class TestOrca extends Orca {
  readyCalls = 0;
  readyViews: CoreRoleView[] = [];

  constructor(
    private readonly instances: FakeRole[],
    private readonly loader: RoleLoader | undefined,
  ) {
    super();
  }

  protected override createRole(): CoreRoleView {
    return new FakeRole(this.instances) as unknown as CoreRoleView;
  }

  protected override roleLoader(): RoleLoader | undefined {
    return this.loader;
  }

  protected override roleReady(_role: CoreRole, view: CoreRoleView): void {
    this.readyCalls += 1;
    this.readyViews.push(view);
  }

  protected override resolveRole(): CoreRole {
    return "R" as CoreRole;
  }
}

test.each([
  {
    name: "eager",
    kind: "eager" as LoaderKind,
    closeBeforeJobs: false,
    renderBeforeJobs: "view:R",
    renderAfterJobs: "view:R",
    initCalls: 1,
    notifyCalls: 0,
    readyCalls: 1,
  },
  {
    name: "lazy resolves",
    kind: "resolve" as LoaderKind,
    closeBeforeJobs: false,
    renderBeforeJobs: "",
    renderAfterJobs: "view:R",
    initCalls: 1,
    notifyCalls: 1,
    readyCalls: 1,
  },
  {
    name: "lazy rejects",
    kind: "reject" as LoaderKind,
    closeBeforeJobs: false,
    renderBeforeJobs: "",
    renderAfterJobs: "Orca: failed to load R: boom",
    initCalls: 0,
    notifyCalls: 1,
    readyCalls: 0,
  },
  {
    name: "lazy close before the job runs",
    kind: "resolve" as LoaderKind,
    closeBeforeJobs: true,
    renderBeforeJobs: "",
    renderAfterJobs: "Orca: missing or unknown View role",
    initCalls: 0,
    notifyCalls: 0,
    readyCalls: 0,
  },
])(
  "$name",
  async ({
    kind,
    closeBeforeJobs,
    renderBeforeJobs,
    renderAfterJobs,
    initCalls,
    notifyCalls,
    readyCalls,
  }) => {
    const instances: FakeRole[] = [];
    const jobs: Job[] = [];
    const cx = fakeCx(jobs);
    const view = new TestOrca(instances, loaderFor(kind, instances));
    view.init({ role: "R" }, cx as unknown as AsyncContext);
    expect(String(view.render(cx as unknown as Context))).toBe(renderBeforeJobs);
    if (closeBeforeJobs) {
      view.close(cx as unknown as AsyncContext);
    }
    for (const job of [...jobs]) {
      await job(cx);
    }
    expect(String(view.render(cx as unknown as Context))).toBe(renderAfterJobs);
    expect(instances.reduce((total, instance) => total + instance.initCalls, 0)).toBe(initCalls);
    expect(cx.notify).toHaveBeenCalledTimes(notifyCalls);
    expect(view.readyCalls).toBe(readyCalls);
  },
);

test.each([
  { kind: "eager" as LoaderKind, initInput: { role: "R" }, updatesAfterJobs: 1 },
  { kind: "resolve" as LoaderKind, initInput: { key: "next" }, updatesAfterJobs: 0 },
])(
  "update forwards to the ready role, or becomes init input while loading ($kind)",
  async ({ kind, initInput, updatesAfterJobs }) => {
    const instances: FakeRole[] = [];
    const jobs: Job[] = [];
    const cx = fakeCx(jobs);
    const view = new TestOrca(instances, loaderFor(kind, instances));
    view.init({ role: "R" }, cx as unknown as AsyncContext);
    view.update({ key: "next" });
    for (const job of [...jobs]) {
      await job(cx);
    }
    assert.equal(instances.length, 1);
    assert.deepEqual(instances[0].initInput, initInput);
    assert.equal(instances[0].updateCalls, updatesAfterJobs);
    view.update({ key: "next" });
    assert.equal(instances[0].updateCalls, updatesAfterJobs + 1);
    assert.deepEqual(instances[0].lastUpdate, { key: "next" });
  },
);

test("updates while loading keep only the latest as init input", async () => {
  const instances: FakeRole[] = [];
  const jobs: Job[] = [];
  const cx = fakeCx(jobs);
  const view = new TestOrca(instances, loaderFor("resolve", instances));
  view.init({ role: "R" }, cx as unknown as AsyncContext);
  view.update({ key: "first" });
  view.update({ key: "latest" });
  for (const job of [...jobs]) {
    await job(cx);
  }
  assert.equal(instances.length, 1);
  assert.deepEqual(instances[0].initInput, { key: "latest" });
  assert.equal(instances[0].updateCalls, 0);
});

test("update after close is ignored and a closed loading role never inits", async () => {
  const eagerInstances: FakeRole[] = [];
  const eagerCx = fakeCx([]);
  const eager = new TestOrca(eagerInstances, loaderFor("eager", eagerInstances));
  eager.init({ role: "R" }, eagerCx as unknown as AsyncContext);
  eager.close(eagerCx as unknown as AsyncContext);
  eager.update({ key: "next" });
  assert.equal(eagerInstances[0].updateCalls, 0);

  const instances: FakeRole[] = [];
  const jobs: Job[] = [];
  const cx = fakeCx(jobs);
  const view = new TestOrca(instances, loaderFor("resolve", instances));
  view.init({ role: "R" }, cx as unknown as AsyncContext);
  view.update({ key: "next" });
  view.close(cx as unknown as AsyncContext);
  for (const job of [...jobs]) {
    await job(cx);
  }
  assert.equal(instances.length, 0);
  view.update({ key: "next" });
  assert.equal(instances.length, 0);
});

test("two views sharing a lazy loader get distinct role instances", async () => {
  const instances: FakeRole[] = [];
  const loader = loaderFor("resolve", instances);
  const runView = async () => {
    const jobs: Job[] = [];
    const cx = fakeCx(jobs);
    const view = new TestOrca(instances, loader);
    view.init({ role: "R" }, cx as unknown as AsyncContext);
    for (const job of [...jobs]) {
      await job(cx);
    }
    return { view, output: String(view.render(cx as unknown as Context)) };
  };
  const first = await runView();
  const second = await runView();
  expect(instances).toHaveLength(2);
  expect(instances[0]).not.toBe(instances[1]);
  expect(first.view.readyViews[0]).toBe(instances[0]);
  expect(second.view.readyViews[0]).toBe(instances[1]);
  expect(first.output).toBe("view:R");
  expect(second.output).toBe("view:R");
});

async function flushPrefetch(): Promise<void> {
  await new Promise<void>((resolve) => setTimeout(resolve, 0));
}

test("repeated prefetch of one lazy role calls its loader once and does not init the role", async () => {
  const instances: FakeRole[] = [];
  const loader = vi.fn(loaderFor("resolve", instances) as RoleLoader);
  fakeMain.lazyRoles[MOD__AGENT_SETTINGS_ID] = loader;
  prefetchRole(MOD__AGENT_SETTINGS_ID);
  prefetchRole(MOD__AGENT_SETTINGS_ID);
  prefetchRole(MOD__AGENT_SETTINGS_ID);
  await flushPrefetch();
  expect(loader).toHaveBeenCalledTimes(1);
  expect(instances).toHaveLength(0);
});

test.each([
  { name: "eager role", role: MOD__HEADER_ID },
  { name: "role missing from the lazy table", role: MOD__CONFIRM_ID },
])("prefetching an $name is a no-op", ({ role }) => {
  const witness = vi.fn(loaderFor("resolve", []) as RoleLoader);
  fakeMain.lazyRoles[MOD__AGENT_SETTINGS_ID] = witness;
  delete fakeMain.lazyRoles[role];
  expect(() => prefetchRole(role)).not.toThrow();
  expect(witness).not.toHaveBeenCalled();
});

test.each([
  {
    name: "lazy resolves",
    kind: "resolve" as LoaderKind,
    role: MOD__TASKS_ID,
    renderAfterInit: "view:R",
    instancesAfterInit: 1,
    initCalls: 1,
  },
  {
    name: "lazy rejects",
    kind: "reject" as LoaderKind,
    role: MOD__FILES_ID,
    renderAfterInit: "Orca: failed to load R: boom",
    instancesAfterInit: 0,
    initCalls: 0,
  },
])(
  "prefetch then init ($name) re-invokes the loader and creates at most one role instance",
  async ({ kind, role, renderAfterInit, instancesAfterInit, initCalls }) => {
    const instances: FakeRole[] = [];
    const loader = vi.fn(loaderFor(kind, instances) as RoleLoader);
    fakeMain.lazyRoles[role] = loader;
    expect(() => prefetchRole(role)).not.toThrow();
    await flushPrefetch();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(instances).toHaveLength(0);
    const jobs: Job[] = [];
    const cx = fakeCx(jobs);
    const view = new TestOrca(instances, loader as RoleLoader);
    view.init({ role: "R" }, cx as unknown as AsyncContext);
    for (const job of [...jobs]) {
      await job(cx);
    }
    expect(loader).toHaveBeenCalledTimes(2);
    expect(instances).toHaveLength(instancesAfterInit);
    expect(instances.reduce((total, instance) => total + instance.initCalls, 0)).toBe(initCalls);
    expect(String(view.render(cx as unknown as Context))).toBe(renderAfterInit);
  },
);

test("a rejected prefetch is evicted so a later prefetch retries the loader", async () => {
  const instances: FakeRole[] = [];
  let calls = 0;
  const resolved: RoleLoader = () =>
    Promise.resolve({
      default: class extends FakeRole {
        constructor() {
          super(instances);
        }
      } as unknown as new () => CoreRoleView,
    });
  const loader: RoleLoader = () => {
    calls += 1;
    return calls === 1 ? Promise.reject(new Error("boom")) : resolved();
  };
  fakeMain.lazyRoles[MOD__WORKTREE_ID] = loader;
  prefetchRole(MOD__WORKTREE_ID);
  prefetchRole(MOD__WORKTREE_ID);
  await flushPrefetch();
  expect(calls).toBe(1);
  prefetchRole(MOD__WORKTREE_ID);
  await flushPrefetch();
  expect(calls).toBe(2);
  expect(instances).toHaveLength(0);
  prefetchRole(MOD__WORKTREE_ID);
  expect(calls).toBe(2);
});

test("a loader that throws synchronously does not throw or poison later prefetches", async () => {
  let calls = 0;
  const loader: RoleLoader = () => {
    calls += 1;
    if (calls === 1) throw new Error("boom");
    return Promise.resolve({
      default: class extends FakeRole {
        constructor() {
          super([]);
        }
      } as unknown as new () => CoreRoleView,
    });
  };
  fakeMain.lazyRoles[MOD__DIFF_ID] = loader;
  expect(() => prefetchRole(MOD__DIFF_ID)).not.toThrow();
  expect(calls).toBe(1);
  prefetchRole(MOD__DIFF_ID);
  await flushPrefetch();
  expect(calls).toBe(2);
});

test.each([
  { name: "header", role: MOD__HEADER_ID, timers: 1, prefetches: 1 },
  { name: "non-header", role: MOD__CONFIRM_ID, timers: 0, prefetches: 0 },
])(
  "idle new tab menu prefetch is scheduled only for the $name role",
  ({ role, timers, prefetches }) => {
    prefetchMock.prefetchNewTabMenu.mockClear();
    class RoleOrca extends TestOrca {
      protected override resolveRole(): CoreRole {
        return role;
      }
    }
    const cx = fakeCx([]);
    const view = new RoleOrca([], undefined);
    view.init({ role }, cx as unknown as AsyncContext);
    expect(cx.timers).toHaveLength(timers);
    expect(prefetchMock.prefetchNewTabMenu).not.toHaveBeenCalled();
    for (const timer of cx.timers) {
      expect(timer.ms).toBe(NEW_TAB_MENU__IDLE_PREFETCH_DELAY_MS);
      timer.cb(cx);
    }
    expect(prefetchMock.prefetchNewTabMenu).toHaveBeenCalledTimes(prefetches);
  },
);

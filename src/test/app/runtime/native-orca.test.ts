import assert from "node:assert/strict";
import { expect, test, vi } from "vite-plus/test";
import type { AsyncContext, Context } from "gpui-kit";
import Orca, { type CoreRoleView, type RoleLoader } from "@/app/runtime/native-orca";
import type { CoreRole } from "@/settings/definitions/core-mod-roles";

type Job = (cx: FakeCx) => unknown;

type FakeCx = {
  notify: ReturnType<typeof vi.fn>;
  spawn: (job: Job) => number;
  focus_handle: () => { focus: () => void };
};

function fakeCx(jobs: Job[]): FakeCx {
  return {
    notify: vi.fn(),
    spawn: (job) => jobs.push(job),
    focus_handle: () => ({ focus() {} }),
  };
}

class FakeRole {
  initCalls = 0;
  updateCalls = 0;
  lastUpdate: unknown;

  constructor(instances: FakeRole[]) {
    instances.push(this);
  }

  init(): void {
    this.initCalls += 1;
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
  { kind: "eager" as LoaderKind, beforeJobs: 1 },
  { kind: "resolve" as LoaderKind, beforeJobs: 0 },
])("update forwards to the ready role only ($kind)", async ({ kind, beforeJobs }) => {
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
  assert.equal(instances[0].updateCalls, beforeJobs);
  view.update({ key: "next" });
  assert.equal(instances[0].updateCalls, beforeJobs + 1);
  assert.deepEqual(instances[0].lastUpdate, { key: "next" });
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

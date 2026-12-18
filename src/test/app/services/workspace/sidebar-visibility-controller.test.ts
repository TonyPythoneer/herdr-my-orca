import { expect, it } from "vite-plus/test";
import type { AsyncContext } from "@/test/stubs/gpui-kit";
import {
  SidebarVisibilityController,
  type SidebarVisibilityEnv,
} from "@/app/services/workspace/sidebar-visibility-controller";
import type { LayoutNode } from "@/app/models/layout";

function rig(hidden: boolean) {
  const node: LayoutNode = {
    id: "left-sidebar",
    hidden,
    size: { px: hidden ? 1 : 259 },
  } as LayoutNode;
  const log: unknown[][] = [];
  const shared: unknown[] = [];
  const env: SidebarVisibilityEnv = {
    run: (name, args) => {
      log.push([name, args]);
      const a = args as { px?: number };
      if (name === "layout.hide") node.hidden = true;
      if (name === "layout.show") node.hidden = false;
      if (name === "layout.resize" && a.px !== undefined) node.size = { px: a.px } as never;
      return undefined;
    },
    find: () => node,
    layout: () => node,
    props: () => ({}),
    zoom: () => 1,
    write: async () => undefined,
    pin: () => {},
    release: () => {},
  };
  const jobs: Array<(cx: AsyncContext) => unknown> = [];
  let now = 0;
  const cx = {
    sleep: async (ms: number) => {
      now += ms;
    },
    notify: () => {},
    spawn: (job: (cx: AsyncContext) => unknown) => jobs.push(job),
  } as unknown as AsyncContext;
  const panel = new SidebarVisibilityController({
    id: "left-sidebar",
    defaultOpen: 259,
    measure: "measureSidebar",
    after: (target) => shared.push(target === 0),
  });
  return { panel, env, cx, jobs, log, shared, node, clock: () => now };
}

it("a stepped collapse shrinks the width, hides the node, restores the open width and publishes", async () => {
  const t = rig(false);
  const realNow = Date.now;
  let fake = 1_000;
  Date.now = () => (fake += 200);
  try {
    t.panel.moveStepped(t.cx, t.env, { open: 259, target: 0, from: 1 });
    expect(t.panel.busy).toBe(true);
    await t.jobs[0](t.cx);
  } finally {
    Date.now = realNow;
  }
  const names = t.log.map(([name]) => name);
  expect(names.at(-2)).toBe("layout.hide");
  expect(t.log.at(-1)).toEqual(["layout.resize", { id: "left-sidebar", px: 259 }]);
  expect(t.shared).toEqual([true]);
  expect(t.panel.busy).toBe(false);
});

it("a stepped expand from hidden resizes to one pixel, shows, then grows without publishing early", async () => {
  const t = rig(true);
  const realNow = Date.now;
  let fake = 1_000;
  Date.now = () => (fake += 200);
  try {
    t.panel.moveStepped(t.cx, t.env, { open: 259, target: 1, from: 0 });
    await t.jobs[0](t.cx);
  } finally {
    Date.now = realNow;
  }
  expect(t.log.slice(0, 2)).toEqual([
    ["layout.resize", { id: "left-sidebar", px: 1 }],
    ["layout.show", { id: "left-sidebar" }],
  ]);
  expect(t.shared).toEqual([false]);
});

it("a stale stepped motion stops quietly when a newer move started", async () => {
  const t = rig(false);
  t.panel.moveStepped(t.cx, t.env, { open: 259, target: 0, from: 1 });
  t.panel.token++;
  await t.jobs[0](t.cx);
  expect(t.log).toEqual([]);
  expect(t.shared).toEqual([]);
});

it.each([{ failOn: "layout.resize" }, { failOn: "layout.hide" }])(
  "a stepped move clears busy when $failOn throws and can retry",
  async ({ failOn }) => {
    const t = rig(false);
    const originalRun = t.env.run;
    let failing = true;
    t.env.run = (name, args) => {
      if (failing && name === failOn) throw new Error(`${failOn} exploded`);
      return originalRun(name, args);
    };
    const realNow = Date.now;
    let fake = 1_000;
    Date.now = () => (fake += 200);
    try {
      t.panel.moveStepped(t.cx, t.env, { open: 259, target: 0, from: 1 });
      await t.jobs[0](t.cx);
      expect(t.panel.busy).toBe(false);
      failing = false;
      t.node.hidden = false;
      t.panel.moveStepped(t.cx, t.env, { open: 259, target: 0, from: 1 });
      await t.jobs[1](t.cx);
      expect(t.panel.busy).toBe(false);
      expect(t.shared.at(-1)).toBe(true);
    } finally {
      Date.now = realNow;
    }
  },
);

it("the clock driven toggle publishes through the same after hook", () => {
  const t = rig(false);
  t.panel.toggle(t.cx, t.env);
  expect(t.panel.busy).toBe(true);
  expect(t.panel.goal).toBe(0);
  expect(t.jobs).toHaveLength(1);
});

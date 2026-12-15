import { afterEach, expect, it } from "vite-plus/test";
import type { AsyncContext } from "@/test/stubs/gpui-kit";
import {
  SidebarVisibilityController,
  type SidebarVisibilityEnv,
} from "@/app/services/workspace/sidebar-visibility-controller";
import type { LayoutNode } from "@/app/models/layout";

type RigOptions = {
  hidden?: boolean;
  props?: Record<string, unknown>;
  zoom?: number;
  pin?: (open: number, wasHidden: boolean) => number | null;
  after?: (target: number) => void;
  onRun?: (name: string, args: unknown) => void;
  onSleep?: (ms: number, clock: () => number) => void;
  write?: (path: string, text: string) => Promise<unknown>;
  specPin?: boolean;
};

const nativeNow = Date.now;

afterEach(() => {
  Date.now = nativeNow;
});

function rig(options: RigOptions = {}) {
  const node: LayoutNode = {
    id: "left-sidebar",
    hidden: options.hidden ?? false,
    size: { px: options.hidden ? 1 : 259 },
  } as LayoutNode;
  const log: unknown[][] = [];
  const written: Array<{ path: string; text: string }> = [];
  const pinned: number[] = [];
  const released: number[] = [];
  const env: SidebarVisibilityEnv = {
    run: (name, args) => {
      log.push([name, args]);
      const a = args as { px?: number };
      if (name === "layout.hide") node.hidden = true;
      if (name === "layout.show") node.hidden = false;
      if (name === "layout.resize" && a.px !== undefined) node.size = { px: a.px } as never;
      options.onRun?.(name, args);
      return undefined;
    },
    find: () => node,
    layout: () => node,
    props: () => options.props,
    zoom: () => options.zoom ?? 1,
    write: options.write ?? (async () => undefined),
    pin: (px) => {
      pinned.push(px);
    },
    release: () => {
      released.push(1);
    },
  };
  const jobs: Array<(cx: AsyncContext) => unknown> = [];
  let now = 0;
  const base = nativeNow();
  Date.now = () => base + now;
  const cx = {
    sleep: async (ms: number) => {
      now += ms;
      options.onSleep?.(ms, () => now);
    },
    notify: () => {},
    spawn: (job: (cx: AsyncContext) => unknown) => jobs.push(job),
  } as unknown as AsyncContext;
  const spec: ConstructorParameters<typeof SidebarVisibilityController>[0] = {
    id: "left-sidebar",
    defaultOpen: 259,
    measure: "measureSidebar",
  };
  if (options.specPin) spec.pin = options.pin;
  if (options.after) spec.after = options.after;
  if (options.pin && !options.specPin) {
    // exercise the default pin fallback through the constructor default
  }
  const panel = new SidebarVisibilityController(spec);
  return { panel, env, cx, jobs, log, node, written, pinned, released, clock: () => now };
}

it("a clock-driven expand from hidden resizes to one pixel, shows and grows to full width", async () => {
  const t = rig({ hidden: true });
  t.panel.toggle(t.cx, t.env);
  expect(t.panel.goal).toBe(1);
  await t.jobs[0](t.cx);
  expect(t.log.slice(0, 2)).toEqual([
    ["layout.resize", { id: "left-sidebar", px: 1 }],
    ["layout.show", { id: "left-sidebar" }],
  ]);
  await t.jobs[1](t.cx);
  await t.jobs.at(-1)?.(t.cx);
  expect(t.panel.busy).toBe(false);
  expect(t.log.at(-1)).toEqual(["layout.resize", { id: "left-sidebar", px: 259 }]);
  expect(t.released).toHaveLength(1);
});

it("a busy toggle inverts the pending goal and orphans the earlier job", async () => {
  const t = rig({ hidden: false });
  t.panel.toggle(t.cx, t.env);
  expect(t.panel.nextGoal(t.node)).toBe(1);
  t.panel.toggle(t.cx, t.env);
  expect(t.panel.goal).toBe(1);
  await t.jobs[0](t.cx);
  expect(t.log).toEqual([]);
});

it("a stale token during prepare stops before showing the sidebar", async () => {
  const t = rig({
    hidden: true,
    onSleep: (_ms, clock) => {
      if (clock() > 0) t.panel.token++;
    },
  });
  t.panel.toggle(t.cx, t.env);
  await t.jobs[0](t.cx);
  expect(t.jobs).toHaveLength(1);
  expect(t.panel.active).toBe(false);
});

it("a stale token during show stabilization stops the prepare", async () => {
  let fired = 0;
  const t = rig({
    hidden: true,
    onSleep: () => {
      fired++;
      if (fired === 3) t.panel.token++;
    },
  });
  t.panel.toggle(t.cx, t.env);
  await t.jobs[0](t.cx);
  expect(t.jobs).toHaveLength(1);
});

it("a clock-driven collapse hides the node and restores the open width", async () => {
  const t = rig({ hidden: false });
  t.panel.toggle(t.cx, t.env);
  expect(t.panel.goal).toBe(0);
  await t.jobs[0](t.cx);
  await t.jobs[1](t.cx);
  await t.jobs.at(-1)?.(t.cx);
  expect(t.panel.busy).toBe(false);
  expect(t.log.at(-1)).toEqual(["layout.resize", { id: "left-sidebar", px: 259 }]);
  expect(t.node.hidden).toBe(true);
});

it("a configured pin holds the width through the move", async () => {
  const t = rig({ hidden: false, specPin: true, pin: () => 120 });
  t.panel.toggle(t.cx, t.env);
  await t.jobs[0](t.cx);
  expect(t.pinned).toEqual([120]);
  await t.jobs[1](t.cx);
  await t.jobs.at(-1)?.(t.cx);
  expect(t.panel.busy).toBe(false);
});

it("the default pin and after hooks keep the move silent", async () => {
  const t = rig({ hidden: false });
  t.panel.toggle(t.cx, t.env);
  await t.jobs[0](t.cx);
  expect(t.pinned).toEqual([]);
  await t.jobs[1](t.cx);
  await t.jobs.at(-1)?.(t.cx);
  expect(t.panel.busy).toBe(false);
});

it("a stale finish leaves the move busy", async () => {
  const t = rig({ hidden: false });
  t.panel.toggle(t.cx, t.env);
  await t.jobs[0](t.cx);
  await t.jobs[1](t.cx);
  t.panel.token++;
  const finish = t.jobs.at(-1);
  await finish?.(t.cx);
  expect(t.panel.busy).toBe(true);
  expect(t.released).toEqual([]);
});

it("a hidden node during stepping is shown again by the size step", async () => {
  let hiddenDuringStep = false;
  const t = rig({
    hidden: true,
    onRun: (name) => {
      if (name === "layout.resize" && !hiddenDuringStep) {
        hiddenDuringStep = true;
        t.node.hidden = true;
      }
    },
  });
  t.panel.moveStepped(t.cx, t.env, { open: 259, target: 1, from: 0 });
  await t.jobs[0](t.cx);
  expect(t.log.some(([name]) => name === "layout.show")).toBe(true);
});

it("a stepped motion stops when the token turns stale mid-hide", async () => {
  let sleeps = 0;
  const t = rig({
    hidden: false,
    onSleep: () => {
      sleeps++;
      if (sleeps >= 2) t.panel.token++;
    },
  });
  t.panel.moveStepped(t.cx, t.env, { open: 259, target: 0, from: 1 });
  await t.jobs[0](t.cx);
  expect(t.panel.busy).toBe(true);
  expect(t.log.some(([name]) => name === "layout.hide")).toBe(false);
});

it("a stepped collapse with a finish callback resizes back and calls it", async () => {
  let finished = 0;
  const t = rig({ hidden: false });
  t.panel.moveStepped(t.cx, t.env, { open: 259, target: 0, from: 1 }, () => {
    finished++;
  });
  await t.jobs[0](t.cx);
  expect(finished).toBe(1);
  expect(t.panel.busy).toBe(false);
  expect(t.log.at(-1)).toEqual(["layout.resize", { id: "left-sidebar", px: 259 }]);
});

it("stepped samples are published through the writer", async () => {
  const written: Array<{ path: string; text: string }> = [];
  const t = rig({
    hidden: false,
    props: { measureSidebar: true },
    write: async (path, text) => {
      written.push({ path, text });
      return undefined;
    },
  });
  t.panel.moveStepped(t.cx, t.env, { open: 259, target: 0, from: 1 });
  await t.jobs[0](t.cx);
  expect(written.some((entry) => entry.path.startsWith("/tmp/sidebar-motion-"))).toBe(true);
});

it("a failing sample writer is ignored", async () => {
  const t = rig({
    hidden: false,
    props: { measureSidebar: true },
    write: async () => {
      throw new Error("tmpfs full");
    },
  });
  t.panel.moveStepped(t.cx, t.env, { open: 259, target: 0, from: 1 });
  await t.jobs[0](t.cx);
  expect(t.panel.busy).toBe(false);
});

it("a failing clock-driven sample writer is ignored", async () => {
  const t = rig({
    hidden: false,
    props: { measureSidebar: true },
    write: async () => {
      throw new Error("tmpfs full");
    },
  });
  t.panel.toggle(t.cx, t.env);
  await t.jobs[0](t.cx);
  await t.jobs[1](t.cx);
  await t.jobs.at(-1)?.(t.cx);
  expect(t.panel.busy).toBe(false);
});

it("a zoomed step keeps the physical width inside bounds", async () => {
  const t = rig({ hidden: true, zoom: 2 });
  t.panel.toggle(t.cx, t.env);
  await t.jobs[0](t.cx);
  await t.jobs[1](t.cx);
  await t.jobs.at(-1)?.(t.cx);
  const widths = t.log
    .filter(([name]) => name === "layout.resize")
    .map(([, args]) => (args as { px: number }).px);
  expect(Math.max(...widths)).toBeLessThanOrEqual(259 * 2);
  expect(t.panel.busy).toBe(false);
});

it("a size call without a measured width falls back to the target", async () => {
  const t = rig({ hidden: true });
  t.panel.busy = true;
  t.panel.active = true;
  t.panel.goal = 1;
  t.panel.openPx = 259;
  t.node.size = undefined as never;
  t.panel.stepByTimer(t.cx, t.env, t.panel.token, 1, 259);
  expect(t.jobs).toHaveLength(1);
});

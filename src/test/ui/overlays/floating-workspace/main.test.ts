import { APP_PREFIX } from "@/config/definitions/app";
import { afterEach, beforeEach, it, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { duplicateRecordedIds } from "@/test/ui/components/recorded-ids";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { handler } from "@/test/support/agent-config-test-host";
import type { Context } from "@/test/stubs/gpui-kit";
import { byId, calls, children, clickRecorded, type Builder } from "@/test/stubs/gpui-recording";
import { FLOAT_WORKSPACE__START_AGENT_BUTTON_ID } from "@/config/definitions/ui-ids/float-workspace-ids";

type TestState = {
  log: unknown[][];
  agents: Array<Record<string, unknown>>;
  keys: Array<{ action: string; keys: string }>;
  spaces: Array<{ id: string; active?: boolean; folder?: string }>;
  layout: { id: string; children: Array<{ id: string; hidden?: boolean }> };
  shared: Record<string, unknown>;
  viewport: { width: number; height: number };
  theme: Record<string, string>;
};
const state = vi.hoisted((): TestState => ({
  log: [],
  agents: [],
  keys: [],
  spaces: [],
  layout: { id: "root", children: [{ id: "bottom-floating-workspace" }] },
  shared: {},
  viewport: { width: 1400, height: 900 },
  theme: {},
}));

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    View: class {},
    div: () => recordedElement("div"),
    svg: () => recordedElement("svg"),
    image: () => recordedElement("image"),
  };
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { recordedElement } = await import("@/test/stubs/gpui-recording");
  return {
    v_flex: () => recordedElement("v_flex"),
    h_flex: () => recordedElement("h_flex"),
    Button: { new: (id: string) => recordedElement("Button").id(id) },
  };
});
vi.mock("@/test/stubs/herdr.ts", () => ({
  agents: () => state.agents,
  keys: () => state.keys,
  props: () => null,
  shared: (key: string) => state.shared[key],
  run: (...args: unknown[]) => {
    state.log.push(["run", ...args]);
  },
  theme: () => state.theme,
  nextCommand: () => new Promise(() => {}),
  setShared: (...args: unknown[]) => {
    state.log.push(["setShared", ...args]);
    if (typeof args[0] === "string") state.shared[args[0]] = args[1];
  },
  openOverlay: (...args: unknown[]) => {
    state.log.push(["open", ...args]);
  },
  spaces: () => state.spaces,
  layout: () => state.layout,
}));
vi.stubGlobal("window", { viewport_size: () => state.viewport });

beforeEach(() => {
  setAgentConfigRuntime({ key: "floating-workspace", argv: [] });
});

afterEach(() => {
  clearAgentConfigRuntime();
});

import Workspace from "@/ui/overlays/floating-workspace/native-floating-workspace";

function nodes(root: Builder): Builder[] {
  return [root, ...children(root).flatMap(nodes)];
}

function treeOf(value: unknown): Builder {
  const tree = value as Builder;
  assert.ok(tree.__node);
  assert.deepEqual(duplicateRecordedIds(tree), []);
  return tree;
}

function click(node: Builder, cx: Context): void {
  const id = calls(node, "id")[0]?.[0];
  const fn = handler(id as string, "on_click");
  assert.ok(fn, String(id));
  clickRecorded(node, {}, cx);
  assert.ok(fn);
}

let tick: ((tickCx: Context) => void) | undefined;

function setup(spaces: typeof state.spaces = []): {
  view: Workspace;
  cx: Context;
  log: unknown[][];
} {
  state.log = [];
  state.agents = [];
  state.keys = [];
  state.spaces = spaces;
  state.layout = { id: "root", children: [{ id: "bottom-floating-workspace" }] };
  state.shared = { "projects.catalog.v1": [{ folder: "/proj", machine: null }] };
  state.theme = {};
  const cx = {
    notify: () => state.log.push(["notify"]),
    spawn: () => {},
    timer: {
      every: (_ms: number, fn: (tickCx: Context) => void) => {
        tick = fn;
      },
    },
  } as unknown as Context;
  const view = new Workspace();
  view.init({}, cx);
  return { view, cx, log: state.log };
}

function setTrackedAgents(agents: Array<Record<string, unknown>>): void {
  state.spaces = [{ id: "project", folder: "/proj" }];
  state.agents = agents.map((agent) => ({ ...agent, space: "project" }));
}

it("every control of an open panel does its one job and hides the panel where it should", () => {
  const { view, cx, log } = setup([{ id: "s1", active: true, folder: "/proj" }]);
  view.open = true;
  const controls = treeOf(view.render());
  click(byId(controls, "orca-float-new"), cx);
  assert.deepEqual(log.splice(0), [
    ["run", "tab.new", { space: "s1", folder: "/proj" }],
    ["setShared", `${APP_PREFIX}-floating-workspace.open`, false],
    ["setShared", `${APP_PREFIX}-floating-workspace.attention`, false],
    ["notify"],
  ]);
  view.open = true;
  click(byId(controls, "orca-float-minimize"), cx);
  assert.equal(view.open, false);
  view.open = true;
  click(byId(controls, "float-workspace--hide-button"), cx);
  assert.equal(view.open, false);
  view.open = true;
  log.length = 0;
  click(byId(controls, FLOAT_WORKSPACE__START_AGENT_BUTTON_ID), cx);
  assert.deepEqual(log, [
    ["open", { mod: `${APP_PREFIX}-new-tab-menu`, kind: "window", frame: "none", width: 288 }],
  ]);
  assert.equal(view.open, true);
});

it("new terminal opens a bare tab without an active folder", () => {
  const none = setup([]);
  none.view.open = true;
  click(byId(treeOf(none.view.render()), "orca-float-new"), none.cx);
  assert.deepEqual(none.log[0], ["run", "tab.new", {}]);
  const bare = setup([{ id: "s2", active: true }]);
  bare.view.open = true;
  click(byId(treeOf(bare.view.render()), "orca-float-new"), bare.cx);
  assert.deepEqual(bare.log[0], ["run", "tab.new", { space: "s2" }]);
});

it("an agent row focuses that agent and a closed panel draws nothing", () => {
  const { view, cx, log } = setup();
  assert.deepEqual(calls(treeOf(view.render()), "child"), []);
  view.open = true;
  setTrackedAgents([
    {
      address: "t1",
      status: "idle",
      app: "codex",
      program: {},
      title: "",
      space_name: "",
      space: "",
      tab_name: "",
      tab_index: 0,
    },
  ]);
  click(byId(treeOf(view.render()), "float-workspace--agent-t1"), cx);
  assert.deepEqual(log.at(-1), ["run", "agent.focus", { terminal: "t1" }]);
  view.setOpen(true, cx);
  assert.equal(log.filter(([kind]) => kind === "notify").length, 0);
  view.setOpen(false);
  assert.equal(view.open, false);
});

it("publishing writes only a change in visibility or attention", () => {
  const { view, log } = setup();
  view.publish();
  assert.deepEqual(log.splice(0), [
    ["setShared", `${APP_PREFIX}-floating-workspace.open`, false],
    ["setShared", `${APP_PREFIX}-floating-workspace.attention`, false],
  ]);
  view.publish();
  assert.deepEqual(log, []);
  setTrackedAgents([{ address: "a", status: "blocked" }]);
  view.publish();
  assert.deepEqual(log, [
    ["setShared", `${APP_PREFIX}-floating-workspace.open`, false],
    ["setShared", `${APP_PREFIX}-floating-workspace.attention`, true],
  ]);
});

function colorArgs(root: Builder, method: string): unknown[] {
  return nodes(root).flatMap((n) => calls(n, method).map(([value]) => value));
}

it("the poll timer publishes and repaints only when the agent list changes", () => {
  const { cx, log } = setup();
  assert.ok(tick);
  tick(cx);
  assert.deepEqual(log.splice(0), [
    ["setShared", `${APP_PREFIX}-floating-workspace.open`, false],
    ["setShared", `${APP_PREFIX}-floating-workspace.attention`, false],
  ]);
  tick(cx);
  assert.deepEqual(log, []);
  setTrackedAgents([{ address: "a", status: "working" }]);
  tick(cx);
  assert.deepEqual(log.splice(0), [["notify"]]);
  setTrackedAgents([{ address: "a", status: "blocked" }]);
  tick(cx);
  assert.deepEqual(log, [
    ["setShared", `${APP_PREFIX}-floating-workspace.open`, false],
    ["setShared", `${APP_PREFIX}-floating-workspace.attention`, true],
    ["notify"],
  ]);
});

it("each agent state draws its dot and each mark path draws its own mark", () => {
  const { view } = setup();
  view.open = true;
  setTrackedAgents([
    { address: "w", status: "working", app: "claude", program: {}, title: "w" },
    { address: "b", status: "blocked", app: "aider", program: {}, title: "b" },
    { address: "d", status: "done", app: "omp", program: {}, title: "d" },
    { address: "p", status: "idle", app: "", program: { icon: "x.svg", tint: true }, title: "p" },
    { address: "n", status: "idle", app: "", program: { icon: "y.png", tint: false }, title: "n" },
    { address: "q", status: "idle", app: "", program: {}, title: "q" },
  ]);
  const root = treeOf(view.render());
  const kinds = (address: string): string[] =>
    nodes(byId(root, `float-workspace--agent-${address}`)).map((n) => n.name);
  assert.ok(kinds("w").includes("svg"));
  assert.ok(kinds("b").includes("svg"));
  assert.ok(kinds("d").includes("image"));
  assert.ok(kinds("p").includes("svg"));
  assert.ok(kinds("n").includes("image"));
  assert.ok(!kinds("q").includes("image"));
  assert.ok(!kinds("q").includes("svg"));
});

it("a theme token reaches the panel unchanged, even when missing or not #-prefixed", () => {
  const { view } = setup();
  state.theme = { foreground: "red", idle: "oklch(0.5 0 0)" };
  view.open = true;
  state.spaces = [{ id: "project", folder: "/proj" }];
  setTrackedAgents([
    {
      address: "t1",
      status: "idle",
      app: "codex",
      program: {},
      title: "",
      space_name: "",
      space: "",
      tab_name: "",
      tab_index: 0,
    },
  ]);
  const root = treeOf(view.render());
  assert.ok(colorArgs(root, "text_color").includes("red"));
  assert.ok(!colorArgs(root, "border_color").some((value) => value !== undefined));
  assert.ok(colorArgs(root, "bg").includes("oklch(0.5 0 0)66"));
  assert.ok(colorArgs(root, "bg").includes("undefined99"));
  assert.ok(!colorArgs(root, "text_color").includes("#808080"));
});

import { APP_PREFIX } from "@/settings/definitions/app";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import type MenuClass from "@/app/overlays/new-tab-menu/NewTabMenu.herdr";
import type { AgentRow } from "@/app/overlays/new-tab-menu/rows";
import { AGENT_BAR_CACHE_KEY } from "@/app/stores/agent/agent-bar-cache";
import { resetAgentCatalog } from "@/app/overlays/new-tab-menu/new-tab-menu-agent-catalog";

type Fn = (...args: unknown[]) => unknown;
type Rec = { n: string; a: unknown[]; c: unknown[] };
type Pair = [string, Fn];
type Effects = unknown[][];
type Cx = {
  notify(): void;
  spawn(job: Job): void;
  focus_handle(): { focus(): void };
  timer: { after(ms: number, fn: () => void): void };
};
type Job = (cx: Cx) => unknown;
type Menu = InstanceType<typeof MenuClass>;
type Row = ReturnType<Menu["list"]>[number];
type Size = { width: number; height: number };
type Host = {
  spaces: Record<string, unknown>[];
  panes: Record<string, unknown>[];
  known: unknown;
  shared: Record<string, unknown>;
  files?: Record<string, unknown>;
  ls?: Record<string, string>;
  exec?: Record<string, unknown>;
  mac?: boolean;
  viewports?: Size[];
  viewport?: Size;
  checking?: boolean;
  picked?: string;
  typed?: string;
};
type World = {
  host: Host;
  effects: Effects;
  shared: Map<string, unknown>;
  ls: Map<string, string>;
  opened: number;
  inputHandlers: Record<string, Fn>;
  handlers: Pair[];
  input: {
    on(event: string, fn: Fn): void;
    value(): string;
    set_value(value: unknown): void;
    focus(): void;
  };
};
type Opened = {
  menu: Menu;
  cx: Cx;
  handlers: Pair[];
  jobs: Job[];
  timers: [number, () => void][];
  inputHandlers: Record<string, Fn>;
  shared: Map<string, unknown>;
};

const live = vi.hoisted(() => ({ world: null as World | null }));

const rig = vi.hoisted(() => {
  const current = (): World => {
    if (!live.world) throw new Error("no menu is running");
    return live.world;
  };
  const replacer = (k: string, v: unknown): unknown => {
    if (typeof v === "function") return "fn";
    if (k === "at" && typeof v === "number" && v > 1e12) return "<now>";
    return v;
  };
  const plain = (x: unknown): unknown => JSON.parse(JSON.stringify(x, replacer));
  const log = (name: string, ...args: unknown[]): void => {
    current().effects.push([name, ...(plain(args) as unknown[])]);
  };
  const fail = (value: unknown): unknown => {
    if (value instanceof Error) throw value;
    return value;
  };
  return { current, plain, log, fail };
});

const recorder = vi.hoisted(() => {
  const cleanse = (a: unknown): unknown => {
    const node = (a as { __node?: Rec } | null | undefined)?.__node;
    if (node) return node;
    if (Array.isArray(a)) return a.map(cleanse);
    if (typeof a === "function") return "fn";
    if (a && typeof a === "object")
      return Object.fromEntries(Object.entries(a).map(([k, v]) => [k, cleanse(v)]));
    return a;
  };
  type El = { __node: Rec } & Record<string, (...args: unknown[]) => El>;
  const wired = new WeakMap<Rec, Map<string, Fn>>();
  const node = (name: string, args: unknown[]): El => {
    const rec: Rec = { n: name, a: args.map(cleanse), c: [] };
    const proxy: El = new Proxy({} as El, {
      get(_target, key) {
        if (key === "__node") return rec;
        if (typeof key === "symbol") return undefined;
        return (...values: unknown[]) => {
          if (key === "when") {
            if (values[0]) {
              const result = (values[1] as (builder: El) => unknown)(proxy);
              if (result !== proxy) rec.c.push(["when", cleanse(result)]);
            }
            return proxy;
          }
          if (key === "hover") {
            const inner = node("hover", []);
            (values[0] as (builder: El) => unknown)(inner);
            rec.c.push(["hover", inner.__node]);
            return proxy;
          }
          if (key.startsWith("on_")) {
            live.world?.handlers.push([key, values[0] as Fn]);
            const own = wired.get(rec) ?? new Map<string, Fn>();
            own.set(key, values[0] as Fn);
            wired.set(rec, own);
          }
          rec.c.push([key, values.map(cleanse)]);
          return proxy;
        };
      },
    });
    return proxy;
  };
  const el =
    (name: string) =>
    (...args: unknown[]) =>
      node(name, args);
  return { node, el, wired };
});

vi.mock("@/test/stubs/gpui-kit.ts", () => ({
  View: class {},
  div: recorder.el("div"),
  svg: recorder.el("svg"),
  image: recorder.el("image"),
}));

vi.mock("@/test/stubs/gpui-base.ts", () => ({
  v_flex: recorder.el("v_flex"),
  h_flex: recorder.el("h_flex"),
  InputState: { new: () => rig.current().input },
  Input: { new: (...args: unknown[]) => recorder.node("Input.new", args) },
  HoverCard: { new: (id: unknown) => recorder.node("HoverCard.new", [id]) },
}));

vi.mock("@/test/stubs/herdr.ts", () => {
  const theme = {
    popover: "pop",
    foreground: "fg",
    selected: "sel",
    muted: "mu",
    dim: "dim",
    border: "bd",
    ring: "rg",
    input: "in",
    hover: "hv",
  };
  const keys = [
    { section: "global", action: `${APP_PREFIX}-header.new-tab`, keys: "ctrl-shift-t" },
  ];
  const runExec = async (command: string, args?: string[]) => {
    const w = rig.current();
    rig.log("exec", command, args);
    const spec = w.host.exec ?? {};
    if (command === "zsh") {
      if (spec.freebuff === "throws") throw new Error("no zsh");
      return { code: spec.freebuff ? 0 : 1, stdout: "" };
    }
    const out = rig.fail(spec[command]);
    return { code: 0, stdout: typeof out === "string" ? out : "" };
  };
  return {
    checking: () => Boolean(rig.current().host.checking),
    theme: () => theme,
    spaces: () => rig.current().host.spaces,
    focused: () => null,
    panes: () => rig.current().host.panes,
    props: () => ({ overlay: "menu" }),
    keys: () => keys,
    window: () => ({ platform: rig.current().host.mac ? "macos" : "linux" }),
    appHome: () => "/home/app",
    home: () => "/home",
    shared: (key: string) => rig.current().shared.get(key),
    setShared: (key: string, value: unknown) => {
      rig.current().shared.set(key, value);

      if (key !== AGENT_BAR_CACHE_KEY) rig.log("setShared", key, value);
    },
    readTextFile: async (path: string) => rig.fail(rig.current().host.files?.[path]),
    exec: async (command: string, args?: string[]) => runExec(command, args),
    knownAgents: async (opts: unknown) => {
      rig.log("knownAgents", opts);
      return rig.fail(rig.current().host.known);
    },
    run: (...args: unknown[]) => rig.log("run", ...args),
    closeOverlay: (id: unknown) => rig.log("closeOverlay", id),
    openOverlay: (spec: unknown) => {
      rig.log("openOverlay", spec);
      return `pop${++rig.current().opened}`;
    },
    pickFolder: async (opts: unknown) => {
      rig.log("pickFolder", opts);
      return rig.current().host.picked === undefined ? "/picked" : rig.current().host.picked;
    },
  };
});

const { plain } = rig;

const NOW = Date.now();
const agent = (key: string, more: Record<string, unknown> = {}) => ({
  key,
  name: key[0].toUpperCase() + key.slice(1),
  installed: true,
  run: [key],
  icon: `/i/${key}.svg`,
  ...more,
});
const ALL = [
  "claude",
  "codex",
  "gemini",
  "grok",
  "omp",
  "antigravity",
  "kimi",
  "pi",
  "opencode",
  "notofficial",
].map((k) => agent(k, k === "kimi" ? { tint: true } : {}));
const space = (more: Record<string, unknown> = {}) => ({
  id: "s1",
  active: true,
  folder: "/repo",
  machine: null,
  ...more,
});
const OMP = JSON.stringify({
  models: [
    { selector: "p/a", name: "A" },
    { provider: "q", id: "b" },
    { id: "default" },
    null,
    { name: "x" },
  ],
});
const AGY = "fetching\nslug-a\tLabel A\nslug-b\t \n\nslug-c\tLabel C\n";

const HOSTS: Record<string, Host> = {
  "local, fresh inventory, freebuff on": {
    spaces: [space()],
    panes: [{ pane: "p1", focused: true, cwd: "/repo/sub" }],
    known: ALL.map((a) => ({ ...a, installed: a.key !== "grok" })),
    shared: {
      "agent-manager.inventory": {
        at: NOW,
        agents: ALL.map((a) => ({
          ...a,
          run: a.key === "claude" ? ["/c/claude", "--x"] : a.run,
        })),
        disabled: ["pi"],
        freebuff: true,
      },
    },
    exec: { omp: OMP, agy: AGY, freebuff: true },
    mac: true,
    viewports: [
      { width: 1200, height: 800 },
      { width: 700, height: 600 },
      { width: 330, height: 300 },
    ],
  },
  "local, probes only, manager file and overrides": {
    spaces: [space({ folder: undefined })],
    panes: [],
    known: ALL.slice(0, 7).map((a, i) => ({ ...a, installed: i !== 2 })),
    shared: {},
    files: {
      "/home/app/agent-manager.json": '{"disabled":["codex",3]}',
      "/home/app/programs.json": JSON.stringify({
        programs: {
          claude: { run: ["claude", "--prog"] },
          codex: { run: [] },
          kimi: { run: [1] },
        },
      }),
    },
    exec: { omp: "no json", agy: new Error("missing"), freebuff: true },
  },
  "local, programs.json is not json": {
    spaces: [space()],
    panes: [{ pane: "p1", cwd: "/w" }],
    known: ALL.slice(0, 3),
    shared: {},
    files: { "/home/app/programs.json": "{", "/home/app/agent-manager.json": "{" },
    exec: { freebuff: "throws" },
    ls: {
      "new-menu.models.v1": JSON.stringify({
        omp: { at: NOW, models: [{ id: "cached", label: "Cached" }] },
        antigravity: { at: 1, models: [{ id: "old", label: "Old" }] },
      }),
    },
  },
  "local, nothing installed, no freebuff": {
    spaces: [space()],
    panes: [],
    known: ALL.map((a) => ({ ...a, installed: false })),
    shared: {},
    exec: { freebuff: false },
  },
  "local, catalog fails": {
    spaces: [space()],
    panes: [],
    known: new Error("down"),
    shared: {},
    exec: { freebuff: false },
    files: { "/home/app/agent-manager.json": new Error("denied") },
  },
  "local, catalog fails after an inventory": {
    spaces: [space()],
    panes: [],
    known: new Error("down"),
    shared: {
      "agent-manager.inventory": {
        at: NOW,
        agents: [agent("claude")],
        disabled: [],
        freebuff: false,
      },
    },
    exec: { freebuff: false },
  },
  "remote machine": {
    spaces: [space({ machine: "m1" })],
    panes: [{ pane: "p1", focused: true }],
    known: ALL.slice(0, 4),
    shared: {
      "agent-manager.inventory": {
        at: NOW,
        agents: ALL,
        disabled: ["claude"],
        freebuff: true,
      },
    },
    exec: { freebuff: true },
    mac: false,
  },
  "checking, no space": {
    spaces: [],
    panes: [],
    known: ALL.slice(0, 2),
    shared: {},
    exec: {},
    checking: true,
  },
  "inventory says freebuff but manager disabled it": {
    spaces: [space()],
    panes: [],
    known: [],
    shared: {
      "agent-manager.inventory": {
        at: NOW,
        agents: [agent("claude")],
        disabled: ["freebuff"],
        freebuff: true,
      },
    },
    exec: { freebuff: true },
  },
};

const KEY_PRESSES = ["down", "up", "home", "end", "enter", "space", "escape", "x"].map((key) => ({
  key,
}));

function handler(list: Pair[], name: string): Fn {
  const found = list.find(([key]) => key === name);
  if (!found) throw new Error(`no ${name} handler`);
  return found[1];
}

function worldFor(host: Host, effects: Effects): World {
  const world: World = {
    host,
    effects,
    shared: new Map(Object.entries(host.shared)),
    ls: new Map(Object.entries(host.ls ?? {})),
    opened: 0,
    inputHandlers: {},
    handlers: [],
    input: {
      on: (event, fn) => {
        world.inputHandlers[event] = fn;
      },
      value: () => host.typed ?? "",
      set_value: (value) => rig.log("input.set_value", value),
      focus: () => rig.log("input.focus"),
    },
  };
  return world;
}

function stubBrowserGlobals(world: World): void {
  vi.stubGlobal("window", {
    viewport_size: () => world.host.viewport ?? { width: 1000, height: 700 },
  });
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => (world.ls.has(k) ? (world.ls.get(k) ?? null) : null),
    setItem: (k: string, v: string) => {
      world.ls.set(k, v);
      rig.log("localStorage.setItem", k, v.replace(/"at":\d+/g, '"at":"<now>"'));
    },
  });
}

let modulePromise:
  | Promise<typeof import("@/app/overlays/new-tab-menu/NewTabMenu.herdr")>
  | undefined;

async function start(host: Host, effects: Effects): Promise<Opened> {
  const world = worldFor(host, effects);
  live.world = world;
  stubBrowserGlobals(world);
  if (!modulePromise) modulePromise = import("@/app/overlays/new-tab-menu/NewTabMenu.herdr");
  const menuModule = await modulePromise;
  resetAgentCatalog();
  menuModule.resetDisabledAgents();
  const { default: NewTabMenu } = menuModule;
  const jobs: Job[] = [];
  const timers: [number, () => void][] = [];
  const cx: Cx = {
    notify: () => effects.push(["notify"]),
    spawn: (job) => jobs.push(job),
    focus_handle: () => ({
      focus() {
        effects.push(["focus"]);
      },
    }),
    timer: { after: (ms, fn) => timers.push([ms, fn]) },
  };
  return {
    menu: new NewTabMenu(),
    cx,
    handlers: world.handlers,
    jobs,
    timers,
    inputHandlers: world.inputHandlers,
    shared: world.shared,
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

async function settle(w: Opened): Promise<void> {
  for (let round = 0; round < 4; round++) {
    for (const job of w.jobs.splice(0)) await job(w.cx);
    for (const [, fn] of w.timers.splice(0)) fn();
    await flush();
    if (!w.jobs.length && !w.timers.length) break;
  }
}

async function opened(host: Host, effects: Effects = []): Promise<Opened> {
  const w = await start(host, effects);
  w.menu.init({}, w.cx as never);
  await settle(w);
  return w;
}

const treeOf = (value: unknown): Rec => (value as { __node: Rec }).__node;

const isNode = (v: unknown): v is Rec =>
  typeof v === "object" && v !== null && "n" in v && "c" in v;
const nodesIn = (v: unknown): Rec[] => {
  if (isNode(v)) return [v];
  if (Array.isArray(v)) return v.flatMap(nodesIn);
  if (typeof v === "object" && v !== null) return Object.values(v).flatMap(nodesIn);
  return [];
};
const childrenOf = (n: Rec): Rec[] => n.c.flatMap(nodesIn);
const allNodes = (n: Rec): Rec[] => [n, ...childrenOf(n).flatMap(allNodes)];
const attrOf = (n: Rec, key: string): unknown =>
  n.c.find((e): e is [string, unknown[]] => Array.isArray(e) && e[0] === key)?.[1][0];
const labelOf = (n: Rec): unknown => attrOf(n, "accessibility_label");
const renderedTree = (w: Opened): Rec => treeOf(w.menu.render());
const elementLabelled = (root: Rec, label: string): Rec | undefined =>
  allNodes(root).find((n) => labelOf(n) === label);
const containerOf = (root: Rec, label: string): Rec | undefined =>
  allNodes(root).find((n) => childrenOf(n).some((k) => labelOf(k) === label));
const handlerOf = (node: Rec | undefined, event: string): Fn | undefined =>
  node && recorder.wired.get(node)?.get(event);

const kindOf = (r: Row): string => {
  if (r.stay) return "stay";
  if (r.config) return `config:${r.config.key}`;
  return r.run ? "run" : "none";
};

const listOf = (menu: Menu) =>
  menu.list().map((r) => ({
    label: r.label,
    hint: r.hint,
    icon: r.icon,
    image: r.image,
    sep: r.sep,
    section: r.section,
    disabled: r.disabled,
    kind: kindOf(r),
    program: r.program?.key,
  }));

const rowEvent = (xPos: number, y: number) => ({
  position: { x: 300 + xPos, y: 100 + y },
  local_position: { x: xPos, y },
  bounds: { width: 272 },
});

function expectStep(step: string, observed: unknown): void {
  const value = plain(observed);
  assert.ok(step in STEP_EXPECTED, step);
  assert.deepEqual(value, STEP_EXPECTED[step], step);
}

test.each(Object.entries(HOSTS))("new tab menu renders correctly: %s", async (_name, host) => {
  const w = await opened(host);
  const tree = treeOf(w.menu.render());
  assert.ok(tree);
  assert.deepEqual(duplicateRecordedIds(plain(tree)), []);
  const rows = listOf(w.menu);
  assert.ok(rows.length > 0);
});

test("new tab menu paints no selected row until the pointer or keyboard moves, and Enter still picks row 0", async () => {
  const host = Object.values(HOSTS)[0];
  const paintsSelected = (menu: Menu) =>
    JSON.stringify(plain(treeOf(menu.render()))).includes('"sel"');
  const cases: [string, (x: Opened) => void, boolean][] = [
    ["on open", () => undefined, false],
    ["after a key move", (x) => handler(x.handlers, "on_key_down")({ key: "down" }, x.cx), true],
    [
      "after a pointer move over a row",
      (x) => {
        x.handlers.length = 0;
        x.menu.render();
        for (const [name, fn] of x.handlers)
          if (name === "on_mouse_move") fn(rowEvent(10, 5), x.cx);
      },
      true,
    ],
  ];
  for (const [name, act, expected] of cases) {
    const x = await opened(host, []);
    x.handlers.length = 0;
    x.menu.render();
    act(x);
    assert.equal(paintsSelected(x.menu), expected, name);
  }
  const x = await opened(host, []);
  assert.equal(x.menu.at, 0);
  x.handlers.length = 0;
  x.menu.render();
  handler(x.handlers, "on_key_down")({ key: "enter" }, x.cx);
  assert.equal(x.menu.selectedItemId, x.menu.list()[0].id);
});

test("new tab menu rows are generated correctly", async () => {
  for (const [name, host] of Object.entries(HOSTS)) {
    const w = await opened(host);
    const rows = listOf(w.menu);
    assert.ok(Array.isArray(rows));
    assert.ok(rows.length > 0, `${name} should have rows`);
    for (const row of rows) {
      assert.ok(typeof row.label === "string");
      assert.ok(typeof row.kind === "string");
    }
  }
});

test("new tab menu createRows works", async () => {
  for (const [name, host] of Object.entries(HOSTS)) {
    const w = await opened(host);
    const createRows = w.menu.createRows().map((r) => ({ ...r, run: undefined }));
    assert.ok(Array.isArray(createRows));
    assert.ok(createRows.length > 0);
  }
});

test("new tab menu choose works for all indices", async () => {
  for (const [name, host] of Object.entries(HOSTS)) {
    const w = await opened(host);
    const count = w.menu.list().length;
    for (let i = 0; i <= count; i++) {
      const log: Effects = [];
      const x = await opened(host, log);
      log.length = 0;
      x.menu.choose(i, x.cx as never);
      await settle(x);
      expectStep(`${name} choose ${i}`, [log, listOf(x.menu).length]);
    }
  }
});

test("new tab menu key handling works", async () => {
  for (const [name, host] of Object.entries(HOSTS)) {
    const w = await opened(host);
    const count = w.menu.list().length;
    for (const press of KEY_PRESSES) {
      for (const at of new Set([0, Math.max(count - 1, 0)])) {
        const log: Effects = [];
        const x = await opened(host, log);
        x.menu.at = Math.max(at, 0);
        x.handlers.length = 0;
        x.menu.render();
        log.length = 0;
        const h = handler(x.handlers, "on_key_down");
        h(press, x.cx);
        await settle(x);
        expectStep(`${name} key ${press.key} at ${at}`, [log, x.menu.at]);
      }
    }
  }
});

test("new tab menu wheel handling works", async () => {
  for (const [name, host] of Object.entries(HOSTS)) {
    for (const dy of [0, 2, -2]) {
      const log: Effects = [];
      const x = await opened(host, log);
      x.handlers.length = 0;
      x.menu.render();
      log.length = 0;
      const h = handler(x.handlers, "on_scroll_wheel");
      if (h) {
        h({ delta: { y: dy } }, x.cx);
        await settle(x);
      }
      expectStep(`${name} wheel ${dy}`, [log, x.menu.at]);
    }
  }
});

test("new tab menu pointer handling works", async () => {
  for (const [name, host] of Object.entries(HOSTS)) {
    const px = await opened(host, []);
    px.handlers.length = 0;
    px.menu.render();
    const hovers = px.handlers.filter(([n]) => n === "on_hover").map(([, fn]) => fn);
    const moves = px.handlers.filter(([n]) => n === "on_mouse_move").map(([, fn]) => fn);
    const plog: Effects = [];
    px.cx.notify = () => plog.push(["notify"]);
    const pointer: unknown[] = [];
    for (const fn of hovers) {
      fn(false, px.cx);
      fn(true, px.cx);
      pointer.push(["hover", px.menu.at]);
    }
    px.menu.tipHot = "new-terminal";
    assert.deepEqual(duplicateRecordedIds(plain(treeOf(px.menu.render()))), []);
    px.menu.tipHot = null;
    for (const fn of moves)
      for (const e of [{}, rowEvent(10, 5), rowEvent(250, 5)]) {
        plog.length = 0;
        fn(e, px.cx);
        await settle(px);
        pointer.push(["move", [...plog], px.menu.rowEdge ?? null]);
      }
    expectStep(`${name} pointer`, pointer);
  }
});

test("new tab menu popup rendering works for viewports", async () => {
  for (const [name, host] of Object.entries(HOSTS)) {
    if (host.viewports) {
      for (const viewport of host.viewports) {
        const f = await opened({ ...host, viewport }, []);
        f.handlers.length = 0;
        f.menu.render();
        const trackers = f.handlers.filter(([n]) => n === "on_mouse_move").map(([, fn]) => fn);
        for (const fn of trackers) fn(rowEvent(250, 20), f.cx);
        expectStep(`${name} popup ${viewport.width}x${viewport.height}`, f.menu.rowEdge ?? null);
      }
    }
  }
});

test("new tab menu click handling works", async () => {
  for (const [name, host] of Object.entries(HOSTS)) {
    const clickLog: Effects = [];
    const y = await opened(host, clickLog);
    y.handlers.length = 0;
    y.menu.render();
    const clickFns = y.handlers.filter(([n]) => n === "on_click").map(([, fn]) => fn);
    if (clickFns.length) {
      clickLog.length = 0;
      clickFns[clickFns.length - 1]({}, y.cx);
      await settle(y);
    }
    expectStep(`${name} click`, clickLog);
  }
});

test("new tab menu picker works for stay rows", async () => {
  for (const [name, host] of Object.entries(HOSTS)) {
    const w = await opened(host);
    for (const [i, row] of listOf(w.menu).entries()) {
      if (row.kind === "stay") {
        const log2: Effects = [];
        const p = await opened(host, log2);
        p.menu.choose(i, p.cx as never);
        await settle(p);
        assert.ok(p.menu);
        // Test filter
        for (const typed of ["", "g", "zzz"]) {
          p.inputHandlers.change?.({}, p.cx);
          p.menu.modelSelection.state.filter = typed;
          p.menu.at = 0;
        }
        p.menu.at = 1;
        p.inputHandlers.submit?.({}, p.cx);
        await settle(p);
        expectStep(`${name} picker ${i}`, log2);
        // Test back
        const r = await opened(host, []);
        r.menu.choose(i, r.cx as never);
        await settle(r);
        const rowClicks = r.handlers.filter(([n]) => n === "on_click").map(([, fn]) => fn);
        if (rowClicks.length) {
          rowClicks[rowClicks.length - 1]({}, r.cx);
        }
      }
    }
  }
});

test("the agent bar arrow steps one icon", async () => {
  const w = await opened(HOSTS["local, fresh inventory, freebuff on"], []);
  const arrow = handlerOf(elementLabelled(renderedTree(w), "More agents"), "on_click");
  assert.ok(arrow);
  arrow({}, w.cx);
  assert.equal(w.menu.agentAt, 1);
});

test("the agent bar scrolls its icon window with the wheel", async () => {
  const w = await opened(HOSTS["local, fresh inventory, freebuff on"], []);
  const scroll = handlerOf(containerOf(renderedTree(w), "More agents"), "on_scroll_wheel");
  assert.ok(scroll);
  const cx = { ...w.cx, stop_propagation() {} };
  w.menu.agentAt = 0;
  scroll({ delta: { y: 1 } }, cx);
  assert.equal(w.menu.agentAt, 1);
  scroll({ delta: { y: -1 } }, cx);
  assert.equal(w.menu.agentAt, 0);
});

test("the agent bar paints from its last known inventory before the probes answer", async () => {
  const remembered = {
    at: NOW,
    agents: ALL.map((a) => ({ ...a, installed: a.key !== "grok" })),
    disabled: ["pi"],
    herdrEnv: true,
    freebuff: true,
  };
  const host: Host = {
    ...HOSTS["local, fresh inventory, freebuff on"],
    shared: { [AGENT_BAR_CACHE_KEY]: { "": remembered } },
    files: { "/home/app/agent-manager.json": '{"disabled":["pi"]}' },
  };
  const w = await start(host, []);
  w.menu.init({}, w.cx as never);
  const first = w.menu.list().map((r) => r.label);
  const tree = renderedTree(w);
  assert.ok(handlerOf(elementLabelled(tree, "More agents"), "on_click"));
  assert.equal(handlerOf(elementLabelled(tree, "Previous agents"), "on_click"), undefined);
  await settle(w);
  assert.deepEqual(
    w.menu.list().map((r) => r.label),
    first,
  );
});

test("New Terminal and FreeBuff use the light pointer tooltip and release it on leave", async () => {
  const w = await opened(HOSTS["local, fresh inventory, freebuff on"], []);
  for (const [tip, label, startAt] of [
    ["new-terminal", "New Terminal", 0],
    ["freebuff", "FreeBuff CLI", 99],
  ] as const) {
    w.menu.agentAt = startAt;
    w.menu.tipHot = tip;
    const lit = JSON.stringify(treeOf(w.menu.render()));
    assert.match(lit, new RegExp(label));
    assert.match(lit, /tip-arrow--tab-dropdown\.svg/);
    assert.match(lit, /#f4f4f5/);
  }
  w.menu.tipHot = null;
  assert.doesNotMatch(JSON.stringify(treeOf(w.menu.render())), /tip-arrow--tab-dropdown\.svg/);
});

test("crossing onto a non-agent action drops the open agent popup", async () => {
  const log: Effects = [];
  const w = await opened(HOSTS["local, fresh inventory, freebuff on"], log);
  const claude = w.menu.catalog.state.agents?.find((a) => a.key === "claude");
  assert.ok(claude);
  w.menu.hoverConfig(claude, true, false);
  const move = handlerOf(elementLabelled(renderedTree(w), "New Terminal"), "on_mouse_move");
  assert.ok(move);
  move({ local_position: { x: 1, y: 1 }, bounds: {} }, w.cx);
  assert.equal(w.menu.hoverAgent, null);
  assert.deepEqual(plain(log.at(-2)), ["setShared", `${APP_PREFIX}-agent-launch-options`, null]);
  assert.deepEqual(plain(log.at(-1)), ["notify"]);
});

test("the parent outside handler leaves presses inside the flyout to it", async () => {
  const log: Effects = [];
  const w = await opened(HOSTS["local, fresh inventory, freebuff on"], log);
  const claude = w.menu.catalog.state.agents?.find((a) => a.key === "claude");
  assert.ok(claude);
  w.menu.hoverConfig(claude, true, false);
  const outside = handlerOf(renderedTree(w), "on_mouse_down_out");
  assert.ok(outside);

  const stop = vi.fn();
  outside({ position: { x: 700, y: 500 } }, { ...w.cx, stop_propagation: stop });
  assert.equal(
    log.some(([kind]) => kind === "closeOverlay"),
    false,
  );
  assert.equal(stop.mock.calls.length, 0);
  assert.deepEqual(w.shared.get(`${APP_PREFIX}-agent-launch-options`), {
    id: "pop1",
    key: "claude",
  });
});

test(`the flyout opens through the ${APP_PREFIX}-agent-launch-options popup and swaps for another agent`, async () => {
  const log: Effects = [];
  const w = await opened(HOSTS["local, fresh inventory, freebuff on"], log);
  const claude = w.menu.catalog.state.agents?.find((a) => a.key === "claude") as AgentRow;
  const codex = w.menu.catalog.state.agents?.find((a) => a.key === "codex") as AgentRow;
  w.menu.hoverConfig(claude, true, false);
  w.menu.hoverConfig(claude, true, false);
  w.menu.hoverConfig(codex, true, false);
  w.menu.hoverConfig(codex, false, false);
  w.menu.closeAgentLaunchOptions();
  assert.deepEqual(plain(log.filter((e) => e[0] === "closeOverlay" || e[0] === "setShared")), [
    ["setShared", `${APP_PREFIX}-agent-launch-options`, { id: "pop1", key: "claude" }],
    ["closeOverlay", "pop1"],
    ["setShared", `${APP_PREFIX}-agent-launch-options`, { id: "pop2", key: "codex" }],
    ["closeOverlay", "pop2"],
    ["setShared", `${APP_PREFIX}-agent-launch-options`, null],
  ]);
});

test("keyboard moves keep an open flyout on the highlighted agent", async () => {
  const log: Effects = [];
  const w = await opened(HOSTS["local, fresh inventory, freebuff on"], log);
  const claude = w.menu.catalog.state.agents?.find((a) => a.key === "claude") as AgentRow;
  assert.ok(claude);
  w.menu.at = 1;
  w.menu.hoverConfig(claude, true, false);
  w.handlers.length = 0;
  w.menu.render();
  const press = handler(w.handlers, "on_key_down");
  press({ key: "right" }, w.cx);
  assert.equal(w.menu.at, 2);
  press({ key: "right" }, w.cx);
  assert.equal(w.menu.at, 3);
  assert.deepEqual(plain(log.filter((e) => e[0] === "closeOverlay" || e[0] === "setShared")), [
    ["setShared", `${APP_PREFIX}-agent-launch-options`, { id: "pop1", key: "claude" }],
    ["closeOverlay", "pop1"],
    ["setShared", `${APP_PREFIX}-agent-launch-options`, { id: "pop2", key: "codex" }],
    ["closeOverlay", "pop2"],
    ["setShared", `${APP_PREFIX}-agent-launch-options`, null],
  ]);
});

test("scrolling the agent strip closes the open flyout", async () => {
  const log: Effects = [];
  const w = await opened(HOSTS["local, fresh inventory, freebuff on"], log);
  const claude = w.menu.catalog.state.agents?.find((a) => a.key === "claude") as AgentRow;
  assert.ok(claude);
  w.menu.hoverAgent = claude;
  w.menu.hoverConfig(claude, true, false);
  const arrow = handlerOf(elementLabelled(renderedTree(w), "More agents"), "on_click");
  assert.ok(arrow);
  arrow({}, w.cx);
  assert.equal(w.menu.agentAt, 1);
  assert.equal(w.menu.hoverAgent, null);
  assert.deepEqual(plain(log.filter((e) => e[0] === "closeOverlay" || e[0] === "setShared")), [
    ["setShared", `${APP_PREFIX}-agent-launch-options`, { id: "pop1", key: "claude" }],
    ["closeOverlay", "pop1"],
    ["setShared", `${APP_PREFIX}-agent-launch-options`, null],
  ]);
});

const STEP_EXPECTED: Record<string, unknown> = {
  "local, fresh inventory, freebuff on choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
    ],
    11,
  ],
  "local, fresh inventory, freebuff on choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "claude",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Claude",
            key: "claude",
            argv: ["/c/claude", "--x"],
            icon: "/i/claude.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "claude" }],
    ],
    11,
  ],
  "local, fresh inventory, freebuff on choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "codex",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Codex",
            key: "codex",
            argv: ["codex"],
            icon: "/i/codex.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "codex" }],
    ],
    11,
  ],
  "local, fresh inventory, freebuff on choose 3": [
    [["input.set_value", ""], ["input.focus"], ["notify"], ["input.focus"]],
    5,
  ],
  "local, fresh inventory, freebuff on choose 4": [
    [["input.set_value", ""], ["input.focus"], ["notify"], ["input.focus"]],
    4,
  ],
  "local, fresh inventory, freebuff on choose 5": [
    [
      ["input.set_value", ""],
      ["input.focus"],
      ["notify"],
      ["exec", "omp", ["models", "--json"]],
      [
        "localStorage.setItem",
        "new-menu.models.v1",
        '{"omp":{"at":"<now>","models":[{"id":"p/a","label":"A"},{"id":"q/b","label":"b"}]}}',
      ],
      ["notify"],
      ["input.focus"],
    ],
    3,
  ],
  "local, fresh inventory, freebuff on choose 6": [
    [
      ["input.set_value", ""],
      ["input.focus"],
      ["notify"],
      ["exec", "agy", ["models"]],
      [
        "localStorage.setItem",
        "new-menu.models.v1",
        '{"antigravity":{"at":"<now>","models":[{"id":"slug-a","label":"Label A"},{"id":"slug-c","label":"Label C"}]}}',
      ],
      ["notify"],
      ["input.focus"],
    ],
    3,
  ],
  "local, fresh inventory, freebuff on choose 7": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo", argv: ["env", "HERDR_ENV=1", "kimi"] }],
    ],
    11,
  ],
  "local, fresh inventory, freebuff on choose 8": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "opencode",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Opencode",
            key: "opencode",
            argv: ["opencode"],
            icon: "/i/opencode.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "opencode" }],
    ],
    11,
  ],
  "local, fresh inventory, freebuff on choose 9": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
          argv: ["env", "HERDR_ENV=1", "zsh", "-lic", "exec freebuff"],
        },
      ],
    ],
    11,
  ],
  "local, fresh inventory, freebuff on choose 10": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
    ],
    11,
  ],
  "local, fresh inventory, freebuff on choose 11": [[], 11],
  "local, probes only, manager file and overrides choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1" }],
      ["run", "tab.move", { index: 1 }],
    ],
    8,
  ],
  "local, probes only, manager file and overrides choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "claude",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Claude",
            key: "claude",
            argv: ["claude", "--prog"],
            icon: "/i/claude.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "claude" }],
    ],
    8,
  ],
  "local, probes only, manager file and overrides choose 2": [
    [["input.set_value", ""], ["input.focus"], ["notify"], ["input.focus"]],
    4,
  ],
  "local, probes only, manager file and overrides choose 3": [
    [
      ["input.set_value", ""],
      ["input.focus"],
      ["notify"],
      ["exec", "omp", ["models", "--json"]],
      ["localStorage.setItem", "new-menu.models.v1", '{"omp":{"at":"<now>","models":[]}}'],
      ["notify"],
      ["input.focus"],
    ],
    2,
  ],
  "local, probes only, manager file and overrides choose 4": [
    [
      ["input.set_value", ""],
      ["input.focus"],
      ["notify"],
      ["exec", "agy", ["models"]],
      ["exec", "/home/.bun/bin/agy", ["models"]],
      ["localStorage.setItem", "new-menu.models.v1", '{"antigravity":{"at":"<now>","models":[]}}'],
      ["notify"],
      ["input.focus"],
    ],
    2,
  ],
  "local, probes only, manager file and overrides choose 5": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", argv: ["env", "HERDR_ENV=1", "kimi"] }],
    ],
    8,
  ],
  "local, probes only, manager file and overrides choose 6": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        { space: "s1", argv: ["env", "HERDR_ENV=1", "zsh", "-lic", "exec freebuff"] },
      ],
    ],
    8,
  ],
  "local, probes only, manager file and overrides choose 7": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
    ],
    8,
  ],
  "local, probes only, manager file and overrides choose 8": [[], 8],
  "local, programs.json is not json choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
    ],
    5,
  ],
  "local, programs.json is not json choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "claude",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Claude",
            key: "claude",
            argv: ["claude"],
            icon: "/i/claude.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "claude" }],
    ],
    5,
  ],
  "local, programs.json is not json choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "codex",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Codex",
            key: "codex",
            argv: ["codex"],
            icon: "/i/codex.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "codex" }],
    ],
    5,
  ],
  "local, programs.json is not json choose 3": [
    [["input.set_value", ""], ["input.focus"], ["notify"], ["input.focus"]],
    5,
  ],
  "local, programs.json is not json choose 4": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
    ],
    5,
  ],
  "local, programs.json is not json choose 5": [[], 5],
  "local, nothing installed, no freebuff choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
    ],
    2,
  ],
  "local, nothing installed, no freebuff choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
    ],
    2,
  ],
  "local, nothing installed, no freebuff choose 2": [[], 2],
  "local, catalog fails choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
    ],
    1,
  ],
  "local, catalog fails choose 1": [[], 1],
  "local, catalog fails after an inventory choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
    ],
    3,
  ],
  "local, catalog fails after an inventory choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "claude",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Claude",
            key: "claude",
            argv: ["claude"],
            icon: "/i/claude.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "claude" }],
    ],
    3,
  ],
  "local, catalog fails after an inventory choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
    ],
    3,
  ],
  "local, catalog fails after an inventory choose 3": [[], 3],
  "remote machine choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
    ],
    7,
  ],
  "remote machine choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "claude",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Claude",
            key: "claude",
            argv: ["claude"],
            icon: "/i/claude.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "claude" }],
    ],
    7,
  ],
  "remote machine choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "codex",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Codex",
            key: "codex",
            argv: ["codex"],
            icon: "/i/codex.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "codex" }],
    ],
    7,
  ],
  "remote machine choose 3": [
    [["input.set_value", ""], ["input.focus"], ["notify"], ["input.focus"]],
    5,
  ],
  "remote machine choose 4": [
    [["input.set_value", ""], ["input.focus"], ["notify"], ["input.focus"]],
    4,
  ],
  "remote machine choose 5": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
          argv: ["env", "HERDR_ENV=1", "zsh", "-lic", "exec freebuff"],
        },
      ],
    ],
    7,
  ],
  "remote machine choose 6": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
    ],
    7,
  ],
  "remote machine choose 7": [[], 7],
  "checking, no space choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", {}],
    ],
    4,
  ],
  "checking, no space choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "claude",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            name: "Claude",
            key: "claude",
            argv: ["claude"],
            icon: "/i/claude.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "claude" }],
    ],
    4,
  ],
  "checking, no space choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "codex",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            name: "Codex",
            key: "codex",
            argv: ["codex"],
            icon: "/i/codex.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "codex" }],
    ],
    4,
  ],
  "checking, no space choose 3": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
    ],
    4,
  ],
  "checking, no space choose 4": [[], 4],
  "inventory says freebuff but manager disabled it choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
    ],
    3,
  ],
  "inventory says freebuff but manager disabled it choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          key: "claude",
          kind: "window",
          width: 480,
          at: "pointer",
          props: {
            menu: "menu",
            space: "s1",
            name: "Claude",
            key: "claude",
            argv: ["claude"],
            icon: "/i/claude.svg",
            launchNow: true,
          },
        },
      ],
      ["setShared", "orca-agent-launch-options", { id: "pop1", key: "claude" }],
    ],
    3,
  ],
  "inventory says freebuff but manager disabled it choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
    ],
    3,
  ],
  "inventory says freebuff but manager disabled it choose 3": [[], 3],
  "local, fresh inventory, freebuff on key down at 0": [[["notify"]], 1],
  "local, fresh inventory, freebuff on key down at 10": [[["notify"]], 0],
  "local, fresh inventory, freebuff on key up at 0": [[["notify"]], 10],
  "local, fresh inventory, freebuff on key up at 10": [[["notify"]], 9],
  "local, fresh inventory, freebuff on key home at 0": [[["notify"]], 0],
  "local, fresh inventory, freebuff on key home at 10": [[["notify"]], 0],
  "local, fresh inventory, freebuff on key end at 0": [[["notify"]], 10],
  "local, fresh inventory, freebuff on key end at 10": [[["notify"]], 10],
  "local, fresh inventory, freebuff on key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, fresh inventory, freebuff on key enter at 10": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    10,
  ],
  "local, fresh inventory, freebuff on key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, fresh inventory, freebuff on key space at 10": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    10,
  ],
  "local, fresh inventory, freebuff on key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, fresh inventory, freebuff on key escape at 10": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    10,
  ],
  "local, fresh inventory, freebuff on key x at 0": [[], 0],
  "local, fresh inventory, freebuff on key x at 10": [[], 10],
  "local, probes only, manager file and overrides key down at 0": [[["notify"]], 1],
  "local, probes only, manager file and overrides key down at 7": [[["notify"]], 0],
  "local, probes only, manager file and overrides key up at 0": [[["notify"]], 7],
  "local, probes only, manager file and overrides key up at 7": [[["notify"]], 6],
  "local, probes only, manager file and overrides key home at 0": [[["notify"]], 0],
  "local, probes only, manager file and overrides key home at 7": [[["notify"]], 0],
  "local, probes only, manager file and overrides key end at 0": [[["notify"]], 7],
  "local, probes only, manager file and overrides key end at 7": [[["notify"]], 7],
  "local, probes only, manager file and overrides key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, probes only, manager file and overrides key enter at 7": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    7,
  ],
  "local, probes only, manager file and overrides key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, probes only, manager file and overrides key space at 7": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    7,
  ],
  "local, probes only, manager file and overrides key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, probes only, manager file and overrides key escape at 7": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    7,
  ],
  "local, probes only, manager file and overrides key x at 0": [[], 0],
  "local, probes only, manager file and overrides key x at 7": [[], 7],
  "local, programs.json is not json key down at 0": [[["notify"]], 1],
  "local, programs.json is not json key down at 4": [[["notify"]], 0],
  "local, programs.json is not json key up at 0": [[["notify"]], 4],
  "local, programs.json is not json key up at 4": [[["notify"]], 3],
  "local, programs.json is not json key home at 0": [[["notify"]], 0],
  "local, programs.json is not json key home at 4": [[["notify"]], 0],
  "local, programs.json is not json key end at 0": [[["notify"]], 4],
  "local, programs.json is not json key end at 4": [[["notify"]], 4],
  "local, programs.json is not json key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, programs.json is not json key enter at 4": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    4,
  ],
  "local, programs.json is not json key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, programs.json is not json key space at 4": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    4,
  ],
  "local, programs.json is not json key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, programs.json is not json key escape at 4": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    4,
  ],
  "local, programs.json is not json key x at 0": [[], 0],
  "local, programs.json is not json key x at 4": [[], 4],
  "local, nothing installed, no freebuff key down at 0": [[["notify"]], 1],
  "local, nothing installed, no freebuff key down at 1": [[["notify"]], 0],
  "local, nothing installed, no freebuff key up at 0": [[["notify"]], 1],
  "local, nothing installed, no freebuff key up at 1": [[["notify"]], 0],
  "local, nothing installed, no freebuff key home at 0": [[["notify"]], 0],
  "local, nothing installed, no freebuff key home at 1": [[["notify"]], 0],
  "local, nothing installed, no freebuff key end at 0": [[["notify"]], 1],
  "local, nothing installed, no freebuff key end at 1": [[["notify"]], 1],
  "local, nothing installed, no freebuff key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, nothing installed, no freebuff key enter at 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    1,
  ],
  "local, nothing installed, no freebuff key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, nothing installed, no freebuff key space at 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    1,
  ],
  "local, nothing installed, no freebuff key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, nothing installed, no freebuff key escape at 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    1,
  ],
  "local, nothing installed, no freebuff key x at 0": [[], 0],
  "local, nothing installed, no freebuff key x at 1": [[], 1],
  "local, catalog fails key down at 0": [[["notify"]], 0],
  "local, catalog fails key up at 0": [[["notify"]], 0],
  "local, catalog fails key home at 0": [[["notify"]], 0],
  "local, catalog fails key end at 0": [[["notify"]], 0],
  "local, catalog fails key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, catalog fails key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, catalog fails key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, catalog fails key x at 0": [[], 0],
  "local, catalog fails after an inventory key down at 0": [[["notify"]], 1],
  "local, catalog fails after an inventory key down at 2": [[["notify"]], 0],
  "local, catalog fails after an inventory key up at 0": [[["notify"]], 2],
  "local, catalog fails after an inventory key up at 2": [[["notify"]], 1],
  "local, catalog fails after an inventory key home at 0": [[["notify"]], 0],
  "local, catalog fails after an inventory key home at 2": [[["notify"]], 0],
  "local, catalog fails after an inventory key end at 0": [[["notify"]], 2],
  "local, catalog fails after an inventory key end at 2": [[["notify"]], 2],
  "local, catalog fails after an inventory key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, catalog fails after an inventory key enter at 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    2,
  ],
  "local, catalog fails after an inventory key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "local, catalog fails after an inventory key space at 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    2,
  ],
  "local, catalog fails after an inventory key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, catalog fails after an inventory key escape at 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    2,
  ],
  "local, catalog fails after an inventory key x at 0": [[], 0],
  "local, catalog fails after an inventory key x at 2": [[], 2],
  "remote machine key down at 0": [[["notify"]], 1],
  "remote machine key down at 6": [[["notify"]], 0],
  "remote machine key up at 0": [[["notify"]], 6],
  "remote machine key up at 6": [[["notify"]], 5],
  "remote machine key home at 0": [[["notify"]], 0],
  "remote machine key home at 6": [[["notify"]], 0],
  "remote machine key end at 0": [[["notify"]], 6],
  "remote machine key end at 6": [[["notify"]], 6],
  "remote machine key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "remote machine key enter at 6": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    6,
  ],
  "remote machine key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "remote machine key space at 6": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    6,
  ],
  "remote machine key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "remote machine key escape at 6": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    6,
  ],
  "remote machine key x at 0": [[], 0],
  "remote machine key x at 6": [[], 6],
  "checking, no space key down at 0": [[["notify"]], 1],
  "checking, no space key down at 3": [[["notify"]], 0],
  "checking, no space key up at 0": [[["notify"]], 3],
  "checking, no space key up at 3": [[["notify"]], 2],
  "checking, no space key home at 0": [[["notify"]], 0],
  "checking, no space key home at 3": [[["notify"]], 0],
  "checking, no space key end at 0": [[["notify"]], 3],
  "checking, no space key end at 3": [[["notify"]], 3],
  "checking, no space key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", {}],
      ["notify"],
    ],
    0,
  ],
  "checking, no space key enter at 3": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    3,
  ],
  "checking, no space key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", {}],
      ["notify"],
    ],
    0,
  ],
  "checking, no space key space at 3": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    3,
  ],
  "checking, no space key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "checking, no space key escape at 3": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    3,
  ],
  "checking, no space key x at 0": [[], 0],
  "checking, no space key x at 3": [[], 3],
  "inventory says freebuff but manager disabled it key down at 0": [[["notify"]], 1],
  "inventory says freebuff but manager disabled it key down at 2": [[["notify"]], 0],
  "inventory says freebuff but manager disabled it key up at 0": [[["notify"]], 2],
  "inventory says freebuff but manager disabled it key up at 2": [[["notify"]], 1],
  "inventory says freebuff but manager disabled it key home at 0": [[["notify"]], 0],
  "inventory says freebuff but manager disabled it key home at 2": [[["notify"]], 0],
  "inventory says freebuff but manager disabled it key end at 0": [[["notify"]], 2],
  "inventory says freebuff but manager disabled it key end at 2": [[["notify"]], 2],
  "inventory says freebuff but manager disabled it key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "inventory says freebuff but manager disabled it key enter at 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    2,
  ],
  "inventory says freebuff but manager disabled it key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", { space: "s1", folder: "/repo" }],
      ["run", "tab.move", { index: 1 }],
      ["notify"],
    ],
    0,
  ],
  "inventory says freebuff but manager disabled it key space at 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
      ["notify"],
    ],
    2,
  ],
  "inventory says freebuff but manager disabled it key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "inventory says freebuff but manager disabled it key escape at 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    2,
  ],
  "inventory says freebuff but manager disabled it key x at 0": [[], 0],
  "inventory says freebuff but manager disabled it key x at 2": [[], 2],
  "local, fresh inventory, freebuff on wheel 0": [[], 0],
  "local, fresh inventory, freebuff on wheel 2": [[["notify"]], 1],
  "local, fresh inventory, freebuff on wheel -2": [[["notify"]], 10],
  "local, probes only, manager file and overrides wheel 0": [[], 0],
  "local, probes only, manager file and overrides wheel 2": [[["notify"]], 1],
  "local, probes only, manager file and overrides wheel -2": [[["notify"]], 7],
  "local, programs.json is not json wheel 0": [[], 0],
  "local, programs.json is not json wheel 2": [[["notify"]], 1],
  "local, programs.json is not json wheel -2": [[["notify"]], 4],
  "local, nothing installed, no freebuff wheel 0": [[], 0],
  "local, nothing installed, no freebuff wheel 2": [[["notify"]], 1],
  "local, nothing installed, no freebuff wheel -2": [[["notify"]], 1],
  "local, catalog fails wheel 0": [[], 0],
  "local, catalog fails wheel 2": [[["notify"]], 0],
  "local, catalog fails wheel -2": [[["notify"]], 0],
  "local, catalog fails after an inventory wheel 0": [[], 0],
  "local, catalog fails after an inventory wheel 2": [[["notify"]], 1],
  "local, catalog fails after an inventory wheel -2": [[["notify"]], 2],
  "remote machine wheel 0": [[], 0],
  "remote machine wheel 2": [[["notify"]], 1],
  "remote machine wheel -2": [[["notify"]], 6],
  "checking, no space wheel 0": [[], 0],
  "checking, no space wheel 2": [[["notify"]], 1],
  "checking, no space wheel -2": [[["notify"]], 3],
  "inventory says freebuff but manager disabled it wheel 0": [[], 0],
  "inventory says freebuff but manager disabled it wheel 2": [[["notify"]], 1],
  "inventory says freebuff but manager disabled it wheel -2": [[["notify"]], 2],
  "local, fresh inventory, freebuff on pointer": [
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
  ],
  "local, probes only, manager file and overrides pointer": [
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
  ],
  "local, programs.json is not json pointer": [
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [["notify"]], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [["notify"]], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [["notify"]], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "codex", left: 300, right: 572, bottom: null }],
  ],
  "local, nothing installed, no freebuff pointer": [
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
  ],
  "local, catalog fails pointer": [
    ["hover", 0],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
  ],
  "local, catalog fails after an inventory pointer": [
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [["notify"]], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
  ],
  "remote machine pointer": [
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
  ],
  "checking, no space pointer": [
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [["notify"]], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [["notify"]], { key: "codex", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "codex", left: 300, right: 572, bottom: null }],
  ],
  "inventory says freebuff but manager disabled it pointer": [
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["hover", 0],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [["notify"]], { key: "claude", left: 300, right: 572, bottom: null }],
    ["move", [], { key: "claude", left: 300, right: 572, bottom: null }],
  ],
  "local, fresh inventory, freebuff on popup 1200x800": null,
  "local, fresh inventory, freebuff on popup 700x600": null,
  "local, fresh inventory, freebuff on popup 330x300": null,
  "local, fresh inventory, freebuff on click": [["notify"]],
  "local, probes only, manager file and overrides click": [["notify"]],
  "local, programs.json is not json click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
  ],
  "local, nothing installed, no freebuff click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
  ],
  "local, catalog fails click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    ["run", "tab.new", { space: "s1", folder: "/repo" }],
    ["run", "tab.move", { index: 1 }],
  ],
  "local, catalog fails after an inventory click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
  ],
  "remote machine click": [["notify"]],
  "checking, no space click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
  ],
  "inventory says freebuff but manager disabled it click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    ["run", "layout.select", { stack: "main-content", child: "agent-settings-page" }],
  ],
  "local, fresh inventory, freebuff on picker 3": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: null }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
  "local, fresh inventory, freebuff on picker 4": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: null }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
  "local, fresh inventory, freebuff on picker 5": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: null }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["exec", "omp", ["models", "--json"]],
    [
      "localStorage.setItem",
      "new-menu.models.v1",
      '{"omp":{"at":"<now>","models":[{"id":"p/a","label":"A"},{"id":"q/b","label":"b"}]}}',
    ],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
  "local, fresh inventory, freebuff on picker 6": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: null }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["exec", "agy", ["models"]],
    [
      "localStorage.setItem",
      "new-menu.models.v1",
      '{"antigravity":{"at":"<now>","models":[{"id":"slug-a","label":"Label A"},{"id":"slug-c","label":"Label C"}]}}',
    ],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
  "local, probes only, manager file and overrides picker 2": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: null }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
  "local, probes only, manager file and overrides picker 3": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: null }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["exec", "omp", ["models", "--json"]],
    ["localStorage.setItem", "new-menu.models.v1", '{"omp":{"at":"<now>","models":[]}}'],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
  "local, probes only, manager file and overrides picker 4": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: null }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["exec", "agy", ["models"]],
    ["exec", "/home/.bun/bin/agy", ["models"]],
    ["localStorage.setItem", "new-menu.models.v1", '{"antigravity":{"at":"<now>","models":[]}}'],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
  "local, programs.json is not json picker 3": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: null }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
  "remote machine picker 3": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: "m1" }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
  "remote machine picker 4": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["notify"],
    ["knownAgents", { on: "m1" }],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["input.focus"],
    ["notify"],
    ["notify"],
    ["notify"],
  ],
};

import { defineModel } from "@/app/runtime/model";
import { APP_PREFIX } from "@/settings/definitions/app";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import { InputState } from "@/test/stubs/gpui-base";
import NewTabMenu from "@/app/overlays/new-tab-menu/NewTabMenu.herdr";
import NewTabAgentBar from "@/app/overlays/new-tab-menu/NewTabAgentBar.herdr";
import {
  NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID,
  NEW_TAB_MENU__MODEL_PICKER_ID,
  NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX,
  NEW_TAB_MENU__NEW_TERMINAL_TAB_ID,
  NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID,
  NEW_TAB_MENU__POPUP_ID,
  NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX,
  NEW_TAB_MENU__TIP_ID_PREFIX,
} from "@/settings/definitions/ui-ids/new-tab-menu-ids";
import { withLocalProgramRuns } from "@/app/services/agent/manager-config";
import type { AgentRow } from "@/app/overlays/new-tab-menu/rows";

type Calls = [string, unknown[]][];
type Built = { name: string; args: unknown[]; calls: Calls };
type Listener = (...args: unknown[]) => unknown;
type OverlaySpec = {
  mod: string;
  kind: string;
  width: number;
  at: unknown;
  props: Record<string, unknown>;
};
type SpaceRow = {
  id: string;
  active: boolean;
  folder?: string;
  machine: string | null;
  tabs?: unknown[];
};
type Globals = typeof globalThis & {
  __herdrShared?: (key: string) => unknown;
  __herdrSetShared?: (key: string, value: unknown) => void;
  __herdrSpaces?: () => SpaceRow[];
  __herdrRun?: (...args: unknown[]) => void;
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrChecking?: () => boolean;
  __herdrExec?: (command: string, args?: string[]) => Promise<{ code: number; stdout?: string }>;
  __herdrProps?: () => unknown;
  __herdrOpenOverlay?: (spec: OverlaySpec) => string;
  __herdrCloseOverlay?: (id?: string) => void;
  __herdrWindow?: () => { platform: "linux" | "macos" } | null;
};

const builder = vi.hoisted(() => {
  const calls = new WeakMap<object, [string, unknown[]][]>();
  function make(name: string, ...args: unknown[]) {
    const recorded: [string, unknown[]][] = [];
    const record = { name, args };
    const proxy = new Proxy(record, {
      get(target, key: string | symbol) {
        if (typeof key === "symbol" || key === "toJSON") return undefined;
        if (key in target) return target[key as keyof typeof target];
        return (...values: unknown[]) => {
          if (key === "when") {
            if (values[0]) (values[1] as (value: object) => unknown)(proxy);
          } else if (key === "hover") {
            (values[0] as (value: object) => unknown)(make("hover"));
          } else {
            recorded.push([key, values]);
          }
          return proxy;
        };
      },
    });
    calls.set(proxy, recorded);
    return proxy;
  }
  return { calls, make };
});

const host = vi.hoisted(() => ({
  known: [] as AgentRow[],
  knownError: null as Error | null,
  keys: [] as Array<{ section: string; action: string; keys: string }>,
  text: "",
  inputHandlers: new Map<string, (...args: unknown[]) => unknown>(),
}));

vi.mock("@/test/stubs/gpui-kit.ts", () => ({
  View: class {},
  div: () => builder.make("div"),
  svg: (path: string) => builder.make("svg", path),
  image: (path: string) => builder.make("image", path),
}));

vi.mock("@/test/stubs/gpui-base.ts", () => ({
  v_flex: () => builder.make("v_flex"),
  h_flex: () => builder.make("h_flex"),
  Input: { new: (state: object) => builder.make("Input", state) },
  HoverCard: { new: (id: string) => builder.make("HoverCard", id) },
  InputState: {
    new: () => ({
      value: () => host.text,
      set_value(value: string) {
        host.text = value;
      },
      focus() {},
      on(name: string, handler: (...args: unknown[]) => unknown) {
        host.inputHandlers.set(name, handler);
      },
    }),
  },
}));

vi.mock("@/test/stubs/herdr.ts", async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return {
    ...actual,
    knownAgents: async () => {
      if (host.knownError) throw host.knownError;
      return host.known;
    },
    keys: () => host.keys,
  };
});

const globals = globalThis as Globals;
const AGENT_LAUNCH_OPTIONS_SHARED_KEY = `${APP_PREFIX}-agent-launch-options`;
const MODELS_KEY = "new-menu.models.v1";

const claude: AgentRow = { key: "claude", name: "Claude", installed: true, run: ["claude"] };
const gemini: AgentRow = { key: "gemini", name: "Gemini", installed: true, run: ["gemini"] };
const omp: AgentRow = { key: "omp", name: "Omp", installed: true, run: ["omp"] };
const trackEvent = {
  position: { x: 100, y: 50 },
  local_position: { x: 10, y: 5 },
  bounds: { width: 200, height: 40 },
};
const oldToNewIds = [
  ["tab-dropdown--popup", NEW_TAB_MENU__POPUP_ID],
  ["tab-dropdown--model-picker", NEW_TAB_MENU__MODEL_PICKER_ID],
  ["tab-dropdown--tip-new-terminal", `${NEW_TAB_MENU__TIP_ID_PREFIX}new-terminal`],
  ["tab-dropdown--item-new-terminal", NEW_TAB_MENU__NEW_TERMINAL_TAB_ID],
  ["tab-dropdown--item-settings", NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID],
  ["tab-dropdown--item-back", NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID],
  ["tab-dropdown--item-claude", `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}claude`],
  [
    "tab-dropdown--item-gemini-gemini-2.5-pro",
    `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}gemini-gemini-2.5-pro`,
  ],
] as const;

const sharedValues = new Map<string, unknown>();
const runs: unknown[][] = [];
const overlays: OverlaySpec[] = [];
const closedOverlays: Array<string | undefined> = [];
let propsValue: unknown = {};
let spaceList: SpaceRow[] = [];
let notifications = 0;

function memoryStorage() {
  const data = new Map<string, string>();
  return {
    data,
    failRead: false,
    failWrite: false,
    getItem(key: string): string | null {
      if (this.failRead) throw new Error("storage unavailable");
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string): void {
      if (this.failWrite) throw new Error("quota exceeded");
      data.set(key, value);
    },
  };
}
let storage = memoryStorage();

test("New Tab Menu IDs map each old identity to one unique new identity", () => {
  const oldIds = oldToNewIds.map(([oldId]) => oldId);
  const newIds = oldToNewIds.map(([, newId]) => newId);
  const reverse = new Map(oldToNewIds.map(([oldId, newId]) => [newId, oldId]));
  assert.equal(new Set(oldIds).size, oldIds.length);
  assert.equal(new Set(newIds).size, newIds.length);
  assert.equal(reverse.size, oldToNewIds.length);
  assert.deepEqual(
    [...reverse],
    oldToNewIds.map(([oldId, newId]) => [newId, oldId]),
  );
});

beforeEach(() => {
  host.known = [];
  host.knownError = null;
  host.keys = [];
  host.text = "";
  host.inputHandlers.clear();
  sharedValues.clear();
  runs.length = 0;
  overlays.length = 0;
  closedOverlays.length = 0;
  propsValue = {};
  spaceList = [{ id: "s", active: true, folder: "/repo", machine: null }];
  notifications = 0;
  storage = memoryStorage();
  vi.stubGlobal("localStorage", storage);
  globals.__herdrShared = (key) => sharedValues.get(key);
  globals.__herdrSetShared = (key, value) => {
    sharedValues.set(key, value);
  };
  globals.__herdrSpaces = () => spaceList;
  globals.__herdrRun = (...args) => {
    runs.push(args);
  };
  globals.__herdrReadTextFile = async () => null;
  globals.__herdrChecking = () => true;
  globals.__herdrExec = async () => {
    throw new Error("no program");
  };
  globals.__herdrWindow = () => ({ platform: "linux" });
  globals.__herdrProps = () => propsValue;
  globals.__herdrOpenOverlay = (spec) => {
    overlays.push(spec);
    return `ov-${overlays.length}`;
  };
  globals.__herdrCloseOverlay = (id) => {
    closedOverlays.push(id);
  };
  Reflect.deleteProperty(globalThis, "window");
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function context() {
  const jobs: Array<(cx: unknown) => unknown> = [];
  const cx = {
    focus_handle: () => ({ focus() {} }),
    spawn: (job: (cx: unknown) => unknown) => {
      jobs.push(job);
    },
    notify() {
      notifications += 1;
    },
    stop_propagation() {},
    timer: { after: (_ms: number, fn: () => void) => fn() },
  };
  return { cx, jobs };
}

function readyMenu(agents: AgentRow[] | null): NewTabMenu {
  const menu = new NewTabMenu();
  menu.catalog.state.agents = agents;
  menu.disabledReady = true;
  menu.herdrEnvReady = true;
  menu.handle = { focus() {} } as never;
  menu.input = defineModel({ placeholder: "" });
  return menu;
}

function tree(value: unknown): Built[] {
  if (Array.isArray(value)) return value.flatMap((item) => tree(item));
  if (!value || typeof value !== "object") return [];
  const calls = builder.calls.get(value);
  if (!calls) return [];
  const { name, args } = value as { name: string; args: unknown[] };
  return [
    { name, args, calls },
    ...calls.flatMap(([, values]) => values.flatMap((item) => tree(item))),
  ];
}

function palette(menu: NewTabMenu): Built[] {
  return tree(menu.render());
}

function byId(nodes: Built[], id: string): Built {
  const hit = nodes.find((node) =>
    node.calls.some(([name, args]) => name === "id" && args[0] === id),
  );
  assert.ok(hit, `no element ${id}`);
  return hit;
}

function byLabel(nodes: Built[], label: string): Built {
  const hit = nodes.find((node) =>
    node.calls.some(([name, args]) => name === "accessibility_label" && args[0] === label),
  );
  assert.ok(hit, `no element labelled ${label}`);
  return hit;
}

function listener<T extends Listener>(node: Built, name: string): T {
  const hit = node.calls.find(([key]) => key === name);
  assert.ok(hit, `no ${name} on ${node.name}`);
  return hit[1][0] as T;
}

function opacityOf(node: Built): unknown {
  return node.calls.find(([name]) => name === "opacity")?.[1][0];
}

function labels(menu: NewTabMenu): string[] {
  return menu.list().map((row) => row.label);
}

function texts(nodes: Built[]): string[] {
  return nodes.flatMap((node) =>
    node.calls
      .filter(([name]) => name === "child")
      .map(([, args]) => args[0])
      .filter((arg): arg is string => typeof arg === "string"),
  );
}

function iconSources(nodes: Built[]): Array<[string, unknown]> {
  return nodes
    .filter((node) => node.name === "svg" || node.name === "image")
    .map((node) => [node.name, node.args[0]]);
}

function checkAnswers(stdout: string): void {
  globals.__herdrExec = async (command) => {
    if (command !== "omp") throw new Error(`missing ${command}`);
    return { code: 0, stdout };
  };
}

function hintFor(keys: string, platform: "linux" | "macos" = "linux"): string {
  host.keys = [{ section: "global", action: `${APP_PREFIX}-header.new-tab`, keys }];
  globals.__herdrWindow = () => ({ platform });
  return new NewTabMenu().createRows()[0].hint ?? "";
}

test("a corrupt manager file keeps every agent enabled, and a remote machine ignores the local disabled list", async () => {
  const menu = readyMenu([]);
  globals.__herdrReadTextFile = async () => "{nope";
  await menu.loadManager(context().cx as never);
  assert.equal(menu.disabled.size, 0);
  assert.equal(menu.herdrEnv, true);
  assert.equal(menu.disabledReady, true);
  globals.__herdrReadTextFile = async () => '{"disabled":["codex",7],"herdrEnv":false}';
  await menu.loadManager(context().cx as never);
  assert.deepEqual([...menu.disabled], ["codex"]);
  assert.equal(menu.herdrEnv, false);
  menu.machine = "box";
  await menu.loadManager(context().cx as never);
  assert.equal(menu.disabled.size, 0);
});

test("a fresh cached model list skips the probe, a stale one is probed, and an unreadable cache is probed too", async () => {
  const { cx, jobs } = context();
  storage.data.set(
    MODELS_KEY,
    JSON.stringify({ omp: { at: Date.now(), models: [{ id: "a/b", label: "A B" }] } }),
  );
  const fresh = readyMenu([]);
  fresh.pickModel(omp, cx as never);
  assert.deepEqual(fresh.modelSelection.state.models, [{ id: "a/b", label: "A B" }]);
  assert.equal(jobs.length, 0);
  storage.data.set(
    MODELS_KEY,
    JSON.stringify({ omp: { at: Date.now() - 600_001, models: [{ id: "a/b", label: "A B" }] } }),
  );
  const stale = readyMenu([]);
  stale.pickModel(omp, cx as never);
  assert.equal(stale.modelSelection.state.models, null);
  assert.equal(jobs.length, 1);
  await jobs[0](cx);
  assert.equal(stale.modelSelection.state.failed, true);
  assert.equal(stale.modelSelection.state.models, null);
  storage.failRead = true;
  const unreadable = readyMenu([]);
  unreadable.pickModel(omp, cx as never);
  assert.equal(unreadable.modelSelection.state.models, null);
  assert.equal(jobs.length, 2);
});

test("a successful probe fills the picker and is remembered for later, unless the picker has moved on", async () => {
  checkAnswers('{"models":[{"selector":"p/m","name":"P M"}]}');
  storage.data.set(MODELS_KEY, JSON.stringify({ other: { at: Date.now(), models: [] } }));
  const { cx, jobs } = context();
  const menu = readyMenu([]);
  menu.pickModel(omp, cx as never);
  await jobs[0](cx);
  assert.deepEqual(menu.modelSelection.state.models, [{ id: "p/m", label: "P M" }]);
  assert.equal(menu.modelSelection.state.failed, false);
  const saved = JSON.parse(storage.data.get(MODELS_KEY) ?? "{}") as Record<
    string,
    { models: unknown }
  >;
  assert.deepEqual(saved.omp.models, [{ id: "p/m", label: "P M" }]);
  assert.ok(saved.other);
  storage.data.clear();
  const moved = context();
  const away = readyMenu([]);
  away.pickModel(omp, moved.cx as never);
  away.modelSelection.select(gemini, 0);
  await moved.jobs[0](moved.cx);
  assert.equal(away.modelSelection.state.models, null);
  assert.equal(away.modelSelection.state.failed, false);
  assert.ok(storage.data.has(MODELS_KEY));
});

test("an unreadable or unwritable model cache does not stop a probed list from showing", async () => {
  checkAnswers('{"models":[{"selector":"p/m","name":"P M"}]}');
  storage.failRead = true;
  storage.failWrite = true;
  const { cx, jobs } = context();
  const menu = readyMenu([]);
  menu.pickModel(omp, cx as never);
  assert.equal(jobs.length, 1);
  await jobs[0](cx);
  assert.deepEqual(menu.modelSelection.state.models, [{ id: "p/m", label: "P M" }]);
});

test("a failed catalog probe marks the active machine failed and keeps its last known agents", async () => {
  host.knownError = new Error("unreachable");
  const menu = readyMenu(null);
  menu.machine = "box";
  assert.equal(await menu.catalog.refresh("box", [claude], () => menu.machine === "box"), true);
  assert.equal(menu.catalog.state.failed, true);
  assert.deepEqual(menu.catalog.state.agents, [claude]);
  const elsewhere = readyMenu(null);
  elsewhere.machine = "elsewhere";
  assert.equal(
    await elsewhere.catalog.refresh("box", [gemini], () => elsewhere.machine === "box"),
    false,
  );
  assert.equal(elsewhere.catalog.state.failed, false);
  assert.equal(elsewhere.catalog.state.agents, null);
});

test("local runs come from programs.json only for agents with a valid override", async () => {
  const menu = readyMenu([]);
  globals.__herdrReadTextFile = async () =>
    '{"programs":{"claude":{"run":["/opt/claude"]},"codex":{"run":["bad",3]}}}';
  assert.deepEqual(
    await withLocalProgramRuns([claude, { key: "codex", run: ["codex"] }, { key: "gemini" }]),
    [{ ...claude, run: ["/opt/claude"] }, { key: "codex", run: ["codex"] }, { key: "gemini" }],
  );
  globals.__herdrReadTextFile = async () => "{broken";
  assert.deepEqual(await withLocalProgramRuns([claude]), [claude]);
  globals.__herdrReadTextFile = async () => null;
  assert.deepEqual(await withLocalProgramRuns(null), []);
});

test("New Terminal opens a tab in the active space, in its folder when it has one, and moves it last", () => {
  const menu = new NewTabMenu();
  menu.createRows()[0].run?.();
  spaceList = [{ id: "t", active: true, folder: "", machine: null, tabs: [{}, {}, {}] }];
  menu.createRows()[0].run?.();
  spaceList = [];
  menu.createRows()[0].run?.();
  assert.deepEqual(runs, [
    ["tab.new", { space: "s", folder: "/repo" }],
    ["tab.move", { index: 1 }],
    ["tab.new", { space: "t" }],
    ["tab.move", { index: 4 }],
    ["tab.new", {}],
  ]);
});

test("the New Terminal hint spells each shortcut for the host platform", () => {
  assert.equal(hintFor("ctrl-shift-t"), "Ctrl+Shift+T");
  assert.equal(hintFor("ctrl-shift-t", "macos"), "⌃⇧T");
  assert.equal(hintFor("secondary-n"), "Ctrl+N");
  assert.equal(hintFor("secondary-n", "macos"), "⌘N");
  assert.equal(hintFor("super-x"), "Super+X");
  assert.equal(hintFor("win-x", "macos"), "⌘X");
  assert.equal(hintFor("ctrl-A"), "Ctrl+Shift+A");
  assert.equal(hintFor("cmd--"), "Super+-");
  assert.equal(hintFor("cmd--", "macos"), "⌘-");
  assert.equal(hintFor("ctrl-enter"), "Ctrl+Enter");
  assert.equal(hintFor("ctrl-k ctrl-j", "macos"), "⌃K ⌃J");
  assert.equal(hintFor("   "), "");
  host.keys = [];
  assert.equal(new NewTabMenu().createRows()[0].hint, "");
});

test("hovering New Terminal shows its tip with the shortcut as keycaps, and leaving hides it", () => {
  const { cx } = context();
  host.keys = [{ section: "global", action: `${APP_PREFIX}-header.new-tab`, keys: "ctrl-shift-t" }];
  const menu = readyMenu([]);
  listener<Listener>(byId(palette(menu), NEW_TAB_MENU__NEW_TERMINAL_TAB_ID), "on_hover")(true, cx);
  assert.equal(menu.tipHot, "new-terminal");
  const shown = texts(palette(menu));
  assert.ok(shown.includes("New Terminal"));
  assert.ok(shown.includes("Ctrl"));
  assert.ok(shown.includes("Shift"));
  assert.ok(shown.includes("T"));
  globals.__herdrWindow = () => ({ platform: "macos" });
  assert.ok(texts(palette(menu)).includes("⇧"));
  listener<Listener>(byId(palette(menu), NEW_TAB_MENU__NEW_TERMINAL_TAB_ID), "on_hover")(false, cx);
  assert.equal(menu.tipHot, null);
  assert.equal(texts(palette(menu)).includes("New Terminal"), false);
});

test("FreeBuff appears only when detected and launches its configured command, and Agent Settings opens the agents layout", () => {
  const menu = readyMenu([]);
  menu.freebuff = true;
  menu.catalog.state.agents = [{ key: "freebuff", run: ["/opt/freebuff"] }];
  assert.deepEqual(labels(menu), ["New Terminal", "FreeBuff CLI", "Agent Settings"]);
  menu.agentRows()[0].run?.();
  menu.agentRows()[1].run?.();
  assert.deepEqual(runs, [
    ["tab.new", { space: "s", folder: "/repo", argv: ["env", "HERDR_ENV=1", "/opt/freebuff"] }],
    ["layout.select", { stack: "main-content", child: "agent-settings-page" }],
  ]);
  menu.freebuff = false;
  assert.deepEqual(
    menu.agentRows().map((row) => row.label),
    ["Agent Settings"],
  );
});

test("agent icons: tinted program icons are svg, plain ones images, and each palette button names its own asset", () => {
  const menu = readyMenu([
    { ...claude, icon: "claude.svg", tint: true },
    { ...gemini, icon: "gemini.svg" },
  ]);
  menu.freebuff = true;
  assert.deepEqual(iconSources(palette(menu)), [
    ["svg", `mods/${APP_PREFIX}/assets/square-terminal--agent-flyout.svg`],
    ["svg", "claude.svg"],
    ["image", "gemini.svg"],
    ["image", `mods/${APP_PREFIX}/assets/freebuff--tab-dropdown.svg`],
    ["svg", `mods/${APP_PREFIX}/assets/bot.svg`],
  ]);
});

test("with more agents than fit, the bar pages with its arrows and the wheel, and clamps at both ends", () => {
  const { cx } = context();
  const menu = readyMenu(
    ["claude", "codex", "pi", "opencode", "cursor"].map((key) => ({
      key,
      name: key,
      installed: true,
      run: [key],
    })),
  );
  const bar = tree(NewTabAgentBar({ menu }));
  const previous = byLabel(bar, "Previous agents");
  const next = byLabel(bar, "More agents");
  assert.equal(opacityOf(previous), 0.35);
  assert.equal(
    previous.calls.some(([name]) => name === "on_click"),
    false,
  );
  listener<Listener>(next, "on_click")({}, cx);
  assert.equal(menu.agentAt, 1);
  listener<Listener>(next, "on_click")({}, cx);
  assert.equal(menu.agentAt, 1);
  assert.equal(opacityOf(byLabel(tree(NewTabAgentBar({ menu })), "More agents")), 0.35);
  assert.equal(opacityOf(byLabel(tree(NewTabAgentBar({ menu })), "Previous agents")), 1);
  const wheel = listener<Listener>(bar[0], "on_scroll_wheel");
  wheel({ delta: { y: -1 } }, cx);
  assert.equal(menu.agentAt, 0);
  wheel({ delta: { y: 0 } }, cx);
  assert.equal(menu.agentAt, 0);
  wheel({ delta: { y: 1 } }, cx);
  wheel({ delta: { y: 1 } }, cx);
  assert.equal(menu.agentAt, 1);
});

test("hovering an arrow closes an open agent popup and forgets the hovered agent", () => {
  const { cx } = context();
  const menu = readyMenu([
    claude,
    gemini,
    omp,
    { key: "codex", installed: true },
    { key: "pi", installed: true },
  ]);
  sharedValues.set(AGENT_LAUNCH_OPTIONS_SHARED_KEY, { id: "ov-3", key: "claude" });
  menu.hoverAgent = claude;
  const next = byLabel(tree(NewTabAgentBar({ menu })), "More agents");
  listener<Listener>(next, "on_hover")(false, cx);
  assert.equal(menu.hoverAgent, claude);
  listener<Listener>(next, "on_hover")(true, cx);
  assert.equal(menu.hoverAgent, null);
  assert.deepEqual(closedOverlays, ["ov-3"]);
  assert.equal(sharedValues.get(AGENT_LAUNCH_OPTIONS_SHARED_KEY), null);
});

test("moving onto a configurable agent opens its popup beside the bar, and moving onto a plain button closes it", () => {
  const { cx } = context();
  const menu = readyMenu([claude]);
  const bar = tree(NewTabAgentBar({ menu }));
  listener<Listener>(bar[0], "on_mouse_move")(trackEvent);
  assert.deepEqual(menu.menuEdge, { left: 90, right: 290, bottom: 91 });
  assert.equal(overlays.length, 0);
  listener<Listener>(byId(bar, `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}claude`), "on_mouse_move")(
    { local_position: { x: 1, y: 1 }, bounds: { width: 36, height: 36 } },
    cx,
  );
  assert.equal(menu.hoveredItemId, "claude");
  assert.equal(menu.highlightedItemId, "claude");
  assert.equal(menu.hoverAgent, claude);
  assert.deepEqual(overlays, [
    {
      mod: `${APP_PREFIX}-agent-launch-options`,
      key: "claude",
      kind: "window",
      width: 480,
      at: { x: 8, y: 97 },
      props: {
        menu: undefined,
        space: "s",
        name: "Claude",
        key: "claude",
        argv: ["claude"],
        icon: undefined,
        tint: undefined,
        launchNow: false,
      },
    },
  ]);
  assert.deepEqual(sharedValues.get(AGENT_LAUNCH_OPTIONS_SHARED_KEY), {
    id: "ov-1",
    key: "claude",
  });
  const settings = listener<Listener>(
    byId(bar, NEW_TAB_MENU__OPEN_AGENT_SETTINGS_ID),
    "on_mouse_move",
  );
  settings({}, cx);
  assert.equal(menu.hoverAgent, claude);
  assert.equal(menu.at, 1);
  settings({ local_position: { x: 1, y: 1 }, bounds: { width: 36, height: 36 } }, cx);
  assert.equal(menu.hoverAgent, null);
  assert.deepEqual(closedOverlays, ["ov-1"]);
  assert.equal(sharedValues.get(AGENT_LAUNCH_OPTIONS_SHARED_KEY), null);
  assert.equal(menu.at, 2);
});

test("pointer moves without geometry leave the menu edge unset", () => {
  const menu = readyMenu([claude]);
  const bar = tree(NewTabAgentBar({ menu }));
  listener<Listener>(bar[0], "on_mouse_move")({ position: { x: 1, y: 1 }, bounds: undefined });
  listener<Listener>(
    bar[0],
    "on_mouse_move",
  )({
    position: { x: 1, y: 1 },
    local_position: { x: 0, y: 0 },
  });
  assert.equal(menu.menuEdge, null);
});

test("a click on a configurable agent closes the menu and opens its popup in launch mode, only when it is installed here", () => {
  const { cx } = context();
  propsValue = { overlay: "menu-ov" };
  const menu = readyMenu([claude]);
  listener<Listener>(
    byId(tree(NewTabAgentBar({ menu })), `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}claude`),
    "on_click",
  )({}, cx);
  assert.equal(menu.selectedItemId, "claude");
  assert.deepEqual(closedOverlays, ["menu-ov"]);
  assert.equal(overlays.length, 1);
  assert.equal(overlays[0].props.launchNow, true);
  assert.equal(overlays[0].props.key, "claude");
  readyMenu([{ ...claude, installed: false }]).launchConfigured(claude);
  new NewTabMenu().launchConfigured(claude);
  spaceList = [{ id: "s", active: true, machine: "box", folder: "/repo" }];
  readyMenu([claude]).launchConfigured(claude);
  assert.equal(overlays.length, 1);
});

test("a popup for the same agent is not reopened on hover, and another agent's popup replaces it", () => {
  sharedValues.set(AGENT_LAUNCH_OPTIONS_SHARED_KEY, { id: "ov-7", key: "claude" });
  const menu = readyMenu([claude, gemini]);
  menu.hoverConfig(claude, false);
  menu.hoverConfig(claude, true);
  assert.equal(overlays.length, 0);
  assert.deepEqual(closedOverlays, []);
  menu.hoverConfig(claude, true, true);
  assert.deepEqual(closedOverlays, ["ov-7"]);
  assert.equal(overlays.length, 1);
  assert.equal(overlays[0].props.launchNow, true);
  assert.deepEqual(sharedValues.get(AGENT_LAUNCH_OPTIONS_SHARED_KEY), {
    id: "ov-1",
    key: "claude",
  });
  menu.hoverConfig(gemini, true);
  assert.deepEqual(closedOverlays, ["ov-7", "ov-1"]);
  assert.equal(overlays.length, 2);
  assert.equal(overlays[1].props.key, "gemini");
  assert.deepEqual(sharedValues.get(AGENT_LAUNCH_OPTIONS_SHARED_KEY), {
    id: "ov-2",
    key: "gemini",
  });
});

test("closing the popup or the menu removes their overlays and clears the popup record", () => {
  propsValue = { overlay: "menu-ov" };
  const menu = readyMenu([]);
  menu.closeAgentLaunchOptions();
  assert.deepEqual(closedOverlays, []);
  assert.equal(sharedValues.has(AGENT_LAUNCH_OPTIONS_SHARED_KEY), false);
  sharedValues.set(AGENT_LAUNCH_OPTIONS_SHARED_KEY, { id: "ov-4" });
  menu.closeAgentLaunchOptions();
  assert.deepEqual(closedOverlays, ["ov-4"]);
  assert.equal(sharedValues.get(AGENT_LAUNCH_OPTIONS_SHARED_KEY), null);
  sharedValues.set(AGENT_LAUNCH_OPTIONS_SHARED_KEY, { key: "codex" });
  menu.closeMenu();
  assert.deepEqual(closedOverlays, ["ov-4", "menu-ov"]);
  assert.equal(sharedValues.get(AGENT_LAUNCH_OPTIONS_SHARED_KEY), null);
});

test("a left mouse down inside the palette stops propagation, and a mouse down outside closes the menu", () => {
  const { cx } = context();
  propsValue = { overlay: "menu-ov" };
  const menu = readyMenu([claude]);
  const root = palette(menu)[0];
  let stopped = 0;
  const down = root.calls.find(([key]) => key === "on_mouse_down");
  assert.ok(down);
  assert.equal(down[1][0], "left");
  (down[1][1] as (event: unknown, cx: unknown) => void)(
    {},
    { ...cx, stop_propagation: () => (stopped += 1) },
  );
  assert.equal(stopped, 1);
  assert.deepEqual(closedOverlays, []);
  listener<Listener>(root, "on_mouse_down_out")({}, cx);
  assert.deepEqual(closedOverlays, ["menu-ov"]);
});

test("the palette's keys and wheel move its highlight, other keys do nothing, and Escape closes the menu", () => {
  const { cx } = context();
  propsValue = { overlay: "menu-ov" };
  const menu = readyMenu([claude, gemini]);
  const root = palette(menu)[0];
  const press = (key: string) => listener<Listener>(root, "on_key_down")({ key }, cx);
  press("down");
  assert.equal(menu.at, 1);
  assert.equal(menu.highlightedItemId, menu.list()[1].id);
  assert.equal(menu.hoveredItemId, null);
  assert.equal(menu.selectedItemId, null);
  press("end");
  assert.equal(menu.at, 3);
  press("up");
  assert.equal(menu.at, 2);
  press("home");
  assert.equal(menu.at, 0);
  press("right");
  assert.equal(menu.at, 1);
  press("left");
  assert.equal(menu.at, 0);
  const before = notifications;
  press("q");
  assert.equal(menu.at, 0);
  assert.equal(notifications, before);
  listener<Listener>(root, "on_scroll_wheel")({ delta: { y: 1 } }, cx);
  assert.equal(menu.at, 1);
  listener<Listener>(root, "on_scroll_wheel")({ delta: { y: 0 } }, cx);
  assert.equal(menu.at, 1);
  listener<Listener>(root, "on_scroll_wheel")({ delta: { y: -1 } }, cx);
  assert.equal(menu.at, 0);
  press("escape");
  assert.deepEqual(closedOverlays, ["menu-ov"]);
  assert.equal(menu.modelSelection.state.agent, null);
});

test("in the model picker, keys move through the models, Enter launches the highlighted one, and Escape goes back", () => {
  const { cx } = context();
  const menu = readyMenu([gemini]);
  menu.init({}, cx as never);
  menu.catalog.state.agents = [gemini];
  menu.disabledReady = true;
  menu.herdrEnvReady = true;
  assert.equal(menu.focusedTarget, "menu");
  menu.at = 2;
  menu.pickModel(gemini, cx as never);
  assert.equal(menu.focusedTarget, "filter");
  const picker = palette(menu)[0];
  const press = (key: string) => listener<Listener>(picker, "on_key_down")({ key }, cx);
  press("end");
  assert.equal(menu.at, 4);
  press("down");
  assert.equal(menu.at, 0);
  press("up");
  assert.equal(menu.at, 4);
  press("home");
  assert.equal(menu.at, 0);
  press("down");
  press("enter");
  assert.deepEqual(runs, [
    [
      "tab.new",
      {
        space: "s",
        folder: "/repo",
        argv: ["env", "HERDR_ENV=1", "gemini", "-m", "gemini-3-pro-preview"],
      },
    ],
  ]);
  press("escape");
  assert.equal(menu.modelSelection.state.agent, null);
  assert.equal(menu.at, 2);
  assert.equal(menu.focusedTarget, "menu");
});

test("the model picker lists Default first, filters by label or id, and says why a list is empty", () => {
  const { cx } = context();
  const menu = readyMenu([gemini]);
  menu.pickModel(gemini, cx as never);
  assert.deepEqual(labels(menu), [
    "Default",
    "Gemini 3 Pro Preview",
    "Gemini 3 Flash Preview",
    "Gemini 2.5 Pro",
    "Gemini 2.5 Flash",
  ]);
  menu.modelSelection.state.filter = " 2.5 ";
  assert.deepEqual(labels(menu), ["Default", "Gemini 2.5 Pro", "Gemini 2.5 Flash"]);
  menu.modelSelection.state.filter = "zzz";
  assert.deepEqual(labels(menu), ["Default", "No models match"]);
  const probing = readyMenu([omp]);
  probing.pickModel(omp, cx as never);
  assert.deepEqual(labels(probing), ["Default", "Asking the agent…"]);
  probing.modelSelection.state.failed = true;
  assert.deepEqual(labels(probing), ["Default", "Could not list its models"]);
  probing.modelSelection.state.models = [];
  assert.deepEqual(labels(probing), ["Default", "No models listed"]);
  probing.modelSelection.state.models = [{ id: "x/y", label: "X Y" }];
  assert.deepEqual(labels(probing), ["Default", "X Y"]);
  assert.equal(probing.list()[1].hint, "x/y");
});

test("a reported default model keeps the dedicated Default row identity", () => {
  const { cx } = context();
  const menu = readyMenu([omp]);
  menu.pickModel(omp, cx as never);
  menu.modelSelection.state.models = [
    { id: "default", label: "Provider default" },
    { id: "alpha", label: "Alpha" },
  ];

  assert.deepEqual(
    menu.modelRows().map((row) => row.id),
    ["omp-default", "omp-alpha"],
  );
  assert.deepEqual(labels(menu), ["Default", "Alpha"]);
  const ids = palette(menu)
    .flatMap(({ calls }) => calls.filter(([name]) => name === "id").map(([, args]) => args[0]))
    .filter(
      (id): id is string =>
        typeof id === "string" && id.startsWith(NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX),
    );
  assert.deepEqual(ids, [
    `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}omp-default`,
    `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}omp-alpha`,
  ]);
  assert.equal(new Set(ids).size, ids.length);
});

test("repeated provider model IDs keep the first row in provider order", () => {
  const { cx } = context();
  const menu = readyMenu([omp]);
  menu.pickModel(omp, cx as never);
  menu.modelSelection.state.models = [
    { id: "alpha", label: "Alpha first" },
    { id: "beta", label: "Beta" },
    { id: "alpha", label: "Alpha duplicate" },
  ];

  assert.deepEqual(
    menu.modelRows().map((row) => row.id),
    ["omp-default", "omp-alpha", "omp-beta"],
  );
  assert.deepEqual(labels(menu), ["Default", "Alpha first", "Beta"]);
  const ids = palette(menu)
    .flatMap(({ calls }) => calls.filter(([name]) => name === "id").map(([, args]) => args[0]))
    .filter(
      (id): id is string =>
        typeof id === "string" && id.startsWith(NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX),
    );
  assert.deepEqual(ids, [
    `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}omp-default`,
    `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}omp-alpha`,
    `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}omp-beta`,
  ]);
  assert.equal(new Set(ids).size, ids.length);
});

test("Enter on a disabled row does nothing, and the highlight never lands on a disabled row", () => {
  const { cx } = context();
  const menu = readyMenu([omp]);
  menu.pickModel(omp, cx as never);
  menu.modelSelection.state.models = [];
  assert.deepEqual(labels(menu), ["Default", "No models listed"]);
  menu.at = 1;
  listener<Listener>(palette(menu)[0], "on_key_down")({ key: "enter" }, cx);
  assert.deepEqual(runs, []);
  assert.equal(menu.modelSelection.state.agent?.key, "omp");
  menu.at = 0;
  menu.move(1);
  assert.equal(menu.at, 0);
  menu.edge(true);
  assert.equal(menu.at, 0);
  menu.edge(false);
  assert.equal(menu.at, 0);
});

test("clicking an agent with a fixed model list opens its model picker in place", () => {
  const { cx } = context();
  const menu = readyMenu([claude, gemini]);
  listener<Listener>(
    byId(tree(NewTabAgentBar({ menu })), `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}gemini`),
    "on_click",
  )({}, cx);
  assert.equal(menu.modelSelection.state.agent?.key, "gemini");
  assert.equal(notifications, 1);
  assert.deepEqual(labels(menu), [
    "Default",
    "Gemini 3 Pro Preview",
    "Gemini 3 Flash Preview",
    "Gemini 2.5 Pro",
    "Gemini 2.5 Flash",
  ]);
  assert.deepEqual(runs, []);
});

test("the picker's wheel moves its highlight, hovering a model row highlights it, and its Back row returns", () => {
  const { cx } = context();
  const menu = readyMenu([gemini]);
  menu.pickModel(gemini, cx as never);
  const nodes = palette(menu);
  listener<Listener>(nodes[0], "on_scroll_wheel")({ delta: { y: 1 } }, cx);
  assert.equal(menu.at, 1);
  listener<Listener>(nodes[0], "on_scroll_wheel")({ delta: { y: 0 } }, cx);
  assert.equal(menu.at, 1);
  listener<Listener>(
    byId(nodes, `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}gemini-gemini-2.5-pro`),
    "on_hover",
  )(true, cx);
  assert.equal(menu.at, 3);
  listener<Listener>(
    byId(nodes, `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}gemini-gemini-2.5-pro`),
    "on_hover",
  )(true, cx);
  assert.equal(menu.at, 3);
  listener<Listener>(byId(nodes, NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID), "on_click")({}, cx);
  assert.equal(menu.modelSelection.state.agent, null);
  assert.equal(menu.at, 0);
});

test("typing in the search box filters the list and resets the highlight, and Enter runs the highlighted row", async () => {
  const { cx, jobs } = context();
  const menu = new NewTabMenu();
  menu.init({}, cx as never);
  for (const job of jobs) await job(cx);
  const change = host.inputHandlers.get("change");
  const submit = host.inputHandlers.get("submit");
  assert.ok(change && submit);
  menu.at = 2;
  host.text = "Gem";
  change({}, cx);
  assert.equal(menu.modelSelection.state.filter, "Gem");
  assert.equal(menu.at, 0);
  submit({}, cx);
  assert.deepEqual(runs, [
    ["tab.new", { space: "s", folder: "/repo" }],
    ["tab.move", { index: 1 }],
  ]);
});

test("a configured FreeBuff agent is listed without an installed flag, and an unconfigured one still appears", () => {
  const menu = readyMenu([{ key: "freebuff", run: ["/opt/freebuff"] }]);
  menu.freebuff = true;
  assert.deepEqual(
    menu.agentRows().map((row) => row.label),
    ["FreeBuff CLI", "Agent Settings"],
  );
});

test("model selector IDs survive reorder, filtering, insertion and removal", () => {
  const { cx } = context();
  const menu = readyMenu([omp]);
  menu.pickModel(omp, cx as never);
  const selectorIds = () =>
    palette(menu)
      .flatMap(({ calls }) => calls.filter(([name]) => name === "id").map(([, args]) => args[0]))
      .filter(
        (id): id is string =>
          typeof id === "string" && id.startsWith(NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX),
      );
  const alpha = { id: "alpha", label: "Alpha" };
  const beta = { id: "beta", label: "Beta" };
  const alphaId = `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}omp-alpha`;
  const betaId = `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}omp-beta`;
  const defaultId = `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}omp-default`;
  menu.modelSelection.state.models = [alpha, beta, { id: "removed", label: "Removed" }];
  assert.ok(selectorIds().includes(alphaId));
  assert.ok(selectorIds().includes(betaId));

  menu.modelSelection.state.models = [
    beta,
    { id: "inserted", label: "Inserted" },
    { ...alpha, label: "Renamed" },
  ];
  assert.deepEqual(selectorIds(), [
    defaultId,
    betaId,
    `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}omp-inserted`,
    alphaId,
  ]);
  menu.modelSelection.state.filter = "alpha";
  assert.deepEqual(selectorIds(), [defaultId, alphaId]);
  menu.modelSelection.state.filter = "beta";
  assert.deepEqual(selectorIds(), [defaultId, betaId]);
});

test("popup centers under the menu, then clamps to the viewport", () => {
  const menu = new NewTabMenu();
  const agent: AgentRow = { key: "codex" };
  assert.equal(menu.agentLaunchOptionsAt(agent), "pointer");
  for (const [width, left, right, bottom, x, y] of [
    [1200, 400, 600, 60, 260, 66],
    [900, 100, 200, 80, 8, 86],
    [700, 380, 480, 90, 190, 96],
    [350, 30, 140, 100, 8, 106],
  ]) {
    vi.stubGlobal("window", { viewport_size: () => ({ width, height: 600 }) });
    menu.rowEdge = { key: "codex", left, right, bottom };
    assert.deepEqual(menu.agentLaunchOptionsAt(agent), { x, y });
  }
});

test("local inventory is ready after probes, managed commands launch only while enabled", async () => {
  const agent: AgentRow = { key: "kimi", installed: true, name: "Kimi", run: ["kimi", "--local"] };
  const inventory = { at: Date.now(), agents: [agent], disabled: [] as string[], freebuff: false };
  sharedValues.set("agent-manager.inventory", inventory);
  globals.__herdrReadTextFile = async (path) =>
    path === "/home/agent-manager.json" ? '{"disabled":["codex"]}' : null;
  globals.__herdrChecking = () => false;
  globals.__herdrExec = async (command) => ({ code: command === "zsh" ? 0 : 1 });
  host.known = [{ ...agent }];
  const menu = new NewTabMenu();
  const { cx, jobs } = context();
  menu.init({}, cx as never);
  assert.deepEqual(menu.agentRows(), []);
  for (const task of jobs) await task(cx);
  assert.ok(menu.disabled.has("codex"));
  assert.deepEqual(
    menu.agentRows().map((row) => row.label),
    ["Kimi", "FreeBuff CLI", "Agent Settings"],
  );
  const nodes = palette(menu);
  assert.ok(byId(nodes, NEW_TAB_MENU__POPUP_ID));
  assert.deepEqual(labels(menu), ["New Terminal", "Kimi", "FreeBuff CLI", "Agent Settings"]);
  const row = menu.agentRows()[0];
  row.run?.();
  inventory.disabled.push("kimi");
  row.run?.();
  assert.deepEqual(runs, [
    [
      "tab.new",
      { space: "s", folder: "/repo", argv: ["env", "HERDR_ENV=1", ...(agent.run ?? [])] },
    ],
  ]);
});

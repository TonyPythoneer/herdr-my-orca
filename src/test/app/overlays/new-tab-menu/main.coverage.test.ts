import { defineModel } from "@/app/runtime/model";
import { APP_PREFIX } from "@/settings/definitions/app";
import assert from "node:assert/strict";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import { InputState } from "@/test/stubs/gpui-base";
import NewTabMenu, { resetDisabledAgents } from "@/app/overlays/new-tab-menu/NewTabMenu.herdr";
import { resetAgentCatalog } from "@/app/overlays/new-tab-menu/new-tab-menu-agent-catalog";
import { AGENT_BAR_CACHE_KEY } from "@/app/stores/agent/agent-bar-cache";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import NewTabAgentBar from "@/app/overlays/new-tab-menu/NewTabAgentBar.herdr";
import {
  NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID,
  NEW_TAB_MENU__MODEL_PICKER_ID,
  NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX,
  NEW_TAB_MENU__NEW_TERMINAL_TAB_ID,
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
  const rendered: Array<[string, unknown]> = [];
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
          if (key.startsWith("on_")) rendered.push([key, values[0]]);
          return proxy;
        };
      },
    });
    calls.set(proxy, recorded);
    return proxy;
  }
  return { calls, make, rendered };
});

const host = vi.hoisted(() => ({
  known: [] as AgentRow[],
  knownError: null as Error | null,
  keys: [] as Array<{ section: string; action: string; keys: string }>,
  text: "",
  inputHandlers: new Map<string, (...args: unknown[]) => unknown>(),
  effects: [] as unknown[][],
}));

vi.mock("@/test/stubs/gpui-kit.ts", () => ({
  View: class {},
  div: () => builder.make("div"),
  svg: (path: string) => builder.make("svg", path),
  image: (path: string) => builder.make("image", path),
  PathBuilder: {
    fill: () => ({
      add_polygon: (points: unknown) => ({ build: () => points }),
    }),
  },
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
        host.effects.push(["input.set_value", value]);
        host.text = value;
      },
      focus() {
        host.effects.push(["input.focus"]);
      },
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
    knownAgents: async (opts: unknown) => {
      host.effects.push(["knownAgents", opts]);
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
  ["tab-dropdown--item-back", NEW_TAB_MENU__BACK_TO_AGENT_LIST_ID],
  ["tab-dropdown--item-claude", `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}claude`],
  [
    "tab-dropdown--item-gemini-gemini-2.5-pro",
    `${NEW_TAB_MENU__SELECT_MODEL_ID_PREFIX}gemini-gemini-2.5-pro`,
  ],
] as const;

function plain(value: unknown): unknown {
  return JSON.parse(
    JSON.stringify(value ?? null, (key, item: unknown) => {
      if (typeof item === "function") return "fn";
      if (key === "at" && typeof item === "number" && item > 1e12) return "<now>";
      return item;
    }),
  );
}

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
      host.effects.push(["localStorage.setItem", key, value.replace(/"at":\d+/g, '"at":"<now>"')]);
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
  resetAgentCatalog();
  resetDisabledAgents();
  host.effects.length = 0;
  builder.rendered.length = 0;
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
    if (key !== AGENT_BAR_CACHE_KEY) host.effects.push(["setShared", key, plain(value)]);
  };
  globals.__herdrSpaces = () => spaceList;
  globals.__herdrRun = (...args) => {
    runs.push(args);
    host.effects.push(["run", ...((plain(args) as unknown[]) ?? [])]);
  };
  globals.__herdrReadTextFile = async () => null;
  globals.__herdrChecking = () => true;
  globals.__herdrExec = async (command, args) => {
    host.effects.push(["exec", command, args]);
    throw new Error("no program");
  };
  globals.__herdrWindow = () => ({ platform: "linux" });
  globals.__herdrProps = () => propsValue;
  globals.__herdrOpenOverlay = (spec) => {
    overlays.push(spec);
    host.effects.push(["openOverlay", plain(spec)]);
    return `ov-${overlays.length}`;
  };
  globals.__herdrCloseOverlay = (id) => {
    closedOverlays.push(id);
    host.effects.push(["closeOverlay", id]);
  };
  vi.stubGlobal("window", {
    paint_path: (points: unknown, color: unknown) => builder.make("paint_path", points, color),
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

function context() {
  const jobs: Array<(cx: unknown) => unknown> = [];
  const cx = {
    focus_handle: () => ({
      focus() {
        host.effects.push(["focus"]);
      },
    }),
    spawn: (job: (cx: unknown) => unknown) => {
      jobs.push(job);
    },
    notify() {
      notifications += 1;
      host.effects.push(["notify"]);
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
  globals.__herdrReadTextFile = async () => '{"disabled":["codex"],"herdrEnv":false}';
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

test("FreeBuff appears only when detected and launches its configured command, with no Agent Settings row", () => {
  const menu = readyMenu([]);
  menu.freebuff = true;
  menu.catalog.state.agents = [{ key: "freebuff", run: ["/opt/freebuff"] }];
  assert.deepEqual(labels(menu), ["New Terminal", "FreeBuff CLI"]);
  menu.agentRows()[0].run?.();
  assert.deepEqual(runs, [
    ["tab.new", { space: "s", folder: "/repo", argv: ["env", "HERDR_ENV=1", "/opt/freebuff"] }],
    ["tab.move", { index: 1 }],
  ]);
  menu.freebuff = false;
  assert.deepEqual(menu.agentRows(), []);
});

test("unofficial agent tip popup opens to the right, New Terminal to the left", () => {
  const menu = readyMenu([]);
  menu.freebuff = true;
  const nodes = palette(menu);
  const anchorOf = (tip: string) => {
    const card = nodes.find(
      (node) =>
        node.name === "HoverCard" && node.args[0] === `${NEW_TAB_MENU__TIP_ID_PREFIX}${tip}`,
    );
    assert.ok(card, `no HoverCard for ${tip}`);
    return card.calls.find(([name]) => name === "anchor")?.[1][0];
  };
  assert.equal(anchorOf("freebuff"), "left_center");
  assert.equal(anchorOf("new-terminal"), "right_center");
});

test("both palette columns stack top-to-bottom flush with the top", () => {
  const menu = readyMenu([claude]);
  const nodes = palette(menu);
  const root = nodes[0];
  assert.equal(root.name, "h_flex");
  assert.ok(
    root.calls.some(([name]) => name === "items_start"),
    "palette rows flush top",
  );
  const columns = nodes.filter((node) => node.name === "v_flex");
  assert.ok(columns.length >= 2, "operation and agent columns render");
  for (const column of columns)
    assert.ok(
      column.calls.some(([name]) => name === "justify_start"),
      "column stacks from the top",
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
  ]);
});

test("with more agents than fit, the vertical bar shows every agent and has no paging arrows", () => {
  const keys = ["claude", "codex", "pi", "opencode", "cursor", "kimi", "grok"];
  const menu = readyMenu(
    keys.map((key) => ({
      key,
      name: key,
      installed: true,
      run: [key],
    })),
  );
  const bar = tree(NewTabAgentBar({ menu }));
  for (const key of keys)
    assert.ok(byId(bar, `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}${key}`), key);
  const root = palette(menu)[0];
  assert.equal(root.calls.find(([name]) => name === "w")?.[1][0], 97);
  const arrowLabels = bar.flatMap((node) =>
    node.calls
      .filter(([name]) => name === "accessibility_label")
      .map(([, args]) => args[0])
      .filter((label) => label === "Previous agents" || label === "More agents"),
  );
  assert.deepEqual(arrowLabels, []);
  const arrowIds = bar.flatMap((node) =>
    node.calls
      .filter(([name]) => name === "id")
      .map(([, args]) => args[0])
      .filter(
        (id) =>
          id === "new-tab-menu--previous-agents-button" ||
          id === "new-tab-menu--more-agents-button",
      ),
  );
  assert.deepEqual(arrowIds, []);
  assert.deepEqual(
    menu.agentRows().map((row) => row.id),
    keys,
  );
});

test("moving onto a configurable agent opens its popup beside the bar, and moving onto a plain button closes it", () => {
  const { cx } = context();
  const menu = readyMenu([claude]);
  const bar = tree(NewTabAgentBar({ menu }));
  listener<Listener>(bar[0], "on_mouse_move")(trackEvent);
  assert.deepEqual(menu.menuEdge, { left: 35, right: 296, top: 39, bottom: 91 });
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
      width: 306,
      at: { x: 302, y: 39 },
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
  assert.equal(menu.at, 2);
  press("up");
  assert.equal(menu.at, 1);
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
    ["tab.move", { index: 1 }],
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
    ["FreeBuff CLI"],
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

test("popup shows beside the menu on the right, flips left when it does not fit, and unofficial agents always stay right", () => {
  const menu = new NewTabMenu();
  const agent: AgentRow = { key: "codex" };
  assert.equal(menu.agentLaunchOptionsAt(agent), "pointer");
  for (const [width, left, right, top, x, y] of [
    [1200, 400, 600, 60, 606, 60],
    [900, 100, 200, 80, 206, 80],
    [700, 380, 480, 90, 68, 90],
    [350, 30, 140, 100, 8, 100],
  ]) {
    vi.stubGlobal("window", { viewport_size: () => ({ width, height: 600 }) });
    menu.rowEdge = { key: "codex", left, right, top, bottom: top };
    assert.deepEqual(menu.agentLaunchOptionsAt(agent), { x, y });
  }
  vi.stubGlobal("window", { viewport_size: () => ({ width: 700, height: 600 }) });
  const unofficial: AgentRow = { key: "freebuff" };
  menu.rowEdge = { key: "freebuff", left: 380, right: 480, top: 90, bottom: 90 };
  assert.deepEqual(menu.agentLaunchOptionsAt(unofficial), { x: 386, y: 90 });
  menu.rowEdge = { key: "deepai-code", left: 380, right: 480, top: 90, bottom: 90 };
  assert.deepEqual(menu.agentLaunchOptionsAt({ key: "deepai-code" }), { x: 68, y: 90 });
});

test("a saved unofficial order applies to the list the clicks index into", () => {
  sharedValues.set("rail.order", { unofficial: ["deepai-code", "freebuff"], providers: [] });
  const menu = readyMenu([]);
  menu.freebuff = true;
  menu.deepaiCode = true;
  assert.deepEqual(
    menu.list().map((row) => row.id),
    ["new-terminal", "deepai-code", "freebuff"],
  );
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
    ["Kimi", "FreeBuff CLI", "DeepAI Code Chat"],
  );
  const nodes = palette(menu);
  assert.ok(byId(nodes, NEW_TAB_MENU__POPUP_ID));
  assert.deepEqual(labels(menu), ["New Terminal", "Kimi", "FreeBuff CLI", "DeepAI Code Chat"]);
  const row = menu.agentRows()[0];
  row.run?.();
  inventory.disabled.push("kimi");
  row.run?.();
  assert.deepEqual(runs, [
    [
      "tab.new",
      { space: "s", folder: "/repo", argv: ["env", "HERDR_ENV=1", ...(agent.run ?? [])] },
    ],
    ["tab.move", { index: 1 }],
  ]);
});

type BehaviorHost = {
  spaces: Record<string, unknown>[];
  panes: Record<string, unknown>[];
  known: unknown;
  shared: Record<string, unknown>;
  files?: Record<string, unknown>;
  ls?: Record<string, string>;
  exec?: Record<string, unknown>;
  mac?: boolean;
  viewports?: Array<{ width: number; height: number }>;
  viewport?: { width: number; height: number };
  checking?: boolean;
  picked?: string;
  typed?: string;
};
type BehaviorCx = {
  notify(): void;
  spawn(job: (cx: BehaviorCx) => unknown): void;
  focus_handle(): { focus(): void };
  stop_propagation(): void;
  timer: { after(ms: number, fn: () => void): void };
};
type OpenedMenu = {
  menu: NewTabMenu;
  cx: BehaviorCx;
  jobs: Array<(cx: BehaviorCx) => unknown>;
  timers: Array<[number, () => void]>;
};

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

const HOSTS: Record<string, BehaviorHost> = {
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
      "/home/agent-manager.json": '{"disabled":["codex"]}',
      "/home/programs.json": JSON.stringify({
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
    files: { "/home/programs.json": "{", "/home/agent-manager.json": "{" },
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
    files: { "/home/agent-manager.json": new Error("denied") },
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

function failHostValue(value: unknown): unknown {
  if (value instanceof Error) throw value;
  return value;
}

function behaviorCx(opened: {
  jobs: OpenedMenu["jobs"];
  timers: OpenedMenu["timers"];
}): BehaviorCx {
  return {
    notify() {
      notifications += 1;
      host.effects.push(["notify"]);
    },
    spawn: (job) => {
      opened.jobs.push(job);
    },
    focus_handle: () => ({
      focus() {
        host.effects.push(["focus"]);
      },
    }),
    stop_propagation() {},
    timer: {
      after: (ms, fn) => {
        opened.timers.push([ms, fn]);
      },
    },
  };
}

function setupHost(cfg: BehaviorHost): OpenedMenu {
  resetAgentCatalog();
  resetDisabledAgents();
  host.effects.length = 0;
  builder.rendered.length = 0;
  sharedValues.clear();
  for (const [key, value] of Object.entries(cfg.shared)) sharedValues.set(key, value);
  runs.length = 0;
  overlays.length = 0;
  closedOverlays.length = 0;
  notifications = 0;
  propsValue = { overlay: "menu" };
  spaceList = cfg.spaces as unknown as SpaceRow[];
  storage = memoryStorage();
  for (const [key, value] of Object.entries(cfg.ls ?? {})) storage.data.set(key, value);
  vi.stubGlobal("localStorage", storage);
  vi.stubGlobal("window", {
    viewport_size: () => cfg.viewport ?? { width: 1000, height: 700 },
    paint_path: (points: unknown, color: unknown) => builder.make("paint_path", points, color),
  });
  host.text = cfg.typed ?? "";
  host.inputHandlers.clear();
  host.keys = [{ section: "global", action: `${APP_PREFIX}-header.new-tab`, keys: "ctrl-shift-t" }];
  if (cfg.known instanceof Error) {
    host.known = [];
    host.knownError = cfg.known;
  } else {
    host.known = (cfg.known ?? []) as AgentRow[];
    host.knownError = null;
  }
  globals.__herdrChecking = () => Boolean(cfg.checking);
  globals.__herdrReadTextFile = async (path) => {
    const value = failHostValue(cfg.files?.[path]);
    return typeof value === "string" ? value : null;
  };
  globals.__herdrExec = async (command, args) => {
    host.effects.push(["exec", command, args]);
    const spec = cfg.exec ?? {};
    if (command === "zsh") {
      if (String(args?.[1]).includes("deepai-code"))
        return { code: spec.deepaiCode ? 0 : 1, stdout: "" };
      if (spec.freebuff === "throws") throw new Error("no zsh");
      return { code: spec.freebuff ? 0 : 1, stdout: "" };
    }
    const out = failHostValue(spec[command]);
    return { code: 0, stdout: typeof out === "string" ? out : "" };
  };
  globals.__herdrWindow = () => ({ platform: cfg.mac ? "macos" : "linux" });
  const jobs: OpenedMenu["jobs"] = [];
  const timers: OpenedMenu["timers"] = [];
  const cx = behaviorCx({ jobs, timers });
  const menu = new NewTabMenu();
  menu.init({}, cx as never);
  return { menu, cx, jobs, timers };
}

async function settleOpened(opened: OpenedMenu): Promise<void> {
  for (let round = 0; round < 4; round++) {
    for (const job of opened.jobs.splice(0)) await job(opened.cx);
    for (const [, fn] of opened.timers.splice(0)) fn();
    await new Promise((resolve) => setImmediate(resolve));
    if (!opened.jobs.length && !opened.timers.length) break;
  }
}

async function openedHost(cfg: BehaviorHost): Promise<OpenedMenu> {
  const opened = setupHost(cfg);
  await settleOpened(opened);
  return opened;
}

function renderedHandlers(menu: NewTabMenu): Array<[string, unknown]> {
  builder.rendered.length = 0;
  palette(menu);
  return [...builder.rendered];
}

function firstHandler(
  handlers: Array<[string, unknown]>,
  name: string,
): (...args: unknown[]) => unknown {
  const hit = handlers.find(([key]) => key === name);
  assert.ok(hit, `no ${name} handler`);
  return hit[1] as (...args: unknown[]) => unknown;
}

function handlerForLabel(
  menu: NewTabMenu,
  label: string,
  name: string,
): (...args: unknown[]) => unknown {
  const node = byLabel(palette(menu), label);
  return listener<Listener>(node, name);
}

type ListRow = ReturnType<NewTabMenu["list"]>[number];

function kindOf(row: ListRow): string {
  if (row.stay) return "stay";
  if (row.config) return `config:${row.config.key}`;
  return row.run ? "run" : "none";
}

function listOf(menu: NewTabMenu) {
  return menu.list().map((row) => ({
    label: row.label,
    hint: row.hint,
    icon: row.icon,
    image: row.image,
    sep: row.sep,
    section: row.section,
    disabled: row.disabled,
    kind: kindOf(row),
    program: row.program?.key,
  }));
}

const rowEvent = (xPos: number, y: number) => ({
  position: { x: 300 + xPos, y: 100 + y },
  local_position: { x: xPos, y },
  bounds: { width: 272 },
});

function expectStep(step: string, observed: unknown): void {
  assert.ok(step in BEHAVIOR_STEPS, step);
  assert.deepEqual(plain(observed), BEHAVIOR_STEPS[step], step);
}

test.each(Object.entries(HOSTS))("new tab menu renders correctly: %s", async (_name, hostCfg) => {
  const opened = await openedHost(hostCfg);
  const nodes = palette(opened.menu);
  assert.ok(nodes.length > 0);
  assert.deepEqual(duplicateRecordedIds(plain(nodes)), []);
  assert.ok(listOf(opened.menu).length > 0);
});

test("new tab menu paints no selected row until the pointer or keyboard moves, and Enter still picks row 0", async () => {
  const hostCfg = Object.values(HOSTS)[0];
  const paintsSelected = (menu: NewTabMenu) =>
    JSON.stringify(plain(palette(menu))).includes('"#selected"');
  const cases: Array<[string, (x: OpenedMenu) => void, boolean]> = [
    ["on open", () => undefined, false],
    [
      "after a key move",
      (x) => {
        const handlers = renderedHandlers(x.menu);
        firstHandler(handlers, "on_key_down")({ key: "down" }, x.cx);
      },
      true,
    ],
    [
      "after a pointer move over a row",
      (x) => {
        const handlers = renderedHandlers(x.menu);
        for (const [name, fn] of handlers)
          if (name === "on_mouse_move")
            (fn as (...args: unknown[]) => unknown)(rowEvent(10, 5), x.cx);
      },
      true,
    ],
  ];
  for (const [name, act, expected] of cases) {
    const x = await openedHost(hostCfg);
    renderedHandlers(x.menu);
    act(x);
    assert.equal(paintsSelected(x.menu), expected, name);
  }
  const x = await openedHost(hostCfg);
  assert.equal(x.menu.at, 0);
  const handlers = renderedHandlers(x.menu);
  firstHandler(handlers, "on_key_down")({ key: "enter" }, x.cx);
  assert.equal(x.menu.selectedItemId, x.menu.list()[0].id);
});

test("new tab menu choose works for all indices", async () => {
  for (const [name, hostCfg] of Object.entries(HOSTS)) {
    const opened = await openedHost(hostCfg);
    const count = opened.menu.list().length;
    for (let i = 0; i <= count; i++) {
      const x = await openedHost(hostCfg);
      host.effects.length = 0;
      x.menu.choose(i, x.cx as never);
      await settleOpened(x);
      expectStep(`${name} choose ${i}`, [host.effects, listOf(x.menu).length]);
    }
  }
});

test("new tab menu key handling works", async () => {
  for (const [name, hostCfg] of Object.entries(HOSTS)) {
    const probe = await openedHost(hostCfg);
    const count = probe.menu.list().length;
    for (const press of KEY_PRESSES) {
      for (const at of new Set([0, Math.max(count - 1, 0)])) {
        const x = await openedHost(hostCfg);
        x.menu.at = Math.max(at, 0);
        renderedHandlers(x.menu);
        host.effects.length = 0;
        firstHandler(builder.rendered, "on_key_down")(press, x.cx);
        await settleOpened(x);
        expectStep(`${name} key ${press.key} at ${at}`, [host.effects, x.menu.at]);
      }
    }
  }
});

test("new tab menu wheel handling works", async () => {
  for (const [name, hostCfg] of Object.entries(HOSTS)) {
    for (const dy of [0, 2, -2]) {
      const x = await openedHost(hostCfg);
      const handlers = renderedHandlers(x.menu);
      host.effects.length = 0;
      const wheel = handlers.find(([key]) => key === "on_scroll_wheel")?.[1] as
        | ((...args: unknown[]) => unknown)
        | undefined;
      if (wheel) {
        wheel({ delta: { y: dy } }, x.cx);
        await settleOpened(x);
      }
      expectStep(`${name} wheel ${dy}`, [host.effects, x.menu.at]);
    }
  }
});

test("new tab menu pointer handling works", async () => {
  for (const [name, hostCfg] of Object.entries(HOSTS)) {
    const px = await openedHost(hostCfg);
    const handlers = renderedHandlers(px.menu);
    const hovers = handlers.filter(([n]) => n === "on_hover").map(([, fn]) => fn) as Array<
      (...args: unknown[]) => unknown
    >;
    const moves = handlers.filter(([n]) => n === "on_mouse_move").map(([, fn]) => fn) as Array<
      (...args: unknown[]) => unknown
    >;
    const plog: unknown[][] = [];
    px.cx.notify = () => {
      plog.push(["notify"]);
    };
    const pointer: unknown[] = [];
    for (const fn of hovers) {
      fn(false, px.cx);
      fn(true, px.cx);
      pointer.push(["hover", px.menu.at]);
    }
    px.menu.tipHot = "new-terminal";
    assert.deepEqual(duplicateRecordedIds(plain(palette(px.menu))), []);
    px.menu.tipHot = null;
    for (const fn of moves)
      for (const event of [{}, rowEvent(10, 5), rowEvent(250, 5)]) {
        plog.length = 0;
        fn(event, px.cx);
        await settleOpened(px);
        pointer.push(["move", [...plog], px.menu.rowEdge ?? null]);
      }
    expectStep(`${name} pointer`, pointer);
  }
});

test("new tab menu popup rendering works for viewports", async () => {
  for (const [name, hostCfg] of Object.entries(HOSTS)) {
    if (hostCfg.viewports) {
      for (const viewport of hostCfg.viewports) {
        const f = await openedHost({ ...hostCfg, viewport });
        const trackers = renderedHandlers(f.menu)
          .filter(([n]) => n === "on_mouse_move")
          .map(([, fn]) => fn) as Array<(...args: unknown[]) => unknown>;
        for (const fn of trackers) fn(rowEvent(250, 20), f.cx);
        expectStep(`${name} popup ${viewport.width}x${viewport.height}`, f.menu.rowEdge ?? null);
      }
    }
  }
});

test("new tab menu click handling works", async () => {
  for (const [name, hostCfg] of Object.entries(HOSTS)) {
    const y = await openedHost(hostCfg);
    const handlers = renderedHandlers(y.menu);
    const clickFns = handlers.filter(([n]) => n === "on_click").map(([, fn]) => fn) as Array<
      (...args: unknown[]) => unknown
    >;
    if (clickFns.length) {
      host.effects.length = 0;
      clickFns[clickFns.length - 1]({}, y.cx);
      await settleOpened(y);
    }
    expectStep(`${name} click`, host.effects);
  }
});

test("new tab menu picker works for stay rows", async () => {
  for (const [name, hostCfg] of Object.entries(HOSTS)) {
    const probe = await openedHost(hostCfg);
    for (const [i, row] of listOf(probe.menu).entries()) {
      if (row.kind === "stay") {
        const p = await openedHost(hostCfg);
        p.menu.choose(i, p.cx as never);
        await settleOpened(p);
        assert.ok(p.menu);
        for (const typed of ["", "g", "zzz"]) {
          host.inputHandlers.get("change")?.({}, p.cx);
          p.menu.modelSelection.state.filter = typed;
          p.menu.at = 0;
        }
        p.menu.at = 1;
        host.inputHandlers.get("submit")?.({}, p.cx);
        await settleOpened(p);
        expectStep(`${name} picker ${i}`, host.effects);
        const r = await openedHost(hostCfg);
        r.menu.choose(i, r.cx as never);
        await settleOpened(r);
        const rowClicks = builder.rendered
          .filter(([n]) => n === "on_click")
          .map(([, fn]) => fn) as Array<(...args: unknown[]) => unknown>;
        if (rowClicks.length) {
          rowClicks[rowClicks.length - 1]({}, r.cx);
        }
      }
    }
  }
});

test("the agent bar paints from its last known inventory before the probes answer", async () => {
  const remembered = {
    at: NOW,
    agents: ALL.map((a) => ({ ...a, installed: a.key !== "grok" })),
    disabled: ["pi"],
    herdrEnv: true,
    freebuff: true,
  };
  const hostCfg: BehaviorHost = {
    ...HOSTS["local, fresh inventory, freebuff on"],
    shared: { [AGENT_BAR_CACHE_KEY]: { "": remembered } },
    files: { "/home/agent-manager.json": '{"disabled":["pi"]}' },
  };
  const w = setupHost(hostCfg);
  const first = w.menu.list().map((r) => r.label);
  const nodes = palette(w.menu);
  for (const row of w.menu.agentRows())
    assert.ok(byId(nodes, `${NEW_TAB_MENU__NEW_AGENT_TAB_ID_PREFIX}${row.id}`), row.id);
  const arrowLabels = nodes.flatMap((node) =>
    node.calls
      .filter(([name]) => name === "accessibility_label")
      .map(([, args]) => args[0])
      .filter((label) => label === "Previous agents" || label === "More agents"),
  );
  assert.deepEqual(arrowLabels, []);
  await settleOpened(w);
  assert.deepEqual(
    w.menu.list().map((r) => r.label),
    first,
  );
});

test("New Terminal and FreeBuff use the light pointer tooltip and release it on leave", async () => {
  const w = await openedHost(HOSTS["local, fresh inventory, freebuff on"]);
  for (const [tip, label, polygon, anchor] of [
    [
      "new-terminal",
      "New Terminal",
      [
        ["0%", "0%"],
        ["0%", "100%"],
        ["100%", "50%"],
      ],
      "right_center",
    ],
    [
      "freebuff",
      "FreeBuff CLI",
      [
        ["100%", "0%"],
        ["100%", "100%"],
        ["0%", "50%"],
      ],
      "left_center",
    ],
  ] as const) {
    w.menu.tipHot = tip;
    const nodes = palette(w.menu);
    const lit = JSON.stringify(plain(nodes));
    assert.match(lit, new RegExp(label));
    assert.doesNotMatch(lit, /tip-arrow--tab-dropdown\.svg/);
    assert.match(lit, /#f4f4f5/);
    const card = nodes.find(
      (node) =>
        node.name === "HoverCard" && node.args[0] === `${NEW_TAB_MENU__TIP_ID_PREFIX}${tip}`,
    );
    assert.ok(card, `no unified HoverCard for ${tip}`);
    assert.equal(card.calls.find(([name]) => name === "anchor")?.[1][0], anchor);
    assert.equal(card.calls.find(([name]) => name === "open_delay")?.[1][0], 0);
    const tails = nodes.filter((node) => node.name === "paint_path");
    assert.deepEqual(
      tails.map((tail) => tail.args),
      [[polygon, "#f4f4f5"]],
    );
    if (tip === "new-terminal") assert.match(lit, /#a1a1aa/, "shortcut caps render");
  }
  w.menu.tipHot = null;
  assert.doesNotMatch(JSON.stringify(plain(palette(w.menu))), /tip-arrow--tab-dropdown\.svg/);
});

test("crossing onto a non-agent action drops the open agent popup", async () => {
  const w = await openedHost(HOSTS["local, fresh inventory, freebuff on"]);
  const claude = w.menu.catalog.state.agents?.find((a) => a.key === "claude");
  assert.ok(claude);
  w.menu.hoverConfig(claude, true, false);
  const move = handlerForLabel(w.menu, "New Terminal", "on_mouse_move");
  move({ local_position: { x: 1, y: 1 }, bounds: {} }, w.cx);
  assert.equal(w.menu.hoverAgent, null);
  assert.deepEqual(plain(host.effects.at(-2)), [
    "setShared",
    `${APP_PREFIX}-agent-launch-options`,
    null,
  ]);
  assert.deepEqual(plain(host.effects.at(-1)), ["notify"]);
});

test("the parent outside handler leaves presses inside the flyout to it", async () => {
  const w = await openedHost(HOSTS["local, fresh inventory, freebuff on"]);
  const claude = w.menu.catalog.state.agents?.find((a) => a.key === "claude");
  assert.ok(claude);
  w.menu.hoverConfig(claude, true, false);
  const outside = listener<Listener>(palette(w.menu)[0], "on_mouse_down_out");
  host.effects.length = 0;
  const stop = vi.fn();
  outside({ position: { x: 700, y: 500 } }, { ...w.cx, stop_propagation: stop });
  assert.equal(
    host.effects.some(([kind]) => kind === "closeOverlay"),
    false,
  );
  assert.equal(stop.mock.calls.length, 0);
  assert.deepEqual(sharedValues.get(`${APP_PREFIX}-agent-launch-options`), {
    id: "ov-1",
    key: "claude",
  });
});

test("keyboard moves keep an open flyout on the highlighted agent", async () => {
  const w = await openedHost(HOSTS["local, fresh inventory, freebuff on"]);
  const claude = w.menu.catalog.state.agents?.find((a) => a.key === "claude") as AgentRow;
  assert.ok(claude);
  w.menu.at = 1;
  host.effects.length = 0;
  w.menu.hoverConfig(claude, true, false);
  const handlers = renderedHandlers(w.menu);
  const press = firstHandler(handlers, "on_key_down");
  press({ key: "right" }, w.cx);
  assert.equal(w.menu.at, 2);
  press({ key: "right" }, w.cx);
  assert.equal(w.menu.at, 3);
  assert.deepEqual(
    plain(host.effects.filter((e) => e[0] === "closeOverlay" || e[0] === "setShared")),
    [
      ["setShared", `${APP_PREFIX}-agent-launch-options`, { id: "ov-1", key: "claude" }],
      ["closeOverlay", "ov-1"],
      ["setShared", `${APP_PREFIX}-agent-launch-options`, { id: "ov-2", key: "codex" }],
      ["closeOverlay", "ov-2"],
      ["setShared", `${APP_PREFIX}-agent-launch-options`, null],
    ],
  );
});

test("scrolling the palette moves the highlight and replaces the open flyout", async () => {
  const w = await openedHost(HOSTS["local, fresh inventory, freebuff on"]);
  const claude = w.menu.catalog.state.agents?.find((a) => a.key === "claude") as AgentRow;
  const codex = w.menu.catalog.state.agents?.find((a) => a.key === "codex") as AgentRow;
  assert.ok(claude);
  assert.ok(codex);
  w.menu.at = 1;
  host.effects.length = 0;
  w.menu.hoverConfig(claude, true, false);
  const wheel = listener<Listener>(palette(w.menu)[0], "on_scroll_wheel");
  wheel({ delta: { y: 1 } }, w.cx);
  assert.equal(w.menu.at, 2);
  assert.deepEqual(w.menu.hoverAgent, codex);
  assert.deepEqual(
    plain(host.effects.filter((e) => e[0] === "closeOverlay" || e[0] === "setShared")),
    [
      ["setShared", `${APP_PREFIX}-agent-launch-options`, { id: "ov-1", key: "claude" }],
      ["closeOverlay", "ov-1"],
      ["setShared", `${APP_PREFIX}-agent-launch-options`, { id: "ov-2", key: "codex" }],
    ],
  );
});

const BEHAVIOR_STEPS: Record<string, unknown> = {
  "local, fresh inventory, freebuff on choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    10,
  ],
  "local, fresh inventory, freebuff on choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
    ],
    10,
  ],
  "local, fresh inventory, freebuff on choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "codex",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "codex",
        },
      ],
    ],
    10,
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
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
          argv: ["env", "HERDR_ENV=1", "kimi"],
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    10,
  ],
  "local, fresh inventory, freebuff on choose 8": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "opencode",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "opencode",
        },
      ],
    ],
    10,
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
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    10,
  ],
  "local, fresh inventory, freebuff on choose 10": [[], 10],
  "local, probes only, manager file and overrides choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    7,
  ],
  "local, probes only, manager file and overrides choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
    ],
    7,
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
      ["exec", "/home/test/.bun/bin/agy", ["models"]],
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
      [
        "run",
        "tab.new",
        {
          space: "s1",
          argv: ["env", "HERDR_ENV=1", "kimi"],
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    7,
  ],
  "local, probes only, manager file and overrides choose 6": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          argv: ["env", "HERDR_ENV=1", "zsh", "-lic", "exec freebuff"],
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    7,
  ],
  "local, probes only, manager file and overrides choose 7": [[], 7],
  "local, programs.json is not json choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    4,
  ],
  "local, programs.json is not json choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
    ],
    4,
  ],
  "local, programs.json is not json choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "codex",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "codex",
        },
      ],
    ],
    4,
  ],
  "local, programs.json is not json choose 3": [
    [["input.set_value", ""], ["input.focus"], ["notify"], ["input.focus"]],
    5,
  ],
  "local, programs.json is not json choose 4": [[], 4],
  "local, nothing installed, no freebuff choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    1,
  ],
  "local, nothing installed, no freebuff choose 1": [[], 1],
  "local, catalog fails choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    1,
  ],
  "local, catalog fails choose 1": [[], 1],
  "local, catalog fails after an inventory choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    2,
  ],
  "local, catalog fails after an inventory choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
    ],
    2,
  ],
  "local, catalog fails after an inventory choose 2": [[], 2],
  "remote machine choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    6,
  ],
  "remote machine choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
    ],
    6,
  ],
  "remote machine choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "codex",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "codex",
        },
      ],
    ],
    6,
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
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    6,
  ],
  "remote machine choose 6": [[], 6],
  "checking, no space choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", {}],
    ],
    3,
  ],
  "checking, no space choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
    ],
    3,
  ],
  "checking, no space choose 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "codex",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "codex",
        },
      ],
    ],
    3,
  ],
  "checking, no space choose 3": [[], 3],
  "inventory says freebuff but manager disabled it choose 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
    ],
    2,
  ],
  "inventory says freebuff but manager disabled it choose 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
    ],
    2,
  ],
  "inventory says freebuff but manager disabled it choose 2": [[], 2],
  "local, fresh inventory, freebuff on key down at 0": [[["notify"]], 1],
  "local, fresh inventory, freebuff on key down at 9": [[["notify"]], 0],
  "local, fresh inventory, freebuff on key up at 0": [[["notify"]], 9],
  "local, fresh inventory, freebuff on key up at 9": [[["notify"]], 8],
  "local, fresh inventory, freebuff on key home at 0": [[["notify"]], 0],
  "local, fresh inventory, freebuff on key home at 9": [[["notify"]], 0],
  "local, fresh inventory, freebuff on key end at 0": [[["notify"]], 9],
  "local, fresh inventory, freebuff on key end at 9": [[["notify"]], 9],
  "local, fresh inventory, freebuff on key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, fresh inventory, freebuff on key enter at 9": [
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
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    9,
  ],
  "local, fresh inventory, freebuff on key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, fresh inventory, freebuff on key space at 9": [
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
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    9,
  ],
  "local, fresh inventory, freebuff on key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, fresh inventory, freebuff on key escape at 9": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    9,
  ],
  "local, fresh inventory, freebuff on key x at 0": [[], 0],
  "local, fresh inventory, freebuff on key x at 9": [[], 9],
  "local, probes only, manager file and overrides key down at 0": [[["notify"]], 1],
  "local, probes only, manager file and overrides key down at 6": [[["notify"]], 0],
  "local, probes only, manager file and overrides key up at 0": [[["notify"]], 6],
  "local, probes only, manager file and overrides key up at 6": [[["notify"]], 5],
  "local, probes only, manager file and overrides key home at 0": [[["notify"]], 0],
  "local, probes only, manager file and overrides key home at 6": [[["notify"]], 0],
  "local, probes only, manager file and overrides key end at 0": [[["notify"]], 6],
  "local, probes only, manager file and overrides key end at 6": [[["notify"]], 6],
  "local, probes only, manager file and overrides key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, probes only, manager file and overrides key enter at 6": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          argv: ["env", "HERDR_ENV=1", "zsh", "-lic", "exec freebuff"],
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    6,
  ],
  "local, probes only, manager file and overrides key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, probes only, manager file and overrides key space at 6": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          argv: ["env", "HERDR_ENV=1", "zsh", "-lic", "exec freebuff"],
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    6,
  ],
  "local, probes only, manager file and overrides key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, probes only, manager file and overrides key escape at 6": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    6,
  ],
  "local, probes only, manager file and overrides key x at 0": [[], 0],
  "local, probes only, manager file and overrides key x at 6": [[], 6],
  "local, programs.json is not json key down at 0": [[["notify"]], 1],
  "local, programs.json is not json key down at 3": [[["notify"]], 0],
  "local, programs.json is not json key up at 0": [[["notify"]], 3],
  "local, programs.json is not json key up at 3": [[["notify"]], 2],
  "local, programs.json is not json key home at 0": [[["notify"]], 0],
  "local, programs.json is not json key home at 3": [[["notify"]], 0],
  "local, programs.json is not json key end at 0": [[["notify"]], 3],
  "local, programs.json is not json key end at 3": [[["notify"]], 3],
  "local, programs.json is not json key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, programs.json is not json key enter at 3": [
    [["input.set_value", ""], ["input.focus"], ["notify"], ["notify"], ["input.focus"]],
    0,
  ],
  "local, programs.json is not json key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, programs.json is not json key space at 3": [
    [["input.set_value", ""], ["input.focus"], ["notify"], ["notify"], ["input.focus"]],
    0,
  ],
  "local, programs.json is not json key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, programs.json is not json key escape at 3": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    3,
  ],
  "local, programs.json is not json key x at 0": [[], 0],
  "local, programs.json is not json key x at 3": [[], 3],
  "local, nothing installed, no freebuff key down at 0": [[["notify"]], 0],
  "local, nothing installed, no freebuff key up at 0": [[["notify"]], 0],
  "local, nothing installed, no freebuff key home at 0": [[["notify"]], 0],
  "local, nothing installed, no freebuff key end at 0": [[["notify"]], 0],
  "local, nothing installed, no freebuff key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, nothing installed, no freebuff key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, nothing installed, no freebuff key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, nothing installed, no freebuff key x at 0": [[], 0],
  "local, catalog fails key down at 0": [[["notify"]], 0],
  "local, catalog fails key up at 0": [[["notify"]], 0],
  "local, catalog fails key home at 0": [[["notify"]], 0],
  "local, catalog fails key end at 0": [[["notify"]], 0],
  "local, catalog fails key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, catalog fails key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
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
  "local, catalog fails after an inventory key down at 1": [[["notify"]], 0],
  "local, catalog fails after an inventory key up at 0": [[["notify"]], 1],
  "local, catalog fails after an inventory key up at 1": [[["notify"]], 0],
  "local, catalog fails after an inventory key home at 0": [[["notify"]], 0],
  "local, catalog fails after an inventory key home at 1": [[["notify"]], 0],
  "local, catalog fails after an inventory key end at 0": [[["notify"]], 1],
  "local, catalog fails after an inventory key end at 1": [[["notify"]], 1],
  "local, catalog fails after an inventory key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, catalog fails after an inventory key enter at 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
      ["notify"],
    ],
    1,
  ],
  "local, catalog fails after an inventory key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "local, catalog fails after an inventory key space at 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
      ["notify"],
    ],
    1,
  ],
  "local, catalog fails after an inventory key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "local, catalog fails after an inventory key escape at 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    1,
  ],
  "local, catalog fails after an inventory key x at 0": [[], 0],
  "local, catalog fails after an inventory key x at 1": [[], 1],
  "remote machine key down at 0": [[["notify"]], 1],
  "remote machine key down at 5": [[["notify"]], 0],
  "remote machine key up at 0": [[["notify"]], 5],
  "remote machine key up at 5": [[["notify"]], 4],
  "remote machine key home at 0": [[["notify"]], 0],
  "remote machine key home at 5": [[["notify"]], 0],
  "remote machine key end at 0": [[["notify"]], 5],
  "remote machine key end at 5": [[["notify"]], 5],
  "remote machine key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "remote machine key enter at 5": [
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
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    5,
  ],
  "remote machine key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "remote machine key space at 5": [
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
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    5,
  ],
  "remote machine key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "remote machine key escape at 5": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    5,
  ],
  "remote machine key x at 0": [[], 0],
  "remote machine key x at 5": [[], 5],
  "checking, no space key down at 0": [[["notify"]], 1],
  "checking, no space key down at 2": [[["notify"]], 0],
  "checking, no space key up at 0": [[["notify"]], 2],
  "checking, no space key up at 2": [[["notify"]], 1],
  "checking, no space key home at 0": [[["notify"]], 0],
  "checking, no space key home at 2": [[["notify"]], 0],
  "checking, no space key end at 0": [[["notify"]], 2],
  "checking, no space key end at 2": [[["notify"]], 2],
  "checking, no space key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      ["run", "tab.new", {}],
      ["notify"],
    ],
    0,
  ],
  "checking, no space key enter at 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "codex",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "codex",
        },
      ],
      ["notify"],
    ],
    2,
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
  "checking, no space key space at 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "codex",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "codex",
        },
      ],
      ["notify"],
    ],
    2,
  ],
  "checking, no space key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "checking, no space key escape at 2": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    2,
  ],
  "checking, no space key x at 0": [[], 0],
  "checking, no space key x at 2": [[], 2],
  "inventory says freebuff but manager disabled it key down at 0": [[["notify"]], 1],
  "inventory says freebuff but manager disabled it key down at 1": [[["notify"]], 0],
  "inventory says freebuff but manager disabled it key up at 0": [[["notify"]], 1],
  "inventory says freebuff but manager disabled it key up at 1": [[["notify"]], 0],
  "inventory says freebuff but manager disabled it key home at 0": [[["notify"]], 0],
  "inventory says freebuff but manager disabled it key home at 1": [[["notify"]], 0],
  "inventory says freebuff but manager disabled it key end at 0": [[["notify"]], 1],
  "inventory says freebuff but manager disabled it key end at 1": [[["notify"]], 1],
  "inventory says freebuff but manager disabled it key enter at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "inventory says freebuff but manager disabled it key enter at 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
      ["notify"],
    ],
    1,
  ],
  "inventory says freebuff but manager disabled it key space at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "run",
        "tab.new",
        {
          space: "s1",
          folder: "/repo",
        },
      ],
      [
        "run",
        "tab.move",
        {
          index: 1,
        },
      ],
      ["notify"],
    ],
    0,
  ],
  "inventory says freebuff but manager disabled it key space at 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
      [
        "openOverlay",
        {
          mod: "orca-agent-launch-options",
          kind: "window",
          key: "claude",
          width: 306,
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
      [
        "setShared",
        "orca-agent-launch-options",
        {
          id: "ov-1",
          key: "claude",
        },
      ],
      ["notify"],
    ],
    1,
  ],
  "inventory says freebuff but manager disabled it key escape at 0": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    0,
  ],
  "inventory says freebuff but manager disabled it key escape at 1": [
    [
      ["closeOverlay", "menu"],
      ["setShared", "orca-new-tab-menu.bounds", null],
    ],
    1,
  ],
  "inventory says freebuff but manager disabled it key x at 0": [[], 0],
  "inventory says freebuff but manager disabled it key x at 1": [[], 1],
  "local, fresh inventory, freebuff on wheel 0": [[], 0],
  "local, fresh inventory, freebuff on wheel 2": [[["notify"]], 1],
  "local, fresh inventory, freebuff on wheel -2": [[["notify"]], 9],
  "local, probes only, manager file and overrides wheel 0": [[], 0],
  "local, probes only, manager file and overrides wheel 2": [[["notify"]], 1],
  "local, probes only, manager file and overrides wheel -2": [[["notify"]], 6],
  "local, programs.json is not json wheel 0": [[], 0],
  "local, programs.json is not json wheel 2": [[["notify"]], 1],
  "local, programs.json is not json wheel -2": [[["notify"]], 3],
  "local, nothing installed, no freebuff wheel 0": [[], 0],
  "local, nothing installed, no freebuff wheel 2": [[["notify"]], 0],
  "local, nothing installed, no freebuff wheel -2": [[["notify"]], 0],
  "local, catalog fails wheel 0": [[], 0],
  "local, catalog fails wheel 2": [[["notify"]], 0],
  "local, catalog fails wheel -2": [[["notify"]], 0],
  "local, catalog fails after an inventory wheel 0": [[], 0],
  "local, catalog fails after an inventory wheel 2": [[["notify"]], 1],
  "local, catalog fails after an inventory wheel -2": [[["notify"]], 1],
  "remote machine wheel 0": [[], 0],
  "remote machine wheel 2": [[["notify"]], 1],
  "remote machine wheel -2": [[["notify"]], 5],
  "checking, no space wheel 0": [[], 0],
  "checking, no space wheel 2": [[["notify"]], 1],
  "checking, no space wheel -2": [[["notify"]], 2],
  "inventory says freebuff but manager disabled it wheel 0": [[], 0],
  "inventory says freebuff but manager disabled it wheel 2": [[["notify"]], 1],
  "inventory says freebuff but manager disabled it wheel -2": [[["notify"]], 1],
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
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "opencode",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "opencode",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "opencode",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "opencode",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "opencode",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
  ],
  "local, probes only, manager file and overrides pointer": [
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
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
  ],
  "local, programs.json is not json pointer": [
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
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
  ],
  "local, nothing installed, no freebuff pointer": [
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
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [["notify"]], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
  ],
  "remote machine pointer": [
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
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
  ],
  "checking, no space pointer": [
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
    ["move", [], null],
    ["move", [], null],
    ["move", [], null],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [["notify"]],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "codex",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
  ],
  "inventory says freebuff but manager disabled it pointer": [
    ["hover", 0],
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
    ["move", [], null],
    [
      "move",
      [["notify"]],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
    [
      "move",
      [],
      {
        key: "claude",
        left: 245,
        right: 578,
        top: 94,
        bottom: null,
      },
    ],
  ],
  "local, fresh inventory, freebuff on popup 1200x800": {
    key: "opencode",
    left: 245,
    right: 578,
    top: 94,
    bottom: null,
  },
  "local, fresh inventory, freebuff on popup 700x600": {
    key: "opencode",
    left: 245,
    right: 578,
    top: 94,
    bottom: null,
  },
  "local, fresh inventory, freebuff on popup 330x300": {
    key: "opencode",
    left: 245,
    right: 578,
    top: 94,
    bottom: null,
  },
  "local, fresh inventory, freebuff on click": [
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
    [
      "run",
      "tab.move",
      {
        index: 1,
      },
    ],
  ],
  "local, probes only, manager file and overrides click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    [
      "run",
      "tab.new",
      {
        space: "s1",
        argv: ["env", "HERDR_ENV=1", "zsh", "-lic", "exec freebuff"],
      },
    ],
    [
      "run",
      "tab.move",
      {
        index: 1,
      },
    ],
  ],
  "local, programs.json is not json click": [
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["input.focus"],
  ],
  "local, nothing installed, no freebuff click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    [
      "run",
      "tab.new",
      {
        space: "s1",
        folder: "/repo",
      },
    ],
    [
      "run",
      "tab.move",
      {
        index: 1,
      },
    ],
  ],
  "local, catalog fails click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    [
      "run",
      "tab.new",
      {
        space: "s1",
        folder: "/repo",
      },
    ],
    [
      "run",
      "tab.move",
      {
        index: 1,
      },
    ],
  ],
  "local, catalog fails after an inventory click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    [
      "openOverlay",
      {
        mod: "orca-agent-launch-options",
        kind: "window",
        key: "claude",
        width: 306,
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
    [
      "setShared",
      "orca-agent-launch-options",
      {
        id: "ov-1",
        key: "claude",
      },
    ],
  ],
  "remote machine click": [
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
    [
      "run",
      "tab.move",
      {
        index: 1,
      },
    ],
  ],
  "checking, no space click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    [
      "openOverlay",
      {
        mod: "orca-agent-launch-options",
        kind: "window",
        key: "codex",
        width: 306,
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
    [
      "setShared",
      "orca-agent-launch-options",
      {
        id: "ov-1",
        key: "codex",
      },
    ],
  ],
  "inventory says freebuff but manager disabled it click": [
    ["closeOverlay", "menu"],
    ["setShared", "orca-new-tab-menu.bounds", null],
    [
      "openOverlay",
      {
        mod: "orca-agent-launch-options",
        kind: "window",
        key: "claude",
        width: 306,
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
    [
      "setShared",
      "orca-agent-launch-options",
      {
        id: "ov-1",
        key: "claude",
      },
    ],
  ],
  "local, fresh inventory, freebuff on picker 3": [
    ["focus"],
    ["notify"],
    ["exec", "zsh", ["-lic", "command -v -- freebuff >/dev/null 2>&1"]],
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: null,
      },
    ],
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
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: null,
      },
    ],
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
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: null,
      },
    ],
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
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: null,
      },
    ],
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
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: null,
      },
    ],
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
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: null,
      },
    ],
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
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: null,
      },
    ],
    ["notify"],
    ["input.set_value", ""],
    ["input.focus"],
    ["notify"],
    ["exec", "agy", ["models"]],
    ["exec", "/home/test/.bun/bin/agy", ["models"]],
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
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: null,
      },
    ],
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
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: "m1",
      },
    ],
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
    ["exec", "zsh", ["-lic", "command -v -- deepai-code >/dev/null 2>&1"]],
    ["notify"],
    [
      "knownAgents",
      {
        on: "m1",
      },
    ],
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

import assert from "node:assert/strict";
import { afterEach } from "vite-plus/test";
import { type Context, type Element, type ViewClass } from "gpui-kit";
import type { spaces } from "herdr";
import {
  createAgentConfigClass,
  type AgentConfigCore,
} from "@/app/overlays/agent-launch-options/agent-config-view";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import {
  agentConfigHerdrGlobal,
  clearAgentConfigHerdrGlobals,
  clearAgentConfigRuntime,
  runWithAgentConfigRuntime,
  setAgentConfigHerdrGlobal,
  setAgentConfigRuntime,
  type AgentConfigContext,
  type AgentConfigRuntime,
  type AgentConfigWorld,
} from "@/test/support/agent-config-runtime";
import { AGENT_CONFIG_WORLDS } from "@/test/support/agent-config-worlds";

class EmptyBase {}
type AgentViewConstructor = new (
  ...args: ConstructorParameters<ViewClass>
) => InstanceType<ViewClass> & AgentConfigCore;
type StandaloneAgentConstructor = new () => EmptyBase & AgentConfigCore;

const agentConfigClassCache = new WeakMap<object, unknown>();
let standaloneAgentConfigClass: StandaloneAgentConstructor | undefined;

export function createAgentConfigClassCached(Base: ViewClass): AgentViewConstructor;
export function createAgentConfigClassCached(): StandaloneAgentConstructor;
export function createAgentConfigClassCached(
  Base?: ViewClass,
): AgentViewConstructor | StandaloneAgentConstructor {
  if (!Base) {
    standaloneAgentConfigClass ??= createAgentConfigClass();
    return standaloneAgentConfigClass;
  }
  const cached = agentConfigClassCache.get(Base);
  if (cached) return cached as AgentViewConstructor;
  const created = createAgentConfigClass(Base);
  agentConfigClassCache.set(Base, created);
  return created;
}

class AgentConfigViewBase {}

export type TestGlobal = typeof globalThis & {
  __herdrChecking?: () => boolean;
  __herdrProps?: () => unknown;
  __herdrReadTextFile?: (path: string) => Promise<string | null>;
  __herdrWriteTextFile?: (path: string, text: string, expected?: string | null) => Promise<null>;
  __herdrExec?: (command: string, args?: string[]) => Promise<{ code: number; stdout?: string }>;
  __herdrTheme?: () => Record<string, string>;
  __herdrSpaces?: () => unknown[];
  __herdrShared?: (key: string) => unknown;
};

export const host: TestGlobal = globalThis;

const HERDR_GLOBAL_KEYS = [
  "__herdrChecking",
  "__herdrProps",
  "__herdrReadTextFile",
  "__herdrWriteTextFile",
  "__herdrExec",
  "__herdrTheme",
  "__herdrSpaces",
  "__herdrShared",
] as const;

const herdrGlobalStub =
  (key: string) =>
  (...args: unknown[]) => {
    const value = agentConfigHerdrGlobal(key);
    return typeof value === "function"
      ? (value as (...args: unknown[]) => unknown)(...args)
      : undefined;
  };

const herdrGlobalStubs: Record<string, (...args: unknown[]) => unknown> = Object.fromEntries(
  HERDR_GLOBAL_KEYS.map((key) => [key, herdrGlobalStub(key)]),
);

function installHerdrGlobalStubs(): void {
  const target = host as Record<string, unknown>;
  for (const key of HERDR_GLOBAL_KEYS) target[key] = herdrGlobalStubs[key];
}

export async function withAgentConfigRuntime<T>(run: () => Promise<T>): Promise<T> {
  installHerdrGlobalStubs();
  return runWithAgentConfigRuntime(async () => {
    installHerdrGlobalStubs();
    try {
      return await run();
    } finally {
      clearAgentConfigRuntime();
      clearAgentConfigHerdrGlobals();
    }
  });
}

export const asContext = (cx: unknown): Context => cx as Context;
export const asViewClass = (value: unknown): ViewClass => value as ViewClass;

export type Handler = (...args: unknown[]) => unknown;
export type HandlerMap = Record<string, Handler | undefined>;
const isHandlerMap = (value: unknown): value is HandlerMap =>
  typeof value === "object" &&
  value !== null &&
  Object.values(value).every((item) => item === undefined || typeof item === "function");
export const handlersOf = (model: object): HandlerMap => {
  const state: unknown = Reflect.get(model, "state") ?? model;
  const fns: unknown = Reflect.get(state as object, "fns");
  if (!isHandlerMap(fns)) throw new TypeError("state has no handler map");
  return fns;
};
export const setMockValue = (model: object, value: string): void => {
  const state: unknown = Reflect.get(model, "state") ?? model;
  Object.assign(state as object, { __v: value });
};

export const nodeOf = (element: Element): unknown => Reflect.get(element, "__node") ?? element;
export const errorMessage = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

export type ThemeFixture = Record<string, string>;
export const themeFixture = (): ThemeFixture =>
  new Proxy<Record<string, string>>(
    { accent: "#808080", surface: "#808080", hover: "#808080" },
    {
      get: (_target, key) => `#${String(key)}`,
    },
  );

export type LaunchSpace = ReturnType<typeof spaces>[number];
export const spaceFixture = (id: string, machine: string | null): LaunchSpace => ({
  id,
  index: 0,
  name: id,
  named: false,
  folder: "/repo",
  machine,
  branch: null,
  active: true,
  status: null,
  tabs: [],
});

export const context = asContext({
  notify() {},
  sleep: async () => {},
});

export function subjectFor(key = "claude", cx: Context = context) {
  installHerdrGlobalStubs();
  setAgentConfigHerdrGlobal("__herdrChecking", () => true);
  setAgentConfigHerdrGlobal("__herdrProps", () => ({ key }));
  setAgentConfigHerdrGlobal("__herdrTheme", () =>
    Object.fromEntries(
      [
        "accent",
        "surface",
        "hover",
        "foreground",
        "muted",
        "raised",
        "ring",
        "input",
        "border",
        "popover",
        "dim",
        "working",
        "done",
        "blocked",
        "accent_foreground",
        "background",
      ].map((name) => [name, "#808080"]),
    ),
  );
  const Config = createAgentConfigClassCached();
  const subject = new Config();
  subject.init(undefined, cx);
  return subject;
}

export function jobCx() {
  const jobs: Array<(cx: Context) => unknown> = [];
  let notifications = 0;
  const cx = asContext({
    notify() {
      notifications++;
    },
    sleep: async () => {},
    spawn(job: (cx: Context) => unknown) {
      jobs.push(job);
      return 0;
    },
  });
  return {
    cx,
    jobs,
    notifications: () => notifications,
    run() {
      for (const job of [...jobs]) job(cx);
    },
  };
}

export function installAgentConfigViewCleanup(): void {
  installHerdrGlobalStubs();
  afterEach(() => {
    clearAgentConfigRuntime();
    clearAgentConfigHerdrGlobals();
    installHerdrGlobalStubs();
  });
}

export type AgentConfigMenu = InstanceType<StandaloneAgentConstructor>;

export type AgentConfigHarness = {
  menu: AgentConfigMenu;
  cx: AgentConfigContext;
  runtime: AgentConfigRuntime;
};

export const plain = (value: unknown): unknown => {
  if (value === undefined) return null;
  return JSON.parse(
    JSON.stringify(value, (key, item) => {
      if (typeof item === "function") return "fn";
      if ((key === "checkedAt" || key === "at") && typeof item === "number" && item > 1e12)
        return "<now>";
      return item;
    }),
  );
};

export function startWorld(
  world: AgentConfigWorld,
  log: unknown[][] = [],
  settingsPage = false,
): AgentConfigHarness {
  const runtime = setAgentConfigRuntime(world, log);
  const cx: AgentConfigContext = {
    notify: () => log.push(["notify"]),
    sleep: async () => {},
    spawn: (job) => runtime.jobs.push(job),
    timer: { after: (ms, callback) => runtime.timers.push([ms, callback]) },
    stop_propagation: () => log.push(["stop"]),
  };
  const menu =
    settingsPage || world.managerCopy
      ? new (createAgentConfigClassCached())()
      : new (createAgentConfigClassCached(asViewClass(AgentConfigViewBase)))();
  if (settingsPage)
    menu.settingsContext = { key: world.key, name: world.key, argv: world.argv, space: "s1" };
  return { menu, cx, runtime };
}

const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

const isPromiseSettled = async (promise: Promise<unknown> | null | undefined): Promise<boolean> => {
  if (!promise) return true;
  let settled = false;
  void promise.then(
    () => {
      settled = true;
    },
    () => {
      settled = true;
    },
  );
  await Promise.resolve();
  return settled;
};

export async function settle(harness: AgentConfigHarness): Promise<void> {
  for (let round = 0; round < 6; round++) {
    for (const job of harness.runtime.jobs.splice(0)) await job(harness.cx);
    for (const [, callback] of harness.runtime.timers.splice(0)) callback();
    await harness.menu.saving;
    await harness.menu.savingProvider;
    await flush();
    const saving = harness.menu.saving;
    const savingProvider = harness.menu.savingProvider;
    const savingSettled = await isPromiseSettled(saving);
    const savingProviderSettled = await isPromiseSettled(savingProvider);
    if (
      harness.runtime.jobs.length === 0 &&
      harness.runtime.timers.length === 0 &&
      savingSettled &&
      savingProviderSettled &&
      harness.menu.saving === saving &&
      harness.menu.savingProvider === savingProvider
    )
      break;
  }
}

export async function openedWorld(world: AgentConfigWorld): Promise<AgentConfigHarness> {
  const harness = startWorld(world);
  harness.menu.init({}, asContext(harness.cx));
  await settle(harness);
  harness.runtime.log.length = 0;
  return harness;
}

function checkedViewTree(harness: AgentConfigHarness): unknown {
  harness.runtime.handlers.length = 0;
  harness.menu.showSettingsShortcut = () => false;
  const tree = nodeOf(harness.menu.render());
  assert.deepEqual(duplicateRecordedIds(tree), []);
  return tree;
}

export function viewOfLite(harness: AgentConfigHarness): void {
  checkedViewTree(harness);
}

export function viewOf(harness: AgentConfigHarness): unknown {
  return plain(checkedViewTree(harness));
}

export const KEY_EVENTS = ["escape", "x"];

export const OPERATIONS: Record<
  string,
  (menu: AgentConfigMenu, harness: AgentConfigHarness) => unknown
> = {
  launch: (menu, harness) => menu.launch(asContext(harness.cx)),
  "launch blocked json": async (menu, harness) => {
    for (const editor of Object.values(menu.editors)) setMockValue(editor.input, "{bad\nline");
    await menu.launch(asContext(harness.cx));
  },
  "launch valid json": async (menu, harness) => {
    for (const editor of Object.values(menu.editors)) setMockValue(editor.input, '{"ok":true}');
    await menu.launch(asContext(harness.cx));
  },
  "launch via provider": async (menu, harness) => {
    menu.providerId = "omlx";
    menu.providers = {
      omlx: {
        name: "oMLX",
        host: "http://127.0.0.1:8000/v1",
        apiKey: "k",
        models: ["pm1", "pm2"],
      },
    };
    menu.model = "pm1";
    await menu.launch(asContext(harness.cx));
  },
  "launch via missing provider": (menu, harness) => {
    menu.providerId = "ghost";
    return menu.launch(asContext(harness.cx));
  },
  "launch via bad host": (menu, harness) => {
    menu.providerId = "bad";
    return menu.launch(asContext(harness.cx));
  },
  "launch twice": (menu, harness) =>
    Promise.all([menu.launch(asContext(harness.cx)), menu.launch(asContext(harness.cx))]),
  "launch without cx": (menu) => menu.launch(asContext(undefined)),
  refresh: (menu, harness) => {
    menu.refresh(asContext(harness.cx));
    menu.refresh(asContext(harness.cx));
  },
  "refresh fails": (menu, harness) => {
    menu.listModels = async () => [];
    menu.refresh(asContext(harness.cx));
  },
  "list models": (menu) =>
    menu.listModels().then(plain, (error) => `error: ${errorMessage(error)}`),
  "set value": (menu, harness) =>
    menu.setLaunchOptionValue(
      Object.keys(menu.spec.options).find((id) => menu.spec.options[id].type === "select") ?? "",
      "haiku",
      asContext(harness.cx),
    ),
  "pick new style": (menu, harness) =>
    menu.selectOptionChoice("outputStyle", "+ New style…", asContext(harness.cx)),
  "pick style": (menu, harness) =>
    menu.selectOptionChoice("outputStyle", "Explanatory", asContext(harness.cx)),
  "create style: empty": (menu, harness) => {
    menu.naming = true;
    setMockValue(menu.styleInput, "");
    menu.createOutputStyle(asContext(harness.cx));
  },
  "create style: bad name": (menu, harness) => {
    menu.naming = true;
    setMockValue(menu.styleInput, "bad name");
    menu.createOutputStyle(asContext(harness.cx));
  },
  "create style: new name": (menu, harness) => {
    menu.naming = true;
    setMockValue(menu.styleInput, "fresh");
    menu.createOutputStyle(asContext(harness.cx));
  },
  "create style: existing name": (menu, harness) => {
    menu.naming = true;
    setMockValue(menu.styleInput, "mine");
    menu.createOutputStyle(asContext(harness.cx));
  },
  "cancel naming": (menu, harness) => {
    menu.naming = true;
    menu.cancelOutputStyleCreation(asContext(harness.cx));
    menu.cancelOutputStyleCreation(asContext(harness.cx));
  },
  "blur and change": (menu, harness) => {
    const handlers = handlersOf(menu.styleInput);
    handlers.focus?.();
    handlers.change?.({}, asContext(harness.cx));
    menu.naming = true;
    handlers.blur?.({}, asContext(harness.cx));
  },
  "save editors": (menu, harness) => {
    for (const [id, editor] of Object.entries(menu.editors))
      for (const raw of ['{"a":1}', "{bad", "plain"]) {
        setMockValue(editor.input, raw);
        menu.saveOptionEditor(id, asContext(harness.cx));
      }
  },
  "editor change": (menu, harness) => {
    for (const editor of Object.values(menu.editors)) {
      setMockValue(editor.input, "changed");
      handlersOf(editor.input).change?.({}, asContext(harness.cx));
    }
  },
  "reset preset": (menu, harness) => menu.resetLaunchDefaults(asContext(harness.cx)),
  "toggle hidden": (menu) => {
    menu.toggleModelVisibility("m1");
    menu.toggleModelVisibility("m1");
    menu.toggleModelVisibility(menu.models?.[0]?.id ?? "");
    menu.persistModelSelectionAndVisibility();
    menu.persistModelGroupSelection();
  },
  "set provider": async (menu, harness) => {
    for (const id of ["omlx", "omlx", "none", "gone", "plain"]) {
      menu.setProvider(id, asContext(harness.cx));
      await settle(harness);
    }
  },
  choose: (menu) => {
    const rows = [];
    for (const model of [null, ...(menu.models ?? [])])
      for (const effort of [undefined, "low", "high", "bogus"]) {
        menu.effort = "medium";
        menu.choose(model, effort);
        rows.push([model?.id, effort, menu.model, menu.effort]);
      }
    return rows;
  },
  "open providers": (menu) => menu.openProviders(),
  "open style file": (menu) => menu.openOutputStyleFile("mine"),
  variant: (menu) => {
    menu.effort = "";
    return menu.rememberVariant().then(() => {
      menu.effort = null;
      return menu.rememberVariant();
    });
  },
  "load providers": async (menu) => plain(await menu.loadProviders()),
  "build launch": async (menu) => plain(await menu.buildAgentLaunchCommand({ argv: ["x"] })),
  "toggle select": (menu, harness) => {
    menu.open = "model";
    menu.toggleOptionSelect("model", asContext(harness.cx));
    menu.toggleOptionSelect("model", asContext(harness.cx));
  },
};

export const WORLD_NAMES = Object.keys(AGENT_CONFIG_WORLDS);
export const OPEN_STATES = [
  null,
  "model",
  "effort",
  "provider",
  "outputStyle",
  "advisorModel",
] as const;
export const OPEN_EXTRAS = [
  {},
  { modelGroup: "all" },
  { showHidden: true },
  { naming: true },
  { naming: true, nameError: true },
];
export const STYLE_OPERATIONS = Object.keys(OPERATIONS).filter((name) =>
  name.startsWith("create style"),
);

export const AGENT_CONFIG_WORLD_GROUPS: string[][] = [
  WORLD_NAMES.slice(0, 7),
  WORLD_NAMES.slice(7, 13),
  WORLD_NAMES.slice(13),
];

export const agentConfigWorldOperations = (worlds: readonly string[]) =>
  worlds.flatMap((world) =>
    Object.keys(OPERATIONS).map((operation) => [world, operation] as const),
  );

export async function operated(world: string, operation: string) {
  const harness = await openedWorld(AGENT_CONFIG_WORLDS[world]);
  harness.runtime.log.length = 0;
  const result = await OPERATIONS[operation](harness.menu, harness);
  await settle(harness);
  return { harness, result, runs: harness.runtime.log.filter(([kind]) => kind === "run") };
}

export const handlerNamed = (
  harness: AgentConfigHarness,
  id: string,
  event = "on_click",
): Handler => {
  const found = harness.runtime.handlers.find(
    ([name, , elementId]) => name === event && elementId === id,
  );
  assert.ok(found, `no ${event} handler for ${id}`);
  return found[1];
};
export const clicksSince = (harness: AgentConfigHarness, from: number): Handler[] =>
  harness.runtime.handlers
    .slice(from)
    .filter(([name]) => name === "on_click")
    .map(([, handler]) => handler);
export const treeText = (nodes: Element[]): string => JSON.stringify(plain(nodes.map(nodeOf)));

export function virtualRowsOf(
  harness: AgentConfigHarness,
  range?: { start: number; end: number },
): unknown[] {
  harness.menu.modelList();
  const list = harness.runtime.virtual;
  assert.ok(list, "the model list is a virtual list");
  const end = Math.min(range?.end ?? list.count, list.count);
  return list.render({ start: range?.start ?? 0, end });
}

export function virtualTreeText(
  harness: AgentConfigHarness,
  range?: { start: number; end: number },
): string {
  return JSON.stringify(plain(virtualRowsOf(harness, range).map((row) => nodeOf(row as Element))));
}

export function modelListHandlers(harness: AgentConfigHarness): {
  press: Handler;
  click: Handler;
} {
  const from = harness.runtime.handlers.length;
  harness.menu.modelList();
  const added = harness.runtime.handlers.slice(from);
  const named = (event: string): Handler => {
    const found = added.find(([name]) => name === event);
    assert.ok(found, `the model list has ${event}`);
    return found[1];
  };
  return { press: named("on_mouse_down"), click: named("on_item_click") };
}

export async function clickModelRow(
  harness: AgentConfigHarness,
  key: string,
  onVisibilityToggle = false,
  onFavoriteToggle = false,
): Promise<void> {
  const { press, click } = modelListHandlers(harness);
  const widthPx = 300;
  let xPx = 1;
  if (onFavoriteToggle) xPx = widthPx - 1;
  else if (onVisibilityToggle) xPx = widthPx - 25;
  await press(
    {
      button: "left",
      click_count: 1,
      position: { x: xPx, y: 1 },
      local_position: { x: xPx, y: 1 },
      bounds: { x: 0, y: 0, width: widthPx, height: 175 },
      modifiers: {},
    },
    harness.cx,
  );
  await click(key, harness.cx);
}
export const renderSettingsOf = (harness: AgentConfigHarness, argv: string[]): Element =>
  (() => {
    const tree = harness.menu.renderSettings(asContext(harness.cx), {
      argv,
      format: (parts) => parts.join(" "),
      copy: () => {},
      enabled: true,
    });
    assert.deepEqual(duplicateRecordedIds(nodeOf(tree)), []);
    return tree;
  })();
export const FAST_MODELS = [
  {
    id: "fast-model",
    label: "Fast model",
    efforts: ["low", "high"],
    fallbackEffort: "high",
    fast: true,
  },
  { id: "plain-model", label: "Plain model", efforts: [], fallbackEffort: "high" },
];

export type PlainNode = { c?: [string, unknown[]][] };

export function findById(tree: unknown, id: string): PlainNode | undefined {
  if (Array.isArray(tree)) {
    for (const item of tree) {
      const found = findById(item, id);
      if (found) return found;
    }
    return undefined;
  }
  if (tree === null || typeof tree !== "object") return undefined;
  const node = tree as PlainNode;
  if (node.c?.some(([name, args]) => name === "id" && args[0] === id)) return node;
  return findById(node.c, id);
}

export function callArgs(node: PlainNode | undefined, name: string): unknown[] | undefined {
  return node?.c?.find(([call]) => call === name)?.[1];
}

export function renderedIds(tree: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(tree)) tree.forEach((item) => renderedIds(item, out));
  else if (tree && typeof tree === "object") {
    const calls = (tree as { c?: unknown }).c;
    if (Array.isArray(calls))
      for (const call of calls)
        if (Array.isArray(call) && call[0] === "id" && typeof call[1]?.[0] === "string")
          out.add(call[1][0]);
    Object.values(tree).forEach((item) => renderedIds(item, out));
  }
  return out;
}

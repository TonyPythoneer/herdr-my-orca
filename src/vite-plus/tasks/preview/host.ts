import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { APP_PREFIX } from "../../../config/definitions/app.js";
import { THEMES } from "../../../config/themes/index.js";
import { MAIN_LAYOUT } from "../../../config/layouts/main.js";
import { PROJECTS__CATALOG_SHARED_KEY } from "../../../config/system-settings/projects-policy.js";
import { cleanValue, entityMarker } from "./record.js";

export const PREVIEW_VIEWPORT = { width: 1440, height: 900 } as const;
const FIXED_TIME_MS = Date.UTC(2026, 0, 15, 9, 30);
const HOME = "/Users/preview";
const STUB_PATH = "/__ui_preview_stub__/";
const STUBBED = new Set(["gpui-kit", "gpui-base", "herdr"]);

export type HostEffect = { kind: string; detail: unknown };
export type OverlayRequest = {
  mod: string;
  kind?: string;
  width?: number;
  props?: unknown;
  at?: unknown;
};

type Program = {
  key: string;
  name: string;
  icon: string | null;
  tint: boolean;
  tile: string | null;
  color: string | null;
  shell: boolean;
  agent: boolean;
};

const program = (key: string, name: string, agent = true): Program => ({
  key,
  name,
  icon: key,
  tint: false,
  tile: null,
  color: null,
  shell: !agent,
  agent,
});

const PROGRAMS = {
  claude: { ...program("claude", "Claude Code"), icon: "claude.svg" },
  codex: { ...program("codex", "Codex"), icon: "codex--orca-header.svg" },
  gemini: { ...program("gemini", "Gemini CLI"), icon: "gemini.png" },
  shell: { ...program("zsh", "zsh", false), icon: "terminal.svg" },
};

const tab = (id: string, index: number, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  index,
  name,
  named: false,
  active: false,
  status: "idle",
  panes: 1,
  zoomed: false,
  settled: false,
  settled_at: null,
  changed_at: FIXED_TIME_MS - 60_000 * (index + 2),
  working_since: null,
  ...extra,
});

const SPACES = [
  {
    id: "space-orca",
    index: 0,
    name: "herdr-my-orca",
    named: true,
    folder: `${HOME}/projects/herdr-my-orca`,
    machine: null,
    branch: "develop",
    active: true,
    status: "working",
    tabs: [
      tab("tab-claude", 0, "Claude Code", {
        active: true,
        status: "working",
        working_since: FIXED_TIME_MS - 90_000,
      }),
      tab("tab-codex", 1, "Codex", { status: "done" }),
      tab("tab-shell", 2, "zsh"),
    ],
  },
  {
    id: "space-webview",
    index: 1,
    name: "herdr-webview",
    named: true,
    folder: `${HOME}/projects/herdr-webview`,
    machine: null,
    branch: "main",
    active: false,
    status: "idle",
    tabs: [tab("tab-review", 0, "Review", { active: true })],
  },
];

const pane = (
  paneId: string,
  tabId: string,
  prog: Program,
  extra: Record<string, unknown> = {},
) => ({
  pane: paneId,
  terminal: `terminal-${paneId}`,
  tab: tabId,
  title: prog.name,
  name: null,
  cwd: `${HOME}/projects/herdr-my-orca`,
  branch: "develop",
  status: "idle",
  app: prog.key,
  program: prog,
  focused: false,
  zoomed: false,
  movable: true,
  scroll: null,
  ...extra,
});

const PANES = [
  pane("pane-claude", "tab-claude", PROGRAMS.claude, { focused: true, status: "working" }),
  pane("pane-codex", "tab-codex", PROGRAMS.codex, { status: "done" }),
  pane("pane-shell", "tab-shell", PROGRAMS.shell),
  pane("pane-review", "tab-review", PROGRAMS.claude, {
    cwd: `${HOME}/projects/herdr-webview`,
    branch: "main",
  }),
];

const AGENTS = PANES.filter((item) => item.program.agent).map((item, seq) => ({
  address: `${item.tab}/${item.pane}`,
  pane: item.pane,
  space: item.tab === "tab-review" ? "space-webview" : "space-orca",
  space_name: item.tab === "tab-review" ? "herdr-webview" : "herdr-my-orca",
  tab: item.tab,
  tab_index: 0,
  tab_name: item.title,
  status: item.status,
  app: item.app,
  program: item.program,
  title: item.title,
  pane_name: null,
  seq,
  pinned: false,
  focused: item.focused,
}));

const FIXTURE_IDENTITIES = new Set<string>([
  ...SPACES.flatMap((space) => [
    space.id,
    space.name,
    space.folder,
    space.branch,
    ...space.tabs.flatMap((item) => [item.id, item.name]),
  ]),
  ...PANES.flatMap((item) => [item.pane, item.terminal, item.branch]),
  ...AGENTS.map((item) => item.address),
]);

export function isFixtureIdentity(value: string): boolean {
  return FIXTURE_IDENTITIES.has(value);
}

const KNOWN_AGENTS = [PROGRAMS.claude, PROGRAMS.codex, PROGRAMS.gemini].map((item) => ({
  ...item,
  run: [item.key],
  installed: true,
}));

function themeTokens(): Record<string, string> {
  const theme = THEMES[`${APP_PREFIX}-dark` as keyof typeof THEMES] as {
    background: string;
    foreground: string;
    selection: string;
    cursor: string;
    colors?: Record<string, string>;
  };
  return {
    background: theme.background,
    foreground: theme.foreground,
    selection: theme.selection,
    cursor: theme.cursor,
    ...theme.colors,
  };
}

export const PREVIEW_THEME = themeTokens();

type Fixture = {
  props: unknown;
  activeChildren: Record<string, string>;
  shared: Map<string, unknown>;
  effects: HostEffect[];
  overlays: OverlayRequest[];
};

const fixture: Fixture = {
  props: {},
  activeChildren: {},
  shared: new Map(),
  effects: [],
  overlays: [],
};

export function resetFixture(
  props: unknown,
  activeChildren: Record<string, string>,
  shared = new Map<string, unknown>(),
): void {
  fixture.props = props ?? {};
  fixture.activeChildren = activeChildren;
  if (!shared.has(PROJECTS__CATALOG_SHARED_KEY))
    shared.set(
      PROJECTS__CATALOG_SHARED_KEY,
      SPACES.map(({ folder, machine }) => ({ folder, machine })),
    );
  fixture.shared = shared;
  fixture.effects = [];
  fixture.overlays = [];
}

export function takeEffects(): { effects: HostEffect[]; overlays: OverlayRequest[] } {
  const taken = { effects: fixture.effects, overlays: fixture.overlays };
  fixture.effects = [];
  fixture.overlays = [];
  return taken;
}

const PAGE_HIDDEN_BLOCKS: Record<string, string[]> = {
  "agent-settings-page": ["left-sidebar-navigation"],
  "model-providers-page": ["left-sidebar-navigation"],
};

export function hiddenBlocks(activeChildren: Record<string, string>): Set<string> {
  return new Set(Object.values(activeChildren).flatMap((id) => PAGE_HIDDEN_BLOCKS[id] ?? []));
}

function liveLayout(node: Record<string, unknown>): Record<string, unknown> {
  const children = (node.children as Record<string, unknown>[] | undefined)?.map(liveLayout);
  const active = fixture.activeChildren[String(node.id)] ?? node.active;
  const hidden = hiddenBlocks(fixture.activeChildren).has(String(node.id));
  return {
    ...node,
    ...(children ? { children } : {}),
    ...(active ? { active } : {}),
    ...(hidden ? { hidden } : {}),
  };
}

const log = (kind: string, detail: unknown): null => {
  fixture.effects.push({ kind, detail: cleanValue(detail) });
  return null;
};

const HOST_STEP_LIMIT = 50;
let hostQueue: (() => void)[] | null = null;

const nextTurn = () => new Promise<void>((resolve) => setImmediate(resolve));

const detach = (work: () => unknown): void =>
  void Promise.resolve()
    .then(work)
    .catch(() => undefined);

export async function runHostCalls<T>(start: () => T): Promise<{ started: T }> {
  if (hostQueue) throw new Error("preview host calls are already running");
  hostQueue = [];
  try {
    const started = start();
    if (started instanceof Promise) started.catch(() => undefined);
    await nextTurn();
    for (let step = 0; step < HOST_STEP_LIMIT && hostQueue.length; step++) {
      for (const run of hostQueue.splice(0)) run();
      await nextTurn();
    }
    return { started };
  } finally {
    hostQueue = null;
  }
}

const settled = <T>(value: T): Promise<T> =>
  new Promise((resolve) => hostQueue?.push(() => resolve(value)));

function shellAnswer(args: string[]): string {
  const script = args.findIndex((arg) => typeof arg === "string" && arg.includes("HERDRAM"));
  if (script >= 0) {
    const commands = args.slice(script + 1).filter((arg) => arg !== "herdr-agent-manager");
    return `${commands.map(() => "HERDRAM:1").join("\n")}\n`;
  }
  if (args.some((arg) => typeof arg === "string" && arg.includes("command -v")))
    return `/usr/local/bin/${String(args.at(-1))}\n`;
  return "";
}

const HERDR: Record<string, (...args: never[]) => unknown> = {
  theme: () => PREVIEW_THEME,
  themes: () => [{ name: `${APP_PREFIX}-dark`, light: false, colors: PREVIEW_THEME }],
  settings: () => ({
    dark: true,
    theme: `${APP_PREFIX}-dark`,
    font_family: "JetBrains Mono",
    font_size: 13,
  }),
  spaces: () => structuredClone(SPACES),
  panes: () => structuredClone(PANES),
  agents: () => structuredClone(AGENTS),
  terminals: () => [],
  focused: () => ({
    space: "space-orca",
    tab: "tab-claude",
    pane: "pane-claude",
    terminal: "terminal-pane-claude",
    shown: "terminal-pane-claude",
    agent: "tab-claude/pane-claude",
    cwd: `${HOME}/projects/herdr-my-orca`,
    selection: null,
  }),
  machines: () => [{ name: null, layout: "ready" }],
  window: () => ({
    platform: "macos",
    titlebar: "none",
    fullscreen: false,
    active: true,
    ...PREVIEW_VIEWPORT,
  }),
  placement: () => ({ x: 0, y: 0, ...PREVIEW_VIEWPORT }),
  layout: () => liveLayout(MAIN_LAYOUT as unknown as Record<string, unknown>),
  layouts: () => [APP_PREFIX],
  props: () => fixture.props,
  shared: (key: string) => fixture.shared.get(key),
  setShared: (key: string, value: unknown) => {
    fixture.shared.set(key, value);
    return log("setShared", { key, value });
  },
  run: (name: string, args?: unknown) => log("run", { name, args }),
  openOverlay: (spec: OverlayRequest) => {
    fixture.overlays.push(spec);
    log("openOverlay", { mod: spec?.mod, kind: spec?.kind, width: spec?.width });
    return `overlay-${fixture.overlays.length}`;
  },
  closeOverlay: (id: string) => log("closeOverlay", { id }),
  notify: (message: unknown) => {
    log("notify", message);
    return "notification-preview";
  },
  exec: (command: string, args: string[] = []) => {
    log("exec", { command, args });
    return settled({ code: 0, stdout: shellAnswer(args), stderr: "" });
  },
  hc: () => settled({ code: 0, stdout: "", stderr: "" }),
  readTextFile: () => settled(null),
  writeTextFile: (path: string) => {
    log("writeTextFile", { path });
    return settled(null);
  },
  knownAgents: () => settled(structuredClone(KNOWN_AGENTS)),
  pickFolder: () => settled(null),
  pickFiles: () => settled(null),
  home: () => HOME,
  appHome: () => `${HOME}/.config/herdr`,
  checking: () => false,
  nextCommand: () => new Promise(() => {}),
  keys: () => [],
  commands: () => [],
  fonts: () => ["JetBrains Mono"],
  updates: () => ({
    app: { version: "0.1.10", ready: null, updates: true },
    notes: [],
    core: { version: "0.1.10", managed: null, ready: null, updating: false, error: null },
    checked: FIXED_TIME_MS,
    checks: true,
    checking: false,
  }),
  telemetry: () => ({ enabled: false }),
  watchFolder: () => Object.assign(new Promise(() => {}), { cancel() {}, close() {} }),
  setAgentOrder: () => null,
  setWindowTitle: () => null,
  setBadge: () => null,
  playSound: () => null,
};

export function herdrExport(name: string): unknown {
  return HERDR[name] ?? (() => null);
}

function installFrozenClock(): void {
  const RealDate = Date;
  class FrozenDate extends RealDate {
    constructor(...args: unknown[]) {
      if (args.length === 0) super(FIXED_TIME_MS);
      else super(...(args as [number]));
    }
    static now(): number {
      return FIXED_TIME_MS;
    }
  }
  globalThis.Date = FrozenDate as DateConstructor;
}

function importedNames(parentUrl: string | undefined, specifier: string): string[] {
  if (!parentUrl?.startsWith("file:")) return [];
  const source = readFileSync(fileURLToPath(parentUrl), "utf8");
  return [
    ...new Set(
      [
        ...source
          .replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, "")
          .matchAll(/import\s*\{([^}]*)\}\s*from\s*"([^"]+)"/g),
      ]
        .filter((match) => match[2] === specifier)
        .flatMap((match) => match[1].split(","))
        .map((name) => name.trim())
        .filter((name) => name && !name.startsWith("type "))
        .map((name) => name.split(/\s+as\s+/)[0]),
    ),
  ];
}

function stubSource(specifier: string, names: string[]): string {
  const host = new URL("./host.ts", import.meta.url).href;
  const record = new URL("./record.ts", import.meta.url).href;
  const lines = names.map((name) => {
    if (specifier === "herdr")
      return `export const ${name} = herdrExport(${JSON.stringify(name)});`;
    if (name === "View") return "export const View = PreviewView;";
    return `export const ${name} = gpuiExport(${JSON.stringify(name)});`;
  });
  return [
    `import { herdrExport, PreviewView } from ${JSON.stringify(host)};`,
    `import { gpuiExport } from ${JSON.stringify(record)};`,
    ...lines,
  ].join("\n");
}

export class PreviewView {}

let installed = false;
const storage = new Map<string, string>();

export function storageCheckpoint(): () => void {
  const saved = new Map(storage);
  return () => {
    storage.clear();
    for (const [key, value] of saved) storage.set(key, value);
  };
}

export function installPreviewHost(): void {
  if (installed) return;
  installed = true;
  installFrozenClock();
  globalThis.localStorage = {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => void storage.set(key, String(value)),
    removeItem: (key: string) => void storage.delete(key),
    clear: () => storage.clear(),
    key: (index: number) => [...storage.keys()][index] ?? null,
    get length() {
      return storage.size;
    },
  } as Storage;
  const hostWindow: Record<string, unknown> = {
    localStorage: globalThis.localStorage,
    sessionStorage: globalThis.localStorage,
    appearance: () => "dark",
    rem_size: () => 16,
    line_height: () => 20,
    viewport_size: () => ({ ...PREVIEW_VIEWPORT }),
    bounds: () => ({ origin: { x: 0, y: 0 }, size: { ...PREVIEW_VIEWPORT } }),
    mouse_position: () => ({ x: 0, y: 0 }),
    is_window_active: () => true,
    is_fullscreen: () => false,
  };
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: new Proxy(hostWindow, {
      get: (target, key) => {
        if (typeof key === "symbol") return undefined;
        return key in target ? target[key] : inertValue;
      },
    }),
  });
  globalThis.fetch = (() =>
    Promise.reject(new Error("network is disabled in ui preview"))) as typeof fetch;
  registerHooks({
    resolve(specifier, context, nextResolve) {
      if (!STUBBED.has(specifier)) return nextResolve(specifier, context);
      const names = importedNames(context.parentURL, specifier).join(",");
      return { url: `file://${STUB_PATH}${specifier}.mjs?names=${names}`, shortCircuit: true };
    },
    load(url, context, nextLoad) {
      if (!url.startsWith(`file://${STUB_PATH}`)) return nextLoad(url, context);
      const parsed = new URL(url);
      const specifier = parsed.pathname.slice(STUB_PATH.length).replace(/\.mjs$/, "");
      const names = (parsed.searchParams.get("names") ?? "").split(",").filter(Boolean);
      return { format: "module", source: stubSource(specifier, names), shortCircuit: true };
    },
  });
}

type Job = (cx: unknown) => unknown;

const never = () => undefined;
const inertValue: unknown = new Proxy(function () {}, {
  get: (_target, key) => {
    if (typeof key === "symbol") return undefined;
    return key === "then" ? never : inertValue;
  },
  apply: () => inertValue,
  construct: () => inertValue as object,
});

export function previewContext(
  instantiate: (Class: new () => object, props: unknown) => object,
): unknown {
  const task = { cancel() {}, detach() {}, then: undefined };
  const handle = { focus() {}, is_focused: () => false, blur() {}, contains_focused: () => false };
  const base: Record<string, unknown> = {
    notify() {},
    stop_propagation() {},
    prevent_default() {},
    refresh() {},
    spawn(body: Job) {
      detach(() => body(cx));
      return task;
    },
    after: (_ms: number, handler: Job) => schedule(handler),
    every: (_ms: number, handler: Job) => schedule(handler),
    sleep: () => settled(undefined),
    focus_handle: () => handle,
    new: (Class: new () => object, props?: unknown) => entityMarker(instantiate(Class, props)),
    window_bounds: () => ({ origin: { x: 0, y: 0 }, size: PREVIEW_VIEWPORT }),
    viewport_size: () => PREVIEW_VIEWPORT,
    is_window_active: () => true,
  };
  function schedule(handler: Job) {
    if (typeof handler === "function") hostQueue?.push(() => detach(() => handler(cx)));
    return task;
  }
  base.timer = { after: base.after, every: base.every, sleep: base.sleep };
  base.background_executor = () => base.timer;
  const cx: unknown = new Proxy(base, {
    get(target, key) {
      if (typeof key === "symbol" || key === "then") return undefined;
      return key in target ? target[key] : inertValue;
    },
  });
  return cx;
}

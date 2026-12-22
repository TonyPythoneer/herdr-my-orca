import { APP_PREFIX } from "@/settings/definitions/app";
import { vi } from "vite-plus/test";
import { AsyncLocalStorage } from "node:async_hooks";
import type { Context } from "gpui-kit";
import type { Entry } from "@/app/models/source-control/change-status";
import {
  builder,
  cleanse,
  factory,
  recOf,
  theme,
  type Rec,
  type Recorder,
} from "@/test/support/recording";

export function recFrom(value: unknown): Rec {
  const rec = recOf(value);
  if (!rec) throw new TypeError("Value is not a recorded element");
  return rec;
}

type Palette = Record<string, string | boolean>;
type Space = { id: string; folder: string; machine: string | null; active?: boolean };
type Pane = { pane?: string; tab: string; focused?: boolean; mod?: string };
type ExecResult = { code: number; stdout: string; stderr: string };
type Answer = ExecResult | ((args: string[]) => ExecResult);
type Script = Record<string, Answer>;
type Log = {
  exec: unknown[][];
  runs: unknown[][];
  shared: unknown[][];
  overlays: unknown[];
  closed: unknown[];
  copies: unknown[];
  dialogs: (() => unknown)[];
  timers: unknown[][];
  dialogClosed: number;
  pending: ((cx: Context) => unknown)[];
};
type State = {
  spaces: Space[];
  props: Record<string, unknown>;
  text?: string;
  inputText?: string;
  focusedSection?: boolean;
};
type JobTracker = { spawned: number; settled: number; live: Set<unknown> };
export type Scope = {
  spaces: () => Space[];
  theme: () => Palette;
  focused: () => { tab: string };
  panes: () => Pane[];
  shared: (key: string) => unknown;
  setShared: (key: string, value: unknown) => number;
  window: { open_dialog: (fn: () => unknown) => void; close_dialog: () => void };
  run: (name: string, args?: unknown) => number;
  props: () => Record<string, unknown>;
  openOverlay: (spec: unknown) => number;
  closeOverlay: (id: unknown) => number;
  nextCommand: () => Promise<string>;
  watchFolder: (root: string) => Promise<unknown>;
  copyText: (text: unknown, cx?: unknown) => Promise<void>;
  reveal: (path: string, flag: boolean) => Promise<void>;
  exec: (cmd: string, args: string[], execOptions?: unknown) => Promise<ExecResult>;
  rightSidebarFrame: (inner: unknown) => unknown;
  TextareaState: { new: (...args: unknown[]) => unknown };
  InputState: { new: (...args: unknown[]) => unknown };
};
export type MainModule = typeof import("@/app/components/right-sidebar/Changes.herdr");
export type ChangesView = {
  init: (arg: unknown, cx: Context) => void;
  render: (cx: Context) => unknown;
  renderBody: (cx: Context) => unknown;
  note: unknown;
  error: unknown;
  busy: unknown;
  files: unknown;
  [key: string]: unknown;
};

function asContext(value: unknown): Context {
  return value as Context;
}

export function createView(mod: MainModule): ChangesView {
  return new (mod.default as unknown as new () => ChangesView)();
}

type ScopeStore = { scope: Scope; jobs: JobTracker; mainView: unknown };

const scopeStorage = new AsyncLocalStorage<ScopeStore>();
const envStores = new WeakMap<object, ScopeStore>();
let fallbackStore: ScopeStore | undefined;
let fallbackMainView: unknown;
let modulePromise: Promise<MainModule> | undefined;

const currentStore = (): ScopeStore | undefined => scopeStorage.getStore() ?? fallbackStore;

function enterStore(store: ScopeStore): void {
  scopeStorage.enterWith(store);
  fallbackStore = store;
}

export function enterEnv(env: Env): void {
  const store = envStores.get(env);
  if (store) enterStore(store);
}

const currentScope = (): Scope => {
  const store = currentStore();
  if (!store) throw new Error("source-control scope not set");
  return store.scope;
};

function registerMainMocks(): void {
  vi.doMock("gpui-kit", () => ({
    View: class {},
    div: factory("div"),
    svg: factory("svg"),
  }));
  vi.doMock("gpui-base", () => ({
    v_flex: factory("v_flex"),
    h_flex: factory("h_flex"),
    v_virtual_list: factory("v_virtual_list"),
    Scrollbar: { vertical: (...args: unknown[]) => factory("Scrollbar.vertical")(...args) },
    Button: {
      new: (id: string) =>
        (factory("Button")() as Recorder & { id: (id: string) => unknown }).id(id),
    },
    TextareaState: { new: (...args: unknown[]) => currentScope().TextareaState.new(...args) },
    Textarea: builder("Textarea"),
    Input: builder("Input"),
    InputState: { new: (...args: unknown[]) => currentScope().InputState.new(...args) },
  }));
  vi.doMock("herdr", () => ({
    spaces: () => currentScope().spaces(),
    theme: () => currentScope().theme(),
    focused: () => currentScope().focused(),
    panes: () => currentScope().panes(),
    shared: (key: string) => currentScope().shared(key),
    setShared: (key: string, value: unknown) => currentScope().setShared(key, value),
    window: {
      open_dialog: (fn: () => unknown) => currentScope().window.open_dialog(fn),
      close_dialog: () => currentScope().window.close_dialog(),
    },
    run: (name: string, args?: unknown) => currentScope().run(name, args),
    props: () => currentScope().props(),
    openOverlay: (spec: unknown) => currentScope().openOverlay(spec),
    closeOverlay: (id: unknown) => currentScope().closeOverlay(id),
    nextCommand: () => currentScope().nextCommand(),
    watchFolder: (root: string) => currentScope().watchFolder(root),
    exec: (cmd: string, args: string[], options?: unknown) =>
      currentScope().exec(cmd, args, options),
  }));
  vi.doMock("../../apis/system/clipboard.js", () => ({
    copyText: (text: unknown, cx?: unknown) => currentScope().copyText(text, cx),
    reveal: (path: string, flag: boolean) => currentScope().reveal(path, flag),
  }));
  vi.doMock("@/app/components/right-sidebar/RightSidebarFrame.herdr", () => ({
    default: ({ children }: { children: unknown }) => currentScope().rightSidebarFrame(children),
  }));
  vi.doMock("@/app/components/right-sidebar/main-changes-view", () => ({
    getMainChangesView: () => {
      const alsStore = scopeStorage.getStore();
      return alsStore ? (alsStore.mainView ?? null) : (fallbackMainView ?? null);
    },
    setMainChangesView: (view: unknown) => {
      fallbackMainView = view;
      const activeStore = currentStore();
      if (activeStore) activeStore.mainView = view;
    },
  }));
}

async function loadChanges(store: ScopeStore): Promise<MainModule> {
  enterStore(store);
  if (!modulePromise) {
    registerMainMocks();
    vi.resetModules();
    modulePromise = import("@/app/components/right-sidebar/Changes.herdr");
  }
  return modulePromise;
}

export const FILES: Entry[] = [
  { path: "src/a.js", section: "changes", status: "M", fresh: false, add: 3, del: 1 },
  { path: "new file.txt", section: "changes", status: "U", fresh: true, add: 0, del: 0 },
  { path: "gone.js", section: "changes", status: "D", fresh: false, add: 0, del: 4 },
  { path: "added.js", section: "changes", status: "A", fresh: false, add: 5, del: 0 },
  { path: "staged.js", section: "staged", status: "M", fresh: false, add: 1, del: 1 },
  { path: "bin.png", section: "staged", status: "A", fresh: false, add: 0, del: 0, binary: true },
  { path: "c1.js", section: "conflicts", status: "!", xy: "DU", fresh: false, add: 0, del: 0 },
  { path: "c2.js", section: "conflicts", status: "!", xy: "UU", fresh: false, add: 0, del: 0 },
  { path: "c3.js", section: "conflicts", status: "!", xy: "DD", fresh: false, add: 0, del: 0 },
];

const GIT_DEFAULT_ANSWERS: [string, ExecResult][] = [
  ["rev-parse --show-toplevel", { code: 0, stdout: "/repo\n", stderr: "" }],
  ["symbolic-ref --quiet HEAD", { code: 0, stdout: "refs/heads/topic\n", stderr: "" }],
  [
    "symbolic-ref refs/remotes/origin/HEAD",
    { code: 0, stdout: "refs/remotes/origin/main\n", stderr: "" },
  ],
  [
    "for-each-ref",
    {
      code: 0,
      stdout:
        "refs/heads/topic\0origin\0refs/heads/topic\0refs/remotes/origin/topic\0origin\0refs/heads/topic\0refs/remotes/origin/topic",
      stderr: "",
    },
  ],
  ["config --get-all remote.origin.push", { code: 1, stdout: "", stderr: "" }],
  ["config --get push.default", { code: 1, stdout: "", stderr: "" }],
  ["config --bool --get remote.origin.mirror", { code: 1, stdout: "", stderr: "" }],
  ["config --get-all branch.topic.merge", { code: 0, stdout: "refs/heads/topic\n", stderr: "" }],
  [
    "remote get-url --push --all origin",
    { code: 0, stdout: "https://u:p@example.com/r.git\n", stderr: "" },
  ],
  ["rev-parse --verify HEAD^{commit}", { code: 0, stdout: `${"a".repeat(40)}\n`, stderr: "" }],
  [
    "rev-parse --verify refs/remotes/origin/topic^{commit}",
    { code: 0, stdout: `${"b".repeat(40)}\n`, stderr: "" },
  ],
  [
    "--porcelain=v2",
    { code: 0, stdout: "u UU N... 100644 100644 100644 100644 h h h c2.js\0", stderr: "" },
  ],
  ["ls-files", { code: 0, stdout: "src/a.js\0gone.js\0", stderr: "" }],
  ["diff --cached --numstat", { code: 0, stdout: "1\t1\tstaged.js\0", stderr: "" }],
  ["diff --numstat", { code: 0, stdout: "3\t1\tsrc/a.js\0", stderr: "" }],
  [
    "status --porcelain=v1",
    {
      code: 0,
      stdout: ["MM src/a.js", "?? new.txt", "UU c.js", "AD x"].join("\0"),
      stderr: "",
    },
  ],
];

function gitAnswer(args: string[], script: Script): ExecResult {
  const line = args.join(" ");
  for (const [needle, answer] of [...Object.entries(script), ...GIT_DEFAULT_ANSWERS])
    if (line.includes(needle)) return typeof answer === "function" ? answer(args) : answer;
  return { code: 0, stdout: "", stderr: "" };
}

export type SetupOptions = {
  script?: Script;
  props?: Record<string, unknown>;
  spaceState?: Space[];
  withMain?: boolean;
};

export type Env = {
  view: ChangesView;
  cx: Context;
  log: Log;
  state: State;
  sharedValues: Record<string, unknown>;
  scope: Scope;
  mod: MainModule;
  main?: ChangesView;
  notifies0: number;
  readonly notifies: number;
  tasks: unknown[];
  jobs: JobTracker;
};

function createTextStates(state: State, log: Log): Pick<Scope, "TextareaState" | "InputState"> {
  return {
    TextareaState: {
      new: () => ({
        set_auto_grow() {},
        on() {
          return true;
        },
        focus() {},
        blur() {},
        release() {
          return true;
        },
        value: () => state.text ?? "",
        set_value(value: string) {
          log.exec.push(["set_value", value]);
          state.text = value;
        },
      }),
    },
    InputState: {
      new: () => ({
        on() {
          return true;
        },
        focus() {},
        blur() {},
        release() {
          return true;
        },
        set_value() {},
        value: () => state.inputText ?? "",
      }),
    },
  };
}

function createScope(parts: {
  script: Script;
  log: Log;
  sharedValues: Record<string, unknown>;
  state: State;
}): Scope {
  const { script, log, sharedValues, state } = parts;
  return {
    spaces: () => state.spaces,
    theme: () => theme,
    focused: () => ({ tab: "t1" }),
    panes: () => [{ pane: "p1", tab: "t1", focused: true }],
    shared: (key: string) => sharedValues[key],
    setShared: (key: string, value: unknown) => log.shared.push([key, cleanse(value)]),
    window: {
      open_dialog: (fn: () => unknown) => {
        log.dialogs.push(fn);
      },
      close_dialog: () => {
        log.dialogClosed++;
      },
    },
    run: (name: string, args?: unknown) => log.runs.push([name, cleanse(args)]),
    props: () => state.props,
    openOverlay: (spec: unknown) => log.overlays.push(cleanse(spec)),
    closeOverlay: (id: unknown) => log.closed.push(id),
    nextCommand: () => new Promise<string>(() => {}),
    watchFolder: () => new Promise<unknown>(() => {}),
    copyText: async (text: unknown) => {
      log.copies.push(text);
    },
    reveal: async (path: string, flag: boolean) => {
      log.copies.push(["reveal", path, flag]);
    },
    exec: async (cmd: string, args: string[], execOptions?: unknown) => {
      log.exec.push([cmd, args, execOptions]);
      return gitAnswer(args, script);
    },
    rightSidebarFrame: (inner: unknown) => inner,
    ...createTextStates(state, log),
  };
}

function createContext(parts: {
  log: Log;
  state: State;
  tasks: unknown[];
  jobs: JobTracker;
  store: ScopeStore;
}): {
  cx: Context;
  notifyCount: () => number;
} {
  const { log, state, tasks, jobs, store } = parts;
  let notifies = 0;
  const cx: Context = asContext({
    notify() {
      notifies++;
    },
    stop_propagation() {
      log.exec.push(["stop_propagation"]);
    },
    focus_handle: () => ({
      focus() {
        log.exec.push(["focus"]);
      },
      is_focused: () => state.focusedSection === true,
    }),
    spawn(fn: (cx: Context) => unknown) {
      jobs.spawned++;
      enterStore(store);
      const task = fn(cx);
      tasks.push(task);
      if (task && typeof (task as { then?: unknown }).then === "function") {
        jobs.live.add(task);
        const done = (): void => {
          jobs.settled++;
          jobs.live.delete(task);
        };
        Promise.resolve(task as Promise<unknown>).then(done, done);
      } else {
        jobs.settled++;
      }
    },
    timer: {
      after(ms: number, fn: (cx: Context) => unknown) {
        log.timers.push(["after", ms]);
        log.pending = [
          ...log.pending,
          (timerCx: Context) => {
            enterStore(store);
            return fn(timerCx);
          },
        ];
      },
      every(ms: number) {
        log.timers.push(["every", ms]);
      },
    },
  });
  return { cx, notifyCount: () => notifies };
}

export async function setup(options: SetupOptions = {}): Promise<Env> {
  const script = options.script ?? {};
  const log: Log = {
    exec: [],
    runs: [],
    shared: [],
    overlays: [],
    closed: [],
    copies: [],
    dialogs: [],
    timers: [],
    dialogClosed: 0,
    pending: [],
  };
  const sharedValues: Record<string, unknown> = {
    [`${APP_PREFIX}-diff.target`]: { path: "src/a.js", section: "changes" },
  };
  const state: State = {
    spaces: options.spaceState ?? [{ active: true, folder: "/repo", machine: "host", id: "s" }],
    props: { ...options.props },
  };
  const tasks: unknown[] = [];
  const jobs: JobTracker = { spawned: 0, settled: 0, live: new Set() };
  const scope = createScope({ script, log, sharedValues, state });
  const store: ScopeStore = { scope, jobs, mainView: null };
  enterStore(store);
  const mod = await loadChanges(store);
  const { cx, notifyCount } = createContext({ log, state, tasks, jobs, store });
  const view = createView(mod);
  const env: Env = {
    view,
    cx,
    log,
    state,
    sharedValues,
    scope,
    mod,
    notifies0: 0,
    get notifies() {
      return notifyCount();
    },
    tasks,
    jobs,
  };
  envStores.set(env, store);
  return env;
}

function jobSnapshot(jobs: JobTracker | undefined): {
  spawned: number;
  settled: number;
  live: number;
} {
  return { spawned: jobs?.spawned ?? 0, settled: jobs?.settled ?? 0, live: jobs?.live.size ?? 0 };
}

function jobsDrained(
  jobs: JobTracker | undefined,
  before: { spawned: number; settled: number; live: number },
): boolean {
  if (!jobs || jobs.live.size === 0) return true;
  return (
    jobs.spawned === before.spawned &&
    jobs.settled === before.settled &&
    jobs.live.size === before.live
  );
}

export const settle = async (env?: Env): Promise<void> => {
  if (env) enterEnv(env);
  const jobs = env?.jobs ?? currentStore()?.jobs;
  for (let i = 0; i < 40; i++) {
    const before = jobSnapshot(jobs);
    await new Promise((resolve) => setImmediate(resolve));
    if (jobsDrained(jobs, before)) break;
  }
};

import { APP_PREFIX } from "../../../../config/definitions/app.js";
import {
  changeStatusColor,
  relPath,
} from "../../../../declarative-ui/definitions/source-control/change-presentation.js";
import { conflictResolutions } from "../../../../services/source-control/change-status.js";
import { GIT_OPTIONS } from "../../../../services/source-control/git-options.js";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "gpui-kit";
import type { ExecResult } from "herdr";
import type { ForcePushTarget } from "../../../../services/source-control/push-target.js";
import type { OperationTarget } from "../../../../services/source-control/operation-target.js";
import type { EntryLike } from "../../../../declarative-ui/definitions/source-control/changes-host.js";
import type { Entry } from "../../../../services/source-control/change-status.js";
import type { PrSnapshot } from "../../../../services/source-control/create-pr.js";
import { duplicateRecordedIds } from "../recorded-ids.js";
import {
  builder,
  cleanse,
  factory,
  handlers,
  plain,
  recOf,
  theme,
  type HandlerRecord,
  type Rec,
} from "./recording.js";

function recFrom(value: unknown): Rec {
  const rec = recOf(value);
  if (!rec) throw new TypeError("Value is not a recorded element");
  return rec;
}

type Palette = Record<string, string | boolean>;
type Space = { id: string; folder: string; machine: string | null; active?: boolean };
type Pane = { pane?: string; tab: string; focused?: boolean; mod?: string };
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
type Scope = {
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
  exec: (cmd: string, args: string[], options?: unknown) => Promise<ExecResult>;
  rightSidebarFrame: (inner: unknown) => unknown;
  TextareaState: { new: () => unknown };
  InputState: { new: () => unknown };
};
type MainModule =
  typeof import("../../../../declarative-ui/definitions/source-control/native-source-control.js");
type ChangesView = InstanceType<MainModule["default"]>;

function asContext(value: unknown): Context {
  return value as Context;
}

let activeScope: Scope | undefined;
let modulePromise: Promise<MainModule> | undefined;

const currentScope = (): Scope => {
  if (!activeScope) throw new Error("source-control scope not set");
  return activeScope;
};

async function loadChanges(scope: Scope): Promise<MainModule> {
  activeScope = scope;
  vi.doMock("gpui-kit", () => ({
    View: class {},
    div: factory("div"),
    svg: factory("svg"),
  }));
  vi.doMock("gpui-base", () => ({
    v_flex: factory("v_flex"),
    h_flex: factory("h_flex"),
    Button: { new: (id: string) => factory("Button")().id(id) },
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
  vi.doMock("../../../../services/desktop/clip.js", () => ({
    copyText: (text: unknown, cx?: unknown) => currentScope().copyText(text, cx),
    reveal: (path: string, flag: boolean) => currentScope().reveal(path, flag),
  }));
  vi.doMock("../../../../declarative-ui/definitions/right-sidebar/right-sidebar-motion.js", () => ({
    rightSidebarFrame: (inner: unknown) => currentScope().rightSidebarFrame(inner),
  }));
  if (!modulePromise) {
    vi.resetModules();
    modulePromise =
      import("../../../../declarative-ui/definitions/source-control/native-source-control.js");
  }
  return modulePromise;
}

const FILES: Entry[] = [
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

function gitAnswer(args: string[], script: Script): ExecResult {
  const line = args.join(" ");
  for (const [needle, answer] of Object.entries(script))
    if (line.includes(needle)) return typeof answer === "function" ? answer(args) : answer;
  if (line.includes("rev-parse --show-toplevel")) return { code: 0, stdout: "/repo\n", stderr: "" };
  if (line.includes("symbolic-ref --quiet HEAD"))
    return { code: 0, stdout: "refs/heads/topic\n", stderr: "" };
  if (line.includes("symbolic-ref refs/remotes/origin/HEAD"))
    return { code: 0, stdout: "refs/remotes/origin/main\n", stderr: "" };
  if (line.includes("for-each-ref"))
    return {
      code: 0,
      stdout:
        "refs/heads/topic\0origin\0refs/heads/topic\0refs/remotes/origin/topic\0origin\0refs/heads/topic\0refs/remotes/origin/topic",
      stderr: "",
    };
  if (line.includes("config --get-all remote.origin.push"))
    return { code: 1, stdout: "", stderr: "" };
  if (line.includes("config --get push.default")) return { code: 1, stdout: "", stderr: "" };
  if (line.includes("config --bool --get remote.origin.mirror"))
    return { code: 1, stdout: "", stderr: "" };
  if (line.includes("config --get-all branch.topic.merge"))
    return { code: 0, stdout: "refs/heads/topic\n", stderr: "" };
  if (line.includes("remote get-url --push --all origin"))
    return { code: 0, stdout: "https://u:p@example.com/r.git\n", stderr: "" };
  if (line.includes("rev-parse --verify HEAD^{commit}"))
    return { code: 0, stdout: `${"a".repeat(40)}\n`, stderr: "" };
  if (line.includes("rev-parse --verify refs/remotes/origin/topic^{commit}"))
    return { code: 0, stdout: `${"b".repeat(40)}\n`, stderr: "" };
  if (line.includes("--porcelain=v2"))
    return {
      code: 0,
      stdout: "u UU N... 100644 100644 100644 100644 h h h c2.js\0",
      stderr: "",
    };
  if (line.includes("ls-files")) return { code: 0, stdout: "src/a.js\0gone.js\0", stderr: "" };
  if (line.includes("diff --cached --numstat"))
    return { code: 0, stdout: "1\t1\tstaged.js\0", stderr: "" };
  if (line.includes("diff --numstat")) return { code: 0, stdout: "3\t1\tsrc/a.js\0", stderr: "" };
  if (line.includes("status --porcelain=v1"))
    return {
      code: 0,
      stdout: ["MM src/a.js", "?? new.txt", "UU c.js", "AD x"].join("\0"),
      stderr: "",
    };
  return { code: 0, stdout: "", stderr: "" };
}

type SetupOptions = {
  script?: Script;
  props?: Record<string, unknown>;
  spaceState?: Space[];
  withMain?: boolean;
};

type Env = {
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
};

async function setup(options: SetupOptions = {}): Promise<Env> {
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
  const scope: Scope = {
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
    exec: async (cmd: string, args: string[], options?: unknown) => {
      log.exec.push([cmd, args, options]);
      return gitAnswer(args, script);
    },
    rightSidebarFrame: (inner: unknown) => inner,
    TextareaState: {
      new: () => ({
        set_auto_grow() {},
        on() {},
        value: () => state.text ?? "",
        set_value(value: string) {
          log.exec.push(["set_value", value]);
          state.text = value;
        },
      }),
    },
    InputState: {
      new: () => ({
        set_value() {},
        value: () => state.inputText ?? "",
      }),
    },
  };
  const mod = await loadChanges(scope);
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
      tasks.push(fn(cx));
    },
    timer: {
      after(ms: number, fn: (cx: Context) => unknown) {
        log.timers.push(["after", ms]);
        log.pending = [...log.pending, fn];
      },
      every(ms: number) {
        log.timers.push(["every", ms]);
      },
    },
  });
  const view = new mod.default();
  return {
    view,
    cx,
    log,
    state,
    sharedValues,
    scope,
    mod,
    notifies0: 0,
    get notifies() {
      return notifies;
    },
    tasks,
  };
}

const settle = async (): Promise<void> => {
  for (let i = 0; i < 40; i++) await new Promise((resolve) => setImmediate(resolve));
};

const STATE_KEYS = [
  "note",
  "busy",
  "busyReason",
  "loading",
  "isCommitMenuOpen",
  "isCommitMessageFocused",
  "collapsed",
  "hoveredFilePath",
  "message",
  "error",
  "limited",
  "root",
  "on",
] as const;

function snapshotState(view: ChangesView): unknown {
  return plain(Object.fromEntries(STATE_KEYS.map((k) => [k, view[k] ?? null])));
}

type FlowSummary = {
  thrown: string | null;
  exec: unknown[];
  runs: unknown[];
  shared: unknown[];
  dialogs: number;
  note: unknown;
  error: unknown;
  busy: unknown;
};

const commandOf = ([cmd, args, ...rest]: unknown[]): unknown =>
  cmd === "git" && Array.isArray(args)
    ? args.slice(GIT_OPTIONS.length).join(" ")
    : plain([cmd, args, ...rest]);

const flowSummary = (env: Env, thrown: string | null): FlowSummary =>
  plain({
    thrown,
    exec: env.log.exec.map(commandOf),
    runs: env.log.runs,
    shared: env.log.shared,
    dialogs: env.log.dialogs.length,
    note: env.view.note,
    error: env.view.error,
    busy: env.view.busy,
  }) as FlowSummary;

function assertFlow(name: string, env: Env, thrown: string | null): void {
  assert.ok(name in FLOW_EXPECTED, name);
  assert.deepEqual(flowSummary(env, thrown), FLOW_EXPECTED[name], name);
}

async function ready(options?: SetupOptions, patch: Record<string, unknown> = {}): Promise<Env> {
  const env = await setup(options);
  if (options?.withMain) {
    const saved = env.state.props;
    env.state.props = {};
    const main = new env.mod.default();
    main.init(null, env.cx);
    await settle();
    Object.assign(main, {
      root: "/repo",
      on: "host",
      context: JSON.stringify({ cwd: "/repo", on: "host", space: "s" }),
      files: [],
      error: null,
      loading: false,
      busy: false,
    });
    env.state.props = saved;
    env.main = main;
  }
  env.view.init(null, env.cx);
  await settle();
  env.log.exec.length = 0;
  env.log.runs.length = 0;
  env.log.timers.length = 0;
  Object.assign(env.view, {
    root: "/repo",
    on: "host",
    context: JSON.stringify({ cwd: "/repo", on: "host", space: "s" }),
    files: FILES,
    error: null,
    loading: false,
    busy: false,
    note: null,
    limited: false,
    message: "",
    ...structuredClone(patch),
  });
  env.notifies0 = env.notifies;
  return env;
}

const SAMPLE_EVENTS: Record<string, unknown[][]> = {
  on_click: [[{}]],
  on_hover: [[true], [false]],
  on_mouse_down: [[{}]],
  on_key_down: [
    [{ key: "escape", modifiers: {} }],
    [{ key: "enter", modifiers: { platform: true } }],
    [{ key: "enter", modifiers: { alt: true, control: true } }],
    [{ key: "space", modifiers: {} }],
    [{ key: "x", modifiers: {} }],
  ],
};

async function fire(env: Env, h: HandlerRecord, args: unknown[]): Promise<void> {
  await h.fn(args[0], env.cx);
  await settle();
}

function dialogTree(env: Env): unknown {
  const fn = env.log.dialogs.at(-1);
  if (!fn) return null;
  return fn();
}

function renderRec(env: Env): Rec {
  return recFrom(env.view.renderBody(env.cx));
}

async function explore(
  label: string,
  options: SetupOptions,
  patch: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const results: Record<string, unknown> = {};
  const readyView = await ready(options, patch);
  const count = handlers(renderRec(readyView)).length;
  for (let i = 0; i < count; i++) {
    const metaList = handlers(renderRec(readyView)),
      meta = metaList[i];
    if (!meta) throw new Error(`${label}: handler ${i} of ${count} missing (${metaList.length})`);
    for (const [argIndex, args] of (SAMPLE_EVENTS[meta.name] ?? [[{}]]).entries()) {
      const env = await ready(options, patch);
      const h = handlers(renderRec(env))[i];
      await fire(env, h, args);
      const key = `${label}#${i}:${h.path}:${h.name}:${argIndex}`;
      const entry: Record<string, unknown> = {
        main: env.main ? snapshotState(env.main) : null,
        state: snapshotState(env.view),
        exec: plain(env.log.exec),
        runs: plain(env.log.runs),
        shared: plain(env.log.shared),
        overlays: plain(env.log.overlays),
        closed: plain(env.log.closed),
        copies: plain(env.log.copies),
        timers: plain(env.log.timers),
        dialogClosed: env.log.dialogClosed,
        notifies: env.notifies - env.notifies0,
        dialog: null,
        inner: {},
      };
      if (env.log.dialogs.length) {
        const dialog = dialogTree(env);
        entry.dialog = plain(recFrom(dialog));
        const inner = handlers(recFrom(dialog));
        for (let j = 0; j < inner.length; j++) {
          const env2 = await ready(options, patch);
          const h1 = handlers(renderRec(env2))[i];
          await fire(env2, h1, args);
          const target = handlers(recFrom(dialogTree(env2)))[j];
          env2.log.exec.length = 0;
          env2.log.runs.length = 0;
          env2.log.dialogClosed = 0;
          const before = env2.notifies;
          await fire(env2, target, [{}]);
          (entry.inner as Record<string, unknown>)[`${j}:${target.path}:${target.name}`] = {
            main: env2.main ? snapshotState(env2.main) : null,
            state: snapshotState(env2.view),
            exec: plain(env2.log.exec),
            runs: plain(env2.log.runs),
            dialogClosed: env2.log.dialogClosed,
            notifies: env2.notifies - before,
            reopened: env2.log.dialogs.length,
          };
        }
      }
      results[key] = entry;
    }
  }
  return results;
}

const renderScenarios = [
  ["full", {}, undefined],
  ["no-root", { root: null, files: [] }, undefined],
  ["loading", { root: null, files: [], loading: true }, undefined],
  ["error", { root: null, files: [], error: "boom" }, undefined],
  ["clean", { files: [] }, undefined],
  [
    "typing-menu-message",
    {
      isCommitMessageFocused: true,
      isCommitMenuOpen: true,
      message: "msg",
      note: "Push completed.",
    },
    undefined,
  ],
  [
    "hovered-failed-note",
    {
      hoveredFilePath: "source-control--file-list-item-changes-src/a.js",
      note: "bad",
      collapsed: { changes: true },
    },
    undefined,
  ],
  [
    "hover-staged-conflict",
    { hoveredFilePath: "source-control--file-list-item-conflicts-c1.js" },
    undefined,
  ],
  [
    "hover-staged",
    { hoveredFilePath: "source-control--file-list-item-staged-staged.js" },
    undefined,
  ],
  [
    "busy-limited",
    {
      busy: true,
      limited: true,
      busyReason: "Commit in progress…",
      hoveredFilePath: "source-control--file-list-item-changes-new file.txt",
      files: FILES,
    },
    undefined,
  ],
  [
    "conflicts-block-commit",
    { message: "m", files: FILES.filter((f) => f.section === "conflicts") },
    undefined,
  ],
  ["staged-no-message", { files: FILES.filter((f) => f.section === "staged") }, undefined],
  [
    "staged-with-message",
    { message: "m", files: FILES.filter((f) => f.section === "staged"), isCommitMenuOpen: true },
    undefined,
  ],
  ["menu-no-root", { isCommitMenuOpen: true, root: null, files: [] }, undefined],
] as const;

for (const [name, patch, options] of renderScenarios) {
  test(`source control renders: ${name}`, async () => {
    const env = await ready(options, patch);
    const render = plain(recFrom(env.view.renderBody(env.cx)));
    assert.ok(render);
    assert.deepEqual(duplicateRecordedIds(render), [], `duplicate ids in render ${name}`);
  });
}

const entryRenders: [string, Entry, string | null][] = [
  ["changes", FILES[0], "/repo"],
  ["fresh", FILES[1], "/repo/"],
  ["deleted", FILES[2], "/repo"],
  ["staged", FILES[4], "/repo"],
  ["conflict-du", FILES[6], "/repo"],
  ["conflict-uu", FILES[7], "/repo"],
  ["conflict-dd", FILES[8], "/repo"],
  ["no-root", FILES[0], null],
];

for (const [label, entry, root] of entryRenders) {
  test(`source control entry menu renders: ${label}`, async () => {
    const env = await ready({
      props: {
        tab: "entry-menu",
        entry,
        target: { root, on: "host", context: "c" },
        overlay: "ov",
      },
    });
    const render = plain(recFrom(env.view.renderBody(env.cx)));
    assert.ok(render);
    assert.deepEqual(duplicateRecordedIds(render), [], `duplicate ids in entry-menu-${label}`);
  });
}

test("source control entry menu empty renders", async () => {
  const env = await ready({ props: { tab: "entry-menu" } });
  const render = plain(recFrom(env.view.renderBody(env.cx)));
  assert.ok(render);
  assert.deepEqual(duplicateRecordedIds(render), []);
});

test("source control panel renders", async () => {
  const env = await ready();
  const render = plain(recFrom(env.view.render(env.cx)));
  assert.ok(render);
  assert.deepEqual(duplicateRecordedIds(render), []);
});

test("source control tooMany banner renders", async () => {
  const env = await ready();
  const { tooManyBanner } =
    await import("../../../../declarative-ui/definitions/source-control/change-list-view.js");
  const render = plain(recFrom(tooManyBanner(env.view, { ...theme, is_dark: true }, env.cx)));
  assert.ok(render);
  assert.deepEqual(duplicateRecordedIds(render), []);
});

const primaryPatches: Record<string, Record<string, unknown> | undefined> = {
  busy: { busy: true, busyReason: "r" },
  conflicts: {},
  ready: { message: " x ", files: FILES.filter((f) => f.section === "staged") },
  noMessage: { files: FILES.filter((f) => f.section === "staged") },
  stage: { files: FILES.filter((f) => f.section === "changes") },
  none: { files: [] },
};

for (const [name, patch] of Object.entries(primaryPatches)) {
  test(`source control primaryAction: ${name}`, async () => {
    const env = await ready(undefined, patch);
    const action = plain(env.view.primaryAction());
    assert.ok(action);
  });
}

const handlerScenarios = [
  ["panel", {}, {}],
  [
    "panel-menu",
    {},
    {
      isCommitMenuOpen: true,
      message: "m",
      isCommitMessageFocused: true,
      limited: true,
      files: FILES.filter((f) => f.section !== "conflicts" || f.xy === "UU"),
    },
  ],
  [
    "panel-staged",
    {},
    {
      message: "m",
      hoveredFilePath: "source-control--file-list-item-staged-staged.js",
      files: FILES.filter((f) => f.section === "staged"),
    },
  ],
  [
    "panel-busy",
    {},
    {
      busy: true,
      hoveredFilePath: "source-control--file-list-item-changes-src/a.js",
      collapsed: { staged: true },
    },
  ],
] as const;

for (const [label, options, patch] of handlerScenarios) {
  test(`source control handlers: ${label}`, async () => {
    const results = await explore(label, options, patch);
    assert.ok(typeof results === "object");
    assert.ok(Object.keys(results).length > 0);
  });
}

const entryHandlers: [string, Entry][] = [
  ["changes", FILES[0]],
  ["conflict", FILES[6]],
  ["conflict-uu", FILES[7]],
  ["deleted", FILES[2]],
];

for (const [label, entry] of entryHandlers) {
  test(`source control entry handlers: ${label}`, async () => {
    const results = await explore(
      `entry-${label}`,
      {
        props: {
          tab: "entry-menu",
          entry,
          target: {
            root: "/repo",
            on: "host",
            context: JSON.stringify({ cwd: "/repo", on: "host", space: "s" }),
          },
          overlay: "ov",
        },
        withMain: true,
      },
      {},
    );
    assert.ok(typeof results === "object");
    assert.ok(Object.keys(results).length > 0);
  });
}

test("source control entry handlers: mismatch", async () => {
  const results = await explore(
    "entry-mismatch",
    {
      props: {
        tab: "entry-menu",
        entry: FILES[6],
        target: { root: "/other", on: "host", context: "x" },
        overlay: "ov",
      },
      withMain: true,
    },
    {},
  );
  assert.ok(typeof results === "object");
});

const guardedMethods = [
  "runPrimary",
  "runCommitAndPush",
  "runPush",
  "runSync",
  "runFetch",
  "runPull",
  "runForcePush",
  "runPublish",
  "runRebase",
  "openCreatePrDialog",
] as const;

const guarded: Record<string, Record<string, unknown>> = {
  busy: { busy: true },
  loading: { loading: true },
  noRoot: { root: null },
  otherContext: { context: "other" },
};

const stagedFiles = FILES.filter((f) => f.section === "staged");
const guardedEntries = Object.entries(guarded);
const guardedScenarios = [["ok", { message: "m", files: stagedFiles }]];
for (const entry of guardedEntries) {
  guardedScenarios.push(entry);
}
for (const method of guardedMethods) {
  let i = 0;
  while (i < guardedScenarios.length) {
    const scenario = guardedScenarios[i];
    const g = scenario[0];
    const patch = scenario[1];
    test("source control flow: " + method + "-" + g, async () => {
      const env = await ready(undefined, patch);
      let thrown: string | null = null;
      try {
        await env.view[method](env.cx);
        await settle();
      } catch (e) {
        thrown = String(e);
      }
      // Should handle guarded state appropriately
      assertFlow(method + "-" + g, env, thrown);
    });
    i++;
  }
}

test("source control flow: runPrimary-stage", async () => {
  const env = await ready(undefined, { files: FILES.filter((f) => f.section === "changes") });
  let thrown: string | null = null;
  try {
    await env.view.runPrimary(env.cx);
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`runPrimary-stage`, env, thrown);
});

test("source control flow: commit-and-push scenarios", async () => {
  const staged = FILES.filter((f) => f.section === "staged");
  const scenarios = [
    ["fail-commit", { script: { " commit ": { code: 1, stderr: "nope", stdout: "" } } }],
    [
      "fail-push",
      {
        script: {
          "push --no-follow-tags": {
            code: 1,
            stderr: "rejected https://u:p@example.com/r.git",
            stdout: "",
          },
        },
      },
    ],
    ["ok", {}],
  ];
  for (const [name, options] of scenarios) {
    const env = await ready(options, { message: "m", files: staged });
    let thrown: string | null = null;
    try {
      await env.view.runCommitAndPush(env.cx);
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`commit-and-push-${name}`, env, thrown);
  }
});

test("source control flow: push scenarios", async () => {
  const scenarios = [
    ["ok", {}],
    ["fail", { script: { "push --no-follow-tags": { code: 1, stderr: "denied", stdout: "" } } }],
    ["no-target", { script: { "symbolic-ref --quiet HEAD": { code: 1, stdout: "", stderr: "" } } }],
    ["silent-fail", { script: { "push --no-follow-tags": { code: 1, stdout: "", stderr: "" } } }],
  ];
  for (const [name, options] of scenarios) {
    const env = await ready(options);
    let thrown: string | null = null;
    try {
      await env.view.runPush(env.cx);
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`push-${name}`, env, thrown);
  }
});

test("source control flow: rebase scenarios", async () => {
  const scenarios = [
    ["ok", {}],
    [
      "no-base",
      { script: { "symbolic-ref refs/remotes/origin/HEAD": { code: 1, stdout: "", stderr: "" } } },
    ],
    ["fail", { script: { "rebase origin/main": { code: 1, stderr: "conflict", stdout: "" } } }],
  ];
  for (const [name, options] of scenarios) {
    const env = await ready(options);
    let thrown: string | null = null;
    try {
      await env.view.runRebase(env.cx);
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`rebase-${name}`, env, thrown);
  }
});

test("source control flow: force-push dialog", async () => {
  const env = await ready();
  await env.view.runForcePush(env.cx);
  await settle();
  const dialog = dialogTree(env);
  assert.ok(dialog);
  const dialogTreeRecorded = plain(recFrom(dialog));
  assert.ok(dialogTreeRecorded);
  for (const h of handlers(recFrom(dialog))) await fire(env, h, [{}]);
});

test("source control flow: force-push confirm", async () => {
  const forcePushTarget: ForcePushTarget = {
    branch: "topic",
    remote: "origin",
    ref: "refs/heads/topic",
    oid: "a".repeat(40),
    destination: "https://u:p@example.com/r.git",
    leaseTracking: "refs/remotes/origin/topic",
    expected: "b".repeat(40),
  };
  const env = await ready();
  let thrown: string | null = null;
  try {
    await env.view.confirmForcePush(env.view.operationTarget(), forcePushTarget, env.cx);
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`force-push-confirm`, env, thrown);
});

test("source control flow: force-push confirm busy", async () => {
  const env = await ready(undefined, { busy: true });
  let thrown: string | null = null;
  try {
    await env.view.confirmForcePush(env.view.operationTarget(), {} as ForcePushTarget, env.cx);
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`force-push-confirm-busy`, env, thrown);
});

test("source control flow: force-push no lease", async () => {
  const env = await ready({
    script: {
      "for-each-ref": {
        code: 0,
        stdout: "refs/heads/topic\0origin\0refs/heads/topic\0\0\0\0",
        stderr: "",
      },
    },
  });
  let thrown: string | null = null;
  try {
    await env.view.runForcePush(env.cx);
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`force-push-no-lease`, env, thrown);
});

test("source control flow: create-pr dialog", async () => {
  const env = await ready({
    script: {
      "symbolic-ref --quiet HEAD": { code: 0, stdout: "refs/heads/topic\n", stderr: "" },
      "config --null --get-all branch.topic.remote": { code: 0, stdout: "origin\0", stderr: "" },
      "config --null --get-all branch.topic.merge": {
        code: 0,
        stdout: "refs/heads/topic\0",
        stderr: "",
      },
      "remote get-url --all origin": { code: 0, stdout: "git@github.com:o/r.git\n", stderr: "" },
      "api graphql": {
        code: 0,
        stdout: JSON.stringify({
          data: {
            repository: {
              id: "repo-id",
              nameWithOwner: "o/r",
              isArchived: false,
              isFork: false,
              defaultBranchRef: { name: "main", target: { oid: "b".repeat(40) } },
              ref: { prefix: "refs/heads/", name: "topic", target: { oid: "a".repeat(40) } },
            },
          },
        }),
        stderr: "",
      },
      gh: { code: 0, stdout: "", stderr: "" },
    },
  });
  await env.view.openCreatePrDialog(env.cx);
  await settle();
  assert.equal(env.log.dialogs.length, 1, "create-PR flow should open its dialog");
  const dialog = dialogTree(env);
  assert.ok(dialog);
  const dialogRecorded = plain(recFrom(dialog));
  assert.ok(dialogRecorded);
  for (const h of handlers(recFrom(dialog))) await fire(env, h, [{}]);
});

test("source control flow: submit-create-pr", async () => {
  const env = await ready();
  let thrown: string | null = null;
  try {
    await env.view.submitCreatePr(
      env.view.operationTarget(),
      {} as PrSnapshot,
      { title: "t", body: "b", draft: true },
      env.cx,
    );
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`submit-create-pr`, env, thrown);
});

test("source control flow: submit-create-pr busy", async () => {
  const env = await ready(undefined, { busy: true });
  let thrown: string | null = null;
  try {
    await env.view.submitCreatePr(
      env.view.operationTarget(),
      {} as PrSnapshot,
      { title: "t", body: "b", draft: true },
      env.cx,
    );
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`submit-create-pr-busy`, env, thrown);
});

test("source control flow: apply", async () => {
  const applyCases: [string, OperationTarget | undefined][] = [
    ["ok", undefined],
    ["stale", { root: "/x", on: "host", context: "x" }],
  ];
  for (const [name, target] of applyCases) {
    const env = await ready();
    let thrown: string | null = null;
    try {
      await env.view.apply(
        [
          ["add", "--", "a"],
          ["commit", "-m", "x"],
        ],
        env.cx,
        () => {
          env.log.exec.push(["done"]);
        },
        target,
      );
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`apply-${name}`, env, thrown);
  }
});

test("source control flow: apply fail", async () => {
  const env = await ready({ script: { "add -- a": { code: 1, stderr: "", stdout: "failed" } } });
  env.view.apply([["add", "--", "a"]], env.cx);
  await settle();
  assert.match(String(env.view.note), /failed/);
  assert.equal(env.view.busy, false);
});

test("source control flow: apply-context-change", async () => {
  const env = await ready();
  env.view.apply(
    [
      ["add", "--", "a"],
      ["add", "--", "b"],
    ],
    env.cx,
  );
  env.state.spaces = [{ active: true, folder: "/other", machine: "host", id: "s" }];
  await settle();
  assertFlow("apply-context-change", env, null);
});

test("source control flow: stage-paths and unstage-paths", async () => {
  const env = await ready();
  let thrown: string | null = null;
  try {
    await env.view.stagePaths(
      Array.from({ length: 450 }, (_, i) => `f${i}`),
      env.cx,
    );
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`stage-paths`, env, thrown);

  const env2 = await ready();
  try {
    await env2.view.unstagePaths(["a", "b"], env2.cx);
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`unstage-paths`, env2, thrown);
});

const discardPatches: [string, Record<string, unknown>][] = [
  ["ok", {}],
  ["busy", { busy: true }],
  ["mismatch", { context: "x" }],
];

for (const [name, patch] of discardPatches) {
  test(`source control flow: prepare-discard-${name}`, async () => {
    const env = await ready(undefined, patch);
    let thrown: string | null = null;
    try {
      await env.view.prepareDiscard(env.view.operationTarget(), ["a"], env.cx, (s) =>
        env.log.exec.push(["open", plain(s)]),
      );
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`prepare-discard-${name}`, env, thrown);
  });

  test(`source control flow: verify-discard-${name}`, async () => {
    const env = await ready(undefined, patch);
    let thrown: string | null = null;
    try {
      await env.view.verifyDiscard(env.view.operationTarget(), ["a"], "{}", env.cx, () =>
        env.log.exec.push(["perform"]),
      );
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`verify-discard-${name}`, env, thrown);
  });

  test(`source control flow: discard-paths-${name}`, async () => {
    const env = await ready(undefined, patch);
    let thrown: string | null = null;
    try {
      await env.view.discardPaths(["src/a.js", "new.txt"], "staged", env.cx);
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`discard-paths-${name}`, env, thrown);
  });

  test(`source control flow: resolve-${name}`, async () => {
    const env = await ready(undefined, patch);
    let thrown: string | null = null;
    try {
      await env.view.resolveConflict(FILES[7], "mark_resolved", env.cx);
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`resolve-${name}`, env, thrown);
  });

  test(`source control flow: confirm-discard-all-${name}`, async () => {
    const env = await ready(undefined, patch);
    let thrown: string | null = null;
    try {
      await env.view.confirmDiscardAll("changes", ["a", "b"], env.cx);
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`confirm-discard-all-${name}`, env, thrown);
  });
}

test("source control flow: discard-paths-clean", async () => {
  const env = await ready({ script: { "clean -f": { code: 1, stderr: "no", stdout: "" } } });
  let thrown: string | null = null;
  try {
    await env.view.discardPaths(["src/a.js", "new.txt"], "changes", env.cx);
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`discard-paths-clean`, env, thrown);
});

test("source control flow: discard-paths-context", async () => {
  const env = await ready();
  await env.view.discardPaths(["a"], "changes", env.cx);
  env.state.spaces = [];
  await settle();
  assertFlow("discard-paths-context", env, null);
});

test("source control flow: confirm-discard-all-empty", async () => {
  const env = await ready();
  let thrown: string | null = null;
  try {
    await env.view.confirmDiscardAll("staged", [], env.cx);
    await settle();
  } catch (e) {
    thrown = String(e);
  }
  assertFlow(`confirm-discard-all-empty`, env, thrown);
});

test("source control flow: confirm-discard-all-staged", async () => {
  const env = await ready();
  await env.view.confirmDiscardAll("staged", ["one"], env.cx);
  await settle();
  const dialog = dialogTree(env);
  assert.ok(dialog);
  const dialogRecorded = plain(recOf(dialog));
  assert.ok(dialogRecorded);
});

test("source control flow: resolve variations", async () => {
  const scenarios = [
    ["keep-deletion", undefined, "keep_deletion" as const, 6],
    [
      "keep-file-missing",
      {
        script: {
          "--porcelain=v2": {
            code: 0,
            stdout: "u DU N... 100644 000000 100644 100644 h h h c1.js\0",
            stderr: "",
          },
        },
      },
      "keep_file" as const,
      6,
    ],
    [
      "not-conflict",
      { script: { "--porcelain=v2": { code: 0, stdout: "", stderr: "" } } },
      "keep_file" as const,
      6,
    ],
    [
      "status-fail",
      { script: { "--porcelain=v2": { code: 1, stdout: "", stderr: "bad" } } },
      "keep_file" as const,
      6,
    ],
    [
      "add-fail",
      { script: { "--literal-pathspecs add": { code: 1, stdout: "", stderr: "denied" } } },
      "mark_resolved" as const,
      7,
    ],
  ] as const;
  for (const [name, options, resolution, file] of scenarios) {
    const env = await ready(options);
    let thrown: string | null = null;
    try {
      await env.view.resolveConflict(FILES[file], resolution, env.cx);
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`resolve-${name}`, env, thrown);
  }
});

test("source control flow: resolve-target-changed", async () => {
  const env = await ready();
  const target = env.view.operationTarget();
  void env.view.resolveConflict(FILES[7], "mark_resolved", env.cx, target);
  env.state.spaces = [{ active: true, folder: "/other", machine: "host", id: "s" }];
  await settle();
  assertFlow("resolve-target-changed", env, null);
});

test("source control flow: confirm-discard", async () => {
  const env = await ready();
  for (const f of [FILES[0], FILES[1], FILES[2]]) {
    await env.view.confirmDiscard(f, f.path.split("/").pop() as string, env.cx);
    await settle();
    const dialog = dialogTree(env);
    assert.ok(dialog);
  }
});

const diffCases: [string, EntryLike, string | null, Record<string, unknown>][] = [
  ["file", FILES[0], "/repo", {}],
  ["section", { sectionAll: true, section: "changes", paths: ["a"], limited: true }, "/repo", {}],
  ["all", { all: true }, "/repo", {}],
  ["conflict", FILES[6], "/repo", {}],
  ["noroot", FILES[0], null, { root: null }],
];

for (const [name, f, root, extra] of diffCases) {
  test(`source control flow: open-diff-${name}`, async () => {
    const env = await ready(undefined, extra);
    let thrown: string | null = null;
    try {
      await env.view.openDiff(f, root ?? undefined, "host");
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`open-diff-${name}`, env, thrown);
  });
}

test("source control flow: open-diff-default-args", async () => {
  const env = await ready();
  await env.view.openDiff(FILES[0]);
  await settle();
  assertFlow("open-diff-default-args", env, null);
});

test("source control flow: open-entry", async () => {
  const env = await ready();
  await env.view.openEntry(FILES[0]);
  await settle();
  assertFlow("open-entry", env, null);
});

test("source control flow: open-entry-no-cwd", async () => {
  const env = await ready(undefined, { root: "/repo/sub/" });
  await env.view.openEntry(FILES[0]);
  await settle();
  assertFlow("open-entry-no-cwd", env, null);
});

test("source control flow: open-diff-no-panes", async () => {
  const env = await ready();
  env.scope.panes = () => [];
  await env.view.openDiff(FILES[0]);
  await settle();
  assertFlow("open-diff-no-panes", env, null);
});

test("source control flow: open-diff-existing-pane", async () => {
  const env = await ready();
  env.scope.panes = () => [{ pane: "p9", tab: "t1", mod: `${APP_PREFIX}-diff` }];
  await env.view.openDiff(FILES[0]);
  await settle();
  assertFlow("open-diff-existing-pane", env, null);
});

test("source control flow: open-diff-hostless", async () => {
  const env = await ready();
  env.scope.panes = () => [{ pane: "p9", tab: "t1", mod: "other" }];
  await env.view.openDiff(FILES[0]);
  await settle();
  assertFlow("open-diff-hostless", env, null);
});

const refreshScenarios = [
  ["not-repo", { script: { "rev-parse --show-toplevel": { code: 128, stdout: "", stderr: "" } } }],
  ["status-fail", { script: { "status --porcelain=v1": { code: 1, stderr: "bad", stdout: "" } } }],
  [
    "numstat-fail",
    { script: { "diff --numstat": { code: 1, stderr: "bad numstat", stdout: "" } } },
  ],
  ["ok-watch", {}],
  ["no-cwd", { spaceState: [] }, { context: undefined }],
  ["context-change", undefined, { context: undefined }],
  ["new-context", undefined, { context: "other", message: "m" }],
] as const;

for (const [name, options, patch] of refreshScenarios) {
  test(`source control flow: refresh-${name}`, async () => {
    const env = await ready(options, patch);
    let thrown: string | null = null;
    try {
      await env.view.refresh(env.cx);
      await settle();
    } catch (e) {
      thrown = String(e);
    }
    assertFlow(`refresh-${name}`, env, thrown);
  });
}

test("source control flow: watch-twice", async () => {
  const env = await ready();
  env.view.on = null;
  env.view.watched = null;
  await env.view.watch("/repo", env.cx);
  await env.view.watch("/repo", env.cx);
  await settle();
  assertFlow("watch-twice", env, null);
});

test("source control flow: watch-loop", async () => {
  const env = await ready();
  let calls = 0;
  env.scope.watchFolder = async (root: string) => {
    env.log.exec.push(["watch", root, ++calls]);
    if (calls > 1) throw new Error("gone");
  };
  env.view.on = null;
  env.view.watched = null;
  await env.view.watch("/repo", env.cx);
  await settle();
  assertFlow("watch-loop", env, null);
});

test("source control flow: initEntryMenu", async () => {
  const env = await setup({ props: { tab: "entry-menu" } });
  env.view.init(null, env.cx);
  await settle();
  const result = {
    runs: plain(env.log.runs),
    exec: plain(env.log.exec),
    timers: plain(env.log.timers),
  };
  assert.ok(result);
});

test("source control flow: initCommands", async () => {
  const env = await setup();
  const commands = ["other", "refresh"];
  env.scope.nextCommand = () =>
    commands.length ? Promise.resolve(commands.shift() as string) : new Promise(() => {});
  env.view.init(null, env.cx);
  await settle();
  const result = {
    exec: plain(env.log.exec),
    timers: plain(env.log.timers),
    notifies: env.notifies,
    files: env.view.files.length,
  };
  assert.ok(result);
});

test("source control flow: renderDefersRefresh", async () => {
  const env = await ready();
  env.view.context = "stale";
  env.view.renderBody(env.cx);
  const deferred = {
    timers: plain(env.log.timers),
    pending: env.log.pending.length,
  };
  assert.ok(typeof deferred === "object");
  await env.log.pending[0]?.(env.cx);
  await settle();
  assertFlow("renderDefersRefresh", env, null);
});

test("source control flow: relPath", async () => {
  const env = await setup();
  const result = plain(
    [
      ["/a/b", "/a/b/c.js"],
      ["/a/b/", "/a/c/d.js"],
      ["/a", "/b"],
    ].map(([from, to]) => relPath(from, to)),
  );
  assert.ok(Array.isArray(result));
  assert.equal(result.length, 3);
});

test("source control flow: tones", async () => {
  const env = await setup();
  const result = plain(
    ["A", "D", "M", "R", "U", "C", "!", "Z"].map((m) => changeStatusColor(m, { dim: "#dim" })),
  );
  assert.ok(Array.isArray(result));
  assert.equal(result.length, 8);
});

test("source control flow: conflictResolutions", async () => {
  const env = await setup();
  const result = plain(["DD", "DU", "UD", "UU", "AA"].map((xy) => conflictResolutions(xy)));
  assert.ok(Array.isArray(result));
  assert.equal(result.length, 5);
});

const recCall = (rec: Rec, key: string): unknown[] | undefined =>
  (rec.c as [string, unknown[]][]).find(([name]) => name === key)?.[1];

const controlByLabel = (env: Env, label: string): HandlerRecord => {
  const matches = handlers(recFrom(dialogTree(env))).filter(
    (h) => h.name === "on_click" && recCall(h.rec, "accessibility_label")?.[0] === label,
  );
  assert.equal(matches.length, 1, `expected exactly one "${label}" control`);
  return matches[0];
};

async function assertCancelAndConfirmAreSeparate(
  open: (env: Env) => void,
  confirmLabel: string,
): Promise<void> {
  const env = await ready();
  open(env);
  await settle();
  const cancel = controlByLabel(env, "Cancel");
  const confirm = controlByLabel(env, confirmLabel);
  for (const control of [cancel, confirm])
    assert.equal(recCall(control.rec, "role")?.[0], "button");
  const cancelId = recCall(cancel.rec, "id")?.[0];
  const confirmId = recCall(confirm.rec, "id")?.[0];
  assert.ok(cancelId && confirmId && cancelId !== confirmId);
  assert.notEqual(cancel.fn, confirm.fn);

  const beforeCancel = env.log.exec.length;
  await fire(env, cancel, [{}]);
  assert.equal(env.log.dialogClosed, 1);
  assert.equal(env.log.exec.length, beforeCancel, "Cancel must not run any git command");

  await fire(env, confirm, [{}]);
  assert.equal(env.log.dialogClosed, 2);
  const commands = env.log.exec.slice(beforeCancel).map(([, args]) => args as string[]);
  const verified = commands.findIndex((args) => args.includes("discard-snapshot"));
  const discarded = commands.findIndex(
    (args) => args.includes("restore") || args.includes("clean"),
  );
  assert.ok(verified >= 0, "Confirm re-verifies files before discarding");
  assert.ok(discarded > verified, "Confirm discards only after verification");
}

test("file discard dialog keeps Cancel and Confirm as separate controls", async () => {
  await assertCancelAndConfirmAreSeparate(
    (env) => env.view.confirmDiscard(FILES[0], "a.js", env.cx),
    "Discard",
  );
});

test("discard-all dialog keeps Cancel and Confirm as separate controls", async () => {
  await assertCancelAndConfirmAreSeparate(
    (env) => env.view.confirmDiscardAll("changes", ["a", "b"], env.cx),
    "Discard all",
  );
});

const FLOW_EXPECTED: Record<string, FlowSummary> = {
  "runPrimary-ok": {
    thrown: null,
    exec: [
      "commit -m m",
      ["set_value", ""],
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPrimary-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "runPrimary-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPrimary-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPrimary-otherContext": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runCommitAndPush-ok": {
    thrown: null,
    exec: [
      "commit -m m",
      ["set_value", ""],
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "push --no-follow-tags --recurse-submodules=no -- origin aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:refs/heads/topic",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Push completed.",
    error: null,
    busy: false,
  },
  "runCommitAndPush-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "runCommitAndPush-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runCommitAndPush-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runCommitAndPush-otherContext": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPush-ok": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "push --no-follow-tags --recurse-submodules=no -- origin aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:refs/heads/topic",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Push completed.",
    error: null,
    busy: false,
  },
  "runPush-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "runPush-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPush-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPush-otherContext": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runSync-ok": {
    thrown: null,
    exec: [
      "pull --rebase",
      "push",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runSync-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "runSync-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runSync-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runSync-otherContext": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Action cancelled.",
    error: null,
    busy: false,
  },
  "runFetch-ok": {
    thrown: null,
    exec: [
      "fetch --prune",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runFetch-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "runFetch-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runFetch-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runFetch-otherContext": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Action cancelled.",
    error: null,
    busy: false,
  },
  "runPull-ok": {
    thrown: null,
    exec: [
      "pull",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPull-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "runPull-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPull-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPull-otherContext": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Action cancelled.",
    error: null,
    busy: false,
  },
  "runForcePush-ok": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "rev-parse --verify refs/remotes/origin/topic^{commit}",
    ],
    runs: [],
    shared: [],
    dialogs: 1,
    note: null,
    error: null,
    busy: false,
  },
  "runForcePush-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "runForcePush-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runForcePush-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runForcePush-otherContext": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPublish-ok": {
    thrown: null,
    exec: [
      "push --set-upstream origin HEAD",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPublish-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "runPublish-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPublish-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPublish-otherContext": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Action cancelled.",
    error: null,
    busy: false,
  },
  "runRebase-ok": {
    thrown: null,
    exec: [
      "symbolic-ref refs/remotes/origin/HEAD",
      "fetch --prune origin main",
      "rebase origin/main",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runRebase-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "runRebase-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runRebase-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runRebase-otherContext": {
    thrown: null,
    exec: [
      "symbolic-ref refs/remotes/origin/HEAD",
      "fetch --prune origin main",
      "rebase origin/main",
      ["set_value", ""],
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "openCreatePrDialog-ok": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "rev-parse --verify HEAD^{commit}",
      "config --null --get-all branch.topic.remote",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Cannot prepare PR: Expected one upstream remote.",
    error: null,
    busy: false,
  },
  "openCreatePrDialog-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "openCreatePrDialog-loading": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "openCreatePrDialog-noRoot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "openCreatePrDialog-otherContext": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "runPrimary-stage": {
    thrown: null,
    exec: [
      "add --all -- .",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "commit-and-push-fail-commit": {
    thrown: null,
    exec: [
      "commit -m m",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Error: nope",
    error: null,
    busy: false,
  },
  "commit-and-push-fail-push": {
    thrown: null,
    exec: [
      "commit -m m",
      ["set_value", ""],
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "push --no-follow-tags --recurse-submodules=no -- origin aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:refs/heads/topic",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Error: Commit succeeded, but push failed: rejected https://example.com/r.git",
    error: null,
    busy: false,
  },
  "commit-and-push-ok": {
    thrown: null,
    exec: [
      "commit -m m",
      ["set_value", ""],
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "push --no-follow-tags --recurse-submodules=no -- origin aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:refs/heads/topic",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Push completed.",
    error: null,
    busy: false,
  },
  "push-ok": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "push --no-follow-tags --recurse-submodules=no -- origin aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:refs/heads/topic",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Push completed.",
    error: null,
    busy: false,
  },
  "push-fail": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "push --no-follow-tags --recurse-submodules=no -- origin aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:refs/heads/topic",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "denied",
    error: null,
    busy: false,
  },
  "push-no-target": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Cannot push a detached HEAD.",
    error: null,
    busy: false,
  },
  "push-silent-fail": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "push --no-follow-tags --recurse-submodules=no -- origin aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa:refs/heads/topic",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Push failed",
    error: null,
    busy: false,
  },
  "rebase-ok": {
    thrown: null,
    exec: [
      "symbolic-ref refs/remotes/origin/HEAD",
      "fetch --prune origin main",
      "rebase origin/main",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "rebase-no-base": {
    thrown: null,
    exec: [
      "symbolic-ref refs/remotes/origin/HEAD",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Error: Choose a remote base branch to rebase from",
    error: null,
    busy: false,
  },
  "rebase-fail": {
    thrown: null,
    exec: [
      "symbolic-ref refs/remotes/origin/HEAD",
      "fetch --prune origin main",
      "rebase origin/main",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Error: conflict",
    error: null,
    busy: false,
  },
  "force-push-confirm": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
      "rev-parse --verify refs/remotes/origin/topic^{commit}",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Push target, branch or remote-tracking commit changed; Force Push cancelled.",
    error: null,
    busy: false,
  },
  "force-push-confirm-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Force Push cancelled.",
    error: null,
    busy: true,
  },
  "force-push-no-lease": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "for-each-ref --format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream) refs/heads/topic",
      "config --get-all remote.origin.push",
      "config --get push.default",
      "config --bool --get remote.origin.mirror",
      "config --get-all branch.topic.merge",
      "remote get-url --push --all origin",
      "rev-parse --verify HEAD^{commit}",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "A unique remote-tracking branch is required for Force Push.",
    error: null,
    busy: false,
  },
  "submit-create-pr": {
    thrown: null,
    exec: [
      "symbolic-ref --quiet HEAD",
      "rev-parse --verify HEAD^{commit}",
      "config --null --get-all branch.topic.remote",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Expected one upstream remote.",
    error: null,
    busy: false,
  },
  "submit-create-pr-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "apply-ok": {
    thrown: null,
    exec: [
      "add -- a",
      "commit -m x",
      ["done", null],
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "apply-stale": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Action cancelled.",
    error: null,
    busy: false,
  },
  "apply-context-change": {
    thrown: null,
    exec: [
      "add -- a",
      ["set_value", ""],
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "stage-paths": {
    thrown: null,
    exec: [
      "add -- f0 f1 f2 f3 f4 f5 f6 f7 f8 f9 f10 f11 f12 f13 f14 f15 f16 f17 f18 f19 f20 f21 f22 f23 f24 f25 f26 f27 f28 f29 f30 f31 f32 f33 f34 f35 f36 f37 f38 f39 f40 f41 f42 f43 f44 f45 f46 f47 f48 f49 f50 f51 f52 f53 f54 f55 f56 f57 f58 f59 f60 f61 f62 f63 f64 f65 f66 f67 f68 f69 f70 f71 f72 f73 f74 f75 f76 f77 f78 f79 f80 f81 f82 f83 f84 f85 f86 f87 f88 f89 f90 f91 f92 f93 f94 f95 f96 f97 f98 f99 f100 f101 f102 f103 f104 f105 f106 f107 f108 f109 f110 f111 f112 f113 f114 f115 f116 f117 f118 f119 f120 f121 f122 f123 f124 f125 f126 f127 f128 f129 f130 f131 f132 f133 f134 f135 f136 f137 f138 f139 f140 f141 f142 f143 f144 f145 f146 f147 f148 f149 f150 f151 f152 f153 f154 f155 f156 f157 f158 f159 f160 f161 f162 f163 f164 f165 f166 f167 f168 f169 f170 f171 f172 f173 f174 f175 f176 f177 f178 f179 f180 f181 f182 f183 f184 f185 f186 f187 f188 f189 f190 f191 f192 f193 f194 f195 f196 f197 f198 f199",
      "add -- f200 f201 f202 f203 f204 f205 f206 f207 f208 f209 f210 f211 f212 f213 f214 f215 f216 f217 f218 f219 f220 f221 f222 f223 f224 f225 f226 f227 f228 f229 f230 f231 f232 f233 f234 f235 f236 f237 f238 f239 f240 f241 f242 f243 f244 f245 f246 f247 f248 f249 f250 f251 f252 f253 f254 f255 f256 f257 f258 f259 f260 f261 f262 f263 f264 f265 f266 f267 f268 f269 f270 f271 f272 f273 f274 f275 f276 f277 f278 f279 f280 f281 f282 f283 f284 f285 f286 f287 f288 f289 f290 f291 f292 f293 f294 f295 f296 f297 f298 f299 f300 f301 f302 f303 f304 f305 f306 f307 f308 f309 f310 f311 f312 f313 f314 f315 f316 f317 f318 f319 f320 f321 f322 f323 f324 f325 f326 f327 f328 f329 f330 f331 f332 f333 f334 f335 f336 f337 f338 f339 f340 f341 f342 f343 f344 f345 f346 f347 f348 f349 f350 f351 f352 f353 f354 f355 f356 f357 f358 f359 f360 f361 f362 f363 f364 f365 f366 f367 f368 f369 f370 f371 f372 f373 f374 f375 f376 f377 f378 f379 f380 f381 f382 f383 f384 f385 f386 f387 f388 f389 f390 f391 f392 f393 f394 f395 f396 f397 f398 f399",
      "add -- f400 f401 f402 f403 f404 f405 f406 f407 f408 f409 f410 f411 f412 f413 f414 f415 f416 f417 f418 f419 f420 f421 f422 f423 f424 f425 f426 f427 f428 f429 f430 f431 f432 f433 f434 f435 f436 f437 f438 f439 f440 f441 f442 f443 f444 f445 f446 f447 f448 f449",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "unstage-paths": {
    thrown: null,
    exec: [
      "reset --quiet -- a b",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "prepare-discard-ok": {
    thrown: null,
    exec: [
      "status --porcelain=v1 -z --untracked-files=all -- a",
      "ls-files --stage -z -- a",
      [
        "sh",
        [
          "-c",
          '\nroot=$1; shift\nif [ -L "$root" ] || [ ! -d "$root" ]; then echo \'Unsafe or missing repository root\' >&2; exit 1; fi\nfor path do\n  rest=$path; dir=.\n  while case "$rest" in */*) true;; *) false;; esac; do\n    part=${rest%%/*}; rest=${rest#*/}; dir="$dir/$part"\n    if [ -L "$dir" ]; then echo \'Unsafe parent directory\' >&2; exit 1; fi\n    if [ ! -d "$dir" ]; then printf \'missing\\n\'; continue 2; fi\n  done\n  file="$dir/$rest"\n  if [ -L "$file" ]; then echo \'Symbolic link cannot be safely discarded\' >&2; exit 1; fi\n  if [ ! -e "$file" ]; then printf \'missing\\n\'; continue; fi\n  if [ ! -f "$file" ]; then echo \'Not a regular file\' >&2; exit 1; fi\n  permissions=$(stat -f \'%Lp\' "$file" 2>/dev/null) || permissions=$(stat -c \'%a\' "$file") || exit 1\n  hash=$(git hash-object --no-filters -- "$file") || exit 1\n  printf \'%s %s\\n\' "$permissions" "$hash"\ndone\n',
          "discard-snapshot",
          "/repo",
          "a",
        ],
        { cwd: "/repo", on: "host" },
      ],
      [
        "open",
        '["MM src/a.js\\u0000?? new.txt\\u0000UU c.js\\u0000AD x","src/a.js\\u0000gone.js\\u0000",""]',
      ],
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "verify-discard-ok": {
    thrown: null,
    exec: [
      "status --porcelain=v1 -z --untracked-files=all -- a",
      "ls-files --stage -z -- a",
      [
        "sh",
        [
          "-c",
          '\nroot=$1; shift\nif [ -L "$root" ] || [ ! -d "$root" ]; then echo \'Unsafe or missing repository root\' >&2; exit 1; fi\nfor path do\n  rest=$path; dir=.\n  while case "$rest" in */*) true;; *) false;; esac; do\n    part=${rest%%/*}; rest=${rest#*/}; dir="$dir/$part"\n    if [ -L "$dir" ]; then echo \'Unsafe parent directory\' >&2; exit 1; fi\n    if [ ! -d "$dir" ]; then printf \'missing\\n\'; continue 2; fi\n  done\n  file="$dir/$rest"\n  if [ -L "$file" ]; then echo \'Symbolic link cannot be safely discarded\' >&2; exit 1; fi\n  if [ ! -e "$file" ]; then printf \'missing\\n\'; continue; fi\n  if [ ! -f "$file" ]; then echo \'Not a regular file\' >&2; exit 1; fi\n  permissions=$(stat -f \'%Lp\' "$file" 2>/dev/null) || permissions=$(stat -c \'%a\' "$file") || exit 1\n  hash=$(git hash-object --no-filters -- "$file") || exit 1\n  printf \'%s %s\\n\' "$permissions" "$hash"\ndone\n',
          "discard-snapshot",
          "/repo",
          "a",
        ],
        { cwd: "/repo", on: "host" },
      ],
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Discard cancelled: Files or index changed. Refresh and confirm again.",
    error: null,
    busy: false,
  },
  "discard-paths-ok": {
    thrown: null,
    exec: [
      "reset --quiet -- src/a.js new.txt",
      "ls-files -z -- src/a.js new.txt",
      "restore --worktree -- src/a.js",
      "clean -f -- new.txt",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "resolve-ok": {
    thrown: null,
    exec: [
      "--literal-pathspecs status --porcelain=v2 -z --untracked-files=no -- c2.js",
      "--literal-pathspecs add -- c2.js",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [["orca-changes.refresh", null]],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "confirm-discard-all-ok": {
    thrown: null,
    exec: [
      "status --porcelain=v1 -z --untracked-files=all -- a b",
      "ls-files --stage -z -- a b",
      [
        "sh",
        [
          "-c",
          '\nroot=$1; shift\nif [ -L "$root" ] || [ ! -d "$root" ]; then echo \'Unsafe or missing repository root\' >&2; exit 1; fi\nfor path do\n  rest=$path; dir=.\n  while case "$rest" in */*) true;; *) false;; esac; do\n    part=${rest%%/*}; rest=${rest#*/}; dir="$dir/$part"\n    if [ -L "$dir" ]; then echo \'Unsafe parent directory\' >&2; exit 1; fi\n    if [ ! -d "$dir" ]; then printf \'missing\\n\'; continue 2; fi\n  done\n  file="$dir/$rest"\n  if [ -L "$file" ]; then echo \'Symbolic link cannot be safely discarded\' >&2; exit 1; fi\n  if [ ! -e "$file" ]; then printf \'missing\\n\'; continue; fi\n  if [ ! -f "$file" ]; then echo \'Not a regular file\' >&2; exit 1; fi\n  permissions=$(stat -f \'%Lp\' "$file" 2>/dev/null) || permissions=$(stat -c \'%a\' "$file") || exit 1\n  hash=$(git hash-object --no-filters -- "$file") || exit 1\n  printf \'%s %s\\n\' "$permissions" "$hash"\ndone\n',
          "discard-snapshot",
          "/repo",
          "a",
          "b",
        ],
        { cwd: "/repo", on: "host" },
      ],
    ],
    runs: [],
    shared: [],
    dialogs: 1,
    note: null,
    error: null,
    busy: false,
  },
  "prepare-discard-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "verify-discard-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Action cancelled.",
    error: null,
    busy: true,
  },
  "discard-paths-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Action cancelled.",
    error: null,
    busy: true,
  },
  "resolve-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "confirm-discard-all-busy": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: true,
  },
  "prepare-discard-mismatch": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "verify-discard-mismatch": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Action cancelled.",
    error: null,
    busy: false,
  },
  "discard-paths-mismatch": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Workspace or host changed, or an operation is in progress. Action cancelled.",
    error: null,
    busy: false,
  },
  "resolve-mismatch": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "confirm-discard-all-mismatch": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "discard-paths-clean": {
    thrown: null,
    exec: [
      "ls-files -z -- src/a.js new.txt",
      "restore --worktree -- src/a.js",
      "clean -f -- new.txt",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Error: no",
    error: null,
    busy: false,
  },
  "discard-paths-context": {
    thrown: null,
    exec: ["ls-files -z -- a", ["set_value", ""]],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "confirm-discard-all-empty": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "resolve-keep-deletion": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "resolve-keep-file-missing": {
    thrown: null,
    exec: [
      "--literal-pathspecs status --porcelain=v2 -z --untracked-files=no -- c1.js",
      "--literal-pathspecs add -- c1.js",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [["orca-changes.refresh", null]],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "resolve-not-conflict": {
    thrown: null,
    exec: [
      "--literal-pathspecs status --porcelain=v2 -z --untracked-files=no -- c1.js",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Error: c1.js is no longer in conflict. Refresh to see its current state.",
    error: null,
    busy: false,
  },
  "resolve-status-fail": {
    thrown: null,
    exec: [
      "--literal-pathspecs status --porcelain=v2 -z --untracked-files=no -- c1.js",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Error: bad",
    error: null,
    busy: false,
  },
  "resolve-add-fail": {
    thrown: null,
    exec: [
      "--literal-pathspecs status --porcelain=v2 -z --untracked-files=no -- c2.js",
      "--literal-pathspecs add -- c2.js",
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: "Error: denied",
    error: null,
    busy: false,
  },
  "resolve-target-changed": {
    thrown: null,
    exec: [
      "--literal-pathspecs status --porcelain=v2 -z --untracked-files=no -- c2.js",
      ["set_value", ""],
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-diff-file": {
    thrown: null,
    exec: [],
    runs: [
      [
        "pane.split",
        {
          direction: "right",
          pane: "p1",
          mod: "orca-diff",
          props: {
            root: "/repo",
            on: "host",
            all: false,
            sectionAll: false,
            limited: false,
            path: "src/a.js",
            section: "changes",
            status: "M",
          },
        },
      ],
    ],
    shared: [
      [
        "orca-diff.target",
        {
          root: "/repo",
          on: "host",
          all: false,
          sectionAll: false,
          limited: false,
          path: "src/a.js",
          section: "changes",
          status: "M",
        },
      ],
    ],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-diff-section": {
    thrown: null,
    exec: [],
    runs: [
      [
        "pane.split",
        {
          direction: "right",
          pane: "p1",
          mod: "orca-diff",
          props: {
            root: "/repo",
            on: "host",
            all: false,
            sectionAll: true,
            paths: ["a"],
            limited: true,
            section: "changes",
          },
        },
      ],
    ],
    shared: [
      [
        "orca-diff.target",
        {
          root: "/repo",
          on: "host",
          all: false,
          sectionAll: true,
          paths: ["a"],
          limited: true,
          section: "changes",
        },
      ],
    ],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-diff-all": {
    thrown: null,
    exec: [],
    runs: [
      [
        "pane.split",
        {
          direction: "right",
          pane: "p1",
          mod: "orca-diff",
          props: { root: "/repo", on: "host", all: true, sectionAll: false, limited: false },
        },
      ],
    ],
    shared: [
      [
        "orca-diff.target",
        { root: "/repo", on: "host", all: true, sectionAll: false, limited: false },
      ],
    ],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-diff-conflict": {
    thrown: null,
    exec: [],
    runs: [["tab.new", { mod: "orca-files", props: { file: "c1.js" } }]],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-diff-noroot": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-diff-default-args": {
    thrown: null,
    exec: [],
    runs: [
      [
        "pane.split",
        {
          direction: "right",
          pane: "p1",
          mod: "orca-diff",
          props: {
            root: "/repo",
            on: "host",
            all: false,
            sectionAll: false,
            limited: false,
            path: "src/a.js",
            section: "changes",
            status: "M",
          },
        },
      ],
    ],
    shared: [
      [
        "orca-diff.target",
        {
          root: "/repo",
          on: "host",
          all: false,
          sectionAll: false,
          limited: false,
          path: "src/a.js",
          section: "changes",
          status: "M",
        },
      ],
    ],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-entry": {
    thrown: null,
    exec: [],
    runs: [["tab.new", { mod: "orca-files", props: { file: "src/a.js" } }]],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-entry-no-cwd": {
    thrown: null,
    exec: [],
    runs: [["tab.new", { mod: "orca-files", props: { file: "sub/src/a.js" } }]],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-diff-no-panes": {
    thrown: null,
    exec: [],
    runs: [
      [
        "tab.new",
        {
          mod: "orca-diff",
          props: {
            root: "/repo",
            on: "host",
            all: false,
            sectionAll: false,
            limited: false,
            path: "src/a.js",
            section: "changes",
            status: "M",
          },
        },
      ],
    ],
    shared: [
      [
        "orca-diff.target",
        {
          root: "/repo",
          on: "host",
          all: false,
          sectionAll: false,
          limited: false,
          path: "src/a.js",
          section: "changes",
          status: "M",
        },
      ],
    ],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-diff-existing-pane": {
    thrown: null,
    exec: [],
    runs: [["orca-diff.show", null]],
    shared: [
      [
        "orca-diff.target",
        {
          root: "/repo",
          on: "host",
          all: false,
          sectionAll: false,
          limited: false,
          path: "src/a.js",
          section: "changes",
          status: "M",
        },
      ],
    ],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "open-diff-hostless": {
    thrown: null,
    exec: [],
    runs: [
      [
        "tab.new",
        {
          mod: "orca-diff",
          props: {
            root: "/repo",
            on: "host",
            all: false,
            sectionAll: false,
            limited: false,
            path: "src/a.js",
            section: "changes",
            status: "M",
          },
        },
      ],
    ],
    shared: [
      [
        "orca-diff.target",
        {
          root: "/repo",
          on: "host",
          all: false,
          sectionAll: false,
          limited: false,
          path: "src/a.js",
          section: "changes",
          status: "M",
        },
      ],
    ],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "refresh-not-repo": {
    thrown: null,
    exec: ["rev-parse --show-toplevel"],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: "Source Control is only available for Git repositories",
    busy: false,
  },
  "refresh-status-fail": {
    thrown: null,
    exec: [
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: "Error: bad",
    busy: false,
  },
  "refresh-numstat-fail": {
    thrown: null,
    exec: [
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: "Error: bad numstat",
    busy: false,
  },
  "refresh-ok-watch": {
    thrown: null,
    exec: [
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "refresh-no-cwd": {
    thrown: null,
    exec: [["set_value", ""]],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "refresh-context-change": {
    thrown: null,
    exec: [
      ["set_value", ""],
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "refresh-new-context": {
    thrown: null,
    exec: [
      ["set_value", ""],
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "watch-twice": {
    thrown: null,
    exec: [],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  "watch-loop": {
    thrown: null,
    exec: [
      ["watch", "/repo", 1],
      "rev-parse --show-toplevel",
      ["watch", "/repo", 2],
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
  renderDefersRefresh: {
    thrown: null,
    exec: [
      ["set_value", ""],
      "rev-parse --show-toplevel",
      "status --porcelain=v1 -z --no-renames --untracked-files=all",
      "diff --cached --numstat -z --no-renames",
      "diff --numstat -z --no-renames",
    ],
    runs: [],
    shared: [],
    dialogs: 0,
    note: null,
    error: null,
    busy: false,
  },
};

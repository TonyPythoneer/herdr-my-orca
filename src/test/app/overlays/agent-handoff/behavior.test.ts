import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { AsyncContext, Context } from "@/test/stubs/gpui-kit";
import {
  asRecorder,
  cleanse,
  handlers,
  plain,
  type HandlerRecord,
  type Rec,
} from "@/test/support/recording";
import {
  buildAgentSessionForkPrompt,
  buildAgentSessionContinuationPrompt,
} from "@/app/apis/agents/transcript";
import { GIT_OPTIONS } from "@/app/apis/system/git/options";
import HandoffDialog from "@/app/overlays/agent-handoff/HandoffDialog.herdr";

type InventoryAgent = { key: string; name: string; run: string[]; installed: boolean };
type Options = {
  props?: Record<string, unknown>;
  panes?: unknown[];
  agents?: unknown[];
  hcResult?: unknown;
  git?: Record<string, unknown>;
  spaces?: unknown[];
  inventory?: InventoryAgent[] | "reject";
};
type Log = {
  exec: unknown[];
  runs: unknown[];
  closed: unknown[];
  copies: string[];
  timers: number[];
  hc: unknown[];
  inventory?: unknown;
};
type TestCx = {
  notify(): void;
  spawn(fn: (cx: TestCx) => unknown): void;
  focus_handle(): { focus(): void };
  timer: { after(ms: number, fn: () => void): void };
};
type Harness = {
  run(name: string, args?: unknown): void;
  props(): Record<string, unknown>;
  closeOverlay(id: string): void;
  panes(): unknown[];
  spaces(): unknown[];
  agents(): unknown[];
  knownAgents(options?: { on?: string | null }): Promise<unknown>;
  hc(args: string[]): Promise<unknown>;
  exec(command: string, args: string[], options?: { cwd?: string }): Promise<unknown>;
  copyText(text: string): Promise<void>;
};
type Env = {
  view: HandoffDialog;
  cx: TestCx;
  log: Log;
  state: { props: Record<string, unknown> };
  n0: number;
  notifies: number;
  jobs(): number;
};

const current = vi.hoisted(() => ({ harness: null as Harness | null }));

function harness(): Harness {
  const value = current.harness;
  if (!value) throw new Error("handoff harness is not ready");
  return value;
}

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { element } = await import("@/test/support/recording");
  return { View: class View {}, div: element("div"), svg: element("svg") };
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { element } = await import("@/test/support/recording");
  return {
    v_flex: element("v_flex"),
    h_flex: element("h_flex"),
    Button: { new: (id: string) => element("Button")().id(id) },
  };
});
vi.mock("@/test/stubs/herdr.ts", async () => {
  const { theme } = await import("@/test/support/recording");
  return {
    run: (name: string, args?: Record<string, unknown>) => harness().run(name, args),
    props: () => harness().props(),
    closeOverlay: (id: string) => harness().closeOverlay(id),
    theme: () => theme,
    panes: () => harness().panes(),
    agents: () => harness().agents(),
    knownAgents: (options?: { on?: string | null }) => harness().knownAgents(options),
    spaces: () => harness().spaces(),
    hc: (args: string[]) => harness().hc(args),
    exec: (command: string, args?: string[], options?: { cwd?: string }) =>
      harness().exec(command, args ?? [], options),
  };
});
vi.mock("@/app/apis/system/clipboard.ts", () => ({
  copyText: (text: string) => harness().copyText(text),
}));

const TRANSCRIPT = "\u001b[31mhello\u001b[0m\nworld ".repeat(3);
const DEFAULT_INVENTORY: InventoryAgent[] = [
  ["claude", "Claude Code", "claude"],
  ["opencode", "OpenCode", "opencode"],
  ["codex", "Codex", "codex"],
  ["pi", "Pi", "pi"],
  ["gemini", "Gemini", "gemini"],
  ["agy", "Antigravity", "agy"],
  ["cursor", "Cursor Agent", "cursor-agent"],
  ["aider", "Aider", "aider"],
].map(([key, name, cmd]) => ({ key, name, run: [cmd], installed: true }));

function setup(options: Options = {}): Env {
  const {
    props = {},
    panes,
    agents,
    hcResult,
    git = {},
    spaces = [{ active: true, id: "s" }],
    inventory = DEFAULT_INVENTORY,
  } = options;
  const log: Log = { exec: [], runs: [], closed: [], copies: [], timers: [], hc: [] };
  const state = {
    props: { overlay: "ov", action: "handoff", terminal: "term1", pane: "p1", ...props },
  };
  let notifies = 0;
  let pendingJobs = 0;
  const instance: Harness = {
    run(name, args) {
      log.runs.push([name, cleanse(args)]);
    },
    props: () => state.props,
    closeOverlay(id) {
      log.closed.push(id);
    },
    panes: () => panes ?? [{ pane: "p1", terminal: "term1", cwd: "/repo", title: "My Terminal" }],
    spaces: () => spaces,
    agents: () => agents ?? [{ address: "term1", app: "Codex" }],
    async knownAgents(opts) {
      log.inventory = opts;
      if (inventory === "reject") throw Error("offline");
      return inventory;
    },
    async hc(args) {
      log.hc.push(args);
      if (hcResult === "reject") throw new Error("hc gone");
      return hcResult ?? { code: 0, stdout: TRANSCRIPT };
    },
    async exec(command, args, opts) {
      log.exec.push([command, args, opts]);
      const subcommand = args[0] === GIT_OPTIONS[0] ? args[GIT_OPTIONS.length] : args[0];
      const answer = git[subcommand];
      if (typeof answer === "function") return (answer as () => unknown)();
      if (answer) return answer;
      return subcommand === "rev-parse"
        ? { code: 0, stdout: `${(opts as { cwd: string }).cwd}\n` }
        : { code: 0, stdout: "topic\n" };
    },
    async copyText(text) {
      log.copies.push(text);
    },
  };
  current.harness = instance;
  const cx: TestCx = {
    notify() {
      notifies++;
    },
    spawn(fn) {
      pendingJobs++;
      try {
        void Promise.resolve(fn(cx)).finally(() => {
          pendingJobs--;
        });
      } catch (error) {
        pendingJobs--;
        throw error;
      }
    },
    focus_handle: () => ({
      focus() {
        log.exec.push(["focus"]);
      },
    }),
    timer: {
      after(ms, fn) {
        log.timers.push(ms);
        fn();
      },
    },
  };
  return {
    view: new HandoffDialog(),
    cx,
    log,
    state,
    n0: 0,
    jobs: () => pendingJobs,
    get notifies() {
      return notifies;
    },
  };
}

const asAsync = (cx: TestCx): AsyncContext => cx as unknown as AsyncContext;
const asContext = (cx: TestCx): Context => cx as unknown as Context;
function recOf(value: unknown): Rec {
  const rec = asRecorder(value);
  if (!rec) throw new Error("render did not produce a recording");
  return rec;
}

async function opened(options?: Options, patch: Record<string, unknown> = {}): Promise<Env> {
  const env = setup(options);
  env.view.init(null, asAsync(env.cx));
  await settle(env);
  Object.assign(env.view, structuredClone(patch));
  env.log.exec.length = 0;
  env.log.runs.length = 0;
  env.log.closed.length = 0;
  env.log.copies.length = 0;
  env.log.timers.length = 0;
  env.n0 = env.notifies;
  return env;
}

const settle = async (env: Env): Promise<void> => {
  for (let i = 0; i < 30 && env.jobs() > 0; i++)
    await new Promise((resolve) => setImmediate(resolve));
};

const fields = [
  "action",
  "terminal",
  "paneId",
  "cwd",
  "paneTitle",
  "sourceAgent",
  "selectedAgentIndex",
  "loading",
  "capturedText",
  "copied",
  "busy",
  "statusMessage",
] as const;

function viewState(view: HandoffDialog): unknown {
  const values = view as unknown as Record<string, unknown>;
  return plain(Object.fromEntries(fields.map((key) => [key, values[key] ?? null])));
}

const KEYS = [{ key: "escape" }, { key: "enter" }, { key: "x" }];

async function explore(
  label: string,
  options: Options | undefined,
  patch: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  const out: Record<string, unknown> = {};
  const openedDialog = await opened(options, patch);
  const count = handlers(recOf(openedDialog.view.render(asContext(openedDialog.cx)))).length;
  for (let i = 0; i < count; i++) {
    const kinds =
      handlers(recOf(openedDialog.view.render(asContext(openedDialog.cx))))[i].name ===
      "on_key_down"
        ? KEYS
        : [{}];
    for (const [k, ev] of kinds.entries()) {
      const env = await opened(options, patch);
      const handler: HandlerRecord = handlers(recOf(env.view.render(asContext(env.cx))))[i];
      await handler.fn(ev, env.cx);
      await settle(env);
      out[`${label}#${i}:${handler.path}:${handler.name}:${k}`] = {
        view: viewState(env.view),
        exec: plain(env.log.exec),
        runs: plain(env.log.runs),
        closed: plain(env.log.closed),
        copies: env.log.copies,
        timers: env.log.timers,
        notifies: env.notifies - env.n0,
        after: plain(recOf(env.view.render(asContext(env.cx)))),
      };
    }
  }
  return out;
}

const states: Record<string, Options> = {
  handoff: {},
  fork: { props: { action: "fork" } },
  forkNoTerminal: {
    props: { action: "fork", terminal: "", pane: "" },
    panes: [],
    agents: [],
  },
  unknownAction: { props: { action: "weird" } },
  noPane: { panes: [] },
  byPane: {
    props: { terminal: "", pane: "p1" },
    agents: [{ pane: "p1", program: { name: "Claude" } }],
  },
  sameAgent: { agents: [{ address: "term1", app: "Claude Code" }] },
  claudeLower: { agents: [{ address: "term1", app: "claude" }] },
  hcFails: { hcResult: "reject" },
  hcNonZero: { hcResult: { code: 1, stdout: "x" } },
  hcEmpty: { hcResult: { code: 0, stdout: "" } },
  noAgent: { agents: [] },
  noProps: { props: { terminal: undefined, pane: undefined } },
};

test.each(Object.entries(states))("handoff dialog renders: %s", async (name, options) => {
  const env = await opened(options);
  const tree = plain(recOf(env.view.render(asContext(env.cx))));
  assert.ok(tree);
  const handlersResult = await explore(name, options, {});
  assert.ok(Object.keys(handlersResult).length > 0);
});

const patches: Record<string, Record<string, unknown>> = {
  loading: { loading: true },
  busy: { busy: true },
  copied: { copied: true, statusMessage: "Prompt copied to clipboard" },
  status: { statusMessage: "hello" },
  picked: { selectedAgentIndex: 3 },
  noCwd: { cwd: "", paneTitle: "" },
};

test.each(
  Object.entries(patches).flatMap(([name, patch]) =>
    ["handoff", "fork"].map((mode) => ({ name: `${mode}-${name}`, mode, patch })),
  ),
)("handoff dialog renders: %s", async ({ name, mode, patch }) => {
  const env = await opened(states[mode], patch);
  const tree = plain(recOf(env.view.render(asContext(env.cx))));
  assert.ok(tree);
  const handlersResult = await explore(name, states[mode], patch);
  assert.ok(Object.keys(handlersResult).length > 0);
});

const flow = async (
  name: string,
  fn: (env: Env) => unknown,
  options?: Options,
  patch?: Record<string, unknown>,
): Promise<void> => {
  const env = await opened(options, patch);
  let thrown: string | null = null;
  let returned: unknown;
  try {
    returned = await fn(env);
    await settle(env);
  } catch (error) {
    thrown = String(error);
  }
  const summary = plain({
    thrown,
    returned: returned ?? null,
    exec: env.log.exec,
    runs: env.log.runs,
    closed: env.log.closed,
    copies: env.log.copies,
  });
  assert.ok(name in FLOW_EXPECTED, name);
  assert.deepEqual(summary, FLOW_EXPECTED[name], name);
};

test("handoff dialog flow: copy-handoff", async () => {
  await flow("copy-handoff", (env) => env.view.copyCurrentPrompt(asContext(env.cx)));
});

test("handoff dialog flow: copy-fork", async () => {
  await flow("copy-fork", (env) => env.view.copyCurrentPrompt(asContext(env.cx)), {
    props: { action: "fork" },
  });
});

test("handoff dialog flow: copy-empty", async () => {
  await flow("copy-empty", (env) => env.view.copyCurrentPrompt(asContext(env.cx)), undefined, {
    sourceAgent: "x",
    capturedText: "",
  });
});

test("handoff dialog flow: handoff-run", async () => {
  await flow("handoff-run", (env) => env.view.executeHandoff(asContext(env.cx)));
});

test("handoff dialog flow: handoff-run-index", async () => {
  await flow("handoff-run-index", (env) => env.view.executeHandoff(asContext(env.cx)), undefined, {
    selectedAgentIndex: 7,
  });
});

test("handoff dialog flow: handoff-run-out-of-range", async () => {
  await flow(
    "handoff-run-out-of-range",
    (env) => env.view.executeHandoff(asContext(env.cx)),
    undefined,
    {
      selectedAgentIndex: 99,
    },
  );
});

test("handoff dialog flow: handoff-busy", async () => {
  await flow("handoff-busy", (env) => env.view.executeHandoff(asContext(env.cx)), undefined, {
    busy: true,
  });
});

test("handoff dialog flow: handoff-no-cwd", async () => {
  await flow("handoff-no-cwd", (env) => env.view.executeHandoff(asContext(env.cx)), {
    panes: [],
  });
});

test("handoff dialog flow: handoff-twice", async () => {
  await flow("handoff-twice", async (env) => {
    await env.view.executeHandoff(asContext(env.cx));
    await env.view.executeHandoff(asContext(env.cx));
  });
});

const forks: Record<string, Options> = {
  branch: {},
  emptyBranch: { git: { branch: { code: 0, stdout: "\n" } } },
  branchFails: { git: { branch: { code: 1, stdout: "" } } },
  branchThrows: {
    git: {
      branch: () => {
        throw new Error("x");
      },
    },
  },
  notRepo: { git: { "rev-parse": { code: 128, stdout: "" } } },
  revParseThrows: {
    git: {
      "rev-parse": () => {
        throw new Error("x");
      },
    },
  },
  noCwd: { panes: [] },
};

test.each(Object.entries(forks))("handoff dialog flow: fork-%s", async (name, options) => {
  await flow(`fork-${name}`, (env) => env.view.executeFork(asContext(env.cx)), {
    props: { action: "fork" },
    ...options,
  });
});

test("handoff dialog flow: fork-busy", async () => {
  await flow(
    "fork-busy",
    (env) => env.view.executeFork(asContext(env.cx)),
    { props: { action: "fork" } },
    { busy: true },
  );
});

test("handoff dialog flow: fork-twice", async () => {
  await flow(
    "fork-twice",
    async (env) => {
      await env.view.executeFork(asContext(env.cx));
      await env.view.executeFork(asContext(env.cx));
    },
    { props: { action: "fork" } },
  );
});

test("handoff dialog flow: fork-empty-prompt", async () => {
  await flow(
    "fork-empty-prompt",
    (env) => env.view.executeFork(asContext(env.cx)),
    { props: { action: "fork" } },
    { capturedText: "" },
  );
});

test("handoff dialog flow: init-spawn-timing", async () => {
  await flow(
    "init-spawn-timing",
    async (env) => {
      env.view.init(null, asAsync(env.cx));
      return viewState(env.view);
    },
    { hcResult: { code: 0, stdout: "later" } },
  );
});

test("handoff uses Herdr's installed catalog and configured argv, not hardcoded commands", async () => {
  const env = await opened({
    panes: [{ pane: "p1", tab: "t", terminal: "term1", cwd: "/repo" }],
    spaces: [{ id: "s", machine: "remote", tabs: [{ id: "t" }] }],
    inventory: [
      { key: "custom", name: "Custom Agent", run: ["custom", "--flag"], installed: true },
      { key: "claude", name: "Claude", run: ["claude"], installed: false },
    ],
  });
  assert.deepEqual(plain(env.log.inventory), { on: "remote" });
  const tree = JSON.stringify(recOf(env.view.render(asContext(env.cx))));
  assert.match(tree, /agent-handoff--target-agent-selection-item-custom/);
  assert.doesNotMatch(tree, /agent-handoff--target-agent-selection-item-claude/);
  await env.view.executeHandoff(asContext(env.cx));
  assert.deepEqual(plain(env.log.runs[0][1].argv), ["custom", "--flag"]);
  assert.equal(env.log.runs[0][1].space, "s");
  const empty = await opened({ inventory: [] });
  await empty.view.executeHandoff(asContext(empty.cx));
  assert.deepEqual(empty.log.runs, []);
  assert.match(empty.view.statusMessage, /No installed/);
  const failed = await opened({ inventory: "reject" });
  assert.match(failed.view.statusMessage, /discovery unavailable/);
  assert.match(
    JSON.stringify(recOf(failed.view.render(asContext(failed.cx)))),
    /agent-handoff--target-agent-selection-item-claude/,
  );
});

const FLOW_EXPECTED: Record<string, unknown> = {
  "copy-handoff": {
    thrown: null,
    returned: null,
    exec: [],
    runs: [],
    closed: ["ov"],
    copies: [
      "Continue work from the prior Orca session using the context below.\nThe prior provider session is read-only context; do not resume or modify it.\n\nOriginal agent: Codex\nOriginal working directory: /repo\n\nCaptured transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the context and tell me what the next step is.",
    ],
  },
  "copy-fork": {
    thrown: null,
    returned: null,
    exec: [],
    runs: [],
    closed: ["ov"],
    copies: [
      "This is a fork of an existing Orca agent session.\nUse the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.\nSource: My Terminal\nOriginal agent: Codex\nCaptured terminal transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the forked context, then wait for my next instruction.",
    ],
  },
  "copy-empty": { thrown: null, returned: null, exec: [], runs: [], closed: [], copies: [] },
  "handoff-run": {
    thrown: null,
    returned: null,
    exec: [],
    runs: [
      [
        "tab.new",
        {
          name: "Claude Code (Handoff)",
          folder: "/repo",
          argv: ["claude"],
          task: "Continue work from the prior Orca session using the context below.\nThe prior provider session is read-only context; do not resume or modify it.\n\nOriginal agent: Codex\nOriginal working directory: /repo\n\nCaptured transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the context and tell me what the next step is.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "handoff-run-index": {
    thrown: null,
    returned: null,
    exec: [],
    runs: [
      [
        "tab.new",
        {
          name: "Aider (Handoff)",
          folder: "/repo",
          argv: ["aider"],
          task: "Continue work from the prior Orca session using the context below.\nThe prior provider session is read-only context; do not resume or modify it.\n\nOriginal agent: Codex\nOriginal working directory: /repo\n\nCaptured transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the context and tell me what the next step is.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "handoff-run-out-of-range": {
    thrown: null,
    returned: null,
    exec: [],
    runs: [
      [
        "tab.new",
        {
          name: "Claude Code (Handoff)",
          folder: "/repo",
          argv: ["claude"],
          task: "Continue work from the prior Orca session using the context below.\nThe prior provider session is read-only context; do not resume or modify it.\n\nOriginal agent: Codex\nOriginal working directory: /repo\n\nCaptured transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the context and tell me what the next step is.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "handoff-busy": { thrown: null, returned: null, exec: [], runs: [], closed: [], copies: [] },
  "handoff-no-cwd": {
    thrown: null,
    returned: null,
    exec: [],
    runs: [
      [
        "tab.new",
        {
          name: "Claude Code (Handoff)",
          argv: ["claude"],
          task: "Continue work from the prior Orca session using the context below.\nThe prior provider session is read-only context; do not resume or modify it.\n\nOriginal agent: Codex\n\nCaptured transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the context and tell me what the next step is.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "handoff-twice": {
    thrown: null,
    returned: null,
    exec: [],
    runs: [
      [
        "tab.new",
        {
          name: "Claude Code (Handoff)",
          folder: "/repo",
          argv: ["claude"],
          task: "Continue work from the prior Orca session using the context below.\nThe prior provider session is read-only context; do not resume or modify it.\n\nOriginal agent: Codex\nOriginal working directory: /repo\n\nCaptured transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the context and tell me what the next step is.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "fork-branch": {
    thrown: null,
    returned: null,
    exec: [
      ["git", [...GIT_OPTIONS, "rev-parse", "--show-toplevel"], { cwd: "/repo" }],
      ["git", [...GIT_OPTIONS, "branch", "--show-current"], { cwd: "/repo" }],
    ],
    runs: [
      [
        "tab.new",
        {
          name: "Fork: topic-fork",
          folder: "/repo",
          task: "This is a fork of an existing Orca agent session.\nUse the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.\nSource: My Terminal\nOriginal agent: Codex\nCaptured terminal transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the forked context, then wait for my next instruction.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "fork-emptyBranch": {
    thrown: null,
    returned: null,
    exec: [
      ["git", [...GIT_OPTIONS, "rev-parse", "--show-toplevel"], { cwd: "/repo" }],
      ["git", [...GIT_OPTIONS, "branch", "--show-current"], { cwd: "/repo" }],
    ],
    runs: [
      [
        "tab.new",
        {
          name: "Fork: session-fork",
          folder: "/repo",
          task: "This is a fork of an existing Orca agent session.\nUse the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.\nSource: My Terminal\nOriginal agent: Codex\nCaptured terminal transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the forked context, then wait for my next instruction.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "fork-branchFails": {
    thrown: null,
    returned: null,
    exec: [
      ["git", [...GIT_OPTIONS, "rev-parse", "--show-toplevel"], { cwd: "/repo" }],
      ["git", [...GIT_OPTIONS, "branch", "--show-current"], { cwd: "/repo" }],
    ],
    runs: [
      [
        "tab.new",
        {
          name: "Fork: main-fork",
          folder: "/repo",
          task: "This is a fork of an existing Orca agent session.\nUse the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.\nSource: My Terminal\nOriginal agent: Codex\nCaptured terminal transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the forked context, then wait for my next instruction.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "fork-branchThrows": {
    thrown: null,
    returned: null,
    exec: [
      ["git", [...GIT_OPTIONS, "rev-parse", "--show-toplevel"], { cwd: "/repo" }],
      ["git", [...GIT_OPTIONS, "branch", "--show-current"], { cwd: "/repo" }],
    ],
    runs: [
      [
        "tab.new",
        {
          name: "Fork: main-fork",
          folder: "/repo",
          task: "This is a fork of an existing Orca agent session.\nUse the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.\nSource: My Terminal\nOriginal agent: Codex\nCaptured terminal transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the forked context, then wait for my next instruction.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "fork-notRepo": {
    thrown: null,
    returned: null,
    exec: [["git", [...GIT_OPTIONS, "rev-parse", "--show-toplevel"], { cwd: "/repo" }]],
    runs: [
      [
        "tab.new",
        {
          name: "Session Fork",
          folder: "/repo",
          task: "This is a fork of an existing Orca agent session.\nUse the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.\nSource: My Terminal\nOriginal agent: Codex\nCaptured terminal transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the forked context, then wait for my next instruction.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "fork-revParseThrows": {
    thrown: null,
    returned: null,
    exec: [["git", [...GIT_OPTIONS, "rev-parse", "--show-toplevel"], { cwd: "/repo" }]],
    runs: [
      [
        "tab.new",
        {
          name: "Session Fork",
          folder: "/repo",
          task: "This is a fork of an existing Orca agent session.\nUse the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.\nSource: My Terminal\nOriginal agent: Codex\nCaptured terminal transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the forked context, then wait for my next instruction.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "fork-noCwd": {
    thrown: null,
    returned: null,
    exec: [],
    runs: [
      [
        "tab.new",
        {
          name: "Session Fork",
          task: "This is a fork of an existing Orca agent session.\nUse the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.\nSource: p1\nOriginal agent: Codex\nCaptured terminal transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the forked context, then wait for my next instruction.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "fork-busy": { thrown: null, returned: null, exec: [], runs: [], closed: [], copies: [] },
  "fork-twice": {
    thrown: null,
    returned: null,
    exec: [
      ["git", [...GIT_OPTIONS, "rev-parse", "--show-toplevel"], { cwd: "/repo" }],
      ["git", [...GIT_OPTIONS, "branch", "--show-current"], { cwd: "/repo" }],
    ],
    runs: [
      [
        "tab.new",
        {
          name: "Fork: topic-fork",
          folder: "/repo",
          task: "This is a fork of an existing Orca agent session.\nUse the captured transcript as background context for this new, independent session. Keep file edits and decisions independent from the original terminal unless I explicitly ask you to coordinate with it.\nSource: My Terminal\nOriginal agent: Codex\nCaptured terminal transcript:\n```text\nhello\nworld hello\nworld hello\nworld\n```\n\nAcknowledge that you have the forked context, then wait for my next instruction.",
        },
      ],
    ],
    closed: ["ov"],
    copies: [],
  },
  "fork-empty-prompt": {
    thrown: null,
    returned: null,
    exec: [
      ["git", [...GIT_OPTIONS, "rev-parse", "--show-toplevel"], { cwd: "/repo" }],
      ["git", [...GIT_OPTIONS, "branch", "--show-current"], { cwd: "/repo" }],
    ],
    runs: [["tab.new", { name: "Fork: topic-fork", folder: "/repo" }]],
    closed: ["ov"],
    copies: [],
  },
  "init-spawn-timing": {
    thrown: null,
    returned: {
      action: "handoff",
      terminal: "term1",
      paneId: "p1",
      cwd: "/repo",
      paneTitle: "My Terminal",
      sourceAgent: "Codex",
      selectedAgentIndex: 0,
      loading: true,
      capturedText: "",
      copied: false,
      busy: false,
      statusMessage: "",
    },
    exec: [["focus"]],
    runs: [],
    closed: [],
    copies: [],
  },
};

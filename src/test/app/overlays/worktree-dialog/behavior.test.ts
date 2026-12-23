import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import type { Context } from "@/test/stubs/gpui-kit";
import {
  asContext,
  asRecorder,
  cleanse,
  handlers,
  plain,
  type Rec,
} from "@/test/support/recording";

type ExecOptions = { cwd?: string; on?: string | null; timeout?: number };
type ExecResult = { code: number; stdout?: string; stderr?: string };
type ScriptAnswer = ExecResult | ((args: string[], opts?: ExecOptions) => ExecResult);
type Script = Record<string, ScriptAnswer>;
type Space = {
  id: string;
  folder: string;
  machine: string | null;
  name: string;
  tabs: { id: string }[];
  active?: boolean;
};
type Pane = { tab: string; cwd: string };
type Agent = { tab: string; status: string };
type Input = {
  opts: { value?: string; placeholder?: string };
  handlers: Record<string, (event: unknown, cx: unknown) => void>;
  on(name: string, fn: (event: unknown, cx: unknown) => void): void;
  value(): string;
  set_value(next: string): void;
  focus(): void;
  release(): boolean;
};
type Log = {
  exec: [string, string[], ExecOptions | undefined][];
  runs: [string, unknown][];
  closed: unknown[];
  timers: number[];
  focus: string[];
};
type State = {
  props: Record<string, unknown>;
  spaces: Space[];
  panes: Pane[];
  agents: Agent[];
  inputs: { last?: Input };
  inputText?: string;
  log: Log;
};
const current = vi.hoisted(() => ({
  exec: async (_cmd: string, _args: string[], _opts?: ExecOptions): Promise<ExecResult> => ({
    code: 0,
    stdout: "",
    stderr: "",
  }),
  run: (_name: string, _args?: unknown) => {},
  props: (): Record<string, unknown> => ({}),
  closeOverlay: (_id?: unknown) => {},
  spaces: (): Space[] => [],
  panes: (): Pane[] => [],
  agents: (): Agent[] => [],
  newInput: (_opts: { value?: string; placeholder?: string }): unknown => ({}),
}));

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { element } = await import("@/test/support/recording");
  return { View: class View {}, div: element("div") };
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { element } = await import("@/test/support/recording");
  return {
    v_flex: element("v_flex"),
    h_flex: element("h_flex"),
    Input: { new: element("Input") },
    Scrollbar: { vertical: element("Scrollbar.vertical") },
    InputState: { new: (opts: { value?: string; placeholder?: string }) => current.newInput(opts) },
  };
});
vi.mock("@/test/stubs/herdr.ts", async () => {
  const { theme } = await import("@/test/support/recording");
  return {
    run: (name: string, args?: unknown) => current.run(name, args),
    props: () => current.props(),
    closeOverlay: (id?: unknown) => current.closeOverlay(id),
    theme: () => theme,
    spaces: () => current.spaces(),
    panes: () => current.panes(),
    agents: () => current.agents(),
    exec: (cmd: string, args: string[], opts?: ExecOptions) => current.exec(cmd, args, opts),
    home: () => "/home/u",
  };
});

import { GIT_OPTIONS } from "@/app/apis/system/git/options";
import Worktree from "@/app/overlays/worktree-dialog/Worktree.herdr";

const settle = async () => {
  for (let i = 0; i < 40; i++) await new Promise((resolve) => setImmediate(resolve));
};

const BLOCKS = [
  "worktree /repo\nHEAD a1\nbranch refs/heads/main",
  "worktree /wt/feat\nHEAD a2\nbranch refs/heads/feat",
  "worktree /wt/det\nHEAD a3\ndetached",
  "worktree /wt/bare\nbare",
  "worktree /wt/gone\nHEAD a4\nbranch refs/heads/gone\nprunable gitdir file points to non-existent location",
  "worktree /wt/nobranch\nHEAD a5\nbranch refs/heads/other",
].join("\n\n");

function answer(args: string[], script: Script, opts?: ExecOptions): ExecResult {
  const line = args.join(" ");
  for (const [needle, value] of Object.entries(script))
    if (line.includes(needle)) return typeof value === "function" ? value(args, opts) : value;
  if (line.includes("--show-toplevel")) return { code: 0, stdout: "/repo\n" };
  if (line.includes("--git-common-dir")) return { code: 0, stdout: "/repo/.git\n" };
  if (line.includes("worktree list")) return { code: 0, stdout: BLOCKS };
  if (line.includes("for-each-ref"))
    return { code: 0, stdout: "main\t300\nfeat\t200\nother\t100\nnodate\t" };
  if (line.includes("symbolic-ref")) return { code: 0, stdout: "main\n" };
  if (line.includes("status --porcelain")) return { code: 0, stdout: "" };
  if (line.includes("show-ref")) return { code: 1, stdout: "" };
  return { code: 0, stdout: "", stderr: "" };
}

function setup({
  props = {},
  spaces,
  panes,
  agents = [],
  script = {},
  shell = "ok",
}: {
  props?: Record<string, unknown>;
  spaces?: Space[];
  panes?: Pane[];
  agents?: Agent[];
  script?: Script;
  shell?: string;
} = {}) {
  const log: Log = { exec: [], runs: [], closed: [], timers: [], focus: [] };
  const state: State = {
    props: { overlay: "ov", ...props },
    spaces: spaces ?? [
      {
        id: "s1",
        active: true,
        folder: "/repo",
        machine: typeof props.machine === "string" ? props.machine : null,
        name: "repo",
        tabs: [{ id: "t1" }],
      },
    ],
    panes: panes ?? [
      { tab: "t1", cwd: "/repo/sub" },
      { tab: "t9", cwd: "/wt/feat" },
    ],
    agents,
    inputs: {},
    log,
  };
  current.run = (name, args) => log.runs.push([name, cleanse(args)]);
  current.props = () => state.props;
  current.closeOverlay = (id) => log.closed.push(id);
  current.spaces = () => state.spaces;
  current.panes = () => state.panes;
  current.agents = () => state.agents;
  current.exec = async (cmd, args, opts) => {
    log.exec.push([cmd, args, opts]);
    if (cmd === "sh") {
      if (shell === "throw") throw new Error("no sh");
      if (shell === "empty") return { code: 0, stdout: "" };
      return { code: 0, stdout: "/home/remote\n" };
    }
    if (cmd === "powershell.exe")
      return shell === "powershell-fail"
        ? { code: 1, stdout: "" }
        : { code: 0, stdout: "C:\\Users\\r" };
    return answer(args, script, opts);
  };
  current.newInput = (opts: Input["opts"]) => {
    const handlers: Input["handlers"] = {};
    const input: Input = {
      opts,
      handlers,
      on(name, fn) {
        handlers[name] = fn;
      },
      value: () => state.inputText ?? opts.value ?? "",
      set_value(next: string) {
        state.inputText = next;
      },
      focus() {
        log.focus.push("input");
      },
      release: () => true,
    };
    state.inputs.last = input;
    return input;
  };
  let notifies = 0;
  const handle = {
    focus() {
      log.focus.push("handle");
    },
  };
  const cx: Context = asContext({
    notify() {
      notifies++;
    },
    stop_propagation() {
      log.focus.push("stop");
    },
    focus_handle: () => handle,
    spawn(fn: (cx: Context) => unknown) {
      fn(cx);
    },
    timer: {
      after(ms: number, fn: () => void) {
        log.timers.push(ms);
        fn();
      },
    },
  });
  const view = new Worktree();
  return {
    view,
    cx,
    log,
    state,
    n0: 0,
    get notifies() {
      return notifies;
    },
  };
}

type FlowSummary = {
  returned: unknown;
  exec: unknown[];
  runs: unknown[];
  closed: unknown[];
  error: unknown;
  busy: unknown;
  blocker: unknown;
};

function assertFlow(name: string, env: ReturnType<typeof setup>, returned: unknown = null): void {
  const exec = env.log.exec.map(([command, args, opts]) =>
    command === "git" ? [command, args.slice(GIT_OPTIONS.length), opts] : [command, args, opts],
  );
  const summary = plain({
    returned: returned ?? null,
    exec,
    runs: env.log.runs,
    closed: env.log.closed,
    error: env.view.error,
    busy: env.view.busy,
    blocker: env.view.blocker,
  }) as FlowSummary;
  assert.ok(name in FLOW_EXPECTED, name);
  assert.deepEqual(summary, FLOW_EXPECTED[name], name);
}

async function opened(options: Parameters<typeof setup>[0], patch: Record<string, unknown> = {}) {
  const env = setup(options);
  env.view.init(null, env.cx);
  await settle();
  const { at, ...fields } = structuredClone(patch) as Record<string, unknown> & { at?: number };
  Object.assign(env.view, fields);
  if (at !== undefined) {
    const row = env.view.visible()[at] as { path?: string; branch?: string } | undefined;
    env.view.selected = row?.path ?? row?.branch ?? null;
  }
  env.log.exec.length = 0;
  env.log.runs.length = 0;
  env.log.closed.length = 0;
  env.log.timers.length = 0;
  env.log.focus.length = 0;
  env.n0 = env.notifies;
  return env;
}

const VIEW_KEYS = [
  "on",
  "userHome",
  "opening",
  "switching",
  "text",
  "list",
  "branches",
  "current",
  "blocker",
  "at",
  "busy",
  "error",
  "repo",
  "folder",
  "inputFocused",
] as const;
const viewValue = (v: Worktree, k: (typeof VIEW_KEYS)[number]): unknown =>
  k === "at" ? v.selectedIndex(v.visible()) : (v[k] ?? null);
const viewState = (v: Worktree): unknown =>
  plain(Object.fromEntries(VIEW_KEYS.map((k) => [k, viewValue(v, k)])));

const KEYS = [{ key: "escape" }, { key: "enter" }, { key: "down" }, { key: "up" }, { key: "x" }];

function recOf(value: unknown): Rec {
  const rec = asRecorder(value);
  if (!rec) throw new Error("render did not produce a recording");
  return rec;
}

const MODES: Record<string, Record<string, unknown>> = {
  new: { action: "new", space: "s1", tab: "t2", argv: ["x"] },
  open: { action: "open", space: "s1" },
  switch: { action: "switch", space: "s1" },
  remove: { action: "remove", space: "s1" },
  newFolder: { action: "new", folder: "/solo", machine: "m1" },
  newBranch: { action: "new", space: "s1", branch: "feat/x" },
  removeBranch: { action: "remove", space: "s1", branch: "x" },
};

test("worktree dialog renders for each mode", async () => {
  for (const [name, props] of Object.entries(MODES)) {
    const env = await opened({ props });
    const tree = plain(recOf(env.view.render(env.cx)));
    assert.ok(tree);
    assert.deepEqual(duplicateRecordedIds(JSON.parse(JSON.stringify(tree))), []);
  }
});

test("worktree dialog renders when not in a git repo", async () => {
  const notGit = { script: { "--show-toplevel": { code: 128, stdout: "" } } };
  for (const [name, props] of Object.entries({
    new: MODES.new,
    open: MODES.open,
    switch: MODES.switch,
  })) {
    const env = await opened({ props, ...notGit });
    const tree = plain(recOf(env.view.render(env.cx)));
    assert.ok(tree);
    assert.deepEqual(duplicateRecordedIds(JSON.parse(JSON.stringify(tree))), []);
  }
});

test("worktree dialog renders with various view states", async () => {
  const patches = {
    looking: { repo: undefined },
    notGit: { repo: null },
    busy: { busy: true },
    error: { error: "oops" },
    unfocused: { inputFocused: false, text: "fe" },
    noMatch: { text: "zzz" },
    at: { at: 1, text: "" },
  };
  for (const [name, patch] of Object.entries(patches)) {
    for (const mode of ["open", "switch", "new", "remove"]) {
      const env = await opened({ props: MODES[mode] }, patch);
      const tree = plain(recOf(env.view.render(env.cx)));
      assert.ok(tree);
      assert.deepEqual(duplicateRecordedIds(JSON.parse(JSON.stringify(tree))), []);
    }
  }
});

test("worktree dialog handles switch blocker state", async () => {
  const env = await opened({
    props: MODES.switch,
    script: { "status --porcelain": { code: 0, stdout: " M a\n?? b" } },
  });
  const tree = plain(recOf(env.view.render(asContext({}))));
  assert.ok(tree);
  assert.deepEqual(duplicateRecordedIds(JSON.parse(JSON.stringify(tree))), []);
});

test("worktree dialog create flow with various inputs", async () => {
  const created: [string, string][] = [
    ["empty", ""],
    ["spaces", "   "],
    ["dash", "-x"],
    ["nonslug", "!!!"],
    ["plain", "feat"],
    ["slash", "feat/Login Page"],
  ];
  for (const [name, text] of created) {
    const env = await opened({ props: MODES.new }, { text });
    const returned = await env.view.create();
    await settle();
    // Should not throw
    assertFlow(`create-${name}`, env, returned);
  }
});

test("worktree dialog create handles existing branch", async () => {
  const env = await opened(
    { props: MODES.new, script: { "show-ref": { code: 0, stdout: "" } } },
    { text: "feat" },
  );
  const returned = await env.view.create();
  await settle();
  // Should handle gracefully
  assertFlow("create-exists", env, returned);
});

test("worktree dialog create handles add failures", async () => {
  const failureScripts = [
    ["create-add-fails", { code: 1, stdout: "", stderr: "exists already" }],
    ["create-add-fails-silent", { code: 1, stdout: "out only", stderr: undefined }],
    ["create-add-fails-empty", { code: 1, stdout: "", stderr: "" }],
  ] as const;
  for (const [name, script] of failureScripts) {
    const env = await opened(
      { props: MODES.new, script: { "worktree add": script } },
      { text: "feat" },
    );
    const returned = await env.view.create();
    await settle();
    // Should handle gracefully
    assertFlow(name, env, returned);
  }
});

test("worktree dialog create works for remote", async () => {
  const env = await opened(
    { props: { action: "new", folder: "/r", machine: "host" } },
    { text: "b" },
  );
  const returned = await env.view.create();
  await settle();
  assertFlow("create-remote", env, returned);
});

test("worktree dialog work flow", async () => {
  const env = await opened({ props: MODES.new }, { text: "feat" });
  await env.view.work(env.cx);
  await settle();
  assertFlow("work-new", env);

  const envEmpty = await opened({ props: MODES.new }, { text: "" });
  await envEmpty.view.work(envEmpty.cx);
  await settle();
  assertFlow("work-new-empty", envEmpty);

  const envRemove = await opened({ props: MODES.remove });
  await envRemove.view.work(envRemove.cx);
  await settle();
  assertFlow("work-remove", envRemove);
});

test("worktree dialog work handles busy and no repo", async () => {
  const envBusy = await opened({ props: MODES.new }, { busy: true, text: "a" });
  await envBusy.view.work(envBusy.cx);
  await settle();
  assertFlow("work-busy", envBusy);

  const envNoRepo = await opened({ props: MODES.new }, { repo: null, text: "a" });
  await envNoRepo.view.work(envNoRepo.cx);
  await settle();
  assertFlow("work-no-repo", envNoRepo);
});

test("worktree dialog work reports a crash as its error", async () => {
  const env = await opened(
    {
      props: MODES.new,
      script: {
        "worktree add": () => {
          throw new Error("crash");
        },
      },
    },
    { text: "feat" },
  );
  await env.view.work(env.cx);
  assert.match(env.view.error, /crash/);
  assert.equal(env.view.busy, false);
});

test("worktree dialog go flow", async () => {
  const envBusy = await opened(undefined, { busy: true });
  await envBusy.view.go(envBusy.cx);
  await settle();
  assertFlow("go-busy", envBusy);

  const envNew = await opened({ props: MODES.new }, { text: "feat" });
  await envNew.view.go(envNew.cx);
  await settle();
  assertFlow("go-new", envNew);

  const envRemove = await opened({ props: MODES.remove });
  await envRemove.view.go(envRemove.cx);
  await settle();
  assertFlow("go-remove", envRemove);

  const envSwitch = await opened({ props: MODES.switch }, { at: 1 });
  await envSwitch.view.go(envSwitch.cx);
  await settle();
  assertFlow("go-switch", envSwitch);

  const envSwitchNone = await opened({ props: MODES.switch }, { text: "zzz" });
  await envSwitchNone.view.go(envSwitchNone.cx);
  await settle();
  assertFlow("go-switch-none", envSwitchNone);

  const envOpen = await opened({ props: MODES.open }, { at: 1 });
  await envOpen.view.go(envOpen.cx);
  await settle();
  assertFlow("go-open", envOpen);
});

test("worktree dialog switchTo with various row states", async () => {
  const rows = {
    none: undefined,
    current: { branch: "main", current: true },
    held: { branch: "feat", held: "/wt/feat" },
    free: { branch: "other", current: false, held: null },
    nodate: { branch: "nodate" },
  };
  for (const [name, row] of Object.entries(rows)) {
    const env = await opened({ props: MODES.switch });
    await env.view.switchTo(row, env.cx);
    await settle();
    assertFlow(`switchTo-${name}`, env);
  }
});

test("worktree dialog switchTo handles busy, dirty, agent, and failures", async () => {
  const envBusy = await opened({ props: MODES.switch }, { busy: true });
  await envBusy.view.switchTo({ branch: "other" }, envBusy.cx);
  await settle();
  assertFlow("switchTo-busy", envBusy);

  const envDirty = await opened({
    props: MODES.switch,
    script: { "status --porcelain": { code: 0, stdout: " M a" } },
  });
  await envDirty.view.switchTo({ branch: "other" }, envDirty.cx);
  await settle();
  assertFlow("switchTo-dirty", envDirty);

  const envAgent = await opened({
    props: MODES.switch,
    agents: [{ tab: "t1", status: "working" }],
  });
  await envAgent.view.switchTo({ branch: "other" }, envAgent.cx);
  await settle();
  assertFlow("switchTo-agent", envAgent);

  const envFail = await opened({
    props: MODES.switch,
    script: { "switch other": { code: 1, stdout: "", stderr: "would overwrite" } },
  });
  await envFail.view.switchTo({ branch: "other" }, envFail.cx);
  assert.match(envFail.view.error, /would overwrite/);
  assert.equal(envFail.view.busy, false);

  const envFailSilent = await opened({
    props: MODES.switch,
    script: { "switch other": { code: 1, stdout: "", stderr: "" } },
  });
  await envFailSilent.view.switchTo({ branch: "other" }, envFailSilent.cx);
  assert.equal(envFailSilent.view.error, "git switch failed.");
  assert.equal(envFailSilent.view.busy, false);
});

test("worktree dialog blockerNow with various agent states", async () => {
  const agentStates = {
    none: [],
    working: [{ tab: "t1", status: "working" }],
    blocked: [{ tab: "t1", status: "blocked" }],
    idle: [{ tab: "t1", status: "idle" }],
    elsewhere: [{ tab: "t7", status: "working" }],
  };
  for (const [name, agents] of Object.entries(agentStates)) {
    const env = await opened({ props: MODES.switch, agents });
    const returned = await env.view.blockerNow();
    await settle();
    assertFlow(`blocker-${name}`, env, returned);
  }
});

test("worktree dialog blockerNow handles dirty and unknown states", async () => {
  const envDirty = await opened({
    props: MODES.switch,
    script: { "status --porcelain": { code: 0, stdout: " M a\n" } },
  });
  const returned = await envDirty.view.blockerNow();
  await settle();
  assertFlow("blocker-dirty-one", envDirty, returned);

  const envUnknown = await opened({
    props: MODES.switch,
    script: { "status --porcelain": { code: 128, stdout: "" } },
  });
  const unknownBlocker = await envUnknown.view.blockerNow();
  await settle();
  assertFlow("blocker-unknown", envUnknown, unknownBlocker);
});

test("worktree dialog loadBranches handles edge cases", async () => {
  const envDetached = await opened({
    props: MODES.switch,
    script: { "symbolic-ref": { code: 1, stdout: "" } },
  });
  await envDetached.view.loadBranches({ main: "/repo" });
  await settle();
  assertFlow("loadBranches-detached", envDetached);

  const envNoRefs = await opened({
    props: MODES.switch,
    script: { "for-each-ref": { code: 0, stdout: "" } },
  });
  await envNoRefs.view.loadBranches({ main: "/repo" });
  await settle();
  assertFlow("loadBranches-no-refs", envNoRefs);

  const envRefsFail = await opened({
    props: MODES.switch,
    script: { "for-each-ref": { code: 1, stdout: "x" } },
  });
  await envRefsFail.view.loadBranches({ main: "/repo" });
  await settle();
  assertFlow("loadBranches-refs-fail", envRefsFail);
});

test("worktree dialog open worktree", async () => {
  const envOpen = await opened({ props: MODES.open });
  await envOpen.view.open({ path: "/wt/feat" });
  await settle();
  assertFlow("open-worktree-open", envOpen);

  const envNew = await opened({ props: MODES.open });
  await envNew.view.open({ path: "/wt/other" });
  await settle();
  assertFlow("open-worktree-new", envNew);

  const envNone = await opened({ props: MODES.open });
  await envNone.view.open(undefined);
  await settle();
  assertFlow("open-worktree-none", envNone);

  const envRemote = await opened({ props: { action: "open", folder: "/r", machine: "host" } });
  await envRemote.view.open({ path: "/wt/other" });
  await settle();
  assertFlow("open-worktree-remote", envRemote);
});

test("worktree dialog remove and close", async () => {
  const env = await opened({ props: MODES.remove });
  const returned = await env.view.remove();
  await settle();
  assertFlow("remove", env, returned);

  const envClose = await opened({ props: MODES.remove });
  await envClose.view.close();
  await settle();
  assertFlow("close", envClose);
});

test("worktree dialog space and identity", async () => {
  const envFolder = await opened({ props: { action: "new", folder: "/solo", machine: "m1" } });
  const space = await envFolder.view.space();
  assert.ok(space);

  const envNoMachine = await opened({ props: { action: "new", folder: "/solo" } });
  const space2 = await envNoMachine.view.space();
  assert.ok(space2);

  const envNone = await opened({ props: { action: "new" } });
  assert.equal(envNone.view.space(), undefined);

  const envIdentity = await opened({ props: { action: "new", space: "s1", machine: "m2" } });
  const identity = await envIdentity.view.identity();
  assert.ok(identity);

  const envNoSpace = await opened({ props: { action: "new", space: "missing" } });
  const identity2 = await envNoSpace.view.identity();
  assert.ok(identity2);

  const envVisible = await opened({ props: MODES.new });
  const visible = await envVisible.view.visible();
  assert.ok(Array.isArray(visible));
});

test("worktree dialog key handling", async () => {
  const envEscape = await opened({ props: MODES.open });
  await envEscape.view.handleKeyDown({ key: "escape" }, envEscape.cx);
  await settle();
  assertFlow("key-escape", envEscape);

  const envNavEmpty = await opened({ props: MODES.open }, { text: "zzz" });
  await envNavEmpty.view.handleKeyDown({ key: "down" }, envNavEmpty.cx);
  await settle();
  assertFlow("key-nav-empty", envNavEmpty);

  for (const { keys, expected } of [
    { keys: ["up"], expected: [3] },
    { keys: ["down", "down", "down", "down"], expected: [1, 2, 3, 0] },
    { keys: ["down", "down", "down", "down", "down"], expected: [1, 2, 3, 0, 1] },
  ]) {
    const env = await opened({ props: MODES.open });
    const visited: number[] = [];
    for (const key of keys) {
      await env.view.handleKeyDown({ key }, env.cx);
      await settle();
      visited.push(env.view.selectedIndex(env.view.visible()));
    }
    assert.deepEqual(visited, expected);
  }

  const envEnterRemove = await opened({ props: MODES.remove });
  await envEnterRemove.view.handleKeyDown({ key: "enter" }, envEnterRemove.cx);
  await settle();
  assertFlow("key-enter-remove", envEnterRemove);

  const envEnterNew = await opened({ props: MODES.new }, { text: "feat" });
  await envEnterNew.view.handleKeyDown({ key: "enter" }, envEnterNew.cx);
  await settle();
  assertFlow("key-enter-new", envEnterNew);

  const envOther = await opened({ props: MODES.new });
  await envOther.view.handleKeyDown({ key: "x" }, envOther.cx);
  await settle();
  assertFlow("key-other-new", envOther);
});

test("worktree dialog init with remote props and shell variations", async () => {
  const remoteProps = { action: "new", folder: "/r", machine: "host" };
  for (const shell of ["ok", "throw", "empty", "powershell-fail"]) {
    const env = await opened({ props: remoteProps, shell });
    const tree = plain(recOf(env.view.render(env.cx)));
    assert.ok(tree);
  }
});

test("worktree dialog init with branch props", async () => {
  for (const [name, props] of Object.entries({
    branch: { ...MODES.new, branch: "auto" },
    openBranch: { ...MODES.open, branch: "x" },
    removeBranch: MODES.removeBranch,
  })) {
    const env = setup({ props });
    env.view.init(null, env.cx);
    await settle();
    const view = viewState(env.view);
    assert.ok(typeof view === "object");
    const input = plain(env.state.inputs.last!.opts);
    assert.ok(input);
  }
});

test("worktree dialog init handles throws and missing git dir", async () => {
  const envThrows = setup({
    props: MODES.new,
    script: {
      "--git-common-dir": () => {
        throw new Error("git gone");
      },
    },
  });
  envThrows.view.init(null, envThrows.cx);
  await settle();
  const tree = plain(recOf(envThrows.view.render(envThrows.cx)));
  assert.ok(tree);

  const envNoDotGit = setup({
    props: MODES.new,
    script: { "--git-common-dir": { code: 0, stdout: "/other/place\n" } },
  });
  envNoDotGit.view.init(null, envNoDotGit.cx);
  await settle();
  const view = viewState(envNoDotGit.view);
  assert.ok(typeof view === "object");

  const envListFails = setup({
    props: MODES.open,
    script: { "worktree list": { code: 1, stdout: "" } },
  });
  envListFails.view.init(null, envListFails.cx);
  await settle();
  const view2 = viewState(envListFails.view);
  assert.ok(typeof view2 === "object");

  const envNoProps = setup({ props: {} });
  envNoProps.view.init(null, envNoProps.cx);
  await settle();
  const view3 = viewState(envNoProps.view);
  assert.ok(typeof view3 === "object");
});

const FLOW_EXPECTED: Record<string, FlowSummary> = {
  "create-empty": {
    returned: "Type a branch name.",
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-spaces": {
    returned: "Type a branch name.",
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-dash": {
    returned: "Branch names cannot start with -.",
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-nonslug": {
    returned: "Branch name must contain a letter or number.",
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-plain": {
    returned: "",
    exec: [
      ["git", ["show-ref", "--verify", "--quiet", "refs/heads/feat"], { cwd: "/repo", on: null }],
      [
        "git",
        ["worktree", "add", "-b", "feat", "/home/u/.herdr/worktrees/repo/feat", "HEAD"],
        { cwd: "/repo", on: null, timeout: 600000 },
      ],
    ],
    runs: [
      [
        "space.new",
        { folder: "/home/u/.herdr/worktrees/repo/feat", machine: "", tab: "t2", argv: ["x"] },
      ],
    ],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-slash": {
    returned: "",
    exec: [
      [
        "git",
        ["show-ref", "--verify", "--quiet", "refs/heads/feat/Login Page"],
        { cwd: "/repo", on: null },
      ],
      [
        "git",
        [
          "worktree",
          "add",
          "-b",
          "feat/Login Page",
          "/home/u/.herdr/worktrees/repo/feat-Login-Page",
          "HEAD",
        ],
        { cwd: "/repo", on: null, timeout: 600000 },
      ],
    ],
    runs: [
      [
        "space.new",
        {
          folder: "/home/u/.herdr/worktrees/repo/feat-Login-Page",
          machine: "",
          tab: "t2",
          argv: ["x"],
        },
      ],
    ],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-exists": {
    returned: "",
    exec: [
      ["git", ["show-ref", "--verify", "--quiet", "refs/heads/feat"], { cwd: "/repo", on: null }],
      [
        "git",
        ["worktree", "add", "/home/u/.herdr/worktrees/repo/feat", "feat"],
        { cwd: "/repo", on: null, timeout: 600000 },
      ],
    ],
    runs: [
      [
        "space.new",
        { folder: "/home/u/.herdr/worktrees/repo/feat", machine: "", tab: "t2", argv: ["x"] },
      ],
    ],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-add-fails": {
    returned: "exists already",
    exec: [
      ["git", ["show-ref", "--verify", "--quiet", "refs/heads/feat"], { cwd: "/repo", on: null }],
      [
        "git",
        ["worktree", "add", "-b", "feat", "/home/u/.herdr/worktrees/repo/feat", "HEAD"],
        { cwd: "/repo", on: null, timeout: 600000 },
      ],
    ],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-add-fails-silent": {
    returned: "out only",
    exec: [
      ["git", ["show-ref", "--verify", "--quiet", "refs/heads/feat"], { cwd: "/repo", on: null }],
      [
        "git",
        ["worktree", "add", "-b", "feat", "/home/u/.herdr/worktrees/repo/feat", "HEAD"],
        { cwd: "/repo", on: null, timeout: 600000 },
      ],
    ],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-add-fails-empty": {
    returned: "git worktree add failed.",
    exec: [
      ["git", ["show-ref", "--verify", "--quiet", "refs/heads/feat"], { cwd: "/repo", on: null }],
      [
        "git",
        ["worktree", "add", "-b", "feat", "/home/u/.herdr/worktrees/repo/feat", "HEAD"],
        { cwd: "/repo", on: null, timeout: 600000 },
      ],
    ],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "create-remote": {
    returned: "",
    exec: [
      ["git", ["show-ref", "--verify", "--quiet", "refs/heads/b"], { cwd: "/repo", on: "host" }],
      [
        "git",
        ["worktree", "add", "-b", "b", "/home/remote/.herdr/worktrees/repo/b", "HEAD"],
        { cwd: "/repo", on: "host", timeout: 600000 },
      ],
    ],
    runs: [["space.new", { folder: "/home/remote/.herdr/worktrees/repo/b", machine: "host" }]],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "work-new": {
    returned: null,
    exec: [
      ["git", ["show-ref", "--verify", "--quiet", "refs/heads/feat"], { cwd: "/repo", on: null }],
      [
        "git",
        ["worktree", "add", "-b", "feat", "/home/u/.herdr/worktrees/repo/feat", "HEAD"],
        { cwd: "/repo", on: null, timeout: 600000 },
      ],
    ],
    runs: [
      [
        "space.new",
        { folder: "/home/u/.herdr/worktrees/repo/feat", machine: "", tab: "t2", argv: ["x"] },
      ],
    ],
    closed: ["ov"],
    error: "",
    busy: false,
    blocker: "",
  },
  "work-new-empty": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "Type a branch name.",
    busy: false,
    blocker: "",
  },
  "work-remove": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "Wait until the checkout's files are checked.",
    busy: false,
    blocker: "",
  },
  "work-busy": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: true,
    blocker: "",
  },
  "work-no-repo": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "go-busy": { returned: null, exec: [], runs: [], closed: [], error: "", busy: true, blocker: "" },
  "go-new": {
    returned: null,
    exec: [
      ["git", ["show-ref", "--verify", "--quiet", "refs/heads/feat"], { cwd: "/repo", on: null }],
      [
        "git",
        ["worktree", "add", "-b", "feat", "/home/u/.herdr/worktrees/repo/feat", "HEAD"],
        { cwd: "/repo", on: null, timeout: 600000 },
      ],
    ],
    runs: [
      [
        "space.new",
        { folder: "/home/u/.herdr/worktrees/repo/feat", machine: "", tab: "t2", argv: ["x"] },
      ],
    ],
    closed: ["ov"],
    error: "",
    busy: false,
    blocker: "",
  },
  "go-remove": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "go-switch": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "go-switch-none": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "go-open": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "Type a branch name.",
    busy: false,
    blocker: "",
  },
  "switchTo-none": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "switchTo-current": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "switchTo-held": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "switchTo-free": {
    returned: null,
    exec: [
      ["git", ["status", "--porcelain"], { cwd: "/repo", on: null }],
      ["git", ["switch", "other"], { cwd: "/repo", on: null }],
    ],
    runs: [],
    closed: ["ov"],
    error: "",
    busy: false,
    blocker: "",
  },
  "switchTo-nodate": {
    returned: null,
    exec: [
      ["git", ["status", "--porcelain"], { cwd: "/repo", on: null }],
      ["git", ["switch", "nodate"], { cwd: "/repo", on: null }],
    ],
    runs: [],
    closed: ["ov"],
    error: "",
    busy: false,
    blocker: "",
  },
  "switchTo-busy": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: true,
    blocker: "",
  },
  "switchTo-dirty": {
    returned: null,
    exec: [["git", ["status", "--porcelain"], { cwd: "/repo", on: null }]],
    runs: [],
    closed: [],
    error: "Commit or discard 1 changed file before switching branches.",
    busy: false,
    blocker: "Commit or discard 1 changed file before switching branches.",
  },
  "switchTo-agent": {
    returned: null,
    exec: [["git", ["status", "--porcelain"], { cwd: "/repo", on: null }]],
    runs: [],
    closed: [],
    error:
      "An agent is working in this workspace. Switch branches after it finishes, or close its tab if it has stopped.",
    busy: false,
    blocker:
      "An agent is working in this workspace. Switch branches after it finishes, or close its tab if it has stopped.",
  },
  "blocker-none": {
    returned: "",
    exec: [["git", ["status", "--porcelain"], { cwd: "/repo", on: null }]],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "blocker-working": {
    returned:
      "An agent is working in this workspace. Switch branches after it finishes, or close its tab if it has stopped.",
    exec: [["git", ["status", "--porcelain"], { cwd: "/repo", on: null }]],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker:
      "An agent is working in this workspace. Switch branches after it finishes, or close its tab if it has stopped.",
  },
  "blocker-blocked": {
    returned:
      "An agent is working in this workspace. Switch branches after it finishes, or close its tab if it has stopped.",
    exec: [["git", ["status", "--porcelain"], { cwd: "/repo", on: null }]],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker:
      "An agent is working in this workspace. Switch branches after it finishes, or close its tab if it has stopped.",
  },
  "blocker-idle": {
    returned: "",
    exec: [["git", ["status", "--porcelain"], { cwd: "/repo", on: null }]],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "blocker-elsewhere": {
    returned: "",
    exec: [["git", ["status", "--porcelain"], { cwd: "/repo", on: null }]],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "blocker-dirty-one": {
    returned: "Commit or discard 1 changed file before switching branches.",
    exec: [["git", ["status", "--porcelain"], { cwd: "/repo", on: null }]],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "Commit or discard 1 changed file before switching branches.",
  },
  "blocker-unknown": {
    returned: "Couldn't read this checkout's changes, so Git can't promise a safe switch.",
    exec: [["git", ["status", "--porcelain"], { cwd: "/repo", on: null }]],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "Couldn't read this checkout's changes, so Git can't promise a safe switch.",
  },
  "loadBranches-detached": {
    returned: null,
    exec: [
      ["git", ["symbolic-ref", "--quiet", "--short", "HEAD"], { cwd: "/repo", on: null }],
      [
        "git",
        ["for-each-ref", "--format=%(refname:short)%09%(committerdate:unix)", "refs/heads"],
        { cwd: "/repo", on: null },
      ],
      ["git", ["status", "--porcelain"], { cwd: "/repo", on: null }],
    ],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "loadBranches-no-refs": {
    returned: null,
    exec: [
      ["git", ["symbolic-ref", "--quiet", "--short", "HEAD"], { cwd: "/repo", on: null }],
      [
        "git",
        ["for-each-ref", "--format=%(refname:short)%09%(committerdate:unix)", "refs/heads"],
        { cwd: "/repo", on: null },
      ],
      ["git", ["status", "--porcelain"], { cwd: "/repo", on: null }],
    ],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "loadBranches-refs-fail": {
    returned: null,
    exec: [
      ["git", ["symbolic-ref", "--quiet", "--short", "HEAD"], { cwd: "/repo", on: null }],
      [
        "git",
        ["for-each-ref", "--format=%(refname:short)%09%(committerdate:unix)", "refs/heads"],
        { cwd: "/repo", on: null },
      ],
      ["git", ["status", "--porcelain"], { cwd: "/repo", on: null }],
    ],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "open-worktree-open": {
    returned: null,
    exec: [],
    runs: [["space.new", { folder: "/wt/feat", machine: "" }]],
    closed: ["ov"],
    error: "",
    busy: false,
    blocker: "",
  },
  "open-worktree-new": {
    returned: null,
    exec: [],
    runs: [["space.new", { folder: "/wt/other", machine: "" }]],
    closed: ["ov"],
    error: "",
    busy: false,
    blocker: "",
  },
  "open-worktree-none": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "open-worktree-remote": {
    returned: null,
    exec: [],
    runs: [["space.new", { folder: "/wt/other", machine: "host" }]],
    closed: ["ov"],
    error: "",
    busy: false,
    blocker: "",
  },
  remove: {
    returned: "Wait until the checkout's files are checked.",
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  close: {
    returned: null,
    exec: [],
    runs: [],
    closed: ["ov"],
    error: "",
    busy: false,
    blocker: "",
  },
  "key-escape": {
    returned: null,
    exec: [],
    runs: [],
    closed: ["ov"],
    error: "",
    busy: false,
    blocker: "",
  },
  "key-nav-empty": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "key-enter-remove": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "key-enter-new": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
  "key-other-new": {
    returned: null,
    exec: [],
    runs: [],
    closed: [],
    error: "",
    busy: false,
    blocker: "",
  },
};

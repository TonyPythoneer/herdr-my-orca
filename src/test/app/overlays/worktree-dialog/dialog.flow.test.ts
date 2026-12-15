import { test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { asContext, asRecorder, type Rec } from "@/test/support/recording";

type ExecOptions = { on?: string | null; cwd?: string; timeout?: number };
type TestCx = {
  task?: Promise<void>;
  focus_handle(): { focus(): void };
  notify(): void;
  spawn(fn: (cx: TestCx) => Promise<void>): void;
  timer: { after(ms: number, fn: () => void): void };
};

const host = vi.hoisted(() => ({
  props: (): Record<string, unknown> | undefined => ({}),
  spaces: (): unknown[] => [],
  exec: (_cmd: string, _args: string[], _opts?: ExecOptions): unknown => ({}),
}));

vi.mock("@/test/stubs/gpui-kit.ts", async () => {
  const { element } = await import("@/test/support/recording");
  return { View: class View {}, div: element("div") };
});
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const { element, recorder } = await import("@/test/support/recording");
  return {
    v_flex: element("v_flex"),
    h_flex: element("h_flex"),
    Input: recorder("Input"),
    Scrollbar: recorder("Scrollbar"),
    InputState: recorder("InputState"),
  };
});
vi.mock("@/test/stubs/herdr.ts", async () => {
  const { theme } = await import("@/test/support/recording");
  return {
    run() {},
    props: () => host.props(),
    closeOverlay() {},
    theme: () => theme,
    spaces: () => host.spaces(),
    panes: () => [],
    agents: () => [],
    exec: async (cmd: string, args: string[], opts?: ExecOptions) => host.exec(cmd, args, opts),
    home: () => "/home",
  };
});

import Worktree from "@/app/overlays/worktree-dialog/Worktree.herdr";

function recOf(value: unknown): Rec {
  const rec = asRecorder(value);
  if (!rec) throw new Error("render did not produce a recording");
  return rec;
}

test("remote open falls back to PowerShell and schedules input focus after the repository probe", async () => {
  const calls: string[] = [],
    events: (string | number)[] = [];
  host.props = () => ({ action: "open", space: "s" });
  host.spaces = () => [{ id: "s", active: true, folder: "/repo", machine: "host" }];
  host.exec = (cmd, args, opts) => {
    calls.push(cmd);
    assert.equal(opts?.on, "host");
    if (cmd === "sh") throw Error("unavailable");
    if (cmd === "powershell.exe") return { code: 0, stdout: "C:\\Users\\tester" };
    if (args.includes("--show-toplevel")) return { code: 0, stdout: "/repo" };
    if (args.includes("--git-common-dir")) return { code: 0, stdout: "/repo/.git" };
    return { code: 0, stdout: "" };
  };
  const cx: TestCx = {
    focus_handle: () => ({ focus: () => events.push("focus") }),
    notify: () => events.push("notify"),
    spawn(fn) {
      this.task = fn(this);
    },
    timer: {
      after(ms, fn) {
        events.push(ms);
        fn();
      },
    },
  };
  const view = new Worktree();
  view.init({}, asContext(cx));
  await cx.task;
  assert.deepEqual(calls, ["sh", "powershell.exe", "git", "git", "git", "git"]);
  assert.deepEqual(events, ["focus", "notify", "focus", 100]);
  assert.equal(view.userHome, "C:/Users/tester");
  assert.equal(view.repo!.name, "repo");
  assert.deepEqual(view.initialIdentity, {
    spaceId: "s",
    folder: "/repo",
    spaceFolder: "/repo",
    spaceMachine: "host",
    on: "host",
    active: "s",
  });
  assert.match(JSON.stringify(recOf(view.render(asContext(cx)))), /No matching worktrees/);
});

test("switch and create render their detail and footer for each repository state", () => {
  const view = new Worktree();
  Object.assign(view, {
    folder: "/home/repo",
    userHome: "/home",
    text: "",
    branches: [],
    switching: true,
  });
  host.props = () => ({});
  host.spaces = () => [];
  const render = () => JSON.stringify(recOf(view.render(asContext({}))));
  assert.match(render(), /Checkout branch in repo/);
  assert.match(render(), /Moves ~\/repo to the branch you pick\./);
  assert.match(render(), /worktree--branch-list/);
  assert.match(render(), /0 branches/);
  assert.ok(!render().includes("…"), render());
  view.repo = {
    top: "/home/repo",
    main: "/home/repo",
    common: "/home/repo/.git",
    name: "repo",
    linked: false,
  };
  view.branches = [
    { branch: "main", at: 0, current: true, held: null },
    { branch: "topic", at: 0, current: false, held: "/other/wt" },
  ];
  assert.deepEqual(view.visible(), view.branches);
  assert.match(render(), /in wt/);
  view.blocker = "dirty";
  assert.match(render(), /dirty/);
  view.busy = true;
  assert.match(render(), /switching…/);
  view.switching = false;
  assert.match(render(), /working…/);
  view.repo = null;
  assert.match(render(), /is not in a git repository/);
  view.repo = undefined;
  assert.match(render(), /working…/);
  assert.match(render(), /A new space on a checkout in ~\/.herdr\/worktrees\/repo\/\./);
  assert.match(render(), /Input\.new/);
});

test("loading without overlay props preserves the resolved repository", async () => {
  const view = new Worktree();
  view.initialIdentity = {
    spaceId: null,
    folder: "/repo",
    spaceFolder: null,
    spaceMachine: null,
    on: null,
    active: null,
  };
  view.userHome = "/home";
  view.loadRepo = async () => {
    view.repo = { top: "/repo", main: "/repo", common: "/repo/.git", name: "repo", linked: false };
  };
  Object.assign(view, { handle: { focus() {} }, input: { focus() {} } });
  host.props = () => undefined;
  let scheduled = 0;
  await view.load(
    asContext({
      notify() {},
      timer: {
        after() {
          scheduled++;
        },
      },
    }),
  );
  assert.equal(view.repo!.name, "repo");
  assert.equal(scheduled, 1);
});

test("the highlighted checkout follows its path when the list is reordered", () => {
  const checkout = (branch: string) => ({ path: `/repo/${branch}`, branch, main: false, at: 0 });
  const [a, b, c] = ["a", "b", "c"].map(checkout);
  const keys = { stop_propagation() {}, notify() {} };
  host.props = () => ({ action: "open" });
  host.spaces = () => [];
  const view = new Worktree();
  Object.assign(view, {
    opening: true,
    switching: false,
    text: "",
    list: [a, b, c],
    repo: { top: "/repo", main: "/repo", common: "/repo/.git", name: "repo", linked: false },
  });
  view.handleKeyDown({ key: "down" }, asContext(keys));
  assert.equal(view.selectedRow(), b);
  view.list = [c, b, a];
  assert.equal(view.selectedIndex(view.visible()), 1);
  assert.equal(view.selectedRow(), b);
});

const FIRST_PAINT_BLOCKS = [
  "worktree /home/u/repo\nHEAD a1\nbranch refs/heads/main",
  "worktree /wt/feat\nHEAD a2\nbranch refs/heads/feat",
  "worktree /wt/det\nHEAD a3\ndetached",
].join("\n\n");

function gitAnswer(args: string[]): { code: number; stdout: string; stderr: string } {
  const line = args.join(" ");
  if (line.includes("--show-toplevel")) return { code: 0, stdout: "/home/u/repo\n", stderr: "" };
  if (line.includes("--git-common-dir"))
    return { code: 0, stdout: "/home/u/repo/.git\n", stderr: "" };
  if (line.includes("worktree list")) return { code: 0, stdout: FIRST_PAINT_BLOCKS, stderr: "" };
  if (line.includes("for-each-ref"))
    return { code: 0, stdout: "main\t300\nfeat\t200\nother\t100\n", stderr: "" };
  if (line.includes("symbolic-ref")) return { code: 0, stdout: "main\n", stderr: "" };
  return { code: 0, stdout: "", stderr: "" };
}

function gatedGit(fail = false): () => void {
  let openGate = false;
  const waiters: Array<() => void> = [];
  host.exec = (_cmd, args) => {
    if (fail) {
      if (openGate) throw new Error("git gone");
      return new Promise((_resolve, reject) => waiters.push(() => reject(new Error("git gone"))));
    }
    const answer = gitAnswer(args);
    if (openGate) return answer;
    return new Promise((resolve) => waiters.push(() => resolve(answer)));
  };
  return () => {
    openGate = true;
    for (const wake of waiters.splice(0)) wake();
  };
}

function firstPaintCx(): TestCx {
  return {
    focus_handle: () => ({ focus() {} }),
    notify() {},
    spawn(fn) {
      this.task = fn(this);
    },
    timer: {
      after(_ms, fn) {
        fn();
      },
    },
  };
}

test.each([
  {
    name: "new",
    props: { action: "new", folder: "/home/u/repo" },
    typed: "my-branch",
    firstTexts: [
      "New worktree of repo",
      "A new space on a checkout in ~/.herdr/worktrees/repo/.",
      "A branch that exists is checked out; a new one starts from here.",
      "esc close",
    ],
    afterTexts: ["↵ create · esc cancel"],
    visibleBranches: [] as string[],
  },
  {
    name: "open",
    props: { action: "open", folder: "/home/u/repo" },
    typed: "feat",
    firstTexts: [
      "Open worktree of repo",
      "~/u/repo",
      "worktree--checkout-list",
      "0 checkouts",
      "↵ open · esc close",
    ],
    afterTexts: ["1/3 checkouts"],
    visibleBranches: ["feat"],
  },
  {
    name: "switch",
    props: { action: "switch", folder: "/home/u/repo" },
    typed: "feat",
    firstTexts: [
      "Checkout branch in repo",
      "Moves ~/u/repo to the branch you pick.",
      "worktree--branch-list",
      "0 branches",
      "↵ checkout · esc close",
    ],
    afterTexts: ["1/3 branches"],
    visibleBranches: ["feat"],
  },
])("first paint is complete before repo data resolves: $name", async (row) => {
  const release = gatedGit();
  host.props = () => row.props;
  host.spaces = () => [];
  const cx = firstPaintCx();
  const view = new Worktree();
  view.init({}, asContext(cx));
  const first = JSON.stringify(recOf(view.render(asContext(cx))));
  assert.match(first, /Input\.new/, `${row.name} first paint has no input: ${first}`);
  for (const text of row.firstTexts)
    assert.ok(first.includes(text), `${row.name} first paint missing ${text}: ${first}`);
  assert.ok(!first.includes("…"), `${row.name} first paint shows ellipsis: ${first}`);
  view.text = row.typed;
  release();
  await cx.task;
  assert.equal(view.text, row.typed, `${row.name} load clobbered typed input`);
  assert.deepEqual(
    view.visible().map((entry) => entry.branch),
    row.visibleBranches,
    `${row.name} load did not fill rows`,
  );
  const after = JSON.stringify(recOf(view.render(asContext(cx))));
  assert.match(after, /Input\.new/, `${row.name} lost its input after load: ${after}`);
  for (const text of row.afterTexts)
    assert.ok(after.includes(text), `${row.name} after load missing ${text}: ${after}`);
});

test("async load failure keeps the new form visible with its error", async () => {
  const release = gatedGit(true);
  host.props = () => ({ action: "new", folder: "/home/u/repo" });
  host.spaces = () => [];
  const cx = firstPaintCx();
  const view = new Worktree();
  view.init({}, asContext(cx));
  view.text = "feat-wip";
  const first = JSON.stringify(recOf(view.render(asContext(cx))));
  assert.match(first, /Input\.new/);
  assert.ok(first.includes("New worktree of repo"), first);
  release();
  await cx.task;
  assert.equal(view.text, "feat-wip");
  assert.equal(view.repo, null);
  assert.match(view.error, /git gone/);
  const after = JSON.stringify(recOf(view.render(asContext(cx))));
  assert.match(after, /Input\.new/);
  assert.ok(after.includes("git gone"), after);
  assert.ok(after.includes("is not in a git repository."), after);
  assert.ok(after.includes("esc close"), after);
});

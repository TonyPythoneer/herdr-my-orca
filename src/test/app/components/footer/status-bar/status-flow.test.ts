import {
  BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY,
  BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY,
} from "@/settings/definitions/bottom-status-bar-state";
import { UsagePopover } from "@/app/components/footer/status-bar/usage-popover";
import { watchUsageFolders } from "@/app/services/usage/usage-sources";
import UsageGroupedPools from "@/app/components/footer/status-bar/UsageGroupedPools.herdr";
import UsageOverflowChip from "@/app/components/footer/status-bar/UsageOverflowChip.herdr";
import { HERDR__COMMAND_ID } from "@/settings/definitions/herdr-commands";
import {
  BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX,
  BOTTOM_STATUS_BAR__REFRESH_USAGE_TOOLTIP_ID,
} from "@/settings/definitions/ui-ids/bottom-status-bar-ids";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { recordedElement } from "@/test/stubs/gpui-recording";
import Status, { type Cx } from "@/app/components/footer/status-bar/StatusBarButton.herdr";
import { FOLLOW_STATE_KEY, type Checkout, type Move } from "@/app/apis/system/git/wt-follow";
import {
  bucket,
  fakeCx,
  handler,
  reading,
  resetHost,
  treeOf,
  world,
  type TestSpace,
} from "@/test/app/components/footer/status-bar/host";

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit(),
);
vi.mock("@/test/stubs/gpui-base.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiBase(),
);
vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr(),
);

beforeEach(() => {
  vi.stubGlobal("window", { paint_path: () => recordedElement("tooltip-arrow") });
});
afterEach(() => vi.unstubAllGlobals());

const checkout = (top: string, linked = false): Checkout => ({
  top,
  gitdir: linked ? "/repo/.git/worktrees/wt" : "/repo/.git",
  common: "/repo/.git",
  branch: "feat",
});

const gitOutput = (path: string) =>
  [path, path === "/wt" ? "/repo/.git/worktrees/wt" : "/repo/.git", "/repo/.git", "feat"].join(
    "\n",
  );

const renderStatus = (view: Status): string => {
  world.shared[BOTTOM_STATUS_BAR__USAGE_SNAPSHOT_KEY] = view.usage.readings;
  return treeOf(view.render());
};

test("refresh command, folder watch and timers use the callback context", async () => {
  resetHost();
  const view = new Status();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const timers: Array<[number, (cx: Cx) => unknown]> = [];
  const refresh: unknown[][] = [];
  const cx = fakeCx({
    spawn: (job) => jobs.push(job),
    timer: { every: (ms, fn) => timers.push([ms, fn]) },
  });
  const event = fakeCx();
  view.usage.refreshUsage = (...args) => {
    refresh.push(args);
  };
  view.init({}, cx);
  await jobs[0](cx);
  let watches = 0;
  world.watch = async () => {
    if (watches++) throw Error("closed");
    return [];
  };
  await jobs[3](event);
  const commands = ["unrelated", "refresh"];
  world.nextCommand = async () => {
    const next = commands.shift();
    if (next === undefined) throw Error("closed");
    return next;
  };
  const commandLoop = jobs.find((job) => job.toString().includes("nextCommand"));
  assert.ok(commandLoop);
  await assert.rejects(Promise.resolve(commandLoop(event)), /closed/);
  const fallbackRefreshTimer = timers.find(([ms]) => ms === 30_000);
  assert.ok(fallbackRefreshTimer);
  fallbackRefreshTimer[1](event);
  assert.deepEqual(refresh, [
    [cx, undefined],
    [event, undefined],
    [event, true],
    [event, undefined],
  ]);
});

test("follow poll finds the linked checkout and moves the pane in command order", async () => {
  resetHost();
  const view = new Status();
  const source = { id: "src", active: true, folder: "/repo", tabs: [{ id: "one" }] };
  const target = { id: "dst", folder: "/wt", active: false, tabs: [{ id: "two" }] };
  world.spaces = [source, target];
  const pane = { terminal: "term", tab: "one", program: { agent: true, name: "OMP" } };
  world.panes = [pane];
  world.exec = async (_command, args) => ({ code: 0, stdout: gitOutput(args[1]), stderr: "" });
  world.onRun = (command) => {
    if (command === "space.select") {
      source.active = false;
      target.active = true;
    }
    if (command === "terminal.park") world.panes = [];
    if (command === "terminal.keep") world.panes = [{ ...pane, tab: "two" }];
  };
  const jobs: Array<(cx: Cx) => unknown> = [];
  view.worktreeFollow.tick(
    fakeCx({ spawn: (job) => jobs.push(job), sleep: () => assert.fail("unexpected wait") }),
  );
  const [job] = jobs;
  assert.ok(job);
  await job(fakeCx({ sleep: () => assert.fail("unexpected wait") }));
  assert.deepEqual(
    world.runs.map(([command]) => command),
    ["tab.new", "space.select", "terminal.park", "terminal.keep", "tab.rename"],
  );
  assert.equal(view.worktreeFollow.busy, false);
});

test("status bar formats pending, detail, error and tightest quota chips", () => {
  resetHost();
  const view = new Status();
  view.usage.readings = null;
  assert.match(renderStatus(view), /···/);
  view.usage.readings = [
    reading({
      detail: true,
      provider: "codex",
      buckets: [bucket({ usedPercent: 4, label: "5h" })],
    }),
    reading({ detail: true, provider: "opencode", text: "12k tokens" }),
    reading({ provider: "unknown", buckets: [bucket({ usedPercent: 92, windowMinutes: 300 })] }),
    reading({ provider: "omp", status: "error", label: "unavailable" }),
  ];
  const bar = renderStatus(view);
  for (const label of ["4%", "12k tokens", "92%", "unavailable"])
    assert.ok(bar.includes(label), label);
  assert.match(bar, /"role",\["image"\]/);
});

type MoveFixture = ReturnType<typeof moveFixture>;

function moveFixture() {
  resetHost();
  const source = { id: "src", active: true, folder: "/repo", tabs: [{ id: "one" }] };
  const spaces: TestSpace[] = [source];
  world.spaces = spaces;
  const pane = { terminal: "term", tab: "one", program: { agent: true, name: "OMP" } };
  world.panes = [pane];
  const move: Move = {
    terminal: "term",
    app: "OMP",
    to: "/wt",
    branch: "feat",
    from: {
      space: "src",
      folder: "/repo",
      tab: "one",
      active: false,
      tabName: "Named",
      onlyTerminal: true,
    },
  };
  const known = [{ ...source, checkout: checkout("/repo") }];
  return {
    source,
    spaces,
    pane,
    move,
    known,
    cx: fakeCx({ sleep: async () => {} }),
    shared: world.shared,
    runs: world.runs,
    notices: world.notices,
  };
}

test("followMove opens the worktree's space, moves the tab, drops the spare shell and restores the selection", async () => {
  const { source, spaces, pane, move, known, cx, shared, runs, notices }: MoveFixture =
    moveFixture();
  const target = { id: "dst", folder: "/wt", tabs: [{ id: "shell" }] };
  world.onRun = (command, args) => {
    if (command === "space.new") spaces.push(target);
    if (command === "space.select") for (const s of spaces) s.active = s.id === args?.id;
    if (command === "terminal.park") world.panes = [];
    if (command === "terminal.keep") {
      target.tabs.push({ id: "landed" });
      world.panes = [{ ...pane, tab: "landed" }];
    }
  };
  await new Status().worktreeFollow.move(move, known, cx);
  assert.deepEqual(runs, [
    ["space.new", { folder: "/wt", focus: false }],
    ["tab.new", { space: "src", folder: "/repo", focus: false }],
    ["space.select", { id: "dst" }],
    ["terminal.park", { terminal: "term" }],
    ["terminal.keep", { terminal: "term", place: "tab" }],
    ["tab.rename", { id: "landed", name: "Named" }],
    ["tab.close", { id: "shell" }],
    ["space.select", { id: "src" }],
  ]);
  assert.deepEqual(shared[FOLLOW_STATE_KEY], { term: "/wt" });
  assert.deepEqual(notices, [
    { title: "OMP is in feat", body: "Its tab moved to /wt.", level: "success" },
  ]);
  assert.equal(source.active, true);
});

test("followMove keeps a string moved-state as its spread characters, as legacy did", async () => {
  const { spaces, pane, move, known, cx, shared } = moveFixture();
  world.shared[FOLLOW_STATE_KEY] = "ab";
  const target = { id: "dst", folder: "/wt", tabs: [{ id: "landed" }] };
  spaces.push(target);
  world.onRun = (command) => {
    if (command === "terminal.park") world.panes = [];
    if (command === "terminal.keep") world.panes = [{ ...pane, tab: "landed" }];
  };
  await new Status().worktreeFollow.move(
    move,
    [...known, { ...target, checkout: checkout("/wt", true) }],
    cx,
  );
  assert.deepEqual(shared[FOLLOW_STATE_KEY], { 0: "a", 1: "b", term: "/wt" });
});

test("followMove gives up quietly when the space never appears and warns when the pane is lost", async () => {
  const first = moveFixture();
  await new Status().worktreeFollow.move(first.move, first.known, first.cx);
  assert.deepEqual(
    world.runs.map(([command]) => command),
    ["space.new"],
  );
  assert.equal(world.notices.length, 0);

  const lost = moveFixture();
  const target = { id: "dst", folder: "/wt", active: false, tabs: [] };
  lost.known.push({ ...target, checkout: checkout("/wt", true) });
  lost.spaces.push(target);
  world.onRun = (command, args) => {
    if (command === "space.select") for (const s of lost.spaces) s.active = s.id === args?.id;
    if (command === "terminal.park") world.panes = [];
  };
  await new Status().worktreeFollow.move(lost.move, lost.known, lost.cx);
  assert.deepEqual(
    world.runs.map(([command]) => command),
    ["tab.new", "space.select", "terminal.park", "terminal.keep"],
  );
  assert.deepEqual(lost.shared, {});
  assert.equal(world.notices[0].title, "OMP lost its pane");
  assert.equal(world.notices[0].level, "error");
});

test("local usage publishes before extended providers and a forced refresh queues once", async () => {
  resetHost();
  const view = new Status();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const scripts: string[] = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  world.knownAgents = async () => [
    { installed: true, run: ["claude"] },
    { installed: false, run: ["codex"] },
  ];
  world.exec = async (command, args) => {
    if (command === "sh") scripts.push(args[1]);
    return {
      code: 0,
      stdout: command === "sh" ? '{"live":{"five_hour":{"used_percentage":42}}}' : "",
      stderr: "",
    };
  };
  view.usage.refreshUsage(cx);
  view.usage.refreshUsage(cx, true);
  view.usage.refreshUsage(cx, true);
  assert.equal(jobs.length, 2);
  await jobs[1](cx);
  assert.deepEqual(
    view.usage.readings?.map((r) => r.provider),
    ["claude"],
  );
  assert.equal(view.usage.readings?.[0].buckets[0].usedPercent, 42);
  assert.equal(jobs.length, 2);
  assert.equal(view.usage.isRefreshing, false);
  assert.equal(scripts.length, 1);
  view.usage.refreshUsage(cx);
  assert.equal(jobs.length, 2, "events inside the two-second floor are skipped");
  await jobs[0](cx);
  assert.deepEqual(
    view.usage.readings?.map((r) => r.provider),
    ["claude", "antigravity"],
  );
});

test("the bar draws core-update and host segments from the app model", () => {
  resetHost();
  const view = new Status();
  view.usage.readings = [];
  world.machines = [
    { name: "a", layout: "ready" },
    { name: "b", layout: "ready" },
  ];
  world.updates = { core: { updating: true }, app: { ready: true } };
  const bar = renderStatus(view);
  for (const part of ["bottom-status-bar--core-updating-segment", "2 hosts"])
    assert.ok(bar.includes(part), part);
  const tooltipIds = (tree: string) =>
    tree.match(new RegExp(`${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}[\\w-]+`, "g"));
  assert.ok(tooltipIds(bar)?.length);
  assert.deepEqual(tooltipIds(renderStatus(view)), tooltipIds(bar));
  world.updates = { core: { error: "x" }, app: {} };
  world.machines = [{ name: "a", layout: "loading" }];
  const second = renderStatus(view);
  for (const part of ["1 server update failed"]) assert.ok(second.includes(part), part);
  assert.ok(!second.includes("host"));
});

test("reset times read as minutes, hours with minutes, or days with hours", () => {
  resetHost();
  const view = new Status();
  const at = (seconds: number) => new Date(Date.now() + seconds * 1000).toISOString();
  view.usage.readings = [
    reading({
      provider: "claude",
      detail: true,
      buckets: [
        bucket({ usedPercent: 1, label: "5h", resetTime: at(1830) }),
        bucket({ usedPercent: 2, label: "wk", resetTime: at(7230) }),
        bucket({ usedPercent: 3, label: "5h", resetTime: at(90030) }),
        bucket({ usedPercent: 4, label: "wk", resetTime: at(-50) }),
      ],
    }),
  ];
  const bar = renderStatus(view);
  for (const text of ["30m", "2h 0m", "1d 1h", "0m"]) assert.ok(bar.includes(`["${text}"]`), text);
});

test("an invalid usage reset time does not render NaN", () => {
  resetHost();
  const view = new Status();
  view.usage.readings = [
    reading({
      provider: "claude",
      detail: true,
      buckets: [bucket({ usedPercent: 42, label: "5h", resetTime: "not a date" })],
    }),
  ];
  const bar = renderStatus(view);
  assert.match(bar, /42%/);
  assert.doesNotMatch(bar, /NaN/);
});

test("agent CWD uses the native pane value and queries core only for missing values", async () => {
  resetHost();
  const result = await new Status().worktreeFollow.agentCwds([
    { terminal: "native", cwd: "/native" },
    { terminal: "fallback", cwd: null },
  ]);
  assert.deepEqual(result, { native: "/native", fallback: "/wt" });
});

test("a non-string foreground cwd is kept as the legacy ?? null value", async () => {
  resetHost({
    hc: async () => ({ code: 0, stdout: JSON.stringify({ foreground: { cwd: 7 } }), stderr: "" }),
  });
  const result = await new Status().worktreeFollow.agentCwds([{ terminal: "t", cwd: null }]);
  assert.deepEqual(result, { t: 7 });
});

test("known spaces reuse already probed folders and skip remote folders", async () => {
  resetHost();
  const view = new Status();
  const calls: string[] = [];
  view.worktreeFollow.checkout = async (folder) => {
    calls.push(folder);
    return checkout(folder);
  };
  const snapshot = [
    { id: "a", folder: "/already" },
    { id: "b", folder: "/new" },
    { id: "c", folder: "/new" },
    { id: "d", folder: "/remote", machine: "remote" },
  ];
  const known = await view.worktreeFollow.knownSpaces(
    snapshot,
    new Map([["/already", checkout("/already")]]),
  );
  assert.deepEqual(calls, ["/new"]);
  assert.deepEqual(
    known.map((s) => s.checkout?.top ?? null),
    ["/already", "/new", "/new", null],
  );
});

test("performance contract: native CWD, subprocess budget and worktree cache hits", async () => {
  resetHost();
  const view = new Status();
  view.worktreeFollow.checkouts = new Map();
  let subprocesses = 0;
  world.exec = async (_command, args) => {
    subprocesses++;
    const path = args[1];
    return {
      code: 0,
      stdout: [path, path + "/.git", path + "/.git", "main"].join("\n"),
      stderr: "",
    };
  };
  const snapshot = Array.from({ length: 20 }, (_, i) => ({ id: String(i), folder: "/fixture" }));
  await view.worktreeFollow.knownSpaces(snapshot);
  const cold = subprocesses;
  await view.worktreeFollow.knownSpaces(snapshot);
  const warm = subprocesses - cold;
  assert.equal(cold, 1);
  assert.equal(warm, 0);
  const panes = Array.from({ length: 20 }, (_, i) => ({ terminal: String(i), cwd: "/fixture" }));
  const hcBefore = world.hcCalls;
  const cwds = await view.worktreeFollow.agentCwds(panes);
  const cliFallbacks = world.hcCalls - hcBefore;
  assert.equal(Object.keys(cwds).length, 20);
  assert.equal(cliFallbacks, 0);
  console.log(
    "PERF_CONTRACT " +
      JSON.stringify({
        id: "status.refresh",
        scope: "host stub",
        workspaces: 20,
        cold_subprocesses: cold,
        warm_subprocesses: warm,
        cache_lookup_count: 1,
        cache_hit_count: 1,
        cache_hit_rate: 1,
        native_cwd_count: 20,
        cli_fallbacks: cliFallbacks,
      }),
  );
});

test("the refresh button and core segment run their commands when clicked", () => {
  resetHost();
  const view = new Status();
  view.usage.readings = [
    reading({ provider: "claude", buckets: [bucket({ usedPercent: 40, windowMinutes: 300 })] }),
  ];
  world.updates = { core: { updating: true }, app: { ready: true } };
  const idle = treeOf(view.render());
  assert.ok(idle.includes(BOTTOM_STATUS_BAR__REFRESH_USAGE_TOOLTIP_ID));
  assert.ok(idle.includes("Refresh usage data"));
  assert.ok(idle.includes("tooltip-arrow"));

  const spawned: Array<(cx: Cx) => unknown> = [];
  const refresh = handler("on_click", "bottom-status-bar--refresh-usage-button");
  assert.ok(refresh);
  refresh({}, fakeCx({ spawn: (job) => spawned.push(job) }));
  assert.equal(view.usage.isRefreshing, true);
  assert.equal(spawned.length, 2);
  const pending = treeOf(view.render());
  const refreshStart = pending.indexOf('"bottom-status-bar--refresh-usage-button"');
  const refreshEnd = pending.indexOf('["content",', refreshStart);
  assert.ok(refreshStart >= 0 && refreshEnd > refreshStart);
  const refreshButton = pending.slice(refreshStart, refreshEnd);
  assert.match(refreshButton, /"spin"/);
  assert.doesNotMatch(refreshButton, /\["bg",\["#f0f0f0"\]\]/);

  const updates = handler("on_click", "bottom-status-bar--core-updating-segment");
  assert.ok(updates);
  updates();
  assert.deepEqual(world.runs.at(-1), ["app.settings", { section: "updates" }]);
});

test("a theme token is passed through unchanged, and a missing token stays undefined", () => {
  resetHost({
    theme: {
      surface: "red",
      border: "#010101",
      raised: "#020202",
      hover: "#030303",
      foreground: "#040404",
      muted: "#050505",
      blocked: "#060606",
      done: "#070707",
    },
  });
  const view = new Status();
  view.usage.readings = [];
  const bar = renderStatus(view);
  assert.ok(bar.includes('["bg",["red"]]'));
  assert.ok(bar.includes('["#040404"]'));

  resetHost({ theme: { foreground: "#040404" } });
  const missing = treeOf(new Status().render());
  assert.ok(!missing.includes('["bg",[null]]'));
});

test.for([
  {
    fields: { label: "Session label", name: "Bucket name", window: "Daily" },
    expected: "Session label",
  },
  { fields: { name: "Bucket name", window: "Daily" }, expected: "Bucket name" },
  { fields: { window: "Daily" }, expected: "Daily" },
  { fields: {}, expected: "" },
])(
  "renders a usage percentage with a valid string for bucket text ($expected)",
  ({ fields, expected }) => {
    resetHost();
    const view = new Status();
    view.usage.readings = [
      reading({
        provider: "claude",
        detail: true,
        buckets: [bucket({ usedPercent: 5, ...fields })],
      }),
    ];
    const bar = renderStatus(view);
    assert.ok(bar.includes('["child",["5%"]]'));
    assert.ok(bar.includes(`["child",[${JSON.stringify(expected)}]]`));
    assert.ok(!bar.includes('["child",[null]]'));
  },
);

test("follow ticks do nothing without an agent pane or while a poll is in flight", () => {
  resetHost();
  const view = new Status();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  world.panes = [{ terminal: "shell", tab: "one", program: { agent: false } }];
  view.worktreeFollow.tick(cx);
  assert.equal(jobs.length, 0);
  world.panes = [{ terminal: "t", tab: "one", program: { agent: true, name: "OMP" } }];
  view.worktreeFollow.tick(cx);
  view.worktreeFollow.tick(cx);
  assert.equal(jobs.length, 1);
});

test("a folder watch that closes or has no folder leaves the timer to refresh", async () => {
  resetHost();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const refreshed: number[] = [];
  const stop = watchUsageFolders(fakeCx({ spawn: (job) => jobs.push(job) }), () =>
    refreshed.push(1),
  );
  assert.equal(jobs.length, 3);
  await jobs[0](fakeCx());
  assert.deepEqual(refreshed, []);
  stop();
});

test("the Antigravity error chip is hidden and a plain provider gets its letter", () => {
  resetHost();
  const view = new Status();
  view.usage.readings = [
    reading({ provider: "antigravity", status: "error", label: "Refresh failed" }),
    reading({ provider: "zeta", status: "error", label: "boom" }),
  ];
  const bar = renderStatus(view);
  assert.ok(!bar.includes("Refresh failed"));
  assert.ok(bar.includes('["Z"]'));
  assert.ok(bar.includes("boom"));
});

test.each([
  ["loading", { rowState: "loading", label: "" }, "···"],
  ["unavailable", { status: "unavailable", label: "" }, "--"],
  ["error", { status: "error", label: "Refresh failed" }, "Refresh failed"],
] as const)("usage row renders %s state", (_state, value, expected) => {
  resetHost();
  const view = new Status();
  view.usage.readings = [reading({ provider: "claude", ...value })];
  assert.ok(renderStatus(view).includes(expected));
});

test("Antigravity groups and collapsed providers retain accessible names without hover text", () => {
  resetHost();
  const pools = reading({
    provider: "antigravity",
    buckets: [
      bucket({ group: "Gemini models", label: "5h", windowMinutes: 300, usedPercent: 20 }),
      bucket({ group: "Flash models", label: "wk", windowMinutes: 10_080, usedPercent: 60 }),
    ],
  });
  const groupTree = treeOf(UsageGroupedPools({ reading: pools, remaining: false }));
  assert.ok(groupTree.includes("Gemini"));
  assert.ok(groupTree.includes("Flash"));
  const overflowTree = treeOf(
    UsageOverflowChip({
      hidden: [
        reading({ provider: "claude", buckets: [bucket({ windowMinutes: 300, usedPercent: 88 })] }),
      ],
    }),
  );
  assert.ok(overflowTree.includes("+1"));
  assert.match(overflowTree, /\["accessibility_label",\["Claude Code"\]\]/);
  assert.doesNotMatch(overflowTree, /HoverCard|tooltip/);
});

test("the usage cluster reads Used only when a chip shows a number", () => {
  resetHost();
  const view = new Status();
  view.usage.readings = [];
  assert.ok(!renderStatus(view).includes("Used"));
  view.usage.readings = [
    reading({ provider: "claude", buckets: [bucket({ usedPercent: 9, windowMinutes: 300 })] }),
  ];
  assert.ok(renderStatus(view).includes("Used"));
});

test("empty usage offers setup with Orca copy, keyboard labels, and an instant hover card", () => {
  resetHost();
  const view = new Status();
  view.usage.readings = [];
  const tree = renderStatus(view);
  for (const copy of [
    "Configure usage tracking",
    "Agent usage limits",
    "Connect your AI provider accounts to see their usage in real time.",
    "Supports:",
    "Claude",
    "OpenAI",
    "OpenCode",
    "Connect an account",
    "Hide from status bar",
  ])
    assert.ok(tree.includes(copy), copy);
  assert.ok(tree.includes(JSON.stringify(["open_delay", [0]])));
  assert.ok(tree.includes(JSON.stringify(["close_delay", [0]])));
  assert.ok(tree.includes("260"));

  const connect = handler(
    "on_click",
    `${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}usage-empty-connect`,
  );
  assert.ok(connect);
  connect();
  assert.deepEqual(world.runs.at(-1), [
    HERDR__COMMAND_ID.layoutShow,
    { id: "agent-settings-page" },
  ]);
});

test("a chip omits hover text and an unlabeled quota has no empty suffix", () => {
  resetHost();
  const view = new Status();
  view.usage.readings = [
    reading({ provider: "cursor", detail: true, text: "1 req", tooltip: "tip" }),
    reading({ provider: "claude", buckets: [bucket({ usedPercent: 7 })] }),
  ];
  const bar = renderStatus(view);
  assert.equal(bar.match(/"n":"HoverCard"/g)?.length, 1);
  assert.ok(bar.includes(BOTTOM_STATUS_BAR__REFRESH_USAGE_TOOLTIP_ID));
  assert.doesNotMatch(bar, /\["tooltip",/);
  assert.ok(bar.includes('["7%"]'));
  assert.ok(!bar.includes('["7% "]'));
});

test("the usage chips sort by roster rank", () => {
  resetHost();
  const view = new Status();
  view.usage.readings = [
    reading({ provider: "cursor", buckets: [bucket({ usedPercent: 1, windowMinutes: 300 })] }),
    reading({ provider: "claude", buckets: [bucket({ usedPercent: 2, windowMinutes: 300 })] }),
  ];
  const bar = renderStatus(view);
  assert.ok(bar.indexOf("2%") < bar.indexOf("1%"));
});

test("a failed agent list probes every CLI, and the refresh icon spins while a refresh runs", async () => {
  resetHost();
  const view = new Status();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const probed: string[] = [];
  world.knownAgents = async () => {
    throw Error("no agent list");
  };
  world.exec = async (command, args) => {
    if (command === "sh")
      probed.push(
        args[1].includes(".codex") ? "codex" : args[1].includes("opencode") ? "opencode" : "claude",
      );
    return { code: 1, stdout: "", stderr: "" };
  };
  view.usage.refreshUsage(fakeCx({ spawn: (job) => jobs.push(job) }), true);
  await jobs[1](fakeCx());
  assert.deepEqual(probed, ["claude", "codex", "opencode", "codex"]);
  assert.equal(view.usage.isRefreshing, false);

  view.usage.isRefreshing = true;
  view.usage.readings = [
    reading({ provider: "claude", buckets: [bucket({ usedPercent: 40, windowMinutes: 300 })] }),
  ];
  assert.ok(renderStatus(view).includes('["spin",[1000]]'));
});

test("closing status polling cancels pending watches and suppresses late refresh callbacks", async () => {
  resetHost();
  const view = new Status();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const timers: Array<(cx: Cx) => unknown> = [];
  const refreshed: unknown[][] = [];
  const releases: Array<() => void> = [];
  let cancelled = 0;
  let timersCancelled = 0;
  world.watch = () => {
    const promise = new Promise<string[]>((resolve) => releases.push(() => resolve([])));
    return Object.assign(promise, {
      cancel: () => {
        cancelled++;
      },
    });
  };
  const cx = fakeCx({
    spawn: (job) => jobs.push(job),
    timer: {
      every: (_ms, fn) => {
        timers.push(fn);
        return { cancel: () => timersCancelled++ };
      },
    },
  });
  view.usage.refreshUsage = (...args) => {
    refreshed.push(args);
  };
  view.init({}, cx);
  await jobs[0](cx);
  const watches = jobs.slice(3, 6).map((job) => job(cx));
  assert.ok(releases.length > 0);
  view.close();
  view.close();
  assert.equal(cancelled, releases.length);
  assert.equal(timersCancelled, 3);
  for (const release of releases) release();
  await Promise.all(watches);
  for (const tick of timers) tick(cx);
  assert.deepEqual(refreshed, [[cx, undefined]]);
});

test("closing worktree follow prevents stale polling from moving a terminal", async () => {
  resetHost();
  const view = new Status();
  world.spaces = [
    { id: "src", active: true, folder: "/repo", tabs: [{ id: "one" }] },
    { id: "dst", folder: "/wt", tabs: [{ id: "two" }] },
  ];
  world.panes = [{ terminal: "term", tab: "one", cwd: "/wt", program: { agent: true } }];
  world.exec = async (_command, args) => ({ code: 0, stdout: gitOutput(args[1]), stderr: "" });
  const jobs: Array<(cx: Cx) => unknown> = [];
  let cancelled = 0;
  const cx = fakeCx({
    spawn: (job) => jobs.push(job),
    timer: { every: () => ({ cancel: () => cancelled++ }) },
  });
  view.worktreeFollow.start(cx);
  view.worktreeFollow.tick(cx);
  view.close();
  await jobs[0](cx);
  view.worktreeFollow.tick(cx);
  assert.equal(jobs.length, 1);
  assert.equal(cancelled, 1);
  assert.deepEqual(world.runs, []);
});

test("closed usage coordinator cannot start another refresh from a stale control", () => {
  resetHost();
  const view = new Status();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  view.close();
  view.usage.refreshUsage(cx, true);
  assert.equal(jobs.length, 0);
});

test("a read started before reset synchronization cannot overwrite the new weekly percentage", async () => {
  resetHost();
  const status = new Status();
  const jobs: Array<(cx: Cx) => unknown> = [];
  const cx = fakeCx({ spawn: (job) => jobs.push(job) });
  world.knownAgents = async () => [{ installed: true, run: ["codex"] }];
  world.exec = async () => ({
    code: 0,
    stdout: '{"secondary":{"window_minutes":10080,"used_percent":85}}',
    stderr: "",
  });
  status.init(undefined, cx);
  await jobs[0](cx);
  const localRead = jobs.find((job) => job.toString().includes("readLocalUsage"));
  const commandLoop = jobs.find((job) => job.toString().includes("nextCommand"));
  assert.ok(localRead);
  assert.ok(commandLoop);
  world.shared[BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY] = reading({
    provider: "codex",
    detail: true,
    buckets: [bucket({ windowMinutes: 10080, usedPercent: 0 })],
  });
  const commands = ["sync-codex-reset"];
  world.nextCommand = async () => {
    const command = commands.shift();
    if (command) return command;
    throw new Error("completed command test");
  };
  await assert.rejects(Promise.resolve(commandLoop(cx)), /completed command test/);
  assert.equal(status.usage.readings?.[0].buckets[0].usedPercent, 0);
  await localRead(cx);
  assert.equal(status.usage.readings?.[0].buckets[0].usedPercent, 0);
  assert.equal(world.shared[BOTTOM_STATUS_BAR__CODEX_RESET_SYNC_KEY], null);
});

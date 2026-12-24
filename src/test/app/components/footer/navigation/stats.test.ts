import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
  BOTTOM_NAVIGATION__STATS_BUTTON_ID,
  BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
} from "@/settings/definitions/ui-ids/bottom-navigation-ids";
import {
  USAGE_STATS__CHART_BAR_TAB_ID,
  USAGE_STATS__CHART_ID,
  USAGE_STATS__CHART_LINE_TAB_ID,
  USAGE_STATS__KEYBOARD_FOCUS_TARGET_ID,
  USAGE_STATS__PAGE_ID,
  USAGE_STATS__RANGE_OPTION_ID_PREFIX,
  USAGE_STATS__RANGE_TABS_ID,
  USAGE_STATS__REFRESH_BUTTON_ID,
  USAGE_STATS__SCROLL_ID,
} from "@/settings/definitions/ui-ids/usage-stats-ids";
import {
  USAGE_STATS__FREEBUFF_KEY,
  USAGE_STATS__OVERLAY_KEY,
  USAGE_STATS__RAIL_KEY,
  USAGE_STATS__SCOPE_KEY,
} from "@/settings/definitions/usage-stats-storage";
import {
  PRODUCT_ASSET__USAGE_STATS_BAR_CHART_SVG,
  PRODUCT_ASSET__USAGE_STATS_LINE_CHART_SVG,
} from "@/settings/definitions/product-assets";
import {
  USAGE_STATS__TOOLTIP_ROW_HEIGHT_PX,
  USAGE_STATS__TOOLTIP_SHARE_WIDTH_PX,
  USAGE_STATS__TOOLTIP_TOKENS_WIDTH_PX,
  USAGE_STATS__TOTALS_GAP_PX,
  USAGE_STATS__TYPE_BAR_HEIGHT_PX,
} from "@/settings/ui-settings/usage-stats-layout";
import Navigation from "@/app/components/footer/navigation/Navigation.herdr";
import StatsDialog from "@/app/components/footer/navigation/StatsDialog.herdr";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
  type AgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { hostState, nodeOf, resetHostState } from "@/test/support/header-test-host";
import { byId, nodes, texts, type Rec } from "@/test/support/recording";

const scheduler = vi.hoisted(() => ({ starts: 0 }));
const usage = vi.hoisted(() => ({
  scans: [] as string[],
  checking: false,
  readFails: false,
  freebuff: true,
  peekStored: undefined as
    | { cache: unknown; text: string | null; freebuff: unknown; freebuffText: string | null }
    | undefined,
}));

vi.mock("@/test/stubs/gpui-kit.ts", async () => ({
  ...(await import("@/test/support/header-test-host")).gpuiKit(),
  PathBuilder: {
    fill: () => recordedElement("fill"),
    stroke: (width: number) => recordedElement("stroke", width),
  },
}));
vi.mock("@/test/stubs/gpui-base.ts", async () => ({
  ...(await import("@/test/support/header-test-host")).gpuiBase(),
  HoverCard: { new: (id: string) => recordedElement("HoverCard").id(id) },
  Popover: { new: (id: string) => recordedElement("Popover").id(id) },
}));
vi.mock("@/test/stubs/herdr.ts", async () => ({
  ...(await import("@/test/support/header-test-host")).herdr(),
  checking: () => usage.checking,
}));
vi.mock("@/app/components/footer/navigation/scheduler.js", () => ({
  startTaskRunner: () => {
    scheduler.starts++;
    return () => {};
  },
}));
vi.mock("@/app/apis/system/usage-stats-scan.js", () => {
  const hour = Math.floor(Date.now() / 3_600_000);
  const cache = {
    version: 1,
    files: {
      "/c": { sig: "1:1", agent: "claude", rows: [[hour, "claude-opus-5-5", "s1", 10, 80, 5, 5]] },
      "/x": { sig: "1:1", agent: "codex", rows: [[hour - 30, "gpt-6-luna", "r1", 20, 0, 0, 30]] },
    },
  };
  return {
    readUsageCache: async () => {
      if (usage.readFails) throw new Error("cache exploded");
      return {
        cache,
        text: "saved",
        freebuff: { version: 1, agent: "freebuff", exportedAt: 0, importSig: "", rows: [] },
        freebuffText: null,
      };
    },
    USAGE_STATS_HOME_PATH: "/home/app",
  };
});
vi.mock("@/app/services/usage/freebuff-palette", () => ({
  resolveFreebuffShown: async () => usage.freebuff,
}));
vi.mock("@/app/components/footer/navigation/usage-stats-refresh.js", () => ({
  defaultUsageAgents: () => [
    { key: "claude", name: "Claude Code", icon: null, tint: false },
    { key: "codex", name: "Codex", icon: null, tint: false },
    { key: "freebuff", name: "Freebuff", icon: null, tint: false },
  ],
  enabledUsageAgents: async () => [
    { key: "claude", name: "Claude Code", icon: null, tint: false },
    { key: "codex", name: "Codex", icon: null, tint: false },
    { key: "freebuff", name: "Freebuff", icon: null, tint: false },
  ],
  importFreebuff: async (stored?: unknown) => stored,
  peekUsageCache: () => usage.peekStored,
  refreshUsage: async (stored?: unknown, force?: boolean) => {
    usage.scans.push(stored ? (force ? "forced" : "dialog") : "bar");
    return stored;
  },
}));

type Node = Rec;

let runtime: AgentConfigRuntime;
let shared: Record<string, unknown>;
let overlays: { opened: unknown[]; closed: unknown[] };
let runs: unknown[];

const ids = (root: Node): string[] =>
  nodes(root).flatMap((node) =>
    node.c.filter(([method]) => method === "id").map(([, args]) => String(args[0])),
  );

const railRows = (): { key: string; label: string }[] =>
  (shared[USAGE_STATS__RAIL_KEY] ?? []) as { key: string; label: string }[];
const railKeys = (): string[] => railRows().map((row) => row.key);
const railLabel = (key: string): string | undefined =>
  railRows().find((row) => row.key === key)?.label;

function click(id: string): void {
  const handler = runtime.handlers.find(
    ([name, , owner]) => name === "on_click" && owner === id,
  )?.[1];
  assert.ok(handler, `missing click handler for ${id}`);
  handler({}, { notify() {}, spawn: (job: (cx: unknown) => unknown) => job({ notify() {} }) });
}

const callArg = (node: Node | undefined, method: string): unknown =>
  node?.c.find(([name]) => name === method)?.[1][0];
const hasCall = (node: Node | undefined, method: string): boolean =>
  Boolean(node?.c.some(([name]) => name === method));
function asDialog(): void {
  hostState.props = () => ({ overlay: "ov-1" });
}

async function openDialog(): Promise<InstanceType<typeof StatsDialog>> {
  asDialog();
  const view = new StatsDialog();
  const jobs: Array<(cx: unknown) => unknown> = [];
  view.init({}, { spawn: (job: (cx: unknown) => unknown) => jobs.push(job), notify() {} } as never);
  for (const job of jobs) await job({ notify() {} });
  return view;
}

function peekFixture() {
  const hour = Math.floor(Date.now() / 3_600_000);
  return {
    cache: {
      version: 1,
      files: {
        "/c": {
          sig: "1:1",
          agent: "claude",
          rows: [[hour, "claude-opus-5-5", "s1", 10, 80, 5, 5]],
        },
        "/x": { sig: "1:1", agent: "codex", rows: [[hour - 30, "gpt-6-luna", "r1", 20, 0, 0, 30]] },
      },
    },
    text: "saved",
    freebuff: { version: 1, agent: "freebuff", exportedAt: 0, importSig: "", rows: [] },
    freebuffText: null,
  };
}

function openDialogPending(): {
  dialog: InstanceType<typeof StatsDialog>;
  runJobs: () => Promise<void>;
} {
  asDialog();
  const view = new StatsDialog();
  const jobs: Array<(cx: unknown) => unknown> = [];
  view.init({}, { spawn: (job: (cx: unknown) => unknown) => jobs.push(job), notify() {} } as never);
  return {
    dialog: view,
    runJobs: async () => {
      for (const job of jobs) await job({ notify() {} });
      jobs.length = 0;
    },
  };
}

beforeEach(() => {
  vi.stubGlobal("window", {
    paint_path: (path: unknown, color: unknown) => recordedElement("path", path, color),
  });
  resetHostState();
  scheduler.starts = 0;
  usage.scans = [];
  usage.checking = false;
  usage.readFails = false;
  usage.freebuff = true;
  usage.peekStored = undefined;
  shared = {};
  overlays = { opened: [], closed: [] };
  runs = [];
  hostState.run = (command, args) => {
    runs.push([command, args]);
  };
  hostState.theme = () => ({
    surface: "#111111",
    border: "#222222",
    muted: "#333333",
    foreground: "#444444",
    background: "#555555",
    hover: "#666666",
    dim: "#777777",
    popover: "#888888",
    raised: "#999999",
    selected: "#aaaaaa",
  });
  hostState.layout = () => ({
    id: "root",
    children: [{ id: "main-content", active: "terminal-page" }],
  });
  hostState.shared = (key) => shared[key];
  hostState.setShared = (key, value) => (shared[key] = value);
  hostState.openOverlay = (spec) => (overlays.opened.push(spec), "ov-1");
  hostState.closeOverlay = (id) => overlays.closed.push(id);
  runtime = setAgentConfigRuntime({ key: "bottom-navigation", argv: [] });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
  resetHostState();
});

test("a throwing cache read still finishes loading and attempts a refresh", async () => {
  usage.peekStored = undefined;
  usage.readFails = true;
  const view = await openDialog();
  const rendered = texts(view.render() as never).join(" ");
  assert.ok(!rendered.includes("Reading saved usage"), rendered);
  assert.ok(usage.scans.includes("dialog"), usage.scans.join(","));
});

test("the Stats button sits between Agents and Tasks and opens the Usage page", () => {
  const order = ids(nodeOf(new Navigation().render())).filter((id) => id.endsWith("-button"));
  assert.deepEqual(order, [
    BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
    BOTTOM_NAVIGATION__STATS_BUTTON_ID,
    BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
    "bottom-navigation--settings-button",
    "bottom-navigation--help-button",
  ]);
  click(BOTTOM_NAVIGATION__STATS_BUTTON_ID);
  assert.deepEqual(runs, [["layout.select", { stack: "main-content", child: "usage-stats-page" }]]);
  assert.deepEqual(overlays.opened, []);
});

test.each([
  ["terminal-page", undefined],
  ["usage-stats-page", "#444444"],
] as const)("while %s is showing the Stats button background is %s", (page, bg) => {
  hostState.layout = () => ({
    id: "root",
    children: [{ id: "main-content", active: page }],
  });
  const root = nodeOf(new Navigation().render());
  const button = nodes(root).find((node) =>
    node.c.some(([m, args]) => m === "id" && args[0] === BOTTOM_NAVIGATION__STATS_BUTTON_ID),
  );
  assert.equal(button?.c.find(([m]) => m === "bg")?.[1][0], bg);
});

test("clicking the lit Stats button returns to the app page", () => {
  hostState.layout = () => ({
    id: "root",
    children: [{ id: "main-content", active: "usage-stats-page" }],
  });
  nodeOf(new Navigation().render());
  click(BOTTOM_NAVIGATION__STATS_BUTTON_ID);
  assert.deepEqual(runs, [["layout.select", { stack: "main-content", child: "welcome-page" }]]);
});

test("the bar clears a stale dialog id, starts the scheduler and a background scan", () => {
  shared[USAGE_STATS__OVERLAY_KEY] = "stale";
  new Navigation().init({}, { spawn() {}, notify() {} } as never);
  assert.equal(shared[USAGE_STATS__OVERLAY_KEY], null);
  assert.equal(scheduler.starts, 1);
  assert.deepEqual(usage.scans, ["bar"]);
});

test("herdr-app check starts no background scan", () => {
  usage.checking = true;
  new Navigation().init({}, { spawn() {}, notify() {} } as never);
  assert.deepEqual(usage.scans, []);
});

test("the page copy starts no scheduler and never publishes an overlay id", async () => {
  const dialog = await openDialog();
  assert.equal(scheduler.starts, 0);
  assert.equal(shared[USAGE_STATS__OVERLAY_KEY], undefined);
  assert.deepEqual(usage.scans, ["dialog"]);
  dialog.close();
  assert.equal(shared[USAGE_STATS__OVERLAY_KEY], undefined);
});

test.each([
  ["no peeked cache", false, "Reading saved usage…", "All providers, 0 (100.0%) · 0 sessions"],
  ["peeked cache", true, "Saved usage", "All providers, 150 (100.0%) · 2 sessions"],
] as const)(
  "with %s the first render shows totals and controls while the chart and ranking wait",
  async (_case, peeked, status, railTotals) => {
    if (peeked) usage.peekStored = peekFixture();
    const { dialog, runJobs } = openDialogPending();
    const firstTree = JSON.stringify(nodeOf(dialog.render()));
    const firstIds = ids(nodeOf(dialog.render()));
    for (const id of [
      USAGE_STATS__PAGE_ID,
      USAGE_STATS__SCROLL_ID,
      USAGE_STATS__RANGE_TABS_ID,
      USAGE_STATS__REFRESH_BUTTON_ID,
      USAGE_STATS__CHART_ID,
    ])
      assert.ok(firstIds.includes(id), id);
    assert.ok(firstTree.includes(status), status);
    assert.deepEqual(railKeys(), ["all"]);
    assert.equal(railLabel("all"), railTotals);
    assert.ok(firstTree.includes("Processed tokens"));
    assert.equal(firstTree.includes("cubic_bezier_to"), false);
    assert.equal(firstTree.includes("claude-opus-5-5"), false);
    assert.deepEqual(usage.scans, []);

    click(`${USAGE_STATS__RANGE_OPTION_ID_PREFIX}7d`);
    const switched = JSON.stringify(nodeOf(dialog.render()));
    assert.equal(railLabel("all"), railTotals);
    assert.equal(switched.includes("cubic_bezier_to"), false);

    await runJobs();
    const ready = JSON.stringify(nodeOf(dialog.render()));
    const readyIds = ids(nodeOf(dialog.render()));
    assert.ok(ready.includes("cubic_bezier_to"));
    assert.ok(ready.includes("claude-opus-5-5"));
    for (const id of [USAGE_STATS__CHART_LINE_TAB_ID, USAGE_STATS__CHART_BAR_TAB_ID])
      assert.ok(readyIds.includes(id), id);
    assert.deepEqual(railKeys(), ["all", "claude", "codex", "freebuff"]);
    assert.equal(railLabel("all"), "All providers, 150 (100.0%) · 2 sessions");
  },
);

test("the dialog shows the saved usage with stable control IDs and switches range and view", async () => {
  const dialog = await openDialog();
  const first = JSON.stringify(nodeOf(dialog.render()));
  assert.deepEqual(duplicateRecordedIds(nodeOf(dialog.render())), []);
  const shown = ids(nodeOf(dialog.render()));
  for (const id of [
    USAGE_STATS__CHART_ID,
    USAGE_STATS__CHART_LINE_TAB_ID,
    USAGE_STATS__CHART_BAR_TAB_ID,
    `${USAGE_STATS__RANGE_OPTION_ID_PREFIX}7d`,
    `${USAGE_STATS__RANGE_OPTION_ID_PREFIX}90d`,
  ])
    assert.ok(shown.includes(id), id);
  assert.deepEqual(railKeys(), ["all", "claude", "codex", "freebuff"]);
  assert.equal(railLabel("codex"), "Codex, 50 (33.3%) · 1 sessions");
  const scroll = nodes(nodeOf(dialog.render())).find((node) =>
    node.c.some(([m, args]) => m === "id" && args[0] === USAGE_STATS__SCROLL_ID),
  );
  assert.deepEqual(
    ["min_h", "overflow_y_scrollbar", "flex_1"].map((m) => scroll?.c.some(([name]) => name === m)),
    [true, true, true],
  );
  assert.equal(shown.includes(`${USAGE_STATS__RANGE_OPTION_ID_PREFIX}24h`), false);
  assert.equal(first.includes("Import Freebuff"), false);
  assert.equal(first.includes("usage-stats-freebuff-import.json"), false);
  assert.ok(first.includes("Updated"));
  assert.ok(first.includes("Next update"));
  assert.ok(first.includes("Daily processed tokens"));
  assert.ok(first.includes("claude-opus-5-5"));
  assert.ok(first.includes("Model ranking"));

  click(`${USAGE_STATS__RANGE_OPTION_ID_PREFIX}7d`);
  click(USAGE_STATS__CHART_BAR_TAB_ID);
  const after = JSON.stringify(nodeOf(dialog.render()));
  assert.ok(after.includes("Daily processed tokens"));
  assert.ok(after.includes("150 (100.0%)"));
  assert.ok(after.includes("100 (66.7%)"));
  assert.ok(after.includes("Stats (All)"));

  shared[USAGE_STATS__SCOPE_KEY] = "codex";
  const codexOnly = JSON.stringify(nodeOf(dialog.render()));
  assert.ok(codexOnly.includes("50 (100.0%)"));
  assert.equal(codexOnly.includes("claude-opus-5-5"), false);
  assert.ok(codexOnly.includes("Stats (Codex)"));
  assert.equal(codexOnly.includes("Stats (All)"), false);
});

test("a freebuff ledger published to shared state updates the open chart and rail", async () => {
  const { dialog, runJobs } = openDialogPending();
  await runJobs();
  const before = JSON.stringify(nodeOf(dialog.render()));
  assert.ok(before.includes("150 (100.0%)"));
  assert.equal(before.includes("500 (76.9%)"), false);

  const day = (daysAgo: number): number => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    date.setHours(0, 0, 0, 0);
    return Math.floor(date.getTime() / 3_600_000);
  };
  shared[USAGE_STATS__FREEBUFF_KEY] = {
    version: 1,
    agent: "freebuff",
    exportedAt: Date.now(),
    importSig: "manual-1",
    rows: [
      [day(0), "freebuff", "freebuff-today", 0, 0, 0, 300],
      [day(1), "freebuff", "freebuff-yesterday", 0, 0, 0, 200],
    ],
  };
  const after = JSON.stringify(nodeOf(dialog.render()));
  assert.ok(after.includes("650 (100.0%)"));
  assert.ok(after.includes("500 (76.9%)"));

  await runJobs();
  assert.equal(railLabel("freebuff"), "Freebuff, 500 (76.9%) · 2 sessions");
});

test("an open page redraws once when a freebuff ledger is imported", async () => {
  asDialog();
  const view = new StatsDialog();
  const timers: Array<(cx: unknown) => unknown> = [];
  view.init({}, {
    spawn() {},
    notify() {},
    timer: { every: (_ms: number, tick: (cx: unknown) => unknown) => timers.push(tick) },
  } as never);
  let redraws = 0;
  const tick = () => timers[1]({ notify: () => redraws++ });
  tick();
  assert.equal(redraws, 0);
  shared[USAGE_STATS__FREEBUFF_KEY] = {
    version: 1,
    agent: "freebuff",
    exportedAt: Date.now(),
    importSig: "manual-2",
    rows: [[Math.floor(Date.now() / 3_600_000), "freebuff", "freebuff-now", 0, 0, 0, 300]],
  };
  tick();
  tick();
  assert.equal(redraws, 1);
});

test("arrow keys move the provider selection through the rail", async () => {
  const dialog = await openDialog();
  nodeOf(dialog.render());
  const keyDown = (key: string): void => {
    const handler = runtime.handlers.find(
      ([name, , owner]) =>
        name === "on_key_down" && owner === USAGE_STATS__KEYBOARD_FOCUS_TARGET_ID,
    )?.[1];
    assert.ok(handler, "missing key handler for the focus target");
    handler({ key }, { notify() {}, stop_propagation() {} });
  };
  keyDown("down");
  assert.equal(shared[USAGE_STATS__SCOPE_KEY], "claude");
  const afterDown = JSON.stringify(nodeOf(dialog.render()));
  assert.ok(afterDown.includes("100 (100.0%)"));
  keyDown("up");
  keyDown("up");
  assert.equal(shared[USAGE_STATS__SCOPE_KEY], "freebuff");
  const wrapped = JSON.stringify(nodeOf(dialog.render()));
  assert.ok(wrapped.includes("0 (100.0%)"));
});

const bothInstalled = [
  { key: "claude", installed: true },
  { key: "codex", installed: true },
];

test.each([
  ["no inventory yet", undefined, ["Claude Code", "Codex", "Freebuff"]],
  [
    "Codex switched off",
    { disabled: ["codex"], agents: bothInstalled },
    ["Claude Code", "Freebuff"],
  ],
  ["both switched off", { disabled: ["claude", "codex"], agents: bothInstalled }, ["Freebuff"]],
  [
    "Codex not installed",
    {
      disabled: [],
      agents: [
        { key: "claude", installed: true },
        { key: "codex", installed: false },
      ],
    },
    ["Claude Code", "Freebuff"],
  ],
] as const)(
  "with %s the dialog shows only enabled, installed agents",
  async (_case, inventory, names) => {
    if (inventory) shared["agent-manager.inventory"] = inventory;
    const dialog = await openDialog();
    const tree = JSON.stringify(nodeOf(dialog.render()));
    const keyByName: Record<string, string> = {
      "Claude Code": "claude",
      Codex: "codex",
      Freebuff: "freebuff",
    };
    assert.deepEqual(railKeys(), ["all", ...names.map((name) => keyByName[name])]);
    assert.equal(tree.includes("gpt-6-luna"), names.includes("Codex"));
    assert.equal(tree.includes("claude-opus-5-5"), names.includes("Claude Code"));
    assert.equal(tree.includes("Daily processed tokens"), names.length > 0);
  },
);

test("a Freebuff that is not installed and enabled is absent from the dialog", async () => {
  usage.freebuff = false;
  const dialog = await openDialog();
  const tree = JSON.stringify(nodeOf(dialog.render()));
  assert.deepEqual(railKeys(), ["all", "claude", "codex"]);
  assert.equal(tree.includes("Freebuff"), false);
});

test("the tokens-by-type bar is one capsule path cut into straight seamless color blocks", async () => {
  const dialog = await openDialog();
  const tree = nodes(nodeOf(dialog.render()));
  const paths = tree.filter(
    (node) =>
      node.n === "path" &&
      ["#4444449e", "#4444444d", "#444444a8", "#444444f2"].includes(node.a[1] as string),
  );
  assert.equal(paths.length, 4);
  assert.deepEqual(
    paths.map((node) => node.a[1]),
    ["#4444449e", "#4444444d", "#444444a8", "#444444f2"],
  );
  const seq = (node: Node) =>
    node.a[0].c.map(([method, args]: [string, unknown[]]) => [method, args]);
  assert.deepEqual(seq(paths[0]), [
    ["move_to", ["0.789%", "100%"]],
    ["arc_to", ["0.789%", "50%", 0, false, true, "0.789%", "0%"]],
    ["line_to", ["20%", "0%"]],
    ["line_to", ["20%", "100%"]],
    ["close", []],
    ["build", []],
  ]);
  assert.deepEqual(seq(paths[3]), [
    ["move_to", ["76.667%", "0%"]],
    ["line_to", ["99.211%", "0%"]],
    ["arc_to", ["0.789%", "50%", 0, false, true, "99.211%", "100%"]],
    ["line_to", ["76.667%", "100%"]],
    ["close", []],
    ["build", []],
  ]);
  for (const path of paths)
    assert.deepEqual([hasCall(path, "absolute"), hasCall(path, "inset_0")], [true, true]);
  const horizontal = tree.find(
    (node) => node.n === "div" && callArg(node, "h") === USAGE_STATS__TYPE_BAR_HEIGHT_PX,
  );
  assert.ok(horizontal, "tokens-by-type bar container");
  assert.deepEqual(
    ["w_full", "relative", "rounded", "overflow_hidden"].map((method) =>
      hasCall(horizontal, method),
    ),
    [true, true, false, false],
  );
  assert.equal(
    tree.some((node) => hasCall(node, "flex_grow")),
    false,
  );
});

test.each([
  ["line", USAGE_STATS__CHART_LINE_TAB_ID],
  ["bar", USAGE_STATS__CHART_BAR_TAB_ID],
] as const)(
  "the %s chart tooltip lines up every row in fixed right-aligned token and share columns",
  async (_kind, tabId) => {
    const dialog = await openDialog();
    nodeOf(dialog.render());
    click(tabId);
    nodeOf(dialog.render());
    const move = runtime.handlers.findLast(
      ([name, , owner]) => name === "on_mouse_move" && owner === USAGE_STATS__CHART_ID,
    )?.[1];
    assert.ok(move, "missing chart hover handler");
    move({ bounds: { width: 100 }, local_position: { x: 100 } }, { notify() {} });
    const rows = nodes(nodeOf(dialog.render())).filter(
      (node) => callArg(node, "h") === USAGE_STATS__TOOLTIP_ROW_HEIGHT_PX,
    );
    assert.deepEqual(
      rows.map((row) => texts(nodes(row).find((node) => hasCall(node, "truncate")))),
      [["Claude Code"], ["Codex"], ["Freebuff"], ["Total"]],
    );
    for (const row of rows)
      assert.deepEqual(
        nodes(row)
          .filter((node) => node !== row && hasCall(node, "w"))
          .map((node) => [
            callArg(node, "w"),
            hasCall(node, "flex_none"),
            hasCall(node, "justify_end"),
            callArg(node, "text_color"),
          ]),
        [
          [USAGE_STATS__TOOLTIP_TOKENS_WIDTH_PX, true, true, "#444444"],
          [USAGE_STATS__TOOLTIP_SHARE_WIDTH_PX, true, true, "#444444"],
        ],
      );
  },
);

test("the totals tiles and the tokens-by-type bar and legend span the full content width", async () => {
  const dialog = await openDialog();
  const tree = nodes(nodeOf(dialog.render()));
  const totals = tree.find(
    (node) =>
      node.n === "h_flex" &&
      callArg(node, "gap") === USAGE_STATS__TOTALS_GAP_PX &&
      texts(node).includes("Processed tokens"),
  );
  const tiles = nodes(totals).filter((node) => hasCall(node, "flex_1"));
  assert.equal(hasCall(totals, "w_full"), true);
  assert.deepEqual(
    tiles.map((tile) => [texts(tile)[0], hasCall(tile, "min_w")]),
    [
      ["Processed tokens", true],
      ["Cached input", true],
      ["Uncached input", true],
      ["Output", true],
    ],
  );
  const legend = tree.find(
    (node) => hasCall(node, "justify_between") && hasCall(node, "flex_wrap"),
  );
  assert.deepEqual(
    ["w_full", "justify_between"].map((method) => hasCall(legend, method)),
    [true, true],
  );
  const bar = tree.find(
    (node) => node.n === "div" && callArg(node, "h") === USAGE_STATS__TYPE_BAR_HEIGHT_PX,
  );
  assert.equal(hasCall(bar, "w_full"), true);
  assert.equal(
    tree.some((node) => hasCall(node, "items_start")),
    false,
  );
});

test.each([
  ["7d", "7 days"],
  ["30d", "30 days"],
  ["90d", "90 days"],
] as const)(
  "choosing %s in the always-open range tabs highlights only that range",
  async (range, label) => {
    const dialog = await openDialog();
    nodeOf(dialog.render());
    click(`${USAGE_STATS__RANGE_OPTION_ID_PREFIX}${range}`);
    const tree = nodes(nodeOf(dialog.render()));
    const group = byId(tree, USAGE_STATS__RANGE_TABS_ID);
    const options = nodes(group).filter((node) =>
      String(callArg(node, "id")).startsWith(USAGE_STATS__RANGE_OPTION_ID_PREFIX),
    );
    assert.deepEqual(
      options.map((node) => [callArg(node, "id"), callArg(node, "bg")]),
      ["7d", "30d", "90d"].map((key) => [
        `${USAGE_STATS__RANGE_OPTION_ID_PREFIX}${key}`,
        key === range ? "#999999" : undefined,
      ]),
    );
    const chosen = byId(tree, `${USAGE_STATS__RANGE_OPTION_ID_PREFIX}${range}`);
    assert.equal(callArg(chosen, "accessibility_label"), `Show the last ${label}`);
    assert.deepEqual(texts(chosen), [label]);
  },
);

test.each([
  [USAGE_STATS__CHART_LINE_TAB_ID, PRODUCT_ASSET__USAGE_STATS_LINE_CHART_SVG, "Line"],
  [USAGE_STATS__CHART_BAR_TAB_ID, PRODUCT_ASSET__USAGE_STATS_BAR_CHART_SVG, "Bar"],
] as const)("the %s chart tab shows its icon and then its label", async (id, icon, label) => {
  const dialog = await openDialog();
  const tab = byId(nodes(nodeOf(dialog.render())), id);
  assert.deepEqual(
    nodes(tab)
      .filter((node) => node.n === "svg")
      .map((node) => node.a[0]),
    [icon],
  );
  assert.deepEqual(texts(tab), [label]);
});

test.each([
  [12, 0, "Updated 12:00 · Next update 12:10"],
  [23, 55, "Updated 23:55 · Next update 00:05"],
] as const)("a check at %i:%i reads %s", async (hours, minutes, status) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const at = new Date();
  at.setHours(hours, minutes, 0, 0);
  vi.setSystemTime(at);
  const dialog = await openDialog();
  assert.ok(JSON.stringify(nodeOf(dialog.render())).includes(status), status);
});

test("the open page checks for new usage every 10 minutes", async () => {
  asDialog();
  const view = new StatsDialog();
  const jobs: Array<(cx: unknown) => unknown> = [];
  const timers: Array<[number, (cx: unknown) => unknown]> = [];
  view.init({}, {
    spawn: (job: (cx: unknown) => unknown) => jobs.push(job),
    notify() {},
    timer: { every: (ms: number, tick: (cx: unknown) => unknown) => timers.push([ms, tick]) },
  } as never);
  for (const job of jobs) await job({ notify() {} });
  assert.deepEqual(
    timers.map(([ms]) => ms),
    [10 * 60_000, 1_000],
  );
  usage.scans = [];
  timers[0][1]({ notify() {} });
  await vi.waitFor(() => assert.deepEqual(usage.scans, ["forced"]));
});

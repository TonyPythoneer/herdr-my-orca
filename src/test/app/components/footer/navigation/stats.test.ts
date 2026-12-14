import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
  BOTTOM_NAVIGATION__STATS_BUTTON_ID,
  BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
} from "@/settings/definitions/ui-ids/bottom-navigation-ids";
import {
  USAGE_STATS__BREAKDOWN_DAY_TAB_ID,
  USAGE_STATS__CHART_ID,
  USAGE_STATS__RANGE_OPTION_ID_PREFIX,
  USAGE_STATS__PROVIDER_OPTION_ID_PREFIX,
} from "@/settings/definitions/ui-ids/usage-stats-ids";
import { USAGE_STATS__OVERLAY_KEY } from "@/settings/definitions/usage-stats-storage";
import Navigation from "@/app/components/footer/navigation/Navigation.herdr";
import StatsDialog from "@/app/components/footer/navigation/StatsDialog.herdr";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
  type AgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { hostState, nodeOf, resetHostState } from "@/test/support/header-test-host";

const scheduler = vi.hoisted(() => ({ starts: 0 }));
const usage = vi.hoisted(() => ({ scans: [] as string[], checking: false, freebuff: true }));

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
    readUsageCache: async () => ({
      cache,
      text: "saved",
      freebuff: { version: 1, agent: "freebuff", exportedAt: 0, importSig: "", rows: [] },
      freebuffText: null,
    }),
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
  refreshUsage: async (stored?: unknown) => {
    usage.scans.push(stored ? "dialog" : "bar");
    return stored;
  },
}));

type Node = ReturnType<typeof nodeOf>;

let runtime: AgentConfigRuntime;
let shared: Record<string, unknown>;
let overlays: { opened: unknown[]; closed: unknown[] };

const ids = (root: Node): string[] =>
  nodes(root).flatMap((node) =>
    node.c.filter(([method]) => method === "id").map(([, args]) => String(args[0])),
  );

function nodes(value: unknown): Node[] {
  if (Array.isArray(value)) return value.flatMap(nodes);
  if (!value || typeof value !== "object" || !("c" in value)) return [];
  const node = value as Node;
  return [node, ...node.c.flatMap(([, args]) => nodes(args))];
}

function click(id: string): void {
  const handler = runtime.handlers.find(
    ([name, , owner]) => name === "on_click" && owner === id,
  )?.[1];
  assert.ok(handler, `missing click handler for ${id}`);
  handler({}, { notify() {}, spawn: (job: (cx: unknown) => unknown) => job({ notify() {} }) });
}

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

beforeEach(() => {
  vi.stubGlobal("window", { paint_path: () => recordedElement("path") });
  resetHostState();
  scheduler.starts = 0;
  usage.scans = [];
  usage.checking = false;
  usage.freebuff = true;
  shared = {};
  overlays = { opened: [], closed: [] };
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
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
  resetHostState();
});

test("the Stats button sits between Agents and Tasks and opens the Usage dialog", () => {
  const order = ids(nodeOf(new Navigation().render())).filter((id) => id.endsWith("-button"));
  assert.deepEqual(order, [
    BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
    BOTTOM_NAVIGATION__STATS_BUTTON_ID,
    BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
    "bottom-navigation--settings-button",
    "bottom-navigation--help-button",
  ]);
  click(BOTTOM_NAVIGATION__STATS_BUTTON_ID);
  assert.deepEqual(overlays.opened, [
    {
      mod: "orca-usage-stats",
      kind: "dialog",
      width: 0.86,
      height: 0.88,
    },
  ]);
});

test.each([
  ["closed", undefined, undefined],
  ["open", "ov-1", "#444444"],
] as const)("while the dialog is %s the Stats button background is %s", (_state, id, bg) => {
  shared[USAGE_STATS__OVERLAY_KEY] = id;
  const root = nodeOf(new Navigation().render());
  const button = nodes(root).find((node) =>
    node.c.some(([m, args]) => m === "id" && args[0] === BOTTOM_NAVIGATION__STATS_BUTTON_ID),
  );
  assert.equal(button?.c.find(([m]) => m === "bg")?.[1][0], bg);
});

test("clicking the lit Stats button closes the open dialog", () => {
  shared[USAGE_STATS__OVERLAY_KEY] = "ov-7";
  nodeOf(new Navigation().render());
  click(BOTTOM_NAVIGATION__STATS_BUTTON_ID);
  assert.deepEqual(overlays, { opened: [], closed: ["ov-7"] });
  assert.equal(shared[USAGE_STATS__OVERLAY_KEY], null);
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

test("the dialog copy starts no scheduler, publishes its overlay id and clears it on close", async () => {
  const dialog = await openDialog();
  assert.equal(scheduler.starts, 0);
  assert.equal(shared[USAGE_STATS__OVERLAY_KEY], "ov-1");
  assert.deepEqual(usage.scans, ["dialog"]);
  dialog.close();
  assert.equal(shared[USAGE_STATS__OVERLAY_KEY], null);
});

test("the dialog shows the saved usage with stable control IDs and switches range and view", async () => {
  const dialog = await openDialog();
  const first = JSON.stringify(nodeOf(dialog.render()));
  assert.deepEqual(duplicateRecordedIds(nodeOf(dialog.render())), []);
  const shown = ids(nodeOf(dialog.render()));
  for (const id of [
    USAGE_STATS__CHART_ID,
    `${USAGE_STATS__RANGE_OPTION_ID_PREFIX}24h`,
    `${USAGE_STATS__RANGE_OPTION_ID_PREFIX}90d`,
    `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}all`,
    `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}codex`,
    `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}freebuff`,
  ])
    assert.ok(shown.includes(id), id);
  assert.equal(first.includes("Import Freebuff"), false);
  assert.equal(first.includes("usage-stats-freebuff-import.json"), false);
  assert.ok(
    first.includes("Tokens include Claude Code, Codex and Freebuff sessions on this device."),
  );
  assert.ok(first.includes("Daily processed tokens"));
  assert.ok(first.includes("claude-opus-5-5"));

  click(`${USAGE_STATS__RANGE_OPTION_ID_PREFIX}24h`);
  click(USAGE_STATS__BREAKDOWN_DAY_TAB_ID);
  const after = JSON.stringify(nodeOf(dialog.render()));
  assert.ok(after.includes("Hourly processed tokens"));
  assert.ok(after.includes("Total tokens"));
  assert.ok(after.includes("Freebuff: daily data only, not shown in Past 24h."));

  click(`${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}codex`);
  const codexOnly = JSON.stringify(nodeOf(dialog.render()));
  assert.ok(codexOnly.includes("Tokens include Codex sessions on this device."));
});

test.each([
  ["no inventory yet", undefined, ["Claude Code", "Codex", "Freebuff"]],
  ["Codex switched off", ["codex"], ["Claude Code", "Freebuff"]],
  ["both switched off", ["claude", "codex"], ["Freebuff"]],
] as const)("with %s the dialog shows only switched-on agents", async (_case, disabled, names) => {
  if (disabled)
    shared["agent-manager.inventory"] = {
      disabled,
      agents: [
        { key: "claude", installed: true },
        { key: "codex", installed: true },
      ],
    };
  const dialog = await openDialog();
  const tree = JSON.stringify(nodeOf(dialog.render()));
  const options = ids(nodeOf(dialog.render())).filter((id) =>
    id.startsWith(USAGE_STATS__PROVIDER_OPTION_ID_PREFIX),
  );
  const keyByName: Record<string, string> = {
    "Claude Code": "claude",
    Codex: "codex",
    Freebuff: "freebuff",
  };
  assert.deepEqual(
    options,
    ["all", ...names.map((name) => keyByName[name])].map(
      (key) => `${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}${key}`,
    ),
  );
  assert.equal(tree.includes("gpt-6-luna"), names.includes("Codex"));
  assert.equal(tree.includes("claude-opus-5-5"), names.includes("Claude Code"));
  assert.equal(tree.includes("Daily processed tokens"), names.length > 0);
});

test("a Freebuff that is not installed and enabled is absent from the dialog", async () => {
  usage.freebuff = false;
  const dialog = await openDialog();
  const tree = JSON.stringify(nodeOf(dialog.render()));
  assert.equal(
    ids(nodeOf(dialog.render())).includes(`${USAGE_STATS__PROVIDER_OPTION_ID_PREFIX}freebuff`),
    false,
  );
  assert.equal(tree.includes("Tokens include Claude Code, Codex and Freebuff"), false);
});

test("the tokens-by-type bar has half-circle ends, small inner corners and no empty types", async () => {
  const dialog = await openDialog();
  const segments = nodes(nodeOf(dialog.render())).filter((node) =>
    node.c.some(([m]) => m === "flex_grow"),
  );
  const shape = (node: Node) =>
    ["flex_grow", "rounded_l", "rounded_r"].map((m) => node.c.find(([name]) => name === m)?.[1][0]);

  assert.deepEqual(segments.map(shape), [
    [30, 4, 2],
    [80, 2, 2],
    [5, 2, 2],
    [35, 2, 4],
  ]);
});

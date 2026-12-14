import { APP_PREFIX } from "@/settings/definitions/app";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { recordedElement } from "@/test/stubs/gpui-recording";
import {
  BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
  BOTTOM_NAVIGATION__HELP_BUTTON_ID,
  BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID,
  BOTTOM_NAVIGATION__STATS_BUTTON_ID,
  BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
} from "@/settings/definitions/ui-ids/bottom-navigation-ids";
import Navigation from "@/app/components/footer/navigation/Navigation.herdr";
import NavigationButton from "@/app/components/footer/navigation/NavigationButton.herdr";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
  type AgentConfigRuntime,
} from "@/test/support/agent-config-runtime";
import { hostState, nodeOf, resetHostState } from "@/test/support/header-test-host";
import { MOD__AGENT_SETTINGS_ID } from "@/settings/definitions/mod-ids";

vi.mock("@/test/stubs/gpui-kit.ts", async () => ({
  ...(await import("@/test/support/header-test-host")).gpuiKit(),
  PathBuilder: { fill: () => recordedElement("path-builder") },
}));
vi.mock("@/test/stubs/gpui-base.ts", async () => ({
  ...(await import("@/test/support/header-test-host")).gpuiBase(),
  HoverCard: { new: (id: string) => recordedElement("HoverCard").id(id) },
}));
vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/support/header-test-host")).herdr(),
);

const prefetches = vi.hoisted(() => ({ roles: [] as string[] }));

vi.mock("@/app/runtime/native-orca", () => ({
  prefetchRole: (role: string) => {
    prefetches.roles.push(role);
  },
}));

type Node = ReturnType<typeof nodeOf>;

const BUTTONS = [
  [BOTTOM_NAVIGATION__AGENTS_BUTTON_ID, "Agents"],
  [BOTTOM_NAVIGATION__TASKS_BUTTON_ID, "Tasks"],
  [BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID, "Settings"],
  [BOTTOM_NAVIGATION__HELP_BUTTON_ID, "Help"],
] as const;

let runs: unknown[][];
let runtime: AgentConfigRuntime;

function isNode(value: unknown): value is Node {
  return typeof value === "object" && value !== null && "n" in value && "c" in value;
}

function nodesOf(root: Node): Node[] {
  return [root, ...root.c.flatMap(([, value]) => nodesIn(value))];
}

function nodesIn(value: unknown): Node[] {
  if (isNode(value)) return nodesOf(value);
  return Array.isArray(value) ? value.flatMap(nodesIn) : [];
}

function buttonNode(root: Node, id: string): Node {
  const found = nodesOf(root).find((node) =>
    node.c.some(([method, args]) => method === "id" && args[0] === id),
  );
  assert.ok(found, `missing button ${id}`);
  return found;
}

beforeEach(() => {
  vi.stubGlobal("window", { paint_path: () => recordedElement("tooltip-arrow") });
  resetHostState();
  hostState.theme = () => ({
    surface: "#111111",
    border: "#222222",
    muted: "#333333",
    foreground: "#444444",
    background: "#555555",
    hover: "#666666",
    dim: "#777777",
  });
  hostState.layout = () => ({
    id: "root",
    children: [{ id: "main-content", active: "tasks-page" }],
  });
  runs = [];
  prefetches.roles.length = 0;
  hostState.run = (command, args) => runs.push([command, args]);
  runtime = setAgentConfigRuntime({ key: "bottom-navigation", argv: [] });
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
  resetHostState();
});

test("bottom navigation exposes stable labeled buttons with independent actions", () => {
  const root = nodeOf(new Navigation().render());
  assert.deepEqual(duplicateRecordedIds(root), []);
  assert.deepEqual(
    BUTTONS.map(([id]) => id),
    [
      "bottom-navigation--agents-button",
      "bottom-navigation--tasks-button",
      "bottom-navigation--settings-button",
      "bottom-navigation--help-button",
    ],
  );

  for (const [id, label] of BUTTONS) {
    const node = buttonNode(root, id);
    const accessibilityLabel = node.c.find(([method]) => method === "accessibility_label")?.[1][0];
    assert.equal(accessibilityLabel, label);
    assert.ok(!node.c.some(([method]) => method === "tooltip"));
    const tooltip = buttonNode(root, id.replace(/-button$/, "-tooltip"));
    assert.equal(tooltip.n, "HoverCard");
    assert.deepEqual(
      tooltip.c.find(([method]) => method === "anchor"),
      ["anchor", ["bottom_center"]],
    );
    const content = JSON.stringify(tooltip.c.find(([method]) => method === "content"));
    assert.ok(content.includes(label));
    assert.ok(content.includes("tooltip-arrow"));
    agentHandler(id)({}, {});
  }
  assert.deepEqual(runs, [
    [`${APP_PREFIX}-header.agent-settings`, undefined],
    ["layout.select", { stack: "main-content", child: "welcome-page" }],
    ["app.settings", undefined],
    ["app.palette", undefined],
  ]);
});

test("each navigation button is its own component and the row ends with a divider", () => {
  assert.equal(typeof NavigationButton, "function");
  const root = nodeOf(new Navigation().render());
  const ids = nodesOf(root)
    .flatMap((node) =>
      node.c.filter(([method]) => method === "id").map(([, args]) => String(args[0])),
    )
    .filter((id) => id.endsWith("-button"));
  assert.deepEqual(ids, [
    BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
    BOTTOM_NAVIGATION__STATS_BUTTON_ID,
    BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
    BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID,
    BOTTOM_NAVIGATION__HELP_BUTTON_ID,
  ]);
  const row = nodesOf(root).find(
    (node) => node.n === "h_flex" && node.c.filter(([method]) => method === "child").length === 6,
  );
  assert.ok(row, "missing navigation button row");
  const divider = row.c.filter(([method]) => method === "child").at(-1)?.[1][0];
  assert.ok(isNode(divider), "missing trailing divider");
  assert.equal(divider.n, "div");
  assert.ok(!divider.c.some(([method]) => method === "id"));
  assert.ok(divider.c.some(([method]) => method === "w"));
});

test.each([
  ["agent-settings-page", BOTTOM_NAVIGATION__AGENTS_BUTTON_ID],
  ["model-providers-page", BOTTOM_NAVIGATION__AGENTS_BUTTON_ID],
  ["tasks-page", BOTTOM_NAVIGATION__TASKS_BUTTON_ID],
  ["usage-stats-page", BOTTOM_NAVIGATION__STATS_BUTTON_ID],
] as const)("clicking the highlighted button closes %s", (page, id) => {
  hostState.layout = () => ({ id: "root", children: [{ id: "main-content", active: page }] });
  nodeOf(new Navigation().render());
  agentHandler(id)({}, {});
  assert.deepEqual(runs, [["layout.select", { stack: "main-content", child: "welcome-page" }]]);
});

test.each([BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID, BOTTOM_NAVIGATION__HELP_BUTTON_ID])(
  "native window launcher %s has no pressed or selected highlight",
  (id) => {
    const button = buttonNode(nodeOf(new Navigation().render()), id);
    assert.ok(!button.c.some(([style]) => style === "active" || style === "bg"));
  },
);

test("closing a page returns to the terminal page when a tab exists", () => {
  hostState.spaces = () => [{ active: true, tabs: [{ id: "tab" }] }];
  nodeOf(new Navigation().render());
  agentHandler(BOTTOM_NAVIGATION__TASKS_BUTTON_ID)({}, {});
  assert.deepEqual(runs, [["layout.select", { stack: "main-content", child: "terminal-page" }]]);
});

test.each([
  ["agent-settings-page", BOTTOM_NAVIGATION__AGENTS_BUTTON_ID],
  ["model-providers-page", BOTTOM_NAVIGATION__AGENTS_BUTTON_ID],
  ["tasks-page", BOTTOM_NAVIGATION__TASKS_BUTTON_ID],
  ["terminal-page", null],
] as const)("the open page lights up %s", (page, activeId) => {
  hostState.layout = () => ({ id: "root", children: [{ id: "main-content", active: page }] });
  const root = nodeOf(new Navigation().render());
  for (const [id] of BUTTONS) {
    const node = buttonNode(root, id);
    const bg = node.c.find(([method]) => method === "bg")?.[1][0];
    assert.equal(bg, id === activeId ? "#444444" : undefined, id);
  }
});

function agentHandler(id: string): (event: unknown, cx: unknown) => unknown {
  const handler = runtime.handlers.find(
    ([name, , owner]) => name === "on_click" && owner === id,
  )?.[1];
  assert.ok(handler, `missing click handler for ${id}`);
  return handler;
}

function agentHoverHandler(id: string): (hovered: unknown, cx: unknown) => unknown {
  const handler = runtime.handlers.find(
    ([name, , owner]) => name === "on_hover" && owner === id,
  )?.[1];
  assert.ok(handler, `missing hover handler for ${id}`);
  return handler;
}

async function flushPrefetch(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

test("hovering the agents button prefetches agent settings and other buttons do not", async () => {
  nodeOf(new Navigation().render());
  const hover = agentHoverHandler(BOTTOM_NAVIGATION__AGENTS_BUTTON_ID);
  hover(true, {});
  await flushPrefetch();
  assert.deepEqual(prefetches.roles, [MOD__AGENT_SETTINGS_ID]);
  hover(false, {});
  await flushPrefetch();
  assert.deepEqual(prefetches.roles, [MOD__AGENT_SETTINGS_ID]);

  for (const [id] of [...BUTTONS, [BOTTOM_NAVIGATION__STATS_BUTTON_ID, "Stats"] as const]) {
    if (id === BOTTOM_NAVIGATION__AGENTS_BUTTON_ID) continue;
    agentHoverHandler(id)(true, {});
  }
  await flushPrefetch();
  assert.deepEqual(prefetches.roles, [MOD__AGENT_SETTINGS_ID]);
});

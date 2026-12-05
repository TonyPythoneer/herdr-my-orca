import { APP_PREFIX } from "../../../../config/definitions/app.js";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import { recordedElement } from "../../../stubs/gpui-recording.js";
import {
  BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
  BOTTOM_NAVIGATION__HELP_BUTTON_ID,
  BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID,
  BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
} from "../../../../config/definitions/ui-ids/bottom-navigation-ids.js";
import BottomNavigation from "../../../../ui/regions/bottom-navigation/native-bottom-navigation.js";
import { duplicateRecordedIds } from "../../components/recorded-ids.js";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
  type AgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { hostState, nodeOf, resetHostState } from "../../../support/header-test-host.js";

vi.mock("../../../stubs/gpui-kit.ts", async () => ({
  ...(await import("../../../support/header-test-host.js")).gpuiKit(),
  PathBuilder: { fill: () => recordedElement("path-builder") },
}));
vi.mock("../../../stubs/gpui-base.ts", async () => ({
  ...(await import("../../../support/header-test-host.js")).gpuiBase(),
  HoverCard: { new: (id: string) => recordedElement("HoverCard").id(id) },
}));
vi.mock("../../../stubs/herdr.ts", async () =>
  (await import("../../../support/header-test-host.js")).herdr(),
);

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
  hostState.run = (command, args) => runs.push([command, args]);
  runtime = setAgentConfigRuntime({ key: "bottom-navigation", argv: [] });
});

afterEach(() => {
  vi.unstubAllGlobals();
  clearAgentConfigRuntime();
  resetHostState();
});

test("bottom navigation exposes stable labeled buttons with independent actions", () => {
  const root = nodeOf(new BottomNavigation().render());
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

test.each([
  ["agent-settings-page", BOTTOM_NAVIGATION__AGENTS_BUTTON_ID],
  ["model-providers-page", BOTTOM_NAVIGATION__AGENTS_BUTTON_ID],
  ["tasks-page", BOTTOM_NAVIGATION__TASKS_BUTTON_ID],
] as const)("clicking the highlighted button closes %s", (page, id) => {
  hostState.layout = () => ({ id: "root", children: [{ id: "main-content", active: page }] });
  nodeOf(new BottomNavigation().render());
  agentHandler(id)({}, {});
  assert.deepEqual(runs, [["layout.select", { stack: "main-content", child: "welcome-page" }]]);
});

test.each([BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID, BOTTOM_NAVIGATION__HELP_BUTTON_ID])(
  "native window launcher %s has no pressed or selected highlight",
  (id) => {
    const button = buttonNode(nodeOf(new BottomNavigation().render()), id);
    assert.ok(!button.c.some(([style]) => style === "active" || style === "bg"));
  },
);

test("closing a page returns to the terminal page when a tab exists", () => {
  hostState.spaces = () => [{ active: true, tabs: [{ id: "tab" }] }];
  nodeOf(new BottomNavigation().render());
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
  const root = nodeOf(new BottomNavigation().render());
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

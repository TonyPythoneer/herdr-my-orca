import { APP_PREFIX } from "../../../../config/definitions/app.js";
import { afterEach, beforeEach, test, vi } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  BOTTOM_NAVIGATION__AGENTS_BUTTON_ID,
  BOTTOM_NAVIGATION__HELP_BUTTON_ID,
  BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID,
  BOTTOM_NAVIGATION__TASKS_BUTTON_ID,
} from "../../../../config/definitions/ui-ids/bottom-navigation-ids.js";
import BottomNavigation from "../../../../declarative-ui/definitions/bottom-navigation/native-bottom-navigation.js";
import { duplicateRecordedIds } from "../recorded-ids.js";
import {
  clearAgentConfigRuntime,
  setAgentConfigRuntime,
  type AgentConfigRuntime,
} from "../../../support/agent-config-runtime.js";
import { hostState, nodeOf, resetHostState } from "../../../support/header-test-host.js";

vi.mock("gpui-kit", async () => (await import("../../../support/header-test-host.js")).gpuiKit());
vi.mock("gpui-base", async () => (await import("../../../support/header-test-host.js")).gpuiBase());
vi.mock("herdr", async () => (await import("../../../support/header-test-host.js")).herdr());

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
    agentHandler(id)({}, {});
  }
  assert.deepEqual(runs, [
    [`${APP_PREFIX}-header.agent-settings`, undefined],
    ["layout.select", { stack: "main-content", child: "tasks-page" }],
    ["app.settings", undefined],
    ["app.palette", undefined],
  ]);
});

function agentHandler(id: string): (event: unknown, cx: unknown) => unknown {
  const handler = runtime.handlers.find(
    ([name, , owner]) => name === "on_click" && owner === id,
  )?.[1];
  assert.ok(handler, `missing click handler for ${id}`);
  return handler;
}

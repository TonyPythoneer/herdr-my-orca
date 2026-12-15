import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import type {
  ResourceRow,
  ResourceSnapshot,
  ResourceTerminal,
} from "@/app/services/workspace/resource-manager";
import {
  RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__END_TERMINAL_GROUP_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__FOCUS_TERMINAL_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__SECTION_DIVIDER_ID,
  RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX,
} from "@/settings/definitions/ui-ids/resource-manager-ids";
import {
  PRODUCT_ASSET__BOTTOM_BAR_SQUARE_TERMINAL_SVG,
  PRODUCT_ASSET__FREEBUFF_HEADER_SVG,
} from "@/settings/definitions/product-assets";
import {
  flattenResourceRows,
  sortRows,
  type ResourcePopoverActions,
  type ResourceSort,
} from "@/app/components/footer/resource-manager/resource-manager-popover";
import ResourceManagerDropdownMenu from "@/app/components/footer/resource-manager/ResourceManagerDropdownMenu.herdr";
import { fakeCx, handler, resetHost, treeOf } from "@/test/app/components/footer/status-bar/host";

vi.mock("@/test/stubs/gpui-kit.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).gpuiKit(),
);
vi.mock("@/test/stubs/gpui-base.ts", async () => {
  const host = await import("@/test/app/components/footer/status-bar/host");
  return host.gpuiBase({
    Tab: { new: (id: string) => host.gpuiKit().div().id(id) },
    Tabs: { new: (id: string) => host.gpuiKit().div().id(id) },
  });
});
vi.mock("@/test/stubs/herdr.ts", async () =>
  (await import("@/test/app/components/footer/status-bar/host")).herdr({
    agents: () => [],
    terminals: () => [],
  }),
);

const terminal = (id: string, space: string, workspace = "Shared"): ResourceTerminal => ({
  id,
  pane: `pane-${id}`,
  address: `terminal-${id}`,
  tab: `tab-${id}`,
  space,
  workspace,
  name: id,
  processId: 200,
  agent: false,
  app: null,
  program: null,
});

const appRow: ResourceRow = {
  id: "app",
  name: "Herdr",
  kind: "app",
  metric: { cpu: 2, memory: 1_000_000 },
  children: [],
};

const workspaceRow = (space: string, terminals: ResourceTerminal[]): ResourceRow => ({
  id: `space:${space}`,
  name: terminals[0]?.workspace ?? "",
  kind: "workspace",
  metric: { cpu: 0, memory: 0 },
  children: terminals.map((item) => ({
    id: `terminal:${item.id}`,
    name: item.name,
    kind: item.agent ? "agent" : "workspace",
    metric: { cpu: 0, memory: 0 },
    children: [],
    terminal: item,
  })),
});

const snapshot = (rows: ResourceRow[], terminals: ResourceTerminal[]): ResourceSnapshot => ({
  observedAt: 1_000,
  terminalCount: terminals.length,
  stale: false,
  capacity: 8_000_000,
  tracked: 2_000_000,
  app: appRow.metric,
  agents: { cpu: 1, memory: 500_000 },
  other: { cpu: 0, memory: 500_000 },
  rows,
  terminals,
});

const actions = (overrides: Partial<ResourcePopoverActions> = {}): ResourcePopoverActions => ({
  sort: { column: "name", direction: "asc" },
  onSort() {},
  onRefresh() {},
  onEndAll() {},
  onEndGroup() {},
  onFocus() {},
  onEnd() {},
  ending: new Set(),
  error: null,
  collapsed: new Set(),
  onToggleRow() {},
  hoveredTerminalId: null,
  focusedTerminalRowId: null,
  onHoverTerminal() {},
  onFocusTerminalRow() {},
  hoveredGroupId: null,
  focusedGroupRowId: null,
  onHoverGroup() {},
  onFocusGroupRow() {},
  ...overrides,
});

const clickCx = () => fakeCx({ stop_propagation: () => undefined } as never);

test("same-named spaces render separate resource groups and end only the selected space", () => {
  resetHost();
  const terminals = [
    terminal("a1", "space-a"),
    terminal("a2", "space-a"),
    terminal("b1", "space-b"),
  ];
  const rows = [
    appRow,
    workspaceRow("space-a", terminals.slice(0, 2)),
    workspaceRow("space-b", terminals.slice(2)),
  ];
  let selected: readonly ResourceTerminal[] = [];
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot(rows, terminals),
      actions: actions({
        hoveredGroupId: "space:space-b",
        onEndGroup: (group) => {
          selected = group;
        },
      }),
    }),
  );

  assert.ok(tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}space:space-a`));
  assert.ok(tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}space:space-b`));
  assert.ok(tree.includes('"Shared"'));
  assert.ok(tree.includes(`${RESOURCE_MANAGER__END_TERMINAL_GROUP_BUTTON_ID_PREFIX}space:space-b`));
  handler("on_click", `${RESOURCE_MANAGER__END_TERMINAL_GROUP_BUTTON_ID_PREFIX}space:space-b`)?.(
    {},
    clickCx(),
  );
  assert.deepEqual(
    selected.map(({ id }) => id),
    ["b1"],
  );
});

test("space identity drives resource collapse and list height", () => {
  resetHost();
  const terminals = [
    terminal("a1", "space-a"),
    terminal("a2", "space-a"),
    terminal("b1", "space-b"),
  ];
  const rows = [
    appRow,
    workspaceRow("space-a", terminals.slice(0, 2)),
    workspaceRow("space-b", terminals.slice(2)),
  ];
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot(rows, terminals),
      actions: actions({ collapsed: new Set(["space:space-a"]) }),
    }),
  );

  assert.ok(tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}space:space-a`));
  assert.ok(!tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}terminal:a1`));
  assert.ok(!tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}terminal:a2`));
  assert.ok(tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}terminal:b1`));
  assert.ok(tree.includes('["h",[169]]'));
});

test("terminals without a space ID keep the workspace group in resources", () => {
  resetHost();
  const item = terminal("legacy", "", "Legacy workspace");
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot([appRow, workspaceRow("", [item])], [item]),
      actions: actions(),
    }),
  );

  assert.ok(tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}space:`));
  assert.ok(tree.includes('"Legacy workspace"'));
  assert.ok(tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}terminal:legacy`));
});

test("terminal jump and end buttons act on the row terminal without toggling its group", () => {
  resetHost();
  const item = terminal("keyboard", "space-keyboard");
  const rows = [appRow, workspaceRow("space-keyboard", [item])];
  const focused: string[] = [];
  const ended: string[] = [];
  const toggled: string[] = [];
  treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot(rows, [item]),
      actions: actions({
        focusedTerminalRowId: "keyboard",
        onToggleRow: (id) => toggled.push(id),
        onFocus: (next) => focused.push(next.id),
        onEnd: (next) => ended.push(next.id),
      }),
    }),
  );
  const cx = clickCx();
  handler("on_click", `${RESOURCE_MANAGER__FOCUS_TERMINAL_BUTTON_ID_PREFIX}keyboard`)?.({}, cx);
  handler("on_click", `${RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX}keyboard`)?.({}, cx);
  assert.deepEqual(focused, ["keyboard"]);
  assert.deepEqual(ended, ["keyboard"]);
  assert.deepEqual(toggled, []);
});

test("workspace and terminal rows activate on Enter and Space", () => {
  resetHost();
  const item = terminal("keyboard", "space-keyboard");
  const rows = [appRow, workspaceRow("space-keyboard", [item])];
  const toggled: string[] = [];
  const focused: string[] = [];
  treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot(rows, [item]),
      actions: actions({
        onToggleRow: (id) => toggled.push(id),
        onFocus: (next) => focused.push(next.id),
      }),
    }),
  );
  const groupId = `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}space:space-keyboard`;
  const terminalId = `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}terminal:keyboard`;
  const cx = fakeCx();
  handler("on_key_down", groupId)?.({ key: "enter" }, cx);
  handler("on_key_down", groupId)?.({ key: "space" }, cx);
  handler("on_key_down", terminalId)?.({ key: "enter" }, cx);
  handler("on_key_down", terminalId)?.({ key: " " }, cx);
  handler("on_click", terminalId)?.({}, cx);
  assert.deepEqual(toggled, ["space:space-keyboard", "space:space-keyboard"]);
  assert.deepEqual(focused, ["keyboard", "keyboard", "keyboard"]);
});

test("system and project sections are split by a divider in order", () => {
  resetHost();
  const item = terminal("a1", "space-a");
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot([appRow, workspaceRow("space-a", [item])], [item]),
      actions: actions(),
    }),
  );
  const systemIdx = tree.indexOf('"System process"');
  const appIdx = tree.indexOf(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}app`);
  const dividerIdx = tree.indexOf(RESOURCE_MANAGER__SECTION_DIVIDER_ID);
  const projectsIdx = tree.indexOf('"Project processes"');
  const projectIdx = tree.indexOf(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}space:space-a`);
  assert.ok(systemIdx >= 0 && appIdx > systemIdx, "system section contains the app row");
  assert.ok(dividerIdx > appIdx, "divider follows the system section");
  assert.ok(projectsIdx > dividerIdx, "project section header follows the divider");
  assert.ok(projectIdx > projectsIdx, "project rows follow their section header");
});

test("terminal rows use the PTY agent icon with the square terminal glyph fallback", () => {
  resetHost();
  const agent = { ...terminal("agent", "space-agent"), app: "freebuff" };
  const plain = terminal("plain", "space-plain");
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot(
        [appRow, workspaceRow("space-agent", [agent]), workspaceRow("space-plain", [plain])],
        [agent, plain],
      ),
      actions: actions(),
    }),
  );
  assert.ok(tree.includes(PRODUCT_ASSET__FREEBUFF_HEADER_SVG), "agent logo icon renders");
  assert.ok(
    tree.includes(PRODUCT_ASSET__BOTTOM_BAR_SQUARE_TERMINAL_SVG),
    "plain terminal falls back to the square glyph",
  );
});

test("terminal jump and end sit after the name and before cpu and mem", () => {
  resetHost();
  const item = terminal("placed", "space-placed");
  const group = workspaceRow("space-placed", [item]);
  const rows = [
    appRow,
    {
      ...group,
      children: group.children.map((child) => ({
        ...child,
        metric: { cpu: 16, memory: 789_577_728 },
      })),
    },
  ];
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot(rows, [item]),
      actions: actions({ focusedTerminalRowId: "placed" }),
    }),
  );
  const nameIdx = tree.indexOf('"placed"');
  const focusIdx = tree.indexOf(`${RESOURCE_MANAGER__FOCUS_TERMINAL_BUTTON_ID_PREFIX}placed`);
  const endIdx = tree.indexOf(`${RESOURCE_MANAGER__END_TERMINAL_BUTTON_ID_PREFIX}placed`);
  const cpuIdx = tree.indexOf('"16%"');
  const memIdx = tree.indexOf('"753 MB"');
  assert.ok(nameIdx >= 0 && focusIdx > nameIdx, "jump follows the name");
  assert.ok(endIdx > nameIdx, "end follows the name");
  assert.ok(cpuIdx > focusIdx && cpuIdx > endIdx, "cpu stays after the actions");
  assert.ok(memIdx > cpuIdx, "mem stays after cpu");
});

const namedRow = (
  id: string,
  name: string,
  kind: ResourceRow["kind"],
  memory: number,
  children: ResourceRow[] = [],
): ResourceRow => ({ id, name, kind, metric: { cpu: 0, memory }, children });

test.each([
  [
    { column: "name", direction: "asc" },
    ["Herdr", "Alpha", "beta"],
    ["Herdr", "Alpha", "beta", "alpha-child", "zeta-child"],
  ],
  [
    { column: "name", direction: "desc" },
    ["Herdr", "beta", "Alpha"],
    ["Herdr", "beta", "zeta-child", "alpha-child", "Alpha"],
  ],
  [
    { column: "memory", direction: "desc" },
    ["Herdr", "beta", "Alpha"],
    ["Herdr", "beta", "zeta-child", "alpha-child", "Alpha"],
  ],
  [
    { column: "memory", direction: "asc" },
    ["Herdr", "Alpha", "beta"],
    ["Herdr", "Alpha", "beta", "alpha-child", "zeta-child"],
  ],
] as const)("app row stays pinned and projects sort by %s", (sort, topExpected, expected) => {
  const rows = [
    namedRow("space:beta", "beta", "workspace", 999, [
      namedRow("terminal:z", "zeta-child", "workspace", 900),
      namedRow("terminal:a", "alpha-child", "workspace", 1),
    ]),
    namedRow("app", "Herdr", "app", 100),
    namedRow("space:alpha", "Alpha", "workspace", 2),
  ];
  assert.deepEqual(
    sortRows(rows, sort as ResourceSort).map(({ name }) => name),
    topExpected,
  );
  assert.deepEqual(
    flattenResourceRows(rows, sort as ResourceSort, new Set()).map(({ row }) => row.name),
    expected,
  );
});

import assert from "node:assert/strict";
import { test, vi } from "vite-plus/test";
import type { ResourceSnapshot, ResourceTerminal } from "@/app/services/workspace/resource-manager";
import {
  RESOURCE_MANAGER__END_TERMINAL_GROUP_BUTTON_ID_PREFIX,
  RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX,
  RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX,
} from "@/settings/definitions/ui-ids/resource-manager-ids";
import {
  RESOURCE_MANAGER__LIST_INSET_PX,
  RESOURCE_MANAGER__ROW_HEIGHT_PX,
} from "@/settings/ui-settings/bottom-resource-manager-layout";
import type { ResourcePopoverActions } from "@/app/components/footer/resource-manager/resource-manager-popover";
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

const snapshot = (terminals: ResourceTerminal[]): ResourceSnapshot => ({
  observedAt: 1_000,
  terminalCount: terminals.length,
  stale: false,
  capacity: 8_000_000,
  tracked: 2_000_000,
  app: { cpu: 2, memory: 1_000_000 },
  agents: { cpu: 1, memory: 500_000 },
  other: { cpu: 0, memory: 500_000 },
  rows: [],
  terminals,
});

const actions = (overrides: Partial<ResourcePopoverActions> = {}): ResourcePopoverActions => ({
  tab: "ptys",
  sort: { column: "memory", direction: "desc" },
  onTab() {},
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
  hoveredPtyGroupId: null,
  focusedPtyGroupRowId: null,
  onHoverPtyGroup() {},
  onFocusPtyGroupRow() {},
  ...overrides,
});

test("same-named spaces render separate PTY groups and end only the selected space", () => {
  resetHost();
  const terminals = [
    terminal("a1", "space-a"),
    terminal("a2", "space-a"),
    terminal("b1", "space-b"),
  ];
  const groupA = `${RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX}space-a`;
  const groupB = `${RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX}space-b`;
  let selected: readonly ResourceTerminal[] = [];
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot(terminals),
      actions: actions({
        hoveredPtyGroupId: groupB,
        onEndGroup: (group) => {
          selected = group;
        },
      }),
    }),
  );

  assert.ok(tree.includes(groupA));
  assert.ok(tree.includes(groupB));
  assert.ok(tree.includes('"Shared, 2 PTYs"'));
  assert.ok(tree.includes('"Shared, 1 PTY"'));
  handler("on_click", `${RESOURCE_MANAGER__END_TERMINAL_GROUP_BUTTON_ID_PREFIX}${groupB}`)?.(
    {},
    fakeCx(),
  );
  assert.deepEqual(
    selected.map(({ id }) => id),
    ["b1"],
  );
});

test("space identity drives PTY collapse and list height", () => {
  resetHost();
  const terminals = [
    terminal("a1", "space-a"),
    terminal("a2", "space-a"),
    terminal("b1", "space-b"),
  ];
  const groupA = `${RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX}space-a`;
  const groupB = `${RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX}space-b`;
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot(terminals),
      actions: actions({ collapsed: new Set([groupA]) }),
    }),
  );
  const listHeight = RESOURCE_MANAGER__LIST_INSET_PX * 2 + 3 * RESOURCE_MANAGER__ROW_HEIGHT_PX;

  assert.ok(tree.includes(groupA));
  assert.ok(tree.includes(groupB));
  assert.ok(!tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}a1`));
  assert.ok(!tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}a2`));
  assert.ok(tree.includes(`${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}b1`));
  assert.ok(tree.includes(`"h",[${listHeight}]`));
});

test("terminals without a space ID keep the workspace group fallback", () => {
  resetHost();
  const tree = treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot([terminal("legacy", "", "Legacy workspace")]),
      actions: actions(),
    }),
  );

  assert.ok(tree.includes(`${RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX}Legacy workspace`));
  assert.ok(tree.includes('"Legacy workspace, 1 PTY"'));
});

test("PTY group and terminal rows activate on Enter and Space", () => {
  resetHost();
  const session = terminal("keyboard", "space-keyboard");
  const groupId = `${RESOURCE_MANAGER__PTY_GROUP_ROW_ID_PREFIX}space-keyboard`;
  const terminalId = `${RESOURCE_MANAGER__TERMINAL_ROW_ID_PREFIX}keyboard`;
  const toggled: string[] = [];
  const focused: string[] = [];
  treeOf(
    ResourceManagerDropdownMenu({
      snapshot: snapshot([session]),
      actions: actions({
        onToggleRow: (id) => toggled.push(id),
        onFocus: (terminal) => focused.push(terminal.id),
      }),
    }),
  );
  const cx = fakeCx();
  handler("on_key_down", groupId)?.({ key: "enter" }, cx);
  handler("on_key_down", groupId)?.({ key: "space" }, cx);
  handler("on_key_down", terminalId)?.({ key: "enter" }, cx);
  handler("on_key_down", terminalId)?.({ key: " " }, cx);
  assert.deepEqual(toggled, [groupId, groupId]);
  assert.deepEqual(focused, ["keyboard", "keyboard"]);
});

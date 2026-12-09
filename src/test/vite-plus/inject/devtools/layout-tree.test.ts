import { expect, test } from "vitest";
import {
  BOTTOM_BAR__FILL,
  BOTTOM_BAR__LEFT_REGION,
  BOTTOM_BAR__RIGHT_REGION,
} from "@/config/layouts/bottom-bar-regions";
import {
  BOTTOM_NAVIGATION__AGENTS_TOOLTIP_ID,
  BOTTOM_NAVIGATION__HELP_TOOLTIP_ID,
  BOTTOM_NAVIGATION__SETTINGS_TOOLTIP_ID,
  BOTTOM_NAVIGATION__STATS_TOOLTIP_ID,
  BOTTOM_NAVIGATION__TASKS_TOOLTIP_ID,
} from "@/config/definitions/ui-ids/bottom-navigation-ids";
import type { DevtoolsRow } from "@/vite-plus/inject/devtools/devtools-view";
import type { ComponentTreeView } from "@/vite-plus/inject/observability/component-tree";
import {
  currentLayoutTree,
  layoutComponentRows,
  layoutRegionMembers,
  layoutSkeletonRows,
  layoutTree,
  pascalName,
  viewName,
} from "@/vite-plus/inject/devtools/layout-tree";

test.for([
  ["header-tab-bar", "HeaderTabBar"],
  ["root", "Root"],
  ["right-sidebar-pr-checks", "RightSidebarPrChecks"],
] as const)("pascalName(%s) is %s", ([id, expected]) => {
  expect(pascalName(id)).toBe(expected);
});

test.for([
  ["orca-header", "Header"],
  ["orca-sidebar-projects", "SidebarProjects"],
  ["other-mod", "OtherMod"],
] as const)("viewName(%s) is %s", ([role, expected]) => {
  expect(viewName(role)).toBe(expected);
});

function view(
  roleId: string,
  runtimeInstanceId: number,
  props: Record<string, string> = {},
): ComponentTreeView {
  return {
    roleId,
    runtimeInstanceId,
    renderId: 1,
    rootId: 1,
    nodes: [],
    jsxCallsites: [],
    props,
  } as unknown as ComponentTreeView;
}

const mod = (role: string, props: Record<string, unknown> = {}) => ({
  mod: "orca",
  props: { ...props, role },
});

function liveLayout(active: string, rightSidebarPx: number) {
  return layoutTree({
    type: "column",
    id: "root",
    children: [
      { type: "block", id: "header-tab-bar", content: mod("orca-header") },
      {
        type: "stack",
        id: "pages",
        active,
        children: [
          { type: "block", id: "settings-page", content: mod("orca-settings") },
          {
            type: "block",
            id: "providers-page",
            content: mod("orca-settings", { page: "providers" }),
          },
          {
            type: "block",
            id: "terminal-page",
            content: { tab: "active", pane: { header: { content: mod("orca-pane-header") } } },
          },
        ],
      },
      {
        type: "column",
        id: "right-sidebar",
        size: { px: rightSidebarPx },
        children: [{ type: "block", id: "files", content: mod("orca-files") }],
      },
    ],
  });
}

const liveViews = [
  view("orca-header", 1),
  view("orca-settings", 2, { page: '"providers"' }),
  view("orca-settings", 3),
  view("orca-pane-header", 4),
  view("orca-pane-header", 5),
  view("orca-files", 6),
  view("orca-dialog", 7),
];

function rowsFor(active: string, rightSidebarPx = 350) {
  return layoutComponentRows(liveViews, () => [], liveLayout(active, rightSidebarPx)).map(
    ({ label, depth, selection }) => [label, depth, selection.kind, selection.runtimeInstanceId],
  );
}

test.for([
  [
    "the terminal page",
    "terminal-page",
    350,
    [
      ["App", 0, "layout", 0],
      ["Header", 1, "jsx", 1],
      ["Pages", 1, "layout", 0],
      ["TerminalPage", 2, "layout", 0],
      ["PaneHeader", 3, "jsx", 4],
      ["PaneHeader", 3, "jsx", 5],
      ["RightSidebar", 1, "layout", 0],
      ["Files", 2, "jsx", 6],
      ["Overlays", 0, "layout", 0],
      ["Dialog", 1, "jsx", 7],
    ],
  ],
  [
    "the providers page, matched by props",
    "providers-page",
    350,
    [
      ["App", 0, "layout", 0],
      ["Header", 1, "jsx", 1],
      ["Pages", 1, "layout", 0],
      ["Settings", 2, "jsx", 2],
      ["RightSidebar", 1, "layout", 0],
      ["Files", 2, "jsx", 6],
      ["Overlays", 0, "layout", 0],
      ["Dialog", 1, "jsx", 7],
    ],
  ],
  [
    "the settings page with a collapsed right sidebar",
    "settings-page",
    0,
    [
      ["App", 0, "layout", 0],
      ["Header", 1, "jsx", 1],
      ["Pages", 1, "layout", 0],
      ["Settings", 2, "jsx", 3],
      ["Overlays", 0, "layout", 0],
      ["Dialog", 1, "jsx", 7],
    ],
  ],
] as const)("the tree follows %s", ([, active, px, expected]) => {
  expect(rowsFor(active, px)).toEqual(expected);
});

test("a layout container lists its descendant views for event filtering", () => {
  const rows = layoutComponentRows(liveViews, () => [], liveLayout("terminal-page", 350));
  expect(rows.find((row) => row.label === "App")?.viewIds).toEqual([1, 4, 5, 6]);
  expect(rows.find((row) => row.label === "TerminalPage")?.viewIds).toEqual([4, 5]);
});

test("mod-only layout branches without live views disappear", () => {
  const rows = layoutComponentRows(
    [view("orca-header", 1)],
    () => [],
    liveLayout("settings-page", 350),
  );
  expect(rows.map(({ label }) => label)).toEqual(["App", "Header"]);
});

test.each([
  { headers: [], expected: [] },
  { headers: [view("orca-pane-header", 4)], expected: [4] },
])(
  "the active native terminal keeps its layout row with pane headers $expected",
  ({ headers, expected }) => {
    const rows = layoutComponentRows(headers, () => [], liveLayout("terminal-page", 0));
    expect(rows.map(({ label }) => label)).toEqual([
      "App",
      "Pages",
      "TerminalPage",
      ...expected.map(() => "PaneHeader"),
    ]);
    expect(rows[2]).toMatchObject({
      depth: 2,
      selection: { kind: "layout", layoutId: "terminal-page" },
      viewIds: expected,
    });
  },
);

test("the shipped layout puts its native terminal under Body before any mod view is captured", () => {
  const rows = layoutComponentRows([], () => []);
  expect(rows.map(({ label, depth }) => [label, depth])).toEqual([
    ["App", 0],
    ["Body", 1],
    ["MainContent", 2],
    ["TerminalPage", 3],
  ]);
});

test("an unreadable live layout falls back to the app layout", () => {
  expect(currentLayoutTree({ nope: true }).name).toBe("App");
  expect(currentLayoutTree(undefined).name).toBe("App");
});

test.each([
  { active: "terminal-page", hidden: false, labels: ["Workspaces", "TerminalPage"] },
  { active: "welcome-page", hidden: true, labels: ["WelcomePage"] },
])(
  "reads the host layout with $active active and sidebar hidden=$hidden",
  ({ active, hidden, labels }) => {
    const live = currentLayoutTree({
      id: "root",
      type: "column",
      children: [
        {
          id: "body",
          type: "row",
          children: [
            { id: "left-sidebar", type: "block", hidden, content: mod("orca-workspaces") },
            {
              id: "main-content",
              type: "stack",
              active,
              children: [
                { id: "terminal-page", type: "block", content: { tab: "active" } },
                { id: "welcome-page", type: "block", content: mod("orca-welcome-page") },
              ],
              floating: [
                {
                  id: "floating-workspace",
                  edge: "bottom",
                  align: "end",
                  content: mod("orca-floating-workspace"),
                },
              ],
            },
          ],
        },
      ],
    });
    const captured = [
      view("orca-workspaces", 1),
      view("orca-welcome-page", 2),
      view("orca-floating-workspace", 3),
    ];
    expect(layoutComponentRows(captured, () => [], live).map(({ label }) => label)).toEqual([
      "App",
      "Body",
      ...labels.slice(0, -1),
      "MainContent",
      labels.at(-1),
      "FloatingWorkspace",
    ]);
  },
);

test("the footer groups its slots and the status bar into left and right regions", () => {
  const tree = layoutTree({
    type: "row",
    id: "bottom-bar",
    children: [
      { type: "block", id: "bottom-navigation" },
      { type: "block", id: "bottom-status-bar" },
      { type: "block", id: "bottom-keep-awake" },
    ],
  });
  expect(tree.name).toBe("Footer");
  expect(tree.children.map(({ name, children }) => [name, children.map((c) => c.name)])).toEqual([
    ["LeftRegion", ["BottomNavigation", "BottomStatusBar"]],
    ["RightRegion", ["BottomKeepAwake"]],
  ]);
});

test("the skeleton lists the visible layout before any view is captured", () => {
  const rows = layoutSkeletonRows(liveLayout("terminal-page", 0));
  expect(rows.map(({ label, depth, coverage }) => [label, depth, coverage])).toEqual([
    ["App", 0, "layout"],
    ["Header", 1, "pending"],
    ["Pages", 1, "layout"],
    ["TerminalPage", 2, "layout"],
    ["PaneHeader", 3, "pending"],
  ]);
  expect(rows.filter((row) => row.toggleOnly).map((row) => row.label)).toEqual([
    "Header",
    "PaneHeader",
  ]);
});

test.for([
  {
    layoutId: "LeftRegion",
    expected: [...BOTTOM_BAR__LEFT_REGION.map((slot) => slot.id), BOTTOM_BAR__FILL.id],
  },
  { layoutId: "RightRegion", expected: BOTTOM_BAR__RIGHT_REGION.map((slot) => slot.id) },
  { layoutId: "bottom-bar", expected: undefined },
  { layoutId: "body", expected: undefined },
])("layoutRegionMembers($layoutId)", ({ layoutId, expected }) => {
  expect(layoutRegionMembers(layoutId)).toEqual(expected);
});

function barRows(
  role: string,
  views: readonly ComponentTreeView[],
  componentRows: (view: ComponentTreeView) => readonly DevtoolsRow[] = () => [],
) {
  const bar = layoutTree({
    type: "row",
    id: "bar",
    children: [{ type: "block", id: "slot", content: mod(role) }],
  });
  return layoutComponentRows(views, componentRows, bar).map(({ label, depth }) => [label, depth]);
}

const overlay = (route?: string) => ({
  overlay: '"o1"',
  ...(route === undefined ? {} : { route: JSON.stringify(route) }),
});

test.for([
  {
    name: "a closed keep-awake menu",
    views: [view("orca-bottom-keep-awake", 1)],
    expected: [
      ["Bar", 0],
      ["KeepComputerAwakeButton", 1],
    ],
  },
  {
    name: "an open keep-awake menu",
    views: [
      view("orca-bottom-keep-awake", 1),
      view("orca-bottom-keep-awake", 2, overlay("keep-awake-menu")),
    ],
    expected: [
      ["Bar", 0],
      ["KeepComputerAwakeButton", 1],
      ["Overlays", 0],
      ["KeepComputerAwakeDropdownMenu", 1],
    ],
  },
  {
    name: "the status bar",
    views: [view("orca-bottom-status-bar", 1)],
    expected: [
      ["Bar", 0],
      ["StatusBarButton", 1],
    ],
  },
  {
    name: "the floating workspace toggle",
    views: [view("orca-bottom-floating-workspace", 1)],
    expected: [
      ["Bar", 0],
      ["FloatingWorkspaceButton", 1],
    ],
  },
  {
    name: "an unnamed role",
    views: [view("orca-files", 1), view("orca-files", 2, overlay("entry-menu"))],
    expected: [
      ["Bar", 0],
      ["Files", 1],
      ["Overlays", 0],
      ["Files", 1],
    ],
  },
] as const)("the footer names $name", ({ views, expected }) => {
  expect(barRows(views[0].roleId, views)).toEqual(expected);
});

test.for([
  ["orca-status-ports", undefined, "PortsDropdownMenu"],
  ["orca-bottom-attention", "attention-list", "AgentsAndUpdatesDropdownMenu"],
  ["orca-bottom-attention", "cli-update-failure", "AgentsAndUpdatesUpdateFailedDialog"],
  ["orca-bottom-resource-manager", "resource-manager", "ResourceManagerDropdownMenu"],
  ["orca-bottom-resource-manager", "actions-menu", "ResourceManagerActionsDropdownMenu"],
  ["orca-bottom-resource-manager", "end-terminals-confirm", "ResourceManagerEndTerminalsDialog"],
  ["orca-bottom-resource-manager", "action-confirm", "ResourceManagerActionConfirmDialog"],
  ["orca-bottom-resource-manager", "space-manager", "ResourceManagerWorkspacesDialog"],
  ["orca-bottom-workspace-cleanup", "cleanup-progress", "WorkspaceCleanupDropdownMenu"],
  [
    "orca-bottom-floating-workspace",
    "floating-workspace-menu",
    "FloatingWorkspaceToggleDropdownMenu",
  ],
  ["orca-bottom-status-bar", "provider-detail", "StatusBarProviderUsageDropdownMenu"],
  ["orca-bottom-status-bar", "visibility-menu", "StatusBarVisibilityDropdownMenu"],
  ["orca-bottom-status-bar", "codex-reset-confirm", "StatusBarCodexResetDialog"],
  ["orca-bottom-keep-awake", "unknown-route", "BottomKeepAwake"],
] as const)("%s overlay %s is %s", ([role, route, expected]) => {
  const rows = barRows(role, [view(role, 1), view(role, 2, overlay(route))]);
  expect(rows.slice(-2)).toEqual([
    ["Overlays", 0],
    [expected, 1],
  ]);
});

test("the skeleton names a bottom bar entry before it is captured", () => {
  const bar = layoutTree({
    type: "row",
    id: "bar",
    children: [{ type: "block", id: "slot", content: mod("orca-status-ports") }],
  });
  expect(layoutSkeletonRows(bar).map(({ label }) => label)).toEqual(["Bar", "PortsButton"]);
});

function componentRow(
  runtimeInstanceId: number,
  label: string,
  depth: number,
  semanticId?: string,
) {
  return {
    id: `row-${runtimeInstanceId}-${label}-${semanticId ?? ""}`,
    selection: { kind: "jsx", runtimeInstanceId, renderId: 1, instanceId: depth, nodeId: depth },
    group: "BottomNavigation",
    label,
    description: label,
    depth,
    coverage: "native",
    nodeId: depth,
    ...(semanticId ? { semanticId } : {}),
  } as DevtoolsRow;
}

const navigationRows = (view: ComponentTreeView): DevtoolsRow[] =>
  view.props?.overlay
    ? [componentRow(view.runtimeInstanceId, "UsageStatsDialog.render", 0)]
    : [
        componentRow(view.runtimeInstanceId, "BottomNavigation.render", 0),
        componentRow(view.runtimeInstanceId, "BottomNavigation.navigationButtons", 1),
        componentRow(view.runtimeInstanceId, "navButton", 2, BOTTOM_NAVIGATION__AGENTS_TOOLTIP_ID),
        componentRow(view.runtimeInstanceId, "IconButton", 3),
        componentRow(view.runtimeInstanceId, "navButton", 2, BOTTOM_NAVIGATION__STATS_TOOLTIP_ID),
        componentRow(view.runtimeInstanceId, "navButton", 2, BOTTOM_NAVIGATION__TASKS_TOOLTIP_ID),
        componentRow(
          view.runtimeInstanceId,
          "navButton",
          2,
          BOTTOM_NAVIGATION__SETTINGS_TOOLTIP_ID,
        ),
        componentRow(view.runtimeInstanceId, "navButton", 2, BOTTOM_NAVIGATION__HELP_TOOLTIP_ID),
        componentRow(view.runtimeInstanceId, "divider", 2),
      ];

const navigationButtons = [
  ["AgentsSettingsButton", 1],
  ["IconButton", 2],
  ["StatsButton", 1],
  ["TasksButton", 1],
  ["SettingsButton", 1],
  ["HelpButton", 1],
  ["Divider", 1],
];

test.for([
  {
    name: "closed",
    views: [view("orca-bottom-navigation", 1)],
    expected: [["Bar", 0], ...navigationButtons],
  },
  {
    name: "with the stats dialog open",
    views: [
      view("orca-bottom-navigation", 1),
      view("orca-bottom-navigation", 2, overlay("usage-stats")),
    ],
    expected: [
      ["Bar", 0],
      ...navigationButtons,
      ["Overlays", 0],
      ["StatsDialog", 1],
      ["UsageStatsDialog.render", 2],
    ],
  },
] as const)("the navigation shows its buttons directly when $name", ({ views, expected }) => {
  expect(barRows("orca-bottom-navigation", views, navigationRows)).toEqual(expected);
});

test("the navigation keeps rows it cannot name next to the named buttons", () => {
  const rows = (current: ComponentTreeView) => [
    componentRow(current.runtimeInstanceId, "BottomNavigation.render", 0),
    componentRow(current.runtimeInstanceId, "navButton", 1, BOTTOM_NAVIGATION__AGENTS_TOOLTIP_ID),
    componentRow(current.runtimeInstanceId, "navButton", 1),
    componentRow(current.runtimeInstanceId, "orphan", 0),
  ];
  expect(barRows("orca-bottom-navigation", [view("orca-bottom-navigation", 1)], rows)).toEqual([
    ["Bar", 0],
    ["AgentsSettingsButton", 1],
    ["navButton", 1],
    ["orphan", 1],
  ]);
});

test("the navigation falls back to its view row when no button is identified", () => {
  const rows = (current: ComponentTreeView) => [
    componentRow(current.runtimeInstanceId, "BottomNavigation.render", 0),
  ];
  expect(barRows("orca-bottom-navigation", [view("orca-bottom-navigation", 1)], rows)).toEqual([
    ["Bar", 0],
    ["Navigation", 1],
    ["BottomNavigation.render", 2],
  ]);
});

test("a region keeps the view ids of buttons shown without their view row", () => {
  const footer = layoutTree({
    type: "row",
    id: "bottom-bar",
    children: [
      { type: "block", id: "bottom-navigation", content: mod("orca-bottom-navigation") },
      { type: "block", id: "bottom-status-bar", content: mod("orca-bottom-status-bar") },
    ],
  });
  const rows = layoutComponentRows(
    [view("orca-bottom-navigation", 1), view("orca-bottom-status-bar", 2)],
    navigationRows,
    footer,
  );
  expect(rows.find((row) => row.label === "LeftRegion")?.viewIds).toEqual([1, 2]);
  expect(rows.find((row) => row.label === "Footer")?.viewIds).toEqual([1, 2]);
});

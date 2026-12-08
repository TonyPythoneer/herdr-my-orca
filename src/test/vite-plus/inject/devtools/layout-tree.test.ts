import { expect, test } from "vitest";
import {
  BOTTOM_BAR__LEFT_REGION,
  BOTTOM_BAR__RIGHT_REGION,
} from "@/config/layouts/bottom-bar-regions";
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
    ["LeftArea", 2],
    ["Under", 3],
    ["WorkBody", 4],
    ["MainContent", 5],
    ["TerminalPage", 6],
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

test("the bottom bar groups its slots into left and right regions", () => {
  const tree = layoutTree({
    type: "row",
    id: "bottom-bar",
    children: [
      { type: "block", id: "bottom-navigation" },
      { type: "block", id: "bottom-status-bar" },
      { type: "block", id: "bottom-keep-awake" },
    ],
  });
  expect(tree.children.map(({ name, children }) => [name, children.map((c) => c.name)])).toEqual([
    ["LeftRegion", ["BottomNavigation"]],
    ["BottomStatusBar", []],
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
  { layoutId: "LeftRegion", expected: BOTTOM_BAR__LEFT_REGION.map((slot) => slot.id) },
  { layoutId: "RightRegion", expected: BOTTOM_BAR__RIGHT_REGION.map((slot) => slot.id) },
  { layoutId: "bottom-bar", expected: undefined },
  { layoutId: "body", expected: undefined },
])("layoutRegionMembers($layoutId)", ({ layoutId, expected }) => {
  expect(layoutRegionMembers(layoutId)).toEqual(expected);
});

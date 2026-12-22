import { expect, test } from "vite-plus/test";
import { MAIN_LAYOUT } from "@/settings/layouts/main";
import type { LayoutConfigNode } from "@/settings/layouts/layout-schema";
import { aotFixture, preorderIds } from "@/test/support/aot-tree-fixture";
import type { DevtoolsRow } from "@/devtools/models/devtools-view.types";
import type { ComponentTreeView } from "@/devtools/services/component-tree";
import {
  aotLayoutTree,
  componentLabel,
  layoutComponentRows,
  layoutSkeletonRows,
  roleLabel,
} from "@/devtools/models/layout-tree";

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

const overlay = (route: string) => ({ overlay: '"o1"', route: JSON.stringify(route) });

const bar: LayoutConfigNode = {
  id: "bar",
  type: "row",
  children: [{ id: "slot", type: "block", content: mod("orca-bottom-keep-awake") }],
};
const pages: LayoutConfigNode = {
  id: "pages",
  type: "stack",
  active: "a",
  children: [
    { id: "a", type: "block" },
    { id: "b", type: "block" },
  ],
};
const gone: LayoutConfigNode = { id: "gone", type: "block", hidden: true };
const fixture: LayoutConfigNode = {
  id: "root",
  type: "column",
  children: [bar, pages, gone],
};

function rowsFor(
  views: readonly ComponentTreeView[],
  live: unknown = fixture,
  callsites: Record<string, string> = {},
): [string, number, string][] {
  const tree = aotLayoutTree(aotFixture(fixture, callsites), live);
  return layoutComponentRows(views, () => [], tree, callsites).map(
    ({ label, depth, description }) => [label, depth, description] as [string, number, string],
  );
}

test("the layout rows follow the AOT layout one to one", () => {
  const rows = layoutSkeletonRows(aotLayoutTree(aotFixture(), MAIN_LAYOUT));
  const layoutRows = rows.filter((row) => row.selection.kind === "layout");
  expect(layoutRows.map((row) => row.label)).toEqual(preorderIds(MAIN_LAYOUT).map(componentLabel));
});

test("a missing AOT tree is reported instead of guessed", () => {
  expect(aotLayoutTree(undefined, MAIN_LAYOUT)).toEqual({
    id: "aot-tree-missing",
    kind: "error",
    mounts: [],
    nativeTerminal: false,
    state: [],
    children: [],
  });
});

test.for([
  ["orca-bottom-keep-awake", "bottom-keep-awake"],
  ["orca-header", "header"],
  ["other-mod", "other-mod"],
  ["orca-orca-x", "orca-x"],
] as const)("roleLabel(%s) is %s", ([role, expected]) => {
  expect(roleLabel(role)).toBe(expected);
});

test.for([
  ["root", "Root"],
  ["header-tab-bar", "HeaderTabBar"],
  ["outside-layout", "OutsideLayout"],
  ["bottom-keep-awake", "BottomKeepAwake"],
  ["already-pascal", "AlreadyPascal"],
] as const)("componentLabel(%s) is %s", ([id, expected]) => {
  expect(componentLabel(id)).toBe(expected);
});

const header: [string, number, string][] = [
  ["Root", 0, "layout region · root · column"],
  ["Bar", 1, "layout region · bar · row"],
  ["Slot", 2, "layout region · slot · block"],
];

const tail: [string, number, string][] = [
  ["Pages", 1, "layout region · pages · stack"],
  ["A", 2, "layout region · a · block"],
  ["B", 2, "layout region · b · block · inactive tab"],
  ["Gone", 1, "layout region · gone · block · hidden"],
];

test.for([
  {
    name: "a placed view and its overlay",
    views: [
      view("orca-bottom-keep-awake", 1),
      view("orca-bottom-keep-awake", 2, overlay("keep-awake-menu")),
    ],
    live: fixture,
    expected: [
      ...header,
      ["BottomKeepAwake", 3, "orca-bottom-keep-awake · View 1"],
      ...tail,
      ["OutsideLayout", 0, "layout region · views not placed in the layout"],
      ["BottomKeepAwake", 1, "orca-bottom-keep-awake · View 2"],
    ],
  },
  {
    name: "a live layout missing one stack child",
    views: [view("orca-bottom-keep-awake", 1)],
    live: {
      id: "root",
      type: "column",
      children: [bar, { ...pages, children: [{ id: "a", type: "block" }] }, gone],
    },
    expected: [
      ...header,
      ["BottomKeepAwake", 3, "orca-bottom-keep-awake · View 1"],
      ["Pages", 1, "layout region · pages · stack"],
      ["A", 2, "layout region · a · block"],
      ["B", 2, "layout region · b · block · not in the live layout"],
      ["Gone", 1, "layout region · gone · block · hidden"],
    ],
  },
  {
    name: "a live layout with an extra node",
    views: [view("orca-bottom-keep-awake", 1)],
    live: {
      id: "root",
      type: "column",
      children: [
        { ...bar, children: [...(bar.children ?? []), { id: "extra", type: "block" }] },
        pages,
        gone,
      ],
    },
    expected: [
      ...header,
      ["BottomKeepAwake", 3, "orca-bottom-keep-awake · View 1"],
      ["Extra", 2, "layout region · extra · block · only in the live layout"],
      ...tail,
    ],
  },
] as const)("the tree shows $name", ({ views, live, expected }) => {
  expect(rowsFor(views, live)).toEqual(expected);
});

function sourceRow(sourceId: string): DevtoolsRow {
  return {
    id: `row-${sourceId}`,
    selection: { kind: "jsx", runtimeInstanceId: 1, renderId: 1, instanceId: 1, nodeId: 1 },
    group: "",
    label: "BottomNavigation.render",
    description: `${sourceId} → native`,
    depth: 0,
    coverage: "native",
    sourceId,
    nodeId: 1,
  };
}

test("component rows missing from the AOT callsites are marked", () => {
  const callsites = { "src/app/known.tsx#L1:C1": "BottomNavigation.render" };
  const tree = aotLayoutTree(aotFixture(fixture, callsites), fixture);
  const rows = layoutComponentRows(
    [view("orca-bottom-keep-awake", 1)],
    () => [sourceRow("src/app/known.tsx#L1:C1"), sourceRow("src/app/new.tsx#L9:C9")],
    tree,
    callsites,
  );
  const descriptions = rows
    .filter((row) => row.label === "BottomNavigation.render")
    .map((row) => row.description);
  expect(descriptions).toEqual([
    "src/app/known.tsx#L1:C1 → native",
    "src/app/new.tsx#L9:C9 → native · not in AOT",
  ]);
});

test("the skeleton lists every mount as pending and never drops a hidden node", () => {
  const rows = layoutSkeletonRows(aotLayoutTree(aotFixture(fixture), fixture));
  expect(rows.map(({ label, depth, coverage }) => [label, depth, coverage])).toEqual([
    ["Root", 0, "layout"],
    ["Bar", 1, "layout"],
    ["Slot", 2, "layout"],
    ["BottomKeepAwake", 3, "pending"],
    ["Pages", 1, "layout"],
    ["A", 2, "layout"],
    ["B", 2, "layout"],
    ["Gone", 1, "layout"],
  ]);
  expect(rows.filter((row) => row.label === "BottomKeepAwake")[0]).toMatchObject({
    description: "orca-bottom-keep-awake · waiting to render",
    toggleOnly: true,
  });
});

test("layout rows collect the view ids below them", () => {
  const tree = aotLayoutTree(aotFixture(fixture), fixture);
  const rows = layoutComponentRows([view("orca-bottom-keep-awake", 1)], () => [], tree, {});
  expect(rows.find((row) => row.label === "Root")?.viewIds).toEqual([1]);
  expect(rows.find((row) => row.label === "Slot")?.viewIds).toEqual([1]);
  expect(rows.find((row) => row.label === "Pages")?.viewIds).toEqual([]);
});

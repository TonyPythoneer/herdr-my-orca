import { expect, test } from "vite-plus/test";
import { MAIN_LAYOUT } from "@/app";
import type { LayoutConfigNode } from "@/config/layouts/layout-schema";
import { aotFixture, preorderIds } from "@/test/support/aot-tree-fixture";
import type { DevtoolsRow } from "@/vite-plus/inject/devtools/devtools-view";
import type { ComponentTreeView } from "@/vite-plus/inject/observability/component-tree";
import {
  aotLayoutTree,
  layoutComponentRows,
  layoutSkeletonRows,
  roleLabel,
} from "@/vite-plus/inject/devtools/layout-tree";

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
  expect(layoutRows.map((row) => row.label)).toEqual(preorderIds(MAIN_LAYOUT));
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

const header: [string, number, string][] = [
  ["root", 0, "layout root · column · aot build test-build"],
  ["bar", 1, "layout bar · row"],
  ["slot", 2, "layout slot · block"],
];

const tail: [string, number, string][] = [
  ["pages", 1, "layout pages · stack"],
  ["a", 2, "layout a · block"],
  ["b", 2, "layout b · block · inactive"],
  ["gone", 1, "layout gone · block · hidden"],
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
      ["bottom-keep-awake", 3, "orca-bottom-keep-awake · View 1"],
      ...tail,
      ["outside-layout", 0, "views not placed in the layout"],
      ["bottom-keep-awake", 1, "orca-bottom-keep-awake · View 2"],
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
      ["bottom-keep-awake", 3, "orca-bottom-keep-awake · View 1"],
      ["pages", 1, "layout pages · stack"],
      ["a", 2, "layout a · block"],
      ["b", 2, "layout b · block · missing-in-live"],
      ["gone", 1, "layout gone · block · hidden"],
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
      ["bottom-keep-awake", 3, "orca-bottom-keep-awake · View 1"],
      ["extra", 2, "layout extra · block · only-in-live"],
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
  const callsites = { "src/ui/known.tsx#L1:C1": "BottomNavigation.render" };
  const tree = aotLayoutTree(aotFixture(fixture, callsites), fixture);
  const rows = layoutComponentRows(
    [view("orca-bottom-keep-awake", 1)],
    () => [sourceRow("src/ui/known.tsx#L1:C1"), sourceRow("src/ui/new.tsx#L9:C9")],
    tree,
    callsites,
  );
  const descriptions = rows
    .filter((row) => row.label === "BottomNavigation.render")
    .map((row) => row.description);
  expect(descriptions).toEqual([
    "src/ui/known.tsx#L1:C1 → native",
    "src/ui/new.tsx#L9:C9 → native · not in AOT",
  ]);
});

test("the skeleton lists every mount as pending and never drops a hidden node", () => {
  const rows = layoutSkeletonRows(aotLayoutTree(aotFixture(fixture), fixture));
  expect(rows.map(({ label, depth, coverage }) => [label, depth, coverage])).toEqual([
    ["root", 0, "layout"],
    ["bar", 1, "layout"],
    ["slot", 2, "layout"],
    ["bottom-keep-awake", 3, "pending"],
    ["pages", 1, "layout"],
    ["a", 2, "layout"],
    ["b", 2, "layout"],
    ["gone", 1, "layout"],
  ]);
  expect(rows.filter((row) => row.label === "bottom-keep-awake")[0]).toMatchObject({
    description: "orca-bottom-keep-awake · not rendered",
    toggleOnly: true,
  });
});

test("layout rows collect the view ids below them", () => {
  const tree = aotLayoutTree(aotFixture(fixture), fixture);
  const rows = layoutComponentRows([view("orca-bottom-keep-awake", 1)], () => [], tree, {});
  expect(rows.find((row) => row.label === "root")?.viewIds).toEqual([1]);
  expect(rows.find((row) => row.label === "slot")?.viewIds).toEqual([1]);
  expect(rows.find((row) => row.label === "pages")?.viewIds).toEqual([]);
});

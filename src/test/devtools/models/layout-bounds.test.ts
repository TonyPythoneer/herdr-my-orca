import { expect, test } from "vite-plus/test";
import { MAIN_LAYOUT } from "@/settings/layouts/main";
import { type LayoutConfigNode, parseLayoutConfig } from "@/settings/layouts/layout-schema";
import { windowLayoutBounds, type WindowMetrics } from "@/devtools/models/layout-bounds";

const MAC: WindowMetrics = {
  viewport: { width: 1440, height: 900 },
  zoom: 1,
  platform: "macos",
  titlebar: "none",
};

function withNode(id: string, patch: Record<string, unknown>): LayoutConfigNode {
  const visit = (node: LayoutConfigNode): LayoutConfigNode => ({
    ...node,
    ...(node.id === id ? patch : {}),
    ...(node.children ? { children: node.children.map(visit) } : {}),
  });
  return visit(MAIN_LAYOUT);
}

test.each([
  {
    name: "body",
    layout: MAIN_LAYOUT,
    target: "body",
    metrics: MAC,
    expected: { x: 0, y: 32, width: 1440, height: 844 },
  },
  {
    name: "bottom bar",
    layout: MAIN_LAYOUT,
    target: "footer",
    metrics: MAC,
    expected: { x: 0, y: 876, width: 1440, height: 24 },
  },
  {
    name: "terminal page",
    layout: MAIN_LAYOUT,
    target: "terminal-page",
    metrics: MAC,
    expected: { x: 280, y: 32, width: 810, height: 844 },
  },
  {
    name: "terminal page with the right sidebar collapsed",
    layout: withNode("right-sidebar", { size: { px: 0 } }),
    target: "terminal-page",
    metrics: MAC,
    expected: { x: 280, y: 32, width: 1160, height: 844 },
  },
  {
    name: "terminal page with the right sidebar hidden",
    layout: withNode("right-sidebar", { hidden: true }),
    target: "terminal-page",
    metrics: MAC,
    expected: { x: 280, y: 32, width: 1160, height: 844 },
  },
  {
    name: "terminal page beside a sidebar dragged past its max",
    layout: withNode("left-sidebar", { size: { px: 640 } }),
    target: "terminal-page",
    metrics: MAC,
    expected: { x: 500, y: 32, width: 590, height: 844 },
  },
  {
    name: "body at zoom 1.25",
    layout: MAIN_LAYOUT,
    target: "body",
    metrics: { ...MAC, zoom: 1.25 },
    expected: { x: 0, y: 32, width: 1152, height: 664 },
  },
  {
    name: "body below the macOS title strip",
    layout: MAIN_LAYOUT,
    target: "body",
    metrics: { ...MAC, titlebar: "system" },
    expected: { x: 0, y: 60, width: 1440, height: 816 },
  },
  {
    name: "inactive terminal page",
    layout: withNode("main-content", { active: "welcome-page" }),
    target: "terminal-page",
    metrics: MAC,
    expected: undefined,
  },
  {
    name: "synthetic bottom region",
    layout: MAIN_LAYOUT,
    target: "LeftRegion",
    metrics: MAC,
    expected: undefined,
  },
  {
    name: "floating block",
    layout: MAIN_LAYOUT,
    target: "floating-workspace",
    metrics: MAC,
    expected: undefined,
  },
  { name: "unknown id", layout: MAIN_LAYOUT, target: "missing", metrics: MAC, expected: undefined },
  {
    name: "linux window",
    layout: MAIN_LAYOUT,
    target: "body",
    metrics: { ...MAC, platform: "linux" },
    expected: undefined,
  },
])("locates $name", ({ layout, target, metrics, expected }) => {
  expect(windowLayoutBounds(layout, target, metrics)).toEqual(expected);
});

const spacedLayout = parseLayoutConfig({
  id: "root",
  type: "column",
  padding: [10, 20],
  border: {},
  children: [
    {
      id: "split",
      type: "row",
      gap: 4,
      divider: {},
      children: [
        { id: "first", type: "block", size: { weight: 1 }, content: { mod: "a" } },
        { id: "second", type: "block", size: { weight: 3 }, min: 1200, content: { mod: "b" } },
      ],
    },
    {
      id: "pages",
      type: "stack",
      size: { px: 200 },
      header: { position: "bottom" },
      children: [{ id: "page", type: "block", content: { mod: "c" } }],
    },
  ],
});

test.each([
  { target: "first", expected: { x: 21, y: 11, width: 193, height: 678 } },
  { target: "second", expected: { x: 219, y: 11, width: 1200, height: 678 } },
  { target: "page", expected: { x: 21, y: 689, width: 1398, height: 170 } },
])(
  "applies padding, border, gap, divider, min and stack header to $target",
  ({ target, expected }) => {
    expect(windowLayoutBounds(spacedLayout, target, MAC)).toEqual(expected);
  },
);

test.each([
  { name: "NaN weight", first: { size: { weight: Number.NaN } } },
  { name: "infinite weight", first: { size: { weight: Number.POSITIVE_INFINITY } } },
  { name: "NaN px", first: { size: { px: Number.NaN } } },
  { name: "infinite px", first: { size: { px: Number.POSITIVE_INFINITY } } },
  {
    name: "NaN min and infinite max",
    first: { size: { weight: 1 }, min: Number.NaN, max: Number.POSITIVE_INFINITY },
  },
  { name: "negative weight", first: { size: { weight: -2 } } },
])("terminates with finite bounds for $name", ({ first }) => {
  const layout = {
    id: "root",
    type: "row",
    gap: Number.NaN,
    padding: Number.POSITIVE_INFINITY,
    children: [
      { id: "first", type: "block", content: { mod: "a" }, ...first },
      { id: "second", type: "block", size: { weight: 1 }, content: { mod: "b" } },
    ],
  } as unknown as LayoutConfigNode;
  const rect = windowLayoutBounds(layout, "first", MAC);
  expect(rect).toBeDefined();
  expect(Object.values(rect ?? {}).every(Number.isFinite)).toBe(true);
});

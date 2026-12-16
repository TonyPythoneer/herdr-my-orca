import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import type { LayoutConfigNode } from "@/settings/layouts/layout-schema";
import { MAIN_LAYOUT } from "@/settings/layouts/main";
import {
  BOTTOM_BAR__FILL,
  BOTTOM_BAR__LEFT_REGION,
  BOTTOM_BAR__RIGHT_REGION,
  BOTTOM_BAR__RIGHT_REGION_PX,
  type BottomBarSlot,
} from "@/settings/layouts/bottom-bar-regions";
import { BOTTOM_STATUS_BAR__HEIGHT_PX } from "@/settings/ui-settings/bottom-status-bar-layout";
import { layoutBounds, type LayoutRect } from "@/vite-plus/inject/devtools/layout-bounds";

const VIEWPORT: LayoutRect = { x: 0, y: 0, width: 1280, height: 24 };
const SLOTS = [
  ...BOTTOM_BAR__LEFT_REGION.map((slot) => slot.id),
  BOTTOM_BAR__FILL.id,
  ...BOTTOM_BAR__RIGHT_REGION.map((slot) => slot.id),
];

function slotNode(slot: BottomBarSlot): LayoutConfigNode {
  return { id: slot.id, type: "block", size: { px: slot.px } };
}

function oldFlatLayout(px: (slot: BottomBarSlot) => number): LayoutConfigNode {
  return {
    id: "root",
    type: "column",
    children: [
      {
        id: "bottom-bar",
        type: "row",
        size: { px: BOTTOM_STATUS_BAR__HEIGHT_PX },
        gap: 0,
        resizable: false,
        children: [
          ...BOTTOM_BAR__LEFT_REGION.map((slot) => slotNode({ ...slot, px: px(slot) })),
          { id: BOTTOM_BAR__FILL.id, type: "block", size: { weight: 1 } },
          ...[...BOTTOM_BAR__RIGHT_REGION]
            .reverse()
            .map((slot) => slotNode({ ...slot, px: px(slot) })),
        ],
      },
    ],
  };
}

function newFooterLayout(rightRegionPx: number): LayoutConfigNode {
  const footer = (MAIN_LAYOUT.children ?? []).find((child) => child.id === "footer");
  assert.ok(footer, "missing footer in the shipped layout");
  return {
    id: "root",
    type: "column",
    children: [
      {
        ...footer,
        children: footer.children?.map((child) =>
          child.id === "right-region" ? { ...child, size: { px: rightRegionPx } } : child,
        ),
      },
    ],
  };
}

function boundsOf(layout: LayoutConfigNode, id: string): LayoutRect | undefined {
  return layoutBounds(layout, id, VIEWPORT);
}

function withSlotPx(layout: LayoutConfigNode, id: string, px: number): LayoutConfigNode {
  return {
    ...layout,
    ...(layout.id === id ? { size: { px } } : {}),
    ...(layout.children
      ? { children: layout.children.map((child) => withSlotPx(child, id, px)) }
      : {}),
  };
}

test.for(SLOTS.map((id) => ({ id })) as { id: string }[])(
  "the slot $id keeps its rectangle",
  ({ id }) => {
    const width = (slot: BottomBarSlot) => slot.px;
    assert.deepEqual(
      boundsOf(newFooterLayout(BOTTOM_BAR__RIGHT_REGION_PX), id),
      boundsOf(oldFlatLayout(width), id),
    );
  },
);

test("a wider floating-workspace slot keeps every rectangle equal", () => {
  const width = (slot: BottomBarSlot) => (slot.id === "bottom-floating-workspace" ? 45 : slot.px);
  const old = oldFlatLayout(width);
  const floating = BOTTOM_BAR__RIGHT_REGION.find((slot) => slot.id === "bottom-floating-workspace");
  assert.ok(floating, "missing the floating-workspace slot");
  const rightRegionPx = BOTTOM_BAR__RIGHT_REGION_PX - floating.px + 45;
  const next = withSlotPx(newFooterLayout(rightRegionPx), "bottom-floating-workspace", 45);
  for (const id of SLOTS) assert.deepEqual(boundsOf(next, id), boundsOf(old, id), id);
});

import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { footerPopoverPosition } from "../../../../src/composables/bottom-status-bar/footer-popover-placement.js";

const viewport = { width: 1280, height: 800 };
const collisionPadding = { top: 8, right: 8, bottom: 32, left: 8 };

test("footerPopoverPosition aligns a popup above the trigger and clamps at the viewport edges", () => {
  const placement = {
    side: "top" as const,
    align: "start" as const,
    offset: 8,
    size: { width: 440, height: 400 },
    collisionPadding,
  };
  assert.deepEqual(
    footerPopoverPosition(
      { bounds: { x: 0, y: 500, width: 20, height: 20 }, position: { x: 0, y: 0 } },
      placement,
      viewport,
    ),
    { x: 8, y: 92 },
  );
  assert.deepEqual(
    footerPopoverPosition(
      { bounds: { x: 1260, y: 500, width: 20, height: 20 }, position: { x: 0, y: 0 } },
      placement,
      viewport,
    ),
    { x: 832, y: 92 },
  );
  assert.deepEqual(
    footerPopoverPosition(
      { bounds: { x: 600, y: 500, width: 40, height: 20 }, position: { x: 0, y: 0 } },
      placement,
      viewport,
    ),
    { x: 600, y: 92 },
  );
});

test("footerPopoverPosition supports end alignment, bottom placement, and point-only events", () => {
  assert.deepEqual(
    footerPopoverPosition(
      { position: { x: 1279, y: 790 } },
      {
        side: "bottom",
        align: "end",
        offset: 8,
        size: { width: 416, height: 640 },
        collisionPadding,
      },
      viewport,
    ),
    { x: 856, y: 128 },
  );
});

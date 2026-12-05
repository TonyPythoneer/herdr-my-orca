import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { footerPanelPlacement } from "../../../../ui/regions/bottom-status-bar/footer-panel-placement.js";

const viewport = { width: 1000, height: 800 };

test.for([
  [700, 256, 444, 256],
  [100, 256, 8, 256],
  [null, 320, 672, 320],
  [990, 2000, 8, 984],
] as const)("trigger right %s, width %i → x %i, width %i", ([right, width, x, expected]) => {
  const placement = footerPanelPlacement(right, width, viewport);
  assert.deepEqual(placement, {
    at: { x, y: 8 },
    width: expected,

    height: 800 - 24 - 8 - 8,
  });
});

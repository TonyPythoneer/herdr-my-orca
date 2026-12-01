import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import {
  layoutSidebarEase,
  settingsFrom,
  settingsStabilized,
  sidebarMotionMs,
  sidebarPlan,
} from "../../../../src/composables/sidebar-visibility/sidebar-plan";

const idle = { openPx: 200, busy: false, goal: undefined, p: 0 };

it("layoutSidebarEase is monotonic from 0 to 1", () => {
  assert.ok(Math.abs(layoutSidebarEase(0)) < 1e-6);
  assert.ok(Math.abs(layoutSidebarEase(1) - 1) < 1e-6);
  let last = 0;
  for (let x = 0.1; x <= 1; x += 0.1) {
    const y = layoutSidebarEase(x);
    assert.ok(y >= last);
    last = y;
  }
});

it("sidebarMotionMs grows with distance", () => {
  assert.ok(sidebarMotionMs(1) > sidebarMotionMs(0));
});

it("sidebarPlan targets closed for a hidden node and open otherwise", () => {
  assert.deepEqual(sidebarPlan(idle, { hidden: true } as never), { open: 200, target: 1, from: 0 });
  const visible = sidebarPlan(idle, { size: { px: 100 } } as never);
  assert.deepEqual(visible, { open: 200, target: 0, from: 0.5 });
});

it("sidebarPlan reverses a running animation from its progress", () => {
  const busy = { ...idle, busy: true, goal: 1, p: 0.4 };
  assert.deepEqual(sidebarPlan(busy, null), { open: 200, target: 0, from: 0.4 });
  assert.equal(sidebarPlan({ ...busy, goal: 0 }, null).target, 1);
});

it("settingsFrom and settingsStabilized follow hidden state", () => {
  assert.equal(settingsFrom({ hidden: true } as never, 7), 1);
  assert.equal(settingsFrom({ size: { px: 9 } } as never, 7), 9);
  assert.equal(settingsFrom(null, 7), 7);
  assert.equal(settingsStabilized(0, { hidden: true } as never, 1), true);
  assert.equal(settingsStabilized(5, { size: { px: 5 } } as never, 5), true);
  assert.equal(settingsStabilized(5, { size: { px: 4 } } as never, 4), false);
});

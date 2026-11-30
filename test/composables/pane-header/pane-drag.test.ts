import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { PaneDrag } from "../../../src/composables/pane-header/pane-drag";

const cx = {
  timer: { every: () => ({ cancel() {} }) },
  notify() {},
} as never;

it("a press without movement ends as a click and leaves no drag state", () => {
  const drag = new PaneDrag();
  drag.start({ x: 0, y: 200 }, "p", "tty", cx);
  assert.notEqual(drag.pollTimer, null);
  assert.equal(drag.end({ x: 0, y: 200 }, cx), true);
  assert.deepEqual([drag.dragStart, drag.pollTimer, drag.isDragging], [null, null, false]);
});

it("ending without a started drag is not a click", () => {
  assert.equal(new PaneDrag().end({ x: 0, y: 0 }, cx), false);
});

it("abandon clears the press and its timer", () => {
  const drag = new PaneDrag();
  drag.start({ x: 1, y: 1 }, "p", null, cx);
  drag.abandon();
  assert.deepEqual([drag.dragStart, drag.pollTimer], [null, null]);
});

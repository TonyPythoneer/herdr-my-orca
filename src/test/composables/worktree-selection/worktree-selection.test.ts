import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import {
  filterBranches,
  filterCheckouts,
  isBranchRow,
  isCheckout,
  rowKey,
  selectedIndex,
  steppedSelectionKey,
} from "../../../../src/composables/worktree-selection/worktree-selection.js";
import type { BranchRow, WorktreeCheckout } from "../../../../src/services/worktrees/helpers.js";

const checkout = (path: string, branch: string | null): WorktreeCheckout =>
  ({ path, branch }) as WorktreeCheckout;
const branch = (name: string): BranchRow => ({ branch: name, held: null }) as BranchRow;

test("rows are keyed by path for checkouts and by name for branches", () => {
  assert.equal(rowKey(checkout("/a", "x")), "/a");
  assert.equal(rowKey(branch("main")), "main");
  assert.ok(isCheckout(checkout("/a", null)) && !isBranchRow(checkout("/a", null)));
  assert.ok(isBranchRow(branch("main")) && !isCheckout(branch("main")));
});

test("filters match case-insensitively and an empty filter keeps every row", () => {
  const list = [checkout("/repo/a", "Feature"), checkout("/repo/b", null)];
  assert.deepEqual(filterCheckouts(list, " FEAT "), [list[0]]);
  assert.equal(filterCheckouts(list, "").length, 2);
  assert.deepEqual(filterBranches([branch("main"), branch("dev")], "DE"), [branch("dev")]);
});

test("selection defaults to the first row and steps with wraparound", () => {
  const rows = [branch("a"), branch("b"), branch("c")];
  assert.equal(selectedIndex(rows, null), 0);
  assert.equal(selectedIndex(rows, "gone"), 0);
  assert.equal(steppedSelectionKey(rows, null, -1), "c");
  assert.equal(steppedSelectionKey(rows, "c", 1), "a");
  assert.equal(steppedSelectionKey([], "x", 1), "x");
});

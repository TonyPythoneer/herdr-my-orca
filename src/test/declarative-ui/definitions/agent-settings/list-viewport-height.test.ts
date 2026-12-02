import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { listViewportHeight } from "../../../../declarative-ui/definitions/agent-settings/list-viewport-height.ts";

test("each agent group is capped at 5.5 rows", () => {
  assert.equal(listViewportHeight(5), null);
  assert.equal(listViewportHeight(0), null);
  assert.equal(listViewportHeight(6), 310);
  assert.equal(listViewportHeight(6), 5.5 * 56 + 2);
  assert.equal(listViewportHeight(20), 5.5 * 56 + 2);
  assert.equal(listViewportHeight(2, true), 5.5 * 56 + 2);
});

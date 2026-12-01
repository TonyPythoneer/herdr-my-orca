import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import { stripLeadingAgentTitleDecoration as strip } from "../../../../src/services/tabs/tab-title.js";

test("drops a leading status symbol", () => {
  assert.equal(strip("✳ fix bug"), "fix bug");
  assert.equal(strip("⠋ working"), "working");
  assert.equal(strip("* note"), "note");
});
test("keeps symbol-only and plain titles", () => {
  assert.equal(strip("✳"), "✳");
  assert.equal(strip("plain"), "plain");
  assert.equal(strip(undefined), undefined);
});

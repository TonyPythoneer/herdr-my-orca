import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { diffWidth } from "../../../../declarative-ui/definitions/diff/native-diff.js";

test("diff width never drops below the minimum and grows with the longest row", () => {
  assert.equal(diffWidth([]), 300);
  assert.equal(diffWidth([{ kind: "", text: "a" }]), 300);
  assert.equal(
    diffWidth([
      { kind: "", text: "x".repeat(100) },
      { kind: "", text: "y" },
    ]),
    757,
  );
});

import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { diffWidth } from "@/app/components/terminal-panel/Diff.herdr";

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

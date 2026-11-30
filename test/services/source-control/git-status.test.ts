import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { parseStatus } from "../../../src/services/source-control/git-status";

it("parseStatus maps entries to marks, skips rename sources and honours the limit", () => {
  const out =
    ["?? new.ts", "!! dist/", " M a.ts", "R  b.ts", "a-old.ts", "D  c.ts"].join("\0") + "\0";
  const { marks, ignored } = parseStatus(out, "/repo", "/repo", 100);
  assert.deepEqual(marks, { "new.ts": "U", dist: "!", "a.ts": "M", "b.ts": "R", "c.ts": "D" });
  assert.deepEqual([...ignored], ["dist"]);
  assert.deepEqual(Object.keys(parseStatus(out, "/repo", "/repo", 1).marks), ["new.ts"]);
});

it("parseStatus drops entries outside the root and prefixes sub-directories", () => {
  const { marks } = parseStatus("?? x.ts\0", "/repo/sub", "/repo", 10);
  assert.deepEqual(marks, { "sub/x.ts": "U" });
  assert.deepEqual(parseStatus("?? x.ts\0", "/elsewhere", "/repo", 10).marks, {});
});

import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { searchResults, splitGlobs } from "../../../../src/services/files/text-search";

it("splitGlobs splits on top-level commas only", () => {
  assert.deepEqual(splitGlobs("*.ts, *.js"), ["*.ts", "*.js"]);
  assert.deepEqual(splitGlobs("*.{ts,js},src/**"), ["*.{ts,js}", "src/**"]);
  assert.deepEqual(splitGlobs("[a,b].ts,x"), ["[a,b].ts", "x"]);
  assert.deepEqual(splitGlobs("a\\,b,c"), ["a\\,b", "c"]);
  assert.deepEqual(splitGlobs(" , "), []);
});

it("searchResults groups matches by file and keeps colons in the text", () => {
  const results = searchResults("a.ts:3:5:const x = {a: 1}\na.ts:9:1:y\nb.ts:2:x:z\n");
  assert.equal(results.totalMatches, 3);
  assert.equal(results.fileCount, 2);
  assert.deepEqual(results.files[0], {
    path: "a.ts",
    matches: [
      { line: 3, column: 5, text: "const x = {a: 1}" },
      { line: 9, column: 1, text: "y" },
    ],
  });
  assert.equal(results.files[1].matches[0].column, 1);
  assert.equal(results.truncated, false);
});

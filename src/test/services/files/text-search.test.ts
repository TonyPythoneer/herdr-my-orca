import assert from "node:assert/strict";
import { it } from "vite-plus/test";
import { searchResults, splitGlobs } from "../../../../src/services/files/text-search";

it.each<[string, string, string[]]>([
  ["top-level commas", "*.ts, *.js", ["*.ts", "*.js"]],
  ["commas inside braces", "*.{ts,js},src/**", ["*.{ts,js}", "src/**"]],
  ["commas inside a character class", "[a,b].ts,x", ["[a,b].ts", "x"]],
  ["escaped comma", "a\\,b,c", ["a\\,b", "c"]],
  ["only separators", " , ", []],
])("splitGlobs splits on top-level commas only: %s", (_case, input, expected) => {
  assert.deepEqual(splitGlobs(input), expected);
});

it("searchResults preserves paths with colons or newlines and groups each file's matches", () => {
  const results = searchResults(
    "./plan:notes.ts\0" +
      "3:5:const x = {a: 1}\n" +
      "./plan:notes.ts\0" +
      "9:1:y\n" +
      "./b\nc.ts\0" +
      "2:1:z\n",
  );
  assert.equal(results.totalMatches, 3);
  assert.equal(results.fileCount, 2);
  assert.deepEqual(results.files[0], {
    path: "plan:notes.ts",
    matches: [
      { line: 3, column: 5, text: "const x = {a: 1}" },
      { line: 9, column: 1, text: "y" },
    ],
  });
  assert.deepEqual(results.files[1], {
    path: "b\nc.ts",
    matches: [{ line: 2, column: 1, text: "z" }],
  });
  assert.equal(results.truncated, false);
});

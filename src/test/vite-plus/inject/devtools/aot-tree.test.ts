import { expect, test } from "vite-plus/test";
import { bundledAotTree, parseAotTree } from "@/vite-plus/inject/devtools/aot-tree";

const valid = {
  buildId: "b1",
  layout: { id: "root", type: "column", children: [] },
  callsites: { "src/app/a.tsx#L1:C1": "div" },
};

test.for([
  ["the unreplaced placeholder", "__ORCA_AOT_TREE_JSON__", undefined],
  ["broken JSON", "{nope", undefined],
  ["a non-string buildId", JSON.stringify({ ...valid, buildId: 1 }), undefined],
  ["an invalid layout", JSON.stringify({ ...valid, layout: { type: "nope" } }), undefined],
  ["a non-string callsite", JSON.stringify({ ...valid, callsites: { a: 1 } }), undefined],
  ["a valid tree", JSON.stringify(valid), valid],
] as const)("parseAotTree handles %s", ([, text, expected]) => {
  expect(parseAotTree(text)).toEqual(expected);
});

test("the test build has no embedded AOT tree", () => {
  expect(bundledAotTree()).toBeUndefined();
});

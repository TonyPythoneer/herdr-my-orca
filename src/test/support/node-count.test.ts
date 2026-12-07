import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { countNodes } from "@/test/support/node-count";

const leaf = { n: "div", c: [] };
const cases = [
  { name: "single leaf", value: leaf, expected: 1 },
  { name: "wrapped child", value: { n: "v_flex", c: [["child", [leaf]]] }, expected: 2 },
  {
    name: "conditional child",
    value: { n: "h_flex", c: [["when", { n: "svg", c: [] }]] },
    expected: 2,
  },
  { name: "hover style", value: { n: "div", c: [["hover", { n: "hover", c: [] }]] }, expected: 1 },
  { name: "no value", value: null, expected: 0 },
  { name: "rendered root wrapper", value: { __node: leaf }, expected: 1 },
];

test.each(cases)("counts recorded native nodes: $name", ({ value, expected }) => {
  assert.equal(countNodes(value), expected);
});

import { expect, test } from "vite-plus/test";
import {
  AOT_TREE_PLACEHOLDER,
  collectAotCallsites,
  injectAotTree,
} from "@/vite-plus/config/aot-tree-plugin";

test.for([
  [
    "observeNativeBuilder",
    'observeNativeBuilder(x, "div", "src/ui/a.tsx#L1:C2", "")',
    { "src/ui/a.tsx#L1:C2": "div" },
  ],
  [
    "observeComponent",
    'observeComponent("IconButton", "src/ui/b.tsx#L3:C4", IconButton)',
    { "src/ui/b.tsx#L3:C4": "IconButton" },
  ],
  [
    "builder marker",
    '__orcaObserveNativeBuilder(h_flex(), "h_flex", "src/ui/c.tsx#L5:C6", ".gap(2)")',
    { "src/ui/c.tsx#L5:C6": "h_flex" },
  ],
  [
    "component marker",
    '__orcaObserveNativeBuilderComponent("navButton", "src/ui/d.tsx#L7:C1", v)',
    { "src/ui/d.tsx#L7:C1": "navButton" },
  ],
  ["not a sourceId", 'f("a", "b")', {}],
  [
    "first name wins",
    'g("one", "src/ui/e.tsx#L1:C1"); g("two", "src/ui/e.tsx#L1:C1")',
    { "src/ui/e.tsx#L1:C1": "one" },
  ],
] as const)("collectAotCallsites reads %s", ([, code, expected]) => {
  expect(collectAotCallsites(code)).toEqual(expected);
});

test("injectAotTree keeps replacement patterns literally", () => {
  const tree = {
    buildId: "b1",
    layout: { id: "root", type: "column", note: "$& $1 $$" },
    callsites: {},
  };
  const out = injectAotTree(`const EMBEDDED = "${AOT_TREE_PLACEHOLDER}";`, tree);
  expect(out).toBe(`const EMBEDDED = ${JSON.stringify(JSON.stringify(tree))};`);
});

test.for([0, 2])("injectAotTree rejects %i placeholders", (count) => {
  const code = Array.from({ length: count }, () => `"${AOT_TREE_PLACEHOLDER}"`).join(";");
  expect(() => injectAotTree(code, { buildId: "b", layout: {}, callsites: {} })).toThrow(
    `AOT tree placeholder must appear exactly once, found ${count}`,
  );
});

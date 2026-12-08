import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { jsx, jsxDEV, jsxs } from "@/config/layouts/jsx-dev-runtime";

test("jsxDEV builds a layout node from defaults", () => {
  assert.deepEqual(jsxDEV("block"), { type: "block" });
});

test("jsxDEV forwards props to the layout runtime", () => {
  assert.deepEqual(jsxDEV("row", { id: "parent", children: [[jsxDEV("block")]] }), {
    id: "parent",
    type: "row",
    children: [{ type: "block" }],
  });
});

test.each([[null], [[]], ["text"], [42]] as const)(
  "jsxDEV rejects props that are not an object: %j",
  (props) => {
    assert.throws(() => jsxDEV("block", props), {
      name: "TypeError",
      message: "layout JSX props must be an object",
    });
  },
);

test("the development runtime is exported as jsx and jsxs", () => {
  assert.equal(jsx, jsxDEV);
  assert.equal(jsxs, jsxDEV);
});

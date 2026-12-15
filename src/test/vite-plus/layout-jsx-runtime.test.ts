import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { jsx } from "@/settings/layouts/jsx-runtime";

test.each(["column", "row", "block", "stack"] as const)(
  "%s creates a plain ordered Herdr layout node",
  (type) => {
    const first = jsx("block", { id: "first" });
    const second = jsx("block", { id: "second" });
    const node = jsx(type, { id: "parent", children: [[first], false, second] });

    assert.deepEqual(node, {
      id: "parent",
      type,
      children: [first, second],
    });
    assert.equal(JSON.parse(JSON.stringify(node)).type, type);
  },
);

test("a single JSX child becomes an ordered one-element layout array", () => {
  const child = jsx("block", { id: "only-child" });

  assert.deepEqual(jsx("column", { children: child }), {
    type: "column",
    children: [child],
  });
});

test("floating children remain a Herdr floating region, not a layout node", () => {
  const normalChild = jsx("block", { id: "normal" });
  const floatingChild = jsx("block", { id: "floating" });
  const node = jsx("row", {
    id: "body",
    children: [normalChild],
    floating: [[floatingChild]],
  });

  assert.deepEqual(node, {
    id: "body",
    type: "row",
    children: [normalChild],
    floating: [floatingChild],
  });
});

test("unsupported layout tags fail at the layout compiler boundary", () => {
  assert.throws(() => jsx("aside", {}), /unsupported layout JSX tag/);
});

import assert from "node:assert/strict";
import { test } from "vite-plus/test";
import { callsOf as gpuiCalls, div } from "../../stubs/gpui-kit";
import { callsOf as layoutCalls } from "../../stubs/gpui-base";
import { jsx } from "../../../ui/runtime/jsx-runtime";
import { jsxDEV } from "../../../ui/runtime/jsx-dev-runtime";

test("function components continue to receive their typed props", () => {
  const element = jsx(({ value }: { value: string }) => div().child(value), { value: "Custom" });

  assert.ok(gpuiCalls(element).some(([name, args]) => name === "child" && args[0] === "Custom"));
});

test.each(["div", "span", "p"] as const)(
  "<%s> maps to a GPUI element with native text children",
  (tag) => {
    const element = jsx(tag, { children: "Native text" });
    const childrenCall = gpuiCalls(element).find(([name]) => name === "children");

    assert.ok(childrenCall);
    const children = childrenCall[1][0];
    assert.ok(Array.isArray(children));
    const textElement = children[0];
    assert.ok(textElement && typeof textElement === "object");
    assert.ok(
      gpuiCalls(textElement).some(([name, args]) => name === "child" && args[0] === "Native text"),
    );
  },
);

test("flex styles map to Herdr layout builder calls", () => {
  const element = jsx("div", {
    style: {
      display: "flex",
      flexDirection: "column",
      gap: 4,
      flex: 1,
      flexGrow: 2,
      minHeight: 0,
      overflowY: "auto",
    },
  });
  const calls = layoutCalls(element);

  assert.ok(calls.some(([name, args]) => name === "gap" && args[0] === 4));
  assert.ok(calls.some(([name]) => name === "flex_1"));
  assert.ok(calls.some(([name, args]) => name === "flex_grow" && args[0] === 2));
  assert.ok(calls.some(([name, args]) => name === "min_h" && args[0] === 0));
  assert.ok(calls.some(([name]) => name === "overflow_y_scroll"));
});

test("<button> preserves its stable ID, label, role, click handler, and children", () => {
  let clicked = false;
  const onClick = () => (clicked = true);
  const element = jsx("button", {
    id: "settings--cancel",
    "aria-label": "Cancel",
    onClick,
    children: "Cancel",
  });
  const calls = gpuiCalls(element);

  assert.ok(calls.some(([name, args]) => name === "id" && args[0] === "settings--cancel"));
  assert.ok(calls.some(([name, args]) => name === "role" && args[0] === "button"));
  assert.ok(calls.some(([name, args]) => name === "accessibility_label" && args[0] === "Cancel"));
  const clickHandler = calls.find(([name]) => name === "on_click")?.[1][0];
  assert.equal(typeof clickHandler, "function");
  Reflect.apply(clickHandler, undefined, [{}, {}]);
  assert.equal(clicked, true);
  assert.ok(calls.some(([name]) => name === "children"));
});

test("debug JSX maps lowercase tags through the same native adapter", () => {
  const element = jsxDEV("div", { children: "Debug" }, undefined, false, {
    fileName: "src/test/ui/runtime/jsx-runtime.test.ts",
    lineNumber: 1,
    columnNumber: 1,
  });

  assert.ok(gpuiCalls(element).some(([name]) => name === "children"));
});

test("native button identity and accessible label are required at runtime", () => {
  assert.throws(() => jsx("button", { "aria-label": "Cancel" }), /requires an id/);
  assert.throws(() => jsx("button", { id: "settings--cancel" }), /requires an aria-label/);
});

test("unsupported HTML-like tags fail with their tag name", () => {
  assert.throws(() => jsx("article", {}), /unsupported native JSX tag: article/);
});

import { expect, test } from "vite-plus/test";
import {
  changedFields,
  jsonValueText,
  previewFields,
  previewText,
  previewValue,
} from "@/devtools/models/value-preview";

test.for([
  ["a short string", "hello", '"hello"'],
  ["a long string", "x".repeat(70), `"${"x".repeat(60)}…"`],
  ["a number", 42, "42"],
  ["a boolean", false, "false"],
  ["null", null, "null"],
  ["undefined", undefined, "undefined"],
  ["a function", () => 1, "ƒ"],
  ["an array", [1, 2, 3], "Array(3)"],
  ["a small object", { a: 1, b: 2 }, "{a, b}"],
  ["a large object", { a: 1, b: 2, c: 3, d: 4, e: 5, f: 6 }, "{a, b, c, d, e, …}"],
] as const)("previews %s", ([, value, expected]) => {
  expect(previewValue(value)).toBe(expected);
});

test("previews own fields, skips listed keys and survives throwing getters", () => {
  const value = {
    title: "Tabs",
    children: ["hidden"],
    get broken(): never {
      throw new Error("getter");
    },
  };
  expect(previewFields(value, new Set(["children", "broken"]))).toEqual({ title: '"Tabs"' });
  expect(previewFields(value, new Set(["children"]))).toEqual({
    title: '"Tabs"',
    broken: "[throws getter — not JSON-serializable]",
  });
  expect(previewFields("text", new Set())).toEqual({});
});

test.for([
  ["no previous render", undefined, { a: "1" }, []],
  ["unchanged", { a: "1" }, { a: "1" }, []],
  ["a changed and an added key", { a: "1" }, { a: "2", b: "3" }, ["a", "b"]],
  ["a removed key", { a: "1", b: "2" }, { a: "1" }, ["b"]],
] as const)("reports changed fields for %s", ([, previous, next, expected]) => {
  expect(changedFields(previous, next)).toEqual(expected);
});

test("joins console values as text and cuts long output", () => {
  expect(previewText(["count", 3, { a: 1 }])).toBe("count 3 {a}");
  expect(previewText(["y".repeat(400)])).toHaveLength(301);
});

test.for([
  ["a string", "hi", '"hi"'],
  ["a number", 811, "811"],
  ["a boolean", false, "false"],
  ["null", null, "null"],
  ["undefined", undefined, "[undefined — not JSON-serializable]"],
  ["a named function", function stop() {}, "[function stop — not JSON-serializable]"],
  ["an anonymous function", () => 1, "[function anonymous — not JSON-serializable]"],
  ["NaN", Number.NaN, "[number NaN — not JSON-serializable]"],
  ["a bigint", 12n, "[bigint 12n — not JSON-serializable]"],
  ["an empty object", {}, "{}"],
  ["an empty array", [], "[]"],
  [
    "a nested object",
    { sidebar: { open: true }, rightSidebar: { open: false } },
    '{\n  "sidebar": {\n    "open": true\n  },\n  "rightSidebar": {\n    "open": false\n  }\n}',
  ],
  ["an array of objects", [{ id: 1 }], '[\n  {\n    "id": 1\n  }\n]'],
  [
    "nested non-JSON values",
    { run: function go() {}, missing: undefined },
    '{\n  "run": "[function go — not JSON-serializable]",\n  "missing": "[undefined — not JSON-serializable]"\n}',
  ],
] as const)("json text for %s", ([, value, expected]) => {
  expect(jsonValueText(value)).toBe(expected);
});

test("json text marks circular references instead of throwing", () => {
  const loop: Record<string, unknown> = { name: "loop" };
  loop.self = loop;
  expect(jsonValueText(loop)).toBe(
    '{\n  "name": "loop",\n  "self": "[circular — not JSON-serializable]"\n}',
  );
  expect(JSON.parse(jsonValueText(loop))).toEqual({
    name: "loop",
    self: "[circular — not JSON-serializable]",
  });
});

test("json text bounds large structures and long strings", () => {
  const big = {
    items: Array.from({ length: 500 }, (_, index) => ({ index })),
    blob: "x".repeat(900),
  };
  const text = jsonValueText(big);
  expect(text).toContain("more items");
  expect(text).toContain("truncated");
  expect(text.length).toBeLessThan(6000);
  expect(() => JSON.parse(text)).not.toThrow();
});

test("preview fields carry pretty JSON for object and array state", () => {
  const fields = previewFields(
    {
      closed: false,
      timers: [1],
      visibilityControllers: { sidebar: { open: true } },
      stop: function stop() {},
      navAsked: undefined,
    },
    new Set(),
  );
  expect(fields.closed).toBe("false");
  expect(fields.timers).toBe("[\n  1\n]");
  expect(fields.visibilityControllers).toContain('"sidebar"');
  expect(fields.visibilityControllers).toContain('"open": true');
  expect(fields.stop).toBe("[function stop — not JSON-serializable]");
  expect(fields.navAsked).toBe("[undefined — not JSON-serializable]");
});

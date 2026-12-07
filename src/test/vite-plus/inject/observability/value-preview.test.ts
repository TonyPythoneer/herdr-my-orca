import { expect, test } from "vite-plus/test";
import {
  changedFields,
  previewFields,
  previewText,
  previewValue,
} from "@/vite-plus/inject/observability/value-preview";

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
  expect(previewFields(value, new Set(["children"]))).toEqual({ title: '"Tabs"' });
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

import { describe, expect, test } from "vite-plus/test";
import { diffTrees } from "@/vite-plus/tasks/check/render-equivalence";

const node = (n: string, a: unknown[] = [], c: [string, unknown[]][] = []) => ({ n, a, c });

describe("diffTrees", () => {
  test("returns no differences for identical trees", () => {
    const base = { a: node("div", [1], [["child", [node("span")]]]) };
    const head = { a: node("div", [1], [["child", [node("span")]]]) };
    expect(diffTrees(base, head)).toEqual([]);
  });

  test("reports an extra builder call with its path", () => {
    const base = { a: node("div", [], [["bg", ["#fff"]]]) };
    const head = {
      a: node(
        "div",
        [],
        [
          ["bg", ["#fff"]],
          ["px", [4]],
        ],
      ),
    };
    expect(diffTrees(base, head)).toEqual([
      { role: "a", path: "c[1]", base: undefined, head: ["px", [4]] },
    ]);
  });

  test("reports a role missing from the base", () => {
    const head = { a: node("div") };
    expect(diffTrees({}, head)).toEqual([{ role: "a", path: "", base: undefined, head: head.a }]);
  });
});

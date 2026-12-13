import { it } from "vite-plus/test";
import assert from "node:assert/strict";
import { duplicateRecordedIds } from "@/test/app/components/recorded-ids";

const node = (...ids: string[]) => ({ n: "div", c: ids.map((id) => ["id", [id]]) });

it("reports an id recorded on two different nodes of one render tree", () => {
  const tree = {
    n: "div",
    c: [
      ["id", ["a"]],
      ["child", [node("a", "b")]],
    ],
  };
  assert.deepEqual(duplicateRecordedIds(tree), ["a"]);
});

it("accepts distinct ids and an id applied twice to the same node", () => {
  assert.deepEqual(
    duplicateRecordedIds({
      c: [
        ["child", [node("a")]],
        ["child", [node("b")]],
      ],
    }),
    [],
  );
  assert.deepEqual(duplicateRecordedIds(node("a", "a")), []);
});

it("checks builder call records as well as serialized nodes", () => {
  const tree = {
    name: "div",
    calls: [
      ["id", ["a"]],
      ["child", [{ name: "button", calls: [["id", ["a"]]] }]],
    ],
  };
  assert.deepEqual(duplicateRecordedIds(tree), ["a"]);
});

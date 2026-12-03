import { expect, test } from "vite-plus/test";
import { blocks, hit, locator, overlayBounds, type PickerNode } from "../../../services/desktop/ui-picker-geometry.js";

const area = { x: 0, y: 0, width: 1000, height: 500 };
const layout: PickerNode = {
  id: "root", type: "row", gap: 10,
  children: [
    { id: "sidebar", type: "block", size: { px: 200 }, content: { mod: "sidebar" } },
    { id: "hidden", type: "block", hidden: true, size: { px: 200 } },
    { id: "main", type: "stack", active: "active", children: [
      { id: "inactive", type: "block" },
      { id: "active", type: "block", content: { mod: "active" } },
    ] },
  ],
};
test.for([
  { point: { x: 100, y: 20 }, expected: "sidebar" },
  { point: { x: 205, y: 20 }, expected: "root" },
  { point: { x: 210, y: 20 }, expected: "active" },
  { point: { x: 999, y: 499 }, expected: "active" },
  { point: { x: 1000, y: 20 }, expected: undefined },
])("finds visible deepest block at $point", ({ point, expected }) => {
  expect(hit(blocks(layout, area), point)?.path.at(-1)).toBe(expected);
});

test("reports mod, source path, block path and relative coordinates", () => {
  const point = { x: 220, y: 20 };
  expect(locator("orca", point, hit(blocks(layout, area), point))).toBe("layout=orca | block=active | mod=active | file=mods/active/main.js | path=root > main > active | at=(220,20) in (10,20) of 790×500");
});

test.for([
  { spec: { kind: "dialog", width: 0.5, height: 100 }, expected: { x: 250, y: 200, width: 500, height: 100 } },
  { spec: { kind: "popup", width: 100, height: 50, at: { x: 12, y: 14 } }, expected: { x: 12, y: 14, width: 100, height: 50 } },
  { spec: { kind: "popup", width: 100, height: 50, at: "pointer" }, expected: null },
  { spec: { kind: "dialog", width: 100 }, expected: null },
])("estimates overlay only when its placement is known", ({ spec, expected }) => {
  expect(overlayBounds(spec, area)).toEqual(expected);
});

test("marks unknown overlay placement rather than reporting invented coordinates", () => {
  const point = { x: 220, y: 20 };
  expect(locator("orca", point, hit(blocks(layout, area), point), { name: "dialog", kind: "dialog", rect: null })).toContain("overlay position unknown | under=root > main > active");
});

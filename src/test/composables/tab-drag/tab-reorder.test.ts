import { expect, it } from "vite-plus/test";
import {
  insertionSide,
  reorderedTabPosition,
} from "../../../../src/composables/tab-drag/tab-reorder.js";

it("dropping on the left half of a later tab moves the tab just before it", () => {
  expect(reorderedTabPosition(0, 2, "left")).toBe(2);
  expect(reorderedTabPosition(0, 2, "right")).toBe(3);
});

it("dropping on an earlier tab moves the tab to its position", () => {
  expect(reorderedTabPosition(3, 1, "left")).toBe(2);
  expect(reorderedTabPosition(3, 1, "right")).toBe(3);
});

it("a move that leaves the tab where it is is not a reorder", () => {
  expect(reorderedTabPosition(1, 1, "left")).toBeNull();
  expect(reorderedTabPosition(1, 2, "left")).toBeNull();
  expect(reorderedTabPosition(2, 1, "right")).toBeNull();
});

it("the insertion side follows the pointer within the tab", () => {
  expect(insertionSide({ bounds: { width: 100 }, local_position: { x: 10 } }, 144)).toBe("left");
  expect(insertionSide({ local_position: { x: 100 } }, 144)).toBe("right");
  expect(insertionSide({}, 144)).toBe("right");
});

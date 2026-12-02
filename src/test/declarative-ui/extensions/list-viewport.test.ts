import { describe, expect, it } from "vite-plus/test";
import {
  viewportHeight,
  scrolls,
  LIST_ITEM,
} from "../../../declarative-ui/extensions/list-viewport";

describe("typed viewport candidate", () => {
  it("preserves empty, short and overflowing list dimensions", () => {
    expect(viewportHeight(0, LIST_ITEM.height, LIST_ITEM.gap)).toBe(0);
    expect(viewportHeight(1, LIST_ITEM.height, LIST_ITEM.gap)).toBe(30);
    expect(viewportHeight(5, LIST_ITEM.height, LIST_ITEM.gap)).toBe(158);
    expect(viewportHeight(6, LIST_ITEM.height, LIST_ITEM.gap)).toBe(175);
    expect(viewportHeight(100, LIST_ITEM.height, LIST_ITEM.gap)).toBe(175);
    expect(scrolls(5)).toBe(false);
    expect(scrolls(6)).toBe(true);
  });
});

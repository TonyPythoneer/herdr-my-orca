import { APP_NAME } from "../../../config/definitions/app.js";
import { test } from "vite-plus/test";
import assert from "node:assert/strict";
import {
  TAB_BAR__MIN_SCROLL_STEP_PX,
  TAB_BAR__SCROLL_EPSILON_PX,
} from "../../../../src/config/ui-settings/header/tab-bar.js";
import {
  clampTabBarScroll,
  revealTabBarSlot,
  tabBarActiveSlot,
  tabBarArrowState,
  tabBarCanStickActiveTab,
  tabBarContentWidth,
  tabBarStickyActiveTabLeft,
  tabBarMaxScroll,
  tabBarOffset,
  tabBarScrollStep,
  tabBarScrollTarget,
} from "../../../../src/composables/tab-bar/tab-bar-scroll.js";

const TAB_WIDTH = 200;
const VIEWPORT = 600;
const widths = Array.from({ length: 10 }, () => TAB_WIDTH);
const contentWidth = tabBarContentWidth(widths);
const maxScrollLeft = tabBarMaxScroll(VIEWPORT, contentWidth);

const slotAt = (scrollLeft: number, activeIndex: number) =>
  tabBarActiveSlot({
    scrollLeft,
    viewportWidth: VIEWPORT,
    contentWidth,
    activeOffset: tabBarOffset(widths, activeIndex),
    activeWidth: TAB_WIDTH,
  });

test("content width and offsets come from every tab, so the track never shrinks", () => {
  assert.equal(contentWidth, 2000);
  assert.equal(maxScrollLeft, 1400);
  assert.deepEqual(
    [0, 1, 2, 9].map((index) => tabBarOffset(widths, index)),
    [0, 200, 400, 1800],
  );
});

test("Test A: the active tab sticks left and later tabs keep scrolling to the real end", () => {
  const activeIndex = 3;
  const start = slotAt(0, activeIndex);
  assert.equal(start.visualLeft, VIEWPORT - TAB_WIDTH);
  assert.equal(start.side, "end");

  const half = slotAt(300, activeIndex);
  assert.equal(half.naturalLeft, 300);
  assert.equal(half.visualLeft, 300);
  assert.equal(half.stickyActiveTab, false, "nothing is sticky while the tab is still on screen");

  const pinned = slotAt(600, activeIndex);
  assert.equal(pinned.visualLeft, 0);
  assert.equal(pinned.naturalLeft, 0);
  assert.equal(pinned.stickyActiveTab, false, "touching the edge is not yet sticky");

  for (let scrollLeft = 601; scrollLeft <= maxScrollLeft; scrollLeft += 37) {
    const slot = slotAt(scrollLeft, activeIndex);
    assert.equal(slot.visualLeft, 0, `pinned at the left edge at scrollLeft=${scrollLeft}`);
    assert.equal(slot.stickyActiveTab, true);
    assert.equal(slot.side, "start");
    assert.equal(slot.maxScrollLeft, maxScrollLeft, "sticking never changes the scroll limits");
    const arrows = tabBarArrowState(scrollLeft, VIEWPORT, contentWidth);
    assert.equal(arrows.rightDisabled, scrollLeft >= maxScrollLeft - TAB_BAR__SCROLL_EPSILON_PX);
  }

  const end = slotAt(maxScrollLeft, activeIndex);
  assert.equal(end.maxScrollLeft, contentWidth - VIEWPORT);
  const lastTabRightEdge = tabBarOffset(widths, 9) + TAB_WIDTH - maxScrollLeft;
  assert.equal(lastTabRightEdge, VIEWPORT);
});

test("Test B: the active tab sticks right and earlier tabs keep scrolling to the real start", () => {
  const activeIndex = 6;
  const pinnedAtEnd = slotAt(0, activeIndex);
  assert.equal(pinnedAtEnd.naturalLeft, 1200);
  assert.equal(pinnedAtEnd.visualLeft, VIEWPORT - TAB_WIDTH);
  assert.equal(pinnedAtEnd.stickyActiveTab, true);
  assert.equal(pinnedAtEnd.side, "end");

  for (let scrollLeft = 0; scrollLeft < 800; scrollLeft += 41) {
    const slot = slotAt(scrollLeft, activeIndex);
    assert.equal(
      slot.visualLeft,
      VIEWPORT - TAB_WIDTH,
      `pinned at the right edge at ${scrollLeft}`,
    );
    assert.equal(slot.side, "end");
    assert.equal(slot.maxScrollLeft, maxScrollLeft);
  }

  const inView = slotAt(800, activeIndex);
  assert.equal(inView.naturalLeft, 400);
  assert.equal(inView.visualLeft, 400);
  assert.equal(inView.stickyActiveTab, false, "back inside the viewport it scrolls normally again");

  assert.equal(tabBarArrowState(0, VIEWPORT, contentWidth).leftDisabled, true);
  assert.equal(tabBarArrowState(500, VIEWPORT, contentWidth).leftDisabled, false);
});

test("Test C: reversing direction leaves the sticky active tab without a jump", () => {
  const activeIndex = 3;
  const positions: ReturnType<typeof slotAt>[] = [];
  for (let scrollLeft = 900; scrollLeft >= 400; scrollLeft -= 25) {
    positions.push(slotAt(scrollLeft, activeIndex));
  }
  let previous = positions[0];
  for (const slot of positions.slice(1)) {
    const step = Math.abs(slot.visualLeft - previous.visualLeft);
    assert.ok(step <= 25 + 0.5, `no jump when unsticking (moved ${step}px)`);
    previous = slot;
  }
  const last = positions[positions.length - 1];
  assert.equal(last.stickyActiveTab, false);
  assert.equal(last.visualLeft, tabBarOffset(widths, activeIndex) - 400);
});

test("Test D: arrow states follow the track only, never the sticky active tab", () => {
  const at = (scrollLeft: number) => tabBarArrowState(scrollLeft, VIEWPORT, contentWidth);

  assert.deepEqual(at(0), {
    maxScrollLeft,
    hasOverflow: true,
    leftDisabled: true,
    rightDisabled: false,
  });
  assert.deepEqual(at(maxScrollLeft), {
    maxScrollLeft,
    hasOverflow: true,
    leftDisabled: false,
    rightDisabled: true,
  });
  assert.deepEqual(at(700), {
    maxScrollLeft,
    hasOverflow: true,
    leftDisabled: false,
    rightDisabled: false,
  });

  const narrow = tabBarArrowState(0, VIEWPORT, VIEWPORT - TAB_BAR__SCROLL_EPSILON_PX);
  assert.equal(narrow.hasOverflow, false);
  assert.equal(narrow.leftDisabled, true);
  assert.equal(narrow.rightDisabled, true);
  const empty = tabBarArrowState(0, VIEWPORT, 0);
  assert.equal(empty.hasOverflow, false);
  assert.equal(empty.maxScrollLeft, 0);
});

test("arrow presses move most of a screen and stop at the real limits", () => {
  assert.equal(tabBarScrollStep(VIEWPORT), 450);
  assert.equal(tabBarScrollStep(80), TAB_BAR__MIN_SCROLL_STEP_PX);
  assert.equal(tabBarScrollTarget(0, VIEWPORT, contentWidth, "end"), 450);
  assert.equal(tabBarScrollTarget(450, VIEWPORT, contentWidth, "end"), 900);
  assert.equal(tabBarScrollTarget(1300, VIEWPORT, contentWidth, "end"), maxScrollLeft);
  assert.equal(tabBarScrollTarget(100, VIEWPORT, contentWidth, "start"), 0);
  assert.equal(tabBarScrollTarget(maxScrollLeft, VIEWPORT, contentWidth, "start"), 950);
  assert.equal(tabBarScrollTarget(0, VIEWPORT, 400, "end"), 0);
});

test("scroll offsets are clamped into the real track", () => {
  assert.equal(clampTabBarScroll(-50, VIEWPORT, contentWidth), 0);
  assert.equal(clampTabBarScroll(Number.NaN, VIEWPORT, contentWidth), 0);
  assert.equal(clampTabBarScroll(99_999, VIEWPORT, contentWidth), maxScrollLeft);
  assert.equal(clampTabBarScroll(400, VIEWPORT, contentWidth), 400);
  assert.equal(clampTabBarScroll(400, VIEWPORT, 100), 0);
});

test("selecting a tab scrolls the least amount that shows it", () => {
  assert.equal(revealTabBarSlot(400, VIEWPORT, contentWidth, 600, TAB_WIDTH), 400);
  assert.equal(revealTabBarSlot(400, VIEWPORT, contentWidth, 500, TAB_WIDTH), 400);
  assert.equal(revealTabBarSlot(400, VIEWPORT, contentWidth, 200, TAB_WIDTH), 200);
  assert.equal(revealTabBarSlot(0, VIEWPORT, contentWidth, 1800, TAB_WIDTH), 1400);
  assert.equal(revealTabBarSlot(0, VIEWPORT, contentWidth, 1600, TAB_WIDTH), 1200);
  assert.equal(revealTabBarSlot(900, VIEWPORT, contentWidth, 0, TAB_WIDTH), 0);
  assert.equal(revealTabBarSlot(800, VIEWPORT, contentWidth, 1000, 700), 1000);
});

test(`sticking needs room for a second tab, as in ${APP_NAME}`, () => {
  assert.equal(tabBarCanStickActiveTab(VIEWPORT, TAB_WIDTH), true);
  assert.equal(tabBarCanStickActiveTab(VIEWPORT, 300), true);
  assert.equal(tabBarCanStickActiveTab(VIEWPORT, 301), false);
  assert.equal(tabBarCanStickActiveTab(0, TAB_WIDTH), false);
  assert.equal(tabBarCanStickActiveTab(VIEWPORT, 0), false);
  assert.equal(tabBarStickyActiveTabLeft(-400, VIEWPORT, 400), -400);
  assert.equal(tabBarStickyActiveTabLeft(-400, VIEWPORT, 200), 0);
  assert.equal(tabBarStickyActiveTabLeft(900, VIEWPORT, 200), VIEWPORT - TAB_WIDTH);
});

test("a single tab or an empty tabBar has nothing to scroll and nothing to sticky active tab", () => {
  const one = [TAB_WIDTH];
  const oneWidth = tabBarContentWidth(one);
  assert.equal(tabBarMaxScroll(VIEWPORT, oneWidth), 0);
  assert.equal(tabBarArrowState(0, VIEWPORT, oneWidth).hasOverflow, false);
  const slot = tabBarActiveSlot({
    scrollLeft: 0,
    viewportWidth: 6000,
    contentWidth: oneWidth,
    activeOffset: 0,
    activeWidth: TAB_WIDTH,
  });
  assert.equal(slot.stickyActiveTab, false);
  assert.equal(slot.visualLeft, 0);
  const empty = tabBarActiveSlot({
    scrollLeft: 0,
    viewportWidth: VIEWPORT,
    contentWidth: 0,
    activeOffset: 0,
    activeWidth: 0,
  });
  assert.equal(empty.stickyActiveTab, false);
});

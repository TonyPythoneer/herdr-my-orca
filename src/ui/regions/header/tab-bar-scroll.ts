import {
  TAB_BAR__MIN_SCROLL_STEP_PX,
  TAB_BAR__SCROLL_EPSILON_PX,
  TAB_BAR__SCROLL_FRACTION,
} from "../../../config/ui-settings/header/tab-bar.js";

export function tabBarContentWidth(widths: number[]): number {
  let total = 0;
  for (const width of widths) total += width > 0 ? width : 0;
  return total;
}

export function tabBarOffset(widths: number[], index: number): number {
  let left = 0;
  for (let i = 0; i < index && i < widths.length; i++) {
    left += widths[i] > 0 ? widths[i] : 0;
  }
  return left;
}

export function tabBarMaxScroll(viewportWidth: number, contentWidth: number): number {
  return Math.max(0, contentWidth - viewportWidth);
}

export function clampTabBarScroll(
  scrollLeft: number,
  viewportWidth: number,
  contentWidth: number,
): number {
  if (!Number.isFinite(scrollLeft)) return 0;
  return Math.min(Math.max(scrollLeft, 0), tabBarMaxScroll(viewportWidth, contentWidth));
}

export type TabArrows = {
  maxScrollLeft: number;
  hasOverflow: boolean;
  leftDisabled: boolean;
  rightDisabled: boolean;
};

export type TabSlot = {
  naturalLeft: number;
  visualLeft: number;
  stickyActiveTab: boolean;
  side: "start" | "end" | null;
  viewportWidth: number;
  maxScrollLeft: number;
};

export function tabBarArrowState(
  scrollLeft: number,
  viewportWidth: number,
  contentWidth: number,
): TabArrows {
  const maxScrollLeft = tabBarMaxScroll(viewportWidth, contentWidth);
  const hasOverflow = maxScrollLeft > TAB_BAR__SCROLL_EPSILON_PX;
  return {
    maxScrollLeft,
    hasOverflow,
    leftDisabled: !hasOverflow || scrollLeft <= TAB_BAR__SCROLL_EPSILON_PX,
    rightDisabled: !hasOverflow || scrollLeft >= maxScrollLeft - TAB_BAR__SCROLL_EPSILON_PX,
  };
}

export function tabBarScrollStep(viewportWidth: number): number {
  return Math.max(TAB_BAR__MIN_SCROLL_STEP_PX, viewportWidth * TAB_BAR__SCROLL_FRACTION);
}

export function tabBarScrollTarget(
  scrollLeft: number,
  viewportWidth: number,
  contentWidth: number,
  direction: "start" | "end",
): number {
  const step = tabBarScrollStep(viewportWidth);
  const target = direction === "start" ? scrollLeft - step : scrollLeft + step;
  return clampTabBarScroll(target, viewportWidth, contentWidth);
}

export function tabBarCanStickActiveTab(viewportWidth: number, activeWidth: number): boolean {
  return viewportWidth > 0 && activeWidth > 0 && viewportWidth >= activeWidth * 2;
}

export function tabBarStickyActiveTabLeft(
  naturalLeft: number,
  viewportWidth: number,
  activeWidth: number,
): number {
  if (!tabBarCanStickActiveTab(viewportWidth, activeWidth)) return naturalLeft;
  const maxLeft = Math.max(0, viewportWidth - activeWidth);
  return Math.min(Math.max(naturalLeft, 0), maxLeft);
}

function stickySide(stickyActiveTab: boolean, naturalLeft: number): "start" | "end" | null {
  if (!stickyActiveTab) return null;
  return naturalLeft > 0 ? "end" : "start";
}

export type ActiveSlot = {
  scrollLeft: number;
  viewportWidth: number;
  contentWidth: number;
  activeOffset: number;
  activeWidth: number;
};

export function tabBarActiveSlot({
  scrollLeft,
  viewportWidth,
  contentWidth,
  activeOffset,
  activeWidth,
}: ActiveSlot): TabSlot {
  const naturalLeft = activeOffset - scrollLeft;
  const visualLeft = tabBarStickyActiveTabLeft(naturalLeft, viewportWidth, activeWidth);
  const stickyActiveTab =
    tabBarCanStickActiveTab(viewportWidth, activeWidth) && Math.abs(visualLeft - naturalLeft) > 0.5;
  return {
    naturalLeft,
    visualLeft,
    stickyActiveTab,
    side: stickySide(stickyActiveTab, naturalLeft),
    viewportWidth,
    maxScrollLeft: tabBarMaxScroll(viewportWidth, contentWidth),
  };
}

export function revealTabBarSlot(
  scrollLeft: number,
  viewportWidth: number,
  contentWidth: number,
  left: number,
  width: number,
): number {
  let next = scrollLeft;
  if (width >= viewportWidth) {
    next = left;
  } else if (left < scrollLeft) {
    next = left;
  } else if (left + width > scrollLeft + viewportWidth) {
    next = left + width - viewportWidth;
  }
  return clampTabBarScroll(next, viewportWidth, contentWidth);
}

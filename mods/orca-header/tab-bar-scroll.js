import { TAB_BAR__MIN_SCROLL_STEP_PX, TAB_BAR__SCROLL_EPSILON_PX, TAB_BAR__SCROLL_FRACTION } from "./tab-bar.js";

                                            
function tabBarContentWidth(widths) {
	let total = 0;
	for (const width of widths) total += width > 0 ? width : 0;
	return total;
}
function tabBarOffset(widths, index) {
	let left = 0;
	for (let i = 0; i < index && i < widths.length; i++) left += widths[i] > 0 ? widths[i] : 0;
	return left;
}
function tabBarMaxScroll(viewportWidth, contentWidth) {
	return Math.max(0, contentWidth - viewportWidth);
}
function clampTabBarScroll(scrollLeft, viewportWidth, contentWidth) {
	if (!Number.isFinite(scrollLeft)) return 0;
	return Math.min(Math.max(scrollLeft, 0), tabBarMaxScroll(viewportWidth, contentWidth));
}
function tabBarArrowState(scrollLeft, viewportWidth, contentWidth) {
	const maxScrollLeft = tabBarMaxScroll(viewportWidth, contentWidth);
	const hasOverflow = maxScrollLeft > 1;
	return {
		maxScrollLeft,
		hasOverflow,
		leftDisabled: !hasOverflow || scrollLeft <= 1,
		rightDisabled: !hasOverflow || scrollLeft >= maxScrollLeft - 1
	};
}
function tabBarScrollStep(viewportWidth) {
	return Math.max(120, viewportWidth * TAB_BAR__SCROLL_FRACTION);
}
function tabBarScrollTarget(scrollLeft, viewportWidth, contentWidth, direction) {
	const step = tabBarScrollStep(viewportWidth);
	return clampTabBarScroll(direction === "start" ? scrollLeft - step : scrollLeft + step, viewportWidth, contentWidth);
}
function tabBarCanStickActiveTab(viewportWidth, activeWidth) {
	return viewportWidth > 0 && activeWidth > 0 && viewportWidth >= activeWidth * 2;
}
function tabBarStickyActiveTabLeft(naturalLeft, viewportWidth, activeWidth) {
	if (!tabBarCanStickActiveTab(viewportWidth, activeWidth)) return naturalLeft;
	const maxLeft = Math.max(0, viewportWidth - activeWidth);
	return Math.min(Math.max(naturalLeft, 0), maxLeft);
}
function stickySide(stickyActiveTab, naturalLeft) {
	if (!stickyActiveTab) return null;
	return naturalLeft > 0 ? "end" : "start";
}
function tabBarActiveSlot({ scrollLeft, viewportWidth, contentWidth, activeOffset, activeWidth }) {
	const naturalLeft = activeOffset - scrollLeft;
	const visualLeft = tabBarStickyActiveTabLeft(naturalLeft, viewportWidth, activeWidth);
	const stickyActiveTab = tabBarCanStickActiveTab(viewportWidth, activeWidth) && Math.abs(visualLeft - naturalLeft) > .5;
	return {
		naturalLeft,
		visualLeft,
		stickyActiveTab,
		side: stickySide(stickyActiveTab, naturalLeft),
		viewportWidth,
		maxScrollLeft: tabBarMaxScroll(viewportWidth, contentWidth)
	};
}
function revealTabBarSlot(scrollLeft, viewportWidth, contentWidth, left, width) {
	let next = scrollLeft;
	if (width >= viewportWidth) next = left;
	else if (left < scrollLeft) next = left;
	else if (left + width > scrollLeft + viewportWidth) next = left + width - viewportWidth;
	return clampTabBarScroll(next, viewportWidth, contentWidth);
}

export { clampTabBarScroll, revealTabBarSlot, tabBarActiveSlot, tabBarArrowState, tabBarCanStickActiveTab, tabBarContentWidth, tabBarMaxScroll, tabBarOffset, tabBarScrollStep, tabBarScrollTarget, tabBarStickyActiveTabLeft };

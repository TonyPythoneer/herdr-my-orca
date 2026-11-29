const TAB_LIST_EPSILON_PX = 1;
const TAB_LIST_SCROLL_FRACTION = .75;
const TAB_LIST_MIN_SCROLL_STEP_PX = 120;
function tabListContentWidth(widths) {
	let total = 0;
	for (const width of widths) total += width > 0 ? width : 0;
	return total;
}
function tabListOffset(widths, index) {
	let left = 0;
	for (let i = 0; i < index && i < widths.length; i++) left += widths[i] > 0 ? widths[i] : 0;
	return left;
}
function tabListMaxScroll(viewportWidth, contentWidth) {
	return Math.max(0, contentWidth - viewportWidth);
}
function clampTabListScroll(scrollLeft, viewportWidth, contentWidth) {
	if (!Number.isFinite(scrollLeft)) return 0;
	return Math.min(Math.max(scrollLeft, 0), tabListMaxScroll(viewportWidth, contentWidth));
}
function tabListArrowState(scrollLeft, viewportWidth, contentWidth) {
	const maxScrollLeft = tabListMaxScroll(viewportWidth, contentWidth);
	const hasOverflow = maxScrollLeft > 1;
	return {
		maxScrollLeft,
		hasOverflow,
		leftDisabled: !hasOverflow || scrollLeft <= 1,
		rightDisabled: !hasOverflow || scrollLeft >= maxScrollLeft - 1
	};
}
function tabListScrollStep(viewportWidth) {
	return Math.max(120, viewportWidth * TAB_LIST_SCROLL_FRACTION);
}
function tabListScrollTarget(scrollLeft, viewportWidth, contentWidth, direction) {
	const step = tabListScrollStep(viewportWidth);
	return clampTabListScroll(direction === "start" ? scrollLeft - step : scrollLeft + step, viewportWidth, contentWidth);
}
function tabListCanDock(viewportWidth, activeWidth) {
	return viewportWidth > 0 && activeWidth > 0 && viewportWidth >= activeWidth * 2;
}
function tabListDockedLeft(naturalLeft, viewportWidth, activeWidth) {
	if (!tabListCanDock(viewportWidth, activeWidth)) return naturalLeft;
	const maxLeft = Math.max(0, viewportWidth - activeWidth);
	return Math.min(Math.max(naturalLeft, 0), maxLeft);
}
function dockSide(docked, naturalLeft) {
	if (!docked) return null;
	return naturalLeft > 0 ? "end" : "start";
}
function tabListActiveSlot({ scrollLeft, viewportWidth, contentWidth, activeOffset, activeWidth }) {
	const naturalLeft = activeOffset - scrollLeft;
	const visualLeft = tabListDockedLeft(naturalLeft, viewportWidth, activeWidth);
	const docked = tabListCanDock(viewportWidth, activeWidth) && Math.abs(visualLeft - naturalLeft) > .5;
	return {
		naturalLeft,
		visualLeft,
		docked,
		side: dockSide(docked, naturalLeft),
		viewportWidth,
		maxScrollLeft: tabListMaxScroll(viewportWidth, contentWidth)
	};
}
function revealTabListSlot(scrollLeft, viewportWidth, contentWidth, left, width) {
	let next = scrollLeft;
	if (width >= viewportWidth) next = left;
	else if (left < scrollLeft) next = left;
	else if (left + width > scrollLeft + viewportWidth) next = left + width - viewportWidth;
	return clampTabListScroll(next, viewportWidth, contentWidth);
}

export { TAB_LIST_EPSILON_PX, TAB_LIST_MIN_SCROLL_STEP_PX, TAB_LIST_SCROLL_FRACTION, clampTabListScroll, revealTabListSlot, tabListActiveSlot, tabListArrowState, tabListCanDock, tabListContentWidth, tabListDockedLeft, tabListMaxScroll, tabListOffset, tabListScrollStep, tabListScrollTarget };

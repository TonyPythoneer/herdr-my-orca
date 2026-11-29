const TAB_STRIP_EPSILON_PX = 1;
const TAB_STRIP_SCROLL_FRACTION = .75;
const TAB_STRIP_MIN_SCROLL_STEP_PX = 120;
function tabStripContentWidth(widths) {
	let total = 0;
	for (const width of widths) total += width > 0 ? width : 0;
	return total;
}
function tabStripOffset(widths, index) {
	let left = 0;
	for (let i = 0; i < index && i < widths.length; i++) left += widths[i] > 0 ? widths[i] : 0;
	return left;
}
function tabStripMaxScroll(viewportWidth, contentWidth) {
	return Math.max(0, contentWidth - viewportWidth);
}
function clampTabStripScroll(scrollLeft, viewportWidth, contentWidth) {
	if (!Number.isFinite(scrollLeft)) return 0;
	return Math.min(Math.max(scrollLeft, 0), tabStripMaxScroll(viewportWidth, contentWidth));
}
function tabStripArrowState(scrollLeft, viewportWidth, contentWidth) {
	const maxScrollLeft = tabStripMaxScroll(viewportWidth, contentWidth);
	const hasOverflow = maxScrollLeft > 1;
	return {
		maxScrollLeft,
		hasOverflow,
		leftDisabled: !hasOverflow || scrollLeft <= 1,
		rightDisabled: !hasOverflow || scrollLeft >= maxScrollLeft - 1
	};
}
function tabStripScrollStep(viewportWidth) {
	return Math.max(120, viewportWidth * TAB_STRIP_SCROLL_FRACTION);
}
function tabStripScrollTarget(scrollLeft, viewportWidth, contentWidth, direction) {
	const step = tabStripScrollStep(viewportWidth);
	return clampTabStripScroll(direction === "start" ? scrollLeft - step : scrollLeft + step, viewportWidth, contentWidth);
}
function tabStripCanDock(viewportWidth, activeWidth) {
	return viewportWidth > 0 && activeWidth > 0 && viewportWidth >= activeWidth * 2;
}
function tabStripDockedLeft(naturalLeft, viewportWidth, activeWidth) {
	if (!tabStripCanDock(viewportWidth, activeWidth)) return naturalLeft;
	const maxLeft = Math.max(0, viewportWidth - activeWidth);
	return Math.min(Math.max(naturalLeft, 0), maxLeft);
}
function dockSide(docked, naturalLeft) {
	if (!docked) return null;
	return naturalLeft > 0 ? "end" : "start";
}
function tabStripActiveSlot({ scrollLeft, viewportWidth, contentWidth, activeOffset, activeWidth }) {
	const naturalLeft = activeOffset - scrollLeft;
	const visualLeft = tabStripDockedLeft(naturalLeft, viewportWidth, activeWidth);
	const docked = tabStripCanDock(viewportWidth, activeWidth) && Math.abs(visualLeft - naturalLeft) > .5;
	return {
		naturalLeft,
		visualLeft,
		docked,
		side: dockSide(docked, naturalLeft),
		viewportWidth,
		maxScrollLeft: tabStripMaxScroll(viewportWidth, contentWidth)
	};
}
function revealTabStripSlot(scrollLeft, viewportWidth, contentWidth, left, width) {
	let next = scrollLeft;
	if (width >= viewportWidth) next = left;
	else if (left < scrollLeft) next = left;
	else if (left + width > scrollLeft + viewportWidth) next = left + width - viewportWidth;
	return clampTabStripScroll(next, viewportWidth, contentWidth);
}

export { TAB_STRIP_EPSILON_PX, TAB_STRIP_MIN_SCROLL_STEP_PX, TAB_STRIP_SCROLL_FRACTION, clampTabStripScroll, revealTabStripSlot, tabStripActiveSlot, tabStripArrowState, tabStripCanDock, tabStripContentWidth, tabStripDockedLeft, tabStripMaxScroll, tabStripOffset, tabStripScrollStep, tabStripScrollTarget };

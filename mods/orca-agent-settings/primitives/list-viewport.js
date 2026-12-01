const LIST_ITEM = {
	height: 30,
	gap: 2,
	radius: 7,
	padX: 10,
	innerGap: 8,
	text: 12
};
const FULLY_VISIBLE_ITEM_COUNT = 5;
const VISIBLE_ITEM_COUNT = FULLY_VISIBLE_ITEM_COUNT + .5;
function viewportHeight(count, rowHeight, gap = 0) {
	if (count <= 0) return 0;
	if (count <= FULLY_VISIBLE_ITEM_COUNT) return count * rowHeight + (count - 1) * gap;
	return FULLY_VISIBLE_ITEM_COUNT * (rowHeight + gap) + rowHeight / 2;
}
const scrolls = (count) => count > FULLY_VISIBLE_ITEM_COUNT;

export { FULLY_VISIBLE_ITEM_COUNT, LIST_ITEM, VISIBLE_ITEM_COUNT, scrolls, viewportHeight };

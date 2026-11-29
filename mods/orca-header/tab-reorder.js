function insertionSide(event, fallbackWidth) {
	const width = event.bounds?.width ?? fallbackWidth;
	return (event.local_position?.x ?? width / 2) < width / 2 ? "left" : "right";
}
function reorderedTabPosition(from, over, side) {
	if (from === over) return null;
	const rawInsertIndex = over + (side === "right" ? 1 : 0);
	const nextIndex = from < rawInsertIndex ? rawInsertIndex - 1 : rawInsertIndex;
	return from === nextIndex ? null : nextIndex + 1;
}

export { insertionSide, reorderedTabPosition };

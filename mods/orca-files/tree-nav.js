const PAGE_DIVISOR = 10;
const move = (index) => ({
	type: "move",
	index
});
const MOVES = {
	arrowdown: (current, total) => Math.min(total - 1, current + 1),
	arrowup: (current) => Math.max(0, current - 1),
	home: () => 0,
	end: (_current, total) => total - 1,
	pagedown: (current, total, page) => Math.min(total - 1, current + page),
	pageup: (current, _total, page) => Math.max(0, current - page)
};
const FIRST_ROW_KEYS = [
	"arrowdown",
	"end",
	"pagedown"
];
const LAST_ROW_KEYS = [
	"arrowup",
	"home",
	"pageup"
];
function fromNoSelection(key, total) {
	if (FIRST_ROW_KEYS.includes(key)) return move(0);
	if (LAST_ROW_KEYS.includes(key)) return move(total - 1);
	return { type: "unhandled" };
}
function arrowRight(rows, current, row) {
	if (!row.dir) return move(current);
	if (!row.open) return {
		type: "expand",
		index: current,
		path: row.path
	};
	const child = rows[current + 1];
	const deeper = child !== void 0 && child.depth !== void 0 && row.depth !== void 0 && child.depth > row.depth;
	return move(deeper ? current + 1 : current);
}
function arrowLeft(rows, current, row) {
	if (row.dir && row.open) return {
		type: "collapse",
		index: current,
		path: row.path
	};
	return move(parentIndex(rows, current) ?? current);
}
function resolveTreeKey(key, current, rows) {
	const total = rows.length;
	if (!total) return { type: "none" };
	if (current === null || current === void 0) return fromNoSelection(key, total);
	const row = rows[current];
	if (!row) return { type: "none" };
	if (Object.hasOwn(MOVES, key)) return move(MOVES[key](current, total, Math.max(1, Math.floor(total / PAGE_DIVISOR))));
	if (key === "arrowright") return arrowRight(rows, current, row);
	if (key === "arrowleft") return arrowLeft(rows, current, row);
	return { type: "unhandled" };
}
function parentIndex(rows, index) {
	const row = rows[index];
	if (!row) return null;
	const depth = row.depth;
	for (let i = index - 1; i >= 0; i--) {
		const candidate = rows[i].depth;
		if (candidate !== void 0 && depth !== void 0 && candidate < depth) return i;
	}
	return null;
}

export { parentIndex, resolveTreeKey };

const isCheckout = (row) => row !== void 0 && "path" in row;
const isBranchRow = (row) => row !== void 0 && "held" in row;
const rowKey = (row) => isCheckout(row) ? row.path : row.branch;
const filterCheckouts = (checkouts, text) => {
	const filter = text.trim().toLowerCase();
	return checkouts.filter((checkout) => !filter || `${checkout.branch ?? ""} ${checkout.path}`.toLowerCase().includes(filter));
};
const filterBranches = (branches, text) => {
	const filter = text.trim().toLowerCase();
	return branches.filter((branch) => !filter || branch.branch.toLowerCase().includes(filter));
};
const selectedIndex = (rows, selectedKey) => {
	const index = rows.findIndex((row) => rowKey(row) === selectedKey);
	return index < 0 ? 0 : index;
};
const steppedSelectionKey = (rows, selectedKey, step) => rows.length ? rowKey(rows[(selectedIndex(rows, selectedKey) + step + rows.length) % rows.length]) : selectedKey;

export { filterBranches, filterCheckouts, isBranchRow, isCheckout, rowKey, selectedIndex, steppedSelectionKey };

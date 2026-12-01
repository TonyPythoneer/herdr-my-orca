import { PANE__COMMAND_ID } from "./../../config/definitions/pane-commands.js";
import { HERDR__COMMAND_ID } from "./../../config/definitions/herdr-commands.js";

function closePlan(spaces, tabIds) {
	const closing = new Set(tabIds ?? []);
	if (closing.size === 0) return [];
	const fresh = [];
	const seen =                 new Set();
	for (const space of spaces ?? []) {
		if (!space?.id || seen.has(space.id)) continue;
		const tabs = space.tabs ?? [];
		if (tabs.length === 0 || !tabs.every((t) => closing.has(t.id))) continue;
		seen.add(space.id);
		fresh.push([HERDR__COMMAND_ID.tabNew, {
			space: space.id,
			...space.folder ? { folder: space.folder } : {},
			focus: false
		}]);
	}
	return [...fresh, ...[...closing].map((id) => [PANE__COMMAND_ID.closeTab, { id }])];
}

export { closePlan };

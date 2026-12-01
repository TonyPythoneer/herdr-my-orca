import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { layoutChildForView } from "./right-sidebar-tool-views.js";

                                                              
function storedRightSidebarTools() {
	try {
		const stored = JSON.parse(localStorage.getItem("panels") ?? "{}");
		return stored && typeof stored === "object" ? stored : {};
	} catch {
		return {};
	}
}
function planRightSidebarRestore(input) {
	const { stored, known, enabled, current, hidden, bodyId, rightSidebarId } = input;
	const remembered = stored ?? null;
	const want = enabled.includes(remembered) ? remembered : null;
	const child = want ? layoutChildForView(want) : null;
	const commands = [];
	if (child) {
		if (want !== current) commands.push([HERDR__COMMAND_ID.layoutSelect, {
			stack: bodyId,
			child
		}]);
		if (hidden) commands.push([HERDR__COMMAND_ID.layoutShow, { id: rightSidebarId }]);
		return {
			pendingWant: want !== current || hidden ? want : void 0,
			commands
		};
	}
	if (known && stored === null && !hidden) {
		commands.push([HERDR__COMMAND_ID.layoutHide, { id: rightSidebarId }]);
		return {
			pendingWant: null,
			commands
		};
	}
	return {
		pendingWant: void 0,
		commands
	};
}

export { planRightSidebarRestore, storedRightSidebarTools };

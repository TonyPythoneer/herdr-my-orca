import { HERDR__COMMAND_ID } from "./herdr-commands.js";

                                                      
function storedPanels() {
	try {
		const stored = JSON.parse(localStorage.getItem("panels") ?? "{}");
		return stored && typeof stored === "object" ? stored : {};
	} catch {
		return {};
	}
}
function planPanelRestore(input) {
	const { stored, known, enabled, current, hidden, bodyId, panelId } = input;
	const remembered = stored ?? null;
	const want = enabled.includes(remembered) ? remembered : null;
	const commands = [];
	if (want) {
		if (want !== current) commands.push([HERDR__COMMAND_ID.layoutSelect, {
			stack: bodyId,
			child: want
		}]);
		if (hidden) commands.push([HERDR__COMMAND_ID.layoutShow, { id: panelId }]);
		return {
			pendingWant: want !== current || hidden ? want : void 0,
			commands
		};
	}
	if (known && stored === null && !hidden) {
		commands.push([HERDR__COMMAND_ID.layoutHide, { id: panelId }]);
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

export { planPanelRestore, storedPanels };

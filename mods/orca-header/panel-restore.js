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
		if (want !== current) commands.push(["layout.select", {
			stack: bodyId,
			child: want
		}]);
		if (hidden) commands.push(["layout.show", { id: panelId }]);
		return {
			pendingWant: want !== current || hidden ? want : void 0,
			commands
		};
	}
	if (known && stored === null && !hidden) {
		commands.push(["layout.hide", { id: panelId }]);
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

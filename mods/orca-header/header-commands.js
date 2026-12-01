import { openNewTabInActiveSpace } from "./new-tab.js";
import { nextCommand } from "herdr";

                                                     
function listenForHeaderCommands(cx, handlers) {
	let active = true;
	cx.spawn(async (taskCx) => {
		while (active) {
			const command = await nextCommand();
			if (!active) return;
			if (command === "new-tab") {
				openNewTabInActiveSpace();
				continue;
			}
			if (command === "agent-settings") {
				handlers.toggleAgentSettings(taskCx);
				continue;
			}
			if (command === "toggle-sidebar") handlers.requestSidebarToggle();
			if (command === "toggle-panel") handlers.requestRightSidebarToggle();
			if (command === "toggle-sidebar" || command === "toggle-panel") taskCx.notify();
		}
	});
	return () => {
		active = false;
	};
}

export { listenForHeaderCommands };

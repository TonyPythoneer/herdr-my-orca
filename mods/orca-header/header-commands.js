import { openNewTabInActiveSpace } from "./new-tab.js";
import { nextCommand } from "herdr";

                                                     
function listenForHeaderCommands(cx, handlers) {
	cx.spawn(async (taskCx) => {
		for (;;) {
			const command = await nextCommand();
			if (command === "new-tab") {
				openNewTabInActiveSpace();
				continue;
			}
			if (command === "agent-settings") {
				handlers.toggleAgentSettings(taskCx);
				continue;
			}
			if (command === "toggle-sidebar") handlers.requestSidebarToggle();
			if (command === "toggle-panel") handlers.requestPanelToggle();
			if (command === "toggle-sidebar" || command === "toggle-panel") taskCx.notify();
		}
	});
}

export { listenForHeaderCommands };

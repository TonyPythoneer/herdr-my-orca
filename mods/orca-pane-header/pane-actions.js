import { PANE__COMMAND_ID } from "./pane-commands.js";
import { run } from "herdr";

                                     
const focusPane = (pane) => {
	run(PANE__COMMAND_ID.focus, { pane });
};
const splitPane = (pane, direction) => {
	run(PANE__COMMAND_ID.split, {
		direction,
		pane
	});
};
function closePaneOrTab(pane, tab, paneCount) {
	if (paneCount > 1) run(PANE__COMMAND_ID.close, { pane });
	else run(PANE__COMMAND_ID.closeTab, { id: tab });
}

export { closePaneOrTab, focusPane, splitPane };

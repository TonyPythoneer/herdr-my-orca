import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { run, spaces } from "herdr";

                               
function newTabArgs(space) {
	if (!space?.id) return {};
	return {
		space: space.id,
		...space.folder ? { folder: space.folder } : {}
	};
}
function openNewTabInActiveSpace() {
	run(HERDR__COMMAND_ID.tabNew, newTabArgs(spaces().find((space) => space.active)));
}

export { newTabArgs, openNewTabInActiveSpace };

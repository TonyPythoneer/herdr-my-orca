import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { LAYOUT__RIGHT_SIDEBAR_BODY_ID, LAYOUT__RIGHT_SIDEBAR_ID } from "./layout-ids.js";

                                                            
const VIEW_REVEALS = {
	files: { child: "files" },
	search: {
		child: "files",
		mod: "orca-files.search"
	},
	changes: { child: "changes" },
	ports: { child: "ports" }
};
function viewCommands(view) {
	const target = VIEW_REVEALS[view];
	if (!target) return null;
	const commands = [{
		name: HERDR__COMMAND_ID.layoutShow,
		args: { id: LAYOUT__RIGHT_SIDEBAR_ID }
	}, {
		name: HERDR__COMMAND_ID.layoutSelect,
		args: {
			stack: LAYOUT__RIGHT_SIDEBAR_BODY_ID,
			child: target.child
		}
	}];
	if (target.mod) commands.push({ name: target.mod });
	return commands;
}

export { VIEW_REVEALS, viewCommands };

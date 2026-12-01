import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { LAYOUT__RIGHT_SIDEBAR_AGENT_SESSIONS_ID, LAYOUT__RIGHT_SIDEBAR_ATTACHED_WORKTREES_ID, LAYOUT__RIGHT_SIDEBAR_CHECKS_ID, LAYOUT__RIGHT_SIDEBAR_CONTENT_ID, LAYOUT__RIGHT_SIDEBAR_EXPLORER_ID, LAYOUT__RIGHT_SIDEBAR_ID, LAYOUT__RIGHT_SIDEBAR_PORTS_ID, LAYOUT__RIGHT_SIDEBAR_PR_CHECKS_ID, LAYOUT__RIGHT_SIDEBAR_SOURCE_CONTROL_ID } from "./layout-ids.js";

                                                            
const LAYOUT_CHILD_BY_VIEW = {
	files: LAYOUT__RIGHT_SIDEBAR_EXPLORER_ID,
	agents: LAYOUT__RIGHT_SIDEBAR_AGENT_SESSIONS_ID,
	workspaces: LAYOUT__RIGHT_SIDEBAR_ATTACHED_WORKTREES_ID,
	"pr-checks-tab": LAYOUT__RIGHT_SIDEBAR_PR_CHECKS_ID,
	changes: LAYOUT__RIGHT_SIDEBAR_SOURCE_CONTROL_ID,
	checks: LAYOUT__RIGHT_SIDEBAR_CHECKS_ID,
	ports: LAYOUT__RIGHT_SIDEBAR_PORTS_ID
};
const VIEW_REVEALS = {
	files: {},
	search: { mod: "orca-files.search" },
	changes: {},
	ports: {}
};
function layoutChildForView(view) {
	if (view === "search") return LAYOUT_CHILD_BY_VIEW.files;
	return LAYOUT_CHILD_BY_VIEW[view] ?? null;
}
function viewForLayoutChild(child) {
	if (!child) return null;
	return Object.entries(LAYOUT_CHILD_BY_VIEW).find(([, layoutId]) => layoutId === child)?.[0] ?? null;
}
function viewCommands(view) {
	const target = VIEW_REVEALS[view];
	const child = layoutChildForView(view);
	if (!target || !child) return null;
	const commands = [{
		name: HERDR__COMMAND_ID.layoutShow,
		args: { id: LAYOUT__RIGHT_SIDEBAR_ID }
	}, {
		name: HERDR__COMMAND_ID.layoutSelect,
		args: {
			stack: LAYOUT__RIGHT_SIDEBAR_CONTENT_ID,
			child
		}
	}];
	if (target.mod) commands.push({ name: target.mod });
	return commands;
}

export { VIEW_REVEALS, layoutChildForView, viewCommands, viewForLayoutChild };

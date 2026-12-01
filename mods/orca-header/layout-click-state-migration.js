import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { appHome, layout, readTextFile, run } from "herdr";

                                                       
const LEGACY_LAYOUT_ID = {
	header: "header-tab-bar",
	"sidebar-top": "left-sidebar-navigation",
	"sidebar-projects": "left-sidebar-projects",
	"center-stack": "main-content",
	terminals: "terminal-page",
	landing: "welcome-page",
	"agent-settings": "agent-settings-page",
	"model-providers": "model-providers-page",
	tasks: "tasks-page",
	"right-sidebar-body": "right-sidebar-content",
	files: "right-sidebar-explorer",
	agents: "right-sidebar-agent-sessions",
	workspaces: "right-sidebar-attached-worktrees",
	"pr-checks-tab": "right-sidebar-pr-checks",
	changes: "right-sidebar-source-control",
	checks: "right-sidebar-checks",
	ports: "right-sidebar-ports",
	"status-indicators": "bottom-status-bar",
	"ports-button": "bottom-ports"
};
const LEGACY_CHILD_ID = LEGACY_LAYOUT_ID;
const STATE_PATH = "/layouts/.state/orca.json";
function record(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value) ? value : null;
}
function node(root, id) {
	const value = record(root);
	if (!value) return null;
	if (value.id === id) return value;
	if (!Array.isArray(value.children)) return null;
	for (const child of value.children) {
		const found = node(child, id);
		if (found) return found;
	}
	return null;
}
function sizeArgs(value) {
	const size = record(value);
	if (!size) return null;
	if (typeof size.px === "number" && Number.isFinite(size.px)) return { px: size.px };
	if (typeof size.weight === "number" && Number.isFinite(size.weight)) return { weight: size.weight };
	return null;
}
function layoutClickStateMigrationCommands(state, currentLayout) {
	const nodes = record(record(state)?.nodes);
	if (!nodes) return [];
	const commands = [];
	for (const [oldId, newId] of Object.entries(LEGACY_LAYOUT_ID)) {
		const oldState = record(nodes[oldId]);
		const target = node(currentLayout, newId);
		if (!oldState || !target) continue;
		commands.push(...commandsForNode(oldState, record(nodes[newId]), target, newId));
	}
	return commands;
}
function commandsForNode(oldState, newState, target, id) {
	return [
		sizeCommand(oldState, newState, id),
		hiddenCommand(oldState, newState, id),
		activeCommand(oldState, newState, target, id)
	].filter((command) => command !== null);
}
function sizeCommand(oldState, newState, id) {
	if (Object.hasOwn(newState ?? {}, "size")) return null;
	const size = sizeArgs(oldState.size);
	return size ? {
		name: HERDR__COMMAND_ID.layoutResize,
		args: {
			id,
			...size
		}
	} : null;
}
function hiddenCommand(oldState, newState, id) {
	if (Object.hasOwn(newState ?? {}, "hidden") || typeof oldState.hidden !== "boolean") return null;
	return {
		name: oldState.hidden ? HERDR__COMMAND_ID.layoutHide : HERDR__COMMAND_ID.layoutShow,
		args: { id }
	};
}
function activeCommand(oldState, newState, target, id) {
	if (Object.hasOwn(newState ?? {}, "active") || typeof oldState.active !== "string") return null;
	const child = LEGACY_CHILD_ID[oldState.active] ?? oldState.active;
	return (Array.isArray(target.children) ? target.children : []).some((item) => record(item)?.id === child) ? {
		name: HERDR__COMMAND_ID.layoutSelect,
		args: {
			stack: id,
			child
		}
	} : null;
}
async function migrateLayoutClickState() {
	let text;
	try {
		text = await readTextFile(`${appHome()}${STATE_PATH}`);
	} catch (error) {
		console.error("Could not read saved Orca layout click state for ID migration", error);
		return;
	}
	if (!text) return;
	let state;
	try {
		state = JSON.parse(text);
	} catch (error) {
		console.error("Could not parse saved Orca layout click state for ID migration", error);
		return;
	}
	for (const command of layoutClickStateMigrationCommands(state, layout())) run(command.name, command.args);
}

export { layoutClickStateMigrationCommands, migrateLayoutClickState };

import { CONTEXT_MENU__COMMAND_ID, CONTEXT_MENU__EXTERNAL_KEY, CONTEXT_MENU__TARGET_KIND } from "./constants.js";
import { LAYOUT__CENTER_STACK_ID, LAYOUT__TERMINALS_PAGE_ID } from "./layout-ids.js";
import { home, run, setShared, spaces } from "herdr";

                                                            
const LAYOUT_CHILD = {
	stack: LAYOUT__CENTER_STACK_ID,
	child: LAYOUT__TERMINALS_PAGE_ID
};
const storedCache =                 new Map();
function stored(key, defaultValue) {
	try {
		const raw = globalThis.localStorage.getItem(key);
		const cached = storedCache.get(key);
		if (cached && cached.raw === raw) return cached.value;
		const parsed = JSON.parse(raw ?? "null");
		const value = parsed && typeof parsed === "object" ? parsed : defaultValue;
		storedCache.set(key, {
			raw,
			value
		});
		return value;
	} catch {
		return defaultValue;
	}
}
function workspaceArgs(space, folder, machine) {
	return {
		...space ? { space } : {},
		...folder ? { folder } : {},
		...machine ? { machine } : {}
	};
}
function workspaceFolder(space) {
	return space?.folder ?? null;
}
function workspaceIsOpen(id) {
	return spaces().some((space) => space.id === id);
}
function groupMenuFacts(target) {
	const all = spaces();
	const open = all.some((space) => space.id === target.id);
	const inGroup = (space) => space.id === target.id || Boolean(target.path && (space.folder === target.path || space.folder?.startsWith(target.path + "/")));
	const groupSpaces = all.filter(inGroup);
	const groupIds = (target.spaces?.length ? target.spaces : groupSpaces.map((space) => space.id)).filter((id) => all.some((space) => space.id === id));
	const openSpace = groupSpaces[0];
	const folder = target.path ?? (openSpace ? workspaceFolder(openSpace) : null);
	return {
		open,
		openSpace,
		folder,
		groupIds,
		worktreeArgs: workspaceArgs(open ? target.id : openSpace?.id, folder, target.machine)
	};
}
function copyPath(args, props) {
	const target = props?.target ?? {};
	const space = spaces().find((item) => item.id === (target.id ?? ""));
	const folder = space?.folder ?? "";
	return args?.path || target.path || target.folder || target.top || folder || (space ? home() : "");
}
function namedSpaceNames(space, target) {
	if (!space?.named && !target.named) return [];
	return [space?.name ?? "", target.name ?? ""];
}
function copyName(args, props) {
	const target = props?.target ?? {};
	const space = spaces().find((item) => item.id === (target.id ?? ""));
	const folder = String(args?.folder ?? target.folder ?? target.path ?? space?.folder ?? "");
	return [
		...namedSpaceNames(space, target),
		args?.name,
		target.branch,
		folder.replace(/\/+$/, "").split("/").pop(),
		space?.name
	].find((value) => Boolean(value)) ?? "";
}
function openTerminalInSpace(args, props, command) {
	if (props?.tab !== CONTEXT_MENU__TARGET_KIND.space) {
		run(command, args);
		return;
	}
	const target = props.target ?? {};
	if (spaces().some((space) => space.id === target.id)) {
		run(CONTEXT_MENU__COMMAND_ID.spaceSelect, { id: target.id });
		run(CONTEXT_MENU__COMMAND_ID.terminalOpen, args);
	} else {
		const folder = args?.folder || target.folder || target.top || target.path;
		run(CONTEXT_MENU__COMMAND_ID.spaceNew, workspaceArgs(null, folder, target.machine));
	}
	run(CONTEXT_MENU__COMMAND_ID.layoutSelect, { ...LAYOUT_CHILD });
}
function forgetProject(repo) {
	if (!repo) return;
	setShared(CONTEXT_MENU__EXTERNAL_KEY.projectsForget, {
		repo,
		at: Date.now()
	});
	run(CONTEXT_MENU__COMMAND_ID.projectsForgetProject);
}
function toggleUnread(id) {
	try {
		const list = stored(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, []);
		const unread = new Set(Array.isArray(list) ? list : []);
		if (!unread.delete(id)) unread.add(id);
		const updated = [...unread];
		globalThis.localStorage.setItem(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, JSON.stringify(updated));
		setShared(CONTEXT_MENU__EXTERNAL_KEY.unreadStorage, updated);
	} catch {}
}
function closeGroup(ids) {
	for (const id of ids ?? []) run(CONTEXT_MENU__COMMAND_ID.spaceClose, {
		id,
		confirmed: true
	});
}

export { closeGroup, copyName, copyPath, forgetProject, groupMenuFacts, openTerminalInSpace, stored, toggleUnread, workspaceArgs, workspaceFolder, workspaceIsOpen };

import { run, spaces } from "herdr";

                               
function newTabArgs(space) {
	if (!space?.id) return {};
	return {
		space: space.id,
		...space.folder ? { folder: space.folder } : {}
	};
}
function openNewTabInActiveSpace() {
	run("tab.new", newTabArgs(spaces().find((space) => space.active)));
}

export { newTabArgs, openNewTabInActiveSpace };

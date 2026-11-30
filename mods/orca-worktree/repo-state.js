import { checkouts, repoOf } from "./helpers.js";
import { inspectRemoval } from "./remove.js";

                                       
async function loadWorktreeRepoState(folder, on, mode) {
	const repo = await repoOf(folder, on);
	if (!repo) return { repo };
	const state = { repo };
	if (mode.opening || mode.switching) state.list = await checkouts(repo, on);
	if (mode.removing) state.removal = await inspectRemoval(repo, on);
	return state;
}

export { loadWorktreeRepoState };

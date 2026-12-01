import { git } from "./helpers.js";

                                   
const parseRemovalStatus = (status) => {
	const lines = status.split("\n").filter(Boolean);
	const pathOf = (line) => line.slice(3);
	return {
		changed: lines.filter((line) => !line.startsWith("!! ")).map(pathOf),
		ignored: lines.filter((line) => line.startsWith("!! ")).map(pathOf)
	};
};
async function inspectRemoval(repo, on) {
	if (!repo.linked) return "Only linked worktrees can be removed.";
	const status = await git(repo.top, [
		"status",
		"--porcelain",
		"--ignored"
	], on);
	if (!status.ok) return "Couldn't read this checkout's changes, so Git can't promise a safe removal.";
	return parseRemovalStatus(status.out);
}
const removalBlocker = (removal) => {
	const count = removal.changed.length;
	if (count === 0) return "";
	return count === 1 ? "Commit or discard 1 changed file before removing this worktree." : `Commit or discard ${count} changed files before removing this worktree.`;
};
async function removeWorktree(repo, on) {
	const removal = await inspectRemoval(repo, on);
	if (typeof removal === "string") return removal;
	const blocker = removalBlocker(removal);
	if (blocker) return blocker;
	const result = await git(repo.main, [
		"worktree",
		"remove",
		repo.top
	], on);
	return result.ok ? "" : result.err || "Git could not remove this worktree.";
}

export { inspectRemoval, parseRemovalStatus, removalBlocker, removeWorktree };

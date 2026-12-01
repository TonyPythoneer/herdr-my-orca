import { chunkPaths } from "./git-options.js";

                                                
const WORKSPACE_CHANGED_MESSAGE = "Workspace or host changed; remaining actions were cancelled.";
const failureText = (result) => (result.stderr || result.stdout).trim();
async function runGitSequence(git, commands, isCurrent) {
	for (const args of commands) {
		if (!isCurrent()) throw new Error(WORKSPACE_CHANGED_MESSAGE);
		const result = await git(args);
		if (result.code !== 0) throw new Error(failureText(result));
	}
}
async function rebaseOntoRemoteBase(git) {
	const symbolic = await git(["symbolic-ref", "refs/remotes/origin/HEAD"]);
	const full = symbolic.code === 0 ? symbolic.stdout.trim() : "";
	const base = full.startsWith("refs/remotes/origin/") ? full.slice(20) : "";
	if (!base) throw new Error("Choose a remote base branch to rebase from");
	await runGitSequence(git, [[
		"fetch",
		"--prune",
		"origin",
		base
	], ["rebase", `origin/${base}`]], () => true);
}
async function resolveConflictFile(git, path, resolution, isCurrent) {
	const keepsDeletion = resolution === "keep_deletion";
	const command = keepsDeletion ? [
		"rm",
		"--force",
		"--quiet",
		"--",
		path
	] : [
		"add",
		"--",
		path
	];
	const status = await git([
		"--literal-pathspecs",
		"status",
		"--porcelain=v2",
		"-z",
		"--untracked-files=no",
		"--",
		path
	]);
	if (status.code !== 0) throw new Error(failureText(status));
	const record = status.stdout.split("\0").find((line) => line.startsWith("u "));
	if (!record) throw new Error(`${path} is no longer in conflict. Refresh to see its current state.`);
	if (!keepsDeletion && record.split(" ")[6] === "000000") throw new Error(`${path} has changed since this list loaded. Refresh to see its current state.`);
	if (!isCurrent()) throw new Error("Workspace changed; conflict resolution cancelled.");
	const result = await git(["--literal-pathspecs", ...command]);
	if (result.code !== 0) throw new Error(failureText(result));
}
async function discardPathsInTree(git, paths, area, isCurrent) {
	const read = async (args) => {
		if (!isCurrent()) throw new Error(WORKSPACE_CHANGED_MESSAGE);
		const result = await git(args);
		if (result.code !== 0) throw new Error(failureText(result));
		return result.stdout;
	};
	if (area === "staged") for (const chunk of chunkPaths(paths)) await read([
		"reset",
		"--quiet",
		"--",
		...chunk
	]);
	const tracked =                 new Set();
	for (const chunk of chunkPaths(paths)) for (const path of (await read([
		"ls-files",
		"-z",
		"--",
		...chunk
	])).split("\0")) if (path) tracked.add(path);
	for (const chunk of chunkPaths(paths.filter((path) => tracked.has(path)))) await read([
		"restore",
		"--worktree",
		"--",
		...chunk
	]);
	for (const chunk of chunkPaths(paths.filter((path) => !tracked.has(path)))) await read([
		"clean",
		"-f",
		"--",
		...chunk
	]);
}
const stageCommands = (paths) => chunkPaths(paths).map((chunk) => [
	"add",
	"--",
	...chunk
]);
const unstageCommands = (paths) => chunkPaths(paths).map((chunk) => [
	"reset",
	"--quiet",
	"--",
	...chunk
]);
const stageAllCommands = () => [[
	"add",
	"--all",
	"--",
	"."
]];
const discardFileCommands = (path, untracked) => [untracked ? [
	"clean",
	"-f",
	"--",
	path
] : [
	"restore",
	"--worktree",
	"--",
	path
]];
const REMOTE_COMMANDS = {
	fetch: [["fetch", "--prune"]],
	pull: [["pull"]],
	sync: [["pull", "--rebase"], ["push"]],
	publish: [[
		"push",
		"--set-upstream",
		"origin",
		"HEAD"
	]]
};

export { REMOTE_COMMANDS, discardFileCommands, discardPathsInTree, rebaseOntoRemoteBase, resolveConflictFile, runGitSequence, stageAllCommands, stageCommands, unstageCommands };

import { GIT_READ_OPTIONS } from "./git-read-options.js";
import { parseStatus } from "./git-status.js";
import { exec } from "herdr";

                                        
const normalizeSlashes = (path) => path.replace(/\\/g, "/").replace(/\/+$/, "");
async function readGitDecorations(cwd, on, root, limit) {
	const top = await exec("git", [
		...GIT_READ_OPTIONS,
		"rev-parse",
		"--show-toplevel"
	], {
		cwd,
		on
	}).catch(() => null);
	const base = top?.stdout.trim() ? normalizeSlashes(top.stdout.trim()) : "";
	let stdout = "";
	if (top?.code === 0) {
		const status = await exec("git", [
			...GIT_READ_OPTIONS,
			"status",
			"--porcelain=v1",
			"-z",
			"--untracked-files=all",
			"--ignored=matching"
		], {
			cwd,
			on
		}).catch(() => null);
		if (status?.code === 0) stdout = status.stdout;
	}
	return {
		decorations: parseStatus(stdout, base, normalizeSlashes(root), limit),
		git: top?.code === 0
	};
}
async function listWorkspacePaths(root, on, git) {
	let paths = [];
	if (git) {
		const tracked = await exec("git", [
			...GIT_READ_OPTIONS,
			"ls-files",
			"-z",
			"-c",
			"-o"
		], {
			cwd: root,
			on
		}).catch(() => null);
		if (tracked?.code === 0) paths = tracked.stdout.split("\0");
	}
	if (!paths.length) {
		const listed = await exec("rg", [
			"--files",
			"--hidden",
			"--no-ignore",
			"--null"
		], {
			cwd: root,
			on
		}).catch(() => null);
		if (listed?.stdout) paths = listed.stdout.split("\0").map((p) => p.replace(/^\.\//, ""));
	}
	return paths;
}
async function searchWorkspaceText(args, cwd, on) {
	return (await exec("rg", args, {
		cwd,
		on
	}).catch(() => null))?.stdout || "";
}
const copyFileToClipboard = (path) => exec("osascript", [
	"-e",
	"on run argv\nset the clipboard to (POSIX file (item 1 of argv))\nend run",
	path
]).catch(() => {});

export { copyFileToClipboard, listWorkspacePaths, readGitDecorations, searchWorkspaceText };

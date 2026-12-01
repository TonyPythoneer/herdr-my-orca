import { WORKTREE__ADD_TIMEOUT_MS, WORKTREE__ROOT_FOLDER } from "./worktree-policy.js";
import { exec } from "herdr";

                                    
const ROOT = (home) => `${home}/${WORKTREE__ROOT_FOLDER}`;
const tilde = (path, userHome) => {
	const [p, h] = [path, userHome].map((s) => s.replace(/\\/g, "/"));
	return p.startsWith(h) ? `~${p.slice(h.length)}` : path;
};
const slug = (branch) => branch.replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "");
const HOUR = 3600;
const DAY = 86400;
const DAYS_PER_MONTH = 30;
const MONTH_THRESHOLD_DAYS = 60;
const ago = (s, now = Date.now()) => {
	const d = now / 1e3 - s;
	if (d < HOUR) return `${Math.max(1, Math.round(d / 60))}m`;
	if (d < DAY) return `${Math.round(d / HOUR)}h`;
	if (d < DAY * MONTH_THRESHOLD_DAYS) return `${Math.round(d / DAY)}d`;
	return `${Math.round(d / DAY / DAYS_PER_MONTH)}mo`;
};
function place(s, all = []) {
	if (!s) return null;
	const tabs = new Set((s.tabs ?? []).map((c) => c.id));
	return all.find((p) => tabs.has(p.tab) && p.cwd)?.cwd || s.folder || null;
}
const inside = (p, dir) => p === dir || p.startsWith(dir + "/");
function spaceOf(path, all, on, spaceList, paneList) {
	return spaceList.find((s) => (s.machine ?? null) === (on ?? null) && (() => {
		const at = place(s, paneList)?.replace(/\\/g, "/");
		if (!at || !inside(at, path)) return false;
		return !all.some((c) => c.path !== path && c.path.length > path.length && inside(at, c.path));
	})());
}
function branchRows(refs, checkoutList = [], current = null) {
	const held =                 new Map();
	for (const c of checkoutList) if (c.branch && c.branch !== current) held.set(c.branch, c.path);
	return refs.map((r) => ({
		branch: r.branch,
		at: r.at ?? 0,
		current: r.branch === current,
		held: held.get(r.branch) ?? null
	})).sort((a, b) => Number(b.current) - Number(a.current) || b.at - a.at);
}
function switchBlocker({ agentWorking = false, statusKnown = true, dirtyCount = 0 } = {}) {
	if (agentWorking) return "An agent is working in this workspace. Switch branches after it finishes, or close its tab if it has stopped.";
	if (!statusKnown) return "Couldn't read this checkout's changes, so Git can't promise a safe switch.";
	if (dirtyCount > 0) return dirtyCount === 1 ? "Commit or discard 1 changed file before switching branches." : `Commit or discard ${dirtyCount} changed files before switching branches.`;
	return "";
}
const BRANCH_REF_ARGS = [
	"for-each-ref",
	"--format=%(refname:short)%09%(committerdate:unix)",
	"refs/heads"
];
async function checkouts(repo, on) {
	const list = await git(repo.main, [
		"worktree",
		"list",
		"--porcelain"
	], on);
	if (!list.ok) return [];
	const refs = await git(repo.main, BRANCH_REF_ARGS, on);
	const when = new Map(refs.out.split("\n").map((l) => l.split("	")).map(([b, at]) => [b, Number(at) || 0]));
	const out = [];
	for (const block of list.out.split(/\n\n+/)) {
		const lines = block.split("\n");
		const path = lines.find((l) => l.startsWith("worktree "))?.slice(9);
		if (!path || lines.some((l) => l === "bare" || l.startsWith("prunable"))) continue;
		const branch = lines.find((l) => l.startsWith("branch "))?.slice(7).replace(/^refs\/heads\//, "") ?? null;
		out.push({
			path,
			branch,
			main: out.length === 0,
			at: branch ? when.get(branch) ?? 0 : 0
		});
	}
	return out.sort((a, b) => Number(b.main) - Number(a.main) || b.at - a.at);
}
async function git(cwd, args, on, timeout) {
	const r = await exec("git", args, {
		cwd,
		on,
		...timeout === void 0 ? {} : { timeout }
	});
	return {
		ok: r.code === 0,
		out: (r.stdout ?? "").trim(),
		err: (r.stderr ?? r.stdout ?? "").trim()
	};
}
async function remoteHome(on) {
	let result;
	try {
		result = await exec("sh", ["-c", "printf %s \"$HOME\""], { on });
	} catch {}
	if (!result || result.code !== 0 || !result.stdout.trim()) result = await exec("powershell.exe", [
		"-NoProfile",
		"-Command",
		"[Console]::Write($HOME)"
	], { on });
	if (result.code !== 0 || !result.stdout.trim()) throw new Error("Could not find the remote home folder.");
	return result.stdout.trim().replace(/\\/g, "/");
}
async function repoOf(folder, on) {
	const top = await git(folder, ["rev-parse", "--show-toplevel"], on);
	const common = await git(folder, [
		"rev-parse",
		"--path-format=absolute",
		"--git-common-dir"
	], on);
	if (!top.ok || !common.ok) return null;
	const main = common.out.endsWith("/.git") ? common.out.slice(0, -5) : common.out;
	return {
		top: top.out,
		main,
		common: common.out,
		name: main.split("/").pop() ?? "",
		linked: main !== top.out
	};
}
function branchNameError(branch) {
	if (!branch) return "Type a branch name.";
	if (branch.startsWith("-")) return "Branch names cannot start with -.";
	if (!slug(branch)) return "Branch name must contain a letter or number.";
	return null;
}
function worktreeAddArgs(branchExists, branch, path) {
	return branchExists ? [
		"worktree",
		"add",
		path,
		branch
	] : [
		"worktree",
		"add",
		"-b",
		branch,
		path,
		"HEAD"
	];
}
async function addWorktree(repoTop, repoMain, branch, path, on) {
	const exists = (await git(repoMain, [
		"show-ref",
		"--verify",
		"--quiet",
		`refs/heads/${branch}`
	], on)).ok;
	const r = await git(repoTop, worktreeAddArgs(exists, branch, path), on, WORKTREE__ADD_TIMEOUT_MS);
	return r.ok ? "" : r.err || "git worktree add failed.";
}
async function createCheckout(repo, branch, userHome, on) {
	const invalid = branchNameError(branch);
	if (invalid) return {
		path: "",
		error: invalid
	};
	const path = `${ROOT(userHome)}/${repo.name}/${slug(branch)}`;
	return {
		path,
		error: await addWorktree(repo.top, repo.main, branch, path, on)
	};
}
async function loadBranchState(folder, repoMain, on, knownCheckouts) {
	const head = await git(folder, [
		"symbolic-ref",
		"--quiet",
		"--short",
		"HEAD"
	], on);
	const refs = await git(repoMain, BRANCH_REF_ARGS, on);
	const list = refs.ok && refs.out ? refs.out.split("\n").map((line) => line.split("	")).map(([branch, at]) => ({
		branch,
		at: Number(at) || 0
	})) : [];
	const current = head.ok ? head.out : null;
	return {
		current,
		branches: branchRows(list, [...knownCheckouts], current)
	};
}
async function switchBlockerFor(folder, on, agentWorking) {
	const status = await git(folder, ["status", "--porcelain"], on);
	const dirtyCount = status.ok ? status.out.split("\n").filter(Boolean).length : 0;
	return switchBlocker({
		agentWorking,
		statusKnown: status.ok,
		dirtyCount
	});
}
async function switchToBranch(folder, branch, on) {
	const r = await git(folder, ["switch", branch], on);
	return r.ok ? "" : r.err || "git switch failed.";
}

export { BRANCH_REF_ARGS, ROOT, addWorktree, ago, branchNameError, branchRows, checkouts, createCheckout, git, inside, loadBranchState, place, remoteHome, repoOf, slug, spaceOf, switchBlocker, switchBlockerFor, switchToBranch, tilde, worktreeAddArgs };

import { avatarUrlFor, parseRemote } from "./project.js";
import { base, parseWorktreeList } from "./worktree-plan.js";
import { exec } from "herdr";

                                        
async function readGitIdentity(cwd, on) {
	const top = await exec("git", ["rev-parse", "--show-toplevel"], {
		cwd,
		on
	});
	const topDir = top.stdout.trim();
	const common = await exec("git", [
		"rev-parse",
		"--path-format=absolute",
		"--git-common-dir"
	], {
		cwd,
		on
	});
	const commonDir = common.stdout.trim();
	if (top.code !== 0 || common.code !== 0 || !topDir || !commonDir) throw new Error("Incomplete git identity");
	return {
		topDir,
		commonDir,
		name: commonDir.endsWith("/.git") ? base(commonDir.slice(0, -5)) : base(commonDir).replace(/\.git$/, "")
	};
}
async function forkParent(origin, cwd) {
	const q = await exec("gh", [
		"repo",
		"view",
		`${origin.owner}/${origin.repo}`,
		"--json",
		"isFork,parent"
	], { cwd }).catch(() => null);
	if (q?.code !== 0) return null;
	const d = JSON.parse(q.stdout);
	const owner = d?.parent?.owner?.login;
	const repo = d?.parent?.name;
	return d?.isFork && owner && repo ? {
		owner,
		repo
	} : null;
}
async function fillRemoteIdentity(found, cwd, on) {
	const origin = await exec("git", [
		"remote",
		"get-url",
		"origin"
	], {
		cwd,
		on
	});
	const o = origin.code === 0 ? parseRemote(origin.stdout) : null;
	if (!o) return;
	found.head = o.owner;
	const u = await upstreamRemote(cwd, on);
	found.baseRepo = `${(u ?? o).owner}/${(u ?? o).repo}`;
	let slug = u && !(u.owner === o.owner && u.repo === o.repo) ? u : null;
	const parent = !slug && !on ? await forkParent(o, cwd) : null;
	if (parent) {
		slug = {
			host: o.host,
			owner: parent.owner,
			repo: parent.repo
		};
		found.baseRepo = `${parent.owner}/${parent.repo}`;
	}
	found.owner = avatarOwner(o, slug);
}
function avatarOwner(origin, slug) {
	return avatarUrlFor(slug && slug.repo !== origin.repo ? origin : slug ?? origin);
}
async function upstreamRemote(cwd, on) {
	const up = await exec("git", [
		"remote",
		"get-url",
		"upstream"
	], {
		cwd,
		on
	}).catch(() => null);
	return up?.code === 0 ? parseRemote(up.stdout) : null;
}
async function readRemoteIdentity(cwd, on) {
	const found = {
		baseRepo: null,
		head: null,
		owner: null
	};
	try {
		await fillRemoteIdentity(found, cwd, on);
	} catch {}
	return found;
}
function branchOf(status) {
	let branch = null;
	for (const line of status.split("\n")) if (line.startsWith("# branch.head ")) branch = line.slice(14);
	return branch;
}
async function readGitInfo(status, cwd, on) {
	const { topDir, commonDir, name } = await readGitIdentity(cwd, on);
	const { baseRepo, head, owner } = await readRemoteIdentity(cwd, on);
	const info = {
		name,
		top: topDir,
		branch: branchOf(status),
		owner,
		base: baseRepo,
		head,
		repo: JSON.stringify([on, commonDir]),
		linked: commonDir !== `${topDir}/.git`
	};
	const wt = await exec("git", [
		"worktree",
		"list",
		"--porcelain"
	], {
		cwd,
		on
	});
	if (wt.code !== 0) throw new Error("Couldn't list git worktrees");
	info.worktrees = parseWorktreeList(wt.stdout);
	return {
		info,
		commonDir
	};
}
function pullRequestState(pr) {
	if (pr.merged_at) return "merged";
	if (pr.draft) return "draft";
	return String(pr.state ?? "").toLowerCase();
}
function reviewFromPullRequests(list, head) {
	const mine = list.filter((p) => {
		return String(p.head?.repo?.owner?.login ?? p.head?.user?.login ?? p.user?.login ?? "").toLowerCase() === String(head).toLowerCase();
	});
	const first = mine.find((p) => String(p.state ?? "").toLowerCase() === "open") ?? mine[0];
	if (!first?.number) return null;
	const review = {
		number: first.number,
		title: first.title,
		state: pullRequestState(first)
	};
	if (first.html_url) review.url = first.html_url;
	return review;
}
async function isFolderMissing(folder) {
	const result = await exec("test", ["-d", folder]).catch(() => null);
	return result ? result.code !== 0 : false;
}
const readBranchStatus = (cwd, on) => exec("git", [
	"--no-optional-locks",
	"-c",
	"core.fsmonitor=false",
	"status",
	"--porcelain=v2",
	"--branch",
	"--untracked-files=no"
], {
	cwd,
	on
});
const listRepositoryWorktrees = (gitDir, on) => exec("git", [
	"--git-dir",
	gitDir,
	"worktree",
	"list",
	"--porcelain"
], { on });
async function listPullRequests(query, cwd) {
	const result = await exec("gh", ["api", query], { cwd });
	return result.code === 0 ? JSON.parse(result.stdout || "[]") : [];
}
const openUrl = (url, platform) => exec(platform === "macos" ? "open" : "xdg-open", [url]);

export { isFolderMissing, listPullRequests, listRepositoryWorktrees, openUrl, readBranchStatus, readGitInfo, reviewFromPullRequests };

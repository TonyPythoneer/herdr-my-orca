import { View, div, svg } from "gpui-kit";
import { Button, Input, InputState, Textarea, TextareaState, h_flex, v_flex } from "gpui-base";
import { closeOverlay, exec, focused, layout, nextCommand, openOverlay, panes, props, run, setShared, shared, spaces, theme, watchFolder, window } from "herdr";

// src/config/definitions/pane-commands.ts
const PANE__COMMAND_ID = {
	focus: "pane.focus",
	split: "pane.split",
	close: "pane.close",
	closeTab: "tab.close",
	zoom: "pane.zoom",
	swap: "pane.swap"
};

// src/config/definitions/herdr-commands.ts
const HERDR__COMMAND_ID = {
	layoutSelect: "layout.select",
	layoutShow: "layout.show",
	layoutHide: "layout.hide",
	layoutResize: "layout.resize",
	tabNew: "tab.new",
	tabRename: "tab.rename",
	spaceNew: "space.new",
	spaceSelect: "space.select",
	terminalPark: "terminal.park",
	terminalOpen: "terminal.open",
	terminalKeep: "terminal.keep",
	windowMinimize: "window.minimize",
	windowMaximize: "window.maximize",
	windowClose: "window.close",
	agentFocus: "agent.focus"
};

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/mod-ids.ts
const MOD__CHANGES_ID = `${APP_PREFIX}-changes`;
const MOD__DIFF_ID = `${APP_PREFIX}-diff`;
const MOD__FILES_ID = `${APP_PREFIX}-files`;

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

// src/config/definitions/ui-ids/source-control-ids.ts
const SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID = "source-control--commit-message-input";
const SOURCE_CONTROL__COMMIT_PRIMARY_BUTTON_ID = "source-control--commit-primary-button";
const SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_ID = "source-control--commit-actions-trigger";
const SOURCE_CONTROL__ENTRY_MENU_ID = "source-control--entry-menu";
const SOURCE_CONTROL__CHANGES_SECTION_ID = "source-control--changes-section";
const SOURCE_CONTROL__CHANGE_LIST_VIEWPORT_ID = "source-control--change-list-viewport";
const SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ID = "source-control--too-many-changes-notice";
const SOURCE_CONTROL__CONTEXT_MENU_ITEM_ID_PREFIX = "source-control--context-menu-item-";
const SOURCE_CONTROL__FILE_LIST_ITEM_ID_PREFIX = "source-control--file-list-item-";
const SOURCE_CONTROL__SECTION_ID_PREFIX = "source-control--section-";
const SOURCE_CONTROL__VIEW_ALL_BUTTON_ID_PREFIX = "source-control--view-all-button-";
const SOURCE_CONTROL__DISCARD_CANCEL_BUTTON_ID = "source-control--discard-cancel-button";
const SOURCE_CONTROL__DISCARD_CONFIRM_BUTTON_ID = "source-control--discard-confirm-button";
const SOURCE_CONTROL__DISCARD_ALL_CONFIRM_BUTTON_ID = "source-control--discard-all-confirm-button";
const SOURCE_CONTROL__FORCE_PUSH_CANCEL_BUTTON_ID = "source-control--force-push-cancel-button";
const SOURCE_CONTROL__FORCE_PUSH_CONFIRM_BUTTON_ID = "source-control--force-push-confirm-button";
const SOURCE_CONTROL__CREATE_PR_CANCEL_BUTTON_ID = "source-control--create-pr-cancel-button";
const SOURCE_CONTROL__CREATE_PR_CONFIRM_BUTTON_ID = "source-control--create-pr-confirm-button";
const SOURCE_CONTROL__CREATE_PR_DRAFT_TOGGLE_ID = "source-control--create-pr-draft-toggle";
const SOURCE_CONTROL__STAGE_ALL_BANNER_BUTTON_ID = "source-control--stage-all-banner-button";
const SOURCE_CONTROL__RETRY_BANNER_BUTTON_ID = "source-control--retry-banner-button";
const SOURCE_CONTROL__DISCARD_FILE_BUTTON_ID_PREFIX = "source-control--discard-file-button-";
const SOURCE_CONTROL__STAGE_FILE_BUTTON_ID_PREFIX = "source-control--stage-file-button-";
const SOURCE_CONTROL__UNSTAGE_FILE_BUTTON_ID_PREFIX = "source-control--unstage-file-button-";
const SOURCE_CONTROL__RESOLVE_CONFLICT_BUTTON_ID_PREFIX = "source-control--resolve-conflict-button-";
const SOURCE_CONTROL__DISCARD_ALL_BUTTON_ID_PREFIX = "source-control--discard-all-button-";
const SOURCE_CONTROL__STAGE_ALL_BUTTON_ID_PREFIX = "source-control--stage-all-button-";
const SOURCE_CONTROL__UNSTAGE_ALL_BUTTON_ID_PREFIX = "source-control--unstage-all-button-";
const SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_ID_PREFIX = "source-control--commit-action-menu-item-";

// src/services/source-control/commit-push.ts
const commitArgs = (message) => [
	"commit",
	"-m",
	message
];
async function commitAndPush(git, isCurrent, committed) {
	const commit = await git("commit");
	if (commit.code !== 0) throw new Error((commit.stderr || commit.stdout).trim() || "Commit failed");
	if (!isCurrent()) return false;
	committed();
	try {
		const push = await git("push");
		if (push.code !== 0) throw new Error((push.stderr || push.stdout).trim() || "Unknown error");
		return true;
	} catch (e) {
		throw new Error(`Commit succeeded, but push failed: ${e.message || e}`);
	}
}

// src/services/source-control/create-pr.ts
const QUERY = `query($owner:String!,$repo:String!,$head:String!){repository(owner:$owner,name:$repo,followRenames:false){id nameWithOwner isArchived isFork defaultBranchRef{name target{oid}} ref(qualifiedName:$head){name prefix target{oid}}}}`;
const CREATE = `mutation($repo:ID!,$base:String!,$head:String!,$title:String!,$body:String!,$draft:Boolean!){createPullRequest(input:{repositoryId:$repo,baseRefName:$base,headRefName:$head,title:$title,body:$body,draft:$draft}){pullRequest{number url}}}`;
function githubRemote(url) {
	const m = /^(?:https:\/\/github\.com\/|git@github\.com:)([A-Za-z0-9-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?$/.exec(url);
	if (!m || m[2] === "." || m[2] === "..") throw new Error("The upstream must have one standard GitHub.com URL without credentials.");
	return {
		owner: m[1],
		repo: m[2]
	};
}
async function checked(run, args, label) {
	const r = await run(args);
	if (r.code !== 0) throw new Error(`${label}: ${(r.stderr || r.stdout || "command failed").trim()}`);
	return r.stdout;
}
function onlyValue(value, label) {
	const values = value.split("\0");
	if (values.length !== 2 || values[1] !== "" || !values[0] || /[\r\n]/.test(values[0])) throw new Error(`Expected one ${label}.`);
	return values[0];
}
async function graphql(gh, args) {
	const result = await checked(gh, [
		"api",
		"graphql",
		"--hostname",
		"github.com",
		...args
	], "GitHub request failed");
	let data;
	try {
		data = JSON.parse(result);
	} catch {
		throw new Error("Invalid response from GitHub.");
	}
	if (data.errors?.length) throw new Error(data.errors.map((e) => e.message).join("; "));
	return data.data;
}
const BRANCH_PREFIX$1 = "refs/heads/";
async function readUpstream(git) {
	const ref = (await checked(git, [
		"symbolic-ref",
		"--quiet",
		"HEAD"
	], "Cannot read current branch")).trim();
	if (!ref.startsWith(BRANCH_PREFIX$1)) throw new Error("A local branch is required.");
	const branch = ref.slice(11);
	const oid = (await checked(git, [
		"rev-parse",
		"--verify",
		"HEAD^{commit}"
	], "Cannot read HEAD")).trim();
	const remote = onlyValue(await checked(git, [
		"config",
		"--null",
		"--get-all",
		`branch.${branch}.remote`
	], "Missing upstream remote"), "upstream remote");
	const merge = onlyValue(await checked(git, [
		"config",
		"--null",
		"--get-all",
		`branch.${branch}.merge`
	], "Missing upstream branch"), "upstream branch");
	if (remote === "." || remote.startsWith("-") || !merge.startsWith(BRANCH_PREFIX$1)) throw new Error("A GitHub upstream branch is required.");
	return {
		branch,
		oid,
		remote,
		merge
	};
}
const notUsableRepository = (r, owner, repo) => !r?.id || Boolean(r.isArchived) || Boolean(r.isFork) || r.nameWithOwner?.toLowerCase() !== `${owner}/${repo}`.toLowerCase();
const notPushedBranch = (r, head, base, oid) => !base || !r?.defaultBranchRef?.target?.oid || r.ref?.prefix !== BRANCH_PREFIX$1 || r.ref?.name !== head || r.ref?.target?.oid !== oid;
function snapshotFrom(upstream, r, head, base) {
	return {
		branch: upstream.branch,
		oid: upstream.oid,
		remote: upstream.remote,
		merge: upstream.merge,
		url: upstream.url,
		repoId: r?.id,
		name: r?.nameWithOwner,
		head,
		base,
		baseOid: r?.defaultBranchRef?.target?.oid
	};
}
async function prepareCreatePr(git, gh) {
	const { branch, oid, remote, merge } = await readUpstream(git);
	const urls = (await checked(git, [
		"remote",
		"get-url",
		"--all",
		remote
	], "Cannot read upstream URL")).trim().split("\n");
	if (urls.length !== 1) throw new Error("Multiple upstream URLs are not supported.");
	const { owner, repo } = githubRemote(urls[0]);
	const r = (await graphql(gh, [
		"-f",
		`query=${QUERY}`,
		"-f",
		`owner=${owner}`,
		"-f",
		`repo=${repo}`,
		"-f",
		`head=${merge}`
	]))?.repository, head = merge.slice(11), base = r?.defaultBranchRef?.name;
	if (notUsableRepository(r, owner, repo) || notPushedBranch(r, head, base, oid)) throw new Error("Push the current commit to its GitHub upstream before creating a PR.");
	if (head === base) throw new Error("The current branch is the default branch.");
	return snapshotFrom({
		branch,
		oid,
		remote,
		merge,
		url: urls[0]
	}, r, head, base);
}
async function createPr({ snapshot, git, gh, current, title, body, draft }) {
	if (!current()) throw new Error("Workspace changed; PR creation cancelled.");
	const now = await prepareCreatePr(git, gh);
	if (!current() || JSON.stringify(now) !== JSON.stringify(snapshot)) throw new Error("Branch, repository or default branch changed; open the dialog again.");
	if (!title.trim()) throw new Error("A title is required.");
	let result;
	try {
		result = await graphql(gh, [
			"-f",
			`query=${CREATE}`,
			"-f",
			`repo=${snapshot.repoId}`,
			"-f",
			`base=${snapshot.base}`,
			"-f",
			`head=${snapshot.head}`,
			"-f",
			`title=${title}`,
			"-f",
			`body=${body}`,
			"-F",
			`draft=${Boolean(draft)}`
		]);
	} catch (e) {
		throw new Error(`PR creation failed or its result is unknown. Check GitHub before retrying. ${e.message}`);
	}
	const pr = result?.createPullRequest?.pullRequest;
	if (!pr?.number || !/^https:\/\/github\.com\//.test(pr.url ?? "")) throw new Error("PR result unknown. Check GitHub before retrying.");
	return pr;
}

// src/services/source-control/operation-target.ts
function sameOperationTarget(expected, current) {
	return Boolean(expected?.root && expected.context && expected.root === current.root && expected.on === current.on && expected.context === current.context && current.activeContext === expected.context);
}

// src/config/system-settings/git-diff.ts
const GIT_DIFF__MAX_ARGUMENT_BYTES = 16e3;

// src/services/source-control/git-options.ts
const NO_OPTIONAL_LOCKS = "--no-optional-locks";
const GIT_READ_CONFIG = [
	"-c",
	"core.fsmonitor=false",
	"-c",
	"diff.autoRefreshIndex=false"
];
const GIT_READ_OPTIONS = [NO_OPTIONAL_LOCKS, ...GIT_READ_CONFIG];
const GIT_OPTIONS = [
	NO_OPTIONAL_LOCKS,
	"--literal-pathspecs",
	...GIT_READ_CONFIG
];
const BYTES_PER_CHARACTER = 3;
function chunkPaths(paths) {
	const chunks = [];
	let current = [], bytes = 0;
	for (const path of paths) {
		const size = path.length * BYTES_PER_CHARACTER + 1;
		if (current.length && (current.length === 200 || bytes + size > 16e3)) {
			chunks.push(current);
			current = [];
			bytes = 0;
		}
		current.push(path);
		bytes += size;
	}
	if (current.length) chunks.push(current);
	return chunks;
}

// src/services/source-control/git-commands.ts
const runGit = (args, location) => exec("git", [...GIT_OPTIONS, ...args], location);
const gitIn = (target) => (args) => runGit(args, {
	cwd: target.root,
	on: target.on
});
const ghIn = (target) => (args) => exec("gh", args, {
	cwd: target.root,
	on: target.on
});

// src/services/source-control/git-operations.ts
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
	const tracked = /* @__PURE__ */ new Set();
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

// src/services/source-control/commit-action.ts
const disabledCommit = (reason) => ({
	kind: "commit",
	label: "Commit",
	disabled: true,
	reason
});
function commitActionFor({ files, hiddenSections, message, busy, busyReason }) {
	const hasSection = (section) => hiddenSections?.has(section) || files.some((file) => file.section === section);
	if (busy) return disabledCommit(busyReason);
	if (hasSection("conflicts")) return disabledCommit("Resolve conflicts before committing");
	if (hasSection("staged")) return message.trim() ? {
		kind: "commit",
		label: "Commit",
		disabled: false,
		reason: null
	} : disabledCommit("Enter a commit message to commit");
	if (hasSection("changes")) return {
		kind: "stage",
		label: "Stage All",
		disabled: false,
		reason: null
	};
	return disabledCommit("Stage at least one file to commit");
}

// src/services/source-control/change-status.ts
const isKeepDeletion = (resolution) => resolution === "keep_deletion";
function conflictResolutions(xy) {
	if (xy === "DD") return ["keep_deletion"];
	if (xy === "DU" || xy === "UD") return ["keep_file", "keep_deletion"];
	return ["mark_resolved"];
}
function parseNumstat(stdout) {
	const stats = {};
	for (const entry of stdout.split("\0")) {
		const [a, d, ...parts] = entry.split("	");
		if (!parts.length) continue;
		stats[parts.join("	")] = {
			add: Number(a) || 0,
			del: Number(d) || 0,
			binary: a === "-"
		};
	}
	return stats;
}
const rowStatus = (letter) => letter === "A" || letter === "D" ? letter : "M";
function statusSections(xy) {
	if (xy === "??") return ["changes"];
	if (xy.includes("U") || xy === "AA" || xy === "DD") return ["conflicts"];
	const sections = [];
	if (xy[0] !== " " && xy[0] !== "?") sections.push("staged");
	if (xy[1] !== " " && xy[1] !== "?") sections.push("changes");
	return sections;
}
function statusRows(entry, stagedStats, unstagedStats) {
	const xy = entry.slice(0, 2), path = entry.slice(3);
	if (xy === "??") return [{
		path,
		section: "changes",
		status: "U",
		fresh: true,
		add: 0,
		del: 0
	}];
	return statusSections(xy).map((section) => {
		if (section === "conflicts") return {
			path,
			section,
			status: "!",
			xy,
			fresh: false,
			add: 0,
			del: 0
		};
		const staged = section === "staged";
		return {
			path,
			section,
			status: rowStatus(xy[staged ? 0 : 1]),
			fresh: false,
			...(staged ? stagedStats : unstagedStats)[path] ?? {
				add: 0,
				del: 0
			}
		};
	});
}

// src/config/system-settings/source-control.ts
const SOURCE_CONTROL__REFRESH_INTERVAL_MS = 1e4;
const SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT = 1e3;
const SOURCE_CONTROL__DISCARD_MAX_GIT_OUTPUT_CHARS_COUNT = 7e6;

// src/services/source-control/discard-snapshot.ts
const isUnsafeDiscardPath = (path) => !path || path.startsWith("/") || path.split("/").some((s) => !s || s === "." || s === "..");
function assertValidDiscardRequest(target, paths) {
	if (!target?.root || !paths.length || paths.some(isUnsafeDiscardPath)) throw new Error("Invalid discard target.");
}
async function discardSnapshot(target, paths, exec$1 = exec) {
	assertValidDiscardRequest(target, paths);
	const result = [];
	for (const part of chunkPaths(paths)) {
		const opts = {
			cwd: target.root,
			on: target.on
		};
		for (const args of [[
			"status",
			"--porcelain=v1",
			"-z",
			"--untracked-files=all",
			"--",
			...part
		], [
			"ls-files",
			"--stage",
			"-z",
			"--",
			...part
		]]) {
			const r = await exec$1("git", [...GIT_OPTIONS, ...args], opts);
			if (r.code !== 0 || r.stdout.length > 7e6) throw new Error("Cannot verify Git state before discard.");
			result.push(r.stdout);
		}
		const r = await exec$1("sh", [
			"-c",
			`
root=$1; shift
if [ -L "$root" ] || [ ! -d "$root" ]; then echo 'Unsafe or missing repository root' >&2; exit 1; fi
for path do
  rest=$path; dir=.
  while case "$rest" in */*) true;; *) false;; esac; do
    part=\${rest%%/*}; rest=\${rest#*/}; dir="$dir/$part"
    if [ -L "$dir" ]; then echo 'Unsafe parent directory' >&2; exit 1; fi
    if [ ! -d "$dir" ]; then printf 'missing\\n'; continue 2; fi
  done
  file="$dir/$rest"
  if [ -L "$file" ]; then echo 'Symbolic link cannot be safely discarded' >&2; exit 1; fi
  if [ ! -e "$file" ]; then printf 'missing\\n'; continue; fi
  if [ ! -f "$file" ]; then echo 'Not a regular file' >&2; exit 1; fi
  permissions=$(stat -f '%Lp' "$file" 2>/dev/null) || permissions=$(stat -c '%a' "$file") || exit 1
  hash=$(git hash-object --no-filters -- "$file") || exit 1
  printf '%s %s\\n' "$permissions" "$hash"
done
`,
			"discard-snapshot",
			target.root.replace(/\/+$/, "") || "/",
			...part
		], opts);
		if (r.code !== 0) throw new Error((r.stderr || "Cannot verify files before discard.").trim());
		result.push(r.stdout);
	}
	return JSON.stringify(result);
}
async function assertDiscardUnchanged(target, paths, snapshot, exec$2 = exec) {
	if (await discardSnapshot(target, paths, exec$2) !== snapshot) throw new Error("Files or index changed. Refresh and confirm again.");
}

// src/services/source-control/push-target.ts
const BRANCH_PREFIX = "refs/heads/";
const OBJECT_ID = /^[a-f0-9]{40}([a-f0-9]{24})?$/;
const unreadable = (r) => r.code !== 0 && r.code !== 1;
async function readTrimmed(git, args, error) {
	const r = await git(args);
	if (r.code !== 0) throw new Error(error);
	return r.stdout.trim();
}
async function assertNoCustomRefspecs(git, remote) {
	const configured = await git([
		"config",
		"--get-all",
		`remote.${remote}.push`
	]);
	if (configured.code === 0) throw new Error("Custom push refspecs are not supported by this panel.");
	if (configured.code !== 1) throw new Error("Cannot verify the configured push refspecs.");
}
async function assertPushPolicy(git) {
	const policy = await git([
		"config",
		"--get",
		"push.default"
	]);
	if (unreadable(policy)) throw new Error("Cannot verify the push policy.");
	if (policy.code === 0 && ["matching", "nothing"].includes(policy.stdout.trim().toLowerCase())) throw new Error("The configured push policy does not select one branch.");
}
async function assertNotMirror(git, remote) {
	const mirror = await git([
		"config",
		"--bool",
		"--get",
		`remote.${remote}.mirror`
	]);
	if (unreadable(mirror)) throw new Error("Cannot verify the remote mirror setting.");
	if (mirror.code === 0 && mirror.stdout.trim() !== "false") throw new Error("Mirror pushes are not supported by this panel.");
}
async function assertSingleUpstream(git, branch) {
	const upstreams = await git([
		"config",
		"--get-all",
		`branch.${branch.slice(11)}.merge`
	]);
	if (unreadable(upstreams)) throw new Error("Cannot verify the branch upstream.");
	if (upstreams.code === 0 && (!upstreams.stdout.trim() || upstreams.stdout.trim().split("\n").length !== 1)) throw new Error("Branch has multiple upstreams or invalid configuration; push cancelled.");
}
function parsePushRow(rows, branch) {
	const matches = rows.split("\n").map((line) => line.split("\0")).filter((parts) => parts[0] === branch);
	const [, remote, pushRef, tracking, upstreamRemote, upstreamRef, upstream] = matches.length === 1 ? matches[0] : [];
	return {
		remote,
		pushRef,
		tracking,
		upstreamRemote,
		upstreamRef,
		upstream
	};
}
function pushDestinationRef({ remote, pushRef, tracking, upstreamRemote, upstreamRef, upstream }) {
	return pushRef || (remote === upstreamRemote && tracking && tracking === upstream ? upstreamRef : "");
}
function leaseTrackingRef({ remote, tracking, upstreamRemote, upstreamRef, upstream }, ref) {
	return remote === upstreamRemote && ref === upstreamRef && tracking === upstream && tracking?.startsWith("refs/remotes/") ? tracking : null;
}
async function readPushUrl(git, remote) {
	const urls = await readTrimmed(git, [
		"remote",
		"get-url",
		"--push",
		"--all",
		remote
	], "Cannot determine the push remote.");
	if (!urls || urls.split("\n").length !== 1) throw new Error("Push remote has multiple destinations or an invalid URL; choose one outside this panel.");
	return urls;
}
async function resolvePushTarget(git) {
	const branch = await readTrimmed(git, [
		"symbolic-ref",
		"--quiet",
		"HEAD"
	], "Cannot push a detached HEAD.");
	if (!branch.startsWith(BRANCH_PREFIX)) throw new Error("Cannot determine the current branch.");
	const row = parsePushRow(await readTrimmed(git, [
		"for-each-ref",
		"--format=%(refname)%00%(push:remotename)%00%(push:remoteref)%00%(push)%00%(upstream:remotename)%00%(upstream:remoteref)%00%(upstream)",
		branch
	], "Cannot determine the push target."), branch);
	const { remote } = row, ref = pushDestinationRef(row);
	if (!remote || remote === "." || remote.startsWith("-") || !ref?.startsWith(BRANCH_PREFIX)) throw new Error("A single configured push target is required.");
	await assertNoCustomRefspecs(git, remote);
	await assertPushPolicy(git);
	await assertNotMirror(git, remote);
	await assertSingleUpstream(git, branch);
	const destination = await readPushUrl(git, remote);
	const oid = await readTrimmed(git, [
		"rev-parse",
		"--verify",
		"HEAD^{commit}"
	], "Cannot determine the commit to push.");
	if (!OBJECT_ID.test(oid)) throw new Error("Cannot determine the commit to push.");
	return {
		branch,
		remote,
		ref,
		oid,
		destination,
		leaseTracking: leaseTrackingRef(row, ref)
	};
}
const pushArgs = ({ remote, ref, oid }) => [
	"push",
	"--no-follow-tags",
	"--recurse-submodules=no",
	"--",
	remote,
	`${oid}:${ref}`
];
function displayPushDestination(destination) {
	return destination.replace(/^([a-z][a-z0-9+.-]*:\/\/)[^/@]*@/i, "$1").replace(/^[^/]*@/, "").replace(/[?#].*$/, "");
}
function redactPushOutput(value, destination) {
	return String(value ?? "").split(destination).join(displayPushDestination(destination)).replace(/([a-z][a-z0-9+.-]*:\/\/)[^/\s]*@/gi, "$1").replace(/([a-z][a-z0-9+.-]*:\/\/[^\s?#]+)[?#][^\s]*/gi, "$1");
}
async function invokePush(git, args, target) {
	try {
		const r = await git(args);
		return {
			...r,
			stdout: redactPushOutput(r.stdout, target.destination),
			stderr: redactPushOutput(r.stderr, target.destination)
		};
	} catch (e) {
		throw new Error(redactPushOutput(e.message || e, target.destination));
	}
}
async function pushConfigured(git, isCurrent) {
	const first = await resolvePushTarget(git);
	if (!isCurrent()) throw new Error("Workspace or host changed; push cancelled.");
	const latest = await resolvePushTarget(git);
	if (!isCurrent() || JSON.stringify(first) !== JSON.stringify(latest)) throw new Error("Push target or branch changed; push cancelled.");
	return invokePush(git, pushArgs(first), first);
}
async function forcePushTarget(git) {
	const target = await resolvePushTarget(git);
	if (!target.leaseTracking) throw new Error("A unique remote-tracking branch is required for Force Push.");
	const r = await git([
		"rev-parse",
		"--verify",
		`${target.leaseTracking}^{commit}`
	]);
	const expected = r.stdout?.trim();
	if (r.code !== 0 || !OBJECT_ID.test(expected)) throw new Error("Cannot determine the remote-tracking commit for Force Push.");
	return {
		...target,
		expected
	};
}
async function forcePushConfirmed(git, target, isCurrent) {
	if (!isCurrent()) throw new Error("Workspace or host changed; Force Push cancelled.");
	const latest = await forcePushTarget(git);
	if (!isCurrent() || JSON.stringify(target) !== JSON.stringify(latest)) throw new Error("Push target, branch or remote-tracking commit changed; Force Push cancelled.");
	const args = pushArgs(target);
	args.splice(1, 0, `--force-with-lease=${target.ref}:${target.expected}`);
	return invokePush(git, args, target);
}

// src/services/source-control/repository-status.ts
async function loadRepositoryStatus(cwd, on, limit, git, isCurrent) {
	const stale = {
		root: null,
		files: [],
		limited: false,
		stale: true
	};
	const top = await git(["rev-parse", "--show-toplevel"], {
		cwd,
		on
	});
	if (!isCurrent()) return stale;
	if (top.code !== 0) return {
		root: null,
		files: [],
		limited: false
	};
	const root = top.stdout.trim();
	const run = (args) => git(args, {
		cwd: root,
		on
	});
	const status = await run([
		"status",
		"--porcelain=v1",
		"-z",
		"--no-renames",
		"--untracked-files=all"
	]);
	if (!isCurrent()) return stale;
	if (status.code !== 0) throw new Error(status.stderr);
	const staged = await run([
		"diff",
		"--cached",
		"--numstat",
		"-z",
		"--no-renames"
	]);
	if (!isCurrent()) return stale;
	if (staged.code !== 0) throw new Error(staged.stderr);
	const unstaged = await run([
		"diff",
		"--numstat",
		"-z",
		"--no-renames"
	]);
	if (!isCurrent()) return stale;
	if (unstaged.code !== 0) throw new Error(unstaged.stderr);
	const stagedStats = parseNumstat(staged.stdout), unstagedStats = parseNumstat(unstaged.stdout), entries = status.stdout.split("\0").filter(Boolean);
	const hiddenSections = /* @__PURE__ */ new Set();
	for (let index = limit; index < entries.length && hiddenSections.size < 3; index++) for (const section of statusSections(entries[index].slice(0, 2))) hiddenSections.add(section);
	return {
		root,
		files: entries.slice(0, limit).flatMap((entry) => statusRows(entry, stagedStats, unstagedStats)),
		limited: entries.length > limit,
		hiddenSections
	};
}

// src/composables/source-control/operation-state.ts
function beginOperation(state, busyReason) {
	state.busy = true;
	if (busyReason !== void 0) state.busyReason = busyReason;
	state.note = null;
}
function endOperation(state) {
	state.busy = false;
	state.busyReason = null;
}

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/config/definitions/layout-ids.ts
const LAYOUT__RIGHT_SIDEBAR_ID = "right-sidebar";

// src/declarative-ui/definitions/right-sidebar/right-sidebar-motion.ts
const RIGHT_SIDEBAR_OPEN_KEY = "right-sidebar.openPx";
const HEX_COLOR = /^#[0-9a-f]{6}$/i;
const CONTENT_OVERLAY_FADE_START = .15;
const CONTENT_OVERLAY_FADE_SPAN = .85;
const STABILIZED_TOLERANCE_PX = .5;
const MAX_ALPHA = 255;
const ALPHA_HEX_DIGITS = 2;
function find(node, id) {
	if (node?.id === id) return node;
	for (const child of node?.children ?? []) {
		const result = find(child, id);
		if (result) return result;
	}
	return null;
}
function contentOverlayAlpha(k) {
	const cover = Math.max(0, Math.min(1, 1 - (k - CONTENT_OVERLAY_FADE_START) / CONTENT_OVERLAY_FADE_SPAN));
	return Math.round(cover * MAX_ALPHA).toString(16).padStart(ALPHA_HEX_DIGITS, "0");
}
function contentOverlayColor(surface, alpha) {
	return HEX_COLOR.test(surface) ? `${surface}${alpha}` : surface;
}
function rightSidebarFrame(inner) {
	if (props()?.overlay) return inner;
	const open = shared(RIGHT_SIDEBAR_OPEN_KEY);
	const px = find(layout(), LAYOUT__RIGHT_SIDEBAR_ID)?.size?.px;
	if (!(open > 0) || !(px > 0) || px >= open - STABILIZED_TOLERANCE_PX) return inner;
	const k = px / open;
	return div().size_full().overflow_hidden().relative().child(div().w(open).h_full().relative().left(px - open + (1 - k) * 28).child(inner)).child(div().absolute().top(0).left(0).right(0).bottom(0).bg(contentOverlayColor(themeColor(theme().surface), contentOverlayAlpha(k))));
}

// src/config/ui-settings/primitives/dialog-button-geometry.ts
const DIALOG_BUTTON__DISABLED_OPACITY = .4;

// src/declarative-ui/native/dialog-button.ts
function DialogButton(id, label, options) {
	const { name = label, tooltip = null, disabled = false, onActivate, icon = null } = options;
	const named = box(id, options).role("button").accessibility_label(name);
	const tipped = tooltip === null ? named : named.tooltip(tooltip);
	const content = icon === null ? label : div().flex().items_center().gap(options.gap ?? 6).child(icon).child(label);
	if (disabled) return tipped.opacity(DIALOG_BUTTON__DISABLED_OPACITY).child(content);
	return hoverable(tipped.cursor_pointer().on_click(onActivate), options).child(content);
}
function box(id, { t, h = 32, py = 0, px = 12, rounded = 6, size = 12, medium = false, bg = null, color = themeColor(t.foreground), border = null }) {
	return boxColor(boxShape(Button.new(id), h, py, px, rounded), {
		size,
		medium,
		bg,
		color,
		border
	});
}
function boxShape(element, h, py, px, rounded) {
	let out = element;
	if (h !== null) out = out.h(h);
	if (py > 0) out = out.py(py);
	out = out.px(px).flex_none().flex().items_center().justify_center();
	return rounded === null ? out : out.rounded(rounded);
}
function boxColor(element, { size, medium, bg, color, border }) {
	let out = element.text_size(size).text_color(color);
	if (medium) out = out.font_medium();
	if (bg !== null) out = out.bg(bg);
	return border === null ? out : out.border_1().border_color(border);
}
function hoverable(element, { hoverBg = null, hoverFg = null, hoverOpacity = null }) {
	if (hoverBg === null && hoverFg === null && hoverOpacity === null) return element;
	return element.hover((style) => hoverStyle(style, hoverBg, hoverFg, hoverOpacity));
}
function hoverStyle(element, bg, fg, opacity) {
	let out = element;
	if (bg !== null) out = out.bg(bg);
	if (fg !== null) out = out.text_color(fg);
	if (opacity !== null) out = out.opacity(opacity);
	return out;
}

// src/config/ui-settings/source-control-layout.ts
const SOURCE_CONTROL__ENTRY_MENU_TEXT_SIZE_PX = 12.8;
const SOURCE_CONTROL__DISABLED_OPACITY = .5;

// src/declarative-ui/definitions/source-control/dialog-shell.ts
const windowValue = () => window;
const windowHandle = () => windowValue();
const dialogShell = (t, width, title) => v_flex().w(width).p(16).gap(12).rounded(8).bg(themeColor(t.popover)).border_1().border_color(themeColor(t.border)).child(div().text_size(13).font_weight(500).text_color(themeColor(t.foreground)).child(title));

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-down--agent-settings.svg`;
const PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG = `mods/${APP_PREFIX}-assets/chevron-right--agent-settings.svg`;
const PRODUCT_ASSET__EYE_CHANGES_SVG = `mods/${APP_PREFIX}-assets/eye--changes.svg`;
const PRODUCT_ASSET__FILE_SVG = `mods/${APP_PREFIX}-assets/file.svg`;
const PRODUCT_ASSET__GIT_PULL_REQUEST_SVG = `mods/${APP_PREFIX}-assets/git-pull-request.svg`;
const PRODUCT_ASSET__MINUS_CHANGES_SVG = `mods/${APP_PREFIX}-assets/minus--changes.svg`;
const PRODUCT_ASSET__PLUS_CHANGES_SVG = `mods/${APP_PREFIX}-assets/plus--changes.svg`;
const PRODUCT_ASSET__TRIANGLE_ALERT_SVG = `mods/${APP_PREFIX}-assets/triangle-alert.svg`;
const PRODUCT_ASSET_SOURCE__CHANGES__CHEVRON_DOWN_SVG = `mods/${APP_PREFIX}-changes/chevron-down.svg`;
const PRODUCT_ASSET_SOURCE__CHANGES__CHEVRON_RIGHT_SVG = `mods/${APP_PREFIX}-changes/chevron-right.svg`;
const PRODUCT_ASSET_SOURCE__CHANGES__EYE_SVG = `mods/${APP_PREFIX}-changes/eye.svg`;
const PRODUCT_ASSET_SOURCE__CHANGES__MINUS_SVG = `mods/${APP_PREFIX}-changes/minus.svg`;
const PRODUCT_ASSET_SOURCE__CHANGES__PLUS_SVG = `mods/${APP_PREFIX}-changes/plus.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__CHANGES = `mods/${APP_PREFIX}-changes/`;

// src/config/definitions/changes-assets.ts
const CHANGES__COMMIT_MENU_CHEVRON_ASSET_PATH = PRODUCT_ASSET__CHEVRON_DOWN_AGENT_SETTINGS_SVG;
const CHANGES__PULL_REQUEST_ASSET_PATH = PRODUCT_ASSET__GIT_PULL_REQUEST_SVG;
const CHANGES__FILE_ASSET_PATH = PRODUCT_ASSET__FILE_SVG;
const CHANGES__TRIANGLE_ALERT_ASSET_PATH = PRODUCT_ASSET__TRIANGLE_ALERT_SVG;
const CHANGES__SHARED_ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__CHANGES__CHEVRON_DOWN_SVG]: CHANGES__COMMIT_MENU_CHEVRON_ASSET_PATH,
	[PRODUCT_ASSET_SOURCE__CHANGES__CHEVRON_RIGHT_SVG]: PRODUCT_ASSET__CHEVRON_RIGHT_AGENT_SETTINGS_SVG,
	[PRODUCT_ASSET_SOURCE__CHANGES__EYE_SVG]: PRODUCT_ASSET__EYE_CHANGES_SVG,
	[PRODUCT_ASSET_SOURCE__CHANGES__MINUS_SVG]: PRODUCT_ASSET__MINUS_CHANGES_SVG,
	[PRODUCT_ASSET_SOURCE__CHANGES__PLUS_SVG]: PRODUCT_ASSET__PLUS_CHANGES_SVG
});

// src/config/ui-settings/source-control-status-colors.ts
const SOURCE_CONTROL__ADDED_COLOR = "#81b88b";
const SOURCE_CONTROL__DELETED_COLOR = "#c74e39";
const SOURCE_CONTROL__MODIFIED_COLOR = "#e2c08d";
const SOURCE_CONTROL__RENAMED_COLOR = "#73c991";
const SOURCE_CONTROL__CONFLICT_COLOR = "#808080";
const SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_DARK_COLOR = "#fbbf24";
const SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_LIGHT_COLOR = "#d97706";
const SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BORDER_COLOR = "#f59e0b40";
const SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BACKGROUND_COLOR = "#f59e0b0d";

// src/declarative-ui/definitions/source-control/change-presentation.ts
function relPath(from, to) {
	const a = from.replace(/\/+$/, "").split("/"), b = to.split("/");
	let i = 0;
	while (i < a.length && i < b.length && a[i] === b[i]) i++;
	return [...Array(a.length - i).fill(".."), ...b.slice(i)].join("/");
}
function changeStatusColor(statusCode, t) {
	switch (statusCode) {
		case "A": return SOURCE_CONTROL__ADDED_COLOR;
		case "D": return SOURCE_CONTROL__DELETED_COLOR;
		case "M": return SOURCE_CONTROL__MODIFIED_COLOR;
		case "R":
		case "U":
		case "C": return SOURCE_CONTROL__RENAMED_COLOR;
		case "!": return SOURCE_CONTROL__CONFLICT_COLOR;
		default: return themeColor(t.dim);
	}
}
const RESOLUTION = {
	mark_resolved: ["check.svg", "Mark as resolved"],
	keep_file: ["file-check.svg", "Keep file"],
	keep_deletion: ["file-x.svg", "Keep deletion"]
};
const absolutePath = (root, path) => root ? `${root.replace(/\/+$/, "")}/${path}` : path;
function platformRevealLabel() {
	const platform = typeof windowValue() === "function" ? window()?.platform : null;
	if (platform === "macos") return "Reveal in Finder";
	return platform === "windows" ? "Reveal in File Explorer" : "Open Containing Folder";
}
function sharedAsset(path) {
	return CHANGES__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

// src/declarative-ui/definitions/source-control/commit-form-view.ts
function commitForm(host, t, action, cx) {
	return v_flex().flex_none().px(12).pt(12).pb(8).child(commitBox(host, t)).child(commitActionGroup(host, t, action)).when(host.isCommitMenuOpen, (e) => e.child(commitActionMenuList(host, t, action)));
}
function commitBox(host, t) {
	return div().id(SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID).min_h(56).rounded(6).border_1().border_color(themeColor(host.isCommitMessageFocused ? t.accent : t.input)).bg(themeColor(t.canvas)).px(8).py(6).cursor_text().on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation()).child(Textarea.new(host.input).w_full().text_size(12).text_color(themeColor(t.foreground)));
}
function commitActionGroup(host, t, action) {
	return h_flex().mt(4).gap(4).items_center().child(h_flex().rounded(6).border_1().border_color(themeColor(t.border)).items_stretch().child(commitPrimaryActionButton(host, t, action)).child(commitActionsMenuTrigger(host, t))).when(Boolean(action.reason), (e) => e.child(div().text_size(11).text_color(themeColor(t.dim)).child(action.reason)));
}
function commitPrimaryActionButton(host, t, action) {
	return div().id(SOURCE_CONTROL__COMMIT_PRIMARY_BUTTON_ID).h(24).px(12).flex().flex_none().items_center().rounded_l(5).text_size(11).text_color(themeColor(action.disabled ? t.dim : t.foreground)).when(!action.disabled, (e) => e.cursor_pointer().hover((s) => s.bg(themeColor(t.hover)))).on_click((_e, eventCx) => {
		if (!action.disabled) host.runPrimary(eventCx);
	}).child(action.label);
}
function commitActionsMenuTrigger(host, t) {
	return div().id(SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_ID).h(24).w(22).flex().flex_none().items_center().justify_center().rounded_r(5).border_l(1).border_color(themeColor(t.border)).cursor_pointer().hover((s) => s.bg(themeColor(t.hover))).on_click((_e, eventCx) => {
		host.isCommitMenuOpen = !host.isCommitMenuOpen;
		eventCx.notify();
	}).child(svg(CHANGES__COMMIT_MENU_CHEVRON_ASSET_PATH).size(12).text_color(themeColor(t.muted)));
}
function commitMenuSpecs(host, canCommit) {
	const unavailable = (id, label, icon) => ({
		id,
		label,
		enabled: false,
		onActivate: () => {},
		icon
	});
	const online = Boolean(host.root);
	return [
		{
			id: "commit",
			label: "Commit",
			enabled: canCommit,
			onActivate: (cx) => host.runPrimary(cx)
		},
		unavailable("commit-and-push", "Commit & Push · destination binding unavailable"),
		"separator",
		unavailable("push", "Push · destination binding unavailable"),
		unavailable("force-push", "Force Push · destination binding unavailable"),
		{
			id: "create-pr",
			label: "Create PR…",
			enabled: online,
			onActivate: (cx) => host.openCreatePrDialog(cx),
			icon: CHANGES__PULL_REQUEST_ASSET_PATH
		},
		unavailable("push-and-create-pr", "Push & Create PR · target unavailable", CHANGES__PULL_REQUEST_ASSET_PATH),
		{
			id: "pull",
			label: "Pull",
			enabled: online,
			onActivate: (cx) => host.runPull(cx)
		},
		unavailable("sync", "Sync · target unavailable"),
		unavailable("rebase", "Rebase · base unavailable"),
		{
			id: "fetch",
			label: "Fetch",
			enabled: online,
			onActivate: (cx) => host.runFetch(cx)
		},
		unavailable("publish", "Publish · target unavailable")
	];
}
function commitActionMenuList(host, t, action) {
	const canCommit = !action.disabled && action.kind === "commit";
	const list = v_flex().w_full().mt(4).p(4).gap(2).rounded(6).border_1().border_color(themeColor(t.border)).bg(themeColor(t.popover));
	return commitMenuSpecs(host, canCommit).reduce((menu, spec) => menu.child(spec === "separator" ? div().h(1).my(2).bg(themeColor(t.border)) : actionMenuItem(host, t, spec)), list);
}
function actionMenuItem(host, t, { id, label, enabled, onActivate, icon }) {
	return div().id(`${SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_ID_PREFIX}${id}`).h(26).px(10).flex().items_center().gap(6).rounded(4).text_size(11).text_color(themeColor(enabled ? t.foreground : t.dim)).when(enabled, (e) => e.cursor_pointer().hover((s) => s.bg(themeColor(t.hover)))).on_click((_e, eventCx) => {
		if (!enabled) return;
		host.isCommitMenuOpen = false;
		onActivate(eventCx);
	}).when(Boolean(icon), (e) => e.child(svg(icon).size(12).text_color(themeColor(enabled ? t.muted : t.dim)))).child(label);
}

// src/declarative-ui/definitions/source-control/workspace-location.ts
function location() {
	const space = (spaces() ?? []).find((s) => s.active);
	return {
		cwd: space?.folder ?? null,
		on: space?.machine ?? null,
		space: space?.id
	};
}
const key = () => JSON.stringify(location());
const hostProps = () => props();

// src/declarative-ui/definitions/source-control/change-list-view.ts
function pathLabel(name, parts, t) {
	return h_flex().flex_1().min_w(0).items_center().child(div().flex_none().max_w(260).truncate().text_color(themeColor(t.foreground)).child(name)).when(parts.length > 0, (e) => e.child(div().ml(6).flex_1().min_w(0).truncate().text_size(11).text_color(themeColor(t.muted)).child(parts.join("/"))));
}
function changeCounts(f, t) {
	return h_flex().flex_none().gap(3).when(f.add > 0, (x) => x.child(div().text_size(10).text_color(themeColor(changeStatusColor("A", t))).child(`+${f.add}`))).when(f.del > 0, (x) => x.child(div().text_size(10).text_color(themeColor(changeStatusColor("D", t))).child(`-${f.del}`)));
}
function unresolvedBadge(t) {
	return div().rounded(999).px(8).py(1).text_size(10).font_weight(600).bg(themeColor(`${changeStatusColor("D", t)}1f`)).text_color(themeColor(changeStatusColor("D", t))).child("Unresolved");
}
function statusLetter(f, t) {
	return div().w(16).flex_none().text_center().text_size(10).font_bold().text_color(themeColor(changeStatusColor(f.status, t))).child(f.status);
}
function changeItemActionToolbar(t, buttons) {
	return h_flex().absolute().right(0).top(0).bottom(0).flex_none().items_center().gap(6).bg(themeColor(t.hover)).pr(12).pl(8).children(buttons);
}
function bannerButton(id, t, label, handleClick, enabled) {
	return div().id(id).h(24).px(8).flex().items_center().rounded(6).border_1().border_color(themeColor(t.border)).text_size(11).text_color(themeColor(enabled ? t.foreground : t.dim)).when(enabled, (s) => s.cursor_pointer().hover((x) => x.bg(themeColor(t.hover))).on_click(handleClick)).child(label);
}
function actionButton(id, icon, t, onActivate, { title, enabled = true } = {}) {
	const label = title ?? icon.replace(/\.svg$/, "");
	return div().id(id).w(24).h(24).flex().flex_none().items_center().justify_center().rounded(4).role("button").accessibility_label(label).tooltip(label).disabled(!enabled).when(enabled, (s) => s.cursor_pointer().hover((x) => x.bg(themeColor(t.chrome))).on_click((_e, eventCx) => {
		eventCx.stop_propagation();
		onActivate();
	})).when(!enabled, (s) => s.opacity(SOURCE_CONTROL__DISABLED_OPACITY)).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__CHANGES}${icon}`)).size(14).text_color(themeColor(t.muted)));
}
function rowButtons(host, f, name, t, cx) {
	const buttons = [];
	if (f.section === "changes") {
		buttons.push(actionButton(`${SOURCE_CONTROL__DISCARD_FILE_BUTTON_ID_PREFIX}${f.path}`, f.fresh ? "trash.svg" : "undo.svg", t, () => host.confirmDiscard(f, name, cx), {
			title: f.fresh ? "Delete untracked file" : "Discard changes",
			enabled: !host.busy
		}));
		buttons.push(actionButton(`${SOURCE_CONTROL__STAGE_FILE_BUTTON_ID_PREFIX}${f.path}`, "plus.svg", t, () => host.stagePaths([f.path], cx), {
			title: "Stage",
			enabled: !host.busy
		}));
	} else if (f.section === "staged") buttons.push(actionButton(`${SOURCE_CONTROL__UNSTAGE_FILE_BUTTON_ID_PREFIX}${f.path}`, "minus.svg", t, () => host.unstagePaths([f.path], cx), {
		title: "Unstage",
		enabled: !host.busy
	}));
	else if (f.section === "conflicts") for (const r of conflictResolutions(f.xy)) {
		const [icon, title] = RESOLUTION[r];
		buttons.push(actionButton(`${SOURCE_CONTROL__RESOLVE_CONFLICT_BUTTON_ID_PREFIX}${r}-${f.path}`, icon, t, () => host.resolveConflict(f, r, cx), {
			title,
			enabled: !host.busy && !isKeepDeletion(r)
		}));
	}
	return buttons;
}
function fileRow(host, f, t, cx) {
	const id = `${SOURCE_CONTROL__FILE_LIST_ITEM_ID_PREFIX}${f.section}-${f.path}`, parts = f.path.split("/"), name = parts.pop();
	const isHovered = host.hoveredFilePath === id, buttons = rowButtons(host, f, name, t, cx);
	const selected = host.openTarget?.path === f.path && host.openTarget?.section === f.section;
	return h_flex().id(id).w_full().h(24).flex_none().pl(20).pr(12).gap(4).items_center().relative().hover((s) => s.bg(themeColor(`${t.hover}66`))).when(selected, (e) => e.bg(themeColor(t.selected))).on_hover((on, eventCx) => {
		if (on !== isHovered) {
			host.hoveredFilePath = on ? id : null;
			eventCx.notify();
		}
	}).on_click(() => host.openDiff(f)).on_mouse_down("right", (_e, eventCx) => {
		eventCx.stop_propagation();
		openOverlay({
			mod: MOD__CHANGES_ID,
			kind: "popup",
			width: 208,
			props: {
				tab: "entry-menu",
				entry: f,
				target: host.operationTarget()
			}
		});
	}).child(svg(CHANGES__FILE_ASSET_PATH).size(14).flex_none().text_color(themeColor(changeStatusColor(f.status, t)))).child(pathLabel(name, parts, t)).when(f.add > 0 || f.del > 0, (e) => e.child(changeCounts(f, t))).when(f.section === "conflicts", (e) => e.child(unresolvedBadge(t))).when(f.section !== "conflicts", (e) => e.child(statusLetter(f, t))).when(isHovered && buttons.length > 0, (e) => e.child(changeItemActionToolbar(t, buttons)));
}
function sourceControlChangeGroup(host, sectionKey, label, t, cx) {
	const items = host.files.filter((f) => f.section === sectionKey);
	if (!items.length) return null;
	const collapsed = Boolean(host.collapsed[sectionKey]);
	const bulk = sectionBulkButtons(host, sectionKey, items, t, cx);
	const viewAll = () => {
		if (host.context !== JSON.stringify(location())) {
			host.note = "Workspace or host changed; action cancelled.";
			return;
		}
		host.openDiff({
			sectionAll: true,
			section: sectionKey,
			paths: items.map((item) => item.path),
			limited: host.limited
		}, host.root, host.on);
	};
	return div().child(div().pl(4).pr(12).pt(12).pb(4).child(h_flex().rounded(6).pr(4).gap(4).items_center().child(sectionToggle(host, t, {
		sectionKey,
		label,
		collapsed,
		count: items.length
	})).child(h_flex().flex_none().items_center().gap(6).children(bulk).when(sectionKey !== "conflicts", (e) => e.child(viewAllButton(host, sectionKey, label, t, viewAll)))))).when(!collapsed, (e) => e.child(v_flex().children(items.map((f) => fileRow(host, f, t, cx)))));
}
function sectionBulkButtons(host, sectionKey, items, t, cx) {
	const bulk = [];
	if (sectionKey !== "conflicts") bulk.push(actionButton(`${SOURCE_CONTROL__DISCARD_ALL_BUTTON_ID_PREFIX}${sectionKey}`, "undo.svg", t, () => host.confirmDiscardAll(sectionKey, items.map((f) => f.path), cx), {
		title: "Discard all",
		enabled: !host.busy
	}));
	if (sectionKey === "changes") bulk.push(actionButton(`${SOURCE_CONTROL__STAGE_ALL_BUTTON_ID_PREFIX}${sectionKey}`, "plus.svg", t, () => host.stagePaths(items.map((f) => f.path), cx), {
		title: "Stage all",
		enabled: !host.busy
	}));
	if (sectionKey === "staged") bulk.push(actionButton(`${SOURCE_CONTROL__UNSTAGE_ALL_BUTTON_ID_PREFIX}${sectionKey}`, "minus.svg", t, () => host.unstagePaths(items.map((f) => f.path), cx), {
		title: "Unstage all",
		enabled: !host.busy
	}));
	return bulk;
}
function sectionToggle(host, t, { sectionKey, label, collapsed, count }) {
	return div().id(`${SOURCE_CONTROL__SECTION_ID_PREFIX}${sectionKey}`).flex_1().min_w(0).flex().items_center().gap(4).cursor_pointer().on_click((_e, eventCx) => {
		host.collapsed[sectionKey] = !collapsed;
		eventCx.notify();
	}).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__CHANGES}${collapsed ? "chevron-right.svg" : "chevron-down.svg"}`)).size(14).flex_none().text_color(themeColor(t.muted))).child(div().truncate().text_size(12).font_weight(600).text_color(themeColor(t.muted)).child(label.toUpperCase())).child(div().flex_none().text_size(11).text_color(themeColor(t.muted)).child(String(count)));
}
function viewAllButton(host, sectionKey, label, t, viewAll) {
	return div().id(`${SOURCE_CONTROL__VIEW_ALL_BUTTON_ID_PREFIX}${sectionKey}`).h(24).px(6).flex().items_center().rounded(4).text_size(11).text_color(themeColor(t.muted)).cursor_pointer().role("button").accessibility_label(`View all ${label}`).track_focus(host.sectionViewFocus[sectionKey]).tab_index(0).when(host.sectionViewFocus[sectionKey].is_focused(), (el) => el.border_1().border_color(themeColor(t.accent))).hover((el) => el.bg(themeColor(t.hover))).on_click((_e, eventCx) => {
		eventCx.stop_propagation();
		viewAll();
		eventCx.notify();
	}).on_key_down((event, eventCx) => {
		if (host.sectionViewFocus[sectionKey].is_focused() && !event.modifiers?.platform && !event.modifiers?.control && !event.modifiers?.alt && !event.modifiers?.shift && (event.key === "enter" || event.key === "space")) {
			eventCx.stop_propagation();
			viewAll();
			eventCx.notify();
		}
	}).child("View all");
}
function sectionNodes(host, t, cx) {
	return [
		["conflicts", "Conflicts"],
		["changes", "Changes"],
		["staged", "Staged Changes"]
	].map(([sectionKey, label]) => sourceControlChangeGroup(host, sectionKey, label, t, cx)).filter((el) => Boolean(el));
}
function tooManyBanner(host, t, cx) {
	const accent = t.is_dark ? SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_DARK_COLOR : SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ACCENT_LIGHT_COLOR;
	return v_flex().id(SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_ID).mx(12).mb(8).gap(6).rounded(6).border_1().border_color(SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BORDER_COLOR).bg(SOURCE_CONTROL__TOO_MANY_CHANGES_NOTICE_BACKGROUND_COLOR).px(12).py(8).child(h_flex().items_start().gap(8).child(svg(CHANGES__TRIANGLE_ALERT_ASSET_PATH).size(16).flex_none().text_color(accent)).child(div().flex_1().min_w(0).text_size(12).text_color(themeColor(t.foreground)).child(`Too many changes detected. Only the first ${SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT.toLocaleString()} changes are shown.`))).child(h_flex().justify_end().gap(8).child(bannerButton(SOURCE_CONTROL__STAGE_ALL_BANNER_BUTTON_ID, t, "Stage All", (_e, eventCx) => host.apply(stageAllCommands(), eventCx), !host.busy)).child(bannerButton(SOURCE_CONTROL__RETRY_BANNER_BUTTON_ID, t, "Retry", (_e, eventCx) => host.refresh(eventCx), !host.loading && !host.busy)));
}
function emptyState(host, t) {
	if (host.error) return div().px(16).py(24).text_size(12).text_color(themeColor(t.muted)).child(host.error);
	if (host.loading) return div().px(16).py(24).text_size(12).text_color(themeColor(t.muted)).child("Loading changes…");
	if (!host.root) return div().px(16).py(24).text_size(12).text_color(themeColor(t.muted)).child("Select a workspace to view changes");
	return div().px(16).py(24).child(div().text_size(14).font_weight(500).text_color(themeColor(t.foreground)).child("No changes on this branch")).child(div().mt(4).text_size(12).text_color(themeColor(t.muted)).child("This workspace is clean and this branch has no changes ahead of base"));
}

// src/services/desktop/clip.ts
const SHELL = "sh";
const SHELL_SCRIPT_FLAG = "-c";
const COPY_LABEL = "copy";
const REVEAL_LABEL = "reveal";
const REVEAL_DIRECTORY_FLAG = "1";
const REVEAL_FILE_FLAG = "0";
const PARENT_DIRECTORY = /\/[^/]*$/;
const COPY_SCRIPT = "if command -v wl-copy >/dev/null 2>&1; then printf %s \"$1\" | wl-copy -n >/dev/null 2>&1; elif command -v xclip >/dev/null 2>&1; then printf %s \"$1\" | xclip -selection clipboard >/dev/null 2>&1; elif command -v pbcopy >/dev/null 2>&1; then printf %s \"$1\" | pbcopy >/dev/null 2>&1; elif command -v powershell.exe >/dev/null 2>&1; then printf %s \"$1\" | powershell.exe -NoProfile -Command \"$input | Set-Clipboard\" >/dev/null 2>&1; fi";
const REVEAL_SCRIPT = "if [ \"$(uname)\" = Darwin ]; then if [ \"$2\" = 1 ]; then open \"$1\"; else open -R \"$1\"; fi; elif command -v xdg-open >/dev/null 2>&1; then xdg-open \"$3\"; elif command -v explorer.exe >/dev/null 2>&1; then explorer.exe \"$3\"; fi >/dev/null 2>&1 &";
function copyText(value, cx) {
	const text = typeof value === "string" ? value : String(value ?? "");
	if (!text) return;
	try {
		if (typeof cx?.write_to_clipboard === "function") {
			cx.write_to_clipboard(text);
			return;
		}
	} catch {}
	try {
		const writer = Reflect.get(globalThis, "__clipboard_write_text");
		if (typeof writer === "function") {
			writer.call(globalThis, text);
			return;
		}
	} catch {}
	exec(SHELL, [
		SHELL_SCRIPT_FLAG,
		COPY_SCRIPT,
		COPY_LABEL,
		text
	]).catch(() => {});
}
function reveal(path, isDir = false) {
	const dir = isDir ? path : path.replace(PARENT_DIRECTORY, "") || path;
	exec(SHELL, [
		SHELL_SCRIPT_FLAG,
		REVEAL_SCRIPT,
		REVEAL_LABEL,
		path,
		isDir ? REVEAL_DIRECTORY_FLAG : REVEAL_FILE_FLAG,
		dir
	]).catch(() => {});
}

// src/declarative-ui/definitions/source-control/main-changes-view.ts
let mainView = null;
const setMainChangesView = (view) => {
	mainView = view;
};
const getMainChangesView = () => mainView;

// src/declarative-ui/definitions/source-control/entry-menu-view.ts
function overlayCloser(overlay) {
	return () => {
		if (overlay) closeOverlay(overlay);
	};
}
function entryPathCaption(t, path) {
	return div().px(8).py(4).text_size(11).text_color(themeColor(t.dim)).child(path);
}
function viewEntryDiff(target, entry) {
	const main = getMainChangesView();
	if (main?.matchesTarget(target)) main.openDiff(entry, target.root, target.on);
}
function openEntryInExplorer(target, entry, abs) {
	if (!getMainChangesView()?.matchesTarget(target)) return;
	const cwd = location().cwd;
	const file = cwd ? relPath(cwd, abs) : entry.path;
	run(HERDR__COMMAND_ID.tabNew, {
		mod: MOD__FILES_ID,
		props: { file }
	});
}
function menuSeparator(t) {
	return div().h(1).my(3).mx(4).bg(themeColor(t.border));
}
function entryMenuItem(t, close, item) {
	const enabled = item.enabled ?? true;
	return h_flex().id(`${SOURCE_CONTROL__CONTEXT_MENU_ITEM_ID_PREFIX}${item.id}`).h(28).flex_none().px(8).gap(8).items_center().rounded(6).when(enabled, (s) => s.cursor_pointer().hover((x) => x.bg(themeColor(t.hover))).on_click((_e, clickCx) => {
		item.onActivate(clickCx);
		close();
	})).when(!enabled, (s) => s.opacity(SOURCE_CONTROL__DISABLED_OPACITY)).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__CHANGES}${item.icon}.svg`)).size(14).flex_none().text_color(themeColor(t.muted))).child(div().child(item.label));
}
function entryMenuView(host, t, cx) {
	const { entry, target } = hostProps() ?? {};
	if (!entry || !target) return div();
	const abs = absolutePath(target.root, entry.path);
	const close = overlayCloser(hostProps()?.overlay);
	const item = (spec) => entryMenuItem(t, close, spec);
	const revealLabel = platformRevealLabel();
	const resolutions = entry.section === "conflicts" ? conflictResolutions(entry.xy) : [];
	return v_flex().id(SOURCE_CONTROL__ENTRY_MENU_ID).w_full().min_h(0).p(5).bg(themeColor(t.popover)).text_size(SOURCE_CONTROL__ENTRY_MENU_TEXT_SIZE_PX).text_color(themeColor(t.foreground)).child(entryPathCaption(t, entry.path)).child(item({
		id: 0,
		label: "View",
		icon: "eye",
		onActivate: () => viewEntryDiff(target, entry)
	})).when(resolutions.length > 0, (el) => el.child(menuSeparator(t)).children(resolutionItems(host, item, entry, target, resolutions))).child(menuSeparator(t)).child(item({
		id: 1,
		label: "Copy Path",
		icon: "copy",
		onActivate: (clickCx) => void copyText(abs, clickCx)
	})).child(item({
		id: 2,
		label: "Copy Relative Path",
		icon: "copy",
		onActivate: (clickCx) => void copyText(entry.path, clickCx)
	})).child(menuSeparator(t)).child(item({
		id: 3,
		label: revealLabel,
		icon: "external-link",
		onActivate: () => void reveal(abs, false),
		enabled: entry.status !== "D"
	})).child(menuSeparator(t)).child(item({
		id: 4,
		label: "Open in File Explorer",
		icon: "folder-open",
		onActivate: () => openEntryInExplorer(target, entry, abs)
	}));
}
function resolutionItems(host, item, entry, target, resolutions) {
	return resolutions.map((r) => {
		const [icon, title] = RESOLUTION[r];
		return item({
			id: `resolution-${r}`,
			label: title,
			icon: icon.replace(/\.svg$/, ""),
			onActivate: (clickCx) => {
				const main = getMainChangesView();
				if (main?.matchesTarget(target)) main.resolveConflict(entry, r, clickCx, target);
			},
			enabled: !isKeepDeletion(r)
		});
	});
}

// src/declarative-ui/definitions/source-control/create-pr-dialog.ts
function createPrDialog(view, t, target, snapshot, fields) {
	const { title, body, draft } = fields;
	return dialogShell(t, 420, "Create Pull Request").child(div().text_size(11).text_color(themeColor(t.muted)).child(`${snapshot.name} · ${snapshot.head} → ${snapshot.base}\nHost: ${target.on ?? "local"} · already-pushed branch`)).child(Input.new(title).h(30).px(8).border_1().border_color(themeColor(t.input)).text_color(themeColor(t.foreground))).child(Input.new(body).h(56).px(8).border_1().border_color(themeColor(t.input)).text_color(themeColor(t.foreground))).child(draftToggle(t, draft)).child(createPrButtons(view, t, target, snapshot, fields));
}
function draftToggle(t, draft) {
	return h_flex().id(SOURCE_CONTROL__CREATE_PR_DRAFT_TOGGLE_ID).role("check_box").accessibility_label("Create as draft PR").gap(6).cursor_pointer().on_click((_e, eventCx) => {
		draft.value = !draft.value;
		eventCx.notify();
	}).child(div().size(14).border_1().border_color(themeColor(t.border)).bg(themeColor(draft.value ? t.accent : t.popover))).child(div().text_size(11).text_color(themeColor(t.muted)).child("Create as draft PR"));
}
function createPrButtons(view, t, target, snapshot, fields) {
	const { title, body, draft } = fields;
	return h_flex().justify_end().gap(8).child(DialogButton(SOURCE_CONTROL__CREATE_PR_CANCEL_BUTTON_ID, "Cancel", {
		t: { foreground: themeColor(t.foreground) },
		h: null,
		px: 12,
		py: 5,
		rounded: null,
		color: themeColor(t.muted),
		onActivate: () => windowHandle().close_dialog()
	})).child(DialogButton(SOURCE_CONTROL__CREATE_PR_CONFIRM_BUTTON_ID, "Create PR", {
		t: { foreground: themeColor(t.foreground) },
		h: null,
		px: 12,
		py: 5,
		rounded: 4,
		bg: themeColor(t.done),
		color: themeColor(t.canvas),
		onActivate: (_e, eventCx) => {
			const text = title.value().trim();
			if (!text) return;
			windowHandle().close_dialog();
			view.submitCreatePr(target, snapshot, {
				title: text,
				body: body.value(),
				draft: draft.value
			}, eventCx);
		}
	}));
}

// src/declarative-ui/definitions/source-control/native-source-control.ts
const discardCancelButton = (t) => DialogButton(SOURCE_CONTROL__DISCARD_CANCEL_BUTTON_ID, "Cancel", {
	t: { foreground: themeColor(t.foreground) },
	h: 24,
	size: 11,
	color: themeColor(t.muted),
	border: themeColor(t.border),
	hoverBg: themeColor(t.hover),
	onActivate: () => {
		windowHandle().close_dialog();
	}
});
const DISCARD_COPY = {
	delete: {
		title: (name) => `Delete "${name}"?`,
		text: "This will permanently delete this file. This cannot be undone.",
		label: "Delete"
	},
	restore: {
		title: (name) => `Restore "${name}"?`,
		text: "This will restore the last staged version and discard the deletion. This cannot be undone.",
		label: "Restore"
	},
	discard: {
		title: (name) => `Discard changes to "${name}"?`,
		text: "This will revert the unstaged changes to this file. This cannot be undone.",
		label: "Discard"
	}
};
const discardKind = (f) => {
	if (f.fresh) return "delete";
	return f.status === "D" ? "restore" : "discard";
};
function rootKeyDown(view) {
	return (e, eventCx) => {
		if (e.key === "escape") {
			if (view.isCommitMenuOpen) {
				view.isCommitMenuOpen = false;
				eventCx.notify();
				return;
			}
			if (view.isCommitMessageFocused) {
				view.isCommitMessageFocused = false;
				view.handle.focus();
				eventCx.stop_propagation();
				eventCx.notify();
				return;
			}
		}
		if (e.key === "enter" && !e.modifiers.alt && !e.modifiers.shift && (e.modifiers.platform || e.modifiers.control)) {
			eventCx.stop_propagation();
			view.runPrimary(eventCx);
		}
	};
}
var Changes = class extends View {
	init(_props, cx) {
		this.closed = false;
		this.folderWatch = null;
		this.watchGeneration = 0;
		if (hostProps()?.tab !== "entry-menu") setMainChangesView(this);
		this.files = [];
		this.message = "";
		this.handle = cx.focus_handle();
		this.sectionViewFocus = {
			changes: cx.focus_handle(),
			staged: cx.focus_handle()
		};
		this.hoveredFilePath = null;
		this.collapsed = {};
		endOperation(this);
		this.isCommitMessageFocused = false;
		this.isCommitMenuOpen = false;
		this.input = TextareaState.new({
			placeholder: "Message",
			rows: 2
		});
		this.input.set_auto_grow(2, 12);
		this.input.on("change", (_e, eventCx) => {
			const hadMessage = Boolean(this.message.trim());
			this.message = this.input.value();
			if (hadMessage !== Boolean(this.message.trim())) eventCx.notify();
		});
		this.input.on("focus", (_e, eventCx) => {
			this.isCommitMessageFocused = true;
			eventCx.notify();
		});
		this.input.on("blur", (_e, eventCx) => {
			this.isCommitMessageFocused = false;
			eventCx.notify();
		});
		this.refresh(cx);
		this.refreshTimer = cx.timer.every(SOURCE_CONTROL__REFRESH_INTERVAL_MS, (timerCx) => {
			if (!this.closed) this.refresh(timerCx);
		});
		cx.spawn(async (taskCx) => {
			while (!this.closed) {
				const c = await nextCommand();
				if (this.closed) return;
				if (c === "refresh") this.refresh(taskCx);
				taskCx.notify();
			}
		});
	}
	close() {
		this.closed = true;
		this.refreshTimer?.cancel();
		this.refreshTimer = null;
		this.stopWatching();
	}
	watch(root, cx) {
		if (this.on || this.watched === root) return;
		this.stopWatching();
		this.watched = root;
		const generation = ++this.watchGeneration;
		cx.spawn(async (taskCx) => {
			try {
				while (!this.closed && this.watchGeneration === generation && this.watched === root) {
					const watch = watchFolder(root);
					this.folderWatch = watch;
					await watch;
					if (!this.closed && this.watchGeneration === generation && this.watched === root) this.refresh(taskCx);
				}
			} catch {
				if (this.watchGeneration === generation) this.watched = null;
			} finally {
				if (this.watchGeneration === generation) this.folderWatch = null;
			}
		});
	}
	stopWatching() {
		this.watchGeneration++;
		this.watched = null;
		this.folderWatch?.cancel();
		this.folderWatch = null;
	}
	refresh(cx) {
		if (this.closed || this.busy) return;
		const { cwd, on } = location(), context = key();
		if (context !== this.context) this.resetForContext(context);
		if (!cwd || this.loading) return;
		this.loading = true;
		cx.spawn(async (taskCx) => {
			try {
				await this.readChanges(cwd, on, context, taskCx);
			} catch (e) {
				if (!this.closed && this.context === context && key() === context) this.error = String(e);
			} finally {
				this.loading = false;
				if (!this.closed && (this.context !== context || key() !== context)) this.refresh(taskCx);
				taskCx.notify();
			}
		});
	}
	resetForContext(context) {
		this.stopWatching();
		this.context = context;
		this.root = null;
		this.files = [];
		this.hiddenSections = void 0;
		this.message = "";
		this.input.set_value("");
		this.error = null;
		this.note = null;
		this.watched = null;
		this.limited = false;
	}
	async readChanges(cwd, on, context, taskCx) {
		const isCurrent = () => !this.closed && this.context === context && key() === context;
		const result = await loadRepositoryStatus(cwd, on, SOURCE_CONTROL__MAX_STATUS_ENTRIES_COUNT, runGit, isCurrent);
		if (result.stale || !isCurrent()) return;
		this.hiddenSections = result.hiddenSections;
		this.limited = result.limited;
		if (!result.root) {
			this.stopWatching();
			this.root = null;
			this.files = [];
			this.error = "Source Control is only available for Git repositories";
			return;
		}
		this.root = result.root;
		this.on = on;
		this.files = result.files;
		this.error = null;
		this.watch(result.root, taskCx);
	}
	primaryAction() {
		return commitActionFor({
			files: this.files,
			hiddenSections: this.hiddenSections,
			message: this.message,
			busy: this.busy,
			busyReason: this.busyReason
		});
	}
	finishOperation(cx) {
		endOperation(this);
		this.refresh(cx);
		cx.notify();
	}
	runPrimary(cx) {
		const action = this.primaryAction();
		if (action.disabled || !this.root || this.busy || this.loading) return;
		if (action.kind === "stage") this.apply(stageAllCommands(), cx);
		else this.apply([commitArgs(this.message.trim())], cx, () => {
			this.message = "";
			this.input.set_value("");
		});
	}
	runCommitAndPush(cx) {
		const action = this.primaryAction();
		if (action.disabled || action.kind !== "commit" || !this.root || this.busy || this.loading || key() !== this.context) return;
		const root = this.root, on = this.on, context = this.context, message = this.message.trim();
		beginOperation(this, "Commit in progress…");
		cx.spawn(async (taskCx) => {
			try {
				const git = gitIn({
					root,
					on
				});
				if (await commitAndPush((step) => step === "commit" ? git(commitArgs(message)) : pushConfigured(git, () => key() === context), () => key() === context, () => {
					if (this.message.trim() === message) {
						this.message = "";
						this.input.set_value("");
					}
					this.busyReason = "Push in progress…";
					taskCx.notify();
				}) && key() === context) this.note = "Push completed.";
			} catch (e) {
				if (key() === context) this.note = String(e).trim();
			} finally {
				this.finishOperation(taskCx);
			}
		});
		cx.notify();
	}
	runPush(cx) {
		if (!this.root || this.busy || this.loading || key() !== this.context) return;
		const root = this.root, on = this.on, context = this.context;
		beginOperation(this, "Push in progress…");
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				const r = await pushConfigured(gitIn({
					root,
					on
				}), () => key() === context);
				if (r.code !== 0) throw new Error((r.stderr || r.stdout).trim() || "Push failed");
				if (key() === context) this.note = "Push completed.";
			} catch (e) {
				if (key() === context) this.note = String(e.message || e).trim();
			} finally {
				this.finishOperation(taskCx);
			}
		});
	}
	runSync(cx) {
		if (!this.root || this.busy || this.loading) return;
		this.apply(REMOTE_COMMANDS.sync, cx);
	}
	runFetch(cx) {
		if (!this.root || this.busy || this.loading) return;
		this.apply(REMOTE_COMMANDS.fetch, cx);
	}
	runPull(cx) {
		if (!this.root || this.busy || this.loading) return;
		this.apply(REMOTE_COMMANDS.pull, cx);
	}
	runForcePush(cx) {
		if (!this.root || this.busy || this.loading || key() !== this.context) return;
		const captured = this.operationTarget(), git = gitIn(captured);
		beginOperation(this, "Checking Force Push target…");
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				const target = await forcePushTarget(git);
				if (!this.matchesTarget(captured)) return;
				windowHandle().open_dialog(this.forcePushDialog(captured, target));
			} catch (e) {
				if (this.matchesTarget(captured)) this.note = String(e.message || e);
			} finally {
				endOperation(this);
				taskCx.notify();
			}
		});
	}
	forcePushDialog(captured, target) {
		const t = theme();
		const destination = displayPushDestination(target.destination);
		return () => dialogShell(t, 420, "Force Push?").child(div().text_size(12).text_color(themeColor(t.muted)).child(`This can overwrite remote history.\nRepository: ${captured.root}\nHost: ${captured.on ?? "local"}\nBranch: ${target.branch}\nRemote: ${target.remote} (${destination})\nTarget: ${target.ref}\nLease from local tracking: ${target.expected}\nPush commit: ${target.oid}`)).child(h_flex().justify_end().gap(8).child(DialogButton(SOURCE_CONTROL__FORCE_PUSH_CANCEL_BUTTON_ID, "Cancel", {
			t: { foreground: themeColor(t.foreground) },
			h: 24,
			border: themeColor(t.border),
			color: themeColor(t.muted),
			onActivate: () => windowHandle().close_dialog()
		})).child(DialogButton(SOURCE_CONTROL__FORCE_PUSH_CONFIRM_BUTTON_ID, "Force Push", {
			t: { foreground: themeColor(t.foreground) },
			h: 24,
			bg: themeColor(t.blocked),
			color: themeColor(t.canvas),
			onActivate: (_e, eventCx) => {
				windowHandle().close_dialog();
				this.confirmForcePush(captured, target, eventCx);
			}
		})));
	}
	confirmForcePush(captured, target, cx) {
		if (!this.matchesTarget(captured) || this.busy || this.loading) {
			this.note = "Workspace or host changed, or an operation is in progress. Force Push cancelled.";
			cx.notify();
			return;
		}
		const git = gitIn(captured);
		beginOperation(this, "Force Push in progress…");
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				const r = await forcePushConfirmed(git, target, () => this.matchesTarget(captured));
				if (r.code !== 0) throw new Error((r.stderr || r.stdout).trim() || "Force Push failed");
				if (this.matchesTarget(captured)) this.note = "Push completed.";
			} catch (e) {
				if (this.matchesTarget(captured)) this.note = String(e.message || e);
			} finally {
				this.finishOperation(taskCx);
			}
		});
	}
	runPublish(cx) {
		if (!this.root || this.busy || this.loading) return;
		this.apply(REMOTE_COMMANDS.publish, cx);
	}
	runRebase(cx) {
		const root = this.root, on = this.on, context = this.context;
		if (!root || this.busy || this.loading) return;
		beginOperation(this);
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				await rebaseOntoRemoteBase(gitIn({
					root,
					on
				}));
			} catch (e) {
				if (key() === context) this.note = String(e).trim();
			} finally {
				this.finishOperation(taskCx);
			}
		});
	}
	openCreatePrDialog(cx) {
		const target = this.operationTarget();
		if (!this.matchesTarget(target) || this.busy || this.loading) return;
		const git = gitIn(target), gh = ghIn(target);
		beginOperation(this, "Checking GitHub branch…");
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				const snapshot = await prepareCreatePr(git, gh);
				if (!this.matchesTarget(target)) return;
				this.showCreatePrDialog(target, snapshot);
			} catch (e) {
				if (this.matchesTarget(target)) this.note = `Cannot prepare PR: ${e.message || e}`;
			} finally {
				endOperation(this);
				taskCx.notify();
			}
		});
	}
	showCreatePrDialog(target, snapshot) {
		const title = InputState.new({ placeholder: "Title" });
		title.set_value(this.message.trim() || snapshot.branch);
		const body = InputState.new({ placeholder: "Description (optional)" });
		const draft = { value: false };
		const t = theme();
		windowHandle().open_dialog(() => createPrDialog(this, t, target, snapshot, {
			title,
			body,
			draft
		}));
	}
	submitCreatePr(target, snapshot, { title, body, draft }, cx) {
		if (!this.matchesTarget(target) || this.busy || this.loading) return;
		beginOperation(this, "Creating pull request…");
		cx.notify();
		const git = gitIn(target), gh = ghIn(target);
		cx.spawn(async (taskCx) => {
			try {
				const pr = await createPr({
					snapshot,
					git,
					gh,
					current: () => this.matchesTarget(target),
					title,
					body,
					draft
				});
				if (this.matchesTarget(target)) this.note = `Created PR #${pr.number}: ${pr.url}`;
			} catch (e) {
				if (this.matchesTarget(target)) this.note = String(e.message || e);
			} finally {
				this.finishOperation(taskCx);
			}
		});
	}
	operationTarget() {
		return {
			root: this.root,
			on: this.on,
			context: this.context
		};
	}
	matchesTarget(expected) {
		return sameOperationTarget(expected, {
			...this.operationTarget(),
			activeContext: key()
		});
	}
	prepareDiscard(target, paths, cx, open) {
		if (!this.matchesTarget(target) || this.busy || this.loading) return;
		beginOperation(this);
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				const snapshot = await discardSnapshot(target, paths);
				if (this.matchesTarget(target)) open(snapshot);
			} catch (e) {
				if (this.matchesTarget(target)) this.note = `Cannot prepare discard: ${e.message || e}`;
			} finally {
				this.busy = false;
				taskCx.notify();
			}
		});
	}
	verifyDiscard(target, paths, snapshot, cx, perform) {
		if (!this.matchesTarget(target) || this.busy || this.loading) {
			this.note = "Workspace or host changed, or an operation is in progress. Action cancelled.";
			cx.notify();
			return;
		}
		beginOperation(this);
		cx.notify();
		cx.spawn(async (taskCx) => {
			let verified = false;
			try {
				await assertDiscardUnchanged(target, paths, snapshot);
				verified = this.matchesTarget(target);
			} catch (e) {
				if (this.matchesTarget(target)) this.note = `Discard cancelled: ${e.message || e}`;
			} finally {
				this.busy = false;
				taskCx.notify();
			}
			if (verified && this.matchesTarget(target)) perform(taskCx);
		});
	}
	apply(commands, cx, done, expected = this.operationTarget()) {
		if (!this.matchesTarget(expected) || this.busy || this.loading) {
			this.note = "Workspace or host changed, or an operation is in progress. Action cancelled.";
			cx.notify();
			return;
		}
		const root = this.root, on = this.on, context = this.context;
		this.busy = true;
		this.busyReason = commands[0]?.[0] === "commit" ? "Commit in progress…" : null;
		this.note = null;
		cx.spawn(async (taskCx) => {
			try {
				await runGitSequence(gitIn({
					root,
					on
				}), commands, () => key() === context);
				if (key() === context && done) done();
			} catch (e) {
				if (key() === context) this.note = String(e).trim();
			} finally {
				this.finishOperation(taskCx);
			}
		});
		cx.notify();
	}
	stagePaths(paths, cx) {
		this.apply(stageCommands(paths), cx);
	}
	unstagePaths(paths, cx) {
		this.apply(unstageCommands(paths), cx);
	}
	openDiff(f, root = this.root, on = location().on) {
		if (f.section === "conflicts") return this.openEntry(f, root);
		if (!root) return;
		const target = {
			root,
			on,
			all: Boolean(f.all),
			sectionAll: Boolean(f.sectionAll),
			paths: f.paths,
			limited: Boolean(f.limited),
			path: f.path,
			section: f.section,
			status: f.status
		};
		setShared(`${MOD__DIFF_ID}.target`, target);
		const tab = focused()?.tab, inTab = panes().filter((p) => p.tab === tab);
		if (inTab.some((p) => p.mod === MOD__DIFF_ID)) {
			run(`${MOD__DIFF_ID}.show`);
			return;
		}
		const host = inTab.find((p) => p.focused && !p.mod) ?? inTab.find((p) => !p.mod);
		if (host) run(PANE__COMMAND_ID.split, {
			direction: "right",
			pane: host.pane,
			mod: MOD__DIFF_ID,
			props: target
		});
		else run(HERDR__COMMAND_ID.tabNew, {
			mod: MOD__DIFF_ID,
			props: target
		});
	}
	openEntry(f, root = this.root) {
		const cwd = location().cwd;
		if (!root || !cwd) return;
		const file = relPath(cwd, `${root.replace(/\/+$/, "")}/${f.path}`);
		run(HERDR__COMMAND_ID.tabNew, {
			mod: MOD__FILES_ID,
			props: { file }
		});
	}
	resolveConflict(f, resolution, cx, target = this.operationTarget()) {
		if (!this.matchesTarget(target) || this.busy || isKeepDeletion(resolution)) return;
		const { root, on, context } = target;
		beginOperation(this);
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				await resolveConflictFile(gitIn({
					root,
					on
				}), f.path, resolution, () => this.matchesTarget(target));
				getMainChangesView()?.refresh(taskCx);
				run(`${MOD__CHANGES_ID}.refresh`);
			} catch (e) {
				if (key() === context) this.note = String(e).trim();
			} finally {
				this.busy = false;
				this.refresh(taskCx);
				taskCx.notify();
			}
		});
	}
	confirmDiscard(f, name, cx) {
		const t = theme(), target = this.operationTarget(), deleting = f.fresh;
		const copy = DISCARD_COPY[discardKind(f)];
		const command = discardFileCommands(f.path, deleting);
		this.prepareDiscard(target, [f.path], cx, (snapshot) => windowHandle().open_dialog(() => dialogShell(t, 360, copy.title(name)).child(div().text_size(12).text_color(themeColor(t.muted)).child(`${copy.text}\nRepository: ${target.root}\nHost: ${target.on ?? "local"}\nPath: ${f.path}`)).child(h_flex().justify_end().gap(8).child(discardCancelButton(t)).child(DialogButton(SOURCE_CONTROL__DISCARD_CONFIRM_BUTTON_ID, copy.label, {
			t: { foreground: themeColor(t.foreground) },
			h: 24,
			size: 11,
			bg: themeColor(deleting ? t.blocked : t.done),
			color: themeColor(t.canvas),
			onActivate: (_e, eventCx) => {
				windowHandle().close_dialog();
				this.verifyDiscard(target, [f.path], snapshot, eventCx, (callbackCx) => this.apply(command, callbackCx, null, target));
			}
		})))));
	}
	confirmDiscardAll(sectionKey, paths, cx) {
		if (!paths.length || this.busy) return;
		const t = theme(), target = this.operationTarget(), area = sectionKey === "staged" ? "staged" : "changes";
		const count = `${paths.length} ${paths.length === 1 ? "file" : "files"}`;
		this.prepareDiscard(target, paths, cx, (snapshot) => windowHandle().open_dialog(() => dialogShell(t, 360, "Discard all changes?").child(div().max_h(200).overflow_y_scrollbar().text_size(12).text_color(themeColor(t.muted)).child((area === "staged" ? `This will unstage and discard the changes to ${count}. This cannot be undone.` : `This will revert the unstaged changes to ${count}. This cannot be undone.`) + `\nRepository: ${target.root}\nHost: ${target.on ?? "local"}\n${paths.join("\n")}`)).child(h_flex().justify_end().gap(8).child(discardCancelButton(t)).child(DialogButton(SOURCE_CONTROL__DISCARD_ALL_CONFIRM_BUTTON_ID, "Discard all", {
			t: { foreground: themeColor(t.foreground) },
			h: 24,
			size: 11,
			bg: themeColor(t.blocked),
			color: themeColor(t.canvas),
			onActivate: (_e, eventCx) => {
				windowHandle().close_dialog();
				this.verifyDiscard(target, paths, snapshot, eventCx, (callbackCx) => this.discardPaths(paths, area, callbackCx, target));
			}
		})))));
	}
	discardPaths(paths, area, cx, expected = this.operationTarget()) {
		const root = this.root, on = this.on, context = this.context;
		if (!this.matchesTarget(expected) || this.busy || this.loading) {
			this.note = "Workspace or host changed, or an operation is in progress. Action cancelled.";
			cx.notify();
			return;
		}
		const git = gitIn({
			root,
			on
		});
		beginOperation(this);
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				await discardPathsInTree(git, paths, area, () => key() === context);
			} catch (e) {
				if (key() === context) this.note = String(e).trim();
			} finally {
				this.busy = false;
				this.refresh(taskCx);
				taskCx.notify();
			}
		});
	}
	render(cx) {
		return rightSidebarFrame(this.renderBody(cx));
	}
	renderBody(cx) {
		if (key() !== this.context) cx.timer.after(0, (timerCx) => this.refresh(timerCx));
		this.openTarget = shared(`${MOD__DIFF_ID}.target`);
		const t = theme(), action = this.primaryAction();
		if (hostProps()?.tab === "entry-menu") return entryMenuView(this, t, cx);
		return v_flex().id(SOURCE_CONTROL__CHANGES_SECTION_ID).size_full().min_h(0).overflow_hidden().text_color(themeColor(t.foreground)).text_size(13).track_focus(this.handle).on_key_down(rootKeyDown(this)).child(commitForm(this, t, action, cx)).when(this.limited, (e) => e.child(tooManyBanner(this, t, cx))).child(v_flex().id(SOURCE_CONTROL__CHANGE_LIST_VIEWPORT_ID).flex_1().min_h(0).overflow_y_scrollbar().children(sectionNodes(this, t, cx)).when(!this.files.length, (e) => e.child(emptyState(this, t)))).when(Boolean(this.note), (e) => e.child(div().px(12).pb(8).text_size(11).text_color(themeColor(this.note === "Push completed." ? t.ansi2 : t.ansi1)).child(this.note)));
	}
};

export { Changes as default };
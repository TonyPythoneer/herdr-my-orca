import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { MOD__ORCA_CONTEXT_MENU_ID } from "./mod-ids.js";
import { LAYOUT__CENTER_STACK_ID, LAYOUT__TERMINALS_PAGE_ID } from "./layout-ids.js";
import { SIDEBAR_PROJECTS__MAX_RETAINED_OPERATIONS_COUNT, SIDEBAR_PROJECTS__NEW_CHECK_INTERVAL_MS, SIDEBAR_PROJECTS__SAVED_CHECK_INTERVAL_MS, SIDEBAR_PROJECTS__STALE_CHECK_TTL_MS, SIDEBAR_PROJECTS__WORKSPACE_REFRESH_INTERVAL_MS } from "./sidebar-projects-policy.js";
import { avatarFile, avatarUrlFor, ensureAvatar, parseRemote, tint } from "./project.js";
import { PULL_REQUEST__LOOKUP_PAGE_SIZE_COUNT, PULL_REQUEST__MAX_INFLIGHT_LOOKUPS_COUNT } from "./git-review-policy.js";
import { repoMark } from "./project-mark.js";
import { getProjectGroupHeaderPaddingLeft } from "./indentation.js";
import { tip, tipMark } from "./tip.js";
import { enter, focusRoot, onStop, stop, stopsInit, within } from "./focus.js";
import { activeReviewKeys, agentsByRow, base, foldKey, forgetProject, groupSpaceIds, parseWorktreeList, place, planRenderRows, projectWorktreePlan, pruneGitCache, readPair as readPair$1, where } from "./worktree-plan.js";
import { workspaceCard } from "./workspace-card.js";
import { agentListOwner, agentSettingsOpen, leftSidebarAgentList } from "./agent-list-host.js";
import { stored, workspaceOptions } from "./storage.js";
import { isReviewFresh, loadReviewCache, saveReviewCache } from "./review-store.js";
import { themeColor } from "./theme-color.js";
import { SIDEBAR_PROJECTS__MACHINE_ADD_ID_PREFIX, SIDEBAR_PROJECTS__MACHINE_CONNECT_ID_PREFIX, SIDEBAR_PROJECTS__MACHINE_FOLD_ID_PREFIX, SIDEBAR_PROJECTS__MACHINE_ID_PREFIX, SIDEBAR_PROJECTS__MACHINE_STATE_ID_PREFIX, SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX, SIDEBAR_PROJECTS__PULL_REQUEST_ID_PREFIX, SIDEBAR_PROJECTS__SAVED_PROJECT_ID_PREFIX, SIDEBAR_PROJECTS__SAVED_PROJECT_REMOVE_ID_PREFIX, SIDEBAR_PROJECTS__SPACE_HEAD_ID_PREFIX, SIDEBAR_PROJECTS__WORKSPACE_CONTENT_ID, SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX, SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX, SIDEBAR_PROJECTS__WORKSPACE_LIST_ID } from "./sidebar-projects-ids.js";
import { SIDEBAR_ANIMATION__CONTENT_TRANSLATE_X_PX } from "./sidebar-animation.js";
import { View, div, svg } from "gpui-kit";
import { Scrollbar, h_flex, v_flex } from "gpui-base";
import { agents, exec, hc, layout, machines, nextCommand, notify, openOverlay, panes, run, setShared, shared, spaces, theme, watchFolder, window } from "herdr";

                                                         
function readSidebarTheme() {
	const colors = theme();
	return {
		accent: themeColor(colors.accent),
		ansi: themeColor(colors.ansi),
		ansi2: themeColor(colors.ansi2),
		blocked: themeColor(colors.blocked),
		border: themeColor(colors.border),
		chrome: themeColor(colors.chrome),
		dim: themeColor(colors.dim),
		done: themeColor(colors.done),
		foreground: themeColor(colors.foreground),
		hover: themeColor(colors.hover),
		muted: themeColor(colors.muted),
		raised: themeColor(colors.raised),
		ring: themeColor(colors.ring),
		surface: themeColor(colors.surface)
	};
}
function sidebarFrame(inner) {
	const find = (n, id) => {
		if (n?.id === id) return n;
		for (const c of n?.children ?? []) {
			const r = find(c, id);
			if (r) return r;
		}
		return null;
	};
	const open = shared("left-sidebar.openPx");
	const px = find(layout(), "left-sidebar")?.size?.px;
	if (!(open > 0) || !(px > 0) || px >= open - .5) return inner;
	const k = px / open;
	const bg = theme().surface;
	const cover = Math.max(0, Math.min(1, 1 - (k - .15) / .85));
	const alpha = Math.round(cover * 255).toString(16).padStart(2, "0");
	return div().size_full().overflow_hidden().relative().child(div().w(open).h_full().relative().left(-(1 - k) * 28).child(inner)).child(div().absolute().top(0).left(0).right(0).bottom(0).bg(themeColor(/^#[0-9a-f]{6}$/i.test(bg) ? `${bg}${alpha}` : bg)));
}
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
function gitFacts(w, g) {
	return {
		top: g?.top ?? w.folder ?? null,
		branch: g?.branch ?? w.branch ?? null,
		machine: w.machine ?? null,
		linked: g ? Boolean(g.linked) : null
	};
}
function isBusy(pane) {
	return pane.status === "working" || !(pane.program?.shell || pane.program?.agent);
}
function newSpaceIn(w, g) {
	run(HERDR__COMMAND_ID.spaceNew, {
		folder: g?.top ?? w.folder,
		machine: w.machine ?? ""
	});
	run(HERDR__COMMAND_ID.layoutSelect, {
		stack: LAYOUT__CENTER_STACK_ID,
		child: LAYOUT__TERMINALS_PAGE_ID
	});
}
const PR_ICONS =                 new Map([
	["merged", "git-merge"],
	["closed", "git-pull-request-closed"],
	["draft", "git-pull-request-draft"]
]);
const PR_TONES =                 new Map([
	["merged", "#c084fcb3"],
	["open", "#10b981cc"],
	["draft", "#acacac80"],
	["closed", "#acacac99"]
]);
function readPair(value) {
	return readPair$1(value);
}
var Spaces = class extends View {
	fs;
	retainedRows;
	retainedPending;
	retainedSynced;
	ownerCx;
	agentList;
	menuKey;
	foldedRepos;
	git;
	prCache;
	lastSharedPrCache;
	prAsking;
	checked;
	unsure;
	pending;
	busy;
	ready;
	at;
	watching;
	loaded;
	refreshing;
	refreshingAll;
	missingFolders;
	savedChecked;
	pressed;
	over;
	listHover;
	machines;
	reconnecting;
	folded;
	expandedAgents;
	unread;
	laneHot;
	hot;
	hoveredRepo;
	retainedKeyboardMode;
	retainedFocus;
	rowIndex;
	statusSeen;
	closed;
	plan;
	overMachine;
	activeReviewSignature;
	renderPlan;
	renderPlanSignature;
	init(_props, cx) {
		this.initRetainedRows(cx);
		this.listenForCommands(cx);
		this.restoreWorkspaceState();
		this.startWorkspaceRefresh(cx);
	}
	initRetainedRows(cx) {
		stopsInit(this, cx, "entry");
		this.retainedRows =                 new Map();
		this.retainedPending =                 new Map();
		this.ownerCx = cx;
		this.agentList = agentListOwner();
	}
	listenForCommands(cx) {
		cx.spawn(async (taskCx) => {
			for (;;) {
				const cmd = await nextCommand();
				if (cmd === "focus") {
					this.menuKey = null;
					const first = this.ordered().find((r) => r.head);
					if (first) enter(this, taskCx, `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${first.w.id}`);
				} else if (cmd === "collapse-all" || cmd === "expand-all") {
					if (cmd === "collapse-all") for (const k of this.projectKeys(taskCx)) this.foldedRepos.add(k);
					else this.foldedRepos.clear();
					localStorage.setItem("repos.folded", JSON.stringify([...this.foldedRepos]));
					this.notify(taskCx);
				} else if (cmd === "options-changed") this.notify(taskCx);
				else if (cmd === "refresh") this.refreshAll(taskCx);
				else if (cmd === "forget-project") this.forgetProject(taskCx);
			}
		});
	}
	restoreWorkspaceState() {
		this.git = { ...stored("git.cache.v2", {}) };
		this.prCache = loadReviewCache();
		this.lastSharedPrCache = null;
		this.prAsking =                 new Set();
		this.checked = {};
		this.unsure =                 new Set();
		this.pending =                 new Set();
		this.busy = {};
		this.ready = {};
		this.at = {};
		this.watching =                 new Map();
		this.loaded = Object.keys(this.git).length > 0;
		this.missingFolders =                 new Set();
		this.savedChecked =                 new Set();
		this.pressed = null;
		this.menuKey = null;
		this.over = null;
		this.listHover = false;
		this.machines = [];
		this.reconnecting = Object.fromEntries(Object.entries(stored("machines.reconnecting", {})).map(([key, value]) => [key, value && typeof value === "object" ? { ...value } : value]));
		for (const state of Object.values(this.reconnecting)) if (state && typeof state === "object") state.busy = false;
		this.folded = new Set(stored("machines.folded", []));
		this.foldedRepos = new Set(stored("repos.folded", []));
		this.expandedAgents = new Set(stored("agents.expanded", []));
		this.unread = new Set(stored("spaces.unread.v1", []));
		this.laneHot = null;
	}
	startWorkspaceRefresh(cx) {
		this.refreshMachines(cx);
		cx.timer.every(SIDEBAR_PROJECTS__WORKSPACE_REFRESH_INTERVAL_MS, (timerCx) => this.refreshMachines(timerCx));
		cx.timer.every(SIDEBAR_PROJECTS__SAVED_CHECK_INTERVAL_MS, (timerCx) => {
			this.checkSaved(timerCx);
		});
		cx.timer.every(250, (timerCx) => this.checkNew(timerCx));
	}
	notify(_cx) {
		this.refreshRetained();
		this.syncRetained(this.ownerCx);
		this.ownerCx.notify();
	}
	syncRetained(cx) {
		if (this.retainedSynced === this.retainedPending) return false;
		let operations = 0;
		let changed = false;
		for (const [key, held] of this.retainedRows) if (!this.retainedPending.has(key)) {
			if (++operations > 16) return changed;
			held.entity.release();
			this.retainedRows.delete(key);
			changed = true;
		}
		for (const [key, data] of this.retainedPending) {
			const held = this.retainedRows.get(key);
			if (!held) {
				if (++operations > 16) return changed;
				this.retainedRows.set(key, {
					signature: data.signature,
					entity: newWorkspaceRow(cx, {
						owner: this,
						key
					})
				});
				changed = true;
			} else if (held.signature !== data.signature) {
				if (++operations > 16) return changed;
				held.entity.set_props({
					owner: this,
					key
				});
				held.signature = data.signature;
				changed = true;
			}
		}
		this.retainedSynced = this.retainedPending;
		return changed;
	}
	rowElements({ r, t, ps, mine, groupBy }) {
		return groupBy === "repo" ? this.row(r, t, ps, mine) : [this.card(r, t, ps, mine)];
	}
	refreshRetained() {
		const focused = onStop(this);
		const keyboardMode = this.retainedKeyboardMode = Boolean(shared("t3-focus"));
		for (const data of this.retainedPending.values()) data.signature = this.rowSignature(data, focused, keyboardMode);
		this.retainedSynced = null;
	}
	rowSignature({ r, t, mine, groupBy, sortBy }, focused = onStop(this), keyboardMode = Boolean(shared("t3-focus"))) {
		const key = r.w.id;
		const fold = foldKey(r);
		const git = { ...r.g };
		delete git.worktrees;
		return JSON.stringify([
			r.w,
			Boolean(r.g),
			git,
			r.also?.map((row) => row.w),
			r.head,
			r.count,
			r.unopened,
			r.pos,
			t,
			mine,
			groupBy,
			sortBy,
			this.reviewOf(r.g),
			avatarFile(r.g?.owner),
			this.foldedRepos.has(fold),
			this.expandedAgents.has(key),
			this.unread.has(key),
			this.hot?.endsWith(key) ? this.hot : null,
			this.hoveredRepo === fold,
			this.menuKey === fold,
			this.laneHot === key,
			this.pressed === key,
			this.over === key,
			this.over === key ? [this.pressed, this.pressed ? this.rowIndex?.get(this.pressed) : void 0] : null,
			keyboardMode,
			this.fs.keyboard,
			focused?.endsWith(key) ? focused : null
		]);
	}
	retainedRow(r, t, ps, mine, { groupBy, sortBy } = {}) {
		const key = r.w.id;
		const data = {
			r,
			t,
			ps,
			mine,
			groupBy,
			sortBy,
			signature: ""
		};
		const keyboardMode = this.retainedKeyboardMode ?? Boolean(shared("t3-focus"));
		const signature = data.signature = this.rowSignature(data, this.retainedFocus, keyboardMode);
		this.retainedPending.set(key, data);
		const held = this.retainedRows.get(key);
		return !keyboardMode && held?.signature === signature ? [held.entity] : this.rowElements(data);
	}
	close() {
		for (const { entity } of this.retainedRows.values()) entity.release();
		this.retainedRows.clear();
		this.closed = true;
		this.pending?.clear();
		for (const repo of this.watching?.keys() ?? []) this.stopWatch(repo);
	}
	async checkSaved(cx) {
		const unseen = stored("projects.saved.v1", []).filter((folder) => !this.savedChecked.has(folder));
		if (!unseen.length) return;
		let changed = false;
		for (const folder of unseen) {
			this.savedChecked.add(folder);
			const r = await exec("test", ["-d", folder]).catch(() => null);
			const missing = r ? r.code !== 0 : false;
			if (missing !== this.missingFolders.has(folder)) {
				if (missing) this.missingFolders.add(folder);
				else this.missingFolders.delete(folder);
				changed = true;
			}
		}
		if (changed) this.notify(cx);
	}
	checkNew(cx) {
		const now = Date.now();
		const sp = spaces();
		const due = this.due(now, sp, panes());
		if (due.size) this.refreshGit(due, cx);
		else if (!this.loaded && !this.refreshing) {
			this.loaded = true;
			this.notify(cx);
		}
		this.settleRows(cx);
		const now2 = {
			spaces: sp.map((s) => `${s.id}:${s.status}`).join(","),
			agents: agents().map((a) => `${a.address}:${a.status}`).join(",")
		};
		const changed = now2.spaces !== this.statusSeen?.spaces || now2.agents !== this.statusSeen?.agents;
		this.statusSeen = now2;
		if (changed && !this.refreshing) this.notify(cx);
		if (this.syncRetained(cx)) cx.notify();
	}
	due(now, sp, ps) {
		const at = {};
		for (const s of sp) at[s.id] = where(s, ps);
		const keys = new Set(Object.values(at).filter((key) => typeof key === "string" && Boolean(readPair(key)[1])));
		const due = new Set([...keys].filter((k) => this.needsFirstLook(k)));
		for (const [id, k] of Object.entries(at)) if (this.at[id] && this.at[id] !== k && keys.has(k)) due.add(k);
		this.at = at;
		this.addFinishedCommands(due, {
			sp,
			ps,
			at,
			keys
		});
		this.addReturningHosts(due, keys);
		if (window()?.active) this.addStaleFallbacks(due, keys, now);
		return due;
	}
	needsFirstLook(key) {
		return !(key in this.git) || this.git[key] !== null && this.git[key]?.owner === void 0;
	}
	addFinishedCommands(due, { sp, ps, at, keys }) {
		const spaceOf = {};
		for (const s of sp) for (const tab of s.tabs ?? []) spaceOf[tab.id] = s;
		const busy = {};
		for (const p of ps) {
			if (!p.terminal || !spaceOf[p.tab]) continue;
			busy[p.pane] = isBusy(p);
			if (this.busy[p.pane] && !busy[p.pane]) this.sameRepo(at[spaceOf[p.tab].id], keys).forEach((k) => due.add(k));
		}
		this.busy = busy;
	}
	addReturningHosts(due, keys) {
		for (const m of machines()) {
			const ready = m.layout === "ready";
			const name = String(m.name);
			if (ready && this.ready[name] === false) {
				for (const k of keys) if (readPair(k)[0] === m.name) due.add(k);
			}
			this.ready[name] = ready;
		}
	}
	addStaleFallbacks(due, keys, now) {
		for (const k of keys) if ((k in this.git || this.unsure.has(k)) && !this.folded.has(readPair(k)[0]) && now - (this.checked[k] ?? 0) > 6e4) due.add(k);
	}
	sameRepo(key, keys) {
		const repo = this.git[key]?.repo;
		return [...key ? [key] : [], ...repo ? [...keys].filter((k) => this.git[k]?.repo === repo) : []];
	}
	refreshMachines(cx) {
		cx.spawn(async (taskCx) => {
			try {
				const r = await hc([
					"machine",
					"ls",
					"--json"
				]);
				if (r.code === 0) this.machines = (JSON.parse(r.stdout).machines ?? []).filter((machine) => !machine.temporary);
			} catch {}
			this.notify(taskCx);
		});
	}
	rebuilt(machine) {
		return machine?.state === "unreachable" && /^a different core answers there \("[^"]+"\)$/.test(machine.why ?? "");
	}
	reconnect(machine, cx) {
		if (!machine) return;
		const name = machine.name;
		if (this.reconnecting[name]?.busy) return;
		const state = this.reconnecting[name] ??= {
			machine,
			removed: false
		};
		state.busy = true;
		state.error = null;
		localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
		this.notify(cx);
		cx.spawn(async (taskCx) => {
			try {
				const ask = async (args) => {
					const r = await hc([...args, "--json"]);
					if (r.code !== 0) {
						let error;
						try {
							error = JSON.parse(r.stdout || r.stderr).error?.message;
						} catch {}
						throw new Error(error || r.stderr || r.stdout || "Couldn't connect.");
					}
				};
				if (!state.removed) {
					await ask([
						"machine",
						"rm",
						name
					]);
					state.removed = true;
					localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
				}
				const args = ["machine", "add"];
				if (machine.via) args.push("--via", machine.target);
				else args.push(machine.target);
				args.push("--name", name);
				if (machine.session) args.push("--session", machine.session);
				if (machine.temporary) args.push("--temp");
				await ask(args);
				this.folded.delete(name);
				localStorage.setItem("machines.folded", JSON.stringify([...this.folded]));
				delete this.reconnecting[name];
			} catch (e) {
				state.error = e instanceof Error ? e.message : String(e);
				state.busy = false;
			}
			localStorage.setItem("machines.reconnecting", JSON.stringify(this.reconnecting));
			this.refreshMachines(taskCx);
			this.notify(taskCx);
		});
	}
	refreshAll(cx) {
		this.refreshingAll = true;
		this.refreshGit(                new Set([...spaces().map((s) => where(s, panes())), ...Object.keys(this.git)]), cx);
		this.notify(cx);
	}
	refreshGit(keys, cx) {
		if (this.closed) return;
		for (const k of keys) this.pending.add(k);
		if (this.refreshing) return;
		this.refreshing = true;
		cx.spawn(async (taskCx) => {
			while (this.pending.size) {
				const batch = [...this.pending];
				this.pending.clear();
				await Promise.all(batch.map((key) => this.check(key, taskCx)));
			}
			if (this.closed) return;
			pruneGitCache(this.git, spaces(), this.checked);
			const used = new Set(Object.values(this.git).filter((g) => Boolean(g)).map((g) => readPair(g.repo)).filter(([on, repo]) => !on && typeof repo === "string").map(([, repo]) => repo));
			for (const repo of this.watching.keys()) if (!used.has(repo)) this.stopWatch(repo);
			this.refreshing = false;
			this.refreshingAll = false;
			this.loaded = true;
			localStorage.setItem("git.cache.v2", JSON.stringify(this.git));
			this.notify(taskCx);
		});
	}
	async check(key, cx) {
		const [on, cwd] = readPair(key);
		const cached = this.git[key];
		if (this.closed) return;
		const started = this.checked[key] = Date.now();
		const stillCurrent = () => !this.closed && this.checked[key] === started;
		this.unsure.delete(key);
		try {
			const r = await exec("git", [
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
			if (!stillCurrent()) return;
			if (r.code !== 0) return await this.checkFailed(key, cached, on, stillCurrent, r.stderr);
			if (!cwd) return;
			await this.checkSucceeded(r.stdout, {
				key,
				cwd,
				on,
				cx,
				stillCurrent
			});
		} catch {
			await this.checkFailed(key, cached, on, stillCurrent);
		}
	}
	async checkSucceeded(stdout, { key, cwd, on, cx, stillCurrent }) {
		const { info, commonDir } = await readGitInfo(stdout, cwd, on);
		if (!stillCurrent()) return;
		for (const entry of Object.values(this.git)) if (entry?.repo === info.repo) entry.worktrees = info.worktrees;
		this.git[key] = info;
		if (!on && info.branch) this.lookupPRByBranch(`${commonDir}::${info.branch}`, info, cwd, cx);
		if (!on) this.watch(commonDir, cx);
	}
	async checkFailed(key, cached, on, stillCurrent, stderr = "") {
		if (!stillCurrent()) return;
		await this.refreshCatalog(cached, on, stillCurrent);
		if (!stillCurrent()) return;
		if (/not a git repository/i.test(stderr)) this.git[key] = null;
		else {
			this.git[key] ??= null;
			this.unsure.add(key);
		}
	}
	async refreshCatalog(cached, on, stillCurrent = () => true) {
		if (!cached?.linked) return;
		try {
			const repoDirectory = readPair(cached.repo)[1];
			const wt = await exec("git", [
				"--git-dir",
				repoDirectory ?? "",
				"worktree",
				"list",
				"--porcelain"
			], { on });
			if (wt.code === 0 && stillCurrent()) {
				const worktrees = parseWorktreeList(wt.stdout);
				for (const entry of Object.values(this.git)) if (entry?.repo === cached.repo) entry.worktrees = worktrees;
			}
		} catch {}
	}
	stopWatch(repo) {
		const pending = this.watching.get(repo);
		this.watching.delete(repo);
		pending?.cancel?.();
	}
	watch(repo, cx) {
		if (this.closed || this.watching.has(repo)) return;
		const pending = watchFolder(repo);
		this.watching.set(repo, pending);
		cx.spawn(async (taskCx) => {
			let current = pending;
			try {
				for (;;) {
					await current;
					if (this.watching.get(repo) !== current) return;
					const mine = JSON.stringify([null, repo]);
					const keys = new Set(Object.keys(this.git).filter((k) => this.git[k]?.repo === mine));
					if (keys.size === 0) break;
					this.refreshGit(keys, taskCx);
					if (this.watching.get(repo) !== current) return;
					current = watchFolder(repo);
					this.watching.set(repo, current);
				}
			} catch {}
			if (this.watching.get(repo) === current) this.stopWatch(repo);
		});
	}
	reviewCache() {
		const sh = shared("pr.cache.v2");
		if (sh && typeof sh === "object" && sh !== this.lastSharedPrCache) {
			this.lastSharedPrCache = sh;
			this.prCache = { ...sh };
		}
		return this.prCache;
	}
	reviewOf(info) {
		if (!info?.branch || !info.repo) return null;
		return this.reviewCache()[`${readPair(info.repo)[1]}::${info.branch}`]?.data ?? null;
	}
	lookupPRByBranch(key, { base: baseRepo, head, branch }, cwd, cx) {
		const entry = this.reviewCache()[key];
		if (this.prAsking.has(key) || isReviewFresh(entry)) return;
		if (this.prAsking.size >= 2) return;
		if (!baseRepo || !head || !branch) {
			this.setPr(key, null);
			return;
		}
		this.prAsking.add(key);
		cx.spawn(async (taskCx) => {
			try {
				const [owner, repo] = baseRepo.split("/");
				const q = `repos/${owner}/${repo}/pulls?head=${encodeURIComponent(`${head}:${branch}`)}&state=all&per_page=${10}`;
				const r = await exec("gh", ["api", q], { cwd });
				const list = r.code === 0 ? JSON.parse(r.stdout || "[]") : [];
				this.setPr(key, reviewFromPullRequests(list, head));
			} catch {
				this.setPr(key, null);
			} finally {
				this.prAsking.delete(key);
				this.notify(taskCx);
			}
		});
	}
	setPr(key, data) {
		this.reviewCache()[key] = {
			data,
			at: Date.now()
		};
		saveReviewCache(this.prCache);
	}
	menu(w, g) {
		const s = spaces().find((x) => x.id === w.id);
		const path = s ? place(s, panes()) : g?.top ?? w.folder ?? null;
		openOverlay({
			mod: MOD__ORCA_CONTEXT_MENU_ID,
			kind: "popup",
			width: 208,
			height: 320,
			props: {
				tab: "space",
				target: this.menuTarget(w, g, path)
			}
		});
	}
	menuTarget(w, g, path) {
		return {
			id: w.id,
			path,
			...gitFacts(w, g),
			folder: w.folder ?? g?.top ?? path,
			unread: this.unread.has(w.id),
			named: Boolean(w.named),
			name: w.name ?? null,
			repo: g?.repo ?? null
		};
	}
	ordered() {
		const plan = projectWorktreePlan({
			spaces: spaces(),
			panes: panes(),
			gitState: this.git,
			foldedRepos: this.foldedRepos,
			loaded: this.loaded,
			whereFn: where,
			options: workspaceOptions()
		});
		this.plan = plan;
		this.rowIndex = plan.rowIndex;
		return plan.visibleRows;
	}
	settleRows(cx) {
		const out = this.ordered();
		const keys = activeReviewKeys(out);
		const signature = JSON.stringify(keys);
		if (signature !== this.activeReviewSignature) {
			this.activeReviewSignature = signature;
			setShared("pr.active.v1", keys);
		}
		for (const r of out) {
			if (this.prAsking.size >= 2) break;
			if (r.w.machine || !r.g?.branch) continue;
			const key = `${readPair(r.g.repo)[1]}::${r.g.branch}`;
			if (this.prAsking.has(key)) continue;
			const entry = this.reviewCache()[key];
			if (isReviewFresh(entry)) continue;
			this.lookupPRByBranch(key, r.g, r.g.top, cx);
		}
	}
	toggleAgents(id, cx) {
		this.expandedAgents.has(id) ? this.expandedAgents.delete(id) : this.expandedAgents.add(id);
		localStorage.setItem("agents.expanded", JSON.stringify([...this.expandedAgents]));
		this.notify(cx);
	}
	toggleUnread(id, cx) {
		this.unread.has(id) ? this.unread.delete(id) : this.unread.add(id);
		const updated = [...this.unread];
		localStorage.setItem("spaces.unread.v1", JSON.stringify(updated));
		setShared("spaces.unread.v1", updated);
		this.notify(cx);
	}
	toggleRepo(repo, cx = null) {
		this.foldedRepos.has(repo) ? this.foldedRepos.delete(repo) : this.foldedRepos.add(repo);
		localStorage.setItem("repos.folded", JSON.stringify([...this.foldedRepos]));
		this.notify(cx);
	}
	forgetProject(cx) {
		const ask = shared("orca-sidebar-projects.forget");
		setShared("orca-sidebar-projects.forget", null);
		const repo = ask?.repo;
		if (!repo) return;
		const live = spaces().map((s) => where(s));
		const candidates = Object.keys(this.git).filter((key) => this.git[key]?.repo === repo);
		if (!forgetProject(this.git, repo, live)) return;
		const [on, commonDir] = readPair(repo);
		if (!on && commonDir && !Object.values(this.git).some((entry) => entry?.repo === repo)) this.stopWatch(commonDir);
		for (const key of candidates) if (!(key in this.git)) {
			delete this.checked[key];
			this.pending.delete(key);
			this.unsure.delete(key);
		}
		localStorage.setItem("git.cache.v2", JSON.stringify(this.git));
		this.notify(cx);
	}
	glow(id) {
		return (on, cx) => {
			if (on) this.hot = id;
			else if (this.hot === id) this.hot = null;
			this.notify(cx);
		};
	}
	grouped(t, cx, rows = this.ordered()) {
		const ps = panes();
		const rowAgents = agentsByRow(rows, agents());
		const counts = new Map((this.plan?.groups ?? []).map((g) => [g.key, g.rows.length]));
		const groupBy = workspaceOptions().groupBy;
		const sortBy = workspaceOptions().sortBy;
		const draw = (r, i) => {
			const pos = this.rowIndex?.get(r.w.id) ?? i;
			return this.retainedRow({
				...r,
				count: counts.get(foldKey(r)) ?? 0,
				pos
			}, t, ps, rowAgents.get(r) ?? [], {
				groupBy,
				sortBy
			});
		};
		const repairing =                 new Set([...Object.keys(this.reconnecting), ...this.machines.filter((m) => this.rebuilt(m)).map((m) => m.name)]);
		const hidden = new Set([...repairing].filter((m) => {
			const repair = this.reconnecting[String(m)];
			return this.rebuilt(this.machines.find((k) => k.name === m) ?? repair?.machine) || !!repair;
		}));
		const signature = JSON.stringify([
			groupBy,
			rows.map((r) => [r.w.machine ?? null, r.w.status]),
			[...repairing],
			[...this.folded],
			[...hidden]
		]);
		if (signature !== this.renderPlanSignature) {
			this.renderPlanSignature = signature;
			this.renderPlan = planRenderRows(rows, groupBy, repairing, this.folded, hidden);
		}
		return this.renderPlan.flatMap((item) => {
			if (item.kind === "row") return draw(rows[item.index], item.position);
			if (item.kind === "status") return [this.workspaceStatusGroupHeader(item.label, item.count, t)];
			return [this.workspaceHostGroupHeader(item, t)];
		});
	}
	machineStatus(m) {
		const repair = this.reconnecting[String(m)];
		const machine = this.machines.find((k) => k.name === m) ?? repair?.machine;
		return {
			repair,
			machine,
			connected: !m || machine?.state === "connected",
			rebuilt: this.rebuilt(machine) || !!repair
		};
	}
	workspaceHostGroupHeader(item, t) {
		const m = item.machine;
		const slug = m ?? "local";
		const status = this.machineStatus(m);
		const folded = this.folded.has(m);
		const machineId = `${SIDEBAR_PROJECTS__MACHINE_ID_PREFIX}${slug}`;
		const head = h_flex().id(machineId).pt(8).h(30).flex_none().pl(8).pr(2).gap(4).items_center().text_size(12).font_medium().text_color(t.muted).role("button").accessibility_label(`${folded ? "Expand" : "Collapse"} ${m ?? "This computer"}`).on_hover((on, cx) => {
			if (on) this.overMachine = machineId;
			else if (this.overMachine === machineId) this.overMachine = null;
			this.notify(cx);
		}).on_click((_e, cx) => {
			folded ? this.folded.delete(m) : this.folded.add(m);
			localStorage.setItem("machines.folded", JSON.stringify([...this.folded]));
			this.notify(cx);
		}).child(this.workspaceHostIcon(m)).child(this.workspaceHostDetails(m, status, t, slug)).child(this.workspaceHostCount(item.count, t)).when(!status.connected && !status.rebuilt, (el) => el.child(div().flex_none().child(this.workspaceHostState(status.machine)))).when(status.rebuilt, (el) => el.child(this.connectWorkspaceHostButton(m, status.machine, status.repair, t))).child(this.workspaceHostActions(item, status, t, slug, folded));
		return stop(this, t, machineId, head, { radius: 8 });
	}
	workspaceHostIcon(m) {
		return svg(sharedAsset(`mods/orca-sidebar-projects/${m ? "server" : "monitor"}.svg`)).size(14).ml(-1).flex_none();
	}
	workspaceHostDetails(m, status, t, slug) {
		const { machine, connected } = status;
		return h_flex().flex_1().min_w(0).gap(6).items_center().child(div().min_w(0).truncate().child(m ?? "This computer")).child(tipMark(this, t, {
			id: `machine-state-${slug}`,
			triggerId: `${SIDEBAR_PROJECTS__MACHINE_STATE_ID_PREFIX}${slug}`,
			label: connected ? "Connected" : this.workspaceHostState(machine).replace(/^./, (c) => c.toUpperCase()),
			mark: div().size(6).rounded_full().flex_none().bg(connected ? t.ansi2 : t.dim)
		}));
	}
	workspaceHostState(machine) {
		return (machine?.state ?? "asleep").replace(/_/g, " ");
	}
	workspaceHostCount(count, t) {
		return div().flex_none().h(16).px(6).flex().items_center().justify_center().rounded_full().border_1().border_color(t.border).bg(t.hover).text_size(9).line_height("9px").text_color(t.muted).child(String(count));
	}
	workspaceHostActions(item, status, t, slug, folded) {
		const { connected } = status;
		const machineId = `${SIDEBAR_PROJECTS__MACHINE_ID_PREFIX}${slug}`;
		return h_flex().flex_none().gap(2).items_center().when(connected, (el) => el.child(this.newWorkspaceOnHostButton(item.machine, t))).when(item.count > 0, (el) => el.child(div().id(`${SIDEBAR_PROJECTS__MACHINE_FOLD_ID_PREFIX}${slug}`).w(26).flex_none().flex().items_center().justify_center().opacity(this.overMachine === machineId ? 1 : 0).child(svg(sharedAsset(`mods/orca-sidebar-projects/chevron-${folded ? "right" : "down"}.svg`)).size(12).flex_none())));
	}
	connectWorkspaceHostButton(m, machine, repair, t) {
		const id = `machine-connect-${m}`;
		const triggerId = `${SIDEBAR_PROJECTS__MACHINE_CONNECT_ID_PREFIX}${m}`;
		return h_flex().flex_none().gap(3).items_center().child(div().max_w(140).truncate().child(repair?.error || "rebuilt ·")).child(tip({
			hot: this.hot,
			t,
			id,
			label: `Connect ${m}`,
			trigger: stop(this, t, triggerId, div().id(triggerId).text_color(repair?.error ? t.blocked : t.muted).hover((s) => s.text_color(t.foreground)).on_hover(this.glow(id)).role("button").accessibility_label(`Connect ${m}`).on_click((_e, cx) => {
				cx.stop_propagation();
				this.reconnect(machine, cx);
			}).child(repair?.busy ? "Connecting…" : "Connect"), { radius: 4 })
		}));
	}
	newWorkspaceOnHostButton(m, t) {
		const id = `machine-add-${m ?? "local"}`;
		const triggerId = `${SIDEBAR_PROJECTS__MACHINE_ADD_ID_PREFIX}${m ?? "local"}`;
		return tip({
			hot: this.hot,
			t,
			id,
			label: "New space here",
			trigger: stop(this, t, triggerId, div().id(triggerId).w(26).h(20).flex_none().flex().items_center().justify_center().rounded(4).text_color(this.hot === id ? t.foreground : t.dim).on_hover(this.glow(id)).role("button").accessibility_label("New space here").on_click((_e, cx) => {
				cx.stop_propagation();
				run(HERDR__COMMAND_ID.spaceNew, { machine: m ?? "" });
				run(HERDR__COMMAND_ID.layoutSelect, {
					stack: LAYOUT__CENTER_STACK_ID,
					child: LAYOUT__TERMINALS_PAGE_ID
				});
			}).child(svg("mods/orca-assets/plus--orca-float-workspace.svg").size(12)), { radius: 4 }),
			action: (spaces().find((s) => s.active)?.machine ?? null) === m ? HERDR__COMMAND_ID.spaceNew : null
		});
	}
	workspaceStatusGroupHeader(label, count, t) {
		return h_flex().h(28).pl(8).pr(2).gap(6).items_center().text_size(12).font_semibold().text_color(t.muted).child(div().child(label)).child(div().h(16).px(6).flex().items_center().justify_center().rounded_full().border_1().border_color(t.border).bg(t.hover).text_size(9).line_height("9px").child(String(count)));
	}
	pullRequestStatusBadge(pr, t, id, info) {
		const icon = PR_ICONS.get(pr.state) ?? "git-pull-request";
		const tone = PR_TONES.get(pr.state) ?? "#acacacb3";
		return div().flex_none().flex().items_center().justify_center().pr(6).child(tip({
			hot: this.hot,
			t,
			id: `pr-${id}`,
			label: `Open PR #${pr.number}`,
			trigger: stop(this, t, `${SIDEBAR_PROJECTS__PULL_REQUEST_ID_PREFIX}${id}`, div().id(`${SIDEBAR_PROJECTS__PULL_REQUEST_ID_PREFIX}${id}`).size(20).flex_none().flex().items_center().justify_center().rounded(6).cursor_pointer().hover((s) => s.bg("#404040b3")).on_click((_e, cx) => {
				cx.stop_propagation();
				this.openPR(pr, info);
			}).child(svg(sharedAsset(`mods/orca-sidebar-projects/${icon}.svg`)).size(14).flex_none().text_color(tone)), { enter: () => this.openPR(pr, info) })
		}));
	}
	prURL(pr, info) {
		if (pr?.url) return pr.url;
		return pr?.number && info?.base ? `https://github.com/${info.base}/pull/${pr.number}` : null;
	}
	openPR(pr, info) {
		const url = this.prURL(pr, info);
		if (!url) return;
		const opener = window()?.platform === "macos" ? "open" : "xdg-open";
		exec(opener, [url]).catch((error) => notify({
			title: `Failed to open PR #${pr.number}`,
			body: String(error?.message ?? error),
			level: "error"
		}));
	}
	projectKeys(_cx) {
		return this.plan?.projectKeys ?? [];
	}
	openGroupMenu(w, g, groupSpaces) {
		openOverlay({
			mod: MOD__ORCA_CONTEXT_MENU_ID,
			kind: "popup",
			width: 176,
			height: 248,
			props: {
				tab: "group",
				target: {
					id: w.id,
					path: g?.top ?? w.folder,
					machine: w.machine ?? null,
					spaces: groupSpaces,
					repo: g?.repo ?? null
				}
			}
		});
	}
	header({ w, g, count }, t, ps) {
		const key = foldKey({
			w,
			g
		});
		const folded = this.foldedRepos.has(key);
		const id = `${SIDEBAR_PROJECTS__SPACE_HEAD_ID_PREFIX}${w.id}`;
		const groupSpaces = groupSpaceIds((this.plan?.groups ?? []).find((x) => x.key === key), spaces().flatMap((s) => typeof s.id === "string" ? [s.id] : []));
		return stop(this, t, id, h_flex().id(id).h(28).flex_none().w_full().pl(getProjectGroupHeaderPaddingLeft(0)).pr(8).gap(6).items_center().mt(4).role("button").accessibility_label(g?.name ?? w.name ?? "Workspace").on_mouse_down("right", () => this.openGroupMenu(w, g, groupSpaces)).on_click((_e, cx) => this.toggleRepo(key, cx)).on_hover((on, cx) => {
			if (on) this.hoveredRepo = key;
			else if (this.hoveredRepo === key) this.hoveredRepo = null;
			this.notify(cx);
		}).child(repoMark(16, g?.owner ?? null)).child(div().min_w(0).flex_1().truncate().text_size(13).font_semibold().line_height("16px").text_color(t.foreground).child(g?.name ?? w.name ?? "")).child(this.headerActions(w, g, {
			id,
			key,
			folded,
			count,
			groupSpaces
		}, t)), {
			radius: 6,
			enter: () => this.toggleRepo(key)
		});
	}
	headerActions(w, g, { id, key, folded, count = 0, groupSpaces }, t) {
		const visible = this.hoveredRepo === key || this.menuKey === key || within(this, [
			id,
			`${"sidebar-projects--workspace-group-collapse-"}${w.id}`,
			`${"sidebar-projects--workspace-group-menu-"}${w.id}`,
			`${"sidebar-projects--new-workspace-"}${w.id}`
		]);
		return h_flex().absolute().right(4).top(4).flex_none().items_center().gap(2).rounded(6).bg(t.surface).pl(4).opacity(visible ? 1 : 0).when(count > 0, (el) => el.child(this.workspaceGroupCollapseAction(w, key, folded, t))).child(this.workspaceGroupMenuAction(w, g, key, groupSpaces, t)).child(this.newWorkspaceAction(w, g, t));
	}
	workspaceGroupCollapseAction(w, key, folded, t) {
		return stop(this, t, `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_COLLAPSE_ID_PREFIX}${w.id}`, div().size(20).flex_none().flex().items_center().justify_center().rounded(6).role("button").accessibility_label(folded ? "Expand group" : "Collapse group").text_color(t.muted).hover((s) => s.bg("#404040b3").text_color(t.foreground)).on_click((_e, cx) => {
			cx.stop_propagation();
			this.toggleRepo(key, cx);
		}).child(svg(sharedAsset(`mods/orca-sidebar-projects/chevron-${folded ? "right" : "down"}.svg`)).size(14).flex_none()), {
			radius: 6,
			enter: () => this.toggleRepo(key, null)
		});
	}
	workspaceGroupMenuAction(w, g, key, groupSpaces, t) {
		return stop(this, t, `${SIDEBAR_PROJECTS__WORKSPACE_GROUP_MENU_ID_PREFIX}${w.id}`, div().size(20).flex_none().flex().items_center().justify_center().rounded(6).role("button").accessibility_label("Group menu").text_color(t.muted).hover((s) => s.bg("#404040b3").text_color(t.foreground)).on_click((_e, cx) => {
			cx.stop_propagation();
			this.menuKey = key;
			this.openGroupMenu(w, g, groupSpaces);
			this.notify(cx);
		}).child(svg("mods/orca-assets/ellipsis--orca-pane-header.svg").size(14).flex_none()), {
			radius: 6,
			enter: () => {
				this.menuKey = key;
				this.openGroupMenu(w, g, groupSpaces);
			}
		});
	}
	newWorkspaceAction(w, g, t) {
		return stop(this, t, `${SIDEBAR_PROJECTS__NEW_WORKSPACE_ID_PREFIX}${w.id}`, div().size(20).flex_none().flex().items_center().justify_center().rounded(6).role("button").accessibility_label("New space").text_color(t.muted).hover((s) => s.bg("#404040b3").text_color(t.foreground)).on_click((_e, cx) => {
			cx.stop_propagation();
			newSpaceIn(w, g);
		}).child(svg("mods/orca-assets/plus--orca-float-workspace.svg").size(12).flex_none()), {
			radius: 6,
			enter: () => {
				newSpaceIn(w, g);
			}
		});
	}
	card(row, t, ps, mine) {
		return workspaceCard(this, row, t, ps, mine);
	}
	row(r, t, ps, mine) {
		const key = foldKey(r);
		if (this.foldedRepos.has(key)) return r.head ? [this.header(r, t, ps)] : [];
		return r.head ? [this.header(r, t, ps), this.card(r, t, ps, mine)] : [this.card(r, t, ps, mine)];
	}
	publishProjectState(cx) {
		const keys = this.projectKeys(cx);
		const allCollapsed = keys.length > 0 && keys.every((k) => this.foldedRepos.has(k));
		if (allCollapsed !== Boolean(shared("projects.allCollapsed"))) setShared("projects.allCollapsed", allCollapsed);
		if (keys.length !== shared("projects.count")) setShared("projects.count", keys.length);
	}
	savedProjectRow(folder, t) {
		const basename = folder.split("/").pop() || folder;
		const missing = this.missingFolders.has(folder);
		return div().id(`${SIDEBAR_PROJECTS__SAVED_PROJECT_ID_PREFIX}${folder}`).h(24).w_full().flex().items_center().gap(6).px(8).rounded(4).text_color(missing ? t.dim : t.muted).hover((s) => s.bg(t.hover).text_color(missing ? t.dim : t.foreground)).cursor_pointer().role("button").accessibility_label(missing ? `Saved project ${basename} (folder missing)` : `Open saved project ${basename}`).on_click((_e, clickCx) => {
			clickCx.spawn(async () => {
				run(HERDR__COMMAND_ID.spaceNew, { folder });
				run(HERDR__COMMAND_ID.layoutSelect, {
					stack: LAYOUT__CENTER_STACK_ID,
					child: LAYOUT__TERMINALS_PAGE_ID
				});
			});
		}).child(svg("mods/orca-assets/folder--orca-sidebar-projects.svg").size(14).flex_none()).child(div().flex_1().truncate().text_size(13).child(basename)).when(missing, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("missing"))).child(div().id(`${SIDEBAR_PROJECTS__SAVED_PROJECT_REMOVE_ID_PREFIX}${folder}`).size(20).flex_none().flex().items_center().justify_center().rounded(4).text_color(t.dim).hover((s) => s.bg("#404040b3").text_color(t.foreground)).cursor_pointer().role("button").accessibility_label(`Remove saved project ${basename}`).on_click((_e, clickCx) => {
			clickCx.stop_propagation();
			const filtered = stored("projects.saved.v1", []).filter((f) => f !== folder);
			localStorage.setItem("projects.saved.v1", JSON.stringify(filtered));
			this.notify(clickCx);
		}).child(svg("mods/orca-assets/trash.svg").size(10)));
	}
	render(cx) {
		return agentSettingsOpen() ? this.agentListBody() : sidebarFrame(this.renderBody(cx));
	}
	agentListBody() {
		const t = readSidebarTheme();
		return v_flex().size_full().min_h(0).bg(t.surface).text_size(13).child(leftSidebarAgentList(this, t));
	}
	renderBody(cx) {
		const t = readSidebarTheme();
		const sp = spaces();
		const shUnread = shared("spaces.unread.v1");
		if (Array.isArray(shUnread)) this.unread = new Set(shUnread);
		const rows = this.ordered();
		this.retainedPending =                 new Map();
		this.retainedFocus = onStop(this);
		this.retainedKeyboardMode = Boolean(shared("t3-focus"));
		const colors = Object.fromEntries(sp.filter((p) => p.name !== "~").map((p) => [p.id, tint(p.name, false)]));
		if (JSON.stringify(colors) !== JSON.stringify(shared("space.colors") ?? {})) setShared("space.colors", colors);
		this.publishProjectState(cx);
		for (const g of Object.values(this.git)) if (g?.owner) ensureAvatar(g.owner, cx);
		const savedRows = this.savedProjectRows(sp, t);
		return focusRoot(this, this.workspaceList(t, cx, rows, savedRows));
	}
	savedProjectRows(sp, t) {
		return stored("projects.saved.v1", []).filter((folder) => !sp.some((s) => typeof s.folder === "string" && (s.folder === folder || s.folder.startsWith(folder + "/")))).map((folder) => this.savedProjectRow(folder, t));
	}
	workspaceList(t, cx, rows, savedRows) {
		return v_flex().size_full().min_h(0).bg(t.surface).text_size(13).child(this.workspaceListViewport(t, cx, rows, savedRows));
	}
	workspaceListViewport(t, cx, rows, savedRows) {
		return div().w_full().flex_1().min_h(0).relative().child(v_flex().id(SIDEBAR_PROJECTS__WORKSPACE_LIST_ID).absolute().inset_0().overflow_y_scroll().on_mouse_up("left", (_e, upCx) => {
			this.pressed = this.over = null;
			this.notify(upCx);
		}).on_hover((on, hoverCx) => {
			if (this.listHover !== on) {
				this.listHover = on;
				this.notify(hoverCx);
			}
			if (on || this.pressed === null) return;
			this.pressed = this.over = null;
			this.notify(hoverCx);
		}).child(this.workspaceListContent(t, cx, rows, savedRows))).child(Scrollbar.vertical(SIDEBAR_PROJECTS__WORKSPACE_LIST_ID).mode(this.listHover ? "always" : "hover").absolute().inset_0());
	}
	workspaceListContent(t, cx, rows, savedRows) {
		return v_flex().id(SIDEBAR_PROJECTS__WORKSPACE_CONTENT_ID).w_full().flex_none().pr(12).pb(8).when(!this.loaded || this.refreshingAll, (el) => el.child(this.workspaceLoadingRow(t))).when(this.loaded && rows.length === 0, (el) => el.child(this.workspaceEmptyState(t))).children(rows.length ? this.grouped(t, cx, rows) : []).when(savedRows.length > 0, (el) => el.child(this.savedProjectsSection(savedRows)));
	}
	workspaceLoadingRow(t) {
		return h_flex().flex_none().mx(12).mb(8).gap(8).items_center().text_size(12).text_color(t.muted).child(svg("mods/orca-assets/loader-circle.svg").size(16).flex_none().spin(1e3)).child(div().child(this.loaded ? "Refreshing workspaces…" : "Loading workspaces…"));
	}
	workspaceEmptyState(t) {
		return div().flex().flex_col().items_center().gap(8).px(16).py(24).w_full().text_size(11).text_center().text_color(t.muted).child(div().child("No workspaces found"));
	}
	savedProjectsSection(rows) {
		return v_flex().flex_none().w_full().mt(8).gap(4).child(div().text_size(11).text_color("#6a6a6a").child("Saved Projects")).children(rows);
	}
};
var WorkspaceRow = class extends View {
	owner;
	key;
	init(rowProps) {
		this.update(rowProps);
	}
	update(rowProps) {
		this.owner = rowProps.owner;
		this.key = rowProps.key;
	}
	render() {
		const data = this.owner.retainedPending.get(this.key);
		return data ? v_flex().w_full().flex_none().children(this.owner.rowElements(data)) : div();
	}
};
function isEntity(value) {
	return typeof value === "object" && value !== null && "release" in value && typeof value.release === "function" && "set_props" in value && typeof value.set_props === "function";
}
function newWorkspaceRow(cx, props) {
	const factory = Reflect.get(cx, "new");
	if (typeof factory !== "function") throw new Error("View context cannot create an entity");
	const entity = Reflect.apply(factory, cx, [WorkspaceRow, props]);
	if (!isEntity(entity)) throw new Error("View context returned an invalid entity");
	return entity;
}
const SHARED_ASSET_PATHS = Object.freeze({
	"mods/orca-sidebar-projects/bell.svg": "mods/orca-assets/bell--orca-context-menu.svg",
	"mods/orca-sidebar-projects/chevron-down.svg": "mods/orca-assets/chevron-down--orca-files.svg",
	"mods/orca-sidebar-projects/chevron-right.svg": "mods/orca-assets/chevron-right--orca-agent-settings.svg",
	"mods/orca-sidebar-projects/ellipsis.svg": "mods/orca-assets/ellipsis--orca-pane-header.svg",
	"mods/orca-sidebar-projects/folder-plus.svg": "mods/orca-assets/folder-plus--orca-sidebar-projects.svg",
	"mods/orca-sidebar-projects/folder.svg": "mods/orca-assets/folder--orca-sidebar-projects.svg",
	"mods/orca-sidebar-projects/git-branch.svg": "mods/orca-assets/git-branch--orca-header.svg",
	"mods/orca-sidebar-projects/plus.svg": "mods/orca-assets/plus--orca-float-workspace.svg",
	"mods/orca-sidebar-projects/square-pen.svg": "mods/orca-assets/square-pen--orca-sidebar-projects.svg"
});
function sharedAsset(path) {
	return SHARED_ASSET_PATHS[path] ?? `mods/orca-assets/${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { Spaces as default };

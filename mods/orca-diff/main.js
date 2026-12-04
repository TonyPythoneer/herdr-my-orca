import { View, div } from "gpui-kit";
import { Button, Scrollbar, h_flex, v_flex, v_virtual_list } from "gpui-base";
import { exec, focused, nextCommand, panes, props, run, settings, shared, theme } from "herdr";

// src/config/definitions/pane-commands.ts
const PANE__COMMAND_ID = {
	focus: "pane.focus",
	split: "pane.split",
	close: "pane.close",
	closeTab: "tab.close",
	zoom: "pane.zoom",
	swap: "pane.swap"
};

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/mod-ids.ts
const MOD__DIFF_ID = `${APP_PREFIX}-diff`;

// src/config/definitions/ui-ids/diff-ids.ts
const DIFF__CLOSE_BUTTON_ID = "diff--close-button";
const DIFF__ROWS_LIST_ID = "diff--rows-list";
const DIFF__HORIZONTAL_SCROLL_AREA_ID = "diff--horizontal-scroll-area";

// src/config/system-settings/diff-viewer.ts
const DIFF_VIEWER__RELOAD_INTERVAL_MS = 1e4;
const DIFF_VIEWER__MAX_LINE_COUNT = 1500;
const DIFF_VIEWER__MAX_LINE_CHARACTER_COUNT = 4e3;

// src/services/source-control/diff-rows.ts
const DIFF_HEADER = "diff --git ";
const BLANK = " ";
const DIFF_ROW_KIND = {
	file: "F",
	hunk: "@",
	added: "+",
	removed: "-",
	context: " ",
	plain: ""
};
const untab = (text) => text.replace(/[^\t]*\t/g, (chunk) => chunk.slice(0, -1).padEnd(chunk.length - 1 - (chunk.length - 1) % 4 + 4));
function diffFileLabel(line) {
	const header = line.slice(11);
	const quoted = /^"a\/((?:\\.|[^"\\])*)" "b\/((?:\\.|[^"\\])*)"$/.exec(header);
	if (quoted && quoted[1] === quoted[2]) return `"${quoted[2]}"`;
	if (header.startsWith("a/")) {
		for (let i = header.indexOf(" b/"); i !== -1; i = header.indexOf(" b/", i + 1)) if (header.slice(2, i) === header.slice(i + 3)) return header.slice(i + 3);
	}
	return header;
}
function diffRows(lines) {
	let old = 0, next = 0;
	return lines.map((line) => {
		if (line.startsWith(DIFF_HEADER)) return {
			kind: DIFF_ROW_KIND.file,
			text: diffFileLabel(line)
		};
		const match = /^@@ -(\d+)(?:,\d+)? \+(\d+)/.exec(line);
		if (match) {
			old = +match[1];
			next = +match[2];
			return {
				kind: DIFF_ROW_KIND.hunk,
				text: line
			};
		}
		const kind = line[0];
		if (kind === DIFF_ROW_KIND.removed) return {
			kind,
			number: old++,
			text: untab(line.slice(1)) || BLANK
		};
		if (kind === DIFF_ROW_KIND.added) return {
			kind,
			number: next++,
			text: untab(line.slice(1)) || BLANK
		};
		if (kind === DIFF_ROW_KIND.context) {
			old++;
			return {
				kind,
				number: next++,
				text: untab(line.slice(1)) || BLANK
			};
		}
		return {
			kind: DIFF_ROW_KIND.plain,
			text: line
		};
	});
}
const clipLine = (line) => line.length > 4e3 ? line.slice(0, DIFF_VIEWER__MAX_LINE_CHARACTER_COUNT) + "…" : line;
function boundedLines(out, max) {
	if (!out.length) return ["No text diff available"];
	return out.length > max ? [...out.slice(0, max), `… diff cut at ${max} lines`] : out;
}
function diffLines(stdout, { files = false, max = DIFF_VIEWER__MAX_LINE_COUNT } = {}) {
	const out = [];
	let inHunk = false;
	for (const l of stdout.replace(/\n$/, "").split("\n")) {
		if (l.startsWith(DIFF_HEADER)) {
			inHunk = false;
			if (files) out.push(l);
			continue;
		}
		if (l.startsWith("@@")) inHunk = true;
		if (inHunk) out.push(clipLine(l));
		else if (/^(Binary files|GIT binary patch)/.test(l)) out.push("Binary file · no text diff");
		if (out.length > max) break;
	}
	return boundedLines(out, max);
}
function untrackedPreview(paths) {
	return {
		paths: paths.slice(0, 20),
		omitted: Math.max(0, paths.length - 20)
	};
}

// src/declarative-ui/definitions/diff/diff-body.ts
const TINT_ALPHA = "18";
function diffRow({ kind, number, text }, t) {
	if (kind === DIFF_ROW_KIND.hunk) return div().w_full().px(12).h(20).flex_none().truncate().bg(t.raised).text_color(t.dim).child(text);
	if (kind === DIFF_ROW_KIND.file) return div().w_full().px(12).h(20).flex_none().truncate().font_semibold().bg(t.selected).text_color(t.foreground).child(text);
	if (kind === DIFF_ROW_KIND.plain) return div().w_full().px(12).h(20).flex_none().truncate().text_color(t.dim).child(text);
	return h_flex().w_full().h(20).flex_none().gap(10).when(kind === DIFF_ROW_KIND.added, (e) => e.bg(`${t.ansi2}${TINT_ALPHA}`)).when(kind === DIFF_ROW_KIND.removed, (e) => e.bg(`${t.ansi1}${TINT_ALPHA}`)).child(div().w(34).flex_none().text_right().text_color(t.dim).child(String(number))).child(div().flex_1().min_w(0).truncate().child(text));
}
function diffBody(t, mono, rows, width) {
	return div().flex_1().min_h(0).relative().font_family(mono).text_size(11).child(div().id(DIFF__HORIZONTAL_SCROLL_AREA_ID).size_full().overflow_x_scrollbar().child(div().w_full().min_w(width).h_full().child(v_virtual_list(DIFF__ROWS_LIST_ID, rows.length, 20, (i) => String(i), (range) => rows.slice(range.start, range.end).map((row) => diffRow(row, t))).size_full()))).child(Scrollbar.vertical(DIFF__ROWS_LIST_ID).viewport_from_layout().absolute().inset_0());
}

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/declarative-ui/extensions/icon-button.ts
const FULL_EXTENT = "full";
function IconButton(id, label, icon, options) {
	const { t, active = false, disabled = false, color = themeColor(t.muted), hover = true, hoverBg = themeColor(t.hover), hoverFg = themeColor(t.foreground) } = options;
	const base = frame(id, label, icon, options);
	if (active) return base.bg(themeColor(t.foreground)).text_color(themeColor(t.background));
	if (disabled) return base.text_color(themeColor(t.dim));
	const colored = base.text_color(color);
	if (!hover) return colored;
	return applyHover(colored, hoverBg, hoverFg);
}
function frame(id, label, icon, { size = 24, w = null, h = null, radius = 6, border = null, bg = null, textSize = null, tooltip = null, disabled = false, onActivate }) {
	const named = outline(corners(box(id, {
		size,
		w,
		h
	}).flex_none().flex().items_center().justify_center(), radius), {
		border,
		bg,
		textSize
	}).when(!disabled, (element) => element.cursor_pointer()).role("button").accessibility_label(label);
	return (tooltip ? named.tooltip(tooltip) : named).on_click(onActivate).child(icon);
}
function outline(element, { border, bg, textSize }) {
	let out = element;
	if (border !== null) out = out.border_1().border_color(border);
	if (bg !== null) out = out.bg(bg);
	if (textSize !== null) out = out.text_size(textSize);
	return out;
}
function box(id, { size, w, h }) {
	const element = Button.new(id);
	if (w === null) return element.size(size);
	return h === FULL_EXTENT ? element.w(w).h_full() : element.w(w).h(h);
}
function corners(element, radius) {
	if (radius === FULL_EXTENT) return element.rounded_full();
	return radius === null ? element : element.rounded(radius);
}
function applyHover(element, bg, fg) {
	return element.hover((style) => (bg === null ? style : style.bg(bg)).text_color(fg));
}

// src/config/system-settings/git-diff.ts
const GIT_DIFF__BATCH_BYTES = 16e3;
const GIT_DIFF__MAX_LINES_COUNT = 5e3;

// src/services/source-control/diff-data.ts
const READ = [
	"--no-optional-locks",
	"--literal-pathspecs",
	"-c",
	"core.fsmonitor=false",
	"-c",
	"diff.autoRefreshIndex=false",
	"-c",
	"core.quotepath=false"
];
const TAIL = [
	"--no-ext-diff",
	"--no-textconv",
	"--no-color",
	"--no-renames",
	"--"
];
const BYTES_PER_CHAR = 3;
const NO_INDEX = "--no-index";
const CACHED = "--cached";
const DEV_NULL = "/dev/null";
const NO_CHANGES = "No changes";
const UNTRACKED_STATUS = "U";
const SECTION = {
	staged: "staged",
	changes: "changes"
};
function batches(paths) {
	const out = [];
	let part = [], size = 0;
	for (const path of paths) {
		const bytes = path.length * BYTES_PER_CHAR + 1;
		if (part.length && (part.length === 200 || size + bytes > 16e3)) {
			out.push(part);
			part = [];
			size = 0;
		}
		part.push(path);
		size += bytes;
	}
	if (part.length) out.push(part);
	return out;
}
const untrackedJob = (path, title) => ({
	args: [NO_INDEX],
	paths: [DEV_NULL, path],
	title
});
const isSection = (value) => value === SECTION.staged || value === SECTION.changes;
const isPathList = (value) => Array.isArray(value) && value.every((p) => typeof p === "string" && p !== "" && !p.includes("\0"));
const isSectionTarget = (target) => isSection(target.section) && isPathList(target.paths);
const isUntrackedJob = (job) => job.args[0] === NO_INDEX;
function classifyStatus(stdout, paths, section, tracked, untracked) {
	const selected = new Set(paths);
	for (const entry of stdout.split("\0").filter(Boolean)) {
		const xy = entry.slice(0, 2), path = entry.slice(3);
		if (!selected.has(path)) {
			if (paths.some((p) => path.startsWith(`${p}/`))) throw new Error("A selected file became a directory. Refresh Source Control and try again.");
			continue;
		}
		if (xy === "??") {
			if (section === SECTION.changes) untracked.push(path);
			continue;
		}
		if (xy.includes("U") || xy === "AA" || xy === "DD") continue;
		const column = section === SECTION.staged ? xy[0] : xy[1];
		if (column !== " " && column !== "?") tracked.push(path);
	}
}
async function sectionPlan(target, git) {
	if (!isSectionTarget(target)) throw new Error("Invalid section target");
	const { section, paths: selected } = target;
	const tracked = [], untracked = [];
	for (const paths of batches([...new Set(selected)])) {
		const status = await git([
			"status",
			"--porcelain=v1",
			"-z",
			"--no-renames",
			"--untracked-files=all",
			"--",
			...paths
		]);
		if (status.code !== 0) throw new Error(status.stderr || "Cannot inspect section changes");
		classifyStatus(status.stdout, paths, section, tracked, untracked);
	}
	const preview = untrackedPreview(untracked);
	const jobs = batches(tracked).map((paths) => ({
		args: section === SECTION.staged ? [CACHED] : [],
		paths
	}));
	jobs.push(...preview.paths.map((path) => untrackedJob(path)));
	return {
		jobs,
		omitted: preview.omitted,
		unborn: false
	};
}
async function allPlan(git) {
	const un = await git([
		"ls-files",
		"--others",
		"--exclude-standard",
		"-z"
	]);
	if (un.code !== 0) throw new Error(un.stderr || "Cannot list untracked files");
	const preview = untrackedPreview(un.stdout.split("\0").filter(Boolean));
	const head = await git([
		"rev-parse",
		"--verify",
		"--quiet",
		"HEAD"
	]);
	if (head.code !== 0 && head.code !== 1) throw new Error(head.stderr || "Cannot inspect HEAD");
	const unborn = head.code === 1;
	const jobs = unborn ? [{
		args: [CACHED],
		title: "Staged changes"
	}, {
		args: [],
		title: "Unstaged changes"
	}] : [{ args: ["HEAD"] }];
	jobs.push(...preview.paths.map((path) => untrackedJob(path, unborn ? "Untracked" : null)));
	return {
		jobs,
		omitted: preview.omitted,
		unborn
	};
}
function singleFilePlan(target) {
	const fresh = target.status === "U";
	let args = [];
	if (target.section === SECTION.staged) args = [CACHED];
	else if (fresh) args = [NO_INDEX];
	return {
		jobs: [{
			args,
			paths: fresh ? [DEV_NULL, target.path] : [target.path]
		}],
		omitted: 0,
		unborn: false
	};
}
function headerLines(target, { omitted, unborn }) {
	const lines = [];
	if (target.sectionAll && target.limited) lines.push("Only the files shown in Source Control are included");
	if (omitted) lines.push(`… ${omitted} untracked file(s) omitted from preview`);
	if (unborn) lines.push("No initial commit: staged and unstaged changes are shown separately");
	return lines;
}
const isEmptyNewFile = (stdout) => /^new file mode /m.test(stdout) && !/^@@/m.test(stdout) && !/^(Binary files|GIT binary patch)/m.test(stdout);
const emptyUntrackedLine = (path) => `Untracked empty file: ${path}`;
function untrackedEmptyLine(job, r) {
	if (!isUntrackedJob(job)) return null;
	const [, path] = job.paths;
	if (!r.stdout.trim()) {
		if (r.code !== 0 && r.stderr?.trim()) throw new Error(r.stderr.trim());
		return emptyUntrackedLine(path);
	}
	return isEmptyNewFile(r.stdout) ? emptyUntrackedLine(path) : null;
}
function assertDiffRead(job, r) {
	if (r.code !== 0 && !(isUntrackedJob(job) && r.code === 1)) throw new Error(r.stderr || "Cannot read diff");
}
function jobLines(job, r, many) {
	const emptyFile = untrackedEmptyLine(job, r);
	if (emptyFile) return {
		lines: [emptyFile],
		content: false
	};
	if (!r.stdout.trim()) return {
		lines: [],
		content: false
	};
	return {
		lines: [...job.title ? [job.title] : [], ...diffLines(r.stdout, many ? {
			files: true,
			max: GIT_DIFF__MAX_LINES_COUNT
		} : {})],
		content: true
	};
}
async function loadDiff(target, exec) {
	const opts = {
		cwd: target.root,
		on: target.on
	};
	const git = (args) => exec("git", [...READ, ...args], opts);
	const many = Boolean(target.all || target.sectionAll);
	const plan = !many ? singleFilePlan(target) : await (target.sectionAll ? sectionPlan(target, git) : allPlan(git));
	const lines = headerLines(target, plan);
	let hasDiff = false;
	for (const job of plan.jobs) {
		const r = await git([
			"diff",
			...job.args,
			...TAIL,
			...job.paths ?? []
		]);
		assertDiffRead(job, r);
		const added = jobLines(job, r, many);
		if (!added.lines.length) continue;
		hasDiff = true;
		lines.push(...added.lines);
		if (added.content && many && lines.length > 5e3) return [...lines.slice(0, GIT_DIFF__MAX_LINES_COUNT), `… diff cut at ${GIT_DIFF__MAX_LINES_COUNT} lines`];
	}
	if (!hasDiff) lines.push(NO_CHANGES);
	return lines;
}

// src/declarative-ui/definitions/diff/native-diff.ts
const MOD = MOD__DIFF_ID;
function diffWidth(rows) {
	return Math.max(300, ...rows.map((row) => (row.text.length + 1) * 7 + 50));
}
const TARGET_SHARED_KEY = `${MOD}.target`;
const DEFAULT_FONT = "JetBrains Mono";
const CLOSE_LABEL = "Close diff";
const STAGED_LABEL = "Staged";
const isPresent = (value) => value !== void 0 && value !== null;
function diffTheme(source) {
	return {
		background: themeColor(source.background),
		foreground: themeColor(source.foreground),
		raised: themeColor(source.raised),
		selected: themeColor(source.selected),
		border: themeColor(source.border),
		muted: themeColor(source.muted),
		dim: themeColor(source.dim),
		hover: themeColor(source.hover),
		ansi1: themeColor(source.ansi1),
		ansi2: themeColor(source.ansi2)
	};
}
function monoFont() {
	return settings()?.font_family ?? DEFAULT_FONT;
}
function label(t) {
	if (t.all) return "uncommitted";
	if (t.sectionAll) return t.section === SECTION.staged ? STAGED_LABEL : "Unstaged + untracked";
	if (t.section === SECTION.staged) return STAGED_LABEL;
	return t.status === "U" ? "Untracked" : "Unstaged";
}
function title(target) {
	if (target.all) return "All changes";
	if (!target.sectionAll) return target.path;
	return target.section === SECTION.staged ? "Staged Changes" : "Changes";
}
var Diff = class extends View {
	timers = [];
	closed = false;
	target = null;
	rows = [];
	width = 300;
	loadGeneration = 0;
	init(_props, cx) {
		this.closed = false;
		const value = props();
		this.target = value?.root ? props() : null;
		this.rows = [];
		this.width = 300;
		this.loadGeneration = 0;
		this.load(cx);
		this.timers.push(cx.timer.every(DIFF_VIEWER__RELOAD_INTERVAL_MS, (timerCx) => this.load(timerCx)));
		cx.spawn(async (taskCx) => {
			while (!this.closed) {
				const command = await nextCommand();
				if (this.closed) return;
				if (command === "show") {
					const sharedTarget = shared(TARGET_SHARED_KEY);
					this.target = isPresent(sharedTarget) ? sharedTarget : this.target;
					this.load(taskCx);
				}
				taskCx.notify();
			}
		});
	}
	load(cx) {
		const t = this.target;
		if (!t) return;
		const generation = ++this.loadGeneration;
		cx.spawn(async (taskCx) => {
			try {
				const lines = await loadDiff(t, exec);
				if (this.closed || this.target !== t || this.loadGeneration !== generation) return;
				this.rows = diffRows(lines);
			} catch (e) {
				if (this.target !== t || this.loadGeneration !== generation) return;
				this.rows = diffRows([`Cannot preview this diff: ${String(e)}`]);
			}
			this.width = diffWidth(this.rows);
			taskCx.notify();
		});
	}
	dismiss() {
		const mine = panes().filter((p) => p.mod === MOD && p.tab === focused()?.tab);
		if (mine.length === 1) run(PANE__COMMAND_ID.close, { pane: mine[0].pane });
	}
	empty(t) {
		return div().size_full().p(16).text_size(12).text_color(t.muted).child("Pick a file in Changes");
	}
	closeButton(t) {
		return IconButton(DIFF__CLOSE_BUTTON_ID, CLOSE_LABEL, "×", {
			t,
			size: 22,
			tooltip: CLOSE_LABEL,
			hoverFg: t.muted,
			onActivate: () => this.dismiss()
		});
	}
	header(t, target) {
		const parts = title(target).split("/"), name = parts.pop();
		const add = this.rows.filter((r) => r.kind === DIFF_ROW_KIND.added).length, del = this.rows.filter((r) => r.kind === DIFF_ROW_KIND.removed).length;
		return h_flex().h(36).flex_none().px(12).gap(8).items_center().border_b(1).border_color(t.border).child(h_flex().flex_1().min_w(0).items_center().child(div().flex_none().max_w(320).truncate().font_semibold().child(name)).child(div().ml(6).flex_1().min_w(0).truncate().text_size(11).text_color(t.muted).child(parts.join("/")))).when(add > 0, (e) => e.child(div().text_size(11).text_color(t.ansi2).child(`+${add}`))).when(del > 0, (e) => e.child(div().text_size(11).text_color(t.ansi1).child(`−${del}`))).child(div().px(6).py(1).rounded(4).border_1().border_color(t.border).text_size(10).text_color(t.muted).child(label(target))).child(this.closeButton(t));
	}
	close() {
		this.closed = true;
		for (const timer of this.timers) timer.cancel();
		this.timers = [];
	}
	render(_cx) {
		const t = diffTheme(theme()), target = this.target;
		if (!target) return this.empty(t);
		return v_flex().id(MOD).size_full().min_h(0).overflow_hidden().bg(t.background).text_color(t.foreground).text_size(13).child(this.header(t, target)).child(diffBody(t, monoFont(), this.rows, this.width));
	}
};

export { Diff as default, diffWidth };
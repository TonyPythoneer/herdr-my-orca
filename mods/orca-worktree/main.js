import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "./keyboard.js";
import { WORKTREE__BRANCH_ID_PREFIX, WORKTREE__BRANCH_LIST_ID, WORKTREE__CHECKOUT_ID_PREFIX, WORKTREE__CHECKOUT_LIST_ID, WORKTREE__ROOT_ID } from "./worktree-ids.js";
import { themeColor } from "./theme-color.js";
import { filterBranches, filterCheckouts, isBranchRow, isCheckout, selectedIndex, steppedSelectionKey } from "./composables/worktree-selection/worktree-selection.js";
import { loadWorktreeRepoState } from "./services/worktrees/repo-state.js";
import { removalBlocker, removeWorktree } from "./services/worktrees/remove.js";
import { ROOT, ago, createCheckout, loadBranchState, remoteHome, spaceOf, switchBlockerFor, switchToBranch, tilde } from "./services/worktrees/helpers.js";
import { WORKTREE_DIALOG__BRANCH_ROW_HEIGHT_PX, WORKTREE_DIALOG__CHECKOUT_ROW_HEIGHT_PX, WORKTREE_DIALOG__DETAIL_TEXT_SIZE_PX, WORKTREE_DIALOG__DISABLED_ROW_OPACITY, WORKTREE_DIALOG__EMPTY_LIST_PADDING_PX, WORKTREE_DIALOG__FILTER_INPUT_BORDER_WIDTH_PX, WORKTREE_DIALOG__FILTER_INPUT_HEIGHT_PX, WORKTREE_DIALOG__FILTER_INPUT_PADDING_X_PX, WORKTREE_DIALOG__FILTER_INPUT_RADIUS_PX, WORKTREE_DIALOG__FOOTER_GAP_PX, WORKTREE_DIALOG__FRAME_GAP_PX, WORKTREE_DIALOG__FRAME_PADDING_PX, WORKTREE_DIALOG__PATH_TEXT_SIZE_PX, WORKTREE_DIALOG__ROW_GAP_PX, WORKTREE_DIALOG__ROW_PADDING_X_PX, WORKTREE_DIALOG__ROW_RADIUS_PX, WORKTREE_DIALOG__SPINNER_FRAMES, WORKTREE_DIALOG__SPINNER_FRAME_MS, WORKTREE_DIALOG__TEXT_SIZE_PX } from "./worktree-dialog.js";
import { WORKTREE__INPUT_FOCUS_DELAY_MS, WORKTREE__REMOVAL_LISTED_FILE_LIMIT } from "./worktree-policy.js";
import { View, div } from "gpui-kit";
import { Input, InputState, Scrollbar, h_flex, v_flex } from "gpui-base";
import { agents, closeOverlay, home, panes, props, run, spaces, theme } from "herdr";

const ACTION = {
	open: "open",
	switch: "switch",
	remove: "remove"
};
const KEY = {
	escape: KEYBOARD__ESCAPE_KEY,
	enter: KEYBOARD__ENTER_KEY,
	up: "up",
	down: "down"
};
const NO_FOLDER = "This folder";
const ELLIPSIS = "…";
const ESC_CLOSE = "esc close";
const NAV_HINT = "↑↓ choose · ";
const PLACEHOLDER =                 new Map([[ACTION.open, "filter worktrees"], [ACTION.switch, "filter branches"]]);
const dialogProps = () => props();
const worktreeTheme = (colors) => ({
	popover: themeColor(colors.popover),
	accent: themeColor(colors.accent),
	input: themeColor(colors.input),
	background: themeColor(colors.background),
	foreground: themeColor(colors.foreground),
	dim: themeColor(colors.dim),
	selected: themeColor(colors.selected),
	hover: themeColor(colors.hover),
	muted: themeColor(colors.muted),
	blocked: themeColor(colors.blocked)
});
const notARepo = (folder, userHome) => `${folder ? tilde(folder, userHome) : NO_FOLDER} is not in a git repository.`;
var Worktree = class extends View {
	initialIdentity;
	on;
	userHome;
	opening;
	switching;
	text;
	list;
	branches;
	current;
	blocker;
	selected;
	input;
	inputFocused;
	handle;
	busy;
	error;
	repo;
	removal;
	folder;
	init(_props, cx) {
		this.initialIdentity = this.identity();
		this.on = this.initialIdentity.on;
		this.userHome = this.on ? null : home();
		this.opening = dialogProps()?.action === ACTION.open;
		this.switching = dialogProps()?.action === ACTION.switch;
		this.text = dialogProps()?.branch ?? "";
		this.list = void 0;
		this.branches = void 0;
		this.current = null;
		this.blocker = "";
		this.selected = null;
		this.input = InputState.new({
			value: this.text,
			placeholder: PLACEHOLDER.get(dialogProps()?.action) ?? "branch name"
		});
		this.input.on("change", (_e, eventCx) => {
			this.text = this.input.value();
			this.error = "";
			this.selected = null;
			eventCx.notify();
		});
		this.input.on("submit", (_e, eventCx) => this.go(eventCx));
		this.inputFocused = true;
		this.input.on("focus", (_e, eventCx) => {
			this.inputFocused = true;
			eventCx.notify();
		});
		this.input.on("blur", (_e, eventCx) => {
			this.inputFocused = false;
			eventCx.notify();
		});
		this.handle = cx.focus_handle();
		this.handle.focus();
		if (dialogProps()?.action !== ACTION.remove) this.input.focus();
		this.busy = false;
		this.error = "";
		this.repo = void 0;
		this.removal = void 0;
		cx.spawn((taskCx) => this.load(taskCx));
	}
	async load(cx) {
		try {
			if (this.on) this.userHome = await remoteHome(this.on);
			this.folder = this.initialIdentity.folder || this.userHome;
			await this.loadRepo();
			cx.notify();
			this.handle.focus();
			const p = dialogProps() ?? {};
			if (p.action !== ACTION.remove) cx.timer.after(100, () => this.input.focus());
			if (p.branch && p.action !== ACTION.remove) await this.work(cx);
		} catch (error) {
			this.repo = null;
			this.error = String(error);
			cx.notify();
		}
	}
	async loadRepo() {
		const state = await loadWorktreeRepoState(this.folder, this.on, {
			opening: this.opening,
			switching: this.switching,
			removing: dialogProps()?.action === ACTION.remove
		});
		this.list = state.list ?? this.list;
		if (state.repo && this.switching) await this.loadBranches(state.repo);
		this.repo = state.repo;
		this.removal = state.removal ?? this.removal;
	}
	space() {
		const p = dialogProps() ?? {};
		return spaces().find((s) => s.id === p.space) ?? (p.folder ? {
			folder: p.folder,
			machine: p.machine ?? null,
			name: ""
		} : void 0);
	}
	identity() {
		const p = dialogProps() ?? {}, all = spaces(), s = p.space ? all.find((item) => item.id === p.space) : null;
		const space = {
			folder: s?.folder ?? null,
			machine: s?.machine ?? null
		};
		return {
			spaceId: p.space ?? null,
			folder: p.folder ?? space.folder,
			spaceFolder: space.folder,
			spaceMachine: space.machine,
			on: p.machine ?? space.machine,
			active: all.find((item) => item.active)?.id ?? null
		};
	}
	close() {
		closeOverlay(props().overlay);
	}
	go(cx) {
		if (this.busy || !this.repo) return;
		if (dialogProps()?.action === ACTION.remove && !this.removalReady()) return;
		if (this.switching) return this.act(this.selectedRow(), cx);
		cx.spawn((taskCx) => this.work(taskCx));
	}
	async work(cx) {
		if (this.busy || !this.repo) return;
		this.busy = true;
		this.error = "";
		cx.notify();
		try {
			this.error = props().action === ACTION.remove ? await this.remove() : await this.create();
		} catch (error) {
			this.error = String(error);
		}
		this.busy = false;
		if (!this.error) this.close();
		cx.notify();
	}
	async create() {
		const created = await createCheckout(this.repo, this.text.trim(), this.userHome, this.on);
		if (created.error) return created.error;
		const p = props();
		run(HERDR__COMMAND_ID.spaceNew, {
			folder: created.path,
			machine: this.on ?? "",
			tab: p.tab,
			argv: p.argv
		});
		return "";
	}
	shown() {
		return filterCheckouts(this.list ?? [], this.text);
	}
	branchList() {
		return filterBranches(this.branches ?? [], this.text);
	}
	visible() {
		if (this.opening) return this.shown();
		return this.switching ? this.branchList() : [];
	}
	selectedIndex(rows) {
		return selectedIndex(rows, this.selected);
	}
	selectedRow() {
		const rows = this.visible();
		return rows[this.selectedIndex(rows)];
	}
	moveSelection(step) {
		this.selected = steppedSelectionKey(this.visible(), this.selected, step);
	}
	act(row, cx) {
		if (this.opening) {
			if (isCheckout(row)) this.open(row);
		} else if (this.switching && isBranchRow(row)) this.switchTo(row, cx);
	}
	async loadBranches(repo) {
		const state = await loadBranchState(this.folder, repo.main, this.on, this.list ?? []);
		this.current = state.current;
		this.branches = state.branches;
		this.blocker = await this.blockerNow();
	}
	async blockerNow() {
		const tabs = new Set((this.space()?.tabs ?? []).map((tab) => tab.id));
		const agentWorking = agents().some((a) => tabs.has(a.tab) && (a.status === "working" || a.status === "blocked"));
		return switchBlockerFor(this.folder, this.on, agentWorking);
	}
	async switchTo(row, cx) {
		if (!row || row.current || row.held || this.busy) return;
		this.busy = true;
		this.error = "";
		cx.notify();
		const blocker = await this.blockerNow();
		if (blocker) {
			this.busy = false;
			this.blocker = this.error = blocker;
			cx.notify();
			return;
		}
		const failure = await switchToBranch(this.folder, row.branch, this.on);
		this.busy = false;
		if (failure) this.error = failure;
		else this.close();
		cx.notify();
	}
	open(c) {
		if (!c) return;
		this.close();
		const s = spaceOf(c.path, this.list, this.on, spaces(), panes());
		if (s) run(HERDR__COMMAND_ID.spaceSelect, { id: s.id });
		else run(HERDR__COMMAND_ID.spaceNew, {
			folder: c.path,
			machine: this.on ?? ""
		});
	}
	removalReady() {
		return typeof this.removal === "object" && !removalBlocker(this.removal);
	}
	async remove() {
		if (!this.removalReady()) return "Wait until the checkout's files are checked.";
		return removeWorktree(this.repo, this.on);
	}
	handleKeyDown(e, cx) {
		if (e.key === KEY.escape) return this.close();
		if (this.opening || this.switching) {
			if (e.key === KEY.enter) this.act(this.selectedRow(), cx);
			else if ((e.key === KEY.down || e.key === KEY.up) && this.visible().length) this.moveSelection(e.key === KEY.down ? 1 : -1);
			else return;
			cx.stop_propagation();
			return cx.notify();
		}
		if (e.key === KEY.enter && dialogProps()?.action === ACTION.remove) return this.go(cx);
	}
	dialogFrame(t) {
		return v_flex().id(WORKTREE__ROOT_ID).track_focus(this.handle).on_key_down((e, cx) => this.handleKeyDown(e, cx)).size_full().p(16).gap(10).bg(t.popover).text_size(13);
	}
	filterInput(t) {
		return Input.new(this.input).h(32).px(10).items_center().rounded(6).border(1).border_color(this.inputFocused ? t.accent : t.input).bg(t.background).text_color(t.foreground);
	}
	footerRow(t, busy, text) {
		return h_flex().justify_end().text_size(11).text_color(t.dim).gap(6).when(busy, (el) => el.child(div().frames(WORKTREE_DIALOG__SPINNER_FRAMES, 90))).child(text);
	}
	rowList(t, id, rows, row, emptyText) {
		return div().relative().flex_1().min_h(0).child(v_flex().id(id).size_full().overflow_y_scroll().children(rows.map(row)).when(rows.length === 0, (el) => el.child(div().p(10).text_color(t.dim).child(emptyText)))).child(Scrollbar.vertical(id).absolute().inset_0());
	}
	openRowTitle(t, c, there) {
		return h_flex().gap(8).items_center().child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(c.branch ?? "detached")).when(c.main, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child("main checkout"))).when(Boolean(there), (el) => el.child(div().flex_none().text_size(11).text_color(t.accent).child("open"))).when(!there && c.at > 0, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(ago(c.at))));
	}
	openRow(t, c, on, there) {
		return v_flex().id(`${WORKTREE__CHECKOUT_ID_PREFIX}${encodeURIComponent(c.path)}`).flex_none().h(44).px(10).justify_center().rounded(7).cursor_pointer().when(on, (el) => el.bg(t.selected)).when(!on, (el) => el.hover((s) => s.bg(t.hover))).on_click(() => this.open(c)).child(this.openRowTitle(t, c, there)).child(div().truncate().text_size(WORKTREE_DIALOG__PATH_TEXT_SIZE_PX).text_color(t.dim).child(tilde(c.path, this.userHome ?? "")));
	}
	renderOpen(t) {
		const r = this.repo;
		const rows = this.shown();
		const all = this.list ?? [];
		const spaceList = spaces();
		const paneList = panes();
		const selectedIndex = this.selectedIndex(rows);
		const row = (c, i) => this.openRow(t, c, i === selectedIndex, spaceOf(c.path, all, this.on, spaceList, paneList));
		const count = rows.length === all.length ? `${all.length} checkouts` : `${rows.length}/${all.length} checkouts`;
		return this.dialogFrame(t).child(h_flex().child(div().flex_1().font_semibold().text_color(t.foreground).child(`Open worktree${r ? ` of ${r.name}` : ""}`)).child(div().text_size(11).text_color(t.dim).child(r ? count : ""))).when(r === void 0 || r && this.list === void 0, (el) => el.child(div().text_color(t.muted).child(ELLIPSIS))).when(r === null, (el) => el.child(div().text_color(t.muted).child(notARepo(this.folder, this.userHome ?? "")))).when(Boolean(r && this.list), (el) => el.child(this.filterInput(t)).child(this.rowList(t, WORKTREE__CHECKOUT_LIST_ID, rows, row, "No matching worktrees."))).child(h_flex().justify_end().text_size(11).text_color(t.dim).child(`${NAV_HINT}↵ open · ${ESC_CLOSE}`));
	}
	branchTag(b) {
		if (b.current) return "current";
		return b.held ? `in ${b.held.split("/").pop()}` : "";
	}
	switchRow(t, b, on) {
		const highlighted = on && !this.blocker;
		const disabled = b.current || Boolean(b.held);
		return h_flex().id(`${WORKTREE__BRANCH_ID_PREFIX}${encodeURIComponent(b.branch)}`).flex_none().h(32).px(10).gap(8).items_center().rounded(7).when(highlighted && !disabled, (el) => el.bg(t.selected)).when(!highlighted && !disabled, (el) => el.hover((s) => s.bg(t.hover))).when(disabled, (el) => el.opacity(WORKTREE_DIALOG__DISABLED_ROW_OPACITY)).when(!disabled, (el) => el.cursor_pointer().on_click((_e, cx) => void this.switchTo(b, cx))).child(div().flex_1().min_w(0).truncate().text_color(t.foreground).child(b.branch)).child(div().flex_none().text_size(11).text_color(b.current ? t.accent : t.dim).child(this.branchTag(b)));
	}
	switchDetail(r) {
		if (r === void 0) return ELLIPSIS;
		if (r === null) return notARepo(this.folder, this.userHome);
		return this.blocker || `Moves ${tilde(this.folder, this.userHome ?? "")} to the branch you pick.`;
	}
	branchesLoading(r) {
		return r === void 0 || Boolean(r && this.branches === void 0);
	}
	switchTarget(r) {
		return this.space()?.name || r?.name || "this checkout";
	}
	switchFooterText() {
		if (this.busy) return `switching${ELLIPSIS}`;
		return this.blocker ? ESC_CLOSE : `${NAV_HINT}↵ checkout · ${ESC_CLOSE}`;
	}
	renderSwitch(t) {
		const r = this.repo;
		const rows = this.blocker ? [] : this.branchList();
		const all = this.branches ?? [];
		const count = rows.length === all.length ? `${all.length} branches` : `${rows.length}/${all.length} branches`;
		const selectedIndex = this.selectedIndex(rows);
		const row = (b, i) => this.switchRow(t, b, i === selectedIndex);
		const name = this.switchTarget(r);
		const detail = this.switchDetail(r);
		return this.dialogFrame(t).child(h_flex().child(div().flex_1().font_semibold().text_color(t.foreground).child(`Checkout branch in ${name}`)).child(div().text_size(11).text_color(t.dim).child(this.blocker ? "" : count))).when(this.branchesLoading(r), (el) => el.child(div().text_color(t.muted).child(ELLIPSIS))).when(Boolean(r) && this.branches !== void 0, (el) => el.child(div().text_color(this.blocker ? t.blocked : t.muted).child(detail))).when(Boolean(r && this.branches && !this.blocker), (el) => el.child(this.filterInput(t)).child(this.rowList(t, WORKTREE__BRANCH_LIST_ID, rows, row, "No matching branches."))).when(Boolean(this.error) && this.error !== this.blocker, (el) => el.child(div().text_color(t.blocked).child(this.error))).child(div().flex_1()).child(this.footerRow(t, this.busy, this.switchFooterText()));
	}
	removalFiles() {
		if (typeof this.removal !== "object") return [];
		const files = this.removal.changed.length ? this.removal.changed : this.removal.ignored;
		const shown = files.slice(0, 8);
		const more = files.length - shown.length;
		return more > 0 ? [...shown, `and ${more} more`] : shown;
	}
	removalDetail(r) {
		if (r === void 0) return ELLIPSIS;
		if (r === null) return notARepo(this.folder, this.userHome);
		if (this.removal === void 0) return ELLIPSIS;
		if (typeof this.removal === "string") return this.removal;
		const blocker = removalBlocker(this.removal);
		if (blocker) return blocker;
		const where = tilde(r.top, this.userHome ?? "");
		return this.removal.ignored.length ? `Removes ${where}. Git will also delete these ignored files:` : `Removes ${where}. The branch is kept.`;
	}
	newDetail(remove, r) {
		if (remove) return this.removalDetail(r);
		if (r === void 0) return ELLIPSIS;
		if (r === null) return notARepo(this.folder, this.userHome);
		return `A new space on a checkout in ${tilde(ROOT(this.userHome), this.userHome)}/${r.name}/. A branch that exists is checked out; a new one starts from here.`;
	}
	newFooterText(remove, blocked) {
		if (this.busy) return "working…";
		if (blocked) return ESC_CLOSE;
		return remove ? "↵ remove · esc cancel" : "↵ create · esc cancel";
	}
	render(_cx) {
		const t = worktreeTheme(theme());
		if (this.opening) return this.renderOpen(t);
		if (this.switching) return this.renderSwitch(t);
		const remove = dialogProps()?.action === ACTION.remove;
		const s = this.space();
		const r = this.repo;
		const title = remove ? `Remove worktree ${s?.name ?? ""}?` : `New worktree${r ? ` of ${r.name}` : ""}`;
		const detail = this.newDetail(remove, r);
		const blocked = remove ? !this.removalReady() : !r;
		return this.dialogFrame(t).child(div().font_semibold().text_color(t.foreground).child(title)).child(div().text_color(t.muted).child(detail)).when(remove, (el) => this.removalFiles().reduce((list, file) => list.child(div().text_size(11).text_color(t.dim).truncate().child(file)), el)).when(!remove && !blocked, (el) => el.child(this.filterInput(t))).when(Boolean(this.error), (el) => el.child(div().text_color(t.blocked).child(this.error))).child(div().flex_1()).child(this.footerRow(t, this.busy, this.newFooterText(remove, blocked)));
	}
};

export { Worktree as default };

import { PANE__COMMAND_ID } from "./pane-commands.js";
import { MOD__ORCA_CHANGES_ID, MOD__ORCA_FILES_ID } from "./mod-ids.js";
import { SPLIT_MENU__CLOSE_SPLIT_PANE_ID, SPLIT_MENU__ROOT_ID, SPLIT_MENU__SPLIT_DOWN_WITH_FILE_BROWSER_ID, SPLIT_MENU__SPLIT_DOWN_WITH_GIT_CHANGES_ID, SPLIT_MENU__SPLIT_IN_FOLDER_DOWN_ID, SPLIT_MENU__SPLIT_IN_FOLDER_RIGHT_ID, SPLIT_MENU__SPLIT_RIGHT_WITH_FILE_BROWSER_ID, SPLIT_MENU__SPLIT_RIGHT_WITH_GIT_CHANGES_ID, SPLIT_MENU__SPLIT_TERMINAL_DOWN_ID, SPLIT_MENU__SPLIT_TERMINAL_LEFT_ID, SPLIT_MENU__SPLIT_TERMINAL_RIGHT_ID, SPLIT_MENU__SPLIT_TERMINAL_UP_ID, SPLIT_MENU__TOGGLE_PANE_EXPANSION_ID } from "./split-menu-ids.js";
import { SPLIT_MENU__HEADER_HINT_TEXT_SIZE_PX, SPLIT_MENU__HEADER_LABEL_TEXT_SIZE_PX, SPLIT_MENU__HEADER_PADDING_BOTTOM_PX, SPLIT_MENU__HEADER_PADDING_TOP_PX, SPLIT_MENU__HEADER_PADDING_X_PX, SPLIT_MENU__ICON_SIZE_PX, SPLIT_MENU__ROOT_PADDING_PX, SPLIT_MENU__ROOT_TEXT_SIZE_PX, SPLIT_MENU__ROW_GAP_PX, SPLIT_MENU__ROW_HEIGHT_PX, SPLIT_MENU__ROW_LINE_HEIGHT_PX, SPLIT_MENU__ROW_PADDING_X_PX, SPLIT_MENU__ROW_RADIUS_PX, SPLIT_MENU__SEPARATOR_HEIGHT_PX, SPLIT_MENU__SEPARATOR_MARGIN_X_PX, SPLIT_MENU__SEPARATOR_MARGIN_Y_PX, SPLIT_MENU__SHORTCUT_PADDING_LEFT_PX, SPLIT_MENU__SHORTCUT_TEXT_SIZE_PX } from "./split-menu-layout.js";
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, panes, pickFolder, props, run, theme } from "herdr";

                                                 
function destructiveColor() {
	return theme().appearance === "dark" ? "#ff6568" : "#e40014";
}
function resolveFocusedPane() {
	const p = props();
	const allPanes = panes() ?? [];
	if (p?.target?.pane) {
		const target = allPanes.find((x) => x.pane === p.target?.pane);
		if (target) return target;
	}
	return allPanes.find((x) => x.focused) ?? allPanes[0];
}
const SPLIT_ROWS = [
	{
		id: "split-right",
		uiId: SPLIT_MENU__SPLIT_TERMINAL_RIGHT_ID,
		label: "Split Terminal Right",
		icon: "panel-right-close.svg",
		shortcut: "1",
		keys: ["1", "r"],
		section: "terminal",
		direction: "right"
	},
	{
		id: "split-left",
		uiId: SPLIT_MENU__SPLIT_TERMINAL_LEFT_ID,
		label: "Split Terminal Left",
		icon: "arrow-left.svg",
		shortcut: "2",
		keys: ["2", "l"],
		section: "terminal",
		direction: "right",
		swap: "left"
	},
	{
		id: "split-down",
		uiId: SPLIT_MENU__SPLIT_TERMINAL_DOWN_ID,
		label: "Split Terminal Down",
		icon: "panel-bottom-close.svg",
		shortcut: "3",
		keys: ["3", "d"],
		section: "terminal",
		direction: "down"
	},
	{
		id: "split-up",
		uiId: SPLIT_MENU__SPLIT_TERMINAL_UP_ID,
		label: "Split Terminal Up",
		icon: "arrow-up.svg",
		shortcut: "4",
		keys: ["4", "u"],
		section: "terminal",
		direction: "down",
		swap: "up"
	},
	{
		id: "split-right-files",
		uiId: SPLIT_MENU__SPLIT_RIGHT_WITH_FILE_BROWSER_ID,
		label: "Split Right with File Browser",
		icon: "file-text.svg",
		shortcut: "F",
		keys: ["f"],
		section: "mods",
		direction: "right",
		mod: MOD__ORCA_FILES_ID
	},
	{
		id: "split-down-files",
		uiId: SPLIT_MENU__SPLIT_DOWN_WITH_FILE_BROWSER_ID,
		label: "Split Down with File Browser",
		icon: "file-text.svg",
		shortcut: "⇧F",
		keys: ["shift+f"],
		section: "mods",
		direction: "down",
		mod: MOD__ORCA_FILES_ID
	},
	{
		id: "split-right-changes",
		uiId: SPLIT_MENU__SPLIT_RIGHT_WITH_GIT_CHANGES_ID,
		label: "Split Right with Git Changes",
		icon: "git-branch.svg",
		shortcut: "C",
		keys: ["c"],
		section: "mods",
		direction: "right",
		mod: MOD__ORCA_CHANGES_ID
	},
	{
		id: "split-down-changes",
		uiId: SPLIT_MENU__SPLIT_DOWN_WITH_GIT_CHANGES_ID,
		label: "Split Down with Git Changes",
		icon: "git-branch.svg",
		shortcut: "⇧C",
		keys: ["shift+c"],
		section: "mods",
		direction: "down",
		mod: MOD__ORCA_CHANGES_ID
	}
];
const FOLDER_ROWS = [{
	id: "split-folder-right",
	uiId: SPLIT_MENU__SPLIT_IN_FOLDER_RIGHT_ID,
	label: "Split in Folder… (Right)",
	icon: "folder.svg",
	shortcut: "O",
	keys: ["7", "o"],
	section: "folder",
	direction: "right"
}, {
	id: "split-folder-down",
	uiId: SPLIT_MENU__SPLIT_IN_FOLDER_DOWN_ID,
	label: "Split in Folder… (Down)",
	icon: "folder.svg",
	shortcut: "⇧O",
	keys: ["8", "shift+o"],
	section: "folder",
	direction: "down"
}];
function splitRow(spec, focusedPane) {
	const { direction, swap, mod, ...row } = spec;
	return {
		...row,
		action: (_cx, overlay) => {
			closeOverlay(overlay);
			if (swap && !focusedPane?.pane) return;
			run(PANE__COMMAND_ID.split, {
				direction,
				pane: focusedPane?.pane,
				...mod ? { mod } : {}
			});
			if (swap) run(PANE__COMMAND_ID.swap, {
				pane: focusedPane?.pane,
				direction
			});
		}
	};
}
function folderRow(spec, focusedPane) {
	const { direction, ...row } = spec;
	return {
		...row,
		action: (cx, overlay) => {
			const pane = focusedPane?.pane;
			closeOverlay(overlay);
			cx.spawn(async () => {
				const picked = await pickFolder({ prompt: `Choose folder for split terminal (${direction})` });
				if (picked) run(PANE__COMMAND_ID.split, {
					direction,
					pane,
					folder: picked
				});
			});
		}
	};
}
function paneRows(focusedPane, tabPanes) {
	return [{
		id: "zoom-pane",
		uiId: SPLIT_MENU__TOGGLE_PANE_EXPANSION_ID,
		label: "Toggle Expand / Collapse Pane",
		icon: focusedPane?.zoomed ? "minimize-2.svg" : "maximize-2.svg",
		shortcut: "Z",
		keys: ["9", "z"],
		section: "panes",
		action: (_cx, overlay) => {
			closeOverlay(overlay);
			run(PANE__COMMAND_ID.zoom, { pane: focusedPane?.pane });
		}
	}, {
		id: "close-split",
		uiId: SPLIT_MENU__CLOSE_SPLIT_PANE_ID,
		label: "Close Split Pane",
		icon: "x.svg",
		shortcut: "X",
		keys: ["0", "x"],
		section: "panes",
		destructive: true,
		action: (_cx, overlay) => {
			closeOverlay(overlay);
			for (const p of tabPanes) if (p.pane !== focusedPane?.pane) run(PANE__COMMAND_ID.close, { pane: p.pane });
		}
	}];
}
const CURSOR_KEYS = {
	down: (at, count) => (at + 1) % count,
	up: (at, count) => (at + count - 1) % count,
	home: () => 0,
	end: (_at, count) => count - 1
};
const SHIFT_PREFIX = "shift+";
function matchesShortcut(shortcut, e) {
	const key = e.key.toLowerCase();
	const isShift = Boolean(e.modifiers?.shift);
	if (shortcut.startsWith(SHIFT_PREFIX)) {
		const base = shortcut.slice(6);
		return isShift && key === base || e.key === base.toUpperCase();
	}
	return !isShift && key === shortcut;
}
var SplitMenu = class extends View {
	at = 0;
	handle = { focus: () => {} };
	init(_props, cx) {
		this.at = 0;
		this.handle = cx.focus_handle();
		this.handle.focus();
	}
	items() {
		const focusedPane = resolveFocusedPane();
		const allPanes = panes() ?? [];
		const tabPanes = focusedPane ? allPanes.filter((p) => p.tab === focusedPane.tab) : [];
		return [
			...SPLIT_ROWS.map((row) => splitRow(row, focusedPane)),
			...FOLDER_ROWS.map((row) => folderRow(row, focusedPane)),
			...tabPanes.length > 1 ? paneRows(focusedPane, tabPanes) : []
		];
	}
	choose(i, cx) {
		const it = this.items()[i];
		if (!it) return;
		it.action(cx, props()?.overlay);
	}
	handleKeyDown(e, cx, list) {
		if (list.length === 0) return;
		if (Object.hasOwn(CURSOR_KEYS, e.key)) {
			this.at = CURSOR_KEYS[e.key](this.at, list.length);
			cx.notify();
		} else if (e.key === "enter" || e.key === "space") this.choose(this.at, cx);
		else if (e.key === "escape") closeOverlay(props()?.overlay);
		else {
			const targetIdx = list.findIndex((it) => it.keys?.some((k) => matchesShortcut(k, e)));
			if (targetIdx === -1) return;
			this.at = targetIdx;
			cx.notify();
			this.choose(targetIdx, cx);
		}
	}
	row(list, i, { t, bad }) {
		const it = list[i];
		const prev = list[i - 1];
		const hasSeparator = prev && prev.section !== it.section;
		const isSelected = i === this.at;
		const isRed = Boolean(it.destructive);
		return v_flex().when(hasSeparator, (el) => el.child(div().mx(8).my(4).h(1).bg(t.border))).child(h_flex().id(it.uiId).h(28).px(10).gap(10).rounded(6).items_center().justify_between().line_height(`${16}px`).whitespace_nowrap().text_color(isRed ? bad : t.foreground).when(isSelected, (el) => el.bg(isRed ? `${bad}1a` : t.selected)).on_hover((hovered, cx) => {
			if (hovered && this.at !== i) {
				this.at = i;
				cx.notify();
			}
		}).on_click((_e, cx) => this.choose(i, cx)).child(svg(sharedAsset(`mods/orca-split-menu/${it.icon}`)).size(14).flex_none().text_color(isRed ? bad : t.muted)).child(div().flex_1().min_w(0).truncate().child(it.label)).child(div().pl(14).flex_none().whitespace_nowrap().text_color(t.muted).text_size(11).child(it.shortcut)));
	}
	render() {
		const t = theme();
		const list = this.items();
		if (this.at >= list.length) this.at = Math.max(0, list.length - 1);
		const look = {
			t,
			bad: destructiveColor()
		};
		return v_flex().id(SPLIT_MENU__ROOT_ID).track_focus(this.handle).w_full().min_h(0).p(6).bg(t.popover).text_size(13).on_key_down((e, cx) => this.handleKeyDown(e, cx, list)).children([h_flex().px(10).pt(4).pb(6).items_center().justify_between().child(div().text_size(11).font_semibold().text_color(t.muted).child("SPLIT TERMINAL")).child(div().text_size(10).text_color(t.muted).child("↑↓ Navigate • ↵ Select • Esc")), ...list.map((_it, i) => this.row(list, i, look))]);
	}
};
const SHARED_ASSET_PATHS = Object.freeze({
	"mods/orca-split-menu/file-text.svg": "mods/orca-assets/file-text--orca-split-menu.svg",
	"mods/orca-split-menu/folder.svg": "mods/orca-assets/folder--orca-files.svg",
	"mods/orca-split-menu/git-branch.svg": "mods/orca-assets/git-branch--orca-header.svg",
	"mods/orca-split-menu/minimize-2.svg": "mods/orca-assets/minimize-2--orca-context-menu.svg",
	"mods/orca-split-menu/panel-right-close.svg": "mods/orca-assets/panel-right-close--orca-context-menu.svg",
	"mods/orca-split-menu/x.svg": "mods/orca-assets/x--orca-context-menu.svg"
});
function sharedAsset(path) {
	return SHARED_ASSET_PATHS[path] ?? `mods/orca-assets/${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { SplitMenu as default };

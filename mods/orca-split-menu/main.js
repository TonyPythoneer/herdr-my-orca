import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, panes, pickFolder, props, run, theme } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__FILE_TEXT_SPLIT_MENU_SVG = `mods/${APP_PREFIX}-assets/file-text--split-menu.svg`;
const PRODUCT_ASSET__FOLDER_FILES_SVG = `mods/${APP_PREFIX}-assets/folder--files.svg`;
const PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG = `mods/${APP_PREFIX}-assets/git-branch--header.svg`;
const PRODUCT_ASSET__MINIMIZE_2_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/minimize-2--context-menu.svg`;
const PRODUCT_ASSET__PANEL_RIGHT_CLOSE_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/panel-right-close--context-menu.svg`;
const PRODUCT_ASSET__X_CONTEXT_MENU_SVG = `mods/${APP_PREFIX}-assets/x--context-menu.svg`;
const PRODUCT_ASSET_SOURCE__SPLIT_MENU__FILE_TEXT_SVG = `mods/${APP_PREFIX}-split-menu/file-text.svg`;
const PRODUCT_ASSET_SOURCE__SPLIT_MENU__FOLDER_SVG = `mods/${APP_PREFIX}-split-menu/folder.svg`;
const PRODUCT_ASSET_SOURCE__SPLIT_MENU__GIT_BRANCH_SVG = `mods/${APP_PREFIX}-split-menu/git-branch.svg`;
const PRODUCT_ASSET_SOURCE__SPLIT_MENU__MINIMIZE_2_SVG = `mods/${APP_PREFIX}-split-menu/minimize-2.svg`;
const PRODUCT_ASSET_SOURCE__SPLIT_MENU__PANEL_RIGHT_CLOSE_SVG = `mods/${APP_PREFIX}-split-menu/panel-right-close.svg`;
const PRODUCT_ASSET_SOURCE__SPLIT_MENU__X_SVG = `mods/${APP_PREFIX}-split-menu/x.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__SPLIT_MENU = `mods/${APP_PREFIX}-split-menu/`;

// src/config/definitions/split-menu-assets.ts
const SPLIT_MENU__SHARED_ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__SPLIT_MENU__FILE_TEXT_SVG]: PRODUCT_ASSET__FILE_TEXT_SPLIT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__SPLIT_MENU__FOLDER_SVG]: PRODUCT_ASSET__FOLDER_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__SPLIT_MENU__GIT_BRANCH_SVG]: PRODUCT_ASSET__GIT_BRANCH_HEADER_SVG,
	[PRODUCT_ASSET_SOURCE__SPLIT_MENU__MINIMIZE_2_SVG]: PRODUCT_ASSET__MINIMIZE_2_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__SPLIT_MENU__PANEL_RIGHT_CLOSE_SVG]: PRODUCT_ASSET__PANEL_RIGHT_CLOSE_CONTEXT_MENU_SVG,
	[PRODUCT_ASSET_SOURCE__SPLIT_MENU__X_SVG]: PRODUCT_ASSET__X_CONTEXT_MENU_SVG
});

// src/config/definitions/pane-commands.ts
const PANE__COMMAND_ID = {
	focus: "pane.focus",
	split: "pane.split",
	close: "pane.close",
	closeTab: "tab.close",
	zoom: "pane.zoom",
	swap: "pane.swap"
};

// src/config/definitions/mod-ids.ts
const MOD__CHANGES_ID = `${APP_PREFIX}-changes`;
const MOD__FILES_ID = `${APP_PREFIX}-files`;

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

// src/config/definitions/ui-ids/split-menu-ids.ts
const SPLIT_MENU__ROOT_ID = "split-menu--root";
const SPLIT_MENU__SPLIT_TERMINAL_RIGHT_ID = "split-menu--split-terminal-right";
const SPLIT_MENU__SPLIT_TERMINAL_LEFT_ID = "split-menu--split-terminal-left";
const SPLIT_MENU__SPLIT_TERMINAL_DOWN_ID = "split-menu--split-terminal-down";
const SPLIT_MENU__SPLIT_TERMINAL_UP_ID = "split-menu--split-terminal-up";
const SPLIT_MENU__SPLIT_RIGHT_WITH_FILE_BROWSER_ID = "split-menu--split-right-with-file-browser";
const SPLIT_MENU__SPLIT_DOWN_WITH_FILE_BROWSER_ID = "split-menu--split-down-with-file-browser";
const SPLIT_MENU__SPLIT_RIGHT_WITH_GIT_CHANGES_ID = "split-menu--split-right-with-git-changes";
const SPLIT_MENU__SPLIT_DOWN_WITH_GIT_CHANGES_ID = "split-menu--split-down-with-git-changes";
const SPLIT_MENU__SPLIT_IN_FOLDER_RIGHT_ID = "split-menu--split-in-folder-right";
const SPLIT_MENU__SPLIT_IN_FOLDER_DOWN_ID = "split-menu--split-in-folder-down";
const SPLIT_MENU__TOGGLE_PANE_EXPANSION_ID = "split-menu--toggle-pane-expansion";
const SPLIT_MENU__CLOSE_SPLIT_PANE_ID = "split-menu--close-split-pane";

// src/declarative-ui/definitions/split-menu/native-split-menu.ts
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
		mod: MOD__FILES_ID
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
		mod: MOD__FILES_ID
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
		mod: MOD__CHANGES_ID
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
		mod: MOD__CHANGES_ID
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
		}).on_click((_e, cx) => this.choose(i, cx)).child(svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__SPLIT_MENU}${it.icon}`)).size(14).flex_none().text_color(isRed ? bad : t.muted)).child(div().flex_1().min_w(0).truncate().child(it.label)).child(div().pl(14).flex_none().whitespace_nowrap().text_color(t.muted).text_size(11).child(it.shortcut)));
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
function sharedAsset(path) {
	return SPLIT_MENU__SHARED_ASSET_PATHS[path] ?? `${PRODUCT_ASSET_PREFIX__ASSETS}${path.slice(path.lastIndexOf("/") + 1)}`;
}

export { SplitMenu as default };
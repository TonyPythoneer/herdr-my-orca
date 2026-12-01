import { WELCOME_PAGE__SHARED_ASSET_PATHS } from "./config/definitions/welcome-page-assets.js";
import { PRODUCT_ASSET_PREFIX__ASSETS, PRODUCT_ASSET_PREFIX__WELCOME_PAGE } from "./config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "./config/definitions/herdr-commands.js";
import { MOD__ORCA_NEW_TAB_MENU_ID } from "./config/definitions/mod-ids.js";
import { DialogButton } from "./primitives/dialog-button.js";
import { themeColor } from "./primitives/theme-color.js";
import { WELCOME_PAGE__ADD_PROJECT_BUTTON_ID, WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID } from "./config/definitions/ui-ids/welcome-page-ids.js";
import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { keys, openOverlay, run, spaces, theme } from "herdr";

const WELCOME_PAGE_ASSET_DIR = PRODUCT_ASSET_PREFIX__WELCOME_PAGE;
const SHARED_ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;
const ACTION = {
	newSpace: HERDR__COMMAND_ID.spaceNew,
	previousSpace: "space.prev",
	nextSpace: "space.next"
};
const CREATE_WORKSPACE = "Create workspace";
const KEY_SEPARATOR = "+";
const BRAND_FOREGROUND = "#f0f0f0";
const BRAND_BACKGROUND = "#12181e";
const BRAND_BORDER = "#f0f0f033";
const KEYCAP_BACKGROUND = "#f0f0f00f";
const BUTTON_BACKGROUND = "#f0f0f012";
const BUTTON_HOVER_BACKGROUND = "#f0f0f01f";
function sharedAsset(path) {
	return WELCOME_PAGE__SHARED_ASSET_PATHS[path] ?? `${SHARED_ASSET_DIR}${path.slice(path.lastIndexOf("/") + 1)}`;
}
function welcomePageTheme(raw) {
	return {
		border: themeColor(raw.border),
		muted: themeColor(raw.muted),
		foreground: themeColor(raw.foreground),
		appBackground: themeColor(raw.canvas)
	};
}
function keyboardShortcutKey(label, t) {
	return div().flex_none().h(20).min_w(24).px(6).py(2).flex().items_center().justify_center().rounded(4).border_1().border_color(t.border).bg(KEYCAP_BACKGROUND).text_size(12).font_medium().text_color(t.muted).child(label);
}
function combo(caps, t) {
	const row = h_flex().items_center().gap(4);
	caps.forEach((k, i) => {
		if (i) row.child(div().text_size(12).text_color(t.muted).child(KEY_SEPARATOR));
		row.child(keyboardShortcutKey(k, t));
	});
	return row;
}
function keysFor(action) {
	const found = (keys() ?? []).find((b) => b.action === action);
	return found ? String(found.keys).replace(/\s*\+\s*/g, KEY_SEPARATOR).split(KEY_SEPARATOR) : [];
}
function welcomePageLogoIcon() {
	return div().size(80).flex_none().flex().items_center().justify_center().rounded(16).border_1().border_color(BRAND_BORDER).bg(BRAND_BACKGROUND).child(div().text_size(16).font_bold().text_color(BRAND_FOREGROUND).child("HERDR"));
}
function actionButton({ id, icon, label, onActivate }, t) {
	return DialogButton(id, label, {
		t,
		h: 36,
		px: 16,
		gap: 6,
		rounded: 6,
		size: 14,
		medium: true,
		border: t.border,
		bg: BUTTON_BACKGROUND,
		color: t.foreground,
		hoverBg: BUTTON_HOVER_BACKGROUND,
		icon: svg(sharedAsset(`${WELCOME_PAGE_ASSET_DIR}${icon}.svg`)).size(14).flex_none(),
		onActivate
	});
}
function actionRow(t) {
	return h_flex().items_center().justify_center().gap(10).child(actionButton({
		id: WELCOME_PAGE__ADD_PROJECT_BUTTON_ID,
		icon: "folder-plus",
		label: "Add project",
		onActivate: () => run(ACTION.newSpace)
	}, t)).child(actionButton({
		id: WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID,
		icon: "git-branch-plus",
		label: CREATE_WORKSPACE,
		onActivate: () => openOverlay({
			mod: MOD__ORCA_NEW_TAB_MENU_ID,
			kind: "popup",
			frame: "none",
			width: 288
		})
	}, t));
}
function shortcutRow(label, action, t) {
	const ks = keysFor(action);
	return h_flex().w(320).items_center().justify_between().gap(12).child(div().text_size(14).text_color(t.muted).child(label)).child(ks.length ? combo(ks, t) : div());
}
function shortcutList(t) {
	return v_flex().mt(24).gap(8).items_center().child(shortcutRow(CREATE_WORKSPACE, ACTION.newSpace, t)).child(shortcutRow("Move up workspace", ACTION.previousSpace, t)).child(shortcutRow("Move down workspace", ACTION.nextSpace, t));
}
function column(t, hasProjects) {
	return v_flex().items_center().gap(16).py(32).child(welcomePageLogoIcon()).child(div().text_size(36).font_bold().text_color(t.foreground).child("Herdr Orca")).child(div().text_size(14).text_center().text_color(t.muted).child(hasProjects ? "Select a project from the sidebar to begin." : "Add a project to get started.")).child(actionRow(t)).child(shortcutList(t));
}
var WelcomePage = class extends View {
	render() {
		const t = welcomePageTheme(theme());
		const hasProjects = (spaces() ?? []).length > 0;
		return v_flex().size_full().min_h(0).items_center().justify_center().bg(t.appBackground).child(v_flex().w(512).px(24).items_center().child(column(t, hasProjects)));
	}
};

export { actionButton, WelcomePage as default };

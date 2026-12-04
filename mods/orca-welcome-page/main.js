import { View, div, svg } from "gpui-kit";
import { Button, h_flex, v_flex } from "gpui-base";
import { keys, openOverlay, run, spaces, theme } from "herdr";

// src/config/definitions/app.ts
const APP_NAME = "Orca";
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__FOLDER_PLUS_FILES_SVG = `mods/${APP_PREFIX}-assets/folder-plus--files.svg`;
const PRODUCT_ASSET__GIT_BRANCH_PLUS_LANDING_SVG = `mods/${APP_PREFIX}-assets/git-branch-plus--landing.svg`;
const PRODUCT_ASSET_SOURCE__WELCOME_PAGE__FOLDER_PLUS_SVG = `mods/${APP_PREFIX}-welcome-page/folder-plus.svg`;
const PRODUCT_ASSET_SOURCE__WELCOME_PAGE__GIT_BRANCH_PLUS_SVG = `mods/${APP_PREFIX}-welcome-page/git-branch-plus.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_ASSET_PREFIX__WELCOME_PAGE = `mods/${APP_PREFIX}-welcome-page/`;

// src/config/definitions/welcome-page-assets.ts
const WELCOME_PAGE__SHARED_ASSET_PATHS = Object.freeze({
	[PRODUCT_ASSET_SOURCE__WELCOME_PAGE__FOLDER_PLUS_SVG]: PRODUCT_ASSET__FOLDER_PLUS_FILES_SVG,
	[PRODUCT_ASSET_SOURCE__WELCOME_PAGE__GIT_BRANCH_PLUS_SVG]: PRODUCT_ASSET__GIT_BRANCH_PLUS_LANDING_SVG
});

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

// src/config/definitions/mod-ids.ts
const MOD__NEW_TAB_MENU_ID = `${APP_PREFIX}-new-tab-menu`;

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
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

// src/config/definitions/ui-ids/welcome-page-ids.ts
const WELCOME_PAGE__ADD_PROJECT_BUTTON_ID = "welcome-page--add-project-button";
const WELCOME_PAGE__CREATE_WORKSPACE_BUTTON_ID = "welcome-page--create-workspace-button";

// src/declarative-ui/definitions/welcome-page/native-welcome-page.ts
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
			mod: MOD__NEW_TAB_MENU_ID,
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
	return v_flex().items_center().gap(16).py(32).child(welcomePageLogoIcon()).child(div().text_size(36).font_bold().text_color(t.foreground).child(`Herdr ${APP_NAME}`)).child(div().text_size(14).text_center().text_color(t.muted).child(hasProjects ? "Select a project from the sidebar to begin." : "Add a project to get started.")).child(actionRow(t)).child(shortcutList(t));
}
var WelcomePage = class extends View {
	render() {
		const t = welcomePageTheme(theme());
		const hasProjects = (spaces() ?? []).length > 0;
		return v_flex().size_full().min_h(0).items_center().justify_center().bg(t.appBackground).child(v_flex().w(512).px(24).items_center().child(column(t, hasProjects)));
	}
};

export { actionButton, WelcomePage as default };
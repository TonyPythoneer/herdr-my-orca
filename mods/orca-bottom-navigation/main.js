import { PRODUCT_ASSET_PREFIX__ASSETS, PRODUCT_ASSET_PREFIX__BOTTOM_NAVIGATION } from "./config/definitions/product-assets.js";
import { HERDR__COMMAND_ID } from "./herdr-commands.js";
import { startTaskRunner } from "./composables/bottom-navigation/scheduler.js";
import { IconButton } from "./icon-button.js";
import { themeColor } from "./theme-color.js";
import { BOTTOM_NAVIGATION__AGENTS_BUTTON_ID, BOTTOM_NAVIGATION__HELP_BUTTON_ID, BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID, BOTTOM_NAVIGATION__TASKS_BUTTON_ID } from "./bottom-navigation-ids.js";
import { LAYOUT__AGENT_SETTINGS_PAGE_ID, LAYOUT__MAIN_CONTENT_ID, LAYOUT__TASKS_PAGE_ID } from "./layout-ids.js";
import { BOTTOM_NAVIGATION__BUTTON_PX, BOTTOM_NAVIGATION__DIVIDER_PX, BOTTOM_NAVIGATION__ICON_PX, BOTTOM_NAVIGATION__RADIUS_PX, BOTTOM_NAVIGATION__SPACE_PX, BOTTOM_NAVIGATION__TEXT_PX } from "./bottom-navigation-layout.js";
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { layout, run, theme } from "herdr";

const BOTTOM_NAVIGATION_ICON_DIR = PRODUCT_ASSET_PREFIX__BOTTOM_NAVIGATION;
const SHARED_ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;
const COMMAND = {
	selectLayout: HERDR__COMMAND_ID.layoutSelect,
	agentSettings: "orca-header.agent-settings",
	settings: "app.settings",
	palette: "app.palette"
};
const SHARED_ASSET_PATHS = Object.freeze({});
function find(node, id) {
	if (node?.id === id) return node;
	for (const child of node?.children ?? []) {
		const found = find(child, id);
		if (found) return found;
	}
	return null;
}
function tint(hex, alpha) {
	const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255).toString(16).padStart(2, "0");
	return /^#[0-9a-f]{6}$/i.test(hex) ? `${hex}${a}` : hex;
}
function sharedAsset(path) {
	return SHARED_ASSET_PATHS[path] ?? `${SHARED_ASSET_DIR}${path.slice(path.lastIndexOf("/") + 1)}`;
}
var BottomNavigation = class extends View {
	stopTaskRunner;
	init(_props, cx) {
		this.stopTaskRunner = startTaskRunner(cx);
	}
	close() {
		this.stopTaskRunner?.();
		this.stopTaskRunner = void 0;
	}
	divider(t) {
		return div().w(1).h(12).flex_none().bg(tint(themeColor(t.muted), .5));
	}
	navigationButtons(t, agentsActive) {
		const row = (id, icon, label, action, active = false) => IconButton(id, label, svg(sharedAsset(`${BOTTOM_NAVIGATION_ICON_DIR}${icon}.svg`)).size(14), {
			t,
			size: 18,
			radius: 8,
			tooltip: label,
			active,
			onActivate: action
		});
		return h_flex().flex_1().items_center().justify_end().gap(8).child(row(BOTTOM_NAVIGATION__AGENTS_BUTTON_ID, "bot", "Agents", () => run(COMMAND.agentSettings), agentsActive)).child(row(BOTTOM_NAVIGATION__TASKS_BUTTON_ID, "clock", "Tasks", () => run(COMMAND.selectLayout, {
			stack: LAYOUT__MAIN_CONTENT_ID,
			child: LAYOUT__TASKS_PAGE_ID
		}))).child(row(BOTTOM_NAVIGATION__SETTINGS_BUTTON_ID, "settings", "Settings", () => run(COMMAND.settings))).child(row(BOTTOM_NAVIGATION__HELP_BUTTON_ID, "circle-help", "Help", () => run(COMMAND.palette))).child(this.divider(t));
	}
	bottomNavigation(t) {
		const agentsActive = find(layout(), LAYOUT__MAIN_CONTENT_ID)?.active === LAYOUT__AGENT_SETTINGS_PAGE_ID;
		return h_flex().size_full().items_center().bg(themeColor(t.surface)).border_t(1).border_color(themeColor(t.border)).pl(8).pr(8).text_size(12).child(this.navigationButtons(t, agentsActive));
	}
	render() {
		return this.bottomNavigation(theme());
	}
};

export { BottomNavigation as default };

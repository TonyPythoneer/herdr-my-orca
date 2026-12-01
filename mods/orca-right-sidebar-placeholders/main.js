import { MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID } from "./mod-ids.js";
import { PRODUCT_ASSET_PREFIX__ASSETS } from "./config/definitions/product-assets.js";
import { RIGHT_SIDEBAR_PLACEHOLDERS__GAP_ID_PREFIX } from "./right-sidebar-placeholders-ids.js";
import { rightSidebarFrame } from "./right-sidebar-motion.js";
import { themeColor } from "./theme-color.js";
import { RIGHT_SIDEBAR_PLACEHOLDERS__TEXT_SIZE_PX } from "./right-sidebar-placeholders-layout.js";
import { View, div, svg } from "gpui-kit";
import { v_flex } from "gpui-base";
import { props, theme } from "herdr";

const MOD_NAME = MOD__ORCA_RIGHT_SIDEBAR_PLACEHOLDERS_ID;
const ASSET_DIR = PRODUCT_ASSET_PREFIX__ASSETS;
const DEFAULT_TAB = "checks";
const GAPS = {
	workspaces: {
		icon: "workflow",
		title: "Attached worktrees",
		body: "Herdr has no folder-workspace model, so there are no attached worktrees to list. Spaces and their checkouts are in the left sidebar."
	},
	"pr-checks-tab": {
		icon: "list-checks",
		title: "PR Checks",
		body: "PR Checks read Orca's hosted-review cache. Herdr has no GitHub or GitLab integration."
	},
	checks: {
		icon: "list-checks",
		title: "Checks",
		body: "Checks read Orca's hosted-review data. Herdr has no GitHub or GitLab integration."
	},
	ports: {
		icon: "plug",
		title: "Ports",
		body: "Ports need Orca's port detection and SSH forwarding. Herdr exposes no port API."
	}
};
const ICON_ASSETS = {
	workflow: `${ASSET_DIR}workflow--${MOD_NAME}.svg`,
	"list-checks": `${ASSET_DIR}list-checks--${MOD_NAME}.svg`,
	plug: `${ASSET_DIR}plug--${MOD_NAME}.svg`
};
function gapFor(tab) {
	return GAPS[String(tab)] ?? GAPS[DEFAULT_TAB];
}
function iconAsset(icon) {
	return ICON_ASSETS[icon] ?? `${ASSET_DIR}${icon}.svg`;
}
var RightSidebarPlaceholders = class extends View {
	render() {
		return rightSidebarFrame(this.renderBody());
	}
	renderBody() {
		const t = theme();
		const tab = props()?.tab;
		const gap = gapFor(tab);
		return v_flex().id(`${RIGHT_SIDEBAR_PLACEHOLDERS__GAP_ID_PREFIX}${tab ?? DEFAULT_TAB}`).size_full().items_center().justify_center().px(16).text_color(themeColor(t.muted)).child(div().mb(12).opacity(.5).child(svg(iconAsset(gap.icon)).size(32))).child(div().text_size(14).font_medium().text_color(themeColor(t.foreground)).child(gap.title)).child(div().mt(4).max_w(260).text_size(14).text_center().child(gap.body));
	}
};

export { RightSidebarPlaceholders as default };

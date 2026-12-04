import { View, div, svg } from "gpui-kit";
import { v_flex } from "gpui-base";
import { layout, props, shared, theme } from "herdr";

// src/config/definitions/app.ts
const APP_NAME = "Orca";
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;

// src/config/definitions/ui-ids/right-sidebar-placeholders-ids.ts
const RIGHT_SIDEBAR_PLACEHOLDERS__GAP_ID_PREFIX = "right-sidebar-placeholders--gap-";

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

// src/declarative-ui/definitions/right-sidebar/native-right-sidebar-placeholders.ts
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
		body: `PR Checks read ${APP_NAME}'s hosted-review cache. Herdr has no GitHub or GitLab integration.`
	},
	checks: {
		icon: "list-checks",
		title: "Checks",
		body: `Checks read ${APP_NAME}'s hosted-review data. Herdr has no GitHub or GitLab integration.`
	},
	ports: {
		icon: "plug",
		title: "Ports",
		body: `Ports need ${APP_NAME}'s port detection and SSH forwarding. Herdr exposes no port API.`
	}
};
const ICON_ASSETS = {
	workflow: `${ASSET_DIR}workflow--right-sidebar-placeholders.svg`,
	"list-checks": `${ASSET_DIR}list-checks--right-sidebar-placeholders.svg`,
	plug: `${ASSET_DIR}plug--right-sidebar-placeholders.svg`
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
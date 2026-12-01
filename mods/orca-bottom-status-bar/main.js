import { PRODUCT_ASSET_PREFIX__ASSETS, PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR, PRODUCT_ASSET__PANELS_TOP_LEFT_SVG, PRODUCT_ASSET__REFRESH_CW_SVG, PRODUCT_ASSET__TRIANGLE_ALERT_SVG } from "./config/definitions/product-assets.js";
import { BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS } from "./bottom-status-bar-assets.js";
import { BOTTOM_STATUS_BAR__APP_UPDATE_READY_SEGMENT_ID, BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID, BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID, BOTTOM_STATUS_BAR__FLOATING_WORKSPACE_TRIGGER_ID, BOTTOM_STATUS_BAR__HOSTS_SEGMENT_ID, BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID } from "./bottom-status-bar-ids.js";
import { themeColor } from "./theme-color.js";
import { BOTTOM_STATUS_BAR__GAP_PX, BOTTOM_STATUS_BAR__HEIGHT_PX, BOTTOM_STATUS_BAR__PADDING_RIGHT_PX, BOTTOM_STATUS_BAR__TEXT_SIZE_PX, BOTTOM_STATUS_BAR__TOP_BORDER_PX, FLOATING_WORKSPACE_ATTENTION_BADGE__COLOR, FLOATING_WORKSPACE_ATTENTION_BADGE__RIGHT_PX, FLOATING_WORKSPACE_ATTENTION_BADGE__SIZE_PX, FLOATING_WORKSPACE_ATTENTION_BADGE__TOP_PX, FLOATING_WORKSPACE_TRIGGER__ICON_SIZE_PX, FLOATING_WORKSPACE_TRIGGER__RADIUS_PX, FLOATING_WORKSPACE_TRIGGER__SIZE_PX, INTERACTIVE_CONTROL__HOVER_COLOR, MAINTENANCE_GROUP__GAP_PX, MAINTENANCE_SEGMENT__GAP_PX, MAINTENANCE_SEGMENT__ICON_SIZE_PX, MAINTENANCE_SEGMENT__PADDING_X_PX, MAINTENANCE_SEGMENT__PADDING_Y_PX, MAINTENANCE_SEGMENT__RADIUS_PX, MAINTENANCE_SEGMENT__TEXT_SIZE_PX, PROVIDER_LOGO_ICON__IMAGE_RADIUS_PX, PROVIDER_LOGO_ICON__INITIAL_TEXT_SIZE_PX, PROVIDER_LOGO_ICON__SIZE_PX, REFRESH_USAGE_BUTTON__ICON_SIZE_PX, REFRESH_USAGE_BUTTON__PADDING_X_PX, REFRESH_USAGE_BUTTON__PADDING_Y_PX, REFRESH_USAGE_BUTTON__RADIUS_PX, USAGE_BAR__HEIGHT_PX, USAGE_BAR__SEGMENT_COUNT, USAGE_BAR__SEGMENT_GAP_PX, USAGE_BAR__SEGMENT_RADIUS_PX, USAGE_BAR__WIDTH_PX, USAGE_CHIP__GAP_PX, USAGE_CLUSTER__GAP_PX, USAGE_CLUSTER__ITEM_GAP_PX, USAGE_CLUSTER__PADDING_X_PX, USAGE_CLUSTER__PADDING_Y_PX, USAGE_CLUSTER__RADIUS_PX, USAGE_CLUSTER__TEXT_SIZE_PX, USAGE_DETAIL_CHIP__GAP_PX, USAGE_DETAIL_CHIP__PART_GAP_PX, USAGE_DETAIL_PART__GAP_PX, USAGE_ERROR_CHIP__GAP_PX, USAGE_ERROR_CHIP__ICON_SIZE_PX, USAGE_ERROR_CHIP__TEXT_SIZE_PX, USAGE_PENDING_CHIP__GAP_PX, USAGE_PERCENT_BADGE__BACKGROUND_COLOR, USAGE_PERCENT_BADGE__LINE_HEIGHT_RATIO, USAGE_PERCENT_BADGE__PADDING_X_PX, USAGE_PERCENT_BADGE__PADDING_Y_PX, USAGE_PERCENT_BADGE__TEXT_COLOR } from "./bottom-status-bar-layout.js";
import { SPINNER__PERIOD_MS } from "./ui-settings.js";
import { STATUS_BAR_PROVIDER_LOGO_ICONS } from "./config/definitions/status-bar-provider-logo-icons.js";
import { StatusUsageCoordinator } from "./composables/bottom-status-bar/status-polling.js";
import { WorktreeFollow } from "./composables/bottom-status-bar/worktree-follow.js";
import { formatBucketChipLabel, getTightestUsageBucket } from "./services/usage/usage.js";
import { formatUsageDetailParts, visibleUsageReadings } from "./services/usage/usage-sources.js";
import { View, div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { keys, machines, run, shared, theme, updates } from "herdr";

const letterFor = (provider) => (provider.trim()[0] ?? "?").toUpperCase();
function sharedAsset(path) {
	return BOTTOM_STATUS_BAR__SHARED_ASSET_PATHS[path] ?? `${"mods/orca-assets/"}${path.slice(path.lastIndexOf("/") + 1)}`;
}
function hostSummary() {
	const hosts = (machines() ?? []).filter((machine) => machine.name !== null);
	return {
		connected: hosts.filter((machine) => machine.layout === "ready").length,
		known: hosts.length > 0 && !hosts.some((machine) => machine.layout === "loading")
	};
}
function statusTheme() {
	const t = theme();
	return {
		surface: themeColor(t.surface),
		border: themeColor(t.border),
		raised: themeColor(t.raised),
		hover: themeColor(t.hover),
		foreground: themeColor(t.foreground),
		muted: themeColor(t.muted),
		blocked: themeColor(t.blocked),
		done: themeColor(t.done)
	};
}
function maintenanceSegment(t, id, iconName, label, opts = {}) {
	return h_flex().id(id).gap(5).px(3).py(2).rounded(3).items_center().text_size(9).text_color(opts.muted ? t.muted : t.foreground).when(Boolean(opts.on), (el) => el.role("button").accessibility_label(label).tooltip(label).cursor_pointer().hover((s) => s.bg(INTERACTIVE_CONTROL__HOVER_COLOR).text_color(t.foreground)).on_click(() => opts.on?.())).child(svg(iconName === "refresh-cw" ? PRODUCT_ASSET__REFRESH_CW_SVG : sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${iconName}.svg`)).size(10).flex_none().text_color(opts.iconColor ?? t.muted).when(Boolean(opts.spin), (el) => el.spin(SPINNER__PERIOD_MS))).child(label);
}
const openSettings = (section) => () => run("app.settings", { section });
function hostsSegment(t, hosts) {
	return maintenanceSegment(t, BOTTOM_STATUS_BAR__HOSTS_SEGMENT_ID, "server", `${hosts.connected} host${hosts.connected === 1 ? "" : "s"}`, {
		muted: true,
		on: openSettings("machines")
	});
}
function floatingWorkspaceTrigger(t) {
	const floatOpen = shared("orca-floating-workspace.open") === true;
	const floatAttention = !floatOpen && shared("orca-floating-workspace.attention") === true;
	const floatLabel = floatOpen ? "Minimize Floating Workspace" : "Show Floating Workspace";
	const floatChord = (keys() ?? []).find((k) => k.action === "orca-floating-workspace.toggle")?.keys ?? "";
	return div().id(BOTTOM_STATUS_BAR__FLOATING_WORKSPACE_TRIGGER_ID).relative().size(17).flex_none().flex().items_center().justify_center().rounded(3).border_1().border_color(t.border).bg(t.raised).text_color(t.foreground).cursor_pointer().hover((s) => s.bg(t.hover).text_color(t.foreground)).role("button").accessibility_label(floatAttention ? `${floatLabel}, new activity` : floatLabel).tooltip(floatChord ? `${floatLabel} (${floatChord})` : floatLabel).on_click(() => run("orca-floating-workspace.toggle")).child(svg(PRODUCT_ASSET__PANELS_TOP_LEFT_SVG).size(14).flex_none()).when(floatAttention, (el) => el.child(div().absolute().top(2).right(2).size(5).rounded_full().flex_none().bg(FLOATING_WORKSPACE_ATTENTION_BADGE__COLOR).border_1().border_color(t.raised)));
}
function providerLogoIcon(t, provider, size) {
	const m = STATUS_BAR_PROVIDER_LOGO_ICONS[provider];
	if (m?.image) return image(sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${m.path}`)).w(size).h(size).flex_none().rounded(2);
	if (m) return svg(sharedAsset(`${PRODUCT_ASSET_PREFIX__BOTTOM_STATUS_BAR}${m.path}`)).size(size).flex_none();
	return div().size(size).flex_none().flex().items_center().justify_center().text_size(9).text_color(t.muted).child(letterFor(provider));
}
const usageBar = (t, usedPercent) => {
	const segmentPercent = 100 / 5;
	return h_flex().w(80).h(5).flex_none().gap(2).children(Array.from({ length: 5 }, (_, i) => div().flex_1().h(5).rounded(2).bg(t.raised).child(div().h(5).rounded(2).bg(t.foreground).w(`${Math.min(100, Math.max(0, (usedPercent - i * segmentPercent) * (100 / segmentPercent)))}%`))));
};
function detailPart([pct, rest]) {
	const badge = pct === null ? [] : [div().px(5).py(1).line_height(USAGE_PERCENT_BADGE__LINE_HEIGHT_RATIO).rounded_full().bg(USAGE_PERCENT_BADGE__BACKGROUND_COLOR).text_color(USAGE_PERCENT_BADGE__TEXT_COLOR).child(pct)];
	return h_flex().gap(4).items_center().children(badge).child(div().child(rest));
}
function usageDetailChip(t, reading) {
	const first = reading.buckets[0];
	const parts = formatUsageDetailParts(reading);
	return h_flex().gap(7).items_center().child(providerLogoIcon(t, reading.provider, 11)).children(first ? [usageBar(t, first.usedPercent)] : []).child(h_flex().gap(5).items_center().text_color(t.foreground).children(parts.flatMap((x, i) => i ? [div().text_color(t.muted).child("·"), detailPart(x)] : [detailPart(x)])));
}
function usageChip(t, reading) {
	if (reading.detail) {
		const view = usageDetailChip(t, reading);
		return reading.tooltip ? view.tooltip(reading.tooltip) : view;
	}
	const tightest = reading.status === "ok" ? getTightestUsageBucket(reading.buckets) : null;
	if (tightest) return h_flex().gap(5).items_center().child(providerLogoIcon(t, reading.provider, 11)).child(div().text_color(t.foreground).child(`${tightest.usedPercent}% ${formatBucketChipLabel(tightest)}`));
	return h_flex().gap(3).items_center().text_color(t.muted).child(providerLogoIcon(t, reading.provider, 11)).child(svg(PRODUCT_ASSET__TRIANGLE_ALERT_SVG).size(9).flex_none().text_color(t.muted)).child(div().text_size(11).child(reading.label));
}
var BottomStatusBar = class extends View {
	usage = new StatusUsageCoordinator();
	worktreeFollow = new WorktreeFollow();
	init(_props, cx) {
		this.usage.start(cx, (jobCx) => this.worktreeFollow.start(jobCx));
	}
	close() {
		this.usage.stop();
		this.worktreeFollow.stop();
	}
	render() {
		const t = statusTheme();
		const readings = this.usage.readings;
		const drawn = visibleUsageReadings(readings, this.usage.gatewayUsage);
		return h_flex().w_full().h(20).min_h(20).flex_none().pl(0).pr(10).gap(13).items_center().bg(t.surface).border_t(1).border_color(t.border).text_size(10).text_color(t.foreground).child(this.usageCluster(t, readings, drawn)).child(this.maintenanceGroup(t));
	}
	usageCluster(t, readings, drawn) {
		return h_flex().flex_1().min_w(0).items_center().gap(10).child(h_flex().gap(10).items_center().px(3).py(2).rounded(3).text_size(9).role("button").cursor_pointer().hover((s) => s.bg(INTERACTIVE_CONTROL__HOVER_COLOR)).when(drawn.length > 0 || readings === null, (el) => el.child(div().text_color(t.muted).child("Used"))).when(readings === null, (el) => el.children(["antigravity", "omp"].map((p) => h_flex().gap(5).items_center().text_color(t.muted).child(providerLogoIcon(t, p, 11)).child(div().child("···"))))).children(drawn.map((reading) => usageChip(t, reading)))).child(this.refreshUsageButton(t));
	}
	refreshUsageButton(t) {
		return h_flex().id(BOTTOM_STATUS_BAR__REFRESH_USAGE_BUTTON_ID).px(REFRESH_USAGE_BUTTON__PADDING_X_PX).py(2).rounded(3).items_center().justify_center().role("button").accessibility_label("Refresh rate limits").tooltip("Refresh usage data").cursor_pointer().hover((s) => s.bg(INTERACTIVE_CONTROL__HOVER_COLOR)).on_click((_event, clickCx) => this.usage.refreshUsage(clickCx, true)).child(svg(PRODUCT_ASSET__REFRESH_CW_SVG).size(9).flex_none().text_color(t.muted).when(this.usage.isRefreshing, (el) => el.spin(SPINNER__PERIOD_MS).text_color(t.foreground)));
	}
	maintenanceGroup(t) {
		const up = updates();
		const hosts = hostSummary();
		return h_flex().gap(10).items_center().when(up.core.updating, (el) => el.child(maintenanceSegment(t, BOTTOM_STATUS_BAR__CORE_UPDATING_SEGMENT_ID, "refresh-cw", "Updating", {
			spin: true,
			on: openSettings("updates")
		}))).when(!up.core.updating && Boolean(up.core.error), (el) => el.child(maintenanceSegment(t, BOTTOM_STATUS_BAR__CORE_UPDATE_FAILED_SEGMENT_ID, "alert-circle", "1 server update failed", {
			iconColor: t.blocked,
			on: openSettings("updates")
		}))).when(Boolean(up.app.ready), (el) => el.child(maintenanceSegment(t, BOTTOM_STATUS_BAR__APP_UPDATE_READY_SEGMENT_ID, "circle-check", "Update ready", {
			iconColor: t.done,
			on: openSettings("updates")
		}))).when(hosts.known, (el) => el.child(hostsSegment(t, hosts))).child(floatingWorkspaceTrigger(t));
	}
};

export { BottomStatusBar as default };

import { SOURCE_CONTROL__COMMIT_ACTIONS_BORDER_RADIUS_PX, SOURCE_CONTROL__COMMIT_ACTIONS_GAP_PX, SOURCE_CONTROL__COMMIT_ACTIONS_TOP_MARGIN_PX, SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_WIDTH_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_BORDER_RADIUS_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_GAP_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_BORDER_RADIUS_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_GAP_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_HEIGHT_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_PADDING_X_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_TEXT_SIZE_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_PADDING_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_SEPARATOR_HEIGHT_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_SEPARATOR_MARGIN_Y_PX, SOURCE_CONTROL__COMMIT_ACTION_MENU_TOP_MARGIN_PX, SOURCE_CONTROL__COMMIT_BUTTON_BORDER_RADIUS_PX, SOURCE_CONTROL__COMMIT_BUTTON_HEIGHT_PX, SOURCE_CONTROL__COMMIT_BUTTON_PADDING_X_PX, SOURCE_CONTROL__COMMIT_BUTTON_TEXT_SIZE_PX, SOURCE_CONTROL__COMMIT_FORM_PADDING_BOTTOM_PX, SOURCE_CONTROL__COMMIT_FORM_PADDING_X_PX, SOURCE_CONTROL__COMMIT_FORM_TOP_PADDING_PX, SOURCE_CONTROL__COMMIT_ICON_SIZE_PX, SOURCE_CONTROL__COMMIT_MESSAGE_BORDER_RADIUS_PX, SOURCE_CONTROL__COMMIT_MESSAGE_MIN_HEIGHT_PX, SOURCE_CONTROL__COMMIT_MESSAGE_PADDING_X_PX, SOURCE_CONTROL__COMMIT_MESSAGE_PADDING_Y_PX, SOURCE_CONTROL__COMMIT_MESSAGE_TEXT_SIZE_PX, SOURCE_CONTROL__COMMIT_REASON_TEXT_SIZE_PX } from "./source-control-layout.js";
import { SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_ID, SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_ID_PREFIX, SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID, SOURCE_CONTROL__COMMIT_PRIMARY_BUTTON_ID } from "./source-control-ids.js";
import { ORCA_CHANGES__COMMIT_MENU_CHEVRON_ASSET_PATH, ORCA_CHANGES__PULL_REQUEST_ASSET_PATH } from "./orca-changes-assets.js";
import { themeColor } from "./theme-color.js";
import { div, svg } from "gpui-kit";
import { Textarea, h_flex, v_flex } from "gpui-base";

                                                    
function commitForm(host, t, action, cx) {
	return v_flex().flex_none().px(12).pt(12).pb(8).child(commitBox(host, t)).child(commitActionGroup(host, t, action)).when(host.isCommitMenuOpen, (e) => e.child(commitActionMenuList(host, t, action)));
}
function commitBox(host, t) {
	return div().id(SOURCE_CONTROL__COMMIT_MESSAGE_INPUT_ID).min_h(56).rounded(6).border_1().border_color(themeColor(host.isCommitMessageFocused ? t.accent : t.input)).bg(themeColor(t.canvas)).px(8).py(6).cursor_text().on_mouse_down("left", (_e, eventCx) => eventCx.stop_propagation()).child(Textarea.new(host.input).w_full().text_size(12).text_color(themeColor(t.foreground)));
}
function commitActionGroup(host, t, action) {
	return h_flex().mt(4).gap(4).items_center().child(h_flex().rounded(6).border_1().border_color(themeColor(t.border)).items_stretch().child(commitPrimaryActionButton(host, t, action)).child(commitActionsMenuTrigger(host, t))).when(Boolean(action.reason), (e) => e.child(div().text_size(11).text_color(themeColor(t.dim)).child(action.reason)));
}
function commitPrimaryActionButton(host, t, action) {
	return div().id(SOURCE_CONTROL__COMMIT_PRIMARY_BUTTON_ID).h(24).px(12).flex().flex_none().items_center().rounded_l(5).text_size(11).text_color(themeColor(action.disabled ? t.dim : t.foreground)).when(!action.disabled, (e) => e.cursor_pointer().hover((s) => s.bg(themeColor(t.hover)))).on_click((_e, eventCx) => {
		if (!action.disabled) host.runPrimary(eventCx);
	}).child(action.label);
}
function commitActionsMenuTrigger(host, t) {
	return div().id(SOURCE_CONTROL__COMMIT_ACTIONS_TRIGGER_ID).h(24).w(22).flex().flex_none().items_center().justify_center().rounded_r(5).border_l(1).border_color(themeColor(t.border)).cursor_pointer().hover((s) => s.bg(themeColor(t.hover))).on_click((_e, eventCx) => {
		host.isCommitMenuOpen = !host.isCommitMenuOpen;
		eventCx.notify();
	}).child(svg(ORCA_CHANGES__COMMIT_MENU_CHEVRON_ASSET_PATH).size(12).text_color(themeColor(t.muted)));
}
function commitMenuSpecs(host, canCommit) {
	const unavailable = (id, label, icon) => ({
		id,
		label,
		enabled: false,
		onActivate: () => {},
		icon
	});
	const online = Boolean(host.root);
	return [
		{
			id: "commit",
			label: "Commit",
			enabled: canCommit,
			onActivate: (cx) => host.runPrimary(cx)
		},
		unavailable("commit-and-push", "Commit & Push · destination binding unavailable"),
		"separator",
		unavailable("push", "Push · destination binding unavailable"),
		unavailable("force-push", "Force Push · destination binding unavailable"),
		{
			id: "create-pr",
			label: "Create PR…",
			enabled: online,
			onActivate: (cx) => host.openCreatePrDialog(cx),
			icon: ORCA_CHANGES__PULL_REQUEST_ASSET_PATH
		},
		unavailable("push-and-create-pr", "Push & Create PR · target unavailable", ORCA_CHANGES__PULL_REQUEST_ASSET_PATH),
		{
			id: "pull",
			label: "Pull",
			enabled: online,
			onActivate: (cx) => host.runPull(cx)
		},
		unavailable("sync", "Sync · target unavailable"),
		unavailable("rebase", "Rebase · base unavailable"),
		{
			id: "fetch",
			label: "Fetch",
			enabled: online,
			onActivate: (cx) => host.runFetch(cx)
		},
		unavailable("publish", "Publish · target unavailable")
	];
}
function commitActionMenuList(host, t, action) {
	const canCommit = !action.disabled && action.kind === "commit";
	const list = v_flex().w_full().mt(4).p(4).gap(2).rounded(6).border_1().border_color(themeColor(t.border)).bg(themeColor(t.popover));
	return commitMenuSpecs(host, canCommit).reduce((menu, spec) => menu.child(spec === "separator" ? div().h(1).my(2).bg(themeColor(t.border)) : actionMenuItem(host, t, spec)), list);
}
function actionMenuItem(host, t, { id, label, enabled, onActivate, icon }) {
	return div().id(`${SOURCE_CONTROL__COMMIT_ACTION_MENU_ITEM_ID_PREFIX}${id}`).h(26).px(10).flex().items_center().gap(6).rounded(4).text_size(11).text_color(themeColor(enabled ? t.foreground : t.dim)).when(enabled, (e) => e.cursor_pointer().hover((s) => s.bg(themeColor(t.hover)))).on_click((_e, eventCx) => {
		if (!enabled) return;
		host.isCommitMenuOpen = false;
		onActivate(eventCx);
	}).when(Boolean(icon), (e) => e.child(svg(icon).size(12).text_color(themeColor(enabled ? t.muted : t.dim)))).child(label);
}

export { actionMenuItem, commitActionGroup, commitActionMenuList, commitActionsMenuTrigger, commitBox, commitForm, commitPrimaryActionButton };

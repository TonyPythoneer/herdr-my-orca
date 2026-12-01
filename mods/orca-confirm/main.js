import { KEYBOARD__ENTER_KEY, KEYBOARD__ESCAPE_KEY } from "./keyboard.js";
import { DialogButton } from "./dialog-button.js";
import { themeColor } from "./theme-color.js";
import { CONFIRM_DIALOG__ACTIONS_GAP_PX, CONFIRM_DIALOG__ACTIONS_TEXT_SIZE_PX, CONFIRM_DIALOG__BUTTON_HEIGHT_PX, CONFIRM_DIALOG__BUTTON_HOVER_OPACITY, CONFIRM_DIALOG__BUTTON_PADDING_X_PX, CONFIRM_DIALOG__HEADER_TITLE_TEXT_SIZE_PX, CONFIRM_DIALOG__HINT_TEXT_SIZE_PX, CONFIRM_DIALOG__RADIUS_PX, CONFIRM_DIALOG__ROOT_GAP_PX, CONFIRM_DIALOG__ROOT_PADDING_PX, CONFIRM_DIALOG__ROOT_TEXT_SIZE_PX } from "./confirm-dialog-layout.js";
import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, props, run, setShared, theme } from "herdr";

                                           
const ROOT_ID = "confirm";
const CANCEL_ID = "no";
const CONFIRM_ID = "yes";
const DEFAULT_TITLE = "Are you sure?";
const CANCEL_LABEL = "Cancel";
const CONFIRM_LABEL = "Confirm";
const ESCAPE_HINT = "Esc";
const readConfirm = () => props();
const readDialog = () => props() ?? {};
const dismiss = () => {
	closeOverlay(readConfirm().overlay);
};
function readTheme() {
	const t = theme();
	return {
		input: themeColor(t.input),
		raised: themeColor(t.raised),
		foreground: themeColor(t.foreground),
		solid: themeColor(t.solid),
		solid_foreground: themeColor(t.solid_foreground),
		popover: themeColor(t.popover),
		dim: themeColor(t.dim),
		muted: themeColor(t.muted)
	};
}
function dialogHeader(t, title) {
	return h_flex().items_center().child(div().flex_1().text_size(15).font_semibold().text_color(t.foreground).child(title)).child(div().text_size(11).text_color(t.dim).child(ESCAPE_HINT));
}
function dialogDescription(t, detail) {
	return div().flex_1().min_h(0).overflow_y_scrollbar().text_color(t.muted).child(detail);
}
function confirmButton(id, label, style, onActivate) {
	return DialogButton(id, label, {
		t: { foreground: style.fg },
		h: 32,
		px: 14,
		rounded: 8,
		size: 12,
		border: style.border,
		bg: style.bg,
		color: style.fg,
		hoverOpacity: CONFIRM_DIALOG__BUTTON_HOVER_OPACITY,
		onActivate
	});
}
function dialogActions(t, onCancel, onConfirm) {
	return h_flex().justify_end().gap(8).text_size(12).child(confirmButton(CANCEL_ID, CANCEL_LABEL, {
		border: t.input,
		bg: t.raised,
		fg: t.foreground
	}, onCancel)).child(confirmButton(CONFIRM_ID, CONFIRM_LABEL, {
		border: t.solid,
		bg: t.solid,
		fg: t.solid_foreground
	}, onConfirm));
}
var Confirm = class extends View {
	handle;
	init(_props, cx) {
		this.handle = cx.focus_handle();
		this.handle.focus();
	}
	yes() {
		const p = readConfirm();
		if (p.confirmShared) setShared(p.confirmShared.key, p.confirmShared.value);
		closeOverlay(p.overlay);
		run(p.command.name, p.command.args ?? {});
	}
	render(_cx) {
		const t = readTheme();
		const p = readDialog();
		return v_flex().id(ROOT_ID).track_focus(this.handle).on_key_down((e, cx) => {
			if (e.key === "enter") this.yes();
			else if (e.key === "escape") dismiss();
			else return;
			cx.stop_propagation();
		}).size_full().min_h(0).p(18).gap(12).rounded(8).bg(t.popover).text_size(13).child(dialogHeader(t, p.title ?? DEFAULT_TITLE)).child(dialogDescription(t, p.detail ?? "")).child(dialogActions(t, dismiss, () => this.yes()));
	}
};

export { confirmButton, Confirm as default };

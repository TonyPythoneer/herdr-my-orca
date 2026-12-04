import { View, div } from "gpui-kit";
import { Button, h_flex, v_flex } from "gpui-base";
import { closeOverlay, props, run, setShared, theme } from "herdr";

// src/config/system-settings/keyboard.ts
const KEYBOARD__ENTER_KEY = "enter";
const KEYBOARD__ESCAPE_KEY = "escape";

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

// src/config/ui-settings/confirm-dialog-layout.ts
const CONFIRM_DIALOG__BUTTON_HOVER_OPACITY = .88;

// src/declarative-ui/definitions/dialogs/native-confirm.ts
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
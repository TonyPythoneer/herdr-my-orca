import { PRODUCT_ASSET__ZAP_ORCA_AGENT_FLYOUT_SVG } from "./config/definitions/product-assets.js";
import { AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_GAP_PX, AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_HORIZONTAL_PADDING_PX, AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_LABEL_TEXT_SIZE_PX, AGENT_LAUNCH_OPTIONS__BOOLEAN_TOGGLE_TEXT_SIZE_PX, AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY, AGENT_LAUNCH_OPTIONS__FAST_ICON_SIZE_PX, AGENT_LAUNCH_OPTIONS__FAST_TOGGLE_WIDTH_PX, AGENT_LAUNCH_OPTIONS__TOGGLE_BORDER_RADIUS_PX, AGENT_LAUNCH_OPTIONS__TOGGLE_HEIGHT_PX } from "./agent-launch-option-toggles.js";
import { div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";

const toggleBorder = ({ on, enabled, t }) => {
	if (!enabled) return t.border;
	return on ? t.accent : t.input;
};
function fastModeButton(input) {
	const { id, on, enabled, t, onToggle } = input;
	const fg = on && enabled ? t.accent_foreground : t.foreground;
	return h_flex().id(id).w(30).h(24).justify_center().rounded(6).border_1().border_color(toggleBorder(input)).bg(on && enabled ? t.accent : t.raised).role("button").accessibility_label(`Fast: ${on ? "on" : "off"}`).when(enabled, (el) => el.cursor_pointer().on_click((_e, cx) => onToggle(cx))).when(!enabled, (el) => el.opacity(AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY)).child(svg(PRODUCT_ASSET__ZAP_ORCA_AGENT_FLYOUT_SVG).size(13).text_color(fg));
}
function booleanOptionToggle(label, input) {
	const { id, on, enabled, t, onToggle } = input;
	return h_flex().items_center().gap(6).child(div().text_size(9).text_color(t.dim).child(label)).child(h_flex().id(id).role("switch").accessibility_label(label).h(24).px(8).rounded(6).border_1().border_color(toggleBorder(input)).bg(on && enabled ? t.accent : t.raised).text_size(10).when(enabled, (el) => el.cursor_pointer().on_click((_e, cx) => onToggle(cx))).when(!enabled, (el) => el.opacity(AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY)).child(div().flex_none().text_color(on && enabled ? t.accent_foreground : t.foreground).child(on ? "ON" : "OFF")));
}

export { booleanOptionToggle, fastModeButton };

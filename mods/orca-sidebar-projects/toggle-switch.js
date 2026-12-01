import { TOGGLE_SWITCH_THUMB__CHECKED_RIGHT_OFFSET_PX, TOGGLE_SWITCH_THUMB__INSET_PX, TOGGLE_SWITCH_THUMB__SIZE_PX, TOGGLE_SWITCH_THUMB__TRANSITION_DURATION_MS, TOGGLE_SWITCH__HEIGHT_PX, TOGGLE_SWITCH__WIDTH_PX } from "./toggle-switch-geometry.js";
import { div } from "gpui-kit";

                                  
const THUMB_TRANSITION = {
	duration: 200,
	easing: "ease-out"
};
function ToggleSwitch(id, label, { t, checked, onActivate, onHoverChange }) {
	const trackColor = checked ? t.accent : t.ring;
	const thumbLeft = checked ? 27 - 11 - 4 : 2;
	const frame = div().id(id).w(27).h(17).flex().items_center().justify_center().role("switch").checked(checked).accessibility_label(label);
	return (onHoverChange === void 0 ? frame : frame.on_hover((hovered, cx) => onHoverChange(hovered, cx))).cursor_pointer().on_click(onActivate).child(div().relative().w(27).h(17).rounded_full().bg(trackColor).border_1().border_color(trackColor).hover((s) => s.border_color(t.foreground)).child(div().absolute().top(2).left(thumbLeft).size(11).rounded_full().bg(t.foreground).transition("left", THUMB_TRANSITION)));
}

export { ToggleSwitch };

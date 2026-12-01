import { SETTINGS_TOGGLE_SWITCH_THUMB__SIZE_PX, SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY, SETTINGS_TOGGLE_SWITCH__HEIGHT_PX, SETTINGS_TOGGLE_SWITCH__PADDING_PX, SETTINGS_TOGGLE_SWITCH__WIDTH_PX } from "./settings-toggle-switch-geometry.js";
import { div } from "gpui-kit";
import { h_flex } from "gpui-base";

                                           
function SettingsToggleSwitch(id, label, { t, checked, disabled = false, tooltip, onActivate }) {
	return div().id(id).w(36).h(20).flex_none().flex().items_center().p(2).rounded_full().bg(checked ? t.foreground : t.input).when(disabled, (el) => el.opacity(SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY)).when(!disabled, (el) => el.cursor_pointer()).role("switch").checked(checked).accessibility_label(label).tooltip(tooltip).when(!disabled, (el) => el.on_click(onActivate)).child(h_flex().w_full().items_center().when(checked, (el) => el.justify_end()).when(!checked, (el) => el.justify_start()).child(div().size(16).rounded_full().bg(checked ? t.background : t.muted)));
}

export { SettingsToggleSwitch };

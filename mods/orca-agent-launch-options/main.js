import { View, div, image, svg } from "gpui-kit";
import { Button, HoverCard, Input, InputState, Scrollbar, Textarea, TextareaState, h_flex, v_flex } from "gpui-base";
import { appHome, checking, closeOverlay, exec, home, props, readTextFile, run, setShared, settings, shared, spaces, theme, writeTextFile } from "herdr";

// src/config/definitions/app.ts
const APP_PREFIX = "orca";

// src/config/definitions/product-assets.ts
const PRODUCT_ASSET__BOT_SVG = `mods/${APP_PREFIX}-assets/bot.svg`;
const PRODUCT_ASSET__CIRCLE_SVG = `mods/${APP_PREFIX}-assets/circle.svg`;
const PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/eye--agent-flyout.svg`;
const PRODUCT_ASSET__EYE_OFF_SVG = `mods/${APP_PREFIX}-assets/eye-off.svg`;
const PRODUCT_ASSET__HARD_DRIVE_SVG = `mods/${APP_PREFIX}-assets/hard-drive.svg`;
const PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG = `mods/${APP_PREFIX}-assets/litellm_favicon_light_32.png`;
const PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/rotate-ccw--agent-flyout.svg`;
const PRODUCT_ASSET__SAVE_SVG = `mods/${APP_PREFIX}-assets/save.svg`;
const PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/square-terminal--agent-flyout.svg`;
const PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG = `mods/${APP_PREFIX}-assets/tip-arrow--tab-dropdown.svg`;
const PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG = `mods/${APP_PREFIX}-assets/zap--agent-flyout.svg`;
const PRODUCT_ASSET_PREFIX__ASSETS = `mods/${APP_PREFIX}-assets/`;
const PRODUCT_OUTPUT__PI_PROVIDER_SCRIPT = `mods/${APP_PREFIX}-agent-launch-options/pi-provider.js`;

// src/config/definitions/herdr-commands.ts
const HERDR__COMMAND_ID = {
	layoutSelect: "layout.select",
	layoutShow: "layout.show",
	layoutHide: "layout.hide",
	layoutResize: "layout.resize",
	tabNew: "tab.new",
	tabRename: "tab.rename",
	spaceNew: "space.new",
	spaceSelect: "space.select",
	terminalPark: "terminal.park",
	terminalOpen: "terminal.open",
	terminalKeep: "terminal.keep",
	windowMinimize: "window.minimize",
	windowMaximize: "window.maximize",
	windowClose: "window.close",
	agentFocus: "agent.focus"
};

// src/config/definitions/mod-ids.ts
const MOD__AGENT_LAUNCH_OPTIONS_ID = `${APP_PREFIX}-agent-launch-options`;
const MOD__FILES_ID = `${APP_PREFIX}-files`;
const MOD__HEADER_ID = `${APP_PREFIX}-header`;
const MOD__NEW_TAB_MENU_ID = `${APP_PREFIX}-new-tab-menu`;

// src/config/system-settings/keyboard.ts
const KEYBOARD__ESCAPE_KEY = "escape";

// src/config/definitions/ui-ids/agent-launch-options-ids.ts
const AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID = "agent-launch-options--refresh-model-list-button";
const AGENT_LAUNCH_OPTIONS__RESET_LAUNCH_DEFAULTS_BUTTON_ID = "agent-launch-options--reset-launch-defaults-button";
const AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID = "agent-launch-options--open-agent-settings-button";
const AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID = "agent-launch-options--launch-agent-button";
const AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID = "agent-launch-options--copy-launch-command-button";
const AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-launch-options--model-hover-card-trigger-";
const AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_POPUP_ID_PREFIX = "agent-launch-options--model-hover-card-popup-";
const AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-launch-options--source-hover-card-trigger-";
const AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX = "agent-launch-options--source-hover-card-popup-";
const AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-launch-options--control-hover-card-trigger-";
const AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX = "agent-launch-options--control-hover-card-popup-";
const AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID = "agent-launch-options--fast-hover-card-trigger";
const AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID = "agent-launch-options--fast-hover-card-popup";
const AGENT_LAUNCH_OPTIONS__MODEL_GROUP_SELECT_TRIGGER_ID = "agent-launch-options--model-group-select-trigger";
const AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID = "agent-launch-options--model-select-trigger";
const AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID = "agent-launch-options--effort-select-trigger";
const AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX = "agent-launch-options--option-select-trigger-";
const AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID = "agent-launch-options--model-group-list";
const AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX = "agent-launch-options--model-group-item-";
const AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_LIST_ID = "agent-launch-options--model-source-list";
const AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX = "agent-launch-options--model-source-item-";
const AGENT_LAUNCH_OPTIONS__EFFORT_LIST_ID = "agent-launch-options--effort-list";
const AGENT_LAUNCH_OPTIONS__EFFORT_ITEM_ID_PREFIX = "agent-launch-options--effort-item-";
const AGENT_LAUNCH_OPTIONS__OPTION_SELECT_LIST_ID_PREFIX = "agent-launch-options--option-select-list-";
const AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX = "agent-launch-options--option-select-item-";
const AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID = "agent-launch-options--output-style-create-new";
const AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_LIST_ID_PREFIX = "agent-launch-options--option-checkbox-list-";
const AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX = "agent-launch-options--option-checkbox-item-";
const AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX = "agent-launch-options--option-checkbox-select-all-";
const AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX = "agent-launch-options--option-checkbox-clear-";
const AGENT_LAUNCH_OPTIONS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID = "agent-launch-options--hidden-models-collapsible-panel";
const AGENT_LAUNCH_OPTIONS__ROOT_ID = "agent-launch-options--root";
const AGENT_LAUNCH_OPTIONS__LAUNCH_ACTION_BAR_ID = "agent-launch-options--launch-action-bar";
const AGENT_LAUNCH_OPTIONS__MODEL_SELECTION_ITEM_ID_PREFIX = "agent-launch-options--model-selection-item-";
const AGENT_LAUNCH_OPTIONS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX = "agent-launch-options--toggle-model-visibility-button-";
const AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX = "agent-launch-options--save-option-editor-button-";
const AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID = "agent-launch-options--fast-mode-toggle";
const AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX = "agent-launch-options--option-boolean-toggle-";
const AGENT_LAUNCH_OPTIONS__ADVANCED_ARGUMENTS_TOGGLE_ID = "agent-launch-options--advanced-arguments-toggle";
const AGENT_LAUNCH_OPTIONS__MODEL_LIST_ID = "agent-launch-options--model-list";

// src/config/definitions/ui-ids/agent-settings-ids.ts
const AGENT_SETTINGS__LAUNCH_CONFIGURATION_FORM_ID = "agent-settings--launch-configuration-form";
const AGENT_SETTINGS__REFRESH_MODEL_LIST_BUTTON_ID = "agent-settings--refresh-model-list-button";
const AGENT_SETTINGS__RESET_LAUNCH_DEFAULTS_BUTTON_ID = "agent-settings--reset-launch-defaults-button";
const AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID = "agent-settings--open-agent-settings-button";
const AGENT_SETTINGS__LAUNCH_AGENT_BUTTON_ID = "agent-settings--launch-agent-button";
const AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID = "agent-settings--copy-launch-command-button";
const AGENT_SETTINGS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-settings--model-hover-card-trigger-";
const AGENT_SETTINGS__MODEL_HOVER_CARD_POPUP_ID_PREFIX = "agent-settings--model-hover-card-popup-";
const AGENT_SETTINGS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-settings--source-hover-card-trigger-";
const AGENT_SETTINGS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX = "agent-settings--source-hover-card-popup-";
const AGENT_SETTINGS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX = "agent-settings--control-hover-card-trigger-";
const AGENT_SETTINGS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX = "agent-settings--control-hover-card-popup-";
const AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID = "agent-settings--fast-hover-card-trigger";
const AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID = "agent-settings--fast-hover-card-popup";
const AGENT_SETTINGS__MODEL_GROUP_SELECT_TRIGGER_ID = "agent-settings--model-group-select-trigger";
const AGENT_SETTINGS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID = "agent-settings--hidden-models-collapsible-panel";
const AGENT_SETTINGS__LAUNCH_ACTION_BAR_ID = "agent-settings--launch-action-bar";
const AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID = "agent-settings--model-select-trigger";
const AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID = "agent-settings--effort-select-trigger";
const AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX = "agent-settings--option-select-trigger-";
const AGENT_SETTINGS__MODEL_GROUP_LIST_ID = "agent-settings--model-group-list";
const AGENT_SETTINGS__MODEL_GROUP_ITEM_ID_PREFIX = "agent-settings--model-group-item-";
const AGENT_SETTINGS__MODEL_SOURCE_LIST_ID = "agent-settings--model-source-list";
const AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX = "agent-settings--model-source-item-";
const AGENT_SETTINGS__EFFORT_LIST_ID = "agent-settings--effort-list";
const AGENT_SETTINGS__EFFORT_ITEM_ID_PREFIX = "agent-settings--effort-item-";
const AGENT_SETTINGS__OPTION_SELECT_LIST_ID_PREFIX = "agent-settings--option-select-list-";
const AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX = "agent-settings--option-select-item-";
const AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID = "agent-settings--output-style-create-new";
const AGENT_SETTINGS__OPTION_CHECKBOX_LIST_ID_PREFIX = "agent-settings--option-checkbox-list-";
const AGENT_SETTINGS__OPTION_CHECKBOX_ITEM_ID_PREFIX = "agent-settings--option-checkbox-item-";
const AGENT_SETTINGS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX = "agent-settings--option-checkbox-select-all-";
const AGENT_SETTINGS__OPTION_CHECKBOX_CLEAR_ID_PREFIX = "agent-settings--option-checkbox-clear-";
const AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX = "agent-settings--model-selection-item-";
const AGENT_SETTINGS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX = "agent-settings--toggle-model-visibility-button-";
const AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX = "agent-settings--save-option-editor-button-";
const AGENT_SETTINGS__FAST_MODE_TOGGLE_ID = "agent-settings--fast-mode-toggle";
const AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX = "agent-settings--option-boolean-toggle-";
const AGENT_SETTINGS__ADVANCED_ARGUMENTS_TOGGLE_ID = "agent-settings--advanced-arguments-toggle";
const AGENT_SETTINGS__MODEL_LIST_ID = "agent-settings--model-list";
const AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID = "agent-settings--harness-options-root";

// src/config/ui-settings/agent-launch-option-toggles.ts
const AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY = .5;

// src/declarative-ui/definitions/agent-launch/option-toggles.ts
const toggleBorder = ({ on, enabled, t }) => {
	if (!enabled) return t.border;
	return on ? t.accent : t.input;
};
const withToggleActivation = (element, { enabled, onToggle }) => element.when(enabled, (el) => el.cursor_pointer().on_click((_e, cx) => onToggle(cx))).when(!enabled, (el) => el.opacity(AGENT_LAUNCH_OPTIONS__DISABLED_TOGGLE_OPACITY));
function fastModeButton(input) {
	const { id, on, enabled, t } = input;
	const fg = on && enabled ? t.accent_foreground : t.foreground;
	return withToggleActivation(h_flex().id(id).w(30).h(24).justify_center().rounded(6).border_1().border_color(toggleBorder(input)).bg(on && enabled ? t.accent : t.raised).role("button").accessibility_label(`Fast: ${on ? "on" : "off"}`), input).child(svg(PRODUCT_ASSET__ZAP_AGENT_FLYOUT_SVG).size(13).text_color(fg));
}
function booleanOptionToggle(label, input) {
	const { id, on, enabled, t } = input;
	return h_flex().items_center().gap(6).child(div().text_size(9).text_color(t.dim).child(label)).child(withToggleActivation(h_flex().id(id).role("switch").accessibility_label(label).h(24).px(8).rounded(6).border_1().border_color(toggleBorder(input)).bg(on && enabled ? t.accent : t.raised).text_size(10), input).child(div().flex_none().text_color(on && enabled ? t.accent_foreground : t.foreground).child(on ? "ON" : "OFF")));
}

// src/declarative-ui/definitions/agent-launch/hover-card-popup.ts
function hoverCardIds(kind, identity, isSettingsSurface) {
	switch (kind) {
		case "model": return {
			trigger: `${isSettingsSurface ? AGENT_SETTINGS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
			popup: `${isSettingsSurface ? AGENT_SETTINGS__MODEL_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_HOVER_CARD_POPUP_ID_PREFIX}${identity}`
		};
		case "source": return {
			trigger: `${isSettingsSurface ? AGENT_SETTINGS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
			popup: `${isSettingsSurface ? AGENT_SETTINGS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SOURCE_HOVER_CARD_POPUP_ID_PREFIX}${identity}`
		};
		case "control": return {
			trigger: `${isSettingsSurface ? AGENT_SETTINGS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_TRIGGER_ID_PREFIX}${identity}`,
			popup: `${isSettingsSurface ? AGENT_SETTINGS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX : AGENT_LAUNCH_OPTIONS__CONTROL_HOVER_CARD_POPUP_ID_PREFIX}${identity}`
		};
	}
}
function hoverCardPopup(label) {
	return div().relative().mt(4).pt(7).child(h_flex().min_h(30).px(10).py(4).items_center().rounded(8).border_1().border_color("#e4e4e7").bg("#f4f4f5").shadow_md().child(div().max_w(260).text_size(12).font_medium().text_color("#18181b").child(label))).child(div().absolute().top(0).left(0).right(0).flex().justify_center().child(svg(PRODUCT_ASSET__TIP_ARROW_TAB_DROPDOWN_SVG).w(14).h(8).flex_none()));
}

// src/declarative-ui/extensions/list-viewport.ts
const LIST_ITEM = {
	height: 30,
	gap: 2,
	radius: 7,
	padX: 10,
	innerGap: 8,
	text: 12
};
const FULLY_VISIBLE_ITEM_COUNT = 5;
const VISIBLE_ITEM_COUNT = FULLY_VISIBLE_ITEM_COUNT + .5;
function viewportHeight(count, rowHeight, gap = 0) {
	if (count <= 0) return 0;
	if (count <= FULLY_VISIBLE_ITEM_COUNT) return count * rowHeight + (count - 1) * gap;
	return FULLY_VISIBLE_ITEM_COUNT * (rowHeight + gap) + rowHeight / 2;
}
const scrolls = (count) => count > FULLY_VISIBLE_ITEM_COUNT;

// src/declarative-ui/native/select.ts
function SelectionListItem(id, t, horizontalMargin = 6) {
	return h_flex().id(id).h(LIST_ITEM.height).mx(horizontalMargin).px(LIST_ITEM.padX).gap(LIST_ITEM.innerGap).items_center().rounded(LIST_ITEM.radius).text_size(LIST_ITEM.text).cursor_pointer().hover((s) => s.bg(t.hover));
}
function SelectionScrollArea(id, rows, fixedHeight = false) {
	const { height, gap } = LIST_ITEM;
	const overflow = scrolls(rows.length);
	if (!overflow && !fixedHeight) return v_flex().w_full().gap(gap).children(rows);
	const viewport = div().w_full().flex_none().relative().overflow_hidden().h(viewportHeight(fixedHeight ? VISIBLE_ITEM_COUNT : rows.length, height, gap));
	if (!overflow) return viewport.child(v_flex().w_full().gap(gap).children(rows));
	return viewport.on_scroll_wheel((_e, cx) => cx.stop_propagation()).child(v_flex().id(id).w_full().absolute().inset_0().overflow_y_scroll().gap(gap).children(rows)).child(Scrollbar.vertical(id).absolute().inset_0());
}
function SelectTrigger({ id, label, value, open, onToggle, t, valueEl = null, borderColor = null, disabled = false }) {
	return h_flex().id(id).flex_1().min_w(0).h(40).px(10).gap(8).items_center().justify_between().rounded(7).border_1().border_color(borderColor ?? (open ? t.ring : t.input)).bg(t.raised).when(!disabled, (el) => el.cursor_pointer().on_click((_e, cx) => onToggle(cx))).child(v_flex().min_w(0).child(div().text_size(9).text_color(t.dim).child(label)).child(valueEl ?? div().text_size(12).text_color(t.foreground).truncate().child(value))).child(div().flex_none().text_size(11).text_color(t.muted).child("▾"));
}
function SelectList({ listId, options, current, onPick, t }) {
	return SelectionScrollArea(listId, options.map((option) => SelectionListItem(option.id, t).on_click((_e, cx) => onPick(option.value, cx)).child(div().flex_1().child(option.label)).when(option.value === current, (el) => el.child(div().text_color(t.accent).child("✓")))));
}

// src/declarative-ui/extensions/theme-color.ts
function themeColor(token) {
	return token;
}

// src/declarative-ui/extensions/selection-ui.ts
const CHECK_MARK = "✓";
function selectionMark(selected, t) {
	return div().flex_none().w(8).flex().items_center().justify_center().when(selected, (el) => el.text_color(themeColor(t.accent)).child(CHECK_MARK));
}

// src/declarative-ui/definitions/agent-launch/model-selection-item.ts
function ModelSelectionItem({ model, isSelected, isHidden, theme, onSelect, onToggleVisibility, itemIdPrefix, visibilityIdPrefix }) {
	return SelectionListItem(`${itemIdPrefix}${model.id}`, theme, 2).px(6).flex_none().on_click((_e, cx) => onSelect(cx)).child(div().flex_1().min_w(0).truncate().text_color(isHidden ? theme.muted : theme.foreground).child(model.label)).child(selectionMark(isSelected, theme)).child(div().id(`${visibilityIdPrefix}${model.id}`).flex_none().p(2).rounded(4).hover((style) => style.bg(theme.hover)).on_click((_e, cx) => {
		cx.stop_propagation();
		onToggleVisibility(cx);
	}).child(svg(isHidden ? PRODUCT_ASSET__EYE_OFF_SVG : PRODUCT_ASSET__EYE_AGENT_FLYOUT_SVG).size(14).text_color(theme.muted)));
}

// src/config/ui-settings/agent-launch-options.ts
const AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK = "#ef4444";
const AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT = "#dc2626";

// src/declarative-ui/definitions/agent-launch/model-list.ts
function modelSelectionItem(model, options) {
	const { isSettingsSurface, selectedModel, effort, hidden, hotTip, theme } = options;
	const ids = hoverCardIds("model", model.id, isSettingsSurface);
	const trigger = div().id(ids.trigger).w_full().flex_none().on_hover((hovered, cx) => options.onHoverTip(`model-${model.id}`, hovered, cx)).child(ModelSelectionItem({
		itemIdPrefix: isSettingsSurface ? AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_SELECTION_ITEM_ID_PREFIX,
		visibilityIdPrefix: isSettingsSurface ? AGENT_SETTINGS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX : AGENT_LAUNCH_OPTIONS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX,
		model,
		isSelected: selectedModel === model.id,
		isHidden: hidden.has(model.id),
		theme,
		onSelect: (cx) => options.onSelect(model, effort, cx),
		onToggleVisibility: (cx) => options.onToggleVisibility(model.id, cx)
	}));
	return HoverCard.new(ids.popup).anchor("top_center").open_delay(150).close_delay(0).trigger(trigger).content(hotTip === `model-${model.id}` ? hoverCardPopup(model.label) : div());
}
function hiddenRows(hiddenModels, options) {
	if (hiddenModels.length === 0) return [];
	const { isSettingsSurface, showHidden, theme } = options;
	return [div().id(isSettingsSurface ? AGENT_SETTINGS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID : AGENT_LAUNCH_OPTIONS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID).px(14).pt(6).text_size(11).text_color(theme.dim).cursor_pointer().on_click((_e, cx) => options.onToggleHidden(cx)).child("-- hidden --"), ...showHidden ? hiddenModels.map((model) => modelSelectionItem(model, options)) : []];
}
function modelList(options) {
	const visible = options.models.filter((model) => !options.hidden.has(model.id));
	const hiddenModels = options.models.filter((model) => options.hidden.has(model.id));
	const rows = [...visible.map((model) => modelSelectionItem(model, options)), ...hiddenRows(hiddenModels, options)];
	const refreshId = options.isSettingsSurface ? AGENT_SETTINGS__REFRESH_MODEL_LIST_BUTTON_ID : AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID;
	return v_flex().gap(2).when(options.withGroupFilter, (element) => options.withGroupFilter?.(element) ?? element).child(options.scrollArea(options.isSettingsSurface ? AGENT_SETTINGS__MODEL_LIST_ID : AGENT_LAUNCH_OPTIONS__MODEL_LIST_ID, rows, true)).child(div().id(refreshId).mx(6).px(4).h(LIST_ITEM.height).flex().items_center().text_size(11).text_color(options.theme.muted).cursor_pointer().on_click((_e, cx) => options.onRefresh(cx)).child(options.refreshing ? "Refreshing…" : "↻ Refresh list"));
}

// src/config/ui-settings/primitives/dialog-button-geometry.ts
const DIALOG_BUTTON__DISABLED_OPACITY = .4;

// src/declarative-ui/native/dialog-button.ts
function DialogButton(id, label, options) {
	const { name = label, tooltip = null, disabled = false, onActivate, icon = null } = options;
	const named = box$1(id, options).role("button").accessibility_label(name);
	const tipped = tooltip === null ? named : named.tooltip(tooltip);
	const content = icon === null ? label : div().flex().items_center().gap(options.gap ?? 6).child(icon).child(label);
	if (disabled) return tipped.opacity(DIALOG_BUTTON__DISABLED_OPACITY).child(content);
	return hoverable(tipped.cursor_pointer().on_click(onActivate), options).child(content);
}
function box$1(id, { t, h = 32, py = 0, px = 12, rounded = 6, size = 12, medium = false, bg = null, color = themeColor(t.foreground), border = null }) {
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

// src/declarative-ui/definitions/agent-launch/command-preview.ts
function copyLaunchCommandButton(t, { command, copy, isSettingsSurface, isPreviewCurrent }) {
	return DialogButton(isSettingsSurface ? AGENT_SETTINGS__COPY_LAUNCH_COMMAND_BUTTON_ID : AGENT_LAUNCH_OPTIONS__COPY_LAUNCH_COMMAND_BUTTON_ID, "Copy", {
		t: { foreground: t.foreground },
		name: "Copy command",
		h: 24,
		px: 8,
		rounded: 6,
		hoverBg: t.hover,
		onActivate: (_e, eventCx) => {
			if (isPreviewCurrent()) copy(command, eventCx);
		}
	});
}
function launchCommandPreview(t, input) {
	const { command, unavailable, previewError, herdrEnvEnabled, showOpencodeVariantNote } = input;
	return v_flex().w_full().gap(6).child(h_flex().items_center().gap(8).child(div().flex_1().font_semibold().text_color(t.foreground).child("Preview command")).when(Boolean(command), (el) => el.child(copyLaunchCommandButton(t, input)))).child(div().w_full().p(10).rounded(8).bg(t.surface).border_1().border_color(t.border).font_family(settings()?.font_family ?? "JetBrains Mono").text_size(11).text_color(command ? t.foreground : t.muted).child(command ?? previewError ?? unavailable)).when(Boolean(command), (el) => el.child(div().text_size(10).text_color(herdrEnvEnabled ? t.done : t.dim).child(herdrEnvEnabled ? "HERDR_ENV=1" : "HERDR_ENV: not set"))).when(showOpencodeVariantNote && Boolean(command), (el) => el.child(div().text_size(11).text_color(t.muted).child("OpenCode effort is stored separately as its model variant; it is not an argv flag.")));
}

// src/declarative-ui/definitions/agent-launch/provider-list.ts
function providerLogoIcon(record, t) {
	if (!record) return svg(PRODUCT_ASSET__CIRCLE_SVG).size(13).text_color(t.muted);
	const appDir = `${appHome()}/`;
	const path = String(record.iconPath ?? "");
	if (path.startsWith(appDir)) return image(path.slice(appDir.length)).w(20).h(20).rounded(4);
	return svg(PRODUCT_ASSET__HARD_DRIVE_SVG).size(14).text_color(t.muted);
}
function providerIcon(record, t, litellmEnabled) {
	return div().relative().size(24).flex_none().flex().items_center().justify_center().rounded(6).bg(t.raised).child(providerLogoIcon(record, t)).when(Boolean(record) && litellmEnabled, (el) => el.child(div().absolute().right(-3).bottom(-3).size(13).rounded_full().bg(t.surface).border_2().border_color(t.surface).flex().items_center().justify_center().tooltip("LiteLLM enabled").child(image(PRODUCT_ASSET__LITELLM_FAVICON_LIGHT_32_PNG).w(9).h(9).rounded_full())));
}

// src/config/definitions/layout-ids.ts
const LAYOUT__MAIN_CONTENT_ID = "main-content";
const LAYOUT__TERMINAL_PAGE_ID = "terminal-page";
const LAYOUT__MODEL_PROVIDERS_PAGE_ID = "model-providers-page";

// src/config/definitions/agent-launch-specs.ts
function defineAgentSpecs(specs) {
	return specs;
}
const DEFAULT_AGENTS = {
	scout: {
		description: "Research repository and documentation",
		model: "haiku",
		tools: [
			"Read",
			"Grep",
			"Glob"
		],
		prompt: "Investigate the codebase. Return concise findings. Do not modify files."
	},
	checker: {
		description: "Review significant code changes",
		model: "opus",
		tools: [
			"Read",
			"Grep",
			"Glob"
		],
		prompt: "Review changes for correctness, bugs, and risks. Do not modify files."
	}
};
const DEFAULT_AGENTS_TEXT = JSON.stringify(DEFAULT_AGENTS, null, 2);
const DEFAULT_PROMPT = `You are the primary implementation agent.

Delegate research to scout.
Write and test code yourself.
Ask checker to review significant changes.

Consult the advisor:
1. Before finalizing complex plans.
2. When the same error occurs twice.
3. Before declaring complex work complete.

Before finishing, verify the change by running checks on the edge cases that matter for it. Then reply with only: your answer, the one or two checks that best prove it, anything that failed or remains risky, and decisions only a human can make. Leave out the rest of your process.`;
const CODEX_ITEMS = [
	"plugins",
	"apps",
	"remote_plugin",
	"plugin_sharing",
	"browser_use",
	"browser_use_external",
	"computer_use",
	"image_generation",
	"in_app_browser",
	"skill_search",
	"skill_mcp_dependency_install"
].map((id) => ({
	id,
	argv: ["--disable", "{id}"]
}));
const PI_ITEMS = [
	{
		id: "extensions",
		argv: ["--no-extensions"]
	},
	{
		id: "mcp",
		argv: ["--no-mcp"]
	},
	{
		id: "skills",
		argv: ["--no-skills"]
	},
	{
		id: "prompt_templates",
		argv: ["--no-prompt-templates"]
	},
	{
		id: "themes",
		argv: ["--no-themes"]
	},
	{
		id: "context_files",
		argv: ["--no-context-files"]
	},
	{
		id: "session",
		argv: ["--no-session"]
	},
	{
		id: "offline",
		argv: ["--offline"]
	}
];
const PI_THINKING = [
	"off",
	"minimal",
	"low",
	"medium",
	"high",
	"xhigh",
	"max"
];
const SPECS = defineAgentSpecs({
	claude: {
		label: "Claude",
		command: "claude",
		models: {
			shell: `printf '%s\\n' '{"type":"control_request","request_id":"orca-agent-flyout","request":{"subtype":"initialize"}}' | claude -p --input-format stream-json --output-format stream-json --verbose`,
			parser: "claudeInitialize"
		},
		options: {
			provider: {
				type: "provider",
				label: "MODEL SOURCE"
			},
			model: {
				type: "model",
				label: "MODEL",
				argv: ["--model", "{v}"]
			},
			effort: {
				type: "effort",
				label: "EFFORT",
				argv: ["--effort", "{v}"],
				omit: [""]
			},
			fast: {
				type: "toggle",
				label: "FAST",
				argv: ["--fast-mode"],
				default: false
			},
			advisorModel: {
				type: "select",
				label: "ADVISOR",
				choices: [
					"none",
					"opus",
					"haiku",
					"fable",
					"sonnet"
				],
				default: "opus",
				argv: ["--advisor", "{v}"],
				omit: ["none"]
			},
			outputStyle: {
				type: "select",
				label: "OUTPUT STYLE",
				source: "claudeOutputStyles",
				default: "default",
				argv: ["--settings", { json: { outputStyle: "{v}" } }],
				omit: ["default"]
			},
			agents: {
				type: "editor",
				label: "Agents",
				language: "json",
				default: DEFAULT_AGENTS_TEXT,
				argv: ["--agents", "{v}"]
			},
			systemPrompt: {
				type: "editor",
				label: "Append system prompt",
				default: DEFAULT_PROMPT,
				argv: ["--append-system-prompt", "{v}"]
			}
		},
		launch: [
			"model",
			"effort",
			"fast",
			"advisorModel",
			"outputStyle",
			"agents",
			"systemPrompt"
		],
		ui: {
			sections: [{
				title: "HARNESS CLI ARGUMENTS",
				options: [
					"provider",
					"model",
					"effort",
					"fast"
				],
				gap: 4
			}, {
				title: "HARNESS CLI ADVANCED ARGUMENTS",
				options: [
					"advisorModel",
					"outputStyle",
					"agents",
					"systemPrompt"
				]
			}],
			rows: [
				["provider", "model"],
				["effort", "fast"],
				["advisorModel", "outputStyle"]
			],
			reset: true
		}
	},
	codex: {
		label: "Codex",
		command: "codex",
		models: {
			shell: "codex debug models",
			parser: "codexCatalog"
		},
		options: {
			provider: {
				type: "provider",
				label: "MODEL SOURCE"
			},
			model: {
				type: "model",
				label: "MODEL",
				argv: ["-m", "{v}"]
			},
			effort: {
				type: "effort",
				label: "EFFORT",
				argv: ["-c", "model_reasoning_effort={v}"],
				omit: ["", null]
			},
			fast: {
				type: "toggle",
				label: "FAST",
				argv: ["-c", "service_tier=\"priority\""],
				default: false
			},
			codexOff: {
				type: "checklist",
				label: "DISABLE",
				bulk: true,
				items: [...CODEX_ITEMS, {
					id: "mcp",
					expand: "codexMcp"
				}]
			}
		},
		launch: [
			"model",
			"effort",
			"fast",
			"codexOff"
		],
		ui: {
			sections: [{
				title: "HARNESS CLI ARGUMENTS",
				options: [
					"provider",
					"model",
					"effort",
					"fast"
				],
				gap: 4
			}, {
				title: "HARNESS CLI ADVANCED ARGUMENTS",
				options: ["codexOff"]
			}],
			rows: [["effort", "fast"]]
		}
	},
	opencode: {
		label: "OpenCode",
		command: "opencode",
		models: {
			shell: "opencode api GET /api/model",
			parser: "opencodeCatalog"
		},
		options: {
			provider: {
				type: "provider",
				label: "MODEL SOURCE"
			},
			model: {
				type: "model",
				label: "MODEL",
				groups: [
					{
						id: "all",
						label: "All"
					},
					{
						id: "free",
						label: "Free"
					},
					{
						id: "paid",
						label: "Paid"
					},
					{
						id: "omlx",
						label: "OMLX"
					}
				],
				group: "free"
			},
			effort: {
				type: "effort",
				label: "EFFORT"
			}
		},
		launch: ["model", "effort"],
		wrap: {
			env: { OPENCODE_CONFIG_CONTENT: { json: { model: "{model}" } } },
			suffix: ["--standalone"],
			after: "opencodeVariant"
		},
		ui: { sections: [{
			title: "HARNESS CLI ARGUMENTS",
			options: [
				"provider",
				"model",
				"effort"
			],
			gap: 4
		}] }
	},
	pi: {
		label: "Pi",
		command: "pi",
		models: {
			shell: "pi --list-models",
			parser: "piTable",
			default: "Default"
		},
		options: {
			provider: {
				type: "provider",
				label: "MODEL SOURCE"
			},
			model: {
				type: "model",
				label: "MODEL",
				argv: ["--model", "{v}"]
			},
			effort: {
				type: "effort",
				label: "THINKING",
				argv: ["--thinking", "{v}"],
				omit: [""]
			},
			off: {
				type: "checklist",
				label: "TURN OFF",
				bulk: true,
				items: PI_ITEMS
			},
			systemPrompt: {
				type: "editor",
				label: "Append system prompt",
				default: "",
				argv: ["--append-system-prompt", "{v}"]
			}
		},
		launch: [
			"model",
			"effort",
			"off",
			"systemPrompt"
		],
		ui: { sections: [{
			title: "HARNESS CLI ARGUMENTS",
			options: [
				"provider",
				"model",
				"effort"
			],
			gap: 4
		}, {
			title: "HARNESS CLI ADVANCED ARGUMENTS",
			options: ["off", "systemPrompt"]
		}] }
	}
});

// src/config/system-settings/model-provider-policy.ts
const PI__COMPACTION_RESERVE_COUNT = 16384;
const MODEL__UNKNOWN_OUTPUT_CAP_COUNT = 8192;

// src/services/model-providers/codex-provider.ts
const OMLX = "omlx";
const PROVIDER_FILE = "model-providers.json";
const LAUNCH_KEY_DIR = "launch-keys";
const LAUNCH_KEY_ERROR = "Provider key is not available for this launch.";
const KEY_FROM_LAUNCH_FILE = `key="$(cat -- "$1" 2>/dev/null)"; rm -f -- "$1"; [ -n "$key" ] || exit 1;`;
const KEY_FROM_ENV = `port="$(sed -n -e 's/^[[:space:]]*LITELLM_PORT=//p' "$1" | tail -n 1 | tr -d '\\r' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"; [ -n "$port" ] || port=4000; case "$port" in ''|*[!0-9]*) exit 1;; esac; host="$(printf %s "$3" | sed -e 's:/*$::')"; [ "$host" = "http://127.0.0.1:$port" ] || [ "$host" = "http://127.0.0.1:$port/v1" ] || exit 1; key="$(sed -n -e 's/^[[:space:]]*LITELLM_MASTER_KEY=//p' "$1" | tail -n 1 | tr -d '\\r' | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"; [ -n "$key" ] || exit 1;`;
function wrapperFor(provider, name) {
	return `${String(provider?.configPath ?? "").endsWith(".env") ? KEY_FROM_ENV : KEY_FROM_LAUNCH_FILE} export ${name}="$key"; unset key; shift 3; exec "$@"`;
}
const HOST_ERROR = "Enter a host like http://127.0.0.1:8000/v1";
function validateHost(text) {
	const host = String(text ?? "").trim().replace(/\/+$/, "");
	if (!/^https?:\/\/[^\s"'`\\]+$/i.test(host)) return { error: HOST_ERROR };
	try {
		new URL(host);
	} catch {
		return { error: HOST_ERROR };
	}
	return { host };
}
function supportsCodingModel(info) {
	if (!info || typeof info !== "object") return true;
	if (Array.isArray(info.inputModalities) && !info.inputModalities.includes("text")) return false;
	if (Array.isArray(info.outputModalities) && !info.outputModalities.includes("text")) return false;
	if (Array.isArray(info.supportedFeatures) && !info.supportedFeatures.some((feature) => feature === "tools" || feature === "tool_use")) return false;
	return true;
}
function piModelLimits(info) {
	const contextWindow = info?.contextWindow;
	if (typeof contextWindow !== "number" || !Number.isSafeInteger(contextWindow) || contextWindow <= 16384) return null;
	const reportedMaxTokens = info?.maxTokens;
	const maxTokens = typeof reportedMaxTokens === "number" && Number.isSafeInteger(reportedMaxTokens) && reportedMaxTokens > 0 ? reportedMaxTokens : Math.min(MODEL__UNKNOWN_OUTPUT_CAP_COUNT, contextWindow);
	return maxTokens <= contextWindow ? {
		contextWindow,
		maxTokens
	} : null;
}
function launchPiArgv(baseArgv, provider, model, extensionPath) {
	const argv = [...baseArgv ?? []];
	if (!provider) return argv;
	const [command, ...rest] = argv;
	const models = [...new Set([...provider.models ?? [], model].filter((id) => typeof id === "string" && id && supportsCodingModel(provider.modelInfo?.[id])))];
	const modelInfo = Object.fromEntries(models.flatMap((id) => {
		const info = provider.modelInfo && Object.hasOwn(provider.modelInfo, id) ? provider.modelInfo[id] : null;
		const limits = piModelLimits(info);
		if (!limits) return [];
		return [[id, {
			...info,
			...limits
		}]];
	}));
	return [
		"/bin/sh",
		"-c",
		wrapperFor(provider, "HERDR_PROVIDER_API_KEY"),
		"--",
		provider.configPath,
		provider.id,
		provider.host,
		"env",
		`HERDR_PI_BASE_URL=${provider.host}`,
		`HERDR_PI_MODELS=${JSON.stringify(models)}`,
		`HERDR_PI_MODEL_INFO=${JSON.stringify(modelInfo)}`,
		command,
		...rest,
		"--provider",
		"herdr",
		"--model",
		model,
		"--extension",
		extensionPath
	];
}
function launchClaudeArgv(baseArgv, provider, model) {
	const argv = [...baseArgv ?? []];
	if (!provider) return argv;
	const [command, ...rest] = argv;
	return [
		"/bin/sh",
		"-c",
		wrapperFor(provider, "ANTHROPIC_AUTH_TOKEN"),
		"--",
		provider.configPath,
		provider.id,
		provider.host,
		"env",
		`ANTHROPIC_BASE_URL=${provider.host}`,
		command,
		...rest,
		"--model",
		model
	];
}
function providerModelIds(provider, model) {
	return [...new Set([...provider.models ?? [], model].filter((id) => typeof id === "string" && id && supportsCodingModel(provider.modelInfo?.[id])))];
}
function openCodeModelLimits(info) {
	const context = info?.contextWindow;
	if (typeof context !== "number" || !Number.isSafeInteger(context) || context <= 0) return void 0;
	const reported = info?.maxTokens;
	return {
		context,
		output: Math.min(typeof reported === "number" && Number.isSafeInteger(reported) && reported > 0 ? reported : MODEL__UNKNOWN_OUTPUT_CAP_COUNT, context)
	};
}
function openCodeModelEntry(provider, id, index) {
	const limit = openCodeModelLimits(provider.modelInfo && Object.hasOwn(provider.modelInfo, id) ? provider.modelInfo[id] : {});
	return [`model-${index + 1}`, {
		name: id,
		modelID: id,
		capabilities: {
			tools: true,
			input: ["text"],
			output: ["text"]
		},
		...limit ? { limit } : {}
	}];
}
function launchOpenCodeArgv(baseArgv, provider, model) {
	const argv = [...baseArgv ?? []];
	if (!provider) return argv;
	const modelIds = providerModelIds(provider, model);
	const selected = modelIds.indexOf(model);
	const entries = Object.fromEntries(modelIds.map((id, index) => openCodeModelEntry(provider, id, index)));
	const config = {
		$schema: "https://opencode.ai/config.json",
		model: `herdr/model-${selected + 1}`,
		providers: { herdr: {
			name: provider.name,
			env: ["HERDR_PROVIDER_API_KEY"],
			package: "@opencode/ai/providers/openai-compatible",
			settings: { baseURL: provider.host },
			models: entries
		} }
	};
	return [
		"/bin/sh",
		"-c",
		wrapperFor(provider, "HERDR_PROVIDER_API_KEY"),
		"--",
		provider.configPath,
		provider.id,
		provider.host,
		"env",
		`OPENCODE_CONFIG_CONTENT=${JSON.stringify(config)}`,
		...argv.slice(2)
	];
}
const KEY_HINT_DOTS = "•".repeat(12);
const isRecord$1 = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
function launchArgv(baseArgv, provider, model) {
	const argv = [...baseArgv ?? []];
	if (!provider) return argv;
	const [command, ...rest] = argv;
	const contextWindow = provider.modelInfo?.[model]?.contextWindow;
	const contextOverride = typeof contextWindow === "number" && Number.isSafeInteger(contextWindow) && contextWindow > 0 ? ["-c", `model_context_window=${contextWindow}`] : [];
	return [
		"/bin/sh",
		"-c",
		wrapperFor(provider, "OMLX_API_KEY"),
		"--",
		provider.configPath,
		provider.id ?? "omlx",
		provider.host,
		command,
		"--disable",
		"shell_snapshot",
		...rest,
		"-m",
		model,
		"-c",
		"model_provider=\"omlx\"",
		...contextOverride,
		"-c",
		"model_providers.omlx.name=\"oMLX\"",
		"-c",
		`model_providers.omlx.base_url="${provider.host}"`,
		"-c",
		"model_providers.omlx.env_key=\"OMLX_API_KEY\""
	];
}
function parseProviderFile(text) {
	if (text == null || String(text).trim() === "") return { providers: {} };
	let root;
	try {
		root = JSON.parse(String(text));
	} catch {
		return { error: "model-providers.json is not valid JSON." };
	}
	if (!isRecord$1(root)) return { error: "model-providers.json must contain a JSON object." };
	return { providers: root };
}
function serializeProviderFile(providers) {
	return `${JSON.stringify(providers ?? {}, null, 2)}\n`;
}
async function requireProviderMode(exec, mode, path, message) {
	if ((await exec("chmod", [mode, path]))?.code !== 0) throw new Error(message);
}
const PROVIDER_CHANGED_ERROR = "Provider file changed or could not be installed.";
async function writeProviderFile({ appHome, exec, writeTextFile }, text, expected) {
	const file = `${typeof appHome === "function" ? appHome() : appHome}/${PROVIDER_FILE}`;
	if (expected != null) await requireProviderMode(exec, "600", file, PROVIDER_CHANGED_ERROR);
	try {
		await writeTextFile(file, text, expected ?? null);
	} catch {
		throw new Error(PROVIDER_CHANGED_ERROR);
	}
	await requireProviderMode(exec, "600", file, PROVIDER_CHANGED_ERROR);
}
async function stageLaunchKey({ appHome, exec, readTextFile, writeTextFile }, provider) {
	const parsed = parseProviderFile(await readTextFile(provider.configPath));
	const records = "providers" in parsed ? parsed.providers : {};
	const id = provider.id ?? "omlx";
	const record = Object.hasOwn(records, id) ? records[id] : void 0;
	if (!record || record.host !== provider.host || typeof record.apiKey !== "string" || record.apiKey === "") throw new Error(LAUNCH_KEY_ERROR);
	const dir = `${typeof appHome === "function" ? appHome() : appHome}/${LAUNCH_KEY_DIR}`;
	if ((await exec("mkdir", ["-p", dir]))?.code !== 0) throw new Error(LAUNCH_KEY_ERROR);
	await requireProviderMode(exec, "700", dir, LAUNCH_KEY_ERROR);
	await exec("find", [
		dir,
		"-type",
		"f",
		"-mmin",
		`+${5}`,
		"-delete"
	]).catch(() => {});
	const path = `${dir}/${Date.now()}-${Math.random().toString(36).slice(2)}.key`;
	try {
		await writeTextFile(path, record.apiKey, null);
		await requireProviderMode(exec, "600", path, LAUNCH_KEY_ERROR);
	} catch (error) {
		await exec("rm", [
			"-f",
			"--",
			path
		]).catch(() => {});
		throw error;
	}
	return path;
}

// src/services/agent-launch/agent-launch.ts
function sectionsOf(spec) {
	if (spec.ui?.sections) return spec.ui.sections;
	const ids = Object.keys(spec.options);
	const head = ids.filter((id) => spec.options[id].type === "model" || spec.options[id].type === "effort");
	const rest = ids.filter((id) => !head.includes(id));
	return [{
		title: "HARNESS CLI ARGUMENTS",
		options: head,
		gap: 4
	}, ...rest.length ? [{
		title: "HARNESS CLI ADVANCED ARGUMENTS",
		options: rest
	}] : []];
}
function fill(template, vars) {
	if (typeof template === "string") return template.replace(/\{(\w+)\}/g, (_m, name) => String(vars[name] ?? ""));
	if (Array.isArray(template)) return template.map((part) => fill(part, vars));
	if (template && typeof template === "object") {
		if ("json" in template) return JSON.stringify(fill(template.json, vars));
		return Object.fromEntries(Object.entries(template).map(([key, part]) => [key, fill(part, vars)]));
	}
	return template;
}
const blank = (value) => value === void 0 || value === null || typeof value === "string" && value.trim() === "";
function filledArgs(template, vars) {
	const filled = fill(template ?? [], vars);
	if (!Array.isArray(filled) || filled.some((item) => typeof item !== "string")) throw new TypeError("argument templates must produce strings");
	return filled.filter((item) => typeof item === "string");
}
function optionArgs(option, value, expansions = {}) {
	if (option.type === "checklist") {
		const on = new Set(Array.isArray(value) ? value : []);
		return (option.items ?? []).flatMap((item) => {
			if (!on.has(item.id)) return [];
			if (item.expand) return expansions[item.expand] ?? [];
			return filledArgs(item.argv, { id: item.id });
		});
	}
	if (option.type === "toggle") return value ? filledArgs(option.argv, { v: value }) : [];
	if (!option.argv || blank(value) || (option.omit ?? []).includes(value)) return [];
	return filledArgs(option.argv, { v: value });
}
function buildArgv(spec, base, values, { expansions = {}, skip = [] } = {}) {
	const args = spec.launch.filter((id) => !skip.includes(id)).flatMap((id) => optionArgs(spec.options[id], values[id], expansions));
	if (!spec.wrap) return [...base, ...args];
	return [
		"env",
		...Object.entries(spec.wrap.env ?? {}).map(([name, template]) => `${name}=${fill(template, { model: values.model })}`),
		...base,
		...args,
		...spec.wrap.suffix ?? []
	];
}
function isFastModeAvailable(spec, providerId, model) {
	return Boolean(spec.options.fast) && providerId === "none" && Boolean(model?.fast);
}
function getAvailableModelsForSource(spec, agentKey, providerId, models, record) {
	if (!spec.options.provider || providerId === "none") return models;
	return (record?.models ?? []).filter((id) => agentKey === "pi" ? supportsCodingModel(record?.modelInfo?.[id]) && piModelLimits(record?.modelInfo?.[id]) !== null : agentKey !== "opencode" || supportsCodingModel(record?.modelInfo?.[id])).map((id) => ({
		id,
		label: id,
		efforts: []
	}));
}
function getSelectedModel(models, selectedModelId) {
	return models?.find((model) => model.id === selectedModelId);
}
function pickModel(models, wantedId) {
	return models.find((model) => model.id === wantedId) ?? models[0];
}
function filterModelsByGroup(models, group) {
	return models.filter((model) => group === "all" || (model.group ?? (model.free ? "free" : "paid")) === group);
}
function reconcileProviderId(providers, providerId) {
	return providerId !== "none" && !providers[providerId] ? "none" : providerId;
}
function buildCommandPreviewSignature({ argv, values, providerId, hasSelectedModel, herdrEnvEnabled, editorValues }) {
	return JSON.stringify([
		argv,
		values,
		providerId,
		hasSelectedModel,
		herdrEnvEnabled,
		editorValues
	]);
}
const TOP = ["model", "effort"];
function defaultValues(spec) {
	const values = {};
	for (const [id, option] of Object.entries(spec.options)) if (option.type === "checklist") values[id] = [];
	else if (option.type === "toggle") values[id] = option.default ?? false;
	else if (option.type === "editor" || option.type === "select") values[id] = option.default ?? "";
	return values;
}
function readValues(spec, saved = {}) {
	const values = defaultValues(spec);
	const preset = isRecord(saved.preset) ? saved.preset : {};
	for (const [id, option] of Object.entries(spec.options)) if (TOP.includes(id)) {
		if (typeof saved[id] === "string") values[id] = saved[id];
	} else if (option.type === "checklist") values[id] = readChecklist(option, preset[id]);
	else if (option.type === "toggle") values[id] = preset[id] === true;
	else if (option.type === "select") values[id] = readSelect(id, option, preset, values[id]);
	else if (option.type === "editor") values[id] = readText(preset[id], values[id]);
	return values;
}
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const readText = (stored, defaultValue) => typeof stored === "string" ? stored : defaultValue;
function readChecklist(option, stored) {
	const known = new Set((option.items ?? []).map((item) => item.id));
	return Array.isArray(stored) ? stored.filter((item) => typeof item === "string" && known.has(item)) : [];
}
function readSelect(id, option, preset, defaultValue) {
	if (id === "advisorModel" && preset.advisor === false) return "none";
	const stored = preset[id];
	return typeof stored === "string" && option.choices?.includes(stored) || option.source && typeof stored === "string" ? stored : defaultValue;
}
function presetOf(spec, values) {
	return Object.fromEntries(Object.entries(spec.options).filter(([id, option]) => !TOP.includes(id) && [
		"select",
		"checklist",
		"editor",
		"toggle"
	].includes(option.type)).filter(([id]) => values[id] !== void 0).map(([id, option]) => {
		const value = values[id];
		return [id, option.type === "checklist" && Array.isArray(value) ? [...value] : value];
	}));
}
function readGroup(option, saved = {}) {
	const groups = option.groups ?? [];
	if (typeof saved.group === "string" && groups.some((group) => group.id === saved.group)) return saved.group;
	return saved.onlyFree === false ? "all" : option.group;
}
function catalogGroup(model, free) {
	if (model.providerID === "omlx") return "omlx";
	return free ? "free" : "paid";
}
const DEFAULT_EFFORT = "high";
const jsonObject = (stdout) => {
	let parsed;
	try {
		parsed = JSON.parse(stdout);
	} catch {
		parsed = JSON.parse(stdout.slice(stdout.indexOf("{"), stdout.lastIndexOf("}") + 1));
	}
	if (!isRecord(parsed)) throw new TypeError("model catalog must be a JSON object");
	return parsed;
};
const PARSERS = {
	claudeInitialize(stdout) {
		for (const line of stdout.split("\n")) {
			let message;
			try {
				message = JSON.parse(line);
			} catch {
				continue;
			}
			if (!isRecord(message) || message.type !== "control_response") continue;
			const outer = isRecord(message.response) ? message.response : {};
			const response = isRecord(outer.response) ? outer.response : {};
			return (Array.isArray(response.models) ? response.models.filter(isRecord) : []).map((model) => ({
				id: String(model.value ?? ""),
				label: String(model.displayName ?? ""),
				efforts: Array.isArray(model.supportedEffortLevels) ? model.supportedEffortLevels.filter((effort) => typeof effort === "string") : [],
				fallbackEffort: DEFAULT_EFFORT,
				fast: Boolean(model.supportsFastMode)
			}));
		}
		throw new Error("claude did not list its models");
	},
	codexCatalog(stdout) {
		const models = jsonObject(stdout).models;
		return (Array.isArray(models) ? models.filter(isRecord) : []).filter((model) => model.visibility === "list").map((model) => ({
			id: String(model.slug ?? ""),
			label: String(model.display_name ?? ""),
			efforts: Array.isArray(model.supported_reasoning_levels) ? model.supported_reasoning_levels.filter(isRecord).map((level) => String(level.effort ?? "")) : [],
			fallbackEffort: typeof model.default_reasoning_level === "string" ? model.default_reasoning_level : void 0,
			fast: Array.isArray(model.service_tiers) && model.service_tiers.filter(isRecord).some((tier) => tier.id === "priority")
		}));
	},
	opencodeCatalog(stdout) {
		const models = jsonObject(stdout).data;
		return (Array.isArray(models) ? models.filter(isRecord) : []).filter((model) => model.providerID === "opencode" || model.providerID === "omlx").map((model) => {
			const cost = Array.isArray(model.cost) ? model.cost.filter(isRecord) : [];
			const free = cost.length > 0 && cost.every((item) => (item.input ?? 0) === 0 && (item.output ?? 0) === 0);
			return {
				id: `${String(model.providerID)}/${String(model.modelID ?? model.id ?? "")}`,
				label: String(model.name ?? model.modelID ?? model.id ?? ""),
				group: catalogGroup(model, free),
				efforts: Array.isArray(model.variants) && model.variants.length ? ["", ...model.variants.filter(isRecord).map((variant) => String(variant.id ?? ""))] : [],
				fallbackEffort: DEFAULT_EFFORT,
				free
			};
		});
	},
	piTable(stdout) {
		const lines = stdout.split("\n").filter((line) => line.trim() !== "");
		const header = lines.findIndex((line) => /^provider\s+model\s/.test(line));
		if (header === -1) return [];
		const at = (word) => lines[header].indexOf(word);
		const [provider, model, context, thinking] = [
			"provider",
			"model",
			"context",
			"thinking"
		].map(at);
		const next = lines[header].indexOf("images");
		return lines.slice(header + 1).flatMap((line) => {
			const p = line.slice(provider, model).trim();
			const m = line.slice(model, context).trim();
			if (!p || !m) return [];
			const thinks = line.slice(thinking, next === -1 ? void 0 : next).trim() === "yes";
			return [{
				id: `${p}/${m}`,
				label: m,
				group: p,
				efforts: thinks ? ["", ...PI_THINKING] : [],
				fallbackEffort: ""
			}];
		});
	}
};
function parseModels(parser, stdout) {
	const parse = PARSERS[parser];
	if (!parse) throw new Error(`no model parser named ${parser}`);
	return parse(String(stdout ?? ""));
}
function agentDisabledMessage(input) {
	if (!input.remote && input.disabled.has(input.key)) return `${input.name} is disabled in Agent Settings.`;
	return null;
}
function openAgentTab(space, argv) {
	run(HERDR__COMMAND_ID.tabNew, {
		space: space?.id,
		...space?.folder ? { folder: space.folder } : {},
		argv
	});
}

// src/composables/agent-launch/model-selection.ts
function selectModelAndEffort(values, spec, providerId, model, effort) {
	if (!model) {
		values.model = null;
		values.effort = null;
		return;
	}
	values.model = model.id;
	const efforts = model.efforts;
	const modelDefaultEffort = efforts.includes(model.fallbackEffort) ? model.fallbackEffort : efforts[0];
	const kept = [effort, values.effort].find((level) => efforts.includes(level));
	values.effort = kept !== void 0 ? kept : modelDefaultEffort;
	if (values.fast && !isFastModeAvailable(spec, providerId, model)) values.fast = false;
}

// src/services/agent-launch/output-style.ts
const styleDir = () => `${home()}/.claude/output-styles`;
const isValidOutputStyleName = (name) => /^[\w-]+$/.test(name);
const styleTemplate = (name) => `---\nname: ${name}\ndescription: Describe this output style\n---\n\nYou are an interactive CLI tool that helps users with software engineering tasks.\n`;
async function listCustomOutputStyles() {
	const { stdout } = await exec("ls", [styleDir()]).catch(() => ({ stdout: "" }));
	return stdout.split("\n").filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
}
async function ensureOutputStyleFile(name) {
	const file = `${styleDir()}/${name}.md`;
	if (await readTextFile(file).catch(() => null) === null) {
		await exec("mkdir", ["-p", styleDir()]);
		await writeTextFile(file, styleTemplate(name), null);
	}
}

// src/config/definitions/agent-launch-storage.ts
const EFFORT_LABEL = {
	"": "Default",
	off: "Off",
	minimal: "Min",
	low: "Low",
	medium: "Med",
	high: "High",
	xhigh: "XHigh",
	max: "Max",
	ultra: "Ultra"
};
const BUILTIN_STYLES = [
	"default",
	"Explanatory",
	"Learning"
];
const NEW_STYLE = "+ New style…";
const AGENT_CONFIGURATION_FILE = "agent-config.json";
const MODEL_GATEWAY_FILE = "model-gateway.json";
const AGENT_MANAGER_FILE = "agent-manager.json";
const PI_PROVIDER_SCRIPT = PRODUCT_OUTPUT__PI_PROVIDER_SCRIPT;
const AGENT_LOGO_ICON_FILES = {
	claude: "claude.svg",
	codex: "codex--header.svg",
	opencode: "opencode.svg"
};

// src/services/agent-launch/manager-config.ts
const MANAGER_FILE = `${appHome()}/${AGENT_MANAGER_FILE}`;
function parseManagerSettings(text) {
	try {
		const saved = JSON.parse(text ?? "{}");
		return {
			disabled: new Set(Array.isArray(saved.disabled) ? saved.disabled.filter((key) => typeof key === "string") : []),
			herdrEnv: saved.herdrEnv !== false
		};
	} catch {
		return {
			disabled: /* @__PURE__ */ new Set(),
			herdrEnv: true
		};
	}
}
async function readManagerSettings() {
	return parseManagerSettings(await readTextFile(MANAGER_FILE).catch(() => null));
}
function withHerdrEnvArgv(argv, herdrEnv) {
	return herdrEnv ? [
		"env",
		"HERDR_ENV=1",
		...argv
	] : argv;
}

// src/services/agent-launch/option-json.ts
const errorMessage = (error) => String(error?.message ?? error);
function formatJson(text) {
	return JSON.stringify(JSON.parse(text), null, 2);
}
function validateJsonText(text) {
	try {
		JSON.parse(text);
		return { valid: true };
	} catch (error) {
		return {
			valid: false,
			error
		};
	}
}
function describeJsonError(error, text) {
	const message = errorMessage(error);
	const line = message.match(/\bline (\d+)\b/i);
	let number = line ? Number(line[1]) : 0;
	if (!number) {
		const position = message.match(/\bposition (\d+)\b/i);
		if (position) number = text.slice(0, Number(position[1])).split("\n").length;
	}
	return {
		message,
		line: number || 1
	};
}
function normalizeJson(text, defaultText) {
	try {
		return formatJson(text);
	} catch {
		return defaultText;
	}
}

// src/config/system-settings/agent-launch-policy.ts
const MODEL_CATALOG__TTL_MS = 6e5;
const AGENT_CLI__TIMEOUT_MS = 6e4;

// src/services/agent-launch/model-catalog.ts
const catalogEntry = (all, key) => all.catalog?.[key];
const currentCatalogModels = (cached) => cached?.schema === 4 ? cached.models : null;
const isFresh = (cached, cachedModels) => Boolean(cachedModels) && typeof cached?.checkedAt === "number" && Date.now() - cached.checkedAt < 6e5;
const modelListErrorMessage = (error) => `Could not list models: ${errorMessage(error)}`;
async function fetchAgentCLIVersion(command) {
	const { stdout } = await exec("zsh", ["-lic", `${command} --version`], { timeout: AGENT_CLI__TIMEOUT_MS });
	return stdout.trim().split("\n").pop().trim();
}
async function fetchAgentCLIModels(spec) {
	const first = spec.models.default ? [{
		id: "",
		label: spec.models.default,
		efforts: [],
		fallbackEffort: ""
	}] : [];
	try {
		const { stdout } = await exec("zsh", ["-lic", spec.models.shell], { timeout: AGENT_CLI__TIMEOUT_MS });
		return [...first, ...parseModels(spec.models.parser, stdout)];
	} catch (error) {
		if (first.length) return first;
		throw error;
	}
}
async function discoverModelCatalog(spec, defaultVersion, listModels) {
	const [version, models] = await Promise.all([fetchAgentCLIVersion(spec.command).catch(() => defaultVersion), listModels()]);
	if (!models.length) throw new Error("no models available");
	return {
		version,
		models
	};
}

// src/services/agent-launch/agent-configuration.ts
const parseSavedAgentSettings = (snapshot, agentKey) => {
	const all = JSON.parse(snapshot ?? "{}");
	return {
		all,
		saved: all[agentKey] ?? {}
	};
};
const gatewayEnabled = (text) => {
	try {
		return JSON.parse(text).enabled === true;
	} catch {
		return false;
	}
};
async function readConfigurationWriteBase(file, snapshot, agentKey) {
	const base = await readTextFile(file);
	const all = JSON.parse(base ?? "{}");
	if (!all || typeof all !== "object" || Array.isArray(all)) throw new Error("Invalid agent-config.json");
	const before = JSON.parse(snapshot ?? "{}");
	if (JSON.stringify(before[agentKey]) !== JSON.stringify(all[agentKey])) throw new Error("This agent changed on disk. Reopen its settings before saving again.");
	return {
		all,
		base
	};
}
const settingsFilePath = () => `${appHome()}/${AGENT_CONFIGURATION_FILE}`;
const gatewayFilePath = () => `${appHome()}/${MODEL_GATEWAY_FILE}`;
const readSavedSettingsText = () => readTextFile(settingsFilePath()).catch(() => null);
async function readGatewayEnabledFlag() {
	return gatewayEnabled(await readTextFile(gatewayFilePath()).catch(() => null));
}
async function readStoredAgentConfiguration() {
	return {
		snapshot: await readSavedSettingsText(),
		litellmEnabled: await readGatewayEnabledFlag()
	};
}
function parseLoadedAgentConfiguration(snapshot, agentKey) {
	const { all, saved } = parseSavedAgentSettings(snapshot, agentKey);
	const cached = catalogEntry(all, agentKey);
	return {
		snapshot,
		all,
		saved,
		cached,
		cachedModels: currentCatalogModels(cached)
	};
}
async function saveSettingsMutation(input) {
	let all = {};
	let base = input.snapshot;
	if (input.scoped) try {
		({all, base} = await readConfigurationWriteBase(settingsFilePath(), input.snapshot, input.agentKey));
	} catch (error) {
		return {
			saved: false,
			error: errorMessage(error)
		};
	}
	else try {
		all = JSON.parse(base ?? "{}");
	} catch {}
	input.mutate(all);
	const text = `${JSON.stringify(all, null, 2)}\n`;
	try {
		await writeTextFile(settingsFilePath(), text, base);
		return {
			saved: true,
			text
		};
	} catch (error) {
		return {
			saved: false,
			error: input.scoped ? errorMessage(error) : null
		};
	}
}
function mergeAgentFields(all, agentKey, fields) {
	all[agentKey] = {
		...all[agentKey],
		...fields
	};
}
function mergeLaunchPreset(all, agentKey, preset) {
	const current = all[agentKey];
	all[agentKey] = {
		...current,
		preset: {
			...current?.preset,
			...preset
		}
	};
}
function setCatalogEntry(all, agentKey, entry) {
	if (entry === null) {
		if (all.catalog) delete all.catalog[agentKey];
		return;
	}
	all.catalog = {
		...all.catalog,
		[agentKey]: entry
	};
}
async function readProviderRecords() {
	const text = await readTextFile(`${appHome()}/${PROVIDER_FILE}`).catch(() => null);
	return parseProviderFile(text).providers ?? {};
}
async function rememberSelectedProviderModel(providerId, agentKey, model) {
	const file = `${appHome()}/${PROVIDER_FILE}`;
	const text = await readTextFile(file).catch(() => null);
	const parsed = parseProviderFile(text);
	const record = parsed.providers?.[providerId];
	if (!record) return;
	record.selectedModel = {
		...record.selectedModel ?? {},
		[agentKey]: model
	};
	try {
		await writeProviderFile({
			appHome,
			exec,
			writeTextFile
		}, serializeProviderFile(parsed.providers), text);
	} catch {}
}
async function rememberModelVariant(model, effort) {
	const file = `${home()}/.local/state/opencode/model.json`;
	try {
		const current = await readTextFile(file).catch(() => null);
		const all = current ? JSON.parse(current) : {};
		const variant = all.variant && typeof all.variant === "object" ? all.variant : {};
		if (effort) variant[model] = effort;
		else delete variant[model];
		all.variant = variant;
		await writeTextFile(file, `${JSON.stringify(all, null, 2)}\n`, current);
	} catch {}
}
const providerFilePath = () => `${appHome()}/${PROVIDER_FILE}`;
async function resolveLaunchProvider(providerId) {
	const file = providerFilePath();
	const record = (parseProviderFile(await readTextFile(file).catch(() => null)).providers ?? {})[providerId];
	if (!record || "error" in validateHost(record.host)) return null;
	return {
		provider: {
			...record,
			id: providerId,
			configPath: file
		},
		record
	};
}
function applySettingsSaveOutcome(owner, outcome) {
	if (outcome.saved) {
		owner.snapshot = outcome.text;
		owner.settingsSaveError = null;
	} else if (outcome.error !== null) owner.settingsSaveError = outcome.error;
}
function enqueueSettingsWrite(owner, mutate) {
	owner.saving = (owner.saving ?? Promise.resolve()).then(async () => {
		applySettingsSaveOutcome(owner, await saveSettingsMutation({
			scoped: Boolean(owner.settingsContext),
			snapshot: owner.snapshot,
			agentKey: owner.key,
			mutate
		}));
	});
}

// src/services/agent-launch/option-expansions.ts
async function codexMcpOff() {
	try {
		return [...(await readTextFile(`${home()}/.codex/config.toml`)).matchAll(/^\[mcp_servers\.("[^"]+"|[\w-]+)\]\s*$/gm)].flatMap((m) => ["-c", `mcp_servers.${m[1]}.enabled=false`]);
	} catch {
		return [];
	}
}
const EXPANSIONS = { codexMcp: codexMcpOff };
async function resolveSelectedExpansions(options, values) {
	const expansions = {};
	for (const [id, option] of Object.entries(options)) for (const item of option.items ?? []) if (item.expand && (values[id] ?? []).includes(item.id)) expansions[item.expand] = await EXPANSIONS[item.expand]();
	return expansions;
}

// src/config/system-settings/agent-settings-timeouts.ts
const AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS = 15e3;

// src/services/agent-settings/litellm.ts
const SETTINGS_FILE = "model-gateway.json";
const CONNECTION_ERROR = "Could not connect to LiteLLM. Check the host and network.";
const QUICKSTART_MISSING = "Start the LiteLLM quickstart on this Mac first.";
function settingsPath() {
	return `${appHome()}/${SETTINGS_FILE}`;
}
function remoteRoot(host) {
	if (typeof host !== "string") throw new Error("Enter a valid LiteLLM API host.");
	let parsed;
	try {
		parsed = new URL(host.trim().replace(/\/+$/, ""));
	} catch {
		throw new Error("Enter a valid LiteLLM API host.");
	}
	const local = [
		"localhost",
		"127.0.0.1",
		"[::1]"
	].includes(parsed.hostname);
	if (!["http:", "https:"].includes(parsed.protocol) || !parsed.hostname || parsed.username || parsed.password || parsed.search || parsed.hash) throw new Error("Enter a valid LiteLLM API host, such as https://litellm.example.com.");
	if (parsed.protocol !== "https:" && !local) throw new Error("Existing LiteLLM hosts must use HTTPS.");
	let path = parsed.pathname.replace(/\/+$/, "");
	if (path.endsWith("/v1")) path = path.slice(0, -3);
	return `${parsed.protocol}//${parsed.host}${path}`;
}
function parseSettings(text) {
	if (text === null) return {
		enabled: false,
		mode: "quickstart"
	};
	let value;
	try {
		value = JSON.parse(text);
	} catch {
		throw new Error("LiteLLM settings are invalid.");
	}
	if (typeof value !== "object" || value === null || Array.isArray(value)) throw new Error("LiteLLM settings are invalid.");
	const saved = value;
	const retiredLocal = saved.mode === "local";
	const mode = saved.mode === "remote" ? "remote" : "quickstart";
	return {
		enabled: !retiredLocal && saved.enabled === true,
		mode,
		retiredLocal,
		host: typeof saved.host === "string" ? saved.host : void 0,
		apiKey: typeof saved.apiKey === "string" ? saved.apiKey : void 0
	};
}
async function readSettings() {
	return parseSettings(await readTextFile(settingsPath()));
}
async function withPrivateDirectory(prefix, work) {
	const made = await exec("mktemp", ["-d", `${appHome()}/${prefix}.XXXXXX`]);
	const dir = String(made.stdout ?? "").trim();
	if (made.code !== 0 || !dir) throw new Error("Could not prepare a private LiteLLM directory.");
	try {
		if ((await exec("chmod", ["700", dir])).code !== 0) throw new Error("Could not prepare a private LiteLLM directory.");
		return await work(dir);
	} finally {
		await exec("rm", ["-rf", dir]).catch(() => void 0);
	}
}
async function writePrivateFile(path, text) {
	await withPrivateDirectory(".litellm-write", async (dir) => {
		const staged = `${dir}/value`;
		await writeTextFile(staged, text, null);
		if ((await exec("chmod", ["600", staged])).code !== 0) throw new Error("Could not protect the LiteLLM settings.");
		if ((await exec("mv", [staged, path])).code !== 0) throw new Error("Could not save LiteLLM settings.");
	});
}
function parseModelList(text, key) {
	let payload;
	try {
		payload = JSON.parse(text);
	} catch {
		return null;
	}
	if (typeof payload !== "object" || payload === null) return null;
	const data = payload.data;
	if (!Array.isArray(data)) return null;
	const models = [...new Set(data.map((item) => typeof item === "object" && item !== null ? item.id : void 0).filter((id) => typeof id === "string"))].sort();
	return models.some((model) => model.includes(key)) ? null : models;
}
async function fetchModels(root, key, viaQuickstart) {
	return withPrivateDirectory(".litellm-check", async (dir) => {
		const headerPath = `${dir}/authorization`;
		await writeTextFile(headerPath, `Authorization: Bearer ${key}\n`, null);
		if ((await exec("chmod", ["600", headerPath])).code !== 0) return {
			healthy: false,
			models: [],
			error: CONNECTION_ERROR
		};
		const args = [
			"-q",
			"--silent",
			"--max-time",
			String(AGENT_SETTINGS__LITELLM_GATEWAY_TIMEOUT_MS / 1e3),
			"--max-redirs",
			"0",
			"--proto",
			"=http,https",
			"--header",
			`@${headerPath}`,
			"--write-out",
			"\n%{http_code}",
			...viaQuickstart ? ["--noproxy", "*"] : [],
			`${root}/v1/models`
		];
		const result = await exec("curl", args).catch(() => null);
		if (!result || result.code !== 0) return {
			healthy: false,
			models: [],
			error: CONNECTION_ERROR
		};
		const split = result.stdout.lastIndexOf("\n");
		const body = result.stdout.slice(0, split);
		const status = Number(result.stdout.slice(split + 1));
		if (!(status >= 200 && status < 300)) return {
			healthy: false,
			models: [],
			error: `LiteLLM returned HTTP ${status}. Check the host and API key.`
		};
		const models = parseModelList(body, key);
		if (!models) return {
			healthy: false,
			models: [],
			error: "LiteLLM returned an invalid model list."
		};
		return {
			healthy: true,
			models
		};
	});
}
async function quickstartStatus() {
	const found = await exec("sh", ["-c", "command -v litellm-gateway || echo \"$HOME/.local/bin/litellm-gateway\""]).catch(() => null);
	const cli = String(found?.stdout ?? "").trim();
	if (!cli || (await exec("test", ["-x", cli]).catch(() => ({ code: 1 }))).code !== 0) return {
		installed: false,
		usable: false,
		running: false
	};
	const result = await exec(cli, ["status"], { timeout: 5e3 }).catch(() => null);
	if (!result) return {
		cli,
		installed: true,
		running: false,
		usable: false
	};
	const output = `${result.stdout || result.stderr}`;
	const running = result.code === 0 && output.includes("LiteLLM is running");
	const version = output.split("\n").find((line) => line.trim().startsWith("Version:"))?.split(":").slice(1).join(":").trim();
	const admin = /Admin UI:?\s+https?:\/\/[^:\s/]+:(\d+)/.exec(output);
	return {
		cli,
		installed: true,
		running,
		version,
		usable: running,
		port: admin ? Number(admin[1]) : null
	};
}
function quickstartSettings(text) {
	const values = {};
	for (const line of text.split("\n")) {
		const found = /^(LITELLM_MASTER_KEY|LITELLM_PORT)=(.*)$/.exec(line.trim());
		if (found) values[found[1]] = found[2].trim();
	}
	const apiKey = values.LITELLM_MASTER_KEY ?? "";
	const port = values.LITELLM_PORT || "4000";
	if (!apiKey || !/^[0-9]+$/.test(port)) return null;
	return {
		host: `http://127.0.0.1:${port}`,
		apiKey,
		port
	};
}
async function quickstartRemote() {
	const status = await quickstartStatus();
	if (!status.running || !status.cli) return null;
	const folder = (await readTextFile(status.cli).catch(() => null))?.match(/^export LITELLM_DIR='([^']+)'/m)?.[1];
	if (!folder) return null;
	const env = `${folder}/.env`;
	if ((await exec("test", ["-f", env]).catch(() => ({ code: 1 }))).code !== 0) return null;
	const settings = quickstartSettings(await readTextFile(env).catch(() => null) ?? "");
	if (!settings || status.port !== Number(settings.port)) return null;
	return {
		host: settings.host,
		apiKey: settings.apiKey,
		env
	};
}
async function resolveRemote(config) {
	if (config.mode !== "quickstart") return {
		host: config.host ?? "",
		apiKey: config.apiKey ?? ""
	};
	const source = await quickstartRemote();
	if (!source) throw new Error(QUICKSTART_MISSING);
	return source;
}
async function checkRemote(resolved, viaQuickstart) {
	if (!resolved.apiKey) return {
		healthy: false,
		models: [],
		error: "Enter a LiteLLM API key."
	};
	let root;
	try {
		root = remoteRoot(resolved.host);
	} catch {
		return {
			healthy: false,
			models: [],
			error: CONNECTION_ERROR
		};
	}
	return fetchModels(root, resolved.apiKey, viaQuickstart);
}
async function prepareLiteLLMRoute(kind) {
	const config = await readSettings();
	if (!config.enabled) return { direct: true };
	const resolved = await resolveRemote(config);
	const remote = await checkRemote(resolved, config.mode === "quickstart");
	if (!remote.healthy || !remote.models) throw new Error(remote.error ?? CONNECTION_ERROR);
	const root = remoteRoot(resolved.host);
	let configPath = resolved.env;
	if (!configPath) {
		const folder = `${appHome()}/litellm-gateway`;
		await exec("mkdir", ["-p", folder]);
		await exec("chmod", ["700", folder]);
		configPath = `${folder}/credentials.json`;
		await writePrivateFile(configPath, JSON.stringify({
			openai: {
				host: `${root}/v1`,
				apiKey: resolved.apiKey
			},
			claude: {
				host: root,
				apiKey: resolved.apiKey
			}
		}));
	}
	return {
		host: root + (kind === "claude" ? "" : "/v1"),
		configPath,
		id: kind === "claude" ? "claude" : "openai",
		models: remote.models
	};
}

// src/services/agent-launch/model-gateway.ts
async function prepareGatewayRoute(agentKey, model, record) {
	if (!record.models?.includes(model)) return { error: "Selected model is not in the saved provider catalog." };
	let prepared;
	try {
		prepared = await prepareLiteLLMRoute(agentKey);
	} catch (error) {
		return { error: error instanceof Error ? error.message : "LiteLLM is unavailable." };
	}
	if ("direct" in prepared) return { route: { direct: true } };
	if (!prepared.models.includes(model)) return { error: "Selected model is not available on the existing LiteLLM server." };
	const aliases = Object.fromEntries(record.models.filter((id) => prepared.models.includes(id)).map((id) => [id, id]));
	return { route: {
		host: prepared.host,
		configPath: prepared.configPath,
		id: prepared.id,
		model,
		aliases
	} };
}
function providerLaunchArgv(agentKey, provider, model, argv) {
	const info = provider.modelInfo?.[model];
	if (agentKey === "pi") {
		if (!supportsCodingModel(info)) return { error: "Pi needs a text model with tool support." };
		if (!piModelLimits(info)) return { error: "Pi needs a known context limit above 16,384 tokens and an output limit that fits it." };
		return { argv: launchPiArgv(argv, provider, model, `${appHome()}/${PI_PROVIDER_SCRIPT}`) };
	}
	if (agentKey === "claude") return { argv: launchClaudeArgv(argv, provider, model) };
	if (agentKey === "opencode") {
		if (!supportsCodingModel(info)) return { error: "OpenCode needs a text model with tool support." };
		return { argv: launchOpenCodeArgv(argv, provider, model) };
	}
	return { argv: launchArgv(argv, provider, model) };
}
function applyGatewayRoute(provider, record, route, model) {
	if (route.direct) return {
		provider,
		model
	};
	const aliases = route.aliases;
	return {
		provider: {
			...provider,
			host: route.host,
			configPath: route.configPath,
			id: route.id,
			models: Object.values(aliases),
			modelInfo: Object.fromEntries(Object.entries(aliases).map(([id, alias]) => [alias, record.modelInfo?.[id] ?? {}]))
		},
		model: route.model
	};
}
const LAUNCH_KEY_SERVICES = {
	appHome,
	exec,
	readTextFile,
	writeTextFile
};
async function withLaunchKeyFile(provider, preview) {
	if (provider.configPath.endsWith(".env")) return provider;
	if (preview) return {
		...provider,
		configPath: `${appHome()}/${LAUNCH_KEY_DIR}/preview.key`
	};
	return {
		...provider,
		configPath: await stageLaunchKey(LAUNCH_KEY_SERVICES, provider)
	};
}
async function buildLaunchCommand(input) {
	const { agentKey, spec, values, baseArgv, providerId, preview } = input;
	const expansions = await resolveSelectedExpansions(spec.options, values);
	if (!spec.options.provider || providerId === "none") return { argv: buildArgv(spec, baseArgv, values, { expansions }) };
	const launch = await resolveLaunchProvider(providerId);
	if (!launch) return {
		error: "Model provider is no longer set up.",
		providerMissing: true
	};
	let provider = launch.provider;
	let model = values.model;
	if (!preview) {
		const prepared = await prepareGatewayRoute(agentKey, model, launch.record);
		if (prepared.error) return { error: prepared.error };
		({provider, model} = applyGatewayRoute(provider, launch.record, prepared.route, model));
	}
	const argv = buildArgv(spec, baseArgv, values, {
		expansions,
		skip: ["model", "effort"]
	});
	const launchProvider = await withLaunchKeyFile(provider, preview);
	const result = providerLaunchArgv(agentKey, launchProvider, model, argv);
	if (result.error && !preview && launchProvider.configPath !== provider.configPath) await exec("rm", [
		"-f",
		"--",
		launchProvider.configPath
	]).catch(() => {});
	return result;
}

// src/declarative-ui/extensions/icon-button.ts
const FULL_EXTENT = "full";
function IconButton(id, label, icon, options) {
	const { t, active = false, disabled = false, color = themeColor(t.muted), hover = true, hoverBg = themeColor(t.hover), hoverFg = themeColor(t.foreground) } = options;
	const base = frame(id, label, icon, options);
	if (active) return base.bg(themeColor(t.foreground)).text_color(themeColor(t.background));
	if (disabled) return base.text_color(themeColor(t.dim));
	const colored = base.text_color(color);
	if (!hover) return colored;
	return applyHover(colored, hoverBg, hoverFg);
}
function frame(id, label, icon, { size = 24, w = null, h = null, radius = 6, border = null, bg = null, textSize = null, tooltip = null, disabled = false, onActivate }) {
	const named = outline(corners(box(id, {
		size,
		w,
		h
	}).flex_none().flex().items_center().justify_center(), radius), {
		border,
		bg,
		textSize
	}).when(!disabled, (element) => element.cursor_pointer()).role("button").accessibility_label(label);
	return (tooltip ? named.tooltip(tooltip) : named).on_click(onActivate).child(icon);
}
function outline(element, { border, bg, textSize }) {
	let out = element;
	if (border !== null) out = out.border_1().border_color(border);
	if (bg !== null) out = out.bg(bg);
	if (textSize !== null) out = out.text_size(textSize);
	return out;
}
function box(id, { size, w, h }) {
	const element = Button.new(id);
	if (w === null) return element.size(size);
	return h === FULL_EXTENT ? element.w(w).h_full() : element.w(w).h(h);
}
function corners(element, radius) {
	if (radius === FULL_EXTENT) return element.rounded_full();
	return radius === null ? element : element.rounded(radius);
}
function applyHover(element, bg, fg) {
	return element.hover((style) => (bg === null ? style : style.bg(bg)).text_color(fg));
}

// src/declarative-ui/definitions/agent-launch/theme-tokens.ts
const dangerColor = () => settings()?.dark ? AGENT_LAUNCH_OPTIONS__DANGER_COLOR_DARK : AGENT_LAUNCH_OPTIONS__DANGER_COLOR_LIGHT;
const themeTokens = () => new Proxy(theme(), { get: (tokens, key) => themeColor(tokens[key]) });

// src/declarative-ui/definitions/agent-launch/option-editor.ts
function jsonValidationBadge(editor, danger, t) {
	if (editor.error) return {
		text: `Invalid JSON · line ${editor.error.line}`,
		color: danger,
		bg: "#ef444414",
		border: "#ef444440"
	};
	if (editor.dirty) return {
		text: "Unsaved changes",
		color: t.working,
		bg: "#eab30814",
		border: "#eab30840"
	};
	return {
		text: "Valid JSON",
		color: t.done,
		bg: "#10b98114",
		border: "#10b98138"
	};
}
function optionEditorInput(editor, t, json, mono, danger) {
	return v_flex().mx(6).rounded(8).border_1().border_color(editor.error ? danger : t.border).bg(t.raised).child((json ? div().px(8).py(6).font_family(mono) : div().px(8).py(6)).child((json ? Textarea.new(editor.input).w_full().font_family(mono) : Textarea.new(editor.input).w_full()).text_size(json ? 11 : 12).text_color(t.foreground).bg("#00000000")));
}
function saveOptionEditorButton(menu, id, t) {
	return IconButton(`${menu.settingsContext ? AGENT_SETTINGS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX : AGENT_LAUNCH_OPTIONS__SAVE_OPTION_EDITOR_BUTTON_ID_PREFIX}${id}`, "Save", svg(PRODUCT_ASSET__SAVE_SVG).size(14), {
		t,
		size: 22,
		radius: 5,
		color: t.accent_foreground,
		bg: t.accent,
		tooltip: "Save",
		hover: false,
		onActivate: (_e, cx) => menu.saveOptionEditor(id, cx)
	});
}
function optionEditorElements(owner, id, t) {
	const option = owner.spec.options[id];
	const editor = owner.editors[id];
	const json = option.language === "json";
	const mono = settings()?.font_family ?? "JetBrains Mono";
	const danger = dangerColor();
	const badge = jsonValidationBadge(editor, danger, t);
	return [h_flex().mx(6).mt(2).gap(8).items_center().child(div().text_size(12).font_medium().text_color(t.foreground).child(option.label)).child(div().flex_1()).when(json, (el) => el.child(h_flex().items_center().justify_center().px(8).h(22).rounded(6).border_1().border_color(badge.border).bg(badge.bg).text_size(10).text_color(badge.color).child(badge.text))).when(!json, (el) => el.child(div().text_size(10).text_color(editor.dirty ? t.working : t.done).child(editor.dirty ? "Unsaved changes" : "Saved")).child(div().text_size(10).text_color(t.muted).child(`${editor.input.value().length} chars`))).child(saveOptionEditorButton(owner, id, t)), optionEditorInput(editor, t, json, mono, danger)];
}

// src/composables/agent-launch/configuration-loading.ts
async function loadAgentConfiguration(steps, cx) {
	try {
		const stored = await steps.read();
		steps.store(stored);
		cx.notify();
		const loaded = steps.parse(stored.snapshot);
		await steps.applySaved(loaded.saved, cx);
		steps.markLoaded();
		if (loaded.cachedModels?.length) steps.applyCachedModels(loaded.cachedModels, loaded.saved, cx);
		if (isFresh(loaded.cached, loaded.cachedModels)) return;
		await steps.checkCatalog(cx, loaded);
	} catch (error) {
		steps.reportError(error);
		cx.notify();
	}
}

// src/declarative-ui/definitions/agent-launch/agent-config-view.ts
function gridColumn(element, span, minWidth = 0) {
	return element.flex_basis(0).flex_grow(span).flex_shrink(1).min_w(minWidth);
}
const launchSpace = (p) => spaces().find((candidate) => candidate.id === p.space) ?? spaces().find((candidate) => candidate.active);
function resetDefaultsButton(settingsContext, t, onReset) {
	return h_flex().id(settingsContext ? AGENT_SETTINGS__RESET_LAUNCH_DEFAULTS_BUTTON_ID : AGENT_LAUNCH_OPTIONS__RESET_LAUNCH_DEFAULTS_BUTTON_ID).h(24).px(6).gap(6).items_center().rounded(6).cursor_pointer().hover((s) => s.bg(t.hover)).on_click(onReset).child(div().text_size(10).text_color(t.muted).child("Reset defaults")).child(svg(PRODUCT_ASSET__ROTATE_CCW_AGENT_FLYOUT_SVG).size(14).text_color(t.muted));
}
var AgentConfigCore = class {
	context() {
		return this.settingsContext ?? props() ?? {};
	}
	close() {
		this.closed = true;
	}
	init(_props, cx) {
		this.closed = false;
		this.key = this.context().key ?? "claude";
		this.spec = SPECS[this.key];
		this.values = {
			...defaultValues(this.spec),
			model: null,
			effort: null
		};
		this.models = null;
		this.error = "";
		this.hidden = /* @__PURE__ */ new Set();
		this.modelGroup = this.groupOption()?.group ?? null;
		this.groupOpen = false;
		this.showHidden = false;
		this.collapsedAdvanced = true;
		this.snapshot = null;
		this.open = null;
		this.providers = {};
		this.providerId = "none";
		this.cliModel = null;
		this.fast = false;
		this.hotTip = null;
		this.styles = BUILTIN_STYLES;
		this.naming = false;
		this.nameFocused = false;
		this.nameError = false;
		this.setupStyleInput();
		this.setupEditors();
		if (checking()) return;
		cx.spawn((taskCx) => this.loadSavedConfiguration(taskCx));
	}
	setupStyleInput() {
		this.styleInput = InputState.new({ placeholder: "style name" });
		this.styleInput.on("submit", (_e, eventCx) => this.createOutputStyle(eventCx));
		this.styleInput.on("change", (_e, eventCx) => {
			this.nameError = false;
			eventCx.notify();
		});
		this.styleInput.on("focus", () => {
			this.nameFocused = true;
		});
		this.styleInput.on("blur", (_e, eventCx) => {
			if (this.nameFocused) this.cancelOutputStyleCreation(eventCx);
		});
	}
	setupEditors() {
		this.editors = {};
		for (const [id, option] of Object.entries(this.spec.options)) {
			if (option.type !== "editor") continue;
			const editor = {
				input: TextareaState.new({
					value: option.default ?? "",
					rows: 3
				}),
				dirty: false,
				error: null
			};
			if (option.language === "json") editor.input.set_soft_wrap(false);
			editor.input.on("change", (_e, eventCx) => {
				editor.dirty = editor.input.value() !== this.values[id];
				eventCx.notify();
			});
			this.editors[id] = editor;
		}
	}
	async loadSavedConfiguration(cx) {
		await loadAgentConfiguration(this.configurationLoadSteps(), cx);
	}
	configurationLoadSteps() {
		return {
			read: readStoredAgentConfiguration,
			store: (stored) => {
				this.snapshot = stored.snapshot;
				this.litellmEnabled = stored.litellmEnabled;
			},
			parse: (snapshot) => parseLoadedAgentConfiguration(snapshot, this.key),
			applySaved: (saved, cx) => this.applySavedConfiguration(saved, cx),
			markLoaded: () => {
				if (this.settingsContext) this.settingsLoaded = true;
			},
			applyCachedModels: (models, saved, cx) => this.applyCachedModelCatalog(models, saved, cx),
			checkCatalog: (cx, loaded) => this.checkCatalog(cx, loaded.saved, loaded.cached, loaded.cachedModels),
			reportError: (error) => {
				if (!this.models?.length) this.error = modelListErrorMessage(error);
			}
		};
	}
	async applySavedConfiguration(saved, cx) {
		this.values = {
			...this.values,
			...readValues(this.spec, saved)
		};
		this.collapsedAdvanced = saved.advancedArgumentsCollapsed !== false;
		for (const [id, editor] of Object.entries(this.editors)) {
			if (this.spec.options[id].language === "json") this.values[id] = normalizeJson(this.values[id], this.spec.options[id].default);
			editor.input.set_value(this.values[id]);
		}
		if (this.hasSource("claudeOutputStyles")) this.loadOutputStyles(cx);
		this.hidden = new Set(saved.hidden ?? []);
		if (this.spec.options.provider) await this.loadProviders();
		if (this.groupOption()) this.modelGroup = readGroup(this.groupOption(), saved);
	}
	applyCachedModelCatalog(cachedModels, saved, cx) {
		this.models = cachedModels;
		this.restoreSavedModelSelection(saved);
		cx.notify();
		this.launchIfAsked(cx);
	}
	restoreSavedModelSelection(saved) {
		if (!this.models?.length) return;
		this.choose(pickModel(this.models, saved.model), saved.effort);
	}
	launchIfAsked(cx) {
		if (this.context().launchNow && this.current() && !this.launched) {
			this.launched = true;
			this.launch(cx);
		}
	}
	async checkCatalog(cx, saved, cached, cachedModels) {
		const { version, models } = await discoverModelCatalog(this.spec, cached?.version ?? null, () => this.listModels());
		if (JSON.stringify(models) !== JSON.stringify(cachedModels ?? [])) {
			this.models = models;
			const keep = models.find((m) => m.id === this.model);
			if (keep) this.choose(keep, this.effort);
			else this.restoreSavedModelSelection(saved);
			cx.notify();
		}
		this.launchIfAsked(cx);
		this.persistModelCatalog(version, models);
	}
	get model() {
		return this.values.model;
	}
	set model(id) {
		this.values.model = id;
	}
	get effort() {
		return this.values.effort;
	}
	set effort(level) {
		this.values.effort = level;
	}
	groupOption() {
		const model = this.spec.options.model;
		return this.providerId === "none" && model?.groups ? model : null;
	}
	hasSource(source) {
		return Object.values(this.spec.options).some((option) => option.source === source);
	}
	fastAvailable(model = this.current()) {
		return isFastModeAvailable(this.spec, this.providerId, model);
	}
	choose(model, effort) {
		selectModelAndEffort(this.values, this.spec, this.providerId, model, effort);
	}
	current() {
		return getSelectedModel(this.activeModels(), this.model);
	}
	async listModels() {
		return fetchAgentCLIModels(this.spec);
	}
	async loadProviders() {
		this.providers = await readProviderRecords();
		this.providerId = reconcileProviderId(this.providers, this.providerId);
		return this.providers;
	}
	activeModels() {
		return getAvailableModelsForSource(this.spec, this.key, this.providerId, this.models, this.providers?.[this.providerId]);
	}
	setProvider(id, cx) {
		this.open = null;
		if (id === this.providerId) return cx.notify();
		if (this.providerId === "none") this.cliModel = this.model;
		this.providerId = id;
		const list = this.activeModels() ?? [];
		const wanted = id === "none" ? this.cliModel : this.providers[id]?.selectedModel?.[this.key];
		this.choose(pickModel(list, wanted) ?? null);
		this.persistModelSelectionAndVisibility();
		cx.notify();
	}
	rememberProviderModel() {
		const id = this.providerId;
		const key = this.key;
		const model = this.model;
		this.savingProvider = (this.savingProvider ?? Promise.resolve()).then(() => rememberSelectedProviderModel(id, key, model));
	}
	persistModelSelectionAndVisibility() {
		const key = this.key;
		const { model, effort } = this;
		const hidden = [...this.hidden];
		const viaProvider = Boolean(this.spec.options.provider) && this.providerId !== "none";
		enqueueSettingsWrite(this, (all) => mergeAgentFields(all, key, {
			hidden,
			...viaProvider ? {} : {
				model,
				effort
			}
		}));
		if (viaProvider) this.rememberProviderModel();
	}
	toggleAdvancedArguments(cx) {
		this.collapsedAdvanced = !this.collapsedAdvanced;
		const collapsed = this.collapsedAdvanced;
		enqueueSettingsWrite(this, (all) => mergeAgentFields(all, this.key, { advancedArgumentsCollapsed: collapsed }));
		cx.notify();
	}
	persistModelGroupSelection() {
		const key = this.key;
		const group = this.modelGroup;
		enqueueSettingsWrite(this, (all) => mergeAgentFields(all, key, { group }));
	}
	persistLaunchPreset(patch = {}) {
		const preset = {
			...presetOf(this.spec, this.values),
			...patch
		};
		enqueueSettingsWrite(this, (all) => mergeLaunchPreset(all, this.key, preset));
	}
	setLaunchOptionValue(id, value, cx) {
		this.values[id] = value;
		this.open = null;
		this.persistLaunchPreset();
		cx.notify();
	}
	toggleCheckboxOption(id, item, cx) {
		const on = new Set(this.values[id]);
		if (on.has(item)) on.delete(item);
		else on.add(item);
		this.values[id] = [...on];
		this.persistLaunchPreset();
		cx.notify();
	}
	setAllCheckboxOptions(id, all, cx) {
		this.values[id] = all ? this.spec.options[id].items.map((item) => item.id) : [];
		this.persistLaunchPreset();
		cx.notify();
	}
	saveOptionEditor(id, cx) {
		const option = this.spec.options[id];
		const editor = this.editors[id];
		const raw = editor.input.value();
		try {
			const text = option.language === "json" ? formatJson(raw) : raw;
			if (text !== raw) editor.input.set_value(text);
			this.values[id] = text;
			editor.dirty = false;
			editor.error = null;
			this.persistLaunchPreset();
		} catch (error) {
			editor.error = describeJsonError(error, raw);
		}
		cx.notify();
	}
	resetLaunchDefaults(cx) {
		const fresh = defaultValues(this.spec);
		this.open = null;
		for (const id of Object.keys(fresh)) {
			this.values[id] = fresh[id];
			const editor = this.editors[id];
			if (editor) {
				editor.input.set_value(fresh[id]);
				editor.dirty = false;
				editor.error = null;
			}
		}
		this.persistLaunchPreset();
		cx.notify();
	}
	loadOutputStyles(cx) {
		cx.spawn(async (taskCx) => {
			const custom = await listCustomOutputStyles();
			if (this.closed) return;
			this.styles = [...BUILTIN_STYLES, ...custom.filter((n) => !BUILTIN_STYLES.includes(n))];
			taskCx.notify();
		});
	}
	openOutputStyleFile(name) {
		run(HERDR__COMMAND_ID.tabNew, {
			mod: MOD__FILES_ID,
			props: { file: `${styleDir()}/${name}.md` }
		});
	}
	selectOptionChoice(id, name, cx) {
		if (name !== "+ New style…") return this.setLaunchOptionValue(id, name, cx);
		this.open = null;
		this.naming = true;
		this.nameFocused = false;
		this.nameError = false;
		cx.timer.after(30, () => this.styleInput.focus());
		cx.notify();
	}
	cancelOutputStyleCreation(cx) {
		if (!this.naming) return;
		this.naming = false;
		this.nameFocused = false;
		this.nameError = false;
		this.styleInput.set_value("");
		cx.notify();
	}
	createOutputStyle(cx) {
		const name = this.styleInput.value().trim();
		if (!name) return this.cancelOutputStyleCreation(cx);
		if (!isValidOutputStyleName(name)) {
			this.nameError = true;
			cx.notify();
			return;
		}
		this.naming = false;
		this.nameFocused = false;
		this.styleInput.set_value("");
		const id = Object.keys(this.spec.options).find((key) => this.spec.options[key].source === "claudeOutputStyles");
		cx.spawn(async (taskCx) => {
			await ensureOutputStyleFile(name);
			this.values[String(id)] = name;
			this.persistLaunchPreset();
			this.loadOutputStyles(taskCx);
			this.openOutputStyleFile(name);
		});
		cx.notify();
	}
	persistModelCatalog(version, models) {
		const key = this.key;
		enqueueSettingsWrite(this, (all) => setCatalogEntry(all, key, {
			schema: 4,
			version,
			checkedAt: Date.now(),
			models
		}));
	}
	refresh(cx) {
		if (this.refreshing) return;
		this.refreshing = true;
		this.error = "";
		if (this.settingsContext) this.previewKey = null;
		const key = this.key;
		enqueueSettingsWrite(this, (all) => setCatalogEntry(all, key, null));
		cx.notify();
		cx.spawn(async (taskCx) => {
			try {
				const { version, models } = await discoverModelCatalog(this.spec, null, () => this.listModels());
				this.models = models;
				const pick = pickModel(models, this.model);
				this.choose(pick, this.effort);
				this.persistModelCatalog(version, models);
			} catch (e) {
				this.error = modelListErrorMessage(e);
			}
			this.refreshing = false;
			taskCx.notify();
		});
	}
	toggleModelVisibility(id) {
		if (this.hidden.has(id)) this.hidden.delete(id);
		else this.hidden.add(id);
		this.persistModelSelectionAndVisibility();
	}
	async buildAgentLaunchCommand(p, { preview = false } = {}) {
		const providerId = this.providerId;
		const values = { ...this.values };
		if (this.readAndValidateOptionEditors(values, preview)) return { blocked: true };
		const { providerMissing, ...launch } = await buildLaunchCommand({
			agentKey: this.key,
			spec: this.spec,
			values,
			baseArgv: p.argv,
			providerId,
			preview
		});
		if (providerMissing && !preview) {
			this.providerId = "none";
			this.open = null;
		}
		return launch;
	}
	readAndValidateOptionEditors(values, preview = false) {
		for (const [id, editor] of Object.entries(this.editors)) {
			values[id] = editor.input.value();
			if (this.spec.options[id].language === "json" && values[id].trim()) {
				const validation = validateJsonText(values[id]);
				if (!validation.valid) {
					if (!preview) {
						editor.error = describeJsonError(validation.error, values[id]);
						editor.dirty = values[id] !== this.values[id];
					}
					return true;
				}
			}
		}
		return false;
	}
	failLaunch(message, cx) {
		if (message) this.error = message;
		this.launching = false;
		cx?.notify();
	}
	async launch(cx) {
		const p = this.context();
		if (!this.current() || this.launching) return;
		this.launching = true;
		const space = launchSpace(p);
		if (this.settingsContext && (!space || space.machine)) {
			this.failLaunch(null, cx);
			return;
		}
		const manager = await readManagerSettings();
		const disabledMessage = agentDisabledMessage({
			key: p.key,
			name: p.name ?? p.key,
			remote: Boolean(space?.machine),
			disabled: manager.disabled
		});
		if (disabledMessage) {
			this.failLaunch(disabledMessage, cx);
			return;
		}
		const built = await this.buildAgentLaunchCommand(p);
		if (!built.argv) {
			this.failLaunch(built.error, cx);
			return;
		}
		const argv = withHerdrEnvArgv(built.argv, manager.herdrEnv);
		await this.startTerminal(p, space, argv, cx);
	}
	async startTerminal(p, space, argv, cx) {
		this.persistModelSelectionAndVisibility();
		if (this.spec.wrap?.after === "opencodeVariant") await this.rememberVariant();
		openAgentTab(space, argv);
		if (this.settingsContext) {
			this.launching = false;
			run(HERDR__COMMAND_ID.layoutSelect, {
				stack: LAYOUT__MAIN_CONTENT_ID,
				child: LAYOUT__TERMINAL_PAGE_ID
			});
			cx?.notify();
		} else {
			setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
			setShared(`${MOD__NEW_TAB_MENU_ID}.bounds`, null);
			closeOverlay(p.overlay);
			closeOverlay(p.menu);
		}
	}
	async rememberVariant() {
		if (this.effort == null) return;
		await rememberModelVariant(this.model, this.effort);
	}
	groupSelect(t) {
		const option = this.groupOption();
		return h_flex().id(this.settingsContext ? AGENT_SETTINGS__MODEL_GROUP_SELECT_TRIGGER_ID : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_SELECT_TRIGGER_ID).w(80).h(LIST_ITEM.height).px(8).gap(6).items_center().justify_between().rounded(LIST_ITEM.radius).border_1().border_color(this.groupOpen ? t.ring : t.input).bg(t.raised).cursor_pointer().on_click((_e, cx) => {
			this.groupOpen = !this.groupOpen;
			cx.notify();
		}).child(div().text_size(11).text_color(t.foreground).child(option.groups.find((g) => g.id === this.modelGroup)?.label ?? this.modelGroup)).child(div().text_size(10).text_color(t.muted).child("▾"));
	}
	shownModels() {
		if (!this.groupOption()) return this.activeModels() ?? [];
		return filterModelsByGroup(this.models ?? [], this.modelGroup);
	}
	withGroupFilter(el, t) {
		const option = this.groupOption();
		return el.child(h_flex().mx(6).mb(2).h(LIST_ITEM.height).px(4).gap(8).items_center().child(div().flex_1().text_size(11).text_color(t.muted).child("SHOW")).child(this.groupSelect(t))).when(this.groupOpen, (inner) => inner.child(v_flex().mx(6).mb(2).py(2).rounded(6).border_1().border_color(t.border).bg(t.popover).child(this.scrollArea(this.settingsContext ? AGENT_SETTINGS__MODEL_GROUP_LIST_ID : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_LIST_ID, option.groups.map((g) => this.selectionListItem(`${this.settingsContext ? AGENT_SETTINGS__MODEL_GROUP_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_GROUP_ITEM_ID_PREFIX}${g.id}`, t, 4).on_click((_e, cx) => {
			this.modelGroup = g.id;
			this.groupOpen = false;
			this.persistModelGroupSelection();
			cx.notify();
		}).child(div().flex_1().text_size(12).text_color(t.foreground).child(g.label)).when(this.modelGroup === g.id, (row) => row.child(div().text_color(t.accent).child("✓"))))))));
	}
	modelListOptions(t) {
		return {
			models: this.shownModels(),
			selectedModel: this.model,
			effort: this.effort,
			hidden: this.hidden,
			showHidden: this.showHidden,
			hotTip: this.hotTip,
			refreshing: this.refreshing,
			isSettingsSurface: this.settingsContext !== void 0,
			theme: t,
			withGroupFilter: this.groupOption() ? (element) => this.withGroupFilter(element, t) : void 0,
			scrollArea: (id, rows, fixedHeight) => this.scrollArea(id, rows, fixedHeight),
			onHoverTip: (optionId, hovered, cx) => {
				if (hovered) this.hotTip = optionId;
				else if (this.hotTip === optionId) this.hotTip = null;
				cx.notify();
			},
			onSelect: (model, effort, cx) => {
				this.choose(model, effort);
				this.open = null;
				this.groupOpen = false;
				this.persistModelSelectionAndVisibility();
				cx.notify();
			},
			onToggleVisibility: (id, cx) => {
				this.toggleModelVisibility(id);
				cx.notify();
			},
			onToggleHidden: (cx) => {
				this.showHidden = !this.showHidden;
				cx.notify();
			},
			onRefresh: (cx) => this.refresh(cx)
		};
	}
	modelList(t) {
		return modelList(this.modelListOptions(t));
	}
	fastHoverCardIds() {
		return this.settingsContext ? {
			trigger: AGENT_SETTINGS__FAST_HOVER_CARD_TRIGGER_ID,
			popup: AGENT_SETTINGS__FAST_HOVER_CARD_POPUP_ID
		} : {
			trigger: AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_TRIGGER_ID,
			popup: AGENT_LAUNCH_OPTIONS__FAST_HOVER_CARD_POPUP_ID
		};
	}
	tip(ids, optionId, label, trigger, full = false) {
		const lit = div().id(ids.trigger).when(full, (el) => el.w_full().flex_none()).on_hover((hovered, cx) => {
			if (hovered) this.hotTip = optionId;
			else if (this.hotTip === optionId) this.hotTip = null;
			cx.notify();
		}).child(trigger);
		return HoverCard.new(ids.popup).anchor("top_center").open_delay(150).close_delay(0).trigger(lit).content(this.hotTip === optionId ? hoverCardPopup(label) : div());
	}
	fieldLabelIcon(id, icon, label, t) {
		return this.tip(hoverCardIds("control", id, this.settingsContext !== void 0), id, label, div().size(18).flex_none().flex().items_center().justify_center().accessibility_label(label).child(svg(`${PRODUCT_ASSET_PREFIX__ASSETS}${icon}`).size(12).flex_none().text_color(t.foreground)));
	}
	agentIcon(t) {
		const p = this.context();
		const file = AGENT_LOGO_ICON_FILES[this.key];
		if (file) return svg(`${PRODUCT_ASSET_PREFIX__ASSETS}${file}`).size(18).text_color(t.foreground);
		const path = String(p.icon ?? "");
		if (path) return svg(path).size(18).text_color(t.foreground);
		return svg(PRODUCT_ASSET__BOT_SVG).size(18).text_color(t.muted);
	}
	providerRow(t, responsive = false) {
		const space = launchSpace(this.context());
		const enabled = !(!this.settingsContext && Boolean(space?.machine));
		const label = this.providerId === "none" ? this.spec.label : this.providers[this.providerId]?.name ?? "None";
		return v_flex().gap(2).when(!responsive, (el) => el.w(48)).when(responsive, (el) => el.w_full().min_w(0)).when(!enabled, (el) => el.opacity(.5)).role("group").accessibility_label(`Model source: ${label}`).child(this.fieldLabelIcon("source-head", "hard-drive.svg", `Model source: ${label}`, t)).child(this.selectionListContainer(this.modelSourceSelectionList(t, enabled), t));
	}
	modelSourceSelectionList(t, enabled) {
		const rows = [{
			id: "none",
			label: this.spec.label,
			icon: div().size(24).flex_none().flex().items_center().justify_center().rounded(6).bg(t.raised).child(this.agentIcon(t))
		}, ...Object.entries(this.providers ?? {}).map(([id, record]) => ({
			id,
			label: record?.name ?? id,
			icon: providerIcon(record, t, this.litellmEnabled)
		}))];
		return v_flex().gap(2).child(this.scrollArea(this.settingsContext ? AGENT_SETTINGS__MODEL_SOURCE_LIST_ID : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_LIST_ID, rows.map((option) => this.tip(hoverCardIds("source", option.id, this.settingsContext !== void 0), `${this.settingsContext ? AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX}${option.id}`, option.label, this.selectionListItem(`${this.settingsContext ? AGENT_SETTINGS__MODEL_SOURCE_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__MODEL_SOURCE_ITEM_ID_PREFIX}${option.id}`, t, 0).w_full().pl(8).pr(2).gap(4).justify_start().accessibility_label(option.label).when(!enabled, (el) => el.opacity(.5)).when(enabled, (el) => el.on_click((_e, cx) => this.setProvider(option.id, cx))).child(option.icon).child(div().flex_1()).child(selectionMark(this.providerId === option.id, t)), true)), true));
	}
	sectionHeading(title, t, first = false) {
		const advanced = title === "HARNESS CLI ADVANCED ARGUMENTS";
		return h_flex().mx(8).mt(first ? 6 : 12).mb(8).items_center().gap(6).text_size(10).font_medium().text_color(t.dim).when(advanced, (el) => el.id(this.settingsContext ? AGENT_SETTINGS__ADVANCED_ARGUMENTS_TOGGLE_ID : AGENT_LAUNCH_OPTIONS__ADVANCED_ARGUMENTS_TOGGLE_ID).role("button").accessibility_label(`${title}, ${this.collapsedAdvanced ? "collapsed" : "expanded"}`).cursor_pointer().on_click((_e, cx) => this.toggleAdvancedArguments(cx))).child(div().flex_1().child(title)).when(advanced, (el) => el.child(div().flex_none().text_size(12).child(this.collapsedAdvanced ? "›" : "⌄")));
	}
	separator(t) {
		return div().h(1).mx(6).mt(14).bg(t.border);
	}
	openProviders() {
		const p = this.context();
		run(HERDR__COMMAND_ID.layoutSelect, {
			stack: LAYOUT__MAIN_CONTENT_ID,
			child: LAYOUT__MODEL_PROVIDERS_PAGE_ID
		});
		setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
		setShared(`${MOD__NEW_TAB_MENU_ID}.bounds`, null);
		if (!this.settingsContext) {
			closeOverlay(p.overlay);
			closeOverlay(p.menu);
		}
	}
	effortList(t) {
		return this.scrollArea(this.settingsContext ? AGENT_SETTINGS__EFFORT_LIST_ID : AGENT_LAUNCH_OPTIONS__EFFORT_LIST_ID, (this.current()?.efforts ?? []).map((e) => this.selectionListItem(`${this.settingsContext ? AGENT_SETTINGS__EFFORT_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__EFFORT_ITEM_ID_PREFIX}${e}`, t).on_click((_e, cx) => {
			this.effort = e;
			this.open = null;
			this.persistModelSelectionAndVisibility();
			cx.notify();
		}).child(div().flex_1().child(EFFORT_LABEL[e] ?? e)).child(selectionMark(this.effort === e, t))), true);
	}
	selectionListItem(id, t, horizontalMargin) {
		return SelectionListItem(id, t, horizontalMargin);
	}
	scrollArea(id, rows, fixedHeight = false) {
		return SelectionScrollArea(id, rows, fixedHeight);
	}
	selectTrigger(options) {
		return SelectTrigger(options);
	}
	selectTriggerId(id) {
		const settingsSurface = this.settingsContext !== void 0;
		if (id === "model") return settingsSurface ? AGENT_SETTINGS__MODEL_SELECT_TRIGGER_ID : AGENT_LAUNCH_OPTIONS__MODEL_SELECT_TRIGGER_ID;
		if (id === "effort") return settingsSurface ? AGENT_SETTINGS__EFFORT_SELECT_TRIGGER_ID : AGENT_LAUNCH_OPTIONS__EFFORT_SELECT_TRIGGER_ID;
		return `${settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_TRIGGER_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_TRIGGER_ID_PREFIX}${id}`;
	}
	selectList(listId, options, current, onPick, t) {
		return SelectList({
			listId,
			options,
			current,
			onPick,
			t
		});
	}
	toggleOptionSelect(id, cx) {
		this.open = this.open === id ? null : id;
		this.groupOpen = false;
		cx.notify();
	}
	renderOptionField(id, t) {
		const option = this.spec.options[id];
		if (option.type === "model") return this.selectTrigger({
			id: this.selectTriggerId(id),
			label: option.label,
			value: this.current()?.label ?? "…",
			open: this.open === "model",
			onToggle: (cx) => this.toggleOptionSelect("model", cx),
			t
		});
		if (option.type === "effort") {
			if ((this.current()?.efforts ?? []).length === 0) return null;
			return this.selectTrigger({
				id: this.selectTriggerId(id),
				label: option.label,
				value: EFFORT_LABEL[this.effort] ?? this.effort ?? "…",
				open: this.open === "effort",
				onToggle: (cx) => this.toggleOptionSelect("effort", cx),
				t
			});
		}
		if (option.type === "toggle") return this.booleanOptionToggle(id, option, t);
		return this.optionSelectTrigger(id, option, t);
	}
	optionSelectTrigger(id, option, t) {
		const styles = option.source === "claudeOutputStyles";
		return this.selectTrigger({
			id: this.selectTriggerId(id),
			label: this.getOptionFieldLabel(option, styles),
			value: this.values[id],
			open: this.open === id || styles && this.naming,
			onToggle: (cx) => {
				if (styles && this.naming) return;
				this.toggleOptionSelect(id, cx);
			},
			t,
			valueEl: styles && this.naming ? this.outputStyleNameInput() : null,
			borderColor: styles && this.nameError ? dangerColor() : null
		});
	}
	getOptionFieldLabel(option, styles) {
		if (styles && this.nameError) return "LETTERS, DIGITS, - _ ONLY";
		return styles && this.naming ? "NEW OUTPUT STYLE" : option.label;
	}
	outputStyleNameInput() {
		return div().flex_1().min_w(0).on_key_down((e, cx) => {
			if (e.key === "escape") {
				this.cancelOutputStyleCreation(cx);
				cx.stop_propagation();
			}
		}).child(Input.new(this.styleInput));
	}
	renderOptionSelectionList(id, t) {
		const option = this.spec.options[id];
		if (option.type === "model") return this.modelList(t);
		if (option.type === "effort") return this.effortList(t);
		if (option.type === "toggle") return v_flex();
		const choices = option.source === "claudeOutputStyles" ? [...this.styles, NEW_STYLE] : option.choices;
		const settingsSurface = this.settingsContext !== void 0;
		const itemIdPrefix = settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_ITEM_ID_PREFIX;
		const items = choices.map((value) => {
			let itemId = `${itemIdPrefix}${id}-${value}`;
			if (value === "+ New style…") itemId = settingsSurface ? AGENT_SETTINGS__OUTPUT_STYLE_CREATE_NEW_ID : AGENT_LAUNCH_OPTIONS__OUTPUT_STYLE_CREATE_NEW_ID;
			return {
				id: itemId,
				label: value,
				value
			};
		});
		return this.selectList(`${settingsSurface ? AGENT_SETTINGS__OPTION_SELECT_LIST_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_SELECT_LIST_ID_PREFIX}${id}`, items, this.values[id], (name, cx) => this.selectOptionChoice(id, name, cx), t);
	}
	selectFieldGroup(ids, t) {
		const box = (list) => v_flex().mx(6).py(4).rounded(8).border_1().border_color(t.border).bg(t.popover).child(list);
		const cells = ids.map((id) => this.renderOptionField(id, t)).filter(Boolean);
		return [h_flex().mx(6).gap(8).children(cells), ...ids.filter((id) => this.open === id && this.renderOptionField(id, t)).map((id) => box(this.renderOptionSelectionList(id, t)))];
	}
	checkboxOptionAction(id, label, all, t) {
		let actionId;
		if (all) actionId = this.settingsContext ? `${AGENT_SETTINGS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}${id}` : `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_SELECT_ALL_ID_PREFIX}${id}`;
		else actionId = this.settingsContext ? `${AGENT_SETTINGS__OPTION_CHECKBOX_CLEAR_ID_PREFIX}${id}` : `${AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_CLEAR_ID_PREFIX}${id}`;
		return div().id(actionId).cursor_pointer().text_size(10).text_color(t.accent).hover((s) => s.opacity(.7)).on_click((_e, cx) => this.setAllCheckboxOptions(id, all, cx)).child(label);
	}
	checkboxGroup(id, t) {
		const option = this.spec.options[id];
		const on = new Set(this.values[id]);
		const settingsSurface = this.settingsContext !== void 0;
		return v_flex().mx(6).py(6).px(10).gap(4).rounded(7).border_1().border_color(t.input).bg(t.raised).child(h_flex().gap(8).items_center().child(div().flex_1().text_size(9).text_color(t.dim).child(option.label)).when(option.bulk, (el) => el.child(this.checkboxOptionAction(id, "all", true, t)).child(this.checkboxOptionAction(id, "clear", false, t)))).child(this.scrollArea(`${settingsSurface ? AGENT_SETTINGS__OPTION_CHECKBOX_LIST_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_LIST_ID_PREFIX}${id}`, option.items.map((item) => {
			const checked = on.has(item.id);
			return this.selectionListItem(`${settingsSurface ? AGENT_SETTINGS__OPTION_CHECKBOX_ITEM_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_CHECKBOX_ITEM_ID_PREFIX}${id}-${item.id}`, t, 0).flex_shrink(0).on_click((_e, cx) => this.toggleCheckboxOption(id, item.id, cx)).child(div().size(14).flex_none().flex().items_center().justify_center().rounded(3).border_1().border_color(checked ? t.accent : t.muted).text_size(10).text_color(t.accent).child(checked ? "✓" : "")).child(item.label ?? item.id);
		})));
	}
	sectionBody(section, t) {
		if (section.title === "HARNESS CLI ARGUMENTS") return this.launchArgumentsForm(t);
		const rows = this.spec.ui?.rows ?? [];
		const done = /* @__PURE__ */ new Set();
		const parts = [];
		for (const id of section.options) {
			if (done.has(id)) continue;
			const option = this.spec.options[id];
			const row = rows.find((ids) => ids.includes(id));
			if (row) {
				const ids = row.filter((rowId) => section.options.includes(rowId));
				ids.forEach((rowId) => done.add(rowId));
				parts.push(...this.selectFieldGroup(ids, t));
			} else if (option.type === "provider") parts.push(this.providerRow(t));
			else if (option.type === "checklist") parts.push(this.checkboxGroup(id, t));
			else if (option.type === "editor") parts.push(...optionEditorElements(this, id, t));
			else parts.push(...this.selectFieldGroup([id], t));
		}
		return v_flex().w_full().gap(section.gap ?? 8).children(parts);
	}
	launchArgumentsForm(t) {
		return h_flex().w_full().min_w(0).mx(6).gap(10).items_start().child(gridColumn(this.providerRow(t, true), 2, 48)).child(gridColumn(this.modelSelectionField(t), 6)).child(gridColumn(this.effortRadioGroup(t), 3, 78)).when(this.spec.options.fast, (el) => el.child(gridColumn(this.fastModeToggle(t), 1, 30)));
	}
	selectionListContainer(list, t) {
		return v_flex().mx(6).py(4).rounded(8).border_1().border_color(t.border).bg(t.popover).child(list);
	}
	modelSelectionField(t) {
		return v_flex().gap(2).child(this.fieldLabelIcon("model-head", "bot.svg", "Model", t)).child(this.selectionListContainer(this.modelList(t), t)).min_w(0);
	}
	effortRadioGroup(t) {
		const efforts = this.current()?.efforts ?? [];
		return v_flex().gap(2).child(this.fieldLabelIcon("effort-head", "sliders-horizontal.svg", "Effort", t)).child(efforts.length ? this.selectionListContainer(this.effortList(t), t) : div().px(4).py(2).rounded(4).bg(t.raised).text_size(10).text_color(t.muted).child("—"));
	}
	fastModeToggle(t) {
		const on = Boolean(this.values.fast);
		const enabled = this.fastAvailable();
		const button = fastModeButton({
			id: this.settingsContext ? AGENT_SETTINGS__FAST_MODE_TOGGLE_ID : AGENT_LAUNCH_OPTIONS__FAST_MODE_TOGGLE_ID,
			on,
			enabled,
			t,
			onToggle: (cx) => {
				this.values.fast = !on;
				this.persistLaunchPreset();
				cx.notify();
			}
		});
		return v_flex().gap(2).flex_none().child(div().h(18)).child(this.tip(this.fastHoverCardIds(), "fast", enabled ? "Fast mode" : "Fast mode is unavailable for this model", button));
	}
	booleanOptionToggle(id, option, t) {
		const on = Boolean(this.values[id]);
		return booleanOptionToggle(option.label, {
			id: `${this.settingsContext ? AGENT_SETTINGS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX : AGENT_LAUNCH_OPTIONS__OPTION_BOOLEAN_TOGGLE_ID_PREFIX}${id}`,
			on,
			enabled: id === "fast" ? this.fastAvailable() : true,
			t,
			onToggle: (cx) => {
				this.values[id] = !on;
				this.persistLaunchPreset();
				cx.notify();
			}
		});
	}
	openAgentSettings() {
		const p = this.context();
		setShared("agent-manager.open-agent", { key: this.key });
		run(`${MOD__HEADER_ID}.agent-settings`);
		setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
		setShared(`${MOD__NEW_TAB_MENU_ID}.bounds`, null);
		closeOverlay(p.overlay);
		closeOverlay(p.menu);
	}
	showSettingsShortcut() {
		return !this.settingsContext;
	}
	resetDefaultsButton(t) {
		return resetDefaultsButton(this.settingsContext, t, (_e, cx) => this.resetLaunchDefaults(cx));
	}
	header(t) {
		return h_flex().h(26).mx(6).mb(2).gap(8).items_center().child(div().text_size(13).font_medium().text_color(t.foreground).child(this.settingsContext ? "Harness CLI arguments" : this.spec.label)).child(div().flex_1()).when(this.models && this.spec.ui?.reset, (el) => el.child(this.resetDefaultsButton(t))).when(this.showSettingsShortcut(), (el) => el.child(IconButton(this.settingsContext ? AGENT_SETTINGS__OPEN_AGENT_SETTINGS_BUTTON_ID : AGENT_LAUNCH_OPTIONS__OPEN_AGENT_SETTINGS_BUTTON_ID, "Open " + this.spec.label + " settings", svg(PRODUCT_ASSET__BOT_SVG).size(19), {
			t: {
				muted: t.muted,
				foreground: t.foreground,
				background: t.background,
				hover: t.hover,
				dim: t.dim
			},
			size: 26,
			radius: null,
			hoverBg: null,
			tooltip: "Open agent settings on this computer",
			onActivate: (_e, cx) => {
				cx.stop_propagation();
				this.openAgentSettings();
			}
		})));
	}
	previewSignature(argv) {
		return buildCommandPreviewSignature({
			argv,
			values: this.values,
			providerId: this.providerId,
			hasSelectedModel: Boolean(this.current()),
			herdrEnvEnabled: this.settingsContext?.herdrEnv !== false,
			editorValues: Object.entries(this.editors ?? {}).map(([id, editor]) => [id, editor.input.value()])
		});
	}
	async buildLaunchCommandPreview(argv) {
		if (!this.settingsLoaded || !this.current()) return { error: "Choose an available model before previewing the command." };
		const result = await this.buildAgentLaunchCommand({ argv }, { preview: true });
		if (result.argv) result.argv = withHerdrEnvArgv(result.argv, this.settingsContext?.herdrEnv !== false);
		return result.argv ? result : { error: result.error ?? "Fix invalid JSON to preview the command." };
	}
	refreshLaunchCommandPreview(argv, cx) {
		const signature = this.previewSignature(argv);
		if (signature === this.previewKey) return;
		this.previewKey = signature;
		const generation = this.commandPreviewGeneration = (this.commandPreviewGeneration ?? 0) + 1;
		this.previewResult = null;
		cx.spawn(async (taskCx) => {
			let result;
			try {
				result = await this.buildLaunchCommandPreview(argv);
			} catch (e) {
				result = { error: errorMessage(e) };
			}
			if (this.closed || this.previewKey !== signature || this.commandPreviewGeneration !== generation) return;
			this.previewResult = result;
			taskCx.notify();
		});
	}
	renderSettings(t, cx, { argv, format, copy, enabled = false }) {
		if (this.settingsLoaded && this.models) this.refreshLaunchCommandPreview(argv, cx);
		const preview = this.previewResult;
		const command = preview?.argv ? format(preview.argv) : null;
		return v_flex().id(AGENT_SETTINGS__LAUNCH_CONFIGURATION_FORM_ID).w_full().min_w(0).gap(6).child(this.header(t)).when(!this.models && !this.error, (el) => el.child(div().px(8).py(6).text_color(t.muted).child("Loading models…"))).when(Boolean(this.error), (el) => el.child(div().px(8).py(6).text_color(t.blocked).child(this.error))).when(Boolean(this.settingsSaveError), (el) => el.child(div().px(8).text_color(t.blocked).child("Could not save: " + this.settingsSaveError))).when(this.settingsLoaded, (el) => el.children(sectionsOf(this.spec).flatMap((section, at) => [
			...at ? [this.separator(t)] : [],
			this.sectionHeading(section.title, t, at === 0),
			...section.title === "HARNESS CLI ADVANCED ARGUMENTS" && this.collapsedAdvanced ? [] : [this.sectionBody(section, t)]
		]))).child(this.separator(t)).child(launchCommandPreview(t, {
			command,
			argv,
			copy,
			unavailable: this.error ? "Command preview unavailable." : "Building command…",
			previewError: this.previewResult?.error,
			herdrEnvEnabled: this.settingsContext?.herdrEnv !== false,
			showOpencodeVariantNote: this.spec.wrap?.after === "opencodeVariant",
			isSettingsSurface: Boolean(this.settingsContext),
			isPreviewCurrent: () => this.previewKey === this.previewSignature(argv)
		})).child(this.settingsLaunchActions(t, {
			command,
			argv,
			enabled
		}));
	}
	settingsLaunchActions(t, { command, argv, enabled }) {
		const active = (spaces() ?? []).find((space) => space.active);
		const canLaunch = Boolean(command && enabled && active && !active.machine && !this.launching);
		return h_flex().items_center().gap(8).child(div().flex_1().text_size(11).text_color(t.muted).child("Selections save automatically. Text editors have their own Save control.")).child(div().id(this.settingsContext ? AGENT_SETTINGS__LAUNCH_AGENT_BUTTON_ID : AGENT_LAUNCH_OPTIONS__LAUNCH_AGENT_BUTTON_ID).h(30).px(12).rounded(7).flex().items_center().justify_center().role("button").accessibility_label("Launch terminal").bg(canLaunch ? t.accent : t.raised).text_color(canLaunch ? t.accent_foreground : t.muted).tooltip(active?.machine ? "Choose a local workspace to launch this agent" : "Launch with the current configuration").when(canLaunch, (el) => el.cursor_pointer().on_click((_e, eventCx) => {
			if (this.previewKey !== this.previewSignature(argv)) return;
			this.settingsContext = {
				...this.settingsContext,
				argv,
				space: active.id
			};
			this.launch(eventCx);
		})).child("Launch terminal"));
	}
	closeAgentLaunchOptionsOverlays() {
		const p = props();
		setShared(MOD__AGENT_LAUNCH_OPTIONS_ID, null);
		setShared(`${MOD__NEW_TAB_MENU_ID}.bounds`, null);
		if (p?.overlay) closeOverlay(p.overlay);
		if (p?.menu) closeOverlay(p.menu);
	}
	handleMouseDownOut(e, cx) {
		const bounds = shared(`${MOD__NEW_TAB_MENU_ID}.bounds`);
		if (bounds && e.position.x >= bounds.left && e.position.x <= bounds.right && e.position.y >= bounds.top && e.position.y <= bounds.bottom) return;
		this.closeAgentLaunchOptionsOverlays();
		cx.stop_propagation();
	}
	handleKeyDown(e, cx) {
		if (e.key !== "escape") return;
		this.closeAgentLaunchOptionsOverlays();
		cx.stop_propagation();
	}
	rootId() {
		return this.settingsContext ? AGENT_SETTINGS__HARNESS_OPTIONS_ROOT_ID : AGENT_LAUNCH_OPTIONS__ROOT_ID;
	}
	render() {
		const t = themeTokens();
		const sections = sectionsOf(this.spec);
		return v_flex().id(this.rootId()).on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_mouse_down_out((e, cx) => this.handleMouseDownOut(e, cx)).on_key_down((e, cx) => this.handleKeyDown(e, cx)).w_full().p(6).gap(2).bg(t.popover).text_size(12).when(this.models || this.showSettingsShortcut(), (el) => el.child(this.header(t))).when(!this.models && !this.error, (el) => el.child(div().px(14).py(6).text_color(t.muted).child("Loading models…"))).when(Boolean(this.error), (el) => el.child(div().px(14).py(6).text_color(t.blocked).child(this.error))).when(this.models, (el) => el.children(sections.flatMap((section, at) => [
			...at > 0 ? [this.separator(t)] : [],
			this.sectionHeading(section.title, t, at === 0),
			...section.title === "HARNESS CLI ADVANCED ARGUMENTS" && this.collapsedAdvanced ? [] : [this.sectionBody(section, t)]
		]))).child(h_flex().id(this.settingsContext ? AGENT_SETTINGS__LAUNCH_ACTION_BAR_ID : AGENT_LAUNCH_OPTIONS__LAUNCH_ACTION_BAR_ID).h(34).mx(6).mt(14).px(12).gap(8).items_center().rounded(7).cursor_pointer().role("button").accessibility_label("Launch terminal").bg(t.accent).text_color(t.background).on_click((_e, cx) => this.launch(cx)).child(svg(PRODUCT_ASSET__SQUARE_TERMINAL_AGENT_FLYOUT_SVG).size(16).flex_none()).child(div().flex_1().child("Launch terminal")).child(div().flex_none().text_size(13).child("↵")));
	}
};
var EmptyBase = class {};
function installCoreDescriptors(prototype) {
	const descriptors = Object.getOwnPropertyDescriptors(AgentConfigCore.prototype);
	Reflect.deleteProperty(descriptors, "constructor");
	Object.defineProperties(prototype, descriptors);
}
function createAgentConfigClass(Base) {
	if (Base) {
		class AgentConfig extends Base {}
		installCoreDescriptors(AgentConfig.prototype);
		return AgentConfig;
	}
	class AgentConfig extends EmptyBase {}
	installCoreDescriptors(AgentConfig.prototype);
	return AgentConfig;
}

// src/declarative-ui/definitions/agent-launch/native-agent-launch-options.ts
var native_agent_launch_options_default = createAgentConfigClass(View);

export { native_agent_launch_options_default as default };
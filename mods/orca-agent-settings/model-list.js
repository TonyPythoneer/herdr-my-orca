import { AGENT_LAUNCH_OPTIONS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID, AGENT_LAUNCH_OPTIONS__MODEL_LIST_ID, AGENT_LAUNCH_OPTIONS__MODEL_SELECTION_ITEM_ID_PREFIX, AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID, AGENT_LAUNCH_OPTIONS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX } from "./agent-launch-options-ids.js";
import { AGENT_SETTINGS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID, AGENT_SETTINGS__MODEL_LIST_ID, AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX, AGENT_SETTINGS__REFRESH_MODEL_LIST_BUTTON_ID, AGENT_SETTINGS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX } from "./agent-settings-ids.js";
import { hoverCardIds, hoverCardPopup } from "./hover-card-popup.js";
import { ModelSelectionItem } from "./model-selection-item.js";
import { AGENT_LAUNCH_OPTIONS__HOVER_CARD_CLOSE_DELAY_MS, AGENT_LAUNCH_OPTIONS__HOVER_CARD_OPEN_DELAY_MS } from "./agent-launch-options.js";
import { LIST_ITEM } from "./list-viewport.js";
import { div } from "gpui-kit";
import { HoverCard, v_flex } from "gpui-base";

                                            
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

export { modelList };

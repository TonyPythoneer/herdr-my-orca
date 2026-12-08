import {
  AGENT_LAUNCH_OPTIONS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID,
  AGENT_LAUNCH_OPTIONS__MODEL_SELECTION_ITEM_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID,
  AGENT_LAUNCH_OPTIONS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX,
  AGENT_LAUNCH_OPTIONS__MODEL_LIST_ID,
} from "@/config/definitions/ui-ids/agent-launch-options-ids";
import {
  AGENT_SETTINGS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID,
  AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX,
  AGENT_SETTINGS__REFRESH_MODEL_LIST_BUTTON_ID,
  AGENT_SETTINGS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX,
  AGENT_SETTINGS__MODEL_LIST_ID,
} from "@/config/definitions/ui-ids/agent-settings-ids";
import { hoverCardIds, hoverCardPopup } from "@/ui/overlays/agent-launch-options/hover-card-popup";
import { ModelSelectionItem } from "@/ui/overlays/agent-launch-options/model-selection-item";
import {
  AGENT_LAUNCH_OPTIONS__HOVER_CARD_CLOSE_DELAY_MS,
  AGENT_LAUNCH_OPTIONS__HOVER_CARD_OPEN_DELAY_MS,
} from "@/config/ui-settings/agent-launch-options";
import { LIST_ITEM } from "@/ui/components/list-viewport";
import { type Color, type Context, type Element } from "gpui-kit";
import type { CatalogModel } from "@/stores/provider/model-catalog";

export type ModelListTheme = Record<string, Color> & {
  accent: Color;
  surface: Color;
  hover: Color;
};

type ModelListOptions = {
  models: CatalogModel[];
  selectedModel: string | null;
  effort: string | null | undefined;
  hidden: Set<string>;
  showHidden: boolean;
  hotTip: string | null;
  refreshing: boolean;
  isSettingsSurface: boolean;
  theme: ModelListTheme;
  withGroupFilter?: (element: Element) => Element;
  scrollArea: (id: string, rows: Element[], fixedHeight?: boolean) => Element;
  onHoverTip: (optionId: string, hovered: boolean, cx: Context) => void;
  onSelect: (model: CatalogModel, effort: string | null | undefined, cx: Context) => void;
  onToggleVisibility: (id: string, cx: Context) => void;
  onToggleHidden: (cx: Context) => void;
  onRefresh: (cx: Context) => void;
};

function modelSelectionItem(model: CatalogModel, options: ModelListOptions): Element {
  const { isSettingsSurface, selectedModel, effort, hidden, hotTip, theme } = options;
  const ids = hoverCardIds("model", model.id, isSettingsSurface);
  const trigger = (
    <div
      id={ids.trigger}
      w_full
      flex_none
      on_hover={(hovered, cx) => options.onHoverTip(`model-${model.id}`, hovered, cx)}
    >
      <ModelSelectionItem
        itemIdPrefix={
          isSettingsSurface
            ? AGENT_SETTINGS__MODEL_SELECTION_ITEM_ID_PREFIX
            : AGENT_LAUNCH_OPTIONS__MODEL_SELECTION_ITEM_ID_PREFIX
        }
        visibilityIdPrefix={
          isSettingsSurface
            ? AGENT_SETTINGS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX
            : AGENT_LAUNCH_OPTIONS__TOGGLE_MODEL_VISIBILITY_BUTTON_ID_PREFIX
        }
        model={model}
        isSelected={selectedModel === model.id}
        isHidden={hidden.has(model.id)}
        theme={theme}
        onSelect={(cx) => options.onSelect(model, effort, cx)}
        onToggleVisibility={(cx) => options.onToggleVisibility(model.id, cx)}
      />
    </div>
  );
  return (
    <HoverCard
      id={ids.popup}
      anchor="top_center"
      open_delay={AGENT_LAUNCH_OPTIONS__HOVER_CARD_OPEN_DELAY_MS}
      close_delay={AGENT_LAUNCH_OPTIONS__HOVER_CARD_CLOSE_DELAY_MS}
      trigger={trigger}
      content={hotTip === `model-${model.id}` ? hoverCardPopup(model.label) : <div />}
    />
  );
}

function hiddenRows(hiddenModels: CatalogModel[], options: ModelListOptions): Element[] {
  if (hiddenModels.length === 0) return [];
  const { isSettingsSurface, showHidden, theme } = options;
  return [
    <div
      id={
        isSettingsSurface
          ? AGENT_SETTINGS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID
          : AGENT_LAUNCH_OPTIONS__HIDDEN_MODELS_COLLAPSIBLE_PANEL_ID
      }
      px={14}
      pt={6}
      text_size={11}
      text_color={theme.dim}
      cursor_pointer
      on_click={(_e, cx) => options.onToggleHidden(cx)}
    >
      -- hidden --
    </div>,
    ...(showHidden ? hiddenModels.map((model) => modelSelectionItem(model, options)) : []),
  ];
}

export function modelList(
  options: ModelListOptions,
  { refreshRowHeightPx = LIST_ITEM.height }: { refreshRowHeightPx?: number } = {},
): Element {
  const visible = options.models.filter((model) => !options.hidden.has(model.id));
  const hiddenModels = options.models.filter((model) => options.hidden.has(model.id));
  const rows = [
    ...visible.map((model) => modelSelectionItem(model, options)),
    ...hiddenRows(hiddenModels, options),
  ];
  const refreshId = options.isSettingsSurface
    ? AGENT_SETTINGS__REFRESH_MODEL_LIST_BUTTON_ID
    : AGENT_LAUNCH_OPTIONS__REFRESH_MODEL_LIST_BUTTON_ID;
  const list = (
    <v_flex gap={2}>
      {options.scrollArea(
        options.isSettingsSurface
          ? AGENT_SETTINGS__MODEL_LIST_ID
          : AGENT_LAUNCH_OPTIONS__MODEL_LIST_ID,
        rows,
        true,
      )}
      <div
        id={refreshId}
        mx={6}
        px={4}
        h={refreshRowHeightPx}
        flex
        items_center
        text_size={11}
        text_color={options.theme.muted}
        cursor_pointer
        on_click={(_e, cx) => options.onRefresh(cx)}
      >
        {options.refreshing ? "Refreshing…" : "↻ Refresh list"}
      </div>
    </v_flex>
  );
  return options.withGroupFilter?.(list) ?? list;
}

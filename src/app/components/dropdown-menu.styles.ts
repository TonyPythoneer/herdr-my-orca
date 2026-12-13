import {
  LIST_ROW__HEIGHT_PX,
  LIST_ROW__INNER_GAP_PX,
  LIST_ROW__PADDING_X_PX,
  LIST_ROW__RADIUS_PX,
  LIST_ROW__TEXT_SIZE_PX,
} from "@/settings/ui-settings/primitives/list-viewport-geometry";
import {
  SELECTION_LIST_ITEM__OFFSET_PX,
  SELECT_ICON__TEXT_SIZE_PX,
  SELECT_LABEL__TEXT_SIZE_PX,
  SELECT_TRIGGER__GAP_PX,
  SELECT_TRIGGER__HEIGHT_PX,
  SELECT_TRIGGER__PADDING_X_PX,
  SELECT_TRIGGER__RADIUS_PX,
  SELECT_VALUE__TEXT_SIZE_PX,
} from "@/settings/ui-settings/primitives/select-geometry";
import type { Style } from "@/app/runtime/style-properties";
import { defineStyles } from "@/app/runtime/styles";

export type MenuItemSlot = "item" | "itemLeading" | "itemLabel" | "itemTrailing";
export type MenuTriggerSlot = "trigger" | "triggerLabel" | "triggerValue" | "triggerIcon";

const empty: Style = {};

export const menuItemStyles = defineStyles<MenuItemSlot, Record<string, Record<string, unknown>>>(
  "menu-item",
  {
    slots: {
      item: {
        height: LIST_ROW__HEIGHT_PX,
        marginX: SELECTION_LIST_ITEM__OFFSET_PX,
        paddingX: LIST_ROW__PADDING_X_PX,
        gap: LIST_ROW__INNER_GAP_PX,
        alignItems: "center",
        radius: LIST_ROW__RADIUS_PX,
        fontSize: LIST_ROW__TEXT_SIZE_PX,
        cursor: "pointer",
        hover: { background: "hover" },
      },
      itemLeading: empty,
      itemLabel: empty,
      itemTrailing: empty,
    },
  },
);

export const selectTriggerStyles = defineStyles<
  MenuTriggerSlot,
  Record<string, Record<string, unknown>>
>("select-trigger", {
  slots: {
    trigger: {
      flex: 1,
      minWidth: 0,
      height: SELECT_TRIGGER__HEIGHT_PX,
      paddingX: SELECT_TRIGGER__PADDING_X_PX,
      gap: SELECT_TRIGGER__GAP_PX,
      alignItems: "center",
      justifyContent: "between",
      radius: SELECT_TRIGGER__RADIUS_PX,
      borderWidth: 1,
      background: "raised",
      cursor: "pointer",
    },
    triggerLabel: { fontSize: SELECT_LABEL__TEXT_SIZE_PX, color: "dim" },
    triggerValue: { fontSize: SELECT_VALUE__TEXT_SIZE_PX, color: "foreground" },
    triggerIcon: { flex: "none", fontSize: SELECT_ICON__TEXT_SIZE_PX, color: "muted" },
  },
});

import {
  TAB_BAR__HOVER_LAYER_RADIUS_PX,
  TAB_BAR__IDLE_STATUS_DOT_SIZE_PX,
  TAB_BAR__TAB_BUTTON_RADIUS_PX,
  TAB_BAR__TAB_CONTENT_GAP_PX,
  TAB_BAR__TAB_CONTENT_PADDING_X_PX,
  TAB_BAR__TAB_TEXT_SIZE_PX,
} from "@/config/ui-settings/header/tab-bar";
import type { Style } from "@/ui/runtime/style-properties";
import { defineStyles } from "@/ui/runtime/styles";

export type TabItemSlot =
  | "tabSurface"
  | "dropLine"
  | "statusSpinner"
  | "statusCheck"
  | "statusQuestion"
  | "statusDot"
  | "dividerBar";

type TabItemVariantTable = {
  status: { working: true; done: true; blocked: true; idle: true };
  surface: { active: true; inactive: true };
};

const empty: Style = {};

export const tabItemStyles = defineStyles<TabItemSlot, TabItemVariantTable>("tab-item", {
  slots: {
    tabSurface: {
      paddingX: TAB_BAR__TAB_CONTENT_PADDING_X_PX,
      gap: TAB_BAR__TAB_CONTENT_GAP_PX,
      fontSize: TAB_BAR__TAB_TEXT_SIZE_PX,
    },
    dropLine: { background: "#3b82f6" },
    statusSpinner: { color: "#eab308" },
    statusCheck: { color: "#10b981" },
    statusQuestion: { color: "#ea580c" },
    statusDot: { radius: 4, background: "#73737366" },
    dividerBar: {},
  },
  variants: {
    status: {
      working: { statusSpinner: { color: "#eab308" } },
      done: { statusCheck: { color: "#10b981" } },
      blocked: { statusQuestion: { color: "#ea580c" } },
      idle: {
        statusDot: { size: TAB_BAR__IDLE_STATUS_DOT_SIZE_PX, radius: 4, background: "#73737366" },
      },
    },
    surface: {
      active: { tabSurface: { color: "foreground" } },
      inactive: { tabSurface: { color: "muted", hover: { color: "foreground" } } },
    },
  },
  defaultVariants: { status: "working", surface: "inactive" },
});

export const TAB_ITEM_HOVER_LAYER_RADIUS_PX = TAB_BAR__HOVER_LAYER_RADIUS_PX;
export const TAB_ITEM_BUTTON_RADIUS_PX = TAB_BAR__TAB_BUTTON_RADIUS_PX;
export const tabItemEmpty = empty;

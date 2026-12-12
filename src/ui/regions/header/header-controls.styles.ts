import {
  TAB_BAR__NEW_SPLIT_LABEL_PADDING_X_PX,
  TAB_BAR__NEW_SPLIT_LABEL_PADDING_Y_PX,
  TAB_BAR__NEW_SPLIT_LABEL_RADIUS_PX,
  TAB_BAR__NEW_SPLIT_LABEL_TEXT_SIZE_PX,
  TAB_BAR__NEW_SPLIT_OVERLAY_RADIUS_PX,
  TAB_BAR__SETTINGS_BACK_GAP_PX,
} from "@/config/ui-settings/header/tab-bar";
import type { Style } from "@/ui/runtime/style-properties";
import { defineStyles } from "@/ui/runtime/styles";

export type HeaderControlsSlot =
  | "dropIndicator"
  | "dropIndicatorLabel"
  | "splitOverlay"
  | "splitLabel"
  | "settingsBack"
  | "settingsWindowControl";

type HeaderControlsVariantTable = {
  tone: { drop: true; split: true; settings: true };
};

const empty: Style = {};

export const headerControlsStyles = defineStyles<HeaderControlsSlot, HeaderControlsVariantTable>(
  "header-controls",
  {
    slots: {
      dropIndicator: { paddingX: 8, radius: 6, borderColor: "#3b82f6", background: "#3b82f626" },
      dropIndicatorLabel: { fontSize: 12, fontWeight: 500 },
      splitOverlay: {
        radius: TAB_BAR__NEW_SPLIT_OVERLAY_RADIUS_PX,
        borderColor: "#3b82f680",
        background: "#3b82f633",
      },
      splitLabel: {
        paddingX: TAB_BAR__NEW_SPLIT_LABEL_PADDING_X_PX,
        paddingY: TAB_BAR__NEW_SPLIT_LABEL_PADDING_Y_PX,
        radius: TAB_BAR__NEW_SPLIT_LABEL_RADIUS_PX,
        fontSize: TAB_BAR__NEW_SPLIT_LABEL_TEXT_SIZE_PX,
        fontWeight: 500,
        background: "#5b8def33",
      },
      settingsBack: {
        radius: "full",
        borderWidth: 1,
        borderColor: "border",
        background: "raised",
        color: "foreground",
        cursor: "pointer",
        hover: { background: "hover" },
      },
      settingsWindowControl: {},
    },
    variants: {
      tone: {
        drop: { dropIndicator: { borderColor: "#3b82f6", background: "#3b82f626" } },
        split: {
          splitOverlay: {
            radius: TAB_BAR__NEW_SPLIT_OVERLAY_RADIUS_PX,
            borderColor: "#3b82f680",
            background: "#3b82f633",
          },
        },
        settings: { settingsBack: { background: "raised" } },
      },
    },
    defaultVariants: { tone: "drop" },
  },
);

export const HEADER_CONTROLS_SETTINGS_BACK_GAP_PX = TAB_BAR__SETTINGS_BACK_GAP_PX;
export const headerControlsEmpty = empty;

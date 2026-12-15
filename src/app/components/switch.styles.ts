import {
  SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY,
  SETTINGS_TOGGLE_SWITCH__HEIGHT_PX,
  SETTINGS_TOGGLE_SWITCH__PADDING_PX,
  SETTINGS_TOGGLE_SWITCH__WIDTH_PX,
  SETTINGS_TOGGLE_SWITCH_THUMB__SIZE_PX,
} from "@/settings/ui-settings/primitives/settings-toggle-switch-geometry";
import {
  TOGGLE_SWITCH__HEIGHT_PX,
  TOGGLE_SWITCH__WIDTH_PX,
  TOGGLE_SWITCH_THUMB__INSET_PX,
  TOGGLE_SWITCH_THUMB__SIZE_PX,
} from "@/settings/ui-settings/primitives/toggle-switch-geometry";
import type { Style } from "@/app/runtime/style-properties";
import { defineStyles, resolveStyles } from "@/app/runtime/styles";

export type SwitchSlot = "base" | "track" | "thumb" | "label" | "description";

type SwitchVariantTable = {
  size: { sm: true; md: true };
  state: { on: true; off: true };
};

const empty: Style = {};

export const switchStyles = defineStyles<SwitchSlot, SwitchVariantTable>("switch", {
  slots: {
    base: empty,
    track: empty,
    thumb: empty,
    label: empty,
    description: empty,
  },
  variants: {
    size: {
      sm: { base: { width: TOGGLE_SWITCH__WIDTH_PX, height: TOGGLE_SWITCH__HEIGHT_PX } },
      md: {
        base: {
          width: SETTINGS_TOGGLE_SWITCH__WIDTH_PX,
          height: SETTINGS_TOGGLE_SWITCH__HEIGHT_PX,
          padding: SETTINGS_TOGGLE_SWITCH__PADDING_PX,
        },
      },
    },
    state: {
      on: {},
      off: {},
    },
  },
  defaultVariants: { size: "md", state: "off" },
});

const switchSmWidthPx = TOGGLE_SWITCH__WIDTH_PX;
const switchSmHeightPx = TOGGLE_SWITCH__HEIGHT_PX;
const switchMdWidthPx = SETTINGS_TOGGLE_SWITCH__WIDTH_PX;
const switchMdHeightPx = SETTINGS_TOGGLE_SWITCH__HEIGHT_PX;

export const SWITCH_GEOMETRY = {
  sm: {
    widthPx: switchSmWidthPx,
    heightPx: switchSmHeightPx,
    thumbSizePx: TOGGLE_SWITCH_THUMB__SIZE_PX,
    thumbInsetPx: TOGGLE_SWITCH_THUMB__INSET_PX,
  },
  md: {
    widthPx: switchMdWidthPx,
    heightPx: switchMdHeightPx,
    thumbSizePx: SETTINGS_TOGGLE_SWITCH_THUMB__SIZE_PX,
    thumbInsetPx: SETTINGS_TOGGLE_SWITCH__PADDING_PX,
  },
} as const;

export const SWITCH_DISABLED_OPACITY = SETTINGS_TOGGLE_SWITCH__DISABLED_OPACITY;

export type SwitchSelection = { size: "sm" | "md"; state: "on" | "off" };

export function registerSwitchStyles(
  selection: SwitchSelection,
  ui?: Partial<Record<SwitchSlot, Style>>,
): void {
  void resolveStyles(switchStyles, selection, ui);
}

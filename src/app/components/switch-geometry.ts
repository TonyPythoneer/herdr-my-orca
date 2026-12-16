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

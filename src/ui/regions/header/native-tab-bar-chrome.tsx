import {
  PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG,
  PRODUCT_ASSET__WIN_CLOSE_SVG,
  PRODUCT_ASSET__WIN_MAX_SVG,
  PRODUCT_ASSET__WIN_MIN_SVG,
  PRODUCT_ASSET__WIN_RESTORE_SVG,
} from "@/config/definitions/product-assets";
import { HERDR__COMMAND_ID } from "@/config/definitions/herdr-commands";
import {
  HEADER__SETTINGS_MINIMIZE_WINDOW_BUTTON_ID,
  HEADER__SETTINGS_MAXIMIZE_WINDOW_BUTTON_ID,
  HEADER__SETTINGS_CLOSE_WINDOW_BUTTON_ID,
} from "@/config/definitions/ui-ids/header-ids";
import { AGENT_SETTINGS__EXIT_AGENT_SETTINGS_BUTTON_ID } from "@/config/definitions/ui-ids/agent-settings-ids";
import {
  TAB_BAR__SETTINGS_BUTTON_HEIGHT_PX,
  TAB_BAR__SETTINGS_BUTTON_WIDTH_PX,
  TAB_BAR__SETTINGS_BACK_ICON_SIZE_PX,
  TAB_BAR__SETTINGS_BACK_TEXT_SIZE_PX,
  TAB_BAR__SETTINGS_BACK_GAP_PX,
  TAB_BAR__WINDOW_CONTROL_WIDTH_PX,
  TAB_BAR__WINDOW_CONTROL_ICON_SIZE_PX,
  TAB_BAR__NEW_SPLIT_OVERLAY_RADIUS_PX,
  TAB_BAR__NEW_SPLIT_LABEL_OFFSET_PX,
  TAB_BAR__NEW_SPLIT_LABEL_PADDING_X_PX,
  TAB_BAR__NEW_SPLIT_LABEL_PADDING_Y_PX,
  TAB_BAR__NEW_SPLIT_LABEL_RADIUS_PX,
  TAB_BAR__NEW_SPLIT_LABEL_TEXT_SIZE_PX,
} from "@/config/ui-settings/header/tab-bar";
import type { Context, NativeElement } from "gpui-kit";
import { run } from "@/apis/native/herdr/core-routing";
import type { HeaderTheme } from "@/ui/regions/header/types";
import type { WindowState } from "@/models/layout";

export function newSplitOverlay(
  half: { left: number; top: number; width: number; height: number },
  t: HeaderTheme,
  { labelOffsetPx = TAB_BAR__NEW_SPLIT_LABEL_OFFSET_PX }: { labelOffsetPx?: number } = {},
): NativeElement {
  return (
    <div
      absolute
      left={half.left}
      top={half.top}
      w={half.width}
      h={half.height}
      bg="#3b82f633"
      border_2
      border_color="#3b82f680"
      rounded={TAB_BAR__NEW_SPLIT_OVERLAY_RADIUS_PX}
    >
      <div
        absolute
        bottom={labelOffsetPx}
        left={labelOffsetPx}
        px={TAB_BAR__NEW_SPLIT_LABEL_PADDING_X_PX}
        py={TAB_BAR__NEW_SPLIT_LABEL_PADDING_Y_PX}
        rounded={TAB_BAR__NEW_SPLIT_LABEL_RADIUS_PX}
        text_size={TAB_BAR__NEW_SPLIT_LABEL_TEXT_SIZE_PX}
        font_medium
        text_color={t.solid_foreground}
        bg="#5b8def33"
      >
        New split
      </div>
    </div>
  );
}

type BackButtonSizes = { buttonHeightPx?: number; buttonWidthPx?: number; iconSizePx?: number };

export function settingsBackButton(
  t: HeaderTheme,
  onBack: (cx: Context) => void,
  {
    buttonHeightPx = TAB_BAR__SETTINGS_BUTTON_HEIGHT_PX,
    buttonWidthPx = TAB_BAR__SETTINGS_BUTTON_WIDTH_PX,
    iconSizePx = TAB_BAR__SETTINGS_BACK_ICON_SIZE_PX,
  }: BackButtonSizes = {},
): NativeElement {
  return (
    <h_flex
      id={AGENT_SETTINGS__EXIT_AGENT_SETTINGS_BUTTON_ID}
      h={buttonHeightPx}
      w={buttonWidthPx}
      flex_none
      items_center
      justify_center
      gap={TAB_BAR__SETTINGS_BACK_GAP_PX}
      rounded_full
      border_1
      border_color={t.border}
      bg={t.raised}
      text_color={t.foreground}
      cursor_pointer
      hover={(s) => s.bg(t.hover)}
      role="button"
      accessibility_label="Back to app"
      on_mouse_down={["left", (_e, eventCx) => eventCx.stop_propagation()]}
      on_click={(_e, eventCx) => onBack(eventCx)}
    >
      <svg path={PRODUCT_ASSET__CHEVRON_LEFT_HEADER_SVG} size={iconSizePx} />
      <div text_size={TAB_BAR__SETTINGS_BACK_TEXT_SIZE_PX}>Back to app</div>
    </h_flex>
  );
}

type WindowControlSizes = { controlWidthPx?: number; controlIconSizePx?: number };

export function settingsWindowControls(
  w: WindowState,
  t: HeaderTheme,
  {
    controlWidthPx = TAB_BAR__WINDOW_CONTROL_WIDTH_PX,
    controlIconSizePx = TAB_BAR__WINDOW_CONTROL_ICON_SIZE_PX,
  }: WindowControlSizes = {},
): NativeElement {
  const winControl = (
    id: string,
    label: string,
    icon: string,
    action: () => unknown,
  ): NativeElement => (
    <div
      id={id}
      w={controlWidthPx}
      h_full
      flex_none
      flex
      items_center
      justify_center
      text_color={t.muted}
      hover={(s) => s.bg(t.hover)}
      role="button"
      accessibility_label={label}
      tooltip={label}
      on_mouse_down={["left", (_e, eventCx) => eventCx.stop_propagation()]}
      on_click={() => {
        action();
      }}
    >
      <svg path={icon} size={controlIconSizePx} />
    </div>
  );
  return (
    <h_flex absolute right={0} top={0} bottom={0} items_center>
      {winControl(
        HEADER__SETTINGS_MINIMIZE_WINDOW_BUTTON_ID,
        "Minimize",
        PRODUCT_ASSET__WIN_MIN_SVG,
        () => run(HERDR__COMMAND_ID.windowMinimize),
      )}
      {winControl(
        HEADER__SETTINGS_MAXIMIZE_WINDOW_BUTTON_ID,
        "Maximize",
        w.maximized ? PRODUCT_ASSET__WIN_RESTORE_SVG : PRODUCT_ASSET__WIN_MAX_SVG,
        () => run(HERDR__COMMAND_ID.windowMaximize),
      )}
      {winControl(
        HEADER__SETTINGS_CLOSE_WINDOW_BUTTON_ID,
        "Close window",
        PRODUCT_ASSET__WIN_CLOSE_SVG,
        () => run(HERDR__COMMAND_ID.windowClose),
      )}
    </h_flex>
  );
}

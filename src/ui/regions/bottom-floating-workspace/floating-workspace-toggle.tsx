import type { MouseButtonEvent, NativeElement } from "gpui-kit";
import { theme } from "herdr";
import { PRODUCT_ASSET__PANELS_TOP_LEFT_SVG } from "@/config/definitions/product-assets";
import {
  FLOATING_WORKSPACE_TOGGLE__BUTTON_ID,
  FLOATING_WORKSPACE_TOGGLE__TOOLTIP_ID,
} from "@/config/definitions/ui-ids/floating-workspace-toggle-ids";
import * as UI from "@/config/ui-settings/bottom-floating-workspace-layout";
import { type HoverTooltipArrow, hoverTooltip } from "@/ui/components/hover-tooltip";
import { themeColor } from "@/ui/runtime/theme-color";

export const FLOATING_WORKSPACE_TOGGLE_COPY = {
  show: "Show Floating Workspace",
  minimize: "Minimize Floating Workspace",
  newActivity: ", new activity",
} as const;

function attentionBadge(t: ReturnType<typeof theme>): NativeElement {
  return (
    <div
      absolute
      top={UI.FLOATING_WORKSPACE_TOGGLE__ATTENTION_BADGE_INSET_PX}
      right={UI.FLOATING_WORKSPACE_TOGGLE__ATTENTION_BADGE_INSET_PX}
      size={UI.FLOATING_WORKSPACE_TOGGLE__ATTENTION_BADGE_SIZE_PX}
      rounded_full
      flex_none
      bg={UI.FLOATING_WORKSPACE_TOGGLE__ATTENTION_COLOR}
      border={UI.FLOATING_WORKSPACE_TOGGLE__ATTENTION_RING_PX}
      border_color={themeColor(t.raised)}
    />
  );
}

function floatingWorkspaceButton(
  open: boolean,
  attention: boolean,
  onClick: () => void,
  onContextMenu: (event: MouseButtonEvent) => void,
): NativeElement {
  const t = theme();
  const label = open
    ? FLOATING_WORKSPACE_TOGGLE_COPY.minimize
    : FLOATING_WORKSPACE_TOGGLE_COPY.show;
  return (
    <Button
      id={FLOATING_WORKSPACE_TOGGLE__BUTTON_ID}
      relative
      size={UI.FLOATING_WORKSPACE_TOGGLE__TRIGGER_SIZE_PX}
      flex_none
      flex
      items_center
      justify_center
      rounded={UI.FLOATING_WORKSPACE_TOGGLE__TRIGGER_RADIUS_PX}
      border_1
      border_color={themeColor(t.border)}
      bg={themeColor(t.raised)}
      text_color={themeColor(t.foreground)}
      shadow_sm
      cursor_pointer
      hover={(style) => style.bg(themeColor(t.hover)).text_color(themeColor(t.foreground))}
      role="button"
      accessibility_label={
        attention ? `${label}${FLOATING_WORKSPACE_TOGGLE_COPY.newActivity}` : label
      }
      on_mouse_down={[
        "right",
        (event, cx) => {
          cx.stop_propagation();
          onContextMenu(event);
        },
      ]}
      on_click={onClick}
    >
      <svg
        path={PRODUCT_ASSET__PANELS_TOP_LEFT_SVG}
        size={UI.FLOATING_WORKSPACE_TOGGLE__ICON_SIZE_PX}
        flex_none
      />
      {attention && attentionBadge(t)}
    </Button>
  );
}

export function floatingWorkspaceToggle(
  open: boolean,
  attention: boolean,
  chord: string,
  {
    onClick,
    onContextMenu,
    arrow,
  }: {
    onClick: () => void;
    onContextMenu: (event: MouseButtonEvent) => void;
    arrow: HoverTooltipArrow;
  },
): NativeElement {
  const label = open
    ? FLOATING_WORKSPACE_TOGGLE_COPY.minimize
    : FLOATING_WORKSPACE_TOGGLE_COPY.show;
  return hoverTooltip(floatingWorkspaceButton(open, attention, onClick, onContextMenu), label, {
    id: FLOATING_WORKSPACE_TOGGLE__TOOLTIP_ID,
    arrow,
    shortcut: chord,
  });
}

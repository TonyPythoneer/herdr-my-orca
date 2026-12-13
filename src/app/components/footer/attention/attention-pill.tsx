import { Button } from "gpui-base";
import { Color, MouseButtonEvent, NativeElement } from "gpui-kit";
import { PRODUCT_ASSET__DOWNLOAD_SVG } from "@/settings/definitions/product-assets";
import {
  ATTENTION__PILL_ID,
  ATTENTION__PILL_TOOLTIP_ID,
} from "@/settings/definitions/ui-ids/attention-ids";
import * as AttentionUI from "@/settings/ui-settings/bottom-attention-layout";
import { activeButtonStyle } from "@/app/components/button";
import { HoverTooltipArrow, hoverTooltip } from "@/app/components/hover-tooltip";
import { fadeColor } from "@/app/runtime/theme-color";
import { FooterSegmentFit } from "@/app/components/footer/status-bar/footer-segment-fit";
import { openVisibilityMenu } from "@/app/components/footer/status-bar/footer-visibility-menu";
import {
  attentionLabel,
  ATTENTION_COPY,
} from "@/app/components/footer/attention/attention-popover";

type PillIconSizes = { iconSizePx?: number; badgeSizePx?: number; badgeOffsetPx?: number };

function pillIcon(
  failed: boolean,
  badgeColor: Color,
  { iconSizePx = 12, badgeSizePx = 6, badgeOffsetPx = -2 }: PillIconSizes = {},
): NativeElement {
  return (
    <div relative>
      <svg path={PRODUCT_ASSET__DOWNLOAD_SVG} size={iconSizePx} flex_none />
      {failed && (
        <div
          absolute
          right={badgeOffsetPx}
          top={badgeOffsetPx}
          size={badgeSizePx}
          rounded_full
          bg={badgeColor}
        />
      )}
    </div>
  );
}

type AttentionPillOptions = {
  count: number;
  failures: number;
  expanded: boolean;
  arrow: HoverTooltipArrow;
  fit: FooterSegmentFit;
  onPointerDown: (event: MouseButtonEvent) => void;
  onOpen: () => void;
};

export function attentionPillElement({
  count,
  failures,
  expanded,
  arrow,
  fit,
  onPointerDown,
  onOpen,
}: AttentionPillOptions): NativeElement {
  const foreground = $theme.foreground;
  const trigger = Button.new(ATTENTION__PILL_ID)
    .flex()
    .h_full()
    .h(AttentionUI.ATTENTION_PILL__HEIGHT_PX)
    .items_center()
    .rounded_full()
    .gap(AttentionUI.ATTENTION_PILL__GAP_PX)
    .px(AttentionUI.ATTENTION_PILL__SIDE_PADDING_PX)
    .role("button")
    .accessibility_label(attentionLabel(count, failures))
    .cursor_pointer()
    .relative()
    .when(expanded, (el) => activeButtonStyle(el, $theme.foreground, $theme.background))
    .when(!expanded, (el) =>
      el
        .text_color($theme.muted)
        .bg(fadeColor(foreground, 0.06))
        .hover((style) => style.bg(fadeColor(foreground, 0.1)).text_color(foreground)),
    )
    .on_mouse_down("left", onPointerDown)
    .on_click(onOpen)
    .on_mouse_down("right", (_event, cx) => cx.stop_propagation())
    .child(pillIcon(failures > 0, $theme.blocked))
    .child(
      <div text_size={11} text_color={expanded ? undefined : foreground}>
        {String(count)}
      </div>,
    );
  return fit.render(
    <h_flex items_center on_mouse_down={["right", (event) => openVisibilityMenu(event.position)]}>
      {hoverTooltip(trigger, ATTENTION_COPY.updates, {
        id: ATTENTION__PILL_TOOLTIP_ID,
        arrow,
      })}
    </h_flex>,
  );
}

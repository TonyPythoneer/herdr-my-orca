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
import {
  FooterSegmentFit,
  footerControlHover,
} from "@/app/components/footer/status-bar/footer-segment-fit";
import {
  FOOTER_SEGMENTS__CONTROL_HEIGHT_PX,
  FOOTER_SEGMENTS__CONTROL_RADIUS_PX,
} from "@/settings/ui-settings/bottom-footer-segments-layout";
import { openVisibilityMenu } from "@/app/components/footer/status-bar/footer-visibility-menu";
import {
  attentionLabel,
  ATTENTION_COPY,
} from "@/app/components/footer/attention/attention-popover";

function pillIcon(failed: boolean, badgeColor: Color): NativeElement {
  return (
    <div relative>
      <svg
        path={PRODUCT_ASSET__DOWNLOAD_SVG}
        size={AttentionUI.ATTENTION_PILL__ICON_SIZE_PX}
        flex_none
      />
      {failed && <div absolute right={-2} top={-2} size={6} rounded_full bg={badgeColor} />}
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
  const trigger = Button.new(ATTENTION__PILL_ID)
    .flex()
    .h(FOOTER_SEGMENTS__CONTROL_HEIGHT_PX)
    .items_center()
    .rounded(FOOTER_SEGMENTS__CONTROL_RADIUS_PX)
    .gap(AttentionUI.ATTENTION_PILL__GAP_PX)
    .px(FOOTER_SEGMENTS__CONTROL_RADIUS_PX)
    .role("button")
    .accessibility_label(attentionLabel(count, failures))
    .cursor_pointer()
    .relative()
    .when(expanded, (el) => activeButtonStyle(el, $theme.foreground, $theme.background))
    .when(!expanded, (el) => el.text_color($theme.muted).hover(footerControlHover))
    .on_mouse_down("left", onPointerDown)
    .on_click(onOpen)
    .on_mouse_down("right", (_event, cx) => cx.stop_propagation())
    .child(pillIcon(failures > 0, $theme.blocked))
    .child(
      <div text_size={11} text_color={expanded ? undefined : $theme.muted}>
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

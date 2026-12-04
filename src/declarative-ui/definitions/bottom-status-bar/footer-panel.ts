import { div, type NativeElement } from "gpui-kit";
import { v_flex } from "gpui-base";
import { closeOverlay, props } from "herdr";
import { openOverlay } from "../../../services/host-roles/core-routing.js";
import { footerPanelPlacement } from "../../../composables/bottom-status-bar/footer-panel-placement.js";

type TriggerBounds = { x: number; width: number } | null | undefined;

export function openFooterPanel(spec: {
  mod: string;
  key: string;
  width: number;
  trigger?: TriggerBounds;
  props?: Record<string, unknown>;
}): string {
  const viewport = (
    globalThis.window as { viewport_size?(): { width: number; height: number } } | undefined
  )?.viewport_size?.() ?? { width: 1280, height: 800 };
  const trigger = spec.trigger;
  const placement = footerPanelPlacement(
    trigger ? trigger.x + trigger.width : null,
    spec.width,
    viewport,
  );
  return openOverlay({
    mod: spec.mod,
    kind: "popup",

    frame: "none",
    key: spec.key,
    width: placement.width,
    height: placement.height,
    at: placement.at,
    props: { ...spec.props, panelWidth: placement.width, panelHeight: placement.height },
  });
}

export function footerPanelFrame(overlay: string, panel: NativeElement): NativeElement {
  const height = (props() as { panelHeight?: number } | null)?.panelHeight;
  return v_flex()
    .w_full()
    .when(typeof height === "number", (el) => el.h(height!))
    .when(typeof height !== "number", (el) => el.size_full())
    .child(
      div()
        .flex_1()
        .w_full()
        .on_mouse_down("left", () => closeOverlay(overlay)),
    )
    .child(panel.flex_shrink(1).min_h(0).max_h_full().shadow_lg());
}

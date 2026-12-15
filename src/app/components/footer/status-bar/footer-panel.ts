import type { NativeElement } from "gpui-kit";
import { openOverlay } from "@/app/apis/native/herdr/core-routing";
import FooterPanelFrame from "@/app/components/footer/status-bar/FooterPanelFrame.herdr";
import { footerPanelPlacement } from "@/app/components/footer/status-bar/footer-panel-placement";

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
  return FooterPanelFrame({ overlay, panel });
}

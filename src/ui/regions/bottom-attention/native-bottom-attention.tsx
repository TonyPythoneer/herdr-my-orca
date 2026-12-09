import { Button } from "gpui-base";
import type { Color, Context, MouseButtonEvent, NativeElement } from "gpui-kit";
import { props, setShared, shared, theme, updates } from "herdr";
import { nextCommand, run } from "@/apis/native/herdr/core-routing";
import { MOD__BOTTOM_ATTENTION_ID, MOD__BOTTOM_STATUS_BAR_ID } from "@/config/definitions/mod-ids";
import { BOTTOM_STATUS_BAR__CLI_UPDATES_KEY } from "@/config/definitions/bottom-status-bar-state";
import {
  ATTENTION__PILL_ID,
  ATTENTION__PILL_TOOLTIP_ID,
} from "@/config/definitions/ui-ids/attention-ids";
import { PRODUCT_ASSET__DOWNLOAD_SVG } from "@/config/definitions/product-assets";
import * as AttentionUI from "@/config/ui-settings/bottom-attention-layout";
import { LAYOUT__BOTTOM_ATTENTION_ID } from "@/config/definitions/layout-ids";
import {
  footerPanelIsOpen,
  trackFooterPanel,
} from "@/ui/regions/bottom-status-bar/footer-panel-state";
import { activeIconButtonStyle } from "@/ui/components/icon-button";
import { HoverTooltipArrow, hoverTooltip } from "@/ui/components/hover-tooltip";
import { fadeColor, themeColor } from "@/ui/runtime/theme-color";
import { FooterSegmentFit } from "@/ui/regions/bottom-status-bar/footer-segment-fit";
import { openFooterPanel } from "@/ui/regions/bottom-status-bar/footer-panel";
import { openVisibilityMenu } from "@/ui/regions/bottom-status-bar/footer-visibility-menu";
import {
  attentionLabel,
  ATTENTION_COPY,
  CliUpdatesPopover,
  FAILED_KEY,
} from "@/ui/regions/bottom-attention/attention-popover";
import type { CliUpdate } from "@/services/system/cli-updates";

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

export default class AgentsAndUpdatesButton {
  private popover: CliUpdatesPopover | null = null;
  private failure: { agent: string; error: string; overlay: string } | null = null;
  private lastPointer?: Pick<MouseButtonEvent, "bounds" | "position">;
  private releasePanelState?: () => void;
  private arrow = new HoverTooltipArrow();
  private fit = new FooterSegmentFit(LAYOUT__BOTTOM_ATTENTION_ID);

  private closed = false;

  init(_props?: unknown, cx?: Context): void {
    const input: unknown = props();
    if (
      !input ||
      typeof input !== "object" ||
      !("overlay" in input) ||
      typeof input.overlay !== "string" ||
      !("route" in input)
    ) {
      this.startFooter(cx);
      return;
    }
    if (input.route === "attention-list") {
      this.popover = new CliUpdatesPopover(input.overlay);
      this.releasePanelState = trackFooterPanel(MOD__BOTTOM_ATTENTION_ID, input.overlay);
    } else if (input.route === "cli-update-failure") {
      this.failure = {
        agent: "agent" in input && typeof input.agent === "string" ? input.agent : "CLI",
        error: "error" in input && typeof input.error === "string" ? input.error : "Update failed.",
        overlay: input.overlay,
      };
    }
  }

  private startFooter(cx?: Context): void {
    setShared(FAILED_KEY, []);

    cx?.spawn(async () => {
      while (!this.closed) {
        if ((await nextCommand()) === "open" && !this.closed) this.openList();
      }
    });
  }

  close(): void {
    this.closed = true;
    this.releasePanelState?.();
    this.popover?.close();
  }

  render(): NativeElement {
    if (this.failure)
      return CliUpdatesPopover.failureDialog(
        this.failure.agent,
        this.failure.error,
        this.failure.overlay,
      );
    if (this.popover) return this.popover.render();
    const offers = (shared(BOTTOM_STATUS_BAR__CLI_UPDATES_KEY) ?? []) as CliUpdate[];
    const appReady = updates().app.ready;
    const count = offers.length + Number(Boolean(appReady));
    if (!count) return this.fit.render(null);
    const failures = ((shared(FAILED_KEY) ?? []) as string[]).length;
    return this.renderPill(count, failures);
  }

  private renderPill(count: number, failures: number): NativeElement {
    const t = theme();
    const foreground = themeColor(t.foreground);
    const expanded = footerPanelIsOpen(MOD__BOTTOM_ATTENTION_ID);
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
      .when(expanded, (el) => activeIconButtonStyle(el, t.foreground, t.background))
      .when(!expanded, (el) =>
        el
          .text_color(themeColor(t.muted))
          .bg(fadeColor(foreground, 0.06))
          .hover((style) => style.bg(fadeColor(foreground, 0.1)).text_color(foreground)),
      )
      .on_mouse_down("left", (event) => {
        this.lastPointer = { bounds: event.bounds, position: event.position };
      })
      .on_click(() => this.openList(this.lastPointer?.bounds))
      .on_mouse_down("right", (_event, cx) => cx.stop_propagation())
      .child(pillIcon(failures > 0, themeColor(t.blocked)))
      .child(
        <div text_size={11} text_color={expanded ? undefined : foreground}>
          {String(count)}
        </div>,
      );
    return this.fit.render(
      <h_flex items_center on_mouse_down={["right", (event) => openVisibilityMenu(event.position)]}>
        {hoverTooltip(trigger, ATTENTION_COPY.updates, {
          id: ATTENTION__PILL_TOOLTIP_ID,
          arrow: this.arrow,
        })}
      </h_flex>,
    );
  }

  private openList(trigger?: Pick<MouseButtonEvent, "bounds">["bounds"]): void {
    openFooterPanel({
      mod: MOD__BOTTOM_ATTENTION_ID,
      key: "attention-list",
      width: AttentionUI.CLI_UPDATES_POPOVER__WIDTH_PX,
      trigger,
      props: { route: "attention-list" },
    });
    run(`${MOD__BOTTOM_STATUS_BAR_ID}.check-cli-updates`);
  }
}

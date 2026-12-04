import { Button, h_flex, v_flex } from "gpui-base";
import { div, svg, type Context, type MouseButtonEvent, type NativeElement } from "gpui-kit";
import { closeOverlay, props, setShared, shared, theme } from "herdr";
import { nextCommand } from "../../../services/host-roles/core-routing.js";
import { LAYOUT__BOTTOM_KEEP_AWAKE_ID } from "../../../config/definitions/layout-ids.js";
import { MOD__BOTTOM_KEEP_AWAKE_ID } from "../../../config/definitions/mod-ids.js";
import { PRODUCT_ASSET__BOTTOM_BAR_COFFEE_SVG } from "../../../config/definitions/product-assets.js";
import {
  BOTTOM_KEEP_AWAKE__MENU_ID,
  BOTTOM_KEEP_AWAKE__MODE_OPTION_ID_PREFIX,
  BOTTOM_KEEP_AWAKE__SEGMENT_ID,
  BOTTOM_KEEP_AWAKE__TOOLTIP_ID,
  BOTTOM_KEEP_AWAKE__TOGGLE_ID,
} from "../../../config/definitions/ui-ids/bottom-keep-awake-ids.js";
import * as UI from "../../../config/ui-settings/bottom-keep-awake-layout.js";
import { KEEP_AWAKE__POLL_INTERVAL_MS } from "../../../config/system-settings/keep-awake-policy.js";
import { showFooterSegment } from "../../../composables/bottom-status-bar/footer-segment-slots.js";
import { themeColor } from "../../extensions/theme-color.js";
import {
  footerPanelIsOpen,
  trackFooterPanel,
} from "../../../composables/bottom-status-bar/footer-panel-state.js";
import { activeIconButtonStyle } from "../../extensions/icon-button.js";
import { HoverTooltipArrow, hoverTooltip } from "../../extensions/hover-tooltip.js";
import { FooterSegmentFit, footerControlHover } from "../bottom-status-bar/footer-segment-fit.js";
import { footerPanelFrame, openFooterPanel } from "../bottom-status-bar/footer-panel.js";
import { openVisibilityMenu } from "../bottom-status-bar/footer-visibility-menu.js";
import {
  keepAwake,
  KEEP_AWAKE__STATUS_KEY,
  KEEP_AWAKE__MODE_REQUEST_KEY,
  type KeepAwakeMode,
  type KeepAwakeStatus,
} from "../../../services/keep-awake/keep-awake.js";
import { KEEP_AWAKE_COPY as COPY, modeLabel, tooltipLabel } from "./keep-awake-copy.js";

export default class BottomKeepAwake {
  private menu: string | undefined;
  private pointer?: Pick<MouseButtonEvent, "bounds" | "position">;
  private timer?: { cancel(): void };
  private updating = true;
  private closed = false;
  private releasePanelState?: () => void;
  private arrow = new HoverTooltipArrow();
  private fit = new FooterSegmentFit(LAYOUT__BOTTOM_KEEP_AWAKE_ID);

  init(_props: unknown, cx: Context): void {
    const input: unknown = props();
    if (
      input &&
      typeof input === "object" &&
      "route" in input &&
      input.route === "keep-awake-menu" &&
      "overlay" in input &&
      typeof input.overlay === "string"
    ) {
      this.menu = input.overlay;
      this.releasePanelState = trackFooterPanel(MOD__BOTTOM_KEEP_AWAKE_ID, input.overlay);
      return;
    }
    showFooterSegment(LAYOUT__BOTTOM_KEEP_AWAKE_ID);
    cx.spawn(async () => {
      try {
        await keepAwake.load();
      } finally {
        this.updating = false;
      }
    });

    cx.spawn(async () => {
      while (!this.closed) {
        if ((await nextCommand()) === "open" && !this.closed) this.openMenu();
      }
    });
    this.timer = cx.timer.every(KEEP_AWAKE__POLL_INTERVAL_MS, async () => {
      if (this.updating) return;
      const mode = shared(KEEP_AWAKE__MODE_REQUEST_KEY);
      if (mode === "on" || mode === "agent" || mode === "off") {
        this.updating = true;
        setShared(KEEP_AWAKE__MODE_REQUEST_KEY, null);
        try {
          await keepAwake.setMode(mode);
        } finally {
          this.updating = false;
        }
      } else {
        await keepAwake.tick();
      }
    });
  }

  async close(): Promise<void> {
    this.closed = true;
    this.releasePanelState?.();
    this.timer?.cancel();
    if (!this.menu) await keepAwake.stop();
  }

  render(): NativeElement {
    if (this.menu) return this.renderMenu();
    const status = (shared(KEEP_AWAKE__STATUS_KEY) ?? {
      mode: "off",
      active: false,
    }) as KeepAwakeStatus;
    const t = theme();
    const active = status.active;
    const expanded = footerPanelIsOpen(MOD__BOTTOM_KEEP_AWAKE_ID);
    const trigger = Button.new(BOTTOM_KEEP_AWAKE__SEGMENT_ID)
      .h_full()
      .px(UI.KEEP_AWAKE__TRIGGER_PADDING_X_PX)
      .py(UI.KEEP_AWAKE__TRIGGER_PADDING_Y_PX)
      .rounded(4)
      .role("button")
      .accessibility_label(
        `${COPY.title}, ${modeLabel(status.mode)} · ${active ? COPY.active : COPY.inactive}`,
      )
      .cursor_pointer()
      .text_color(themeColor(active ? t.foreground : t.muted))
      .when(expanded, (el) => activeIconButtonStyle(el, t.foreground, t.background))
      .when(!expanded, (el) => el.hover(footerControlHover))
      .on_mouse_down("left", (event) => {
        this.pointer = { bounds: event.bounds, position: event.position };
      })
      .on_click(() => this.openMenu(this.pointer?.bounds))
      .on_mouse_down("right", (_event, cx) => cx.stop_propagation())
      .child(
        svg(PRODUCT_ASSET__BOTTOM_BAR_COFFEE_SVG).size(UI.KEEP_AWAKE__ICON_SIZE_PX).flex_none(),
      );
    return this.fit.render(
      h_flex()
        .items_center()
        .on_mouse_down("right", (event) => openVisibilityMenu(event.position))
        .child(
          hoverTooltip(trigger, tooltipLabel(status), {
            id: BOTTOM_KEEP_AWAKE__TOOLTIP_ID,
            arrow: this.arrow,
          }),
        ),
    );
  }

  private openMenu(trigger?: Pick<MouseButtonEvent, "bounds">["bounds"]): void {
    openFooterPanel({
      mod: MOD__BOTTOM_KEEP_AWAKE_ID,
      key: "keep-awake-menu",
      width: UI.KEEP_AWAKE__MENU_WIDTH_PX,
      trigger,
      props: { route: "keep-awake-menu" },
    });
  }

  private renderMenu(): NativeElement {
    const t = theme();
    const status = (shared(KEEP_AWAKE__STATUS_KEY) ?? {
      mode: "off",
      active: false,
    }) as KeepAwakeStatus;
    const details = `${modeLabel(status.mode)} · ${status.active ? COPY.active : COPY.inactive}`;
    const options: [KeepAwakeMode, string, string][] = [
      ["on", COPY.on, COPY.onDescription],
      ["agent", COPY.agent, COPY.agentDescription],
      ["off", COPY.off, COPY.offDescription],
    ];
    const muted = themeColor(t.muted);
    return footerPanelFrame(
      this.menu!,
      v_flex()
        .id(BOTTOM_KEEP_AWAKE__MENU_ID)
        .w(UI.KEEP_AWAKE__MENU_WIDTH_PX)
        .p(UI.KEEP_AWAKE__MENU_PADDING_PX)
        .bg(themeColor(t.popover))
        .text_color(themeColor(t.foreground))
        .border_1()
        .border_color(themeColor(t.border))
        .rounded(UI.KEEP_AWAKE__MENU_RADIUS_PX)
        .shadow_lg()
        .child(
          h_flex()
            .items_center()
            .justify_between()
            .gap(UI.KEEP_AWAKE__LABEL_GAP_PX)
            .px(UI.KEEP_AWAKE__ROW_PADDING_X_PX)
            .pt(UI.KEEP_AWAKE__LABEL_PADDING_TOP_PX)
            .pb(UI.KEEP_AWAKE__LABEL_PADDING_BOTTOM_PX)
            .text_size(UI.KEEP_AWAKE__SMALL_TEXT_SIZE_PX)
            .text_color(muted)
            .child(div().font_semibold().child(COPY.title))
            .child(div().child(details)),
        )
        .child(
          div()
            .h(1)
            .mx(-UI.KEEP_AWAKE__MENU_PADDING_PX)
            .my(UI.KEEP_AWAKE__MENU_PADDING_PX)
            .bg(themeColor(t.border)),
        )
        .child(
          v_flex()
            .id(BOTTOM_KEEP_AWAKE__TOGGLE_ID)
            .role("radio_group")
            .accessibility_label(COPY.title)
            .children(
              options.map(([mode, label, description]) =>
                this.modeRow(mode, label, description, status.mode === mode),
              ),
            ),
        ),
    );
  }

  private modeRow(
    mode: KeepAwakeMode,
    label: string,
    description: string,
    checked: boolean,
  ): NativeElement {
    const t = theme();
    return h_flex()
      .id(`${BOTTOM_KEEP_AWAKE__MODE_OPTION_ID_PREFIX}${mode}`)
      .relative()
      .items_center()
      .pl(UI.KEEP_AWAKE__RADIO_INSET_PX)
      .pr(UI.KEEP_AWAKE__ROW_PADDING_X_PX)
      .py(UI.KEEP_AWAKE__RADIO_PADDING_Y_PX)
      .rounded_md()
      .text_size(UI.KEEP_AWAKE__ROW_TEXT_SIZE_PX)
      .role("radio_button")
      .checked(checked)
      .accessibility_label(`${label}, ${description}`)
      .tab_index(0)
      .cursor_pointer()
      .hover((style) => style.bg(themeColor(t.hover)))
      .focus((style) => style.bg(themeColor(t.hover)))
      .on_click(() => this.choose(mode))
      .on_key_down((event, cx) => {
        if (event.key !== "enter" && event.key !== "space") return;
        cx.stop_propagation();
        this.choose(mode);
      })
      .when(checked, (el) =>
        el.child(
          h_flex()
            .absolute()
            .left(UI.KEEP_AWAKE__RADIO_INDICATOR_LEFT_PX)
            .size(UI.KEEP_AWAKE__RADIO_INDICATOR_BOX_PX)
            .items_center()
            .justify_center()
            .child(
              div()
                .size(UI.KEEP_AWAKE__RADIO_DOT_SIZE_PX)
                .rounded_full()
                .bg(themeColor(t.foreground)),
            ),
        ),
      )
      .child(
        v_flex()
          .child(div().child(label))
          .child(
            div()
              .text_size(UI.KEEP_AWAKE__SMALL_TEXT_SIZE_PX)
              .text_color(themeColor(t.muted))
              .child(description),
          ),
      );
  }

  private choose(mode: KeepAwakeMode): void {
    setShared(KEEP_AWAKE__MODE_REQUEST_KEY, mode);
    if (this.menu) closeOverlay(this.menu);
  }
}

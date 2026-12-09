import { Button } from "gpui-base";
import type { Context, MouseButtonEvent, NativeElement } from "gpui-kit";
import { closeOverlay, props, setShared, shared, theme } from "herdr";
import { nextCommand } from "@/apis/native/herdr/core-routing";
import { LAYOUT__BOTTOM_KEEP_AWAKE_ID } from "@/config/definitions/layout-ids";
import { MOD__BOTTOM_KEEP_AWAKE_ID } from "@/config/definitions/mod-ids";
import { PRODUCT_ASSET__BOTTOM_BAR_COFFEE_SVG } from "@/config/definitions/product-assets";
import {
  BOTTOM_KEEP_AWAKE__MENU_ID,
  BOTTOM_KEEP_AWAKE__MODE_OPTION_ID_PREFIX,
  BOTTOM_KEEP_AWAKE__SEGMENT_ID,
  BOTTOM_KEEP_AWAKE__TOOLTIP_ID,
  BOTTOM_KEEP_AWAKE__TOGGLE_ID,
} from "@/config/definitions/ui-ids/bottom-keep-awake-ids";
import * as UI from "@/config/ui-settings/bottom-keep-awake-layout";
import { KEEP_AWAKE__POLL_INTERVAL_MS } from "@/config/system-settings/keep-awake-policy";
import { showFooterSegment } from "@/ui/regions/bottom-status-bar/footer-segment-slots";
import { themeColor } from "@/ui/runtime/theme-color";
import {
  footerPanelIsOpen,
  trackFooterPanel,
} from "@/ui/regions/bottom-status-bar/footer-panel-state";
import { activeIconButtonStyle } from "@/ui/components/icon-button";
import { HoverTooltipArrow, hoverTooltip } from "@/ui/components/hover-tooltip";
import {
  FooterSegmentFit,
  footerControlHover,
} from "@/ui/regions/bottom-status-bar/footer-segment-fit";
import { footerPanelFrame, openFooterPanel } from "@/ui/regions/bottom-status-bar/footer-panel";
import { openVisibilityMenu } from "@/ui/regions/bottom-status-bar/footer-visibility-menu";
import {
  keepAwake,
  KEEP_AWAKE__STATUS_KEY,
  KEEP_AWAKE__MODE_REQUEST_KEY,
  type KeepAwakeMode,
  type KeepAwakeStatus,
} from "@/services/workspace/keep-awake";
import {
  KEEP_AWAKE_COPY as COPY,
  modeLabel,
  tooltipLabel,
} from "@/ui/regions/bottom-keep-awake/keep-awake-copy";

function triggerIcon({
  iconSizePx = UI.KEEP_AWAKE__ICON_SIZE_PX,
}: { iconSizePx?: number } = {}): NativeElement {
  return <svg path={PRODUCT_ASSET__BOTTOM_BAR_COFFEE_SVG} size={iconSizePx} flex_none />;
}

type KeepAwakeMenuSizes = { menuWidthPx?: number; dividerHeightPx?: number };

function keepAwakeMenu(
  t: ReturnType<typeof theme>,
  details: string,
  rows: NativeElement[],
  { menuWidthPx = UI.KEEP_AWAKE__MENU_WIDTH_PX, dividerHeightPx = 1 }: KeepAwakeMenuSizes = {},
): NativeElement {
  const muted = themeColor(t.muted);
  return (
    <v_flex
      id={BOTTOM_KEEP_AWAKE__MENU_ID}
      w={menuWidthPx}
      p={UI.KEEP_AWAKE__MENU_PADDING_PX}
      bg={themeColor(t.popover)}
      text_color={themeColor(t.foreground)}
      border_1
      border_color={themeColor(t.border)}
      rounded={UI.KEEP_AWAKE__MENU_RADIUS_PX}
      shadow_lg
    >
      <h_flex
        items_center
        justify_between
        gap={UI.KEEP_AWAKE__LABEL_GAP_PX}
        px={UI.KEEP_AWAKE__ROW_PADDING_X_PX}
        pt={UI.KEEP_AWAKE__LABEL_PADDING_TOP_PX}
        pb={UI.KEEP_AWAKE__LABEL_PADDING_BOTTOM_PX}
        text_size={UI.KEEP_AWAKE__SMALL_TEXT_SIZE_PX}
        text_color={muted}
      >
        <div font_semibold>{COPY.title}</div>
        <div>{details}</div>
      </h_flex>
      <div
        h={dividerHeightPx}
        mx={-UI.KEEP_AWAKE__MENU_PADDING_PX}
        my={UI.KEEP_AWAKE__MENU_PADDING_PX}
        bg={themeColor(t.border)}
      />
      <v_flex id={BOTTOM_KEEP_AWAKE__TOGGLE_ID} role="radio_group" accessibility_label={COPY.title}>
        {rows}
      </v_flex>
    </v_flex>
  );
}

type ModeRowSizes = { indicatorLeftPx?: number; indicatorBoxPx?: number; dotSizePx?: number };

type ModeOption = { mode: KeepAwakeMode; label: string; description: string; checked: boolean };

function modeRow(
  { mode, label, description, checked }: ModeOption,
  onChoose: (mode: KeepAwakeMode) => void,
  {
    indicatorLeftPx = UI.KEEP_AWAKE__RADIO_INDICATOR_LEFT_PX,
    indicatorBoxPx = UI.KEEP_AWAKE__RADIO_INDICATOR_BOX_PX,
    dotSizePx = UI.KEEP_AWAKE__RADIO_DOT_SIZE_PX,
  }: ModeRowSizes = {},
): NativeElement {
  const t = theme();
  return (
    <h_flex
      id={`${BOTTOM_KEEP_AWAKE__MODE_OPTION_ID_PREFIX}${mode}`}
      relative
      items_center
      pl={UI.KEEP_AWAKE__RADIO_INSET_PX}
      pr={UI.KEEP_AWAKE__ROW_PADDING_X_PX}
      py={UI.KEEP_AWAKE__RADIO_PADDING_Y_PX}
      rounded_md
      text_size={UI.KEEP_AWAKE__ROW_TEXT_SIZE_PX}
      role="radio_button"
      checked={checked}
      accessibility_label={`${label}, ${description}`}
      tab_index={0}
      cursor_pointer
      hover={(style) => style.bg(themeColor(t.hover))}
      focus={(style) => style.bg(themeColor(t.hover))}
      on_click={() => onChoose(mode)}
      on_key_down={(event, cx) => {
        if (event.key !== "enter" && event.key !== "space") return;
        cx.stop_propagation();
        onChoose(mode);
      }}
    >
      {checked && (
        <h_flex absolute left={indicatorLeftPx} size={indicatorBoxPx} items_center justify_center>
          <div size={dotSizePx} rounded_full bg={themeColor(t.foreground)} />
        </h_flex>
      )}
      <v_flex>
        <div>{label}</div>
        <div text_size={UI.KEEP_AWAKE__SMALL_TEXT_SIZE_PX} text_color={themeColor(t.muted)}>
          {description}
        </div>
      </v_flex>
    </h_flex>
  );
}

export function KeepComputerAwakeDropdownMenu(
  overlay: string,
  t: ReturnType<typeof theme>,
  status: KeepAwakeStatus,
  rowForMode: (
    mode: KeepAwakeMode,
    label: string,
    description: string,
    checked: boolean,
  ) => NativeElement,
): NativeElement {
  const details = `${modeLabel(status.mode)} · ${status.active ? COPY.active : COPY.inactive}`;
  const options: [KeepAwakeMode, string, string][] = [
    ["on", COPY.on, COPY.onDescription],
    ["agent", COPY.agent, COPY.agentDescription],
    ["off", COPY.off, COPY.offDescription],
  ];
  return footerPanelFrame(
    overlay,
    keepAwakeMenu(
      t,
      details,
      options.map(([mode, label, description]) =>
        rowForMode(mode, label, description, status.mode === mode),
      ),
    ),
  );
}

export default class KeepComputerAwakeButton {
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
      .child(triggerIcon());
    return this.fit.render(
      <h_flex items_center on_mouse_down={["right", (event) => openVisibilityMenu(event.position)]}>
        {hoverTooltip(trigger, tooltipLabel(status), {
          id: BOTTOM_KEEP_AWAKE__TOOLTIP_ID,
          arrow: this.arrow,
        })}
      </h_flex>,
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
    const status = (shared(KEEP_AWAKE__STATUS_KEY) ?? {
      mode: "off",
      active: false,
    }) as KeepAwakeStatus;
    return KeepComputerAwakeDropdownMenu(
      this.menu!,
      theme(),
      status,
      (mode, label, description, checked) => this.modeRow(mode, label, description, checked),
    );
  }

  private modeRow(
    mode: KeepAwakeMode,
    label: string,
    description: string,
    checked: boolean,
  ): NativeElement {
    return modeRow({ mode, label, description, checked }, (chosen) => this.choose(chosen));
  }

  private choose(mode: KeepAwakeMode): void {
    setShared(KEEP_AWAKE__MODE_REQUEST_KEY, mode);
    if (this.menu) closeOverlay(this.menu);
  }
}

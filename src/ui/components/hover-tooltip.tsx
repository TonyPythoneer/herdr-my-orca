import {
  PathBuilder,
  type Anchor,
  type Color,
  type NativeElement,
  type Window as GpuiWindow,
} from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { settings, theme, window as appWindow } from "herdr";
import {
  HOVER_TOOLTIP__ARROW_HEIGHT_PX,
  HOVER_TOOLTIP__ARROW_WIDTH_PX,
  HOVER_TOOLTIP__DARK_BACKGROUND,
  HOVER_TOOLTIP__DARK_FOREGROUND,
  HOVER_TOOLTIP__FONT_SIZE_PX,
  HOVER_TOOLTIP__KEY_BACKGROUND,
  HOVER_TOOLTIP__KEY_FOREGROUND,
  HOVER_TOOLTIP__KEY_GAP_PX,
  HOVER_TOOLTIP__KEY_RADIUS_PX,
  HOVER_TOOLTIP__KEY_ROW_GAP_PX,
  HOVER_TOOLTIP__KEY_SIZE_PX,
  HOVER_TOOLTIP__LIGHT_BACKGROUND,
  HOVER_TOOLTIP__LIGHT_FOREGROUND,
  HOVER_TOOLTIP__OFFSET_PX,
  HOVER_TOOLTIP__OPEN_DELAY_MS,
  HOVER_TOOLTIP__PADDING_X_PX,
  HOVER_TOOLTIP__PADDING_Y_PX,
  HOVER_TOOLTIP__POPUP_WINDOW_MARGIN_PX,
  HOVER_TOOLTIP__RADIUS_PX,
} from "@/config/ui-settings/primitives/hover-tooltip-geometry";
import { formatShortcut, shortcutCaps } from "@/ui/components/shortcut-caps";
import { themeColor } from "@/ui/runtime/theme-color";
import {
  BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX,
  HOVER_TOOLTIP__MEASUREMENT_ID_PREFIX,
} from "@/config/definitions/ui-ids/bottom-status-bar-ids";

export type HoverTooltipLine = { text: string; emphasis?: boolean };
export class HoverTooltipArrow {
  trigger?: { x: number; width: number };
  popupWidth = 0;

  targetCenterX?: number;

  anchorTarget(element: NativeElement): NativeElement {
    return (
      <div
        flex_none
        on_window_mouse_move={({ bounds: { x, width } }, cx) => {
          const center = x + width / 2;
          if (this.targetCenterX === center) return;
          this.targetCenterX = center;
          cx.notify();
        }}
      >
        {element}
      </div>
    );
  }

  tipX(align: NonNullable<HoverTooltipOptions["align"]>, viewportWidth: number) {
    const trigger = this.trigger;
    if (!trigger || this.popupWidth <= 0) return undefined;
    const { x, width } = trigger;
    const popupLeft =
      x + (align === "start" ? 0 : (width - this.popupWidth) * (align === "end" ? 1 : 0.5));

    const margin = HOVER_TOOLTIP__POPUP_WINDOW_MARGIN_PX;
    const clampedLeft = Math.max(
      margin,
      Math.min(popupLeft, viewportWidth - margin - this.popupWidth),
    );
    return (this.targetCenterX ?? x + width / 2) - clampedLeft;
  }
}

export type HoverTooltipOptions = {
  id?: string;
  arrow?: boolean | HoverTooltipArrow;
  side?: "top" | "bottom";
  offset?: number;
  maxWidth?: number;

  surface?: boolean;
  align?: "start" | "center" | "end";
  open?: boolean;

  shortcut?: string;
};

let tooltipId = 0;

function anchor(side: "top" | "bottom", align: "start" | "center" | "end"): Anchor {
  const vertical = side === "top" ? "bottom" : "top";
  const horizontal = { start: "left", center: "center", end: "right" } as const;
  return `${vertical}_${horizontal[align]}`;
}

function arrowRow(
  background: Color,
  side: NonNullable<HoverTooltipOptions["side"]>,
  align: NonNullable<HoverTooltipOptions["align"]>,
  state: HoverTooltipArrow | undefined,
): NativeElement {
  const width = HOVER_TOOLTIP__ARROW_WIDTH_PX;
  const height = HOVER_TOOLTIP__ARROW_HEIGHT_PX;
  const base = side === "top" ? "0%" : "100%";
  const tip = side === "top" ? "100%" : "0%";
  const hostWindow = globalThis.window as unknown as GpuiWindow;
  if (state?.trigger && state.popupWidth > 0) {
    const zoom = Number(settings()?.zoom) || 1;
    const tipX = state.tipX(align, hostWindow.viewport_size().width) ?? 0;
    const half = (width / 2) * zoom;
    const edge = half + HOVER_TOOLTIP__RADIUS_PX * zoom;
    const center = Math.max(edge, Math.min(tipX, state.popupWidth - edge));
    const percent = (px: number): `${number}%` => `${(px * 100) / state.popupWidth}%`;
    const path = PathBuilder.fill()
      .add_polygon([
        [percent(center - half), base],
        [percent(center + half), base],
        [percent(tipX), tip],
      ])
      .build();
    return <div>{hostWindow.paint_path(path, background).w_full().h(height)}</div>;
  }
  const path = PathBuilder.fill()
    .add_polygon([
      ["0%", base],
      ["100%", base],
      ["50%", tip],
    ])
    .build();
  return (
    <div
      flex
      px={HOVER_TOOLTIP__RADIUS_PX}
      justify_center={align === "center"}
      justify_end={align === "end"}
    >
      {hostWindow.paint_path(path, background).w(width).h(height)}
    </div>
  );
}

function popupContent(
  box: NativeElement,
  background: Color,
  id: string,
  { arrow, side = "top", offset = HOVER_TOOLTIP__OFFSET_PX, align = "center" }: HoverTooltipOptions,
): NativeElement {
  if (!arrow) return side === "top" ? box.mb(offset) : box.mt(offset);

  const state = arrow instanceof HoverTooltipArrow ? arrow : undefined;
  if (state) {
    box.id(`${HOVER_TOOLTIP__MEASUREMENT_ID_PREFIX}${id}`).on_size_change(({ width }, cx) => {
      if (state.popupWidth === width) return;
      state.popupWidth = width;
      cx.notify();
    });
  }
  const row = arrowRow(background, side, align, state);
  return side === "top" ? (
    <v_flex mb={offset}>
      {box}
      {row}
    </v_flex>
  ) : (
    <v_flex mt={offset}>
      {row}
      {box}
    </v_flex>
  );
}

export function hoverTooltip(
  trigger: NativeElement,
  content: string | readonly HoverTooltipLine[],
  options: HoverTooltipOptions = {},
): NativeElement {
  const side = options.side ?? "top";
  const align = options.align ?? "center";
  const lines = typeof content === "string" ? [{ text: content }] : content;
  const caps = options.shortcut
    ? shortcutCaps(formatShortcut(options.shortcut, appWindow()?.platform === "macos"))
    : [];
  const id = options.id ?? `${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}${tooltipId++}`;
  const colors = tooltipColors(options);
  return (
    <HoverCard
      id={id}
      anchor={anchor(side, align)}
      open_delay={HOVER_TOOLTIP__OPEN_DELAY_MS}
      close_delay={0}
      trigger={measuredTrigger(trigger, options)}
      content={
        options.open === false ? (
          <div />
        ) : (
          popupContent(tooltipBox(lines, caps, options, colors), colors.background, id, options)
        )
      }
    />
  );
}

function tooltipColors(options: HoverTooltipOptions): {
  theme: ReturnType<typeof theme>;
  background: Color;
  foreground: Color;
} {
  const t = theme();
  const dark = (t.is_dark as unknown) !== false;
  let backgroundValue: string | undefined = dark
    ? HOVER_TOOLTIP__DARK_BACKGROUND
    : HOVER_TOOLTIP__LIGHT_BACKGROUND;
  let foregroundValue = dark ? HOVER_TOOLTIP__DARK_FOREGROUND : HOVER_TOOLTIP__LIGHT_FOREGROUND;
  if (options.surface) {
    backgroundValue = t.surface;
    foregroundValue = t.foreground;
  }
  const background = themeColor(backgroundValue);
  const foreground = themeColor(foregroundValue);
  return { theme: t, background, foreground };
}

function tooltipBox(
  lines: readonly HoverTooltipLine[],
  caps: string[],
  options: HoverTooltipOptions,
  colors: ReturnType<typeof tooltipColors>,
  { keySizePx = HOVER_TOOLTIP__KEY_SIZE_PX }: { keySizePx?: number } = {},
): NativeElement {
  const rows = lines.map((line) => <div font_semibold={Boolean(line.emphasis)}>{line.text}</div>);
  const keyCaps = (
    <h_flex flex_none gap={HOVER_TOOLTIP__KEY_GAP_PX}>
      {caps.map((key) => (
        <div
          size={keySizePx}
          flex_none
          flex
          items_center
          justify_center
          rounded={HOVER_TOOLTIP__KEY_RADIUS_PX}
          bg={HOVER_TOOLTIP__KEY_BACKGROUND}
          text_color={HOVER_TOOLTIP__KEY_FOREGROUND}
        >
          {key}
        </div>
      ))}
    </h_flex>
  );
  return v_flex()
    .px(HOVER_TOOLTIP__PADDING_X_PX)
    .py(HOVER_TOOLTIP__PADDING_Y_PX)
    .rounded(HOVER_TOOLTIP__RADIUS_PX)
    .bg(colors.background)
    .when(options.surface === true, (el) =>
      el.border_1().border_color(themeColor(colors.theme.border)),
    )
    .text_color(colors.foreground)
    .text_size(HOVER_TOOLTIP__FONT_SIZE_PX)
    .whitespace_normal()
    .when(options.maxWidth !== undefined, (el) => el.max_w(options.maxWidth!))
    .children(
      caps.length
        ? [
            h_flex()
              .gap(HOVER_TOOLTIP__KEY_ROW_GAP_PX)
              .items_center()
              .child(v_flex().children(rows))
              .child(keyCaps),
          ]
        : rows,
    );
}

function measuredTrigger(trigger: NativeElement, options: HoverTooltipOptions): NativeElement {
  const state = options.arrow;
  if (!(state instanceof HoverTooltipArrow) || options.open === false) return trigger;
  return (
    <div
      on_mouse_move={({ bounds: { x, width } }, cx) => {
        if (state.trigger?.x === x && state.trigger.width === width) return;
        state.trigger = { x, width };
        cx.notify();
      }}
    >
      {trigger}
    </div>
  );
}

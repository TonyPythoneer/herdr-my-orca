import {
  PathBuilder,
  div,
  type Anchor,
  type Color,
  type NativeElement,
  type Window as GpuiWindow,
} from "gpui-kit";
import { HoverCard, h_flex, v_flex } from "gpui-base";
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
  HOVER_TOOLTIP__PADDING_X_PX,
  HOVER_TOOLTIP__PADDING_Y_PX,
  HOVER_TOOLTIP__POPUP_WINDOW_MARGIN_PX,
  HOVER_TOOLTIP__RADIUS_PX,
} from "@/settings/ui-settings/primitives/hover-tooltip-geometry";
import { formatShortcut, shortcutCaps } from "@/app/components/shortcut-caps";
import { readTheme } from "@/app/runtime/theme-color";
import {
  BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX,
  HOVER_TOOLTIP__MEASUREMENT_ID_PREFIX,
} from "@/settings/definitions/ui-ids/bottom-status-bar-ids";
import { appendChild, withProp } from "@/app/runtime/elements";

export type HoverTooltipLine = { text: string; emphasis?: boolean; muted?: boolean };
export class HoverTooltipArrow {
  trigger?: { x: number; width: number };
  popupWidth = 0;

  targetCenterX?: number;

  anchorTarget(element: NativeElement): NativeElement {
    return appendChild(
      div()
        .flex_none()
        .on_window_mouse_move(({ bounds: { x, width } }, cx) => {
          const center = x + width / 2;
          if (this.targetCenterX === center) return;
          this.targetCenterX = center;
          cx.notify();
        }),
      element,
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
  side?: "top" | "bottom" | "right" | "left";
  offset?: number;
  maxWidth?: number;

  surface?: boolean;
  align?: "start" | "center" | "end";
  open?: boolean;

  shortcut?: string;
  shortcutCaps?: readonly string[];

  background?: Color;
  foreground?: Color;
  borderColor?: Color;
  shadow?: boolean;
  heightPx?: number;
  minHeightPx?: number;
  fontSizePx?: number;
  fontMedium?: boolean;
  keyBackground?: Color;
  keyForeground?: Color;
  keySizePx?: number;
  keyTextSizePx?: number;
  paddingXPx?: number;
  paddingYPx?: number;
  radiusPx?: number;
};

let tooltipId = 0;

function anchor(
  side: NonNullable<HoverTooltipOptions["side"]>,
  align: "start" | "center" | "end",
): Anchor {
  if (side === "right") return "left_center";
  if (side === "left") return "right_center";
  const vertical = side === "top" ? "bottom" : "top";
  const horizontal = { start: "left", center: "center", end: "right" } as const;
  return `${vertical}_${horizontal[align]}`;
}

export function arrowRow(
  background: Color,
  side: NonNullable<HoverTooltipOptions["side"]>,
  align: NonNullable<HoverTooltipOptions["align"]>,
  state: HoverTooltipArrow | undefined,
): NativeElement {
  const hostWindow = globalThis.window as unknown as GpuiWindow;
  if (typeof hostWindow?.paint_path !== "function") return missingPaintArrow(side);
  if (side === "right" || side === "left") return sideArrowRow(background, side, hostWindow);
  const tracked = trackedArrowRow(background, side, align, state, hostWindow);
  if (tracked) return tracked;
  return centeredArrowRow(background, side, align, hostWindow);
}

function missingPaintArrow(side: NonNullable<HoverTooltipOptions["side"]>): NativeElement {
  const sideways = side === "right" || side === "left";
  return appendChild(
    div().flex_none(),
    div()
      .w(sideways ? HOVER_TOOLTIP__ARROW_HEIGHT_PX : HOVER_TOOLTIP__ARROW_WIDTH_PX)
      .h(sideways ? HOVER_TOOLTIP__ARROW_WIDTH_PX : HOVER_TOOLTIP__ARROW_HEIGHT_PX),
  );
}

function trackedArrowRow(
  background: Color,
  side: "top" | "bottom",
  align: NonNullable<HoverTooltipOptions["align"]>,
  state: HoverTooltipArrow | undefined,
  hostWindow: GpuiWindow,
): NativeElement | undefined {
  if (!state?.trigger || state.popupWidth <= 0) return undefined;
  const base = side === "top" ? "0%" : "100%";
  const tip = side === "top" ? "100%" : "0%";
  const width = HOVER_TOOLTIP__ARROW_WIDTH_PX;
  const height = HOVER_TOOLTIP__ARROW_HEIGHT_PX;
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
  return appendChild(div(), hostWindow.paint_path(path, background).w_full().h(height));
}

function centeredArrowRow(
  background: Color,
  side: "top" | "bottom",
  align: NonNullable<HoverTooltipOptions["align"]>,
  hostWindow: GpuiWindow,
): NativeElement {
  const base = side === "top" ? "0%" : "100%";
  const tip = side === "top" ? "100%" : "0%";
  const path = PathBuilder.fill()
    .add_polygon([
      ["0%", base],
      ["100%", base],
      ["50%", tip],
    ])
    .build();
  return appendChild(
    div()
      .flex()
      .px(HOVER_TOOLTIP__RADIUS_PX)
      .when(align === "center", (el) => el.justify_center())
      .when(align === "end", (el) => el.justify_end()),
    hostWindow
      .paint_path(path, background)
      .w(HOVER_TOOLTIP__ARROW_WIDTH_PX)
      .h(HOVER_TOOLTIP__ARROW_HEIGHT_PX),
  );
}

function sideArrowRow(
  background: Color,
  side: "right" | "left",
  hostWindow: GpuiWindow,
): NativeElement {
  const path = PathBuilder.fill()
    .add_polygon(
      side === "right"
        ? [
            ["100%", "0%"],
            ["100%", "100%"],
            ["0%", "50%"],
          ]
        : [
            ["0%", "0%"],
            ["0%", "100%"],
            ["100%", "50%"],
          ],
    )
    .build();
  return appendChild(
    div().flex_none(),
    hostWindow
      .paint_path(path, background)
      .w(HOVER_TOOLTIP__ARROW_HEIGHT_PX)
      .h(HOVER_TOOLTIP__ARROW_WIDTH_PX),
  );
}

function popupContent(
  box: NativeElement,
  background: Color,
  id: string,
  { arrow, side = "top", offset = HOVER_TOOLTIP__OFFSET_PX, align = "center" }: HoverTooltipOptions,
): NativeElement {
  if (!arrow) return offsetBox(box, side, offset);

  const state = arrow instanceof HoverTooltipArrow ? arrow : undefined;
  if (state) {
    box.id(`${HOVER_TOOLTIP__MEASUREMENT_ID_PREFIX}${id}`).on_size_change(({ width }, cx) => {
      if (state.popupWidth === width) return;
      state.popupWidth = width;
      cx.notify();
    });
  }
  const row = arrowRow(background, side, align, state);
  if (side === "right" || side === "left") return sidePopupContent(box, row, side, offset);
  return side === "top"
    ? appendChild(appendChild(v_flex().mb(offset), box), row)
    : appendChild(appendChild(v_flex().mt(offset), row), box);
}

function offsetBox(
  box: NativeElement,
  side: NonNullable<HoverTooltipOptions["side"]>,
  offset: number,
): NativeElement {
  if (side === "right") return box.ml(offset);
  if (side === "left") return box.mr(offset);
  return side === "top" ? box.mb(offset) : box.mt(offset);
}

function sidePopupContent(
  box: NativeElement,
  row: NativeElement,
  side: "right" | "left",
  offset: number,
): NativeElement {
  const flex = h_flex().items_center();
  if (side === "right") return appendChild(appendChild(flex.ml(offset), row), box);
  return appendChild(appendChild(flex.mr(offset), box), row);
}

export function hoverTooltip(
  trigger: NativeElement,
  content: string | readonly HoverTooltipLine[] | NativeElement,
  options: HoverTooltipOptions = {},
): NativeElement {
  const side = options.side ?? "top";
  const align = options.align ?? "center";
  const id = options.id ?? `${BOTTOM_STATUS_BAR__HOVER_TOOLTIP_ID_PREFIX}${tooltipId++}`;
  const colors = tooltipColors(options);
  return HoverCard.new(id)
    .anchor(anchor(side, align))
    .open_delay(0)
    .close_delay(0)
    .trigger(measuredTrigger(trigger, options))
    .content(popupFor({ content, options, colors, id }));
}

function popupFor(args: {
  content: string | readonly HoverTooltipLine[] | NativeElement;
  options: HoverTooltipOptions;
  colors: ReturnType<typeof tooltipColors>;
  id: string;
}): NativeElement {
  const { content, options, colors, id } = args;
  if (options.open === false) return div();
  if (typeof content !== "string" && !Array.isArray(content)) {
    const element = content as NativeElement;
    return options.arrow ? popupContent(element, colors.background, id, options) : element;
  }
  const lines = typeof content === "string" ? [{ text: content }] : content;
  let caps: string[] = [];
  if (options.shortcutCaps) caps = [...options.shortcutCaps];
  else if (options.shortcut)
    caps = shortcutCaps(formatShortcut(options.shortcut, appWindow()?.platform === "macos"));
  return popupContent(tooltipBox(lines, caps, options, colors), colors.background, id, options);
}

function tokenColor(key: string): Color {
  return theme()[key] as Color;
}

function tooltipColors(options: HoverTooltipOptions): {
  theme: ReturnType<typeof readTheme>;
  background: Color;
  foreground: Color;
} {
  const t = readTheme();
  const dark = (t.is_dark as unknown) !== false;
  let backgroundValue: Color | undefined = dark
    ? HOVER_TOOLTIP__DARK_BACKGROUND
    : HOVER_TOOLTIP__LIGHT_BACKGROUND;
  let foregroundValue: Color = dark
    ? HOVER_TOOLTIP__DARK_FOREGROUND
    : HOVER_TOOLTIP__LIGHT_FOREGROUND;
  if (options.surface) {
    backgroundValue = tokenColor("surface");
    foregroundValue = tokenColor("foreground");
  }
  if (options.background !== undefined) backgroundValue = options.background;
  if (options.foreground !== undefined) foregroundValue = options.foreground;
  const background = backgroundValue;
  const foreground = foregroundValue;
  return { theme: t, background, foreground };
}

function shortcutKeyCaps(
  caps: string[],
  keySizePx: number,
  options: HoverTooltipOptions = {},
): NativeElement {
  return h_flex()
    .flex_none()
    .gap(HOVER_TOOLTIP__KEY_GAP_PX)
    .children(
      caps.map((key) =>
        appendChild(
          withProp(
            div()
              .size(keySizePx)
              .flex_none()
              .flex()
              .items_center()
              .justify_center()
              .rounded(HOVER_TOOLTIP__KEY_RADIUS_PX)
              .bg(options.keyBackground ?? HOVER_TOOLTIP__KEY_BACKGROUND)
              .text_color(options.keyForeground ?? HOVER_TOOLTIP__KEY_FOREGROUND),
            "text_size",
            options.keyTextSizePx,
          ),
          key,
        ),
      ),
    );
}

function tooltipBox(
  lines: readonly HoverTooltipLine[],
  caps: string[],
  options: HoverTooltipOptions,
  colors: ReturnType<typeof tooltipColors>,
): NativeElement {
  const mutedColor = colors.theme.muted as Color | undefined;
  const rows = lines.map((line) =>
    appendChild(
      withProp(
        div()
          .when(Boolean(line.emphasis), (el) => el.font_semibold())
          .when(!line.emphasis && options.fontMedium === true, (el) => el.font_medium()),
        "text_color",
        line.muted ? mutedColor : undefined,
      ),
      line.text,
    ),
  );
  const keyCaps = shortcutKeyCaps(caps, options.keySizePx ?? HOVER_TOOLTIP__KEY_SIZE_PX, options);
  const borderColor =
    options.borderColor ??
    (options.surface === true ? (colors.theme.border as Color | undefined) : undefined);
  return appendChild(
    withProp(
      withProp(
        v_flex()
          .px(options.paddingXPx ?? HOVER_TOOLTIP__PADDING_X_PX)
          .py(options.paddingYPx ?? HOVER_TOOLTIP__PADDING_Y_PX)
          .rounded(options.radiusPx ?? HOVER_TOOLTIP__RADIUS_PX)
          .bg(colors.background)
          .when(borderColor !== undefined, (el) => el.border_1())
          .when(options.shadow === true, (el) => el.shadow_md())
          .when(options.heightPx !== undefined, (el) => el.h(options.heightPx as number))
          .when(options.minHeightPx !== undefined, (el) => el.min_h(options.minHeightPx as number))
          .when(options.heightPx !== undefined || options.minHeightPx !== undefined, (el) =>
            el.justify_center(),
          ),
        "border_color",
        borderColor,
      )
        .text_color(colors.foreground)
        .text_size(options.fontSizePx ?? HOVER_TOOLTIP__FONT_SIZE_PX)
        .whitespace_normal(),
      "max_w",
      options.maxWidth,
    ),
    caps.length > 0
      ? appendChild(
          h_flex()
            .gap(HOVER_TOOLTIP__KEY_ROW_GAP_PX)
            .items_center()
            .child(appendChild(v_flex(), rows)),
          keyCaps,
        )
      : rows,
  );
}

export function tooltipBoxElement(
  content: string | readonly HoverTooltipLine[],
  options: HoverTooltipOptions = {},
): NativeElement {
  const lines = typeof content === "string" ? [{ text: content }] : content;
  return tooltipBox(lines, [], options, tooltipColors(options));
}

function measuredTrigger(trigger: NativeElement, options: HoverTooltipOptions): NativeElement {
  const state = options.arrow;
  if (!(state instanceof HoverTooltipArrow) || options.open === false) return trigger;
  return appendChild(
    div().on_mouse_move(({ bounds: { x, width } }, cx) => {
      if (state.trigger?.x === x && state.trigger.width === width) return;
      state.trigger = { x, width };
      cx.notify();
    }),
    trigger,
  );
}

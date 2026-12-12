import type { AbsoluteLength, Color, Length } from "gpui-kit";

export type ThemeToken = keyof ThemeColorTokens;
export type ColorValue = ThemeToken | Color | "transparent" | "primary" | "error";

export type Style = {
  readonly width?: Length | "full";
  readonly height?: Length | "full";
  readonly size?: Length;
  readonly minWidth?: Length;
  readonly maxWidth?: Length;
  readonly minHeight?: Length;
  readonly maxHeight?: Length;
  readonly padding?: number;
  readonly paddingX?: number;
  readonly paddingY?: number;
  readonly paddingLeft?: number;
  readonly paddingRight?: number;
  readonly margin?: number;
  readonly marginX?: number;
  readonly marginY?: number;
  readonly gap?: number;
  readonly display?: "flex";
  readonly direction?: "row" | "column";
  readonly alignItems?: "start" | "center" | "end";
  readonly justifyContent?: "start" | "center" | "end" | "between";
  readonly flex?: "none" | 1;
  readonly radius?: AbsoluteLength | "full";
  readonly borderWidth?: 1;
  readonly borderColor?: ColorValue;
  readonly background?: ColorValue;
  readonly color?: ColorValue;
  readonly fontSize?: AbsoluteLength;
  readonly fontWeight?: 400 | 500 | 600 | 700;
  readonly opacity?: number;
  readonly overflow?: "hidden";
  readonly cursor?: "pointer";
  readonly hover?: Style;
};

export type Lowered = readonly (readonly [method: string, args: readonly unknown[]])[];

export type StyleProperty = {
  readonly name: keyof Style;
  readonly lower: (value: never, theme: Readonly<Record<string, string>>) => Lowered;
};

function resolveColor(value: ColorValue, theme: Readonly<Record<string, string>>): Color {
  if (value === "transparent") return "#00000000" as Color;
  if (value === "primary") return (theme.accent ?? value) as Color;
  if (value === "error") return (theme.blocked ?? value) as Color;
  return (value.startsWith("#") ? value : (theme[value] ?? value)) as Color;
}

const direct =
  (method: string): StyleProperty["lower"] =>
  (value) => [[method, [value]]];

const fullOr =
  (full: string, method: string): StyleProperty["lower"] =>
  (value) =>
    value === "full" ? [[full, []]] : [[method, [value]]];

const mapped =
  (table: Record<string, string>): StyleProperty["lower"] =>
  (value) => [[table[value as string], []]];

const paint =
  (method: string): StyleProperty["lower"] =>
  (value, theme) => [[method, [resolveColor(value as unknown as ColorValue, theme)]]];

const flag =
  (method: string): StyleProperty["lower"] =>
  () => [[method, []]];

export const STYLE_PROPERTIES: readonly StyleProperty[] = [
  { name: "width", lower: fullOr("w_full", "w") },
  { name: "height", lower: fullOr("h_full", "h") },
  { name: "size", lower: direct("size") },
  { name: "minWidth", lower: direct("min_w") },
  { name: "maxWidth", lower: direct("max_w") },
  { name: "minHeight", lower: direct("min_h") },
  { name: "maxHeight", lower: direct("max_h") },
  { name: "padding", lower: direct("p") },
  { name: "paddingX", lower: direct("px") },
  { name: "paddingY", lower: direct("py") },
  { name: "paddingLeft", lower: direct("pl") },
  { name: "paddingRight", lower: direct("pr") },
  { name: "margin", lower: direct("m") },
  { name: "marginX", lower: direct("mx") },
  { name: "marginY", lower: direct("my") },
  { name: "gap", lower: direct("gap") },
  { name: "display", lower: flag("flex") },
  { name: "direction", lower: mapped({ row: "flex_row", column: "flex_col" }) },
  {
    name: "alignItems",
    lower: mapped({ start: "items_start", center: "items_center", end: "items_end" }),
  },
  {
    name: "justifyContent",
    lower: mapped({
      start: "justify_start",
      center: "justify_center",
      end: "justify_end",
      between: "justify_between",
    }),
  },
  { name: "flex", lower: mapped({ none: "flex_none", 1: "flex_1" }) },
  { name: "radius", lower: fullOr("rounded_full", "rounded") },
  { name: "borderWidth", lower: flag("border_1") },
  { name: "borderColor", lower: paint("border_color") },
  { name: "background", lower: paint("bg") },
  { name: "color", lower: paint("text_color") },
  { name: "fontSize", lower: direct("text_size") },
  {
    name: "fontWeight",
    lower: mapped({
      400: "font_normal",
      500: "font_medium",
      600: "font_semibold",
      700: "font_bold",
    }),
  },
  { name: "opacity", lower: direct("opacity") },
  { name: "overflow", lower: flag("overflow_hidden") },
  { name: "cursor", lower: flag("cursor_pointer") },
  { name: "hover", lower: direct("hover") },
];

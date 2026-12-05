import { div, type Color, type NativeElement } from "gpui-kit";

type TextProps = {
  size?: number;
  color?: Color;
  padding?: number;
  children: string | number;
};

export function Text({ size = 13, color, padding, children }: TextProps): NativeElement {
  const text = div()
    .when(padding !== undefined, (element) => element.p(padding ?? 0))
    .text_size(size);
  return color === undefined
    ? text.child(String(children))
    : text.text_color(color).child(String(children));
}

import type { Color, NativeElement } from "gpui-kit";

type TextProps = {
  size?: number;
  color?: Color;
  padding?: number;
  children: string | number;
};

export function Text({ size = 13, color, padding, children }: TextProps): NativeElement {
  return <span style={{ fontSize: size, color, padding }}>{children}</span>;
}

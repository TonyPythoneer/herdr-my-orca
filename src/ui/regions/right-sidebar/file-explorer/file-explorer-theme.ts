import type { Color } from "gpui-kit";
import { themeColor } from "../../../runtime/theme-color.js";

export function fade(color: Color, factor: number): Color {
  const alpha = color.length === 9 ? parseInt(color.slice(7), 16) : 255;
  return themeColor(
    color.slice(0, 7) +
      Math.round(alpha * factor)
        .toString(16)
        .padStart(2, "0"),
  );
}

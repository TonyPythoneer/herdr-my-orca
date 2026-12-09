import type { NativeElement, Window as GpuiWindow } from "gpui-kit";
import { window as herdrWindow } from "herdr";
import { themeColor } from "@/ui/runtime/theme-color";
import type { Palette } from "@/ui/regions/source-control/palette";

export const windowValue = (): unknown => herdrWindow;
export const windowHandle = (): GpuiWindow => windowValue() as GpuiWindow;

export const dialogShell = (
  t: Palette,
  width: number,
  title: string,
  children: readonly NativeElement[] = [],
) => (
  <v_flex
    w={width}
    p={16}
    gap={12}
    rounded={8}
    bg={themeColor(t.popover)}
    border_1
    border_color={themeColor(t.border)}
  >
    <div text_size={13} font_weight={500} text_color={themeColor(t.foreground)}>
      {title}
    </div>
    {children}
  </v_flex>
);

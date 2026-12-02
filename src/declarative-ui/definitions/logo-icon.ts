import { div, image, svg, type Color, type NativeElement } from "gpui-kit";
import { themeColor } from "../extensions/theme-color.js";
import { AGENT_SETTINGS__ICON_BORDER_RADIUS_PX } from "../../config/ui-settings/agent-settings/agent-settings-parts-layout.js";

export type LogoRecord = { icon?: string | null; tint?: boolean; name?: string };
export type LogoTheme = { muted: Color; raised: Color };

export function logoIcon(row: LogoRecord, size: number, t: LogoTheme): NativeElement {
  if (row.icon) {
    const iconPath: string = row.icon;
    if (row.tint) return svg(iconPath).size(size).flex_none().text_color(themeColor(t.muted));
    return image(iconPath)
      .w(size)
      .h(size)
      .flex_none()
      .rounded(AGENT_SETTINGS__ICON_BORDER_RADIUS_PX);
  }
  return div()
    .size(size)
    .flex_none()
    .rounded(AGENT_SETTINGS__ICON_BORDER_RADIUS_PX)
    .bg(themeColor(t.raised))
    .flex()
    .items_center()
    .justify_center()
    .text_size(Math.round(size * 0.55))
    .text_color(themeColor(t.muted))
    .child((row.name ?? "?").slice(0, 1).toUpperCase());
}

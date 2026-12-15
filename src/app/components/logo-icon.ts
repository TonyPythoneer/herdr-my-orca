import { div, image, svg, type Color, type NativeElement } from "gpui-kit";
import { theme } from "herdr";
import { appendChild } from "@/app/runtime/elements";
import { AGENT_SETTINGS__ICON_BORDER_RADIUS_PX } from "@/settings/ui-settings/agent-settings/agent-settings-parts-layout";

export type LogoRecord = { icon?: string | null; tint?: boolean; name?: string };
export type LogoTheme = { muted: Color; raised: Color };

function token(key: string): Color {
  return theme()[key] as Color;
}

export function logoIcon(row: LogoRecord, size: number): NativeElement {
  if (row.icon) {
    const iconPath: string = row.icon;
    if (row.tint) return svg(iconPath).size(size).flex_none().text_color(token("muted"));
    return image(iconPath)
      .w(size)
      .h(size)
      .flex_none()
      .rounded(AGENT_SETTINGS__ICON_BORDER_RADIUS_PX);
  }
  return appendChild(
    div()
      .size(size)
      .flex_none()
      .rounded(AGENT_SETTINGS__ICON_BORDER_RADIUS_PX)
      .bg(token("raised"))
      .flex()
      .items_center()
      .justify_center()
      .text_size(Math.round(size * 0.55))
      .text_color(token("muted")),
    (row.name ?? "?").slice(0, 1).toUpperCase(),
  );
}

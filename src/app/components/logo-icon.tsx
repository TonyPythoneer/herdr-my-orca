import type { Color, NativeElement } from "gpui-kit";
import { AGENT_SETTINGS__ICON_BORDER_RADIUS_PX } from "@/settings/ui-settings/agent-settings/agent-settings-parts-layout";

export type LogoRecord = { icon?: string | null; tint?: boolean; name?: string };
export type LogoTheme = { muted: Color; raised: Color };

export function logoIcon(row: LogoRecord, size: number): NativeElement {
  if (row.icon) {
    const iconPath: string = row.icon;
    if (row.tint) return <svg path={iconPath} size={size} flex_none text_color={$theme.muted} />;
    return (
      <img
        path={iconPath}
        w={size}
        h={size}
        flex_none
        rounded={AGENT_SETTINGS__ICON_BORDER_RADIUS_PX}
      />
    );
  }
  return (
    <div
      size={size}
      flex_none
      rounded={AGENT_SETTINGS__ICON_BORDER_RADIUS_PX}
      bg={$theme.raised}
      flex
      items_center
      justify_center
      text_size={Math.round(size * 0.55)}
      text_color={$theme.muted}
    >
      {(row.name ?? "?").slice(0, 1).toUpperCase()}
    </div>
  );
}
